import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  computeJaccardOverlap,
  getBdtTimestamp,
  hammingDistanceHex64,
} from './memoryUtils.ts';
import { DEFAULT_SEMANTIC_ENTITIES } from './normalizerCore.ts';
import { DEFAULT_RBAC_ROLES } from './policyGate.ts';
import type {
  AdminRoleName,
  BroadcastPackageRecord,
  CadenceType,
  ComplianceAuditLogRecord,
  FieldSubmissionRecord,
  KillSwitchKey,
  KillSwitchRecord,
  MandatoryScreenLabelBn,
  RbacRoleRecord,
  VisualType,
} from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const MEDIA_DIR = path.join(DATA_DIR, 'media');
const DB_PATH = path.join(DATA_DIR, 'bvai_newsroom.db');

fs.mkdirSync(MEDIA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS episodic_memory (
    id TEXT PRIMARY KEY,
    dedup_hash TEXT NOT NULL UNIQUE,
    topic_normalized TEXT NOT NULL,
    headline_bn TEXT NOT NULL,
    summary_bn TEXT NOT NULL,
    cadence_type TEXT NOT NULL,
    published_at_utc INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS semantic_entities (
    entity_key TEXT PRIMARY KEY,
    canonical_bn TEXT NOT NULL,
    phonetic_bn TEXT NOT NULL,
    category TEXT NOT NULL,
    updated_at_utc INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS visual_phash_memory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phash_hex TEXT NOT NULL,
    source_url TEXT NOT NULL,
    source_platform TEXT NOT NULL,
    tasl_credit TEXT NOT NULL,
    used_at_utc INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS broadcast_packages (
    id TEXT PRIMARY KEY,
    topic_query TEXT NOT NULL,
    contract_json TEXT NOT NULL,
    card_image_path TEXT NOT NULL,
    audio_path TEXT,
    video_path TEXT,
    tts_engine_used TEXT NOT NULL,
    audio_duration_sec REAL NOT NULL,
    phash_hex TEXT NOT NULL,
    verification_notes_json TEXT NOT NULL,
    created_at_utc INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS scheduler_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slot_bdt TEXT NOT NULL,
    cadence_type TEXT NOT NULL,
    status TEXT NOT NULL,
    detail TEXT NOT NULL,
    created_at_utc INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS scheduler_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    autopilot_enabled INTEGER NOT NULL DEFAULT 0,
    last_article_run_utc INTEGER NOT NULL DEFAULT 0,
    last_video_slot_bdt TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS field_submissions (
    id TEXT PRIMARY KEY,
    reporter_name TEXT NOT NULL,
    location_bn TEXT NOT NULL,
    headline_bn TEXT NOT NULL,
    summary_bn TEXT NOT NULL,
    source_citation TEXT NOT NULL,
    visual_type TEXT NOT NULL,
    mandatory_screen_label_bn TEXT,
    license_verified INTEGER NOT NULL,
    license_proof_url TEXT NOT NULL,
    tasl_credit TEXT NOT NULL,
    exif_verified INTEGER NOT NULL,
    exif_summary TEXT NOT NULL,
    c2pa_status TEXT NOT NULL,
    phash_hex TEXT NOT NULL,
    image_preview_url TEXT NOT NULL,
    policy_passed INTEGER NOT NULL,
    policy_violations_json TEXT NOT NULL,
    created_at_utc INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_rbac_roles (
    role_name TEXT PRIMARY KEY,
    label_bn TEXT NOT NULL,
    can_submit_field INTEGER NOT NULL,
    can_verify_forensics INTEGER NOT NULL,
    can_produce_studio INTEGER NOT NULL,
    can_air_tv INTEGER NOT NULL,
    can_toggle_kill_switch INTEGER NOT NULL,
    description TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_kill_switches (
    switch_key TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    description TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 0,
    updated_by_role TEXT NOT NULL,
    updated_at_utc INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS compliance_audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_role TEXT NOT NULL,
    surface TEXT NOT NULL,
    action TEXT NOT NULL,
    outcome TEXT NOT NULL,
    detail TEXT NOT NULL,
    created_at_utc INTEGER NOT NULL
  );
`);

db.prepare(
  `INSERT OR IGNORE INTO scheduler_config (id, autopilot_enabled, last_article_run_utc, last_video_slot_bdt)
   VALUES (1, 0, 0, '')`,
).run();

const upsertEntityStmt = db.prepare(`
  INSERT OR IGNORE INTO semantic_entities (entity_key, canonical_bn, phonetic_bn, category, updated_at_utc)
  VALUES (?, ?, ?, ?, ?)
`);

const nowUtc = Date.now();
for (const e of DEFAULT_SEMANTIC_ENTITIES) {
  upsertEntityStmt.run(e.entity_key, e.canonical_bn, e.phonetic_bn, e.category, nowUtc);
}

const seedRoleStmt = db.prepare(`
  INSERT OR IGNORE INTO admin_rbac_roles
  (role_name, label_bn, can_submit_field, can_verify_forensics, can_produce_studio, can_air_tv, can_toggle_kill_switch, description)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

for (const role of DEFAULT_RBAC_ROLES) {
  seedRoleStmt.run(
    role.roleName,
    role.labelBn,
    role.canSubmitField ? 1 : 0,
    role.canVerifyForensics ? 1 : 0,
    role.canProduceStudio ? 1 : 0,
    role.canAirTv ? 1 : 0,
    role.canToggleKillSwitch ? 1 : 0,
    role.description,
  );
}

const seedSwitchStmt = db.prepare(`
  INSERT OR IGNORE INTO admin_kill_switches (switch_key, label, description, enabled, updated_by_role, updated_at_utc)
  VALUES (?, ?, ?, ?, ?, ?)
`);

seedSwitchStmt.run(
  'emergency_broadcast_freeze',
  'Emergency Broadcast Freeze',
  'Halts TV 16:9 playout airing and autonomous Studio package production immediately.',
  0,
  'Editor-in-Chief',
  nowUtc,
);
seedSwitchStmt.run(
  'block_unverified_assets',
  'Block Unverified EXIF/C2PA Assets',
  'Rejects any photographic asset across Reporter, Studio, and TV that lacks EXIF or C2PA provenance.',
  0,
  'Compliance Auditor',
  nowUtc,
);
seedSwitchStmt.run(
  'autopilot_master_pause',
  '24/7 Autopilot Master Pause',
  'Overrides scheduled 14-min article and peak-hour video automation.',
  0,
  'Editor-in-Chief',
  nowUtc,
);
seedSwitchStmt.run(
  'tv_breaking_banner_override',
  'Signal Red (#D9232E) Breaking Banner',
  'Activates high-priority Signal Red breaking news strip across Reader and TV Playout.',
  1,
  'Editor-in-Chief',
  nowUtc,
);

const auditCountRow = db
  .prepare(`SELECT COUNT(*) AS cnt FROM compliance_audit_logs`)
  .get() as { cnt: number };
if (auditCountRow.cnt === 0) {
  db.prepare(
    `INSERT INTO compliance_audit_logs (actor_role, surface, action, outcome, detail, created_at_utc)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    'Compliance Auditor',
    'admin',
    'SYSTEM_BOOTSTRAP_POLICY_AUDIT',
    'ALLOWED',
    'Initialized 5-Role RBAC matrix, TASL copyright lock, and mandatory screen label gate.',
    nowUtc,
  );
}

export { getBdtTimestamp, hammingDistanceHex64 };

export function checkEpisodicDuplicate72h(
  dedupHash: string,
  topicNormalized: string,
  headlineBn = '',
): {
  isDuplicate: boolean;
  matchedHeadline?: string;
  matchedAgeHours?: number;
} {
  const cutoff = Date.now() - 72 * 60 * 60 * 1000;
  const exactRow = db
    .prepare(
      `SELECT headline_bn, published_at_utc FROM episodic_memory WHERE dedup_hash = ? AND published_at_utc >= ?`,
    )
    .get(dedupHash, cutoff) as { headline_bn: string; published_at_utc: number } | undefined;

  if (exactRow) {
    return {
      isDuplicate: true,
      matchedHeadline: exactRow.headline_bn,
      matchedAgeHours: Math.round((Date.now() - exactRow.published_at_utc) / 3600000),
    };
  }

  const recentRows = db
    .prepare(
      `SELECT topic_normalized, headline_bn, published_at_utc FROM episodic_memory WHERE published_at_utc >= ?`,
    )
    .all(cutoff) as Array<{
    topic_normalized: string;
    headline_bn: string;
    published_at_utc: number;
  }>;

  for (const row of recentRows) {
    const topicOverlap = computeJaccardOverlap(topicNormalized, row.topic_normalized);
    const headlineOverlap = headlineBn
      ? computeJaccardOverlap(headlineBn, row.headline_bn)
      : 0;
    if (topicOverlap >= 0.65 || headlineOverlap >= 0.68) {
      return {
        isDuplicate: true,
        matchedHeadline: row.headline_bn,
        matchedAgeHours: Math.round((Date.now() - row.published_at_utc) / 3600000),
      };
    }
  }

  return { isDuplicate: false };
}

export function recordEpisodicMemory(entry: {
  id: string;
  dedupHash: string;
  topicNormalized: string;
  headlineBn: string;
  summaryBn: string;
  cadenceType: CadenceType;
}) {
  db.prepare(
    `INSERT OR REPLACE INTO episodic_memory (id, dedup_hash, topic_normalized, headline_bn, summary_bn, cadence_type, published_at_utc)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    entry.id,
    entry.dedupHash,
    entry.topicNormalized,
    entry.headlineBn,
    entry.summaryBn,
    entry.cadenceType,
    Date.now(),
  );
}

export function listEpisodicMemory(limit = 50) {
  const cutoff = Date.now() - 72 * 60 * 60 * 1000;
  return db
    .prepare(
      `SELECT id, dedup_hash, topic_normalized, headline_bn, summary_bn, cadence_type, published_at_utc
       FROM episodic_memory
       WHERE published_at_utc >= ?
       ORDER BY published_at_utc DESC
       LIMIT ?`,
    )
    .all(cutoff, limit) as Array<{
    id: string;
    dedup_hash: string;
    topic_normalized: string;
    headline_bn: string;
    summary_bn: string;
    cadence_type: string;
    published_at_utc: number;
  }>;
}

export function listSemanticEntities() {
  return db
    .prepare(
      `SELECT entity_key, canonical_bn, phonetic_bn, category, updated_at_utc
       FROM semantic_entities
       ORDER BY updated_at_utc DESC, entity_key ASC`,
    )
    .all() as Array<{
    entity_key: string;
    canonical_bn: string;
    phonetic_bn: string;
    category: string;
    updated_at_utc: number;
  }>;
}

export function upsertSemanticEntity(entity: {
  entityKey: string;
  canonicalBn: string;
  phoneticBn: string;
  category: string;
}) {
  db.prepare(
    `INSERT INTO semantic_entities (entity_key, canonical_bn, phonetic_bn, category, updated_at_utc)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(entity_key) DO UPDATE SET
       canonical_bn = excluded.canonical_bn,
       phonetic_bn = excluded.phonetic_bn,
       category = excluded.category,
       updated_at_utc = excluded.updated_at_utc`,
  ).run(
    entity.entityKey.trim(),
    entity.canonicalBn.trim(),
    entity.phoneticBn.trim(),
    entity.category.trim() || 'General',
    Date.now(),
  );
}

export function deleteSemanticEntity(entityKey: string): boolean {
  const result = db
    .prepare(`DELETE FROM semantic_entities WHERE entity_key = ?`)
    .run(entityKey.trim());
  return Number(result.changes) > 0;
}

export function isVisualPhashDuplicate(phashHex: string, threshold = 6): boolean {
  const rows = db
    .prepare(`SELECT phash_hex FROM visual_phash_memory ORDER BY used_at_utc DESC LIMIT 300`)
    .all() as Array<{ phash_hex: string }>;
  for (const row of rows) {
    if (hammingDistanceHex64(phashHex, row.phash_hex) <= threshold) {
      return true;
    }
  }
  return false;
}

export function recordVisualPhash(entry: {
  phashHex: string;
  sourceUrl: string;
  sourcePlatform: string;
  taslCredit: string;
}) {
  db.prepare(
    `INSERT INTO visual_phash_memory (phash_hex, source_url, source_platform, tasl_credit, used_at_utc)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(entry.phashHex, entry.sourceUrl, entry.sourcePlatform, entry.taslCredit, Date.now());
}

export function listVisualPhashMemory(limit = 40) {
  return db
    .prepare(
      `SELECT id, phash_hex, source_url, source_platform, tasl_credit, used_at_utc
       FROM visual_phash_memory
       ORDER BY used_at_utc DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: number;
    phash_hex: string;
    source_url: string;
    source_platform: string;
    tasl_credit: string;
    used_at_utc: number;
  }>;
}

export function saveBroadcastPackage(pkg: {
  id: string;
  topicQuery: string;
  contract: unknown;
  cardImagePath: string;
  audioPath: string | null;
  videoPath: string | null;
  ttsEngineUsed: string;
  audioDurationSec: number;
  phashHex: string;
  verificationNotes: string[];
}) {
  db.prepare(
    `INSERT OR REPLACE INTO broadcast_packages
     (id, topic_query, contract_json, card_image_path, audio_path, video_path, tts_engine_used, audio_duration_sec, phash_hex, verification_notes_json, created_at_utc)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    pkg.id,
    pkg.topicQuery,
    JSON.stringify(pkg.contract),
    pkg.cardImagePath,
    pkg.audioPath,
    pkg.videoPath,
    pkg.ttsEngineUsed,
    pkg.audioDurationSec,
    pkg.phashHex,
    JSON.stringify(pkg.verificationNotes),
    Date.now(),
  );
}

export function listBroadcastPackages(limit = 25): BroadcastPackageRecord[] {
  const rows = db
    .prepare(
      `SELECT id, topic_query, contract_json, card_image_path, audio_path, video_path, tts_engine_used, audio_duration_sec, phash_hex, verification_notes_json, created_at_utc
       FROM broadcast_packages
       ORDER BY created_at_utc DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: string;
    topic_query: string;
    contract_json: string;
    card_image_path: string;
    audio_path: string | null;
    video_path: string | null;
    tts_engine_used: string;
    audio_duration_sec: number;
    phash_hex: string;
    verification_notes_json: string;
    created_at_utc: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    topicQuery: r.topic_query,
    contract: JSON.parse(r.contract_json),
    cardImageUrl: `/api/media/${path.basename(r.card_image_path)}`,
    audioUrl: r.audio_path ? `/api/media/${path.basename(r.audio_path)}` : null,
    videoUrl: r.video_path ? `/api/media/${path.basename(r.video_path)}` : null,
    ttsEngineUsed: r.tts_engine_used,
    audioDurationSec: r.audio_duration_sec,
    phashHex: r.phash_hex,
    verificationNotes: JSON.parse(r.verification_notes_json),
    createdAtUtc: new Date(r.created_at_utc).toISOString(),
  }));
}

export const BANGLADESH_PEAK_SLOTS_BDT = [
  '08:00',
  '10:00',
  '12:00',
  '14:00',
  '16:00',
  '18:00',
  '19:30',
  '20:30',
  '21:30',
  '22:30',
];

export function getSchedulerStatus() {
  const cfg = db
    .prepare(
      `SELECT autopilot_enabled, last_article_run_utc, last_video_slot_bdt FROM scheduler_config WHERE id = 1`,
    )
    .get() as {
    autopilot_enabled: number;
    last_article_run_utc: number;
    last_video_slot_bdt: string;
  };
  const logs = db
    .prepare(
      `SELECT id, slot_bdt, cadence_type, status, detail, created_at_utc
       FROM scheduler_logs
       ORDER BY created_at_utc DESC
       LIMIT 20`,
    )
    .all() as Array<{
    id: number;
    slot_bdt: string;
    cadence_type: string;
    status: string;
    detail: string;
    created_at_utc: number;
  }>;

  const bdtNow = new Date(Date.now() + 6 * 60 * 60 * 1000);
  const bdtClock = bdtNow.toISOString().slice(11, 16);
  const nextVideoSlot =
    BANGLADESH_PEAK_SLOTS_BDT.find((s) => s > bdtClock) ?? BANGLADESH_PEAK_SLOTS_BDT[0];

  const nextArticleAtUtc =
    cfg.last_article_run_utc > 0
      ? cfg.last_article_run_utc + 14 * 60 * 1000
      : Date.now() + 14 * 60 * 1000;

  return {
    autopilotEnabled: Boolean(cfg.autopilot_enabled),
    lastArticleRunUtc: cfg.last_article_run_utc,
    nextArticleAtUtc,
    lastVideoSlotBdt: cfg.last_video_slot_bdt,
    currentBdtClock: bdtClock,
    nextPeakVideoSlotBdt: nextVideoSlot,
    dailyPeakVideoSlots: BANGLADESH_PEAK_SLOTS_BDT,
    logs,
  };
}

export function setAutopilotEnabled(enabled: boolean) {
  db.prepare(`UPDATE scheduler_config SET autopilot_enabled = ? WHERE id = 1`).run(
    enabled ? 1 : 0,
  );
}

export function updateSchedulerRun(cadenceType: CadenceType, status: string, detail: string) {
  const slotBdt = getBdtTimestamp();
  const now = Date.now();
  if (cadenceType === '14_min_article') {
    db.prepare(`UPDATE scheduler_config SET last_article_run_utc = ? WHERE id = 1`).run(now);
  } else {
    db.prepare(`UPDATE scheduler_config SET last_video_slot_bdt = ? WHERE id = 1`).run(
      slotBdt.slice(0, 16),
    );
  }
  db.prepare(
    `INSERT INTO scheduler_logs (slot_bdt, cadence_type, status, detail, created_at_utc)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(slotBdt, cadenceType, status, detail, now);
}

// ============================================================================
// REPORTER FIELD INGESTION + ADMIN RBAC & KILL-SWITCH GOVERNANCE
// ============================================================================

export function appendComplianceAuditLog(entry: {
  actorRole: string;
  surface: 'reader' | 'reporter' | 'studio' | 'admin' | 'tv';
  action: string;
  outcome: 'ALLOWED' | 'BLOCKED' | 'UPDATED';
  detail: string;
}) {
  db.prepare(
    `INSERT INTO compliance_audit_logs (actor_role, surface, action, outcome, detail, created_at_utc)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(entry.actorRole, entry.surface, entry.action, entry.outcome, entry.detail, Date.now());
}

export function listComplianceAuditLogs(limit = 40): ComplianceAuditLogRecord[] {
  const rows = db
    .prepare(
      `SELECT id, actor_role, surface, action, outcome, detail, created_at_utc
       FROM compliance_audit_logs
       ORDER BY id DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: number;
    actor_role: string;
    surface: ComplianceAuditLogRecord['surface'];
    action: string;
    outcome: ComplianceAuditLogRecord['outcome'];
    detail: string;
    created_at_utc: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    actorRole: r.actor_role,
    surface: r.surface,
    action: r.action,
    outcome: r.outcome,
    detail: r.detail,
    createdAtUtc: new Date(r.created_at_utc).toISOString(),
  }));
}

export function listRbacRoles(): RbacRoleRecord[] {
  const rows = db
    .prepare(
      `SELECT role_name, label_bn, can_submit_field, can_verify_forensics, can_produce_studio, can_air_tv, can_toggle_kill_switch, description
       FROM admin_rbac_roles`,
    )
    .all() as Array<{
    role_name: AdminRoleName;
    label_bn: string;
    can_submit_field: number;
    can_verify_forensics: number;
    can_produce_studio: number;
    can_air_tv: number;
    can_toggle_kill_switch: number;
    description: string;
  }>;

  return rows.map((r) => ({
    roleName: r.role_name,
    labelBn: r.label_bn,
    canSubmitField: Boolean(r.can_submit_field),
    canVerifyForensics: Boolean(r.can_verify_forensics),
    canProduceStudio: Boolean(r.can_produce_studio),
    canAirTv: Boolean(r.can_air_tv),
    canToggleKillSwitch: Boolean(r.can_toggle_kill_switch),
    description: r.description,
  }));
}

export function listKillSwitches(): KillSwitchRecord[] {
  const rows = db
    .prepare(
      `SELECT switch_key, label, description, enabled, updated_by_role, updated_at_utc
       FROM admin_kill_switches`,
    )
    .all() as Array<{
    switch_key: KillSwitchKey;
    label: string;
    description: string;
    enabled: number;
    updated_by_role: AdminRoleName;
    updated_at_utc: number;
  }>;

  return rows.map((r) => ({
    switchKey: r.switch_key,
    label: r.label,
    description: r.description,
    enabled: Boolean(r.enabled),
    updatedByRole: r.updated_by_role,
    updatedAtUtc: new Date(r.updated_at_utc).toISOString(),
  }));
}

export function getKillSwitchMap(): Record<KillSwitchKey, boolean> {
  const list = listKillSwitches();
  const map: Record<KillSwitchKey, boolean> = {
    emergency_broadcast_freeze: false,
    block_unverified_assets: false,
    autopilot_master_pause: false,
    tv_breaking_banner_override: false,
  };
  for (const item of list) {
    map[item.switchKey] = item.enabled;
  }
  return map;
}

export function setKillSwitchState(params: {
  switchKey: KillSwitchKey;
  enabled: boolean;
  updatedByRole: AdminRoleName;
}) {
  const now = Date.now();
  db.prepare(
    `UPDATE admin_kill_switches
     SET enabled = ?, updated_by_role = ?, updated_at_utc = ?
     WHERE switch_key = ?`,
  ).run(params.enabled ? 1 : 0, params.updatedByRole, now, params.switchKey);

  if (params.switchKey === 'autopilot_master_pause' && params.enabled) {
    setAutopilotEnabled(false);
  }
}

export function saveFieldSubmission(entry: {
  id: string;
  reporterName: string;
  locationBn: string;
  headlineBn: string;
  summaryBn: string;
  sourceCitation: string;
  visualType: VisualType;
  mandatoryScreenLabelBn: MandatoryScreenLabelBn | null;
  licenseVerified: boolean;
  licenseProofUrl: string;
  taslCredit: string;
  exifVerified: boolean;
  exifSummary: string;
  c2paStatus: 'valid' | 'absent';
  phashHex: string;
  imagePreviewUrl: string;
  policyPassed: boolean;
  policyViolations: string[];
}): FieldSubmissionRecord {
  const now = Date.now();
  db.prepare(
    `INSERT OR REPLACE INTO field_submissions
     (id, reporter_name, location_bn, headline_bn, summary_bn, source_citation, visual_type, mandatory_screen_label_bn,
      license_verified, license_proof_url, tasl_credit, exif_verified, exif_summary, c2pa_status, phash_hex, image_preview_url,
      policy_passed, policy_violations_json, created_at_utc)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    entry.id,
    entry.reporterName,
    entry.locationBn,
    entry.headlineBn,
    entry.summaryBn,
    entry.sourceCitation,
    entry.visualType,
    entry.mandatoryScreenLabelBn,
    entry.licenseVerified ? 1 : 0,
    entry.licenseProofUrl,
    entry.taslCredit,
    entry.exifVerified ? 1 : 0,
    entry.exifSummary,
    entry.c2paStatus,
    entry.phashHex,
    entry.imagePreviewUrl,
    entry.policyPassed ? 1 : 0,
    JSON.stringify(entry.policyViolations),
    now,
  );

  return {
    ...entry,
    syncStatus: 'synced',
    createdAtUtc: new Date(now).toISOString(),
  };
}

export function listFieldSubmissions(limit = 30): FieldSubmissionRecord[] {
  const rows = db
    .prepare(
      `SELECT id, reporter_name, location_bn, headline_bn, summary_bn, source_citation, visual_type, mandatory_screen_label_bn,
              license_verified, license_proof_url, tasl_credit, exif_verified, exif_summary, c2pa_status, phash_hex, image_preview_url,
              policy_passed, policy_violations_json, created_at_utc
       FROM field_submissions
       ORDER BY created_at_utc DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: string;
    reporter_name: string;
    location_bn: string;
    headline_bn: string;
    summary_bn: string;
    source_citation: string;
    visual_type: VisualType;
    mandatory_screen_label_bn: MandatoryScreenLabelBn | null;
    license_verified: number;
    license_proof_url: string;
    tasl_credit: string;
    exif_verified: number;
    exif_summary: string;
    c2pa_status: 'valid' | 'absent';
    phash_hex: string;
    image_preview_url: string;
    policy_passed: number;
    policy_violations_json: string;
    created_at_utc: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    reporterName: r.reporter_name,
    locationBn: r.location_bn,
    headlineBn: r.headline_bn,
    summaryBn: r.summary_bn,
    sourceCitation: r.source_citation,
    visualType: r.visual_type,
    mandatoryScreenLabelBn: r.mandatory_screen_label_bn,
    licenseVerified: Boolean(r.license_verified),
    licenseProofUrl: r.license_proof_url,
    taslCredit: r.tasl_credit,
    exifVerified: Boolean(r.exif_verified),
    exifSummary: r.exif_summary,
    c2paStatus: r.c2pa_status,
    phashHex: r.phash_hex,
    imagePreviewUrl: r.image_preview_url,
    policyPassed: Boolean(r.policy_passed),
    policyViolations: JSON.parse(r.policy_violations_json),
    syncStatus: 'synced',
    createdAtUtc: new Date(r.created_at_utc).toISOString(),
  }));
}

// Seed initial field desk assets on disk + DB if empty
const seedSubmissionCount = db
  .prepare(`SELECT COUNT(*) AS cnt FROM field_submissions`)
  .get() as { cnt: number };

if (seedSubmissionCount.cnt === 0) {
  const sampleSrc = path.resolve(
    process.cwd(),
    'src/assets/images/chittagong_port_dawn_1797377646183.jpg',
  );
  const sampleDest = path.join(MEDIA_DIR, 'seed_field_port.jpg');
  if (fs.existsSync(sampleSrc) && !fs.existsSync(sampleDest)) {
    fs.copyFileSync(sampleSrc, sampleDest);
  }
  saveFieldSubmission({
    id: 'field_seed_ctg_01',
    reporterName: 'মাহমুদুল হাসান (চট্টগ্রাম ব্যুরো)',
    locationBn: 'চট্টগ্রাম বন্দর, বাংলাদেশ',
    headlineBn: 'চট্টগ্রাম বন্দরে নতুন কনটেইনার স্ক্যানার ও অটোমেটেড টার্মিনাল কার্যক্রম শুরু',
    summaryBn:
      'বন্দর কর্তৃপক্ষ জানিয়েছে, নতুন অটোমেটেড গেট চালুর ফলে পণ্য খালাসের সময় শতকরা বাইশ ভাগ কমে আসবে এবং রপ্তানি সূচি আরও দ্রুত হবে।',
    sourceCitation: 'https://banglarvoice24news.com/field/chittagong-port-dispatch',
    visualType: 'archive',
    mandatoryScreenLabelBn: 'আর্কাইভ ফুটেজ',
    licenseVerified: true,
    licenseProofUrl: 'https://commons.wikimedia.org/wiki/File:Chittagong_Port_Container_Terminal.jpg',
    taslCredit: 'Chittagong Port Dawn | BVAI Field Bureau | Wikimedia Commons | CC-BY-4.0',
    exifVerified: true,
    exifSummary: 'Camera: Sony ILCE-7M4 | Date: 2026-12-15 | GPS: Verified',
    c2paStatus: 'valid',
    phashHex: 'a4c8e291b3f04d12',
    imagePreviewUrl: '/api/media/seed_field_port.jpg',
    policyPassed: true,
    policyViolations: [],
  });
}

