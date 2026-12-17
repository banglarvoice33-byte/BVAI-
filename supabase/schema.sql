-- ============================================================================
-- Banglar Voice (বাংলার ভয়েস · banglarvoice24news.com)
-- Production PostgreSQL / Supabase Schema
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Published Editorial Articles (Public Reader + Studio Origin)
CREATE TABLE IF NOT EXISTS public.articles (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  headline_bn TEXT NOT NULL,
  deck_bn TEXT NOT NULL,
  body_paragraphs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT NOT NULL,
  image_alt TEXT NOT NULL,
  caption_bn TEXT NOT NULL,
  photo_credit TEXT NOT NULL,
  aspect_ratio TEXT NOT NULL CHECK (aspect_ratio IN ('16:9', '3:2')),
  image_width INTEGER NOT NULL DEFAULT 1280,
  image_height INTEGER NOT NULL DEFAULT 720,
  published_label TEXT NOT NULL,
  read_minutes TEXT NOT NULL,
  audio_duration_sec INTEGER NOT NULL DEFAULT 60,
  audio_duration_label TEXT NOT NULL,
  anchor_script_bn TEXT NOT NULL,
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  is_breaking BOOLEAN NOT NULL DEFAULT FALSE,
  audio_url TEXT,
  screen_label_bn TEXT,
  created_at_utc BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_articles_category_created
  ON public.articles (category, created_at_utc DESC);

-- 2. YouTube-Only Broadcast Video Hub (Strict 11-char YouTube ID)
CREATE TABLE IF NOT EXISTS public.videos (
  id TEXT PRIMARY KEY,
  youtube_video_id TEXT NOT NULL CHECK (youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  title_bn TEXT NOT NULL,
  category TEXT NOT NULL,
  duration_label TEXT NOT NULL,
  screen_label_bn TEXT NOT NULL CHECK (screen_label_bn IN ('আর্কাইভ ফুটেজ', 'প্রতীকী ছবি', 'পুনর্নির্মিত দৃশ্য')),
  tasl_credit TEXT NOT NULL,
  published_at_label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_featured BOOLEAN NOT NULL DEFAULT TRUE,
  created_at_utc BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_videos_featured_order
  ON public.videos (is_featured, sort_order ASC, created_at_utc DESC);

-- 3. Daily E-Paper Editions
CREATE TABLE IF NOT EXISTS public.epaper_editions (
  id TEXT PRIMARY KEY,
  edition_date TEXT NOT NULL UNIQUE,
  edition_label_bn TEXT NOT NULL,
  lead_headline_bn TEXT NOT NULL,
  lead_summary_bn TEXT NOT NULL,
  page_count INTEGER NOT NULL DEFAULT 8,
  sections_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  cover_image_url TEXT NOT NULL,
  tasl_credit TEXT NOT NULL,
  created_at_utc BIGINT NOT NULL
);

-- 4. Public Newsletter Subscribers
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'unsubscribed')),
  preferred_edition TEXT NOT NULL DEFAULT 'daily_morning_bn',
  subscribed_at_utc BIGINT NOT NULL
);

-- 5. Field Reporter Submissions (EXIF / C2PA / Policy-Gated)
CREATE TABLE IF NOT EXISTS public.field_submissions (
  id TEXT PRIMARY KEY,
  reporter_name TEXT NOT NULL,
  location_bn TEXT NOT NULL,
  headline_bn TEXT NOT NULL,
  summary_bn TEXT NOT NULL,
  source_citation TEXT NOT NULL,
  visual_type TEXT NOT NULL,
  mandatory_screen_label_bn TEXT,
  license_verified BOOLEAN NOT NULL DEFAULT FALSE,
  license_proof_url TEXT NOT NULL,
  tasl_credit TEXT NOT NULL,
  exif_verified BOOLEAN NOT NULL DEFAULT FALSE,
  exif_summary TEXT NOT NULL,
  c2pa_status TEXT NOT NULL CHECK (c2pa_status IN ('valid', 'absent')),
  phash_hex TEXT NOT NULL,
  image_preview_url TEXT NOT NULL,
  policy_passed BOOLEAN NOT NULL DEFAULT FALSE,
  policy_violations_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at_utc BIGINT NOT NULL
);

