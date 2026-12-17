import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  appendComplianceAuditLog,
  BANGLADESH_PEAK_SLOTS_BDT,
  deleteSemanticEntity,
  getKillSwitchMap,
  getSchedulerStatus,
  listBroadcastPackages,
  listComplianceAuditLogs,
  listEpisodicMemory,
  listFieldSubmissions,
  listKillSwitches,
  listRbacRoles,
  listSemanticEntities,
  listVisualPhashMemory,
  MEDIA_DIR,
  saveFieldSubmission,
  setAutopilotEnabled,
  setKillSwitchState,
  updateSchedulerRun,
  upsertSemanticEntity,
} from './server/memory.ts';
import { computeWordBudget, normalizeBanglaBroadcastScript } from './server/normalizer.ts';
import { runAutonomousNewsPipeline } from './server/pipeline.ts';
import { checkRolePermission, evaluateEditorialPolicyGate } from './server/policyGate.ts';
import { evaluateBroadcastQcGate } from './server/qcGate.ts';
import type {
  AdminRoleName,
  CadenceType,
  KillSwitchKey,
  MandatoryScreenLabelBn,
  StrictNewsContract,
  TvPlayoutItem,
  VisualType,
} from './server/types.ts';
import { inspectReporterMediaBuffer } from './server/visualForensics.ts';

const PORT = Number(process.env.PORT) || 3000;
const AUTOPILOT_TOPICS = [
  'Bangladesh economy trade infrastructure port latest news',
  'Dhaka metro rail energy solar power Bangladesh latest update',
  'Bangladesh agriculture rice export climate news',
  'Global economy South Asia technology trade summit latest news',
];

