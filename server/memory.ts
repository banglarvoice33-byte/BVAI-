import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  decryptVaultSecret,
  encryptVaultSecret,
  fetchTableRowsFromCloud,
  initializeCloudDatabase,
  isValidYoutubeVideoId,
  mirrorDeleteFromCloud,
  mirrorInsertToCloud,
  mirrorUpsertToCloud,
} from './db.ts';
import {
  computeJaccardOverlap,
  getBdtTimestamp,
  hammingDistanceHex64,
} from './memoryUtils.ts';
import { DEFAULT_SEMANTIC_ENTITIES } from './normalizerCore.ts';
import { DEFAULT_RBAC_ROLES } from './policyGate.ts';
import type {
  AdminRoleName,
  AiProviderKeyMetadata,
  BroadcastPackageRecord,
  CadenceType,
  ComplianceAuditLogRecord,
  DbBackendMode,
  EpaperEditionRecord,
  FieldSubmissionRecord,
  KillSwitchKey,
  KillSwitchRecord,
  MandatoryScreenLabelBn,
  NewsletterSubscriberRecord,
  PublicArticleRecord,
  RbacRoleRecord,
  SocialPublishLogRecord,
  VisualType,
  YouTubeVideoRecord,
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

  CREATE TABLE IF NOT EXISTS articles (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    headline_bn TEXT NOT NULL,
    deck_bn TEXT NOT NULL,
    body_paragraphs_json TEXT NOT NULL,
    image_url TEXT NOT NULL,
    image_alt TEXT NOT NULL,
    caption_bn TEXT NOT NULL,
    photo_credit TEXT NOT NULL,
    aspect_ratio TEXT NOT NULL,
    image_width INTEGER NOT NULL DEFAULT 1280,
    image_height INTEGER NOT NULL DEFAULT 720,
    published_label TEXT NOT NULL,
    read_minutes TEXT NOT NULL,
    audio_duration_sec INTEGER NOT NULL DEFAULT 60,
    audio_duration_label TEXT NOT NULL,
    anchor_script_bn TEXT NOT NULL,
    source_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    is_breaking INTEGER NOT NULL DEFAULT 0,
    audio_url TEXT,
    screen_label_bn TEXT,
    created_at_utc INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS videos (
    id TEXT PRIMARY KEY,
    youtube_video_id TEXT NOT NULL,
    title_bn TEXT NOT NULL,
    category TEXT NOT NULL,
    duration_label TEXT NOT NULL,
    screen_label_bn TEXT NOT NULL,
    tasl_credit TEXT NOT NULL,
    published_at_label TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_featured INTEGER NOT NULL DEFAULT 1,
    created_at_utc INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS epaper_editions (
    id TEXT PRIMARY KEY,
    edition_date TEXT NOT NULL UNIQUE,
    edition_label_bn TEXT NOT NULL,
    lead_headline_bn TEXT NOT NULL,
    lead_summary_bn TEXT NOT NULL,
    page_count INTEGER NOT NULL DEFAULT 8,
    sections_json TEXT NOT NULL,
    cover_image_url TEXT NOT NULL,
    tasl_credit TEXT NOT NULL,
    created_at_utc INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'active',
    preferred_edition TEXT NOT NULL DEFAULT 'daily_morning_bn',
    subscribed_at_utc INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_provider_keys (
    provider_id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    encrypted_key_b64 TEXT NOT NULL,
    iv_b64 TEXT NOT NULL,
    auth_tag_b64 TEXT NOT NULL,
    key_hint TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    updated_by_role TEXT NOT NULL,
    updated_at_utc INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS social_publish_logs (
    id TEXT PRIMARY KEY,
    package_id TEXT NOT NULL,
    channel TEXT NOT NULL,
    status TEXT NOT NULL,
    external_ref TEXT NOT NULL DEFAULT '',
    detail TEXT NOT NULL,
    created_at_utc INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS staff_auth_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    passcode_hash TEXT NOT NULL,
    passcode_salt TEXT NOT NULL,
    claimed_by_role TEXT NOT NULL,
    claimed_at_utc INTEGER NOT NULL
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
  const now = Date.now();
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
    now,
  );
  void mirrorUpsertToCloud('episodic_memory', 'id', {
    id: entry.id,
    dedup_hash: entry.dedupHash,
    topic_normalized: entry.topicNormalized,
    headline_bn: entry.headlineBn,
    summary_bn: entry.summaryBn,
    cadence_type: entry.cadenceType,
    published_at_utc: now,
  });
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
  const now = Date.now();
  const key = entity.entityKey.trim();
  const canonical = entity.canonicalBn.trim();
  const phonetic = entity.phoneticBn.trim();
  const cat = entity.category.trim() || 'General';
  db.prepare(
    `INSERT INTO semantic_entities (entity_key, canonical_bn, phonetic_bn, category, updated_at_utc)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(entity_key) DO UPDATE SET
       canonical_bn = excluded.canonical_bn,
       phonetic_bn = excluded.phonetic_bn,
       category = excluded.category,
       updated_at_utc = excluded.updated_at_utc`,
  ).run(key, canonical, phonetic, cat, now);

  void mirrorUpsertToCloud('semantic_entities', 'entity_key', {
    entity_key: key,
    canonical_bn: canonical,
    phonetic_bn: phonetic,
    category: cat,
    updated_at_utc: now,
  });
}

export function deleteSemanticEntity(entityKey: string): boolean {
  const key = entityKey.trim();
  const result = db
    .prepare(`DELETE FROM semantic_entities WHERE entity_key = ?`)
    .run(key);
  if (Number(result.changes) > 0) {
    void mirrorDeleteFromCloud('semantic_entities', 'entity_key', key);
    return true;
  }
  return false;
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
  const now = Date.now();
  db.prepare(
    `INSERT INTO visual_phash_memory (phash_hex, source_url, source_platform, tasl_credit, used_at_utc)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(entry.phashHex, entry.sourceUrl, entry.sourcePlatform, entry.taslCredit, now);
  void mirrorInsertToCloud('visual_phash_memory', {
    phash_hex: entry.phashHex,
    source_url: entry.sourceUrl,
    source_platform: entry.sourcePlatform,
    tasl_credit: entry.taslCredit,
    used_at_utc: now,
  });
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
  const now = Date.now();
  const contractJson = JSON.stringify(pkg.contract);
  const notesJson = JSON.stringify(pkg.verificationNotes);
  db.prepare(
    `INSERT OR REPLACE INTO broadcast_packages
     (id, topic_query, contract_json, card_image_path, audio_path, video_path, tts_engine_used, audio_duration_sec, phash_hex, verification_notes_json, created_at_utc)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    pkg.id,
    pkg.topicQuery,
    contractJson,
    pkg.cardImagePath,
    pkg.audioPath,
    pkg.videoPath,
    pkg.ttsEngineUsed,
    pkg.audioDurationSec,
    pkg.phashHex,
    notesJson,
    now,
  );
  void mirrorUpsertToCloud('broadcast_packages', 'id', {
    id: pkg.id,
    topic_query: pkg.topicQuery,
    contract_json: pkg.contract,
    card_image_path: pkg.cardImagePath,
    audio_path: pkg.audioPath,
    video_path: pkg.videoPath,
    tts_engine_used: pkg.ttsEngineUsed,
    audio_duration_sec: pkg.audioDurationSec,
    phash_hex: pkg.phashHex,
    verification_notes_json: pkg.verificationNotes,
    created_at_utc: now,
  });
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

function mirrorSchedulerConfig() {
  const row = db.prepare(
    `SELECT autopilot_enabled, last_article_run_utc, last_video_slot_bdt FROM scheduler_config WHERE id = 1`,
  ).get() as { autopilot_enabled: number; last_article_run_utc: number; last_video_slot_bdt: string };
  void mirrorUpsertToCloud('scheduler_config', 'id', {
    id: 1,
    autopilot_enabled: Boolean(row.autopilot_enabled),
    last_article_run_utc: row.last_article_run_utc,
    last_video_slot_bdt: row.last_video_slot_bdt,
  });
}

export function setAutopilotEnabled(enabled: boolean) {
  db.prepare(`UPDATE scheduler_config SET autopilot_enabled = ? WHERE id = 1`).run(
    enabled ? 1 : 0,
  );
  mirrorSchedulerConfig();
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
  mirrorSchedulerConfig();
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
  const now = Date.now();
  db.prepare(
    `INSERT INTO compliance_audit_logs (actor_role, surface, action, outcome, detail, created_at_utc)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(entry.actorRole, entry.surface, entry.action, entry.outcome, entry.detail, now);
  void mirrorInsertToCloud('compliance_audit_logs', {
    actor_role: entry.actorRole,
    surface: entry.surface,
    action: entry.action,
    outcome: entry.outcome,
    detail: entry.detail,
    created_at_utc: now,
  });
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

  const row = db
    .prepare(
      `SELECT switch_key, label, description, enabled, updated_by_role, updated_at_utc
       FROM admin_kill_switches WHERE switch_key = ?`,
    )
    .get(params.switchKey) as
    | {
        switch_key: string;
        label: string;
        description: string;
        enabled: number;
        updated_by_role: string;
        updated_at_utc: number;
      }
    | undefined;
  if (row) {
    void mirrorUpsertToCloud('admin_kill_switches', 'switch_key', {
      switch_key: row.switch_key,
      label: row.label,
      description: row.description,
      enabled: Boolean(row.enabled),
      updated_by_role: row.updated_by_role,
      updated_at_utc: row.updated_at_utc,
    });
  }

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

  void mirrorUpsertToCloud('field_submissions', 'id', {
    id: entry.id,
    reporter_name: entry.reporterName,
    location_bn: entry.locationBn,
    headline_bn: entry.headlineBn,
    summary_bn: entry.summaryBn,
    source_citation: entry.sourceCitation,
    visual_type: entry.visualType,
    mandatory_screen_label_bn: entry.mandatoryScreenLabelBn,
    license_verified: entry.licenseVerified,
    license_proof_url: entry.licenseProofUrl,
    tasl_credit: entry.taslCredit,
    exif_verified: entry.exifVerified,
    exif_summary: entry.exifSummary,
    c2pa_status: entry.c2paStatus,
    phash_hex: entry.phashHex,
    image_preview_url: entry.imagePreviewUrl,
    policy_passed: entry.policyPassed,
    policy_violations_json: entry.policyViolations,
    created_at_utc: now,
  });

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

// ============================================================================
// PUBLIC PORTAL DATASETS (Articles, YouTube-Only Videos, E-Paper, Newsletter)
// + AI VAULT KEYS + SOCIAL PUBLISH LOGS + STAFF PASSCODE CONFIG
// ============================================================================

export function upsertPublicArticle(article: PublicArticleRecord & { createdAtUtcMs?: number }) {
  const createdMs = article.createdAtUtcMs ?? Date.now();
  const bodyJson = JSON.stringify(article.bodyParagraphs);
  db.prepare(
    `INSERT OR REPLACE INTO articles
     (id, slug, category, headline_bn, deck_bn, body_paragraphs_json, image_url, image_alt, caption_bn, photo_credit,
      aspect_ratio, image_width, image_height, published_label, read_minutes, audio_duration_sec, audio_duration_label,
      anchor_script_bn, source_name, source_url, is_breaking, audio_url, screen_label_bn, created_at_utc)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    article.id,
    article.slug,
    article.category,
    article.headline,
    article.deck,
    bodyJson,
    article.imageUrl,
    article.imageAlt,
    article.captionBn,
    article.photoCredit,
    article.aspectRatio,
    article.imageWidth,
    article.imageHeight,
    article.publishedLabel,
    article.readMinutes,
    article.audioDurationSec,
    article.audioDurationLabel,
    article.anchorScriptBn,
    article.sourceName,
    article.sourceUrl,
    article.isBreaking ? 1 : 0,
    article.audioUrl ?? null,
    article.screenLabelBn ?? null,
    createdMs,
  );

  void mirrorUpsertToCloud('articles', 'id', {
    id: article.id,
    slug: article.slug,
    category: article.category,
    headline_bn: article.headline,
    deck_bn: article.deck,
    body_paragraphs_json: article.bodyParagraphs,
    image_url: article.imageUrl,
    image_alt: article.imageAlt,
    caption_bn: article.captionBn,
    photo_credit: article.photoCredit,
    aspect_ratio: article.aspectRatio,
    image_width: article.imageWidth,
    image_height: article.imageHeight,
    published_label: article.publishedLabel,
    read_minutes: article.readMinutes,
    audio_duration_sec: article.audioDurationSec,
    audio_duration_label: article.audioDurationLabel,
    anchor_script_bn: article.anchorScriptBn,
    source_name: article.sourceName,
    source_url: article.sourceUrl,
    is_breaking: Boolean(article.isBreaking),
    audio_url: article.audioUrl ?? null,
    screen_label_bn: article.screenLabelBn ?? null,
    created_at_utc: createdMs,
  });
}

export function listPublicArticles(limit = 30): PublicArticleRecord[] {
  const rows = db
    .prepare(
      `SELECT id, slug, category, headline_bn, deck_bn, body_paragraphs_json, image_url, image_alt, caption_bn, photo_credit,
              aspect_ratio, image_width, image_height, published_label, read_minutes, audio_duration_sec, audio_duration_label,
              anchor_script_bn, source_name, source_url, is_breaking, audio_url, screen_label_bn
       FROM articles
       ORDER BY created_at_utc DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: string;
    slug: string;
    category: string;
    headline_bn: string;
    deck_bn: string;
    body_paragraphs_json: string;
    image_url: string;
    image_alt: string;
    caption_bn: string;
    photo_credit: string;
    aspect_ratio: '16:9' | '3:2';
    image_width: number;
    image_height: number;
    published_label: string;
    read_minutes: string;
    audio_duration_sec: number;
    audio_duration_label: string;
    anchor_script_bn: string;
    source_name: string;
    source_url: string;
    is_breaking: number;
    audio_url: string | null;
    screen_label_bn: string | null;
  }>;

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    category: r.category,
    headline: r.headline_bn,
    deck: r.deck_bn,
    bodyParagraphs: JSON.parse(r.body_paragraphs_json),
    imageUrl: r.image_url,
    imageAlt: r.image_alt,
    captionBn: r.caption_bn,
    photoCredit: r.photo_credit,
    aspectRatio: r.aspect_ratio,
    imageWidth: r.image_width,
    imageHeight: r.image_height,
    publishedLabel: r.published_label,
    readMinutes: r.read_minutes,
    audioDurationSec: r.audio_duration_sec,
    audioDurationLabel: r.audio_duration_label,
    anchorScriptBn: r.anchor_script_bn,
    sourceName: r.source_name,
    sourceUrl: r.source_url,
    isBreaking: Boolean(r.is_breaking),
    audioUrl: r.audio_url,
    screenLabelBn: r.screen_label_bn,
  }));
}

export function upsertYouTubeVideo(video: Omit<YouTubeVideoRecord, 'createdAtUtc'> & { createdAtUtcMs?: number }): YouTubeVideoRecord {
  if (!isValidYoutubeVideoId(video.youtubeVideoId)) {
    throw new Error(`Invalid YouTube-only youtube_video_id "${video.youtubeVideoId}".`);
  }
  const now = video.createdAtUtcMs ?? Date.now();
  db.prepare(
    `INSERT OR REPLACE INTO videos
     (id, youtube_video_id, title_bn, category, duration_label, screen_label_bn, tasl_credit, published_at_label, sort_order, is_featured, created_at_utc)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    video.id,
    video.youtubeVideoId,
    video.titleBn,
    video.category,
    video.durationLabel,
    video.screenLabelBn,
    video.taslCredit,
    video.publishedAtLabel,
    video.sortOrder,
    video.isFeatured ? 1 : 0,
    now,
  );

  void mirrorUpsertToCloud('videos', 'id', {
    id: video.id,
    youtube_video_id: video.youtubeVideoId,
    title_bn: video.titleBn,
    category: video.category,
    duration_label: video.durationLabel,
    screen_label_bn: video.screenLabelBn,
    tasl_credit: video.taslCredit,
    published_at_label: video.publishedAtLabel,
    sort_order: video.sortOrder,
    is_featured: video.isFeatured,
    created_at_utc: now,
  });

  return {
    ...video,
    createdAtUtc: new Date(now).toISOString(),
  };
}

export function listYouTubeVideos(limit = 4): YouTubeVideoRecord[] {
  const rows = db
    .prepare(
      `SELECT id, youtube_video_id, title_bn, category, duration_label, screen_label_bn, tasl_credit, published_at_label, sort_order, is_featured, created_at_utc
       FROM videos
       WHERE is_featured = 1
       ORDER BY sort_order ASC, created_at_utc DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: string;
    youtube_video_id: string;
    title_bn: string;
    category: string;
    duration_label: string;
    screen_label_bn: MandatoryScreenLabelBn;
    tasl_credit: string;
    published_at_label: string;
    sort_order: number;
    is_featured: number;
    created_at_utc: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    youtubeVideoId: r.youtube_video_id,
    titleBn: r.title_bn,
    category: r.category,
    durationLabel: r.duration_label,
    screenLabelBn: r.screen_label_bn,
    taslCredit: r.tasl_credit,
    publishedAtLabel: r.published_at_label,
    sortOrder: r.sort_order,
    isFeatured: Boolean(r.is_featured),
    createdAtUtc: new Date(r.created_at_utc).toISOString(),
  }));
}

export function upsertEpaperEdition(edition: Omit<EpaperEditionRecord, 'createdAtUtc'> & { createdAtUtcMs?: number }) {
  const now = edition.createdAtUtcMs ?? Date.now();
  db.prepare(
    `INSERT OR REPLACE INTO epaper_editions
     (id, edition_date, edition_label_bn, lead_headline_bn, lead_summary_bn, page_count, sections_json, cover_image_url, tasl_credit, created_at_utc)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    edition.id,
    edition.editionDate,
    edition.editionLabelBn,
    edition.leadHeadlineBn,
    edition.leadSummaryBn,
    edition.pageCount,
    JSON.stringify(edition.sections),
    edition.coverImageUrl,
    edition.taslCredit,
    now,
  );

  void mirrorUpsertToCloud('epaper_editions', 'id', {
    id: edition.id,
    edition_date: edition.editionDate,
    edition_label_bn: edition.editionLabelBn,
    lead_headline_bn: edition.leadHeadlineBn,
    lead_summary_bn: edition.leadSummaryBn,
    page_count: edition.pageCount,
    sections_json: edition.sections,
    cover_image_url: edition.coverImageUrl,
    tasl_credit: edition.taslCredit,
    created_at_utc: now,
  });
}

export function listEpaperEditions(limit = 10): EpaperEditionRecord[] {
  const rows = db
    .prepare(
      `SELECT id, edition_date, edition_label_bn, lead_headline_bn, lead_summary_bn, page_count, sections_json, cover_image_url, tasl_credit, created_at_utc
       FROM epaper_editions
       ORDER BY edition_date DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: string;
    edition_date: string;
    edition_label_bn: string;
    lead_headline_bn: string;
    lead_summary_bn: string;
    page_count: number;
    sections_json: string;
    cover_image_url: string;
    tasl_credit: string;
    created_at_utc: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    editionDate: r.edition_date,
    editionLabelBn: r.edition_label_bn,
    leadHeadlineBn: r.lead_headline_bn,
    leadSummaryBn: r.lead_summary_bn,
    pageCount: r.page_count,
    sections: JSON.parse(r.sections_json),
    coverImageUrl: r.cover_image_url,
    taslCredit: r.tasl_credit,
    createdAtUtc: new Date(r.created_at_utc).toISOString(),
  }));
}

export function upsertNewsletterSubscriber(
  email: string,
  preferredEdition = 'daily_morning_bn',
): NewsletterSubscriberRecord {
  const normalized = email.trim().toLowerCase();
  const id = `sub_${Buffer.from(normalized).toString('base64url').slice(0, 24)}`;
  const now = Date.now();
  db.prepare(
    `INSERT INTO newsletter_subscribers (id, email, status, preferred_edition, subscribed_at_utc)
     VALUES (?, ?, 'active', ?, ?)
     ON CONFLICT(email) DO UPDATE SET
       status = 'active',
       preferred_edition = excluded.preferred_edition,
       subscribed_at_utc = excluded.subscribed_at_utc`,
  ).run(id, normalized, preferredEdition, now);

  void mirrorUpsertToCloud('newsletter_subscribers', 'email', {
    id,
    email: normalized,
    status: 'active',
    preferred_edition: preferredEdition,
    subscribed_at_utc: now,
  });

  return {
    id,
    email: normalized,
    status: 'active',
    preferredEdition,
    subscribedAtUtc: new Date(now).toISOString(),
  };
}

export function listNewsletterSubscribers(limit = 50): NewsletterSubscriberRecord[] {
  const rows = db
    .prepare(
      `SELECT id, email, status, preferred_edition, subscribed_at_utc
       FROM newsletter_subscribers
       ORDER BY subscribed_at_utc DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: string;
    email: string;
    status: 'active' | 'unsubscribed';
    preferred_edition: string;
    subscribed_at_utc: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    status: r.status,
    preferredEdition: r.preferred_edition,
    subscribedAtUtc: new Date(r.subscribed_at_utc).toISOString(),
  }));
}

export function saveAiProviderKey(params: {
  providerId: string;
  displayName: string;
  plaintextKey: string;
  updatedByRole: AdminRoleName;
}): AiProviderKeyMetadata {
  const encrypted = encryptVaultSecret(params.plaintextKey);
  const now = Date.now();
  db.prepare(
    `INSERT OR REPLACE INTO ai_provider_keys
     (provider_id, display_name, encrypted_key_b64, iv_b64, auth_tag_b64, key_hint, is_active, updated_by_role, updated_at_utc)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  ).run(
    params.providerId,
    params.displayName,
    encrypted.encryptedKeyB64,
    encrypted.ivB64,
    encrypted.authTagB64,
    encrypted.keyHint,
    params.updatedByRole,
    now,
  );

  void mirrorUpsertToCloud('ai_provider_keys', 'provider_id', {
    provider_id: params.providerId,
    display_name: params.displayName,
    encrypted_key_b64: encrypted.encryptedKeyB64,
    iv_b64: encrypted.ivB64,
    auth_tag_b64: encrypted.authTagB64,
    key_hint: encrypted.keyHint,
    is_active: true,
    updated_by_role: params.updatedByRole,
    updated_at_utc: now,
  });

  return {
    providerId: params.providerId,
    displayName: params.displayName,
    keyHint: encrypted.keyHint,
    isActive: true,
    updatedByRole: params.updatedByRole,
    updatedAtUtc: new Date(now).toISOString(),
  };
}

export function listAiProviderKeyMetadata(): AiProviderKeyMetadata[] {
  const rows = db
    .prepare(
      `SELECT provider_id, display_name, key_hint, is_active, updated_by_role, updated_at_utc
       FROM ai_provider_keys
       ORDER BY updated_at_utc DESC`,
    )
    .all() as Array<{
    provider_id: string;
    display_name: string;
    key_hint: string;
    is_active: number;
    updated_by_role: string;
    updated_at_utc: number;
  }>;
  return rows.map((r) => ({
    providerId: r.provider_id,
    displayName: r.display_name,
    keyHint: r.key_hint,
    isActive: Boolean(r.is_active),
    updatedByRole: r.updated_by_role,
    updatedAtUtc: new Date(r.updated_at_utc).toISOString(),
  }));
}

export function getDecryptedAiProviderKey(providerId: string): string | null {
  const row = db
    .prepare(
      `SELECT encrypted_key_b64, iv_b64, auth_tag_b64
       FROM ai_provider_keys WHERE provider_id = ? AND is_active = 1`,
    )
    .get(providerId) as
    | { encrypted_key_b64: string; iv_b64: string; auth_tag_b64: string }
    | undefined;
  if (!row) return null;
  try {
    return decryptVaultSecret({
      encryptedKeyB64: row.encrypted_key_b64,
      ivB64: row.iv_b64,
      authTagB64: row.auth_tag_b64,
    });
  } catch {
    return null;
  }
}

export function recordSocialPublishLog(entry: {
  id: string;
  packageId: string;
  channel: SocialPublishLogRecord['channel'];
  status: SocialPublishLogRecord['status'];
  externalRef: string;
  detail: string;
}): SocialPublishLogRecord {
  const now = Date.now();
  db.prepare(
    `INSERT OR REPLACE INTO social_publish_logs
     (id, package_id, channel, status, external_ref, detail, created_at_utc)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(entry.id, entry.packageId, entry.channel, entry.status, entry.externalRef, entry.detail, now);

  void mirrorUpsertToCloud('social_publish_logs', 'id', {
    id: entry.id,
    package_id: entry.packageId,
    channel: entry.channel,
    status: entry.status,
    external_ref: entry.externalRef,
    detail: entry.detail,
    created_at_utc: now,
  });

  return {
    ...entry,
    createdAtUtc: new Date(now).toISOString(),
  };
}

export function listSocialPublishLogs(limit = 30): SocialPublishLogRecord[] {
  const rows = db
    .prepare(
      `SELECT id, package_id, channel, status, external_ref, detail, created_at_utc
       FROM social_publish_logs
       ORDER BY created_at_utc DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: string;
    package_id: string;
    channel: SocialPublishLogRecord['channel'];
    status: SocialPublishLogRecord['status'];
    external_ref: string;
    detail: string;
    created_at_utc: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    packageId: r.package_id,
    channel: r.channel,
    status: r.status,
    externalRef: r.external_ref,
    detail: r.detail,
    createdAtUtc: new Date(r.created_at_utc).toISOString(),
  }));
}

export function getClaimedStaffPasscode(): {
  passcodeHash: string;
  passcodeSalt: string;
  claimedByRole: string;
} | null {
  const row = db
    .prepare(`SELECT passcode_hash, passcode_salt, claimed_by_role FROM staff_auth_config WHERE id = 1`)
    .get() as
    | { passcode_hash: string; passcode_salt: string; claimed_by_role: string }
    | undefined;
  if (!row) return null;
  return {
    passcodeHash: row.passcode_hash,
    passcodeSalt: row.passcode_salt,
    claimedByRole: row.claimed_by_role,
  };
}

export function saveClaimedStaffPasscode(params: {
  passcodeHash: string;
  passcodeSalt: string;
  claimedByRole: AdminRoleName;
}): boolean {
  const existing = getClaimedStaffPasscode();
  if (existing) return false;
  const now = Date.now();
  db.prepare(
    `INSERT INTO staff_auth_config (id, passcode_hash, passcode_salt, claimed_by_role, claimed_at_utc)
     VALUES (1, ?, ?, ?, ?)`,
  ).run(params.passcodeHash, params.passcodeSalt, params.claimedByRole, now);

  void mirrorUpsertToCloud('staff_auth_config', 'id', {
    id: 1,
    passcode_hash: params.passcodeHash,
    passcode_salt: params.passcodeSalt,
    claimed_by_role: params.claimedByRole,
    claimed_at_utc: now,
  });
  return true;
}

// Seed initial public portal articles, YouTube-only 4-video hub, e-paper archive, and social log
const articleCnt = (db.prepare(`SELECT COUNT(*) AS cnt FROM articles`).get() as { cnt: number }).cnt;
if (articleCnt === 0) {
  const seedArticles: Array<PublicArticleRecord & { createdAtUtcMs: number }> = [
    {
      id: 'dhaka-metro-corridor-2026',
      slug: 'dhaka-metro-corridor-investment',
      category: 'অর্থনীতি',
      headline: 'ঢাকার মেট্রো করিডোরে নতুন বাণিজ্যিক বিনিয়োগ, পরিবহন ব্যয় কমবে ১৮ শতাংশ',
      deck: 'রাজধানীর প্রধান অর্থনৈতিক অঞ্চলের সঙ্গে দ্রুতগতির গণপরিবহন যুক্ত হওয়ায় সরবরাহ ব্যবস্থায় গতি এসেছে বলে জানিয়েছে অর্থনৈতিক সমীক্ষা।',
      bodyParagraphs: [
        'ঢাকার প্রধান বাণিজ্যিক করিডোর ঘিরে নতুন প্রাতিষ্ঠানিক বিনিয়োগ বাড়তে শুরু করেছে। মেট্রোরেল ও এলিভেটেড সংযোগ সড়কের কারণে অফিস ও খুচরা বাণিজ্যিক এলাকায় দৈনিক যাতায়াত সময় গড়ে ৩৮ শতাংশ কমেছে বলে সাম্প্রতিক সমীক্ষায় উঠে এসেছে।',
        'অর্থনীতিবিদদের মতে, পরিবহন খাতে সময় ও জ্বালানি ব্যয় সাশ্রয় হওয়ায় ক্ষুদ্র ও মাঝারি উদ্যোক্তাদের পরিচালন খরচ প্রায় ১৮ শতাংশ পর্যন্ত হ্রাস পেতে পারে।',
        'তবে দীর্ঘমেয়াদী সুফল ধরে রাখতে হলে স্টেশন-সংলগ্ন ফিডার বাস সার্ভিস এবং ডিজিটাল টিকিটিং ব্যবস্থার সমন্বয় জরুরি বলে প্রতিবেদনে উল্লেখ করা হয়েছে।',
      ],
      imageUrl: '/api/media/sample_dhaka.jpg',
      imageAlt: 'সন্ধ্যায় ঢাকার বাণিজ্যিক এলাকা ও মেট্রোরেল ভায়াডাক্টের দৃশ্য',
      captionBn: 'সন্ধ্যার আলোয় ঢাকার মতিঝিল-ফার্মগেট মেট্রোরেল করিডোর ও বাণিজ্যিক অঞ্চলের সংযোগ সড়ক।',
      photoCredit: 'বাংলার ভয়েস আর্কাইভ · ফটোগ্রাফি ডেস্ক',
      aspectRatio: '16:9',
      imageWidth: 1280,
      imageHeight: 720,
      publishedLabel: '১৭ ডিসেম্বর ২০২৬ · ২৫ মিনিট আগে',
      readMinutes: '৪ মিনিট পড়া',
      audioDurationSec: 85,
      audioDurationLabel: '০১:২৫',
      anchorScriptBn:
        'ঢাকার প্রধান বাণিজ্যিক করিডোর ঘিরে নতুন বিনিয়োগ বাড়তে শুরু করেছে। অর্থনৈতিক সমীক্ষায় দেখা গেছে, মেট্রোরেল সংযোগের ফলে যাতায়াত সময় কমেছে এবং পরিবহন ব্যয় আঠারো শতাংশ পর্যন্ত কমতে পারে।',
      sourceName: 'Bangladesh Economic Review',
      sourceUrl: 'https://banglarvoice24news.com/sources/economic-review',
      isBreaking: true,
      screenLabelBn: 'প্রতীকী ছবি',
      createdAtUtcMs: nowUtc,
    },
    {
      id: 'geneva-digital-trade-2026',
      slug: 'geneva-digital-customs-accord',
      category: 'বিশ্ব',
      headline: 'জেনেভা সম্মেলনে ডিজিটাল শুল্ক ও সরবরাহ নিরাপত্তা চুক্তিতে ঐকমত্য',
      deck: 'উন্নয়নশীল দেশগুলোর রপ্তানি প্রক্রিয়া সহজ করতে সীমান্ত-পারাপার কাগজপত্র শতভাগ ডিজিটাল করার প্রস্তাব গৃহীত হয়েছে।',
      bodyParagraphs: [
        'জেনেভায় অনুষ্ঠিত আন্তর্জাতিক বাণিজ্য সম্মেলনে ৪২টি দেশের প্রতিনিধিরা ডিজিটাল কাস্টমস ক্লিয়ারেন্স ও স্বয়ংক্রিয় শুল্ক যাচাইকরণ কাঠামোয় একমত হয়েছেন।',
        'নতুন এই কাঠামোর আওতায় বন্দর থেকে পণ্য খালাসের সময়সীমা ৩০ শতাংশ কমে আসবে এবং মধ্যস্বত্বভোগী ব্যয় উল্লেখযোগ্যভাবে কমবে বলে আশা করা হচ্ছে।',
      ],
      imageUrl: '/api/media/sample_summit.jpg',
      imageAlt: 'আন্তর্জাতিক কূনৈতিক সম্মেলন কক্ষের মঞ্চ ও মাইক্রোফোন',
      captionBn: 'জেনেভায় বহুপাক্ষিক বাণিজ্য নিরাপত্তা ও ডিজিটাল শুল্ক অধিবেশনের মূল কক্ষ।',
      photoCredit: 'Geneva Trade Wire · সিসি বাই ৪.০',
      aspectRatio: '3:2',
      imageWidth: 1200,
      imageHeight: 800,
      publishedLabel: '১৭ ডিসেম্বর ২০২৬ · ১ ঘণ্টা আগে',
      readMinutes: '৩ মিনিট পড়া',
      audioDurationSec: 72,
      audioDurationLabel: '০১:১২',
      anchorScriptBn:
        'জেনেভায় আন্তর্জাতিক বাণিজ্য সম্মেলনে ডিজিটাল শুল্ক ও সরবরাহ নিরাপত্তা চুক্তিতে বিয়াল্লিশটি দেশ একমত হয়েছে। এর ফলে বন্দর থেকে পণ্য খালাস প্রক্রিয়া আরও দ্রুত হবে।',
      sourceName: 'Geneva Trade Wire',
      sourceUrl: 'https://banglarvoice24news.com/sources/geneva-trade',
      isBreaking: false,
      screenLabelBn: 'আর্কাইভ ফুটেজ',
      createdAtUtcMs: nowUtc - 3600_000,
    },
    {
      id: 'edge-ai-bangla-newsroom-2026',
      slug: 'low-latency-bangla-edge-ai',
      category: 'প্রযুক্তি',
      headline: 'বাংলা ভাষা ও সংবাদ প্রক্রিয়াকরণে লো-ল্যাটেন্সি এজ এআই অবকাঠামো চালু',
      deck: 'স্থানীয় ডেটা সেন্টারে ভয়েস সিন্থেসিস ও রিয়েল-টাইম ফ্যাক্ট-চেকিং মডেল যুক্ত হওয়ায় ব্রডকাস্ট গতি দ্বিগুণ হয়েছে।',
      bodyParagraphs: [
        'বাংলা ভাষার যুক্তবর্ণ, সংখ্যা ও তারিখ স্বাভাবিকীকরণের জন্য বিশেষায়িত এজ কম্পিউটিং ও অডিও সিন্থেসিস পাইপলাইন চালু করা হয়েছে।',
        'স্বয়ংক্রিয় প্রি-পাবলিশ যাচাইকরণ গেটের মাধ্যমে প্রতিটি খবরের সূত্র, ছবি এবং ভয়েস স্ক্রিপ্ট সম্প্রচারের আগেই পরীক্ষা করা সম্ভব হচ্ছে।',
      ],
      imageUrl: '/api/media/sample_ai_lab.jpg',
      imageAlt: 'আধুনিক ক্লাউড ডেটা সেন্টারের সার্ভার র‍্যাক করিডোর',
      captionBn: 'স্বয়ংক্রিয় বাংলা সংবাদ ও অডিও সিন্থেসিসের জন্য ব্যবহৃত লো-ল্যাটেন্সি ডেটা সেন্টার।',
      photoCredit: 'South Asia Tech Desk · প্রতীকী চিত্র',
      aspectRatio: '3:2',
      imageWidth: 1200,
      imageHeight: 800,
      publishedLabel: '১৭ ডিসেম্বর ২০২৬ · ২ ঘণ্টা আগে',
      readMinutes: '৫ মিনিট পড়া',
      audioDurationSec: 94,
      audioDurationLabel: '০১:৩৪',
      anchorScriptBn:
        'বাংলা ভাষায় স্বয়ংক্রিয় সংবাদ প্রক্রিয়াকরণ ও অডিও সিন্থেসিসের জন্য নতুন লো-ল্যাটেন্সি অবকাঠামো চালু হয়েছে। এতে ব্রডকাস্ট উৎপাদন গতি দ্বিগুণ হয়েছে।',
      sourceName: 'South Asia Tech Desk',
      sourceUrl: 'https://banglarvoice24news.com/sources/tech-desk',
      isBreaking: false,
      screenLabelBn: 'প্রতীকী ছবি',
      createdAtUtcMs: nowUtc - 7200_000,
    },
    {
      id: 'chittagong-port-record-2026',
      slug: 'chittagong-port-container-record',
      category: 'বাণিজ্য',
      headline: 'চট্টগ্রাম বন্দরে অটোমেটেড কনটেইনার হ্যান্ডলিংয়ে নতুন দৈনিক রেকর্ড',
      deck: 'নতুন গ্যান্ট্রি ক্রেন ও ডিজিটাল ইয়ার্ড ম্যানেজমেন্ট চালুর পর জাহাজের গড় অবস্থানকাল ২৪ ঘণ্টার নিচে নেমেছে।',
      bodyParagraphs: [
        'চট্টগ্রাম সমুদ্রবন্দরের নিউমুরিং টার্মিনালে স্বয়ংক্রিয় ইয়ার্ড ট্র্যাকিং ও অতিরিক্ত গ্যান্ট্রি ক্রেন যুক্ত হওয়ায় দৈনিক কনটেইনার হ্যান্ডলিং সক্ষমতা বেড়েছে।',
        'বন্দর কর্তৃপক্ষ জানিয়েছে, রপ্তানিমুখী তৈরি পোশাক ও শিল্প কাঁচামালের চালান এখন নির্ধারিত সময়ের আগেই জাহাজীকরণ করা সম্ভব হচ্ছে।',
      ],
      imageUrl: '/api/media/sample_port.jpg',
      imageAlt: 'ভোরের কুয়াশায় চট্টগ্রাম বন্দরের কনটেইনার ও গ্যান্ট্রি ক্রেন',
      captionBn: 'ভোরের আলোয় চট্টগ্রাম বন্দরের কনটেইনার টার্মিনালে স্বয়ংক্রিয় গ্যান্ট্রি ক্রেন কার্যক্রম।',
      photoCredit: 'Maritime Logistics Bulletin · আর্কাইভ',
      aspectRatio: '3:2',
      imageWidth: 1200,
      imageHeight: 800,
      publishedLabel: '১৭ ডিসেম্বর ২০২৬ · ৩ ঘণ্টা আগে',
      readMinutes: '৩ মিনিট পড়া',
      audioDurationSec: 68,
      audioDurationLabel: '০১:০৮',
      anchorScriptBn:
        'চট্টগ্রাম বন্দরে স্বয়ংক্রিয় কনটেইনার ব্যবস্থাপনার ফলে জাহাজের গড় অবস্থানকাল চব্বিশ ঘণ্টার নিচে নেমে এসেছে এবং রপ্তানি কার্যক্রম আরও গতিশীল হয়েছে।',
      sourceName: 'Maritime Logistics Bulletin',
      sourceUrl: 'https://banglarvoice24news.com/sources/port-bulletin',
      isBreaking: false,
      screenLabelBn: 'আর্কাইভ ফুটেজ',
      createdAtUtcMs: nowUtc - 10800_000,
    },
  ];
  for (const a of seedArticles) {
    upsertPublicArticle(a);
  }
}

const videoCnt = (db.prepare(`SELECT COUNT(*) AS cnt FROM videos`).get() as { cnt: number }).cnt;
if (videoCnt === 0) {
  const seedVideos: Array<Omit<YouTubeVideoRecord, 'createdAtUtc'> & { createdAtUtcMs: number }> = [
    {
      id: 'yt_hub_01',
      youtubeVideoId: 'M7lc1UVf-VE',
      titleBn: 'ঢাকা মেট্রো ও বাণিজ্যিক করিডোর: অর্থনৈতিক প্রভাব বিশ্লেষণ',
      category: 'অর্থনীতি',
      durationLabel: '০২:১৫',
      screenLabelBn: 'প্রতীকী ছবি',
      taslCredit: 'Dhaka Corridor Brief | BVAI Broadcast | YouTube Archive | CC-BY-4.0',
      publishedAtLabel: 'সন্ধ্যা ৭:৩০ BDT',
      sortOrder: 1,
      isFeatured: true,
      createdAtUtcMs: nowUtc,
    },
    {
      id: 'yt_hub_02',
      youtubeVideoId: 'aqz-KE-bpKQ',
      titleBn: 'চট্টগ্রাম বন্দরে অটোমেটেড টার্মিনাল ও রপ্তানি গতি প্রতিবেদন',
      category: 'বাণিজ্য',
      durationLabel: '০১:৪৫',
      screenLabelBn: 'আর্কাইভ ফুটেজ',
      taslCredit: 'Chittagong Port Report | BVAI Bureau | YouTube Archive | CC-BY-4.0',
      publishedAtLabel: 'বিকেল ৪:০০ BDT',
      sortOrder: 2,
      isFeatured: true,
      createdAtUtcMs: nowUtc - 1000,
    },
    {
      id: 'yt_hub_03',
      youtubeVideoId: 'YE7VzlLtp-4',
      titleBn: 'লো-ল্যাটেন্সি বাংলা এজ এআই ও ভয়েস যাচাইকরণ প্রক্রিয়া',
      category: 'প্রযুক্তি',
      durationLabel: '০২:০২',
      screenLabelBn: 'প্রতীকী ছবি',
      taslCredit: 'Bangla Edge AI | BVAI Tech Desk | YouTube Archive | CC-BY-4.0',
      publishedAtLabel: 'দুপুর ২:০০ BDT',
      sortOrder: 3,
      isFeatured: true,
      createdAtUtcMs: nowUtc - 2000,
    },
    {
      id: 'yt_hub_04',
      youtubeVideoId: 'LXb3EKWsInQ',
      titleBn: 'জেনেভা ডিজিটাল কাস্টমস ও দক্ষিণ এশীয় সরবরাহ করিডোর',
      category: 'বিশ্ব',
      durationLabel: '০১:৫২',
      screenLabelBn: 'আর্কাইভ ফুটেজ',
      taslCredit: 'Geneva Trade Dispatch | BVAI Global | YouTube Archive | CC-BY-4.0',
      publishedAtLabel: 'সকাল ১০:০০ BDT',
      sortOrder: 4,
      isFeatured: true,
      createdAtUtcMs: nowUtc - 3000,
    },
  ];
  for (const v of seedVideos) {
    upsertYouTubeVideo(v);
  }
}

const epaperCnt = (db.prepare(`SELECT COUNT(*) AS cnt FROM epaper_editions`).get() as { cnt: number }).cnt;
if (epaperCnt === 0) {
  upsertEpaperEdition({
    id: 'epaper_2026_12_17',
    editionDate: '2026-12-17',
    editionLabelBn: 'বৃহস্পতিবার, ১৭ ডিসেম্বর ২০২৬ · ঢাকা সংস্করণ',
    leadHeadlineBn: 'বাণিজ্য করিডোর ও ডিজিটাল বন্দরে নতুন বিনিয়োগ কাঠামো',
    leadSummaryBn: 'প্রথম পাতায় ঢাকার মেট্রো করিডোর সমীক্ষা, চট্টগ্রাম বন্দরের রেকর্ড ও জেনেভা ডিজিটাল শুল্ক চুক্তির পূর্ণাঙ্গ বিশ্লেষণ।',
    pageCount: 8,
    sections: [
      {
        pageNumber: 1,
        sectionBn: 'প্রথম পাতা',
        headlineBn: 'ঢাকার মেট্রো করিডোরে নতুন বাণিজ্যিক বিনিয়োগ, পরিবহন ব্যয় কমবে ১৮ শতাংশ',
        summaryBn: 'দ্রুতগতির গণপরিবহন ও ফিডার রুট সমন্বয়ে নগর সরবরাহ ব্যবস্থায় উল্লেখযোগ্য গতি।',
      },
      {
        pageNumber: 2,
        sectionBn: 'জাতীয় ও বন্দর',
        headlineBn: 'চট্টগ্রাম বন্দরে অটোমেটেড কনটেইনার হ্যান্ডলিংয়ে নতুন দৈনিক রেকর্ড',
        summaryBn: 'নিউমুরিং টার্মিনালে জাহাজের গড় অবস্থানকাল ২৪ ঘণ্টার নিচে নেমে এসেছে।',
      },
      {
        pageNumber: 4,
        sectionBn: 'আন্তর্জাতিক',
        headlineBn: 'জেনেভা সম্মেলনে ডিজিটাল শুল্ক ও সরবরাহ নিরাপত্তা চুক্তিতে ঐকমত্য',
        summaryBn: '৪২টি দেশের অংশগ্রহণে কাগজবিহীন কাস্টমস ক্লিয়ারেন্স কাঠামো অনুমোদন।',
      },
      {
        pageNumber: 6,
        sectionBn: 'প্রযুক্তি ও এআই',
        headlineBn: 'বাংলা ভাষা ও সংবাদ প্রক্রিয়াকরণে লো-ল্যাটেন্সি এজ এআই অবকাঠামো চালু',
        summaryBn: 'স্বয়ংক্রিয় প্রি-পাবলিশ ফ্যাক্ট-চেক ও ১৪৯ শব্দ/মিনিট ভয়েস স্বাভাবিকীকরণ।',
      },
    ],
    coverImageUrl: '/api/media/sample_dhaka.jpg',
    taslCredit: 'Dhaka Morning Broadsheet | BVAI Print Desk | Wikimedia Commons | CC-BY-4.0',
    createdAtUtcMs: nowUtc,
  });

  upsertEpaperEdition({
    id: 'epaper_2026_12_16',
    editionDate: '2026-12-16',
    editionLabelBn: 'বুধবার, ১৬ ডিসেম্বর ২০২৬ · বিজয় দিবস বিশেষ সংস্করণ',
    leadHeadlineBn: 'ডিজিটাল অর্থনীতি ও নবায়নযোগ্য বিদ্যুৎ গ্রিডের দীর্ঘমেয়াদী রোডম্যাপ',
    leadSummaryBn: 'উত্তরাঞ্চলে ৩০০ মেগাওয়াট সৌরবিদ্যুৎ ও ব্যাটারি স্টোরেজ প্রকল্পের অগ্রগতি প্রতিবেদন।',
    pageCount: 12,
    sections: [
      {
        pageNumber: 1,
        sectionBn: 'প্রথম পাতা',
        headlineBn: 'উত্তরাঞ্চলে গ্রিড-স্কেল ব্যাটারি স্টোরেজসহ ৩০০ মেগাওয়াট সৌরবিদ্যুৎ প্রকল্প',
        summaryBn: 'পিক আওয়ারে লোডশেডিং কমাতে জাতীয় গ্রিডে নবায়নযোগ্য বিদ্যুতের অংশীদারিত্ব বৃদ্ধি।',
      },
      {
        pageNumber: 3,
        sectionBn: 'অর্থনীতি',
        headlineBn: 'তাৎক্ষণিক রেমিট্যান্স নিষ্পত্তিতে নতুন আন্তঃব্যাংক পেমেন্ট করিডোর চালু',
        summaryBn: 'বৈধ ব্যাংকিং চ্যানেলে প্রবাসী আয় পাঠাতে খরচ ১ শতাংশের নিচে নামানোর লক্ষ্য।',
      },
    ],
    coverImageUrl: '/api/media/sample_port.jpg',
    taslCredit: 'Victory Day Edition | BVAI Archive | Wikimedia Commons | CC-BY-4.0',
    createdAtUtcMs: nowUtc - 86_400_000,
  });
}

const socialCnt = (db.prepare(`SELECT COUNT(*) AS cnt FROM social_publish_logs`).get() as { cnt: number }).cnt;
if (socialCnt === 0) {
  recordSocialPublishLog({
    id: 'soc_seed_01',
    packageId: 'dhaka-metro-corridor-2026',
    channel: 'youtube',
    status: 'published',
    externalRef: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
    detail: 'Verified broadcast bulletin published with 4-part TASL credit and mandatory screen label.',
  });
}

export async function bootstrapDatabaseBridge(): Promise<DbBackendMode> {
  const mode = await initializeCloudDatabase();
  if (mode === 'sqlite_local') {
    return mode;
  }

  // Push baseline RBAC, Kill-Switches, Articles, Videos, E-Paper, and Field Seed to Cloud DB if cloud is empty
  const existingCloudArticles = await fetchTableRowsFromCloud('articles', 1);
  if (existingCloudArticles && existingCloudArticles.length === 0) {
    for (const role of listRbacRoles()) {
      await mirrorUpsertToCloud('admin_rbac_roles', 'role_name', {
        role_name: role.roleName,
        label_bn: role.labelBn,
        can_submit_field: role.canSubmitField,
        can_verify_forensics: role.canVerifyForensics,
        can_produce_studio: role.canProduceStudio,
        can_air_tv: role.canAirTv,
        can_toggle_kill_switch: role.canToggleKillSwitch,
        description: role.description,
      });
    }
    for (const sw of listKillSwitches()) {
      await mirrorUpsertToCloud('admin_kill_switches', 'switch_key', {
        switch_key: sw.switchKey,
        label: sw.label,
        description: sw.description,
        enabled: sw.enabled,
        updated_by_role: sw.updatedByRole,
        updated_at_utc: Date.parse(sw.updatedAtUtc) || Date.now(),
      });
    }
    for (const a of listPublicArticles(20)) {
      await mirrorUpsertToCloud('articles', 'id', {
        id: a.id,
        slug: a.slug,
        category: a.category,
        headline_bn: a.headline,
        deck_bn: a.deck,
        body_paragraphs_json: a.bodyParagraphs,
        image_url: a.imageUrl,
        image_alt: a.imageAlt,
        caption_bn: a.captionBn,
        photo_credit: a.photoCredit,
        aspect_ratio: a.aspectRatio,
        image_width: a.imageWidth,
        image_height: a.imageHeight,
        published_label: a.publishedLabel,
        read_minutes: a.readMinutes,
        audio_duration_sec: a.audioDurationSec,
        audio_duration_label: a.audioDurationLabel,
        anchor_script_bn: a.anchorScriptBn,
        source_name: a.sourceName,
        source_url: a.sourceUrl,
        is_breaking: Boolean(a.isBreaking),
        audio_url: a.audioUrl ?? null,
        screen_label_bn: a.screenLabelBn ?? null,
        created_at_utc: Date.now(),
      });
    }
    for (const v of listYouTubeVideos(10)) {
      await mirrorUpsertToCloud('videos', 'id', {
        id: v.id,
        youtube_video_id: v.youtubeVideoId,
        title_bn: v.titleBn,
        category: v.category,
        duration_label: v.durationLabel,
        screen_label_bn: v.screenLabelBn,
        tasl_credit: v.taslCredit,
        published_at_label: v.publishedAtLabel,
        sort_order: v.sortOrder,
        is_featured: v.isFeatured,
        created_at_utc: Date.parse(v.createdAtUtc) || Date.now(),
      });
    }
    for (const e of listEpaperEditions(10)) {
      await mirrorUpsertToCloud('epaper_editions', 'id', {
        id: e.id,
        edition_date: e.editionDate,
        edition_label_bn: e.editionLabelBn,
        lead_headline_bn: e.leadHeadlineBn,
        lead_summary_bn: e.leadSummaryBn,
        page_count: e.pageCount,
        sections_json: e.sections,
        cover_image_url: e.coverImageUrl,
        tasl_credit: e.taslCredit,
        created_at_utc: Date.parse(e.createdAtUtc) || Date.now(),
      });
    }
    for (const s of listFieldSubmissions(20)) {
      await mirrorUpsertToCloud('field_submissions', 'id', {
        id: s.id,
        reporter_name: s.reporterName,
        location_bn: s.locationBn,
        headline_bn: s.headlineBn,
        summary_bn: s.summaryBn,
        source_citation: s.sourceCitation,
        visual_type: s.visualType,
        mandatory_screen_label_bn: s.mandatoryScreenLabelBn,
        license_verified: s.licenseVerified,
        license_proof_url: s.licenseProofUrl,
        tasl_credit: s.taslCredit,
        exif_verified: s.exifVerified,
        exif_summary: s.exifSummary,
        c2pa_status: s.c2paStatus,
        phash_hex: s.phashHex,
        image_preview_url: s.imagePreviewUrl,
        policy_passed: s.policyPassed,
        policy_violations_json: s.policyViolations,
        created_at_utc: Date.parse(s.createdAtUtc) || Date.now(),
      });
    }
  }

  // Hydrate cloud-updated kill switches back on restart
  const cloudSwitches = await fetchTableRowsFromCloud<{
    switch_key: KillSwitchKey;
    enabled: boolean;
    updated_by_role: AdminRoleName;
    updated_at_utc: number;
  }>('admin_kill_switches', 20);
  if (cloudSwitches && cloudSwitches.length > 0) {
    for (const sw of cloudSwitches) {
      db.prepare(
        `UPDATE admin_kill_switches SET enabled = ?, updated_by_role = ?, updated_at_utc = ? WHERE switch_key = ?`,
      ).run(sw.enabled ? 1 : 0, sw.updated_by_role, Number(sw.updated_at_utc) || Date.now(), sw.switch_key);
    }
  }

  // Hydrate autopilot state so a restart/redeploy does not silently switch autopilot off
  const cloudScheduler = await fetchTableRowsFromCloud<{
    autopilot_enabled: boolean;
    last_article_run_utc: number | string;
    last_video_slot_bdt: string;
  }>('scheduler_config', 1);
  if (cloudScheduler && cloudScheduler.length > 0) {
    const cfg = cloudScheduler[0];
    db.prepare(
      `UPDATE scheduler_config SET autopilot_enabled = ?, last_article_run_utc = ?, last_video_slot_bdt = ? WHERE id = 1`,
    ).run(cfg.autopilot_enabled ? 1 : 0, Number(cfg.last_article_run_utc) || 0, String(cfg.last_video_slot_bdt ?? ''));
  }

  return mode;
}