-- 6. 5-Role Staff RBAC Matrix
CREATE TABLE IF NOT EXISTS public.admin_rbac_roles (
  role_name TEXT PRIMARY KEY,
  label_bn TEXT NOT NULL,
  can_submit_field BOOLEAN NOT NULL DEFAULT FALSE,
  can_verify_forensics BOOLEAN NOT NULL DEFAULT FALSE,
  can_produce_studio BOOLEAN NOT NULL DEFAULT FALSE,
  can_air_tv BOOLEAN NOT NULL DEFAULT FALSE,
  can_toggle_kill_switch BOOLEAN NOT NULL DEFAULT FALSE,
  description TEXT NOT NULL
);

-- 7. Emergency Kill-Switches
CREATE TABLE IF NOT EXISTS public.admin_kill_switches (
  switch_key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  description TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by_role TEXT NOT NULL,
  updated_at_utc BIGINT NOT NULL
);

-- 8. Append-Only Compliance Audit Ledger
CREATE TABLE IF NOT EXISTS public.compliance_audit_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_role TEXT NOT NULL,
  surface TEXT NOT NULL,
  action TEXT NOT NULL,
  outcome TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at_utc BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_compliance_audit_created
  ON public.compliance_audit_logs (created_at_utc DESC);

-- 9. Encrypted Server-Side AI Provider Keys Vault (AES-256-GCM ciphertext only)
CREATE TABLE IF NOT EXISTS public.ai_provider_keys (
  provider_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  encrypted_key_b64 TEXT NOT NULL,
  iv_b64 TEXT NOT NULL,
  auth_tag_b64 TEXT NOT NULL,
  key_hint TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by_role TEXT NOT NULL,
  updated_at_utc BIGINT NOT NULL
);

-- 10. Social & Edge Playout Publish Logs
CREATE TABLE IF NOT EXISTS public.social_publish_logs (
  id TEXT PRIMARY KEY,
  package_id TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('youtube', 'facebook', 'x_wire', 'portal', 'tv_playout')),
  status TEXT NOT NULL CHECK (status IN ('published', 'queued', 'blocked')),
  external_ref TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL,
  created_at_utc BIGINT NOT NULL
);

-- 11. Autonomous Pipeline Episodic, Semantic, pHash, Package & Scheduler State
CREATE TABLE IF NOT EXISTS public.episodic_memory (
  id TEXT PRIMARY KEY,
  dedup_hash TEXT NOT NULL UNIQUE,
  topic_normalized TEXT NOT NULL,
  headline_bn TEXT NOT NULL,
  summary_bn TEXT NOT NULL,
  cadence_type TEXT NOT NULL,
  published_at_utc BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.semantic_entities (
  entity_key TEXT PRIMARY KEY,
  canonical_bn TEXT NOT NULL,
  phonetic_bn TEXT NOT NULL,
  category TEXT NOT NULL,
  updated_at_utc BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.visual_phash_memory (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phash_hex TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_platform TEXT NOT NULL,
  tasl_credit TEXT NOT NULL,
  used_at_utc BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.broadcast_packages (
  id TEXT PRIMARY KEY,
  topic_query TEXT NOT NULL,
  contract_json JSONB NOT NULL,
  card_image_path TEXT NOT NULL,
  audio_path TEXT,
  video_path TEXT,
  tts_engine_used TEXT NOT NULL,
  audio_duration_sec REAL NOT NULL,
  phash_hex TEXT NOT NULL,
  verification_notes_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at_utc BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.scheduler_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  autopilot_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  last_article_run_utc BIGINT NOT NULL DEFAULT 0,
  last_video_slot_bdt TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.scheduler_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slot_bdt TEXT NOT NULL,
  cadence_type TEXT NOT NULL,
  status TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at_utc BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.staff_auth_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  passcode_hash TEXT NOT NULL,
  passcode_salt TEXT NOT NULL,
  claimed_by_role TEXT NOT NULL,
  claimed_at_utc BIGINT NOT NULL
);

-- ============================================================================
-- Row Level Security (Service-Role Server Access Only for Editorial/Vault Tables;
-- Public Read-Only for Published Reader Datasets)
-- ============================================================================
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.epaper_editions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.field_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_rbac_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_kill_switches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.compliance_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_provider_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_publish_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_auth_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS public_read_articles ON public.articles;
CREATE POLICY public_read_articles ON public.articles FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS public_read_videos ON public.videos;
CREATE POLICY public_read_videos ON public.videos FOR SELECT USING (is_featured = TRUE);

DROP POLICY IF EXISTS public_read_epaper ON public.epaper_editions;
CREATE POLICY public_read_epaper ON public.epaper_editions FOR SELECT USING (TRUE);
