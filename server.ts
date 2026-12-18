import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  checkAssistantRateLimit,
  extractBearerOrStaffToken,
  hashStaffPasscode,
  isValidAdminRole,
  issueStaffSessionToken,
  timingSafeTokenEqual,
  verifyStaffPasscode,
  verifyStaffSessionToken,
} from './server/auth.ts';
import { getCloudBridgeStatus } from './server/db.ts';
import {
  appendComplianceAuditLog,
  BANGLADESH_PEAK_SLOTS_BDT,
  bootstrapDatabaseBridge,
  deleteSemanticEntity,
  getClaimedStaffPasscode,
  getDecryptedAiProviderKey,
  getKillSwitchMap,
  getSchedulerStatus,
  listAiProviderKeyMetadata,
  listBroadcastPackages,
  listComplianceAuditLogs,
  listEpaperEditions,
  listEpisodicMemory,
  listFieldSubmissions,
  listKillSwitches,
  listNewsletterSubscribers,
  listPublicArticles,
  listRbacRoles,
  listSemanticEntities,
  listSocialPublishLogs,
  listVisualPhashMemory,
  listYouTubeVideos,
  MEDIA_DIR,
  recordSocialPublishLog,
  saveAiProviderKey,
  saveClaimedStaffPasscode,
  saveFieldSubmission,
  setAutopilotEnabled,
  setKillSwitchState,
  updateSchedulerRun,
  upsertNewsletterSubscriber,
  upsertSemanticEntity,
} from './server/memory.ts';
import { computeWordBudget, normalizeBanglaBroadcastScript } from './server/normalizer.ts';
import { runAutonomousNewsPipeline } from './server/pipeline.ts';
import { createInteraction, getModelRouterStatus } from './server/modelRouter.ts';
import { checkRolePermission, evaluateEditorialPolicyGate } from './server/policyGate.ts';
import { evaluateBroadcastQcGate } from './server/qcGate.ts';
import {
  generateBengaliSocialPhotoCard,
  runStudioFullE2ECheck,
} from './server/studioHealthCheck.ts';
import type {
  AdminRoleName,
  CadenceType,
  KillSwitchKey,
  MandatoryScreenLabelBn,
  RbacRoleRecord,
  StrictNewsContract,
  TvPlayoutItem,
  VisualType,
} from './server/types.ts';
import { inspectReporterMediaBuffer } from './server/visualForensics.ts';

const PORT = Number(process.env.PORT || 3000);
const AUTOPILOT_TOPICS = [
  'Bangladesh economy trade infrastructure port latest news',
  'Dhaka metro rail energy solar power Bangladesh latest update',
  'Bangladesh agriculture rice export climate news',
  'Global economy South Asia technology trade summit latest news',
];

let pipelineBusy = false;

interface AuthenticatedRequest extends Request {
  staffRole?: AdminRoleName;
  staffAuthMethod?: 'env_token' | 'session_jwt';
}

function resolveAuthenticatedStaff(req: Request): {
  authenticated: boolean;
  role: AdminRoleName | null;
  method: 'env_token' | 'session_jwt' | null;
} {
  const token = extractBearerOrStaffToken({
    authorization: req.headers.authorization,
    'x-bvai-staff-token': req.headers['x-bvai-staff-token'],
  });
  if (!token) {
    return { authenticated: false, role: null, method: null };
  }

  const envStaffToken = process.env.BVAI_STAFF_TOKEN?.trim();
  if (envStaffToken && timingSafeTokenEqual(token, envStaffToken)) {
    const requestedRole = String(
      req.headers['x-bvai-role'] ?? req.body?.actorRole ?? 'Editor-in-Chief',
    );
    const role: AdminRoleName = isValidAdminRole(requestedRole)
      ? requestedRole
      : 'Editor-in-Chief';
    return { authenticated: true, role, method: 'env_token' };
  }

  const session = verifyStaffSessionToken(token);
  if (session) {
    let effectiveRole: AdminRoleName = session.role;
    const requestedRole = req.body?.actorRole ?? req.headers['x-bvai-role'];
    // Only Editor-in-Chief session may test-scope down to a narrower role; lower roles cannot escalate
    if (
      session.role === 'Editor-in-Chief' &&
      typeof requestedRole === 'string' &&
      isValidAdminRole(requestedRole)
    ) {
      effectiveRole = requestedRole;
    }
    return { authenticated: true, role: effectiveRole, method: 'session_jwt' };
  }

  return { authenticated: false, role: null, method: null };
}