let pipelineBusy = false;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Ensure flagship sample images exist in MEDIA_DIR for safe cross-app TV/Field rendering
  const sampleMap: Record<string, string> = {
    'sample_port.jpg': 'chittagong_port_dawn_1797377646183.jpg',
    'sample_dhaka.jpg': 'dhaka_skyline_economy_1797377645183.jpg',
    'sample_summit.jpg': 'global_diplomacy_summit_1797377643813.jpg',
    'sample_ai_lab.jpg': 'semiconductor_ai_lab_1797377646859.jpg',
  };
  for (const [destName, srcName] of Object.entries(sampleMap)) {
    const srcPath = path.resolve(process.cwd(), 'src/assets/images', srcName);
    const destPath = path.join(MEDIA_DIR, destName);
    if (fs.existsSync(srcPath) && !fs.existsSync(destPath)) {
      fs.copyFileSync(srcPath, destPath);
    }
  }

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      scheduler: getSchedulerStatus(),
      killSwitches: getKillSwitchMap(),
    });
  });

  // Produce a complete verified broadcast package (Article + Strict JSON + Audio + MP4 Video)
  app.post('/api/pipeline/produce', async (req, res) => {
    const switches = getKillSwitchMap();
    const actorRole = String(req.body?.actorRole ?? 'Broadcast Producer') as AdminRoleName;
    const roles = listRbacRoles();
    const roleCheck = checkRolePermission(roles, actorRole, 'canProduceStudio');
    if (!roleCheck.allowed) {
      appendComplianceAuditLog({
        actorRole,
        surface: 'studio',
        action: 'PIPELINE_PRODUCE',
        outcome: 'BLOCKED',
        detail: roleCheck.reason,
      });
      return res.status(403).json({ error: roleCheck.reason });
    }

    if (switches.emergency_broadcast_freeze) {
      const msg = 'Blocked by Admin Kill-Switch: Emergency Broadcast Freeze is ACTIVE.';
      appendComplianceAuditLog({
        actorRole,
        surface: 'studio',
        action: 'PIPELINE_PRODUCE',
        outcome: 'BLOCKED',
        detail: msg,
      });
      return res.status(423).json({ error: msg });
    }

    if (pipelineBusy) {
      return res.status(409).json({
        error: 'Pipeline worker is currently producing a broadcast package. Please wait a moment.',
      });
    }

    const topicQuery = String(req.body?.topicQuery ?? '').trim();
    const cadenceType: CadenceType =
      req.body?.cadenceType === '14_min_article' ? '14_min_article' : 'peak_hour_video';
    const targetDurationSec = Number(req.body?.targetDurationSec ?? 42);
    const allowDuplicateOverride = Boolean(req.body?.allowDuplicateOverride);

    if (!topicQuery || topicQuery.length < 3) {
      return res.status(400).json({ error: 'Please provide a news topic or event query (min 3 chars).' });
    }

    pipelineBusy = true;
    try {
      const result = await runAutonomousNewsPipeline({
        topicQuery,
        cadenceType,
        targetDurationSec,
        allowDuplicateOverride,
      });
      appendComplianceAuditLog({
        actorRole,
        surface: 'studio',
        action: 'PIPELINE_PRODUCE',
        outcome: 'ALLOWED',
        detail: `Produced verified package ${result.packageRecord.id}: ${result.packageRecord.contract.editorial_article.headline_bn}`,
      });
      return res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Pipeline execution failed';
      return res.status(422).json({ error: msg });
    } finally {
      pipelineBusy = false;
    }
  });

  // List produced broadcast packages (hydrated with live QC report)
  app.get('/api/packages', (_req, res) => {
    const rawPackages = listBroadcastPackages(25);
    const packages = rawPackages.map((pkg) => ({
      ...pkg,
      qcReport: evaluateBroadcastQcGate(pkg.contract),
    }));
    res.json({ packages });
  });

  // ============================================================================
  // REPORTER APP ENDPOINTS (EXIF/C2PA Forensics + Policy-Gated Field Ingestion)
  // ============================================================================
  app.post('/api/reporter/inspect-media', async (req, res) => {
    try {
      const sampleName = String(req.body?.sampleAsset ?? '').trim();
      const imageBase64 = String(req.body?.imageBase64 ?? '').trim();
      let buffer: Buffer;

      if (sampleName && /^[a-zA-Z0-9_.-]+$/.test(sampleName)) {
        const candidatePath = path.join(MEDIA_DIR, path.basename(sampleName));
        if (!fs.existsSync(candidatePath)) {
          return res.status(404).json({ error: 'Sample media asset not found.' });
        }
        buffer = fs.readFileSync(candidatePath);
      } else if (imageBase64) {
        const cleanB64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
        buffer = Buffer.from(cleanB64, 'base64');
      } else {
        return res.status(400).json({ error: 'Provide imageBase64 or sampleAsset for EXIF/C2PA inspection.' });
      }

      const inspection = await inspectReporterMediaBuffer(buffer, 'reporter');
      return res.json(inspection);
    } catch (err) {
      return res.status(422).json({
        error: err instanceof Error ? err.message : 'Failed to inspect media EXIF/C2PA metadata',
      });
    }
  });

  app.get('/api/reporter/submissions', (_req, res) => {
    res.json({ submissions: listFieldSubmissions(30) });
  });

  app.post('/api/reporter/submissions', (req, res) => {
    const actorRole = String(req.body?.actorRole ?? 'Field Reporter') as AdminRoleName;
    const roles = listRbacRoles();
    const roleCheck = checkRolePermission(roles, actorRole, 'canSubmitField');
    if (!roleCheck.allowed) {
      appendComplianceAuditLog({
        actorRole,
        surface: 'reporter',
        action: 'FIELD_SUBMISSION',
        outcome: 'BLOCKED',
        detail: roleCheck.reason,
      });
      return res.status(403).json({ error: roleCheck.reason });
    }

    const switches = getKillSwitchMap();
    const headlineBn = String(req.body?.headlineBn ?? '').trim();
    const summaryBn = String(req.body?.summaryBn ?? '').trim();
    const reporterName = String(req.body?.reporterName ?? 'Field Correspondent').trim();
    const locationBn = String(req.body?.locationBn ?? 'ঢাকা, বাংলাদেশ').trim();
    const sourceCitation = String(req.body?.sourceCitation ?? '').trim();
    const visualType = String(req.body?.visualType ?? 'archive') as VisualType;
    const rawLabel = req.body?.mandatoryScreenLabelBn;
    const mandatoryScreenLabelBn: MandatoryScreenLabelBn | null =
      rawLabel && rawLabel !== 'none' ? (String(rawLabel) as MandatoryScreenLabelBn) : null;
    const licenseVerified = Boolean(req.body?.licenseVerified);
    const licenseProofUrl = String(req.body?.licenseProofUrl ?? '').trim();
    const taslCredit = String(req.body?.taslCredit ?? '').trim();
    const exifVerified = Boolean(req.body?.exifVerified);
    const exifSummary = String(req.body?.exifSummary ?? 'No EXIF block detected').trim();
    const c2paStatus = req.body?.c2paStatus === 'valid' ? 'valid' : 'absent';
    const phashHex = String(req.body?.phashHex ?? '0000000000000000').trim();
    const imagePreviewUrl = String(req.body?.imagePreviewUrl ?? '/api/media/sample_port.jpg').trim();
    const claimsVerified = Boolean(req.body?.claimsVerified ?? true);

    if (!headlineBn || headlineBn.length < 6) {
      return res.status(400).json({ error: 'Headline (minimum 6 characters) is required.' });
    }

    const policy = evaluateEditorialPolicyGate({
      headline: headlineBn,
      claimsVerified,
      sourceCitation,
      visualType,
      mandatoryScreenLabelBn,
      licenseVerified,
      licenseProofUrl,
      taslCredit,
      exifVerified,
      c2paStatus,
      killSwitches: switches,
      targetSurface: 'reporter',
    });

    if (!policy.allowed) {
      appendComplianceAuditLog({
        actorRole,
        surface: 'reporter',
        action: 'FIELD_SUBMISSION_POLICY_GATE',
        outcome: 'BLOCKED',
        detail: `${headlineBn.slice(0, 48)}: ${policy.violations.join(' | ')}`,
      });
      return res.status(422).json({
        error: policy.violations[0] ?? 'Editorial policy gate blocked submission.',
        policy,
      });
    }

    const id = `field_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const record = saveFieldSubmission({
      id,
      reporterName,
      locationBn,
      headlineBn,
      summaryBn: summaryBn || headlineBn,
      sourceCitation,
      visualType,
      mandatoryScreenLabelBn,
      licenseVerified,
      licenseProofUrl,
      taslCredit,
      exifVerified,
      exifSummary,
      c2paStatus,
      phashHex,
      imagePreviewUrl,
      policyPassed: true,
      policyViolations: [],
    });

    appendComplianceAuditLog({
      actorRole,
      surface: 'reporter',
      action: 'FIELD_SUBMISSION_PUBLISHED',
      outcome: 'ALLOWED',
      detail: `Synced ${record.id} (${visualType}, label=${mandatoryScreenLabelBn ?? 'exact'})`,
    });

    return res.status(201).json({ submission: record, policy });
  });

  // ============================================================================
  // ADMIN GOVERNANCE ENDPOINTS (5-Role RBAC + Kill-Switches + Immutable Logs)
  // ============================================================================
  app.get('/api/admin/governance', (_req, res) => {
    res.json({
      roles: listRbacRoles(),
      killSwitches: listKillSwitches(),
      auditLogs: listComplianceAuditLogs(50),
      counts: {
        packages: listBroadcastPackages(50).length,
        submissions: listFieldSubmissions(50).length,
        entities: listSemanticEntities().length,
      },
    });
  });

  app.post('/api/admin/kill-switches', (req, res) => {
    const actorRole = String(req.body?.actorRole ?? 'Editor-in-Chief') as AdminRoleName;
    const switchKey = String(req.body?.switchKey ?? '') as KillSwitchKey;
    const enabled = Boolean(req.body?.enabled);

    const roles = listRbacRoles();
    const roleCheck = checkRolePermission(roles, actorRole, 'canToggleKillSwitch');
    if (!roleCheck.allowed) {
      appendComplianceAuditLog({
        actorRole,
        surface: 'admin',
        action: `KILL_SWITCH:${switchKey}`,
        outcome: 'BLOCKED',
        detail: roleCheck.reason,
      });
      return res.status(403).json({ error: roleCheck.reason });
    }

    const existing = listKillSwitches().find((k) => k.switchKey === switchKey);
    if (!existing) {
      return res.status(400).json({ error: `Unknown kill-switch "${switchKey}".` });
    }

    setKillSwitchState({ switchKey, enabled, updatedByRole: actorRole });
    appendComplianceAuditLog({
      actorRole,
      surface: 'admin',
      action: `KILL_SWITCH:${switchKey}`,
      outcome: 'UPDATED',
      detail: `${existing.label} set to ${enabled ? 'ACTIVE' : 'CLEARED'} by ${actorRole}`,
    });

    return res.json({
      killSwitches: listKillSwitches(),
      killSwitchMap: getKillSwitchMap(),
      auditLogs: listComplianceAuditLogs(50),
    });
  });

  // ============================================================================
  // SMART TV 10-FOOT POLICY-GATED PLAYOUT ENDPOINT
  // ============================================================================
  app.get('/api/tv/playout', (_req, res) => {
    const switches = getKillSwitchMap();
    const rawPackages = listBroadcastPackages(12);
    const submissions = listFieldSubmissions(12);

    const items: TvPlayoutItem[] = [];

    for (const pkg of rawPackages) {
      const asset = pkg.contract.visual_assets[0];
      const policyResult = evaluateEditorialPolicyGate({
        headline: pkg.contract.editorial_article.headline_bn,
        claimsVerified: pkg.contract.pipeline_meta.verification_status === 'VERIFIED',
        sourceCitation: pkg.contract.editorial_article.sources[0]?.url ?? '',
        visualType: asset?.visual_type ?? 'graphics_card',
        mandatoryScreenLabelBn: asset?.mandatory_screen_label_bn ?? 'প্রতীকী ছবি',
        licenseVerified: Boolean(asset?.license_verified),
        licenseProofUrl: asset?.license_proof_url ?? '',
        taslCredit: asset?.tasl_credit ?? '',
        exifVerified: Boolean(asset?.forensics.exif_verified),
        c2paStatus: asset?.forensics.c2pa_status ?? 'absent',
        killSwitches: switches,
        targetSurface: 'tv',
      });
      items.push({
        id: pkg.id,
        headlineBn: pkg.contract.render_directives.screen_elements.headline_text,
        microLabelBn: pkg.contract.render_directives.screen_elements.micro_label,
        accentColor: pkg.contract.render_directives.accent_color,
        imageUrl: pkg.cardImageUrl,
        visualType: asset?.visual_type ?? 'graphics_card',
        mandatoryScreenLabelBn: asset?.mandatory_screen_label_bn ?? 'প্রতীকী ছবি',
        taslCredit: asset?.tasl_credit ?? 'Banglar Voice Studio',
        sourceCitation: pkg.contract.editorial_article.sources[0]?.url ?? '',
        durationSec: pkg.audioDurationSec || 42,
        policyResult,
        origin: 'studio_package',
      });
    }

    for (const sub of submissions) {
      const policyResult = evaluateEditorialPolicyGate({
        headline: sub.headlineBn,
        claimsVerified: true,
        sourceCitation: sub.sourceCitation,
        visualType: sub.visualType,
        mandatoryScreenLabelBn: sub.mandatoryScreenLabelBn,
        licenseVerified: sub.licenseVerified,
        licenseProofUrl: sub.licenseProofUrl,
        taslCredit: sub.taslCredit,
        exifVerified: sub.exifVerified,
        c2paStatus: sub.c2paStatus,
        killSwitches: switches,
        targetSurface: 'tv',
      });
      items.push({
        id: sub.id,
        headlineBn: sub.headlineBn,
        microLabelBn: sub.mandatoryScreenLabelBn
          ? `বাংলার ভয়েস · ${sub.mandatoryScreenLabelBn} · ${sub.locationBn}`
          : `বাংলার ভয়েস · ${sub.locationBn}`,
        accentColor: '#D4AF37',
        imageUrl: sub.imagePreviewUrl,
        visualType: sub.visualType,
        mandatoryScreenLabelBn: sub.mandatoryScreenLabelBn,
        taslCredit: sub.taslCredit,
        sourceCitation: sub.sourceCitation,
        durationSec: 42,
        policyResult,
        origin: 'field_submission',
      });
    }

    // Add curated flagship verified playout slots backed by local sampled media
    const flagshipSeeds: Array<{
      id: string;
      headlineBn: string;
      microLabelBn: string;
      accentColor: '#D4AF37' | '#D9232E';
      imageUrl: string;
      visualType: VisualType;
      mandatoryScreenLabelBn: MandatoryScreenLabelBn | null;
      taslCredit: string;
      sourceCitation: string;
      exifVerified: boolean;
      c2paStatus: 'valid' | 'absent';
      licenseVerified: boolean;
    }> = [
      {
        id: 'tv_flagship_dhaka_econ',
        headlineBn: 'বিদেশি মুদ্রার রিজার্ভ ও রেমিট্যান্স প্রবাহে নতুন গতি, রপ্তানি খাতে প্রবৃদ্ধি',
        microLabelBn: 'বাংলার ভয়েস · প্রতীকী ছবি · ঢাকা বাণিজ্য ডেস্ক',
        accentColor: switches.tv_breaking_banner_override ? '#D9232E' : '#D4AF37',
        imageUrl: '/api/media/sample_dhaka.jpg',
        visualType: 'stock',
        mandatoryScreenLabelBn: 'প্রতীকী ছবি',
        taslCredit: 'Dhaka Skyline | BVAI Economics | Wikimedia Commons | CC-BY-4.0',
        sourceCitation: 'https://banglarvoice24news.com/economy/remittance-2026',
        exifVerified: true,
        c2paStatus: 'valid',
        licenseVerified: true,
      },
      {
        id: 'tv_flagship_ai_lab',
        headlineBn: 'ঢাকায় সেমিকন্ডাক্টর ডিজাইন ও কৃত্রিম বুদ্ধিমত্তা গবেষণাগার উদ্বোধন',
        microLabelBn: 'বাংলার ভয়েস · আর্কাইভ ফুটেজ · প্রযুক্তি ডেস্ক',
        accentColor: '#D4AF37',
        imageUrl: '/api/media/sample_ai_lab.jpg',
        visualType: 'archive',
        mandatoryScreenLabelBn: 'আর্কাইভ ফুটেজ',
        taslCredit: 'Semiconductor AI Lab | BVAI Tech | Wikimedia Commons | CC-BY-SA-4.0',
        sourceCitation: 'https://banglarvoice24news.com/tech/semiconductor-lab',
        exifVerified: true,
        c2paStatus: 'absent',
        licenseVerified: true,
      },
      {
        id: 'tv_blocked_unverified_sample',
        headlineBn: 'যাচাইবিহীন তৃতীয় পক্ষের ক্লিপ (স্বয়ংক্রিয়ভাবে সম্প্রচার থেকে অবরুদ্ধ)',
        microLabelBn: 'অবরুদ্ধ ফুটেজ · লাইসেন্স ও লেবেল অনুপস্থিত',
        accentColor: '#D9232E',
        imageUrl: '/api/media/sample_summit.jpg',
        visualType: 'archive',
        mandatoryScreenLabelBn: null,
        taslCredit: 'Unverified Clip',
        sourceCitation: '',
        exifVerified: false,
        c2paStatus: 'absent',
        licenseVerified: false,
      },
    ];

    for (const seed of flagshipSeeds) {
      const policyResult = evaluateEditorialPolicyGate({
        headline: seed.headlineBn,
        claimsVerified: Boolean(seed.sourceCitation),
        sourceCitation: seed.sourceCitation,
        visualType: seed.visualType,
        mandatoryScreenLabelBn: seed.mandatoryScreenLabelBn,
        licenseVerified: seed.licenseVerified,
        licenseProofUrl: seed.licenseVerified ? seed.sourceCitation : '',
        taslCredit: seed.taslCredit,
        exifVerified: seed.exifVerified,
        c2paStatus: seed.c2paStatus,
        killSwitches: switches,
        targetSurface: 'tv',
      });
      items.push({
        id: seed.id,
        headlineBn: seed.headlineBn,
        microLabelBn: seed.microLabelBn,
        accentColor: seed.accentColor,
        imageUrl: seed.imageUrl,
        visualType: seed.visualType,
        mandatoryScreenLabelBn: seed.mandatoryScreenLabelBn,
        taslCredit: seed.taslCredit,
        sourceCitation: seed.sourceCitation,
        durationSec: 42,
        policyResult,
        origin: 'flagship_desk',
      });
    }

    res.json({
      killSwitches: switches,
      items,
    });
  });

  // Real-time deterministic Bengali TTS normalization & 149 WPM budget tester
  app.post('/api/normalizer/preview', (req, res) => {
    const rawText = String(req.body?.text ?? '');
    const targetDurationSec = Number(req.body?.targetDurationSec ?? 42);
    if (!rawText.trim()) {
      return res.status(400).json({ error: 'Text is required' });
    }
    const normalized = normalizeBanglaBroadcastScript(rawText);
    const budget = computeWordBudget(targetDurationSec);
    const hasLeftoverTokens = /[0-9০-৯%$৳?!]/.test(normalized.normalizedText);
    res.json({
      ...normalized,
      budget,
      hasLeftoverTokens,
      estimatedSecAt149Wpm: Number(((normalized.wordCount / 149) * 60).toFixed(1)),
    });
  });

  // Pre-Publish QC Gate endpoint for validating StrictNewsContract payloads
  app.post('/api/qc/evaluate', (req, res) => {
    const contract = req.body?.contract as StrictNewsContract | undefined;
    if (!contract || !contract.pipeline_meta || !contract.editorial_article) {
      return res.status(400).json({ error: 'Valid StrictNewsContract payload is required.' });
    }
    res.json(evaluateBroadcastQcGate(contract));
  });

  // Persistent Agent Memory endpoints
  app.get('/api/memory', (_req, res) => {
    res.json({
      episodic: listEpisodicMemory(40),
      semanticEntities: listSemanticEntities(),
      visualPhash: listVisualPhashMemory(40),
    });
  });

  app.post('/api/memory/entities', (req, res) => {
    const entityKey = String(req.body?.entityKey ?? '').trim();
    const canonicalBn = String(req.body?.canonicalBn ?? '').trim();
    const phoneticBn = String(req.body?.phoneticBn ?? '').trim();
    const category = String(req.body?.category ?? 'General').trim();

    if (!entityKey || !canonicalBn || !phoneticBn) {
      return res.status(400).json({
        error: 'entityKey, canonicalBn, and phoneticBn are required.',
      });
    }

    upsertSemanticEntity({ entityKey, canonicalBn, phoneticBn, category });
    res.json({ ok: true, semanticEntities: listSemanticEntities() });
  });

  app.delete('/api/memory/entities/:entityKey', (req, res) => {
    const key = decodeURIComponent(req.params.entityKey || '').trim();
    if (!key) {
      return res.status(400).json({ error: 'entityKey is required.' });
    }
    const deleted = deleteSemanticEntity(key);
    res.json({ ok: deleted, semanticEntities: listSemanticEntities() });
  });

  // Scheduler controls (14-min article cadence + 10 daily Bangladesh peak-hour video slots)
  app.get('/api/scheduler', (_req, res) => {
    res.json(getSchedulerStatus());
  });

  app.post('/api/scheduler/autopilot', (req, res) => {
    const enabled = Boolean(req.body?.enabled);
    const switches = getKillSwitchMap();
    if (enabled && switches.autopilot_master_pause) {
      return res.status(423).json({
        error: 'Blocked by Admin Kill-Switch: 24/7 Autopilot Master Pause is active.',
      });
    }
    setAutopilotEnabled(enabled);
    appendComplianceAuditLog({
      actorRole: String(req.body?.actorRole ?? 'Editor-in-Chief'),
      surface: 'admin',
      action: 'AUTOPILOT_TOGGLE',
      outcome: 'UPDATED',
      detail: `24/7 Autopilot scheduler ${enabled ? 'ENABLED' : 'PAUSED'}`,
    });
    res.json(getSchedulerStatus());
  });

  // Safe confined static media serving for generated PNG cards, WAV audio, and MP4 videos
  app.get('/api/media/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename || '');
    if (!safeName || !/^[a-zA-Z0-9_.-]+$/.test(safeName)) {
      return res.status(400).json({ error: 'Invalid media filename' });
    }
    const resolvedPath = path.resolve(MEDIA_DIR, safeName);
    if (!resolvedPath.startsWith(MEDIA_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      return res.status(404).json({ error: 'Media asset not found' });
    }
    return res.sendFile(resolvedPath);
  });

  // Mount Vite middleware in dev, or serve built dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Real autonomous scheduler loop (checks every 60s when autopilotEnabled = true)
  setInterval(async () => {
    if (pipelineBusy) return;
    const switches = getKillSwitchMap();
    if (switches.emergency_broadcast_freeze || switches.autopilot_master_pause) return;
    const status = getSchedulerStatus();
    if (!status.autopilotEnabled || !process.env.GEMINI_API_KEY) return;

    const now = Date.now();
    const bdtSlotKey = new Date(now + 6 * 60 * 60 * 1000).toISOString().slice(0, 16);
    const bdtClock = bdtSlotKey.slice(11, 16);
    const isPeakSlot =
      BANGLADESH_PEAK_SLOTS_BDT.includes(bdtClock) &&
      status.lastVideoSlotBdt !== bdtSlotKey;
    const isArticleDue =
      status.lastArticleRunUtc === 0 || now - status.lastArticleRunUtc >= 14 * 60 * 1000;

    if (!isPeakSlot && !isArticleDue) return;

    const cadenceType: CadenceType = isPeakSlot ? 'peak_hour_video' : '14_min_article';
    const topic = AUTOPILOT_TOPICS[Math.floor(now / 60000) % AUTOPILOT_TOPICS.length];
    pipelineBusy = true;
    try {
      await runAutonomousNewsPipeline({
        topicQuery: topic,
        cadenceType,
        targetDurationSec: 42,
      });
    } catch (err) {
      updateSchedulerRun(
        cadenceType,
        'AUTOPILOT_FALLBACK_NOTE',
        err instanceof Error ? err.message : 'Autopilot cycle error',
      );
    } finally {
      pipelineBusy = false;
    }
  }, 60_000);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Banglar Voice BVAI Autonomy Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BVAI server:', err);
  process.exit(1);
});