function requireStaffAuth(
  requiredPermission?: keyof Pick<
    RbacRoleRecord,
    | 'canSubmitField'
    | 'canVerifyForensics'
    | 'canProduceStudio'
    | 'canAirTv'
    | 'canToggleKillSwitch'
  >,
) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const auth = resolveAuthenticatedStaff(req);
    if (!auth.authenticated || !auth.role) {
      return res.status(401).json({
        error: 'Unauthorized: Valid BVAI_STAFF_TOKEN or Staff session required under /editorial-desk.',
      });
    }

    if (requiredPermission) {
      const roles = listRbacRoles();
      const check = checkRolePermission(roles, auth.role, requiredPermission);
      if (!check.allowed) {
        appendComplianceAuditLog({
          actorRole: auth.role,
          surface: 'admin',
          action: `RBAC:${requiredPermission}`,
          outcome: 'BLOCKED',
          detail: check.reason,
        });
        return res.status(403).json({ error: check.reason });
      }
    }

    req.staffRole = auth.role;
    req.staffAuthMethod = auth.method ?? undefined;
    next();
  };
}

async function startServer() {
  const dbMode = await bootstrapDatabaseBridge();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  // Ensure flagship sample images exist in MEDIA_DIR for safe cross-app Portal/TV/Field rendering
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

  // ============================================================================
  // PUBLIC ENDPOINTS (Reader Portal `/`, Media, Health, Newsletter, Capped AI)
  // Zero Staff Secrets or Control-Room Mutations Exposed
  // ============================================================================

  app.get('/api/health', (_req, res) => {
    const bridge = getCloudBridgeStatus();
    const switches = getKillSwitchMap();
    res.json({
      ok: true,
      service: 'banglar-voice-production-server',
      dbBackend: bridge.mode,
      cloudConfigured: bridge.cloudConfigured,
      cloudReady: bridge.cloudReady,
      geminiConfigured: Boolean(
        process.env.GEMINI_API_KEY?.trim() || getDecryptedAiProviderKey('gemini'),
      ),
      staffTokenConfigured: Boolean(process.env.BVAI_STAFF_TOKEN?.trim()),
      scheduler: getSchedulerStatus(),
      models: getModelRouterStatus(),
      killSwitches: switches,
    });
  });

  app.get('/api/public/feed', (_req, res) => {
    const switches = getKillSwitchMap();
    const bridge = getCloudBridgeStatus();
    res.json({
      articles: listPublicArticles(30),
      videos: listYouTubeVideos(4),
      epaperEditions: listEpaperEditions(6),
      killSwitches: {
        tv_breaking_banner_override: switches.tv_breaking_banner_override,
        emergency_broadcast_freeze: switches.emergency_broadcast_freeze,
      },
      dbBackend: bridge.mode,
    });
  });

  app.post('/api/public/newsletter', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const preferredEdition = String(req.body?.preferredEdition ?? 'daily_morning_bn').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'সঠিক ইমেইল ঠিকানা প্রদান করুন।' });
    }
    const subscriber = upsertNewsletterSubscriber(email, preferredEdition);
    return res.status(201).json({
      ok: true,
      subscriber: {
        id: subscriber.id,
        status: subscriber.status,
        preferredEdition: subscriber.preferredEdition,
        subscribedAtUtc: subscriber.subscribedAtUtc,
      },
    });
  });

  app.post('/api/public/assistant', async (req, res) => {
    const question = String(req.body?.question ?? '').trim();
    if (!question || question.length < 3 || question.length > 300) {
      return res.status(400).json({
        error: 'অনুগ্রহ করে ৩ থেকে ৩০০ অক্ষরের মধ্যে একটি প্রশ্ন লিখুন।',
      });
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const quota = checkAssistantRateLimit(`public_ai:${clientIp}`, 5, 15 * 60 * 1000);
    if (!quota.allowed) {
      return res.status(429).json({
        error: `দৈনিক/সেশন সীমা পূর্ণ হয়েছে (৫টি প্রশ্ন/১৫ মিনিট)। অনুগ্রহ করে ${quota.resetInSec} সেকেন্ড পর আবার চেষ্টা করুন।`,
        remaining: 0,
        resetInSec: quota.resetInSec,
      });
    }

    const published = listPublicArticles(8);
    const contextDigest = published
      .map(
        (a, idx) =>
          `[${idx + 1}] (${a.category}) ${a.headline}\nসারাংশ: ${a.deck}\nতথ্য: ${a.bodyParagraphs.slice(0, 2).join(' ')}\nসূত্র: ${a.sourceName}`,
      )
      .join('\n\n');

    const geminiKey =
      process.env.GEMINI_API_KEY?.trim() || getDecryptedAiProviderKey('gemini');

    if (geminiKey) {
      try {
        const aiClient = new GoogleGenAI({ apiKey: geminiKey });
        const result = await createInteraction(aiClient, {
          system_instruction:
            'You are the Banglar Voice verified reader assistant. Answer briefly (2-4 sentences) in standard Bangladeshi Bengali (প্রমিত বাংলা) strictly using ONLY the verified published articles supplied. Never invent facts, never mention internal systems, and cite the source name.',
          input: `Verified Articles:\n${contextDigest}\n\nReader Question: ${question}`,
          store: false,
        });
        const answerText = result.output_text?.trim();
        if (answerText) {
          return res.json({
            answerBn: answerText,
            citations: published.slice(0, 2).map((a) => ({
              title: a.headline,
              sourceName: a.sourceName,
            })),
            remaining: quota.remaining,
            limit: 5,
          });
        }
      } catch {
        // Fall through cleanly to deterministic grounded extraction
      }
    }

    const tokens = question
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 1);
    const matched =
      published.find((a) =>
        tokens.some((tok) =>
          `${a.headline} ${a.deck} ${a.category} ${a.bodyParagraphs.join(' ')}`
            .toLowerCase()
            .includes(tok),
        ),
      ) ?? published[0];

    const fallbackAnswer = matched
      ? `${matched.headline} — ${matched.deck} (যাচাইকৃত সূত্র: ${matched.sourceName})`
      : 'এই মুহূর্তে কোনো যাচাইকৃত প্রতিবেদন পাওয়া যায়নি।';

    return res.json({
      answerBn: fallbackAnswer,
      citations: matched
        ? [{ title: matched.headline, sourceName: matched.sourceName }]
        : [],
      remaining: quota.remaining,
      limit: 5,
    });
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

  // ============================================================================
  // EDITORIAL DESK AUTHENTICATION ROUTES (BVAI_STAFF_TOKEN / Claimed Passcode)
  // ============================================================================

  app.get('/api/editorial/auth/status', (req, res) => {
    const envConfigured = Boolean(process.env.BVAI_STAFF_TOKEN?.trim());
    const claimed = getClaimedStaffPasscode();
    const auth = resolveAuthenticatedStaff(req);
    const mode = envConfigured
      ? 'env_token'
      : claimed
        ? 'claimed_passcode'
        : 'setup_required';
    res.json({
      mode,
      authenticated: auth.authenticated,
      role: auth.role,
    });
  });

  app.post('/api/editorial/auth/claim', (req, res) => {
    if (process.env.BVAI_STAFF_TOKEN?.trim()) {
      return res.status(409).json({
        error: 'BVAI_STAFF_TOKEN is configured in server environment. Sign in using BVAI_STAFF_TOKEN.',
      });
    }
    if (getClaimedStaffPasscode()) {
      return res.status(409).json({
        error: 'Staff passcode has already been claimed. Sign in with existing credentials.',
      });
    }
    const passcode = String(req.body?.passcode ?? '').trim();
    const requestedRole = String(req.body?.role ?? 'Editor-in-Chief');
    const role: AdminRoleName = isValidAdminRole(requestedRole)
      ? requestedRole
      : 'Editor-in-Chief';

    if (passcode.length < 8) {
      return res.status(400).json({
        error: 'Staff passcode must be at least 8 characters.',
      });
    }

    const { hashHex, saltHex } = hashStaffPasscode(passcode);
    const saved = saveClaimedStaffPasscode({
      passcodeHash: hashHex,
      passcodeSalt: saltHex,
      claimedByRole: role,
    });
    if (!saved) {
      return res.status(409).json({ error: 'Staff passcode already claimed.' });
    }

    const sessionToken = issueStaffSessionToken(role);
    appendComplianceAuditLog({
      actorRole: role,
      surface: 'admin',
      action: 'STAFF_PASSCODE_CLAIMED',
      outcome: 'ALLOWED',
      detail: `Initial /editorial-desk staff credentials claimed by ${role}.`,
    });

    return res.status(201).json({ token: sessionToken, role });
  });

  app.post('/api/editorial/auth/login', (req, res) => {
    const passcode = String(req.body?.token ?? req.body?.passcode ?? '').trim();
    const requestedRole = String(req.body?.role ?? 'Editor-in-Chief');
    const role: AdminRoleName = isValidAdminRole(requestedRole)
      ? requestedRole
      : 'Editor-in-Chief';

    if (!passcode) {
      return res.status(401).json({ error: 'Staff token or passcode is required.' });
    }

    const envToken = process.env.BVAI_STAFF_TOKEN?.trim();
    let valid = false;
    if (envToken) {
      valid = timingSafeTokenEqual(passcode, envToken);
    } else {
      const claimed = getClaimedStaffPasscode();
      if (claimed) {
        valid = verifyStaffPasscode(passcode, claimed.passcodeHash, claimed.passcodeSalt);
      }
    }

    if (!valid) {
      appendComplianceAuditLog({
        actorRole: role,
        surface: 'admin',
        action: 'STAFF_LOGIN',
        outcome: 'BLOCKED',
        detail: 'Invalid BVAI_STAFF_TOKEN or staff passcode attempted on /editorial-desk.',
      });
      return res.status(401).json({ error: 'Invalid BVAI_STAFF_TOKEN or staff credentials.' });
    }

    const sessionToken = issueStaffSessionToken(role);
    appendComplianceAuditLog({
      actorRole: role,
      surface: 'admin',
      action: 'STAFF_LOGIN',
      outcome: 'ALLOWED',
      detail: `Staff session issued for ${role}.`,
    });

    return res.json({ token: sessionToken, role });
  });

  // ============================================================================
  // PROTECTED EDITORIAL CONTROL ROOM APIs (Require BVAI_STAFF_TOKEN + RBAC)
  // ============================================================================

  // Produce a complete verified broadcast package (Article + Strict JSON + Audio + MP4 Video)
  app.post(
    '/api/pipeline/produce',
    requireStaffAuth('canProduceStudio'),
    async (req: AuthenticatedRequest, res) => {
      const switches = getKillSwitchMap();
      const actorRole = req.staffRole ?? 'Broadcast Producer';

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
    },
  );

  // List produced broadcast packages (hydrated with live QC report) - Staff only
  app.get('/api/packages', requireStaffAuth(), (_req, res) => {
    const rawPackages = listBroadcastPackages(25);
    const packages = rawPackages.map((pkg) => ({
      ...pkg,
      qcReport: evaluateBroadcastQcGate(pkg.contract),
    }));
    res.json({ packages });
  });

  // REPORTER APP ENDPOINTS (EXIF/C2PA Forensics + Policy-Gated Field Ingestion)
  app.post(
    '/api/reporter/inspect-media',
    requireStaffAuth('canSubmitField'),
    async (req, res) => {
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
    },
  );

  app.get('/api/reporter/submissions', requireStaffAuth(), (_req, res) => {
    res.json({ submissions: listFieldSubmissions(30) });
  });

  app.post(
    '/api/reporter/submissions',
    requireStaffAuth('canSubmitField'),
    (req: AuthenticatedRequest, res) => {
      const actorRole = req.staffRole ?? 'Field Reporter';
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
    },
  );

  // ADMIN GOVERNANCE ENDPOINTS (5-Role RBAC + Kill-Switches + Encrypted Key Vault + Social Logs)
  app.get('/api/admin/governance', requireStaffAuth(), (_req, res) => {
    const bridge = getCloudBridgeStatus();
    res.json({
      roles: listRbacRoles(),
      killSwitches: listKillSwitches(),
      auditLogs: listComplianceAuditLogs(50),
      aiProviderKeys: listAiProviderKeyMetadata(),
      socialPublishLogs: listSocialPublishLogs(30),
      dbBackend: bridge.mode,
      counts: {
        packages: listBroadcastPackages(50).length,
        submissions: listFieldSubmissions(50).length,
        entities: listSemanticEntities().length,
        articles: listPublicArticles(50).length,
        videos: listYouTubeVideos(10).length,
        epaperEditions: listEpaperEditions(20).length,
        newsletterSubscribers: listNewsletterSubscribers(200).length,
      },
    });
  });

  app.post(
    '/api/admin/kill-switches',
    requireStaffAuth('canToggleKillSwitch'),
    (req: AuthenticatedRequest, res) => {
      const actorRole = req.staffRole ?? 'Editor-in-Chief';
      const switchKey = String(req.body?.switchKey ?? '') as KillSwitchKey;
      const enabled = Boolean(req.body?.enabled);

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
    },
  );

  app.post(
    '/api/admin/ai-keys',
    requireStaffAuth('canToggleKillSwitch'),
    (req: AuthenticatedRequest, res) => {
      const actorRole = req.staffRole ?? 'Editor-in-Chief';
      const providerId = String(req.body?.providerId ?? '').trim().toLowerCase();
      const displayName = String(req.body?.displayName ?? providerId).trim();
      const plaintextKey = String(req.body?.apiKey ?? '').trim();

      if (!/^[a-z0-9_-]{2,32}$/.test(providerId) || plaintextKey.length < 8) {
        return res.status(400).json({
          error: 'Valid providerId (2-32 chars) and apiKey (min 8 chars) are required.',
        });
      }

      const saved = saveAiProviderKey({
        providerId,
        displayName,
        plaintextKey,
        updatedByRole: actorRole,
      });

      appendComplianceAuditLog({
        actorRole,
        surface: 'admin',
        action: `AI_VAULT_KEY_UPSERT:${providerId}`,
        outcome: 'UPDATED',
        detail: `Encrypted AES-256-GCM vault key updated for ${displayName} (${saved.keyHint})`,
      });

      return res.status(201).json({ key: saved, aiProviderKeys: listAiProviderKeyMetadata() });
    },
  );

  app.post(
    '/api/admin/social-publish',
    requireStaffAuth('canProduceStudio'),
    (req: AuthenticatedRequest, res) => {
      const actorRole = req.staffRole ?? 'Broadcast Producer';
      const packageId = String(req.body?.packageId ?? '').trim();
      const channel = String(req.body?.channel ?? 'portal') as
        | 'youtube'
        | 'facebook'
        | 'x_wire'
        | 'portal'
        | 'tv_playout';
      const status = String(req.body?.status ?? 'published') as
        | 'published'
        | 'queued'
        | 'blocked';
      const externalRef = String(req.body?.externalRef ?? '').trim();
      const detail = String(req.body?.detail ?? '').trim();

      if (!packageId || !detail) {
        return res.status(400).json({ error: 'packageId and detail are required.' });
      }

      const log = recordSocialPublishLog({
        id: `soc_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        packageId,
        channel,
        status,
        externalRef,
        detail,
      });

      appendComplianceAuditLog({
        actorRole,
        surface: 'studio',
        action: `SOCIAL_PUBLISH:${channel}`,
        outcome: status === 'blocked' ? 'BLOCKED' : 'ALLOWED',
        detail: `${packageId}: ${detail}`,
      });

      return res.status(201).json({ log });
    },
  );

  // Bengali Social Photo Card PNG Generator (Staff only)
  app.post(
    '/api/social/photo-card',
    requireStaffAuth('canProduceStudio'),
    async (req, res) => {
      const headlineBn = String(
        req.body?.headlineBn ??
          'ঢাকার মেট্রো করিডোরে নতুন বাণিজ্যিক বিনিয়োগ, পরিবহন ব্যয় কমবে ১৮ শতাংশ',
      ).trim();
      const microLabelBn = String(
        req.body?.microLabelBn ?? 'বাংলার ভয়েস · প্রতীকী ছবি · যাচাইকৃত বুলেটিন',
      ).trim();
      const accentColor =
        req.body?.accentColor === '#D9232E' ? '#D9232E' : '#D4AF37';

      if (headlineBn.length < 4) {
        return res.status(400).json({ error: 'Valid headlineBn is required.' });
      }

      try {
        const cardId = `social_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
        const generated = await generateBengaliSocialPhotoCard({
          cardId,
          headlineBn,
          microLabelBn,
          accentColor,
        });
        return res.status(201).json({
          ok: true,
          cardUrl: generated.cardUrl,
          byteLength: generated.byteLength,
          pngSignatureValid: generated.pngSignatureValid,
          outbox: listSocialPublishLogs(10),
        });
      } catch (err) {
        return res.status(500).json({
          error: err instanceof Error ? err.message : 'Social PNG card generation failed.',
        });
      }
    },
  );

  app.get('/api/social/photo-card', requireStaffAuth(), async (req, res) => {
    try {
      const generated = await generateBengaliSocialPhotoCard({
        cardId: 'studio_preview_social',
        headlineBn: String(
          req.query?.headlineBn ??
            'ঢাকার মেট্রো করিডোরে নতুন বাণিজ্যিক বিনিয়োগ, পরিবহন ব্যয় কমবে ১৮ শতাংশ',
        ).trim(),
        microLabelBn: String(
          req.query?.microLabelBn ?? 'বাংলার ভয়েস · প্রতীকী ছবি · যাচাইকৃত বুলেটিন',
        ).trim(),
        accentColor: req.query?.accentColor === '#D9232E' ? '#D9232E' : '#D4AF37',
      });
      if (req.query?.format === 'png') {
        return res.type('image/png').sendFile(generated.cardOutPath);
      }
      return res.json({
        ok: true,
        cardUrl: generated.cardUrl,
        byteLength: generated.byteLength,
        pngSignatureValid: generated.pngSignatureValid,
        outbox: listSocialPublishLogs(10),
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to render preview PNG card.',
      });
    }
  });

  // Full 5-App & Content Health Check (Staff only: HTTP 401 without valid credentials)
  app.get('/api/studio/full-e2e-check', requireStaffAuth(), async (req: AuthenticatedRequest, res) => {
    try {
      const report = await runStudioFullE2ECheck();
      appendComplianceAuditLog({
        actorRole: req.staffRole ?? 'Broadcast Producer',
        surface: 'studio',
        action: 'STUDIO_FULL_E2E_CHECK',
        outcome: report.overallStatus === 'PASS' ? 'ALLOWED' : 'BLOCKED',
        detail: `${report.checks.filter((c) => c.status === 'PASS').length}/5 subsystems passed [${report.dbBackend}]`,
      });
      return res.json(report);
    } catch (err) {
      return res.status(500).json({
        ok: false,
        overallStatus: 'FAIL',
        error: err instanceof Error ? err.message : 'E2E check execution failed.',
      });
    }
  });

  // SMART TV 10-FOOT POLICY-GATED PLAYOUT ENDPOINT (Protected behind Staff Auth)
  app.get('/api/tv/playout', requireStaffAuth(), (_req, res) => {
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

  // Normalizer & Pre-Publish QC (Staff only)
  app.post('/api/normalizer/preview', requireStaffAuth(), (req, res) => {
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

  app.post('/api/qc/evaluate', requireStaffAuth(), (req, res) => {
    const contract = req.body?.contract as StrictNewsContract | undefined;
    if (!contract || !contract.pipeline_meta || !contract.editorial_article) {
      return res.status(400).json({ error: 'Valid StrictNewsContract payload is required.' });
    }
    res.json(evaluateBroadcastQcGate(contract));
  });

  // Persistent Agent Memory (Staff only)
  app.get('/api/memory', requireStaffAuth(), (_req, res) => {
    res.json({
      episodic: listEpisodicMemory(40),
      semanticEntities: listSemanticEntities(),
      visualPhash: listVisualPhashMemory(40),
    });
  });

  app.post(
    '/api/memory/entities',
    requireStaffAuth('canProduceStudio'),
    (req, res) => {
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
    },
  );

  app.delete(
    '/api/memory/entities/:entityKey',
    requireStaffAuth('canToggleKillSwitch'),
    (req, res) => {
      const key = decodeURIComponent(req.params.entityKey || '').trim();
      if (!key) {
        return res.status(400).json({ error: 'entityKey is required.' });
      }
      const deleted = deleteSemanticEntity(key);
      res.json({ ok: deleted, semanticEntities: listSemanticEntities() });
    },
  );

  // Scheduler controls (Staff only)
  app.get('/api/scheduler', requireStaffAuth(), (_req, res) => {
    res.json(getSchedulerStatus());
  });

  app.post(
    '/api/scheduler/autopilot',
    requireStaffAuth('canToggleKillSwitch'),
    (req: AuthenticatedRequest, res) => {
      const enabled = Boolean(req.body?.enabled);
      const switches = getKillSwitchMap();
      if (enabled && switches.autopilot_master_pause) {
        return res.status(423).json({
          error: 'Blocked by Admin Kill-Switch: 24/7 Autopilot Master Pause is active.',
        });
      }
      setAutopilotEnabled(enabled);
      appendComplianceAuditLog({
        actorRole: req.staffRole ?? 'Editor-in-Chief',
        surface: 'admin',
        action: 'AUTOPILOT_TOGGLE',
        outcome: 'UPDATED',
        detail: `24/7 Autopilot scheduler ${enabled ? 'ENABLED' : 'PAUSED'}`,
      });
      res.json(getSchedulerStatus());
    },
  );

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
    if (!status.autopilotEnabled) return;
    const geminiKey =
      process.env.GEMINI_API_KEY?.trim() || getDecryptedAiProviderKey('gemini');
    if (!geminiKey) return;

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
    console.log(
      `Banglar Voice Production Server running on http://0.0.0.0:${PORT} [db=${dbMode}]`,
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start BVAI server:', err);
  process.exit(1);
});
