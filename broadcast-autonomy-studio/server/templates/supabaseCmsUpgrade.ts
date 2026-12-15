/**
 * Phase 2 — Additive Supabase CMS Schema, RBAC RLS & Cloudflare Purge Integration
 * Targets:
 *   - arch-review-20261214/supabase/migrations/20261214010000_editorial_cms_rbac_cloudflare.sql
 *   - arch-review-20261214/frontend/app/api/newsroom/revalidate/route.ts
 */

export function buildEditorialCmsMigrationSql(): string {
  return `-- =============================================================================
-- BVAI Enterprise Newsroom CMS, Multi-Role RBAC & Cloudflare Purge Trigger
-- Migration: 20261214010000_editorial_cms_rbac_cloudflare.sql
-- Strictly ADDITIVE: preserves all existing tables, enums, Flutter apps & worker RPCs.
-- =============================================================================

-- 1) Editorial Role Enum (safe idempotent creation; avoids ALTER TYPE tx locks)
DO $$ BEGIN
  CREATE TYPE public.editorial_role AS ENUM (
    'reporter',
    'fact_checker',
    'senior_editor',
    'broadcast_producer',
    'admin'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2) Editorial Memberships (bridges cleanly with existing public.profiles.role)
CREATE TABLE IF NOT EXISTS public.editorial_memberships (
  user_id       uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role          public.editorial_role NOT NULL DEFAULT 'reporter',
  desk_section  text NOT NULL DEFAULT 'national',
  is_active     boolean NOT NULL DEFAULT true,
  assigned_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- Security-definer role check combining editorial_memberships + legacy profiles.role
CREATE OR REPLACE FUNCTION public.has_editorial_role(allowed_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    auth.role() = 'service_role'
    OR EXISTS (
      SELECT 1
      FROM public.editorial_memberships em
      WHERE em.user_id = auth.uid()
        AND em.is_active = true
        AND em.role::text = ANY (allowed_roles)
    )
    OR EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND (
          (p.role::text = 'admin' AND 'admin' = ANY (allowed_roles))
          OR (p.role::text = 'chief_editor' AND ('senior_editor' = ANY (allowed_roles) OR 'broadcast_producer' = ANY (allowed_roles)))
          OR (p.role::text = 'desk_editor' AND 'senior_editor' = ANY (allowed_roles))
          OR (p.role::text IN ('citizen_reporter', 'staff_reporter') AND 'reporter' = ANY (allowed_roles))
        )
    );
$$;

-- 3) Editorial Articles (NYT/Reuters/BBC bilingual newsroom CMS)
CREATE TABLE IF NOT EXISTS public.editorial_articles (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_article_id      uuid REFERENCES public.articles(id) ON DELETE SET NULL,
  field_report_id        uuid REFERENCES public.field_reports(id) ON DELETE SET NULL,
  slug                   text NOT NULL UNIQUE,
  title_bn               text NOT NULL,
  title_en               text NOT NULL DEFAULT '',
  dek_bn                 text NOT NULL DEFAULT '',
  dek_en                 text NOT NULL DEFAULT '',
  body_bn                text NOT NULL DEFAULT '',
  body_en                text NOT NULL DEFAULT '',
  category               text NOT NULL DEFAULT 'national',
  editorial_tier         text NOT NULL DEFAULT 'secondary'
                           CHECK (editorial_tier IN ('lead', 'secondary', 'opinion', 'analysis', 'brief')),
  is_breaking            boolean NOT NULL DEFAULT false,
  is_live_developing     boolean NOT NULL DEFAULT false,
  featured_image_url     text NOT NULL DEFAULT '',
  image_alt_bn           text NOT NULL DEFAULT '',
  image_credit           text NOT NULL DEFAULT '',
  image_is_representational boolean NOT NULL DEFAULT false,
  reading_time_min       int NOT NULL DEFAULT 2 CHECK (reading_time_min >= 1),
  source_name            text NOT NULL DEFAULT '',
  source_url             text NOT NULL DEFAULT '',
  fact_status            text NOT NULL DEFAULT 'pending'
                           CHECK (fact_status IN ('pending', 'verified', 'disputed', 'flagged')),
  tone_neutrality_score  int CHECK (tone_neutrality_score BETWEEN 0 AND 100),
  seo_title              text NOT NULL DEFAULT '',
  seo_description        text NOT NULL DEFAULT '',
  json_ld                jsonb NOT NULL DEFAULT '{}'::jsonb,
  status                 text NOT NULL DEFAULT 'draft'
                           CHECK (status IN ('draft', 'fact_check', 'editor_review', 'scheduled', 'published', 'archived')),
  author_id              uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  fact_checker_id        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  editor_id              uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  producer_id            uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  published_at           timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS editorial_articles_feed_idx
  ON public.editorial_articles (status, editorial_tier, published_at DESC);
CREATE INDEX IF NOT EXISTS editorial_articles_category_idx
  ON public.editorial_articles (category, status, published_at DESC);

-- 4) Live Blog Entries (Reuters-style real-time breaking event timeline & metrics)
CREATE TABLE IF NOT EXISTS public.live_blog_entries (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  editorial_article_id uuid REFERENCES public.editorial_articles(id) ON DELETE CASCADE,
  event_key            text NOT NULL DEFAULT 'breaking-live',
  headline_bn          text NOT NULL DEFAULT '',
  headline_en          text NOT NULL DEFAULT '',
  body_bn              text NOT NULL,
  body_en              text NOT NULL DEFAULT '',
  metric_label         text NOT NULL DEFAULT '',
  metric_value         text NOT NULL DEFAULT '',
  is_key_event         boolean NOT NULL DEFAULT false,
  author_id            uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name          text NOT NULL DEFAULT 'বাংলার ভয়েস ডেস্ক',
  status               text NOT NULL DEFAULT 'published'
                         CHECK (status IN ('draft', 'published', 'archived')),
  published_at         timestamptz NOT NULL DEFAULT now(),
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS live_blog_entries_event_idx
  ON public.live_blog_entries (event_key, status, published_at DESC);

-- 5) Breaking Tickers (multi-item priority queue complementing singleton public.breaking_ticker)
CREATE TABLE IF NOT EXISTS public.breaking_tickers (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  editorial_article_id uuid REFERENCES public.editorial_articles(id) ON DELETE SET NULL,
  text_bn              text NOT NULL,
  text_en              text NOT NULL DEFAULT '',
  priority             int NOT NULL DEFAULT 100,
  is_active            boolean NOT NULL DEFAULT true,
  expires_at           timestamptz,
  created_by           uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS breaking_tickers_active_idx
  ON public.breaking_tickers (is_active, priority ASC, updated_at DESC);

-- 6) Fact Check Logs (immutable verification & provenance audit trail)
CREATE TABLE IF NOT EXISTS public.fact_check_logs (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  editorial_article_id  uuid REFERENCES public.editorial_articles(id) ON DELETE CASCADE,
  legacy_article_id     uuid REFERENCES public.articles(id) ON DELETE CASCADE,
  claim_text            text NOT NULL,
  verdict               text NOT NULL DEFAULT 'unverified'
                          CHECK (verdict IN ('verified', 'disputed', 'needs_context', 'unverified')),
  confidence_score      int NOT NULL DEFAULT 0 CHECK (confidence_score BETWEEN 0 AND 100),
  evidence_urls         text[] NOT NULL DEFAULT '{}',
  exif_status           text NOT NULL DEFAULT 'NOT_CHECKED',
  c2pa_status           text NOT NULL DEFAULT 'NO_MANIFEST',
  reverse_search_status text NOT NULL DEFAULT 'MANUAL_REQUIRED',
  notes                 text NOT NULL DEFAULT '',
  checked_by            uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS fact_check_logs_article_idx
  ON public.fact_check_logs (editorial_article_id, created_at DESC);

-- 7) Media Assets (7-tier cascade + TASL + C2PA + Broadcast / Mobile TV streams)
CREATE TABLE IF NOT EXISTS public.media_assets (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  editorial_article_id  uuid REFERENCES public.editorial_articles(id) ON DELETE SET NULL,
  legacy_article_id     uuid REFERENCES public.articles(id) ON DELETE SET NULL,
  asset_kind            text NOT NULL DEFAULT 'image'
                          CHECK (asset_kind IN ('image', 'video', 'short_vertical', 'audio_tts', 'live_hls')),
  fallback_tier         text NOT NULL DEFAULT 'Exact'
                          CHECK (fallback_tier IN ('Exact', 'Archive', 'PD_CC', 'Stock', 'Symbolic', 'Paid', 'Graphics')),
  source_name           text NOT NULL DEFAULT '',
  source_url            text NOT NULL DEFAULT '',
  license_code          text NOT NULL DEFAULT '',
  tasl_attribution      text NOT NULL DEFAULT '',
  dhash_hex             text NOT NULL DEFAULT '',
  c2pa_verified         boolean NOT NULL DEFAULT false,
  is_representational   boolean NOT NULL DEFAULT false,
  storage_bucket        text NOT NULL DEFAULT 'editorial-media',
  storage_path          text NOT NULL DEFAULT '',
  public_url            text NOT NULL DEFAULT '',
  hls_stream_url        text NOT NULL DEFAULT '',
  youtube_id            text NOT NULL DEFAULT '',
  duration_sec          int CHECK (duration_sec IS NULL OR duration_sec >= 0),
  created_by            uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS media_assets_article_idx
  ON public.media_assets (editorial_article_id, asset_kind, created_at DESC);

-- 8) Revalidation Outbox (guarantees zero lost Cloudflare purge events)
CREATE TABLE IF NOT EXISTS public.revalidate_outbox (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name  text NOT NULL,
  record_id   uuid,
  slug        text,
  category    text,
  event_type  text NOT NULL,
  payload     jsonb NOT NULL DEFAULT '{}'::jsonb,
  dispatched  boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- 9) Updated-at Triggers
DROP TRIGGER IF EXISTS editorial_memberships_updated_at ON public.editorial_memberships;
CREATE TRIGGER editorial_memberships_updated_at
  BEFORE UPDATE ON public.editorial_memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS editorial_articles_updated_at ON public.editorial_articles;
CREATE TRIGGER editorial_articles_updated_at
  BEFORE UPDATE ON public.editorial_articles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS live_blog_entries_updated_at ON public.live_blog_entries;
CREATE TRIGGER live_blog_entries_updated_at
  BEFORE UPDATE ON public.live_blog_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS breaking_tickers_updated_at ON public.breaking_tickers;
CREATE TRIGGER breaking_tickers_updated_at
  BEFORE UPDATE ON public.breaking_tickers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS media_assets_updated_at ON public.media_assets;
CREATE TRIGGER media_assets_updated_at
  BEFORE UPDATE ON public.media_assets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 10) Grants & Row Level Security (Strict Multi-Role RBAC)
GRANT SELECT ON public.editorial_articles, public.live_blog_entries, public.breaking_tickers,
  public.fact_check_logs, public.media_assets TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.editorial_articles, public.live_blog_entries,
  public.breaking_tickers, public.fact_check_logs, public.media_assets,
  public.editorial_memberships TO authenticated;
GRANT ALL ON public.editorial_memberships, public.editorial_articles, public.live_blog_entries,
  public.breaking_tickers, public.fact_check_logs, public.media_assets,
  public.revalidate_outbox TO service_role;

ALTER TABLE public.editorial_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_blog_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.breaking_tickers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fact_check_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.revalidate_outbox ENABLE ROW LEVEL SECURITY;

-- editorial_memberships policies
DROP POLICY IF EXISTS editorial_memberships_self_or_admin ON public.editorial_memberships;
CREATE POLICY editorial_memberships_self_or_admin ON public.editorial_memberships
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_editorial_role(ARRAY['admin', 'senior_editor']));

DROP POLICY IF EXISTS editorial_memberships_admin_write ON public.editorial_memberships;
CREATE POLICY editorial_memberships_admin_write ON public.editorial_memberships
  FOR ALL TO authenticated
  USING (public.has_editorial_role(ARRAY['admin']))
  WITH CHECK (public.has_editorial_role(ARRAY['admin']));

-- editorial_articles policies
DROP POLICY IF EXISTS editorial_articles_public_read ON public.editorial_articles;
CREATE POLICY editorial_articles_public_read ON public.editorial_articles
  FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    OR author_id = auth.uid()
    OR public.has_editorial_role(ARRAY['fact_checker', 'senior_editor', 'broadcast_producer', 'admin'])
  );

DROP POLICY IF EXISTS editorial_articles_reporter_insert ON public.editorial_articles;
CREATE POLICY editorial_articles_reporter_insert ON public.editorial_articles
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_editorial_role(ARRAY['reporter', 'senior_editor', 'broadcast_producer', 'admin'])
    AND (
      public.has_editorial_role(ARRAY['senior_editor', 'broadcast_producer', 'admin'])
      OR (status IN ('draft', 'fact_check') AND (author_id IS NULL OR author_id = auth.uid()))
    )
  );

DROP POLICY IF EXISTS editorial_articles_role_update ON public.editorial_articles;
CREATE POLICY editorial_articles_role_update ON public.editorial_articles
  FOR UPDATE TO authenticated
  USING (
    (author_id = auth.uid() AND status IN ('draft', 'fact_check'))
    OR public.has_editorial_role(ARRAY['fact_checker', 'senior_editor', 'broadcast_producer', 'admin'])
  )
  WITH CHECK (
    (author_id = auth.uid() AND status IN ('draft', 'fact_check'))
    OR (
      public.has_editorial_role(ARRAY['fact_checker'])
      AND status IN ('draft', 'fact_check', 'editor_review')
    )
    OR public.has_editorial_role(ARRAY['senior_editor', 'broadcast_producer', 'admin'])
  );

DROP POLICY IF EXISTS editorial_articles_admin_delete ON public.editorial_articles;
CREATE POLICY editorial_articles_admin_delete ON public.editorial_articles
  FOR DELETE TO authenticated
  USING (public.has_editorial_role(ARRAY['senior_editor', 'admin']));

-- live_blog_entries policies
DROP POLICY IF EXISTS live_blog_public_read ON public.live_blog_entries;
CREATE POLICY live_blog_public_read ON public.live_blog_entries
  FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    OR public.has_editorial_role(ARRAY['reporter', 'senior_editor', 'broadcast_producer', 'admin'])
  );

DROP POLICY IF EXISTS live_blog_staff_write ON public.live_blog_entries;
CREATE POLICY live_blog_staff_write ON public.live_blog_entries
  FOR ALL TO authenticated
  USING (public.has_editorial_role(ARRAY['reporter', 'senior_editor', 'broadcast_producer', 'admin']))
  WITH CHECK (
    public.has_editorial_role(ARRAY['senior_editor', 'broadcast_producer', 'admin'])
    OR (public.has_editorial_role(ARRAY['reporter']) AND status = 'draft')
  );

-- breaking_tickers policies
DROP POLICY IF EXISTS breaking_tickers_public_read ON public.breaking_tickers;
CREATE POLICY breaking_tickers_public_read ON public.breaking_tickers
  FOR SELECT TO anon, authenticated
  USING (
    (is_active = true AND (expires_at IS NULL OR expires_at > now()))
    OR public.has_editorial_role(ARRAY['senior_editor', 'broadcast_producer', 'admin'])
  );

DROP POLICY IF EXISTS breaking_tickers_editor_write ON public.breaking_tickers;
CREATE POLICY breaking_tickers_editor_write ON public.breaking_tickers
  FOR ALL TO authenticated
  USING (public.has_editorial_role(ARRAY['senior_editor', 'broadcast_producer', 'admin']))
  WITH CHECK (public.has_editorial_role(ARRAY['senior_editor', 'broadcast_producer', 'admin']));

-- fact_check_logs policies (append/review by fact_checker+)
DROP POLICY IF EXISTS fact_check_logs_read ON public.fact_check_logs;
CREATE POLICY fact_check_logs_read ON public.fact_check_logs
  FOR SELECT TO anon, authenticated
  USING (
    verdict = 'verified'
    OR public.has_editorial_role(ARRAY['reporter', 'fact_checker', 'senior_editor', 'broadcast_producer', 'admin'])
  );

DROP POLICY IF EXISTS fact_check_logs_write ON public.fact_check_logs;
CREATE POLICY fact_check_logs_write ON public.fact_check_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.has_editorial_role(ARRAY['fact_checker', 'senior_editor', 'admin']));

-- media_assets policies
DROP POLICY IF EXISTS media_assets_read ON public.media_assets;
CREATE POLICY media_assets_read ON public.media_assets
  FOR SELECT TO anon, authenticated
  USING (
    public.has_editorial_role(ARRAY['reporter', 'fact_checker', 'senior_editor', 'broadcast_producer', 'admin'])
    OR EXISTS (
      SELECT 1 FROM public.editorial_articles ea
      WHERE ea.id = media_assets.editorial_article_id AND ea.status = 'published'
    )
    OR asset_kind = 'live_hls'
  );

DROP POLICY IF EXISTS media_assets_write ON public.media_assets;
CREATE POLICY media_assets_write ON public.media_assets
  FOR ALL TO authenticated
  USING (public.has_editorial_role(ARRAY['reporter', 'fact_checker', 'senior_editor', 'broadcast_producer', 'admin']))
  WITH CHECK (public.has_editorial_role(ARRAY['reporter', 'fact_checker', 'senior_editor', 'broadcast_producer', 'admin']));

-- revalidate_outbox service-only
DROP POLICY IF EXISTS revalidate_outbox_service_only ON public.revalidate_outbox;
CREATE POLICY revalidate_outbox_service_only ON public.revalidate_outbox
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 11) Automated Cloudflare + Next.js ISR Webhook Trigger on Publish / Breaking Updates
CREATE OR REPLACE FUNCTION public.trigger_editorial_revalidate()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_url text;
  v_key text;
  v_row jsonb;
  v_old jsonb;
  v_payload jsonb;
  v_should_fire boolean := false;
BEGIN
  v_row := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  v_old := CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END;

  IF TG_TABLE_NAME = 'editorial_articles' THEN
    v_should_fire := (v_row ->> 'status') = 'published'
      OR (v_old IS NOT NULL AND (v_old ->> 'status') = 'published');
  ELSIF TG_TABLE_NAME IN ('breaking_tickers', 'live_blog_entries') THEN
    v_should_fire := true;
  END IF;

  IF NOT v_should_fire THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  v_payload := jsonb_build_object(
    'type', TG_OP,
    'table', TG_TABLE_NAME,
    'record', v_row,
    'old_record', v_old
  );

  INSERT INTO public.revalidate_outbox (table_name, record_id, slug, category, event_type, payload)
  VALUES (
    TG_TABLE_NAME,
    NULLIF(v_row ->> 'id', '')::uuid,
    v_row ->> 'slug',
    v_row ->> 'category',
    TG_OP,
    v_payload
  );

  -- Read webhook URL & ingest key from Supabase Vault (if configured)
  BEGIN
    SELECT decrypted_secret INTO v_url
    FROM vault.decrypted_secrets
    WHERE name = 'BVAI_REVALIDATE_URL'
    LIMIT 1;

    SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets
    WHERE name = 'NEWSROOM_INGEST_KEY'
    LIMIT 1;
  EXCEPTION WHEN OTHERS THEN
    v_url := NULL;
    v_key := NULL;
  END;

  IF v_url IS NOT NULL AND v_url <> '' AND v_key IS NOT NULL AND v_key <> '' THEN
    BEGIN
      PERFORM net.http_post(
        url := v_url,
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-ingest-key', v_key
        ),
        body := v_payload
      );
    EXCEPTION WHEN OTHERS THEN
      -- Non-blocking fallback: row remains queued in revalidate_outbox
      NULL;
    END;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS editorial_articles_revalidate_trg ON public.editorial_articles;
CREATE TRIGGER editorial_articles_revalidate_trg
  AFTER INSERT OR UPDATE OR DELETE ON public.editorial_articles
  FOR EACH ROW EXECUTE FUNCTION public.trigger_editorial_revalidate();

DROP TRIGGER IF EXISTS breaking_tickers_revalidate_trg ON public.breaking_tickers;
CREATE TRIGGER breaking_tickers_revalidate_trg
  AFTER INSERT OR UPDATE OR DELETE ON public.breaking_tickers
  FOR EACH ROW EXECUTE FUNCTION public.trigger_editorial_revalidate();

DROP TRIGGER IF EXISTS live_blog_entries_revalidate_trg ON public.live_blog_entries;
CREATE TRIGGER live_blog_entries_revalidate_trg
  AFTER INSERT OR UPDATE OR DELETE ON public.live_blog_entries
  FOR EACH ROW EXECUTE FUNCTION public.trigger_editorial_revalidate();

-- 12) Enable Supabase Realtime on editorial CMS feeds
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.editorial_articles;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.live_blog_entries;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.breaking_tickers;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.editorial_articles REPLICA IDENTITY FULL;
ALTER TABLE public.live_blog_entries REPLICA IDENTITY FULL;
ALTER TABLE public.breaking_tickers REPLICA IDENTITY FULL;
`;
}

export function buildEditorialHardeningMigrationSql(): string {
  return `-- =============================================================================
-- BVAI Enterprise Hardening: OCC Locks, Strict State Machine, Explicit 5-Role RLS & Outbox DLQ
-- Migration: 20261214020000_editorial_hardening_dlq_locks.sql
-- Strictly ADDITIVE & Idempotent: preserves existing tables, Flutter apps & worker RPCs.
-- =============================================================================

-- 1) Optimistic Concurrency Control (OCC) & Expanded Workflow States on editorial_articles
ALTER TABLE public.editorial_articles
  ADD COLUMN IF NOT EXISTS version int NOT NULL DEFAULT 1 CHECK (version >= 1);

DO $$
DECLARE
  v_conname text;
BEGIN
  SELECT c.conname INTO v_conname
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  WHERE n.nspname = 'public'
    AND t.relname = 'editorial_articles'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) ILIKE '%status IN%';

  IF v_conname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.editorial_articles DROP CONSTRAINT %I', v_conname);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname = 'editorial_articles' AND c.conname = 'editorial_articles_status_workflow_chk'
  ) THEN
    ALTER TABLE public.editorial_articles
      ADD CONSTRAINT editorial_articles_status_workflow_chk
      CHECK (status IN ('draft', 'in_fact_check', 'fact_check', 'approved', 'editor_review', 'scheduled', 'published', 'archived'));
  END IF;
END $$;

-- 2) Revalidate Outbox Reliability Columns (Retry, Backoff, Idempotency & Dead-Letter Queue)
ALTER TABLE public.revalidate_outbox
  ADD COLUMN IF NOT EXISTS retry_count int NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  ADD COLUMN IF NOT EXISTS max_retries int NOT NULL DEFAULT 5 CHECK (max_retries >= 1),
  ADD COLUMN IF NOT EXISTS next_retry_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS last_error text,
  ADD COLUMN IF NOT EXISTS pg_net_request_id bigint,
  ADD COLUMN IF NOT EXISTS dispatched_at timestamptz,
  ADD COLUMN IF NOT EXISTS dead_lettered_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS revalidate_outbox_idempotency_uidx
  ON public.revalidate_outbox (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS revalidate_outbox_due_idx
  ON public.revalidate_outbox (next_retry_at ASC)
  WHERE dispatched = false AND dead_lettered_at IS NULL;

-- 3) Strict Workflow State-Machine & Optimistic Lock Trigger for editorial_articles
CREATE OR REPLACE FUNCTION public.enforce_editorial_article_lifecycle()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_norm_old text;
  v_norm_new text;
  v_has_verified_log boolean := false;
BEGIN
  -- Optimistic Concurrency Control: require caller to pass expected_version + 1
  IF NEW.version IS DISTINCT FROM (OLD.version + 1) THEN
    RAISE EXCEPTION 'optimistic_lock_conflict: expected version %, got %', OLD.version + 1, NEW.version
      USING ERRCODE = '40901',
            DETAIL = 'Concurrent modification detected on editorial_articles. Reload latest version and retry.';
  END IF;

  -- Normalize legacy aliases to canonical workflow states for transition validation
  v_norm_old := CASE OLD.status
    WHEN 'fact_check' THEN 'in_fact_check'
    WHEN 'editor_review' THEN 'approved'
    ELSE OLD.status
  END;

  v_norm_new := CASE NEW.status
    WHEN 'fact_check' THEN 'in_fact_check'
    WHEN 'editor_review' THEN 'approved'
    ELSE NEW.status
  END;

  IF v_norm_new <> v_norm_old THEN
    -- Validate permitted directed graph edges:
    -- draft -> in_fact_check -> approved -> published -> archived
    IF NOT (
      (v_norm_old = 'draft' AND v_norm_new IN ('in_fact_check', 'archived'))
      OR (v_norm_old = 'in_fact_check' AND v_norm_new IN ('approved', 'draft', 'archived'))
      OR (v_norm_old = 'approved' AND v_norm_new IN ('published', 'scheduled', 'in_fact_check', 'draft', 'archived'))
      OR (v_norm_old = 'scheduled' AND v_norm_new IN ('published', 'approved', 'archived'))
      OR (v_norm_old = 'published' AND v_norm_new IN ('archived', 'draft'))
      OR (v_norm_old = 'archived' AND v_norm_new = 'draft')
    ) THEN
      RAISE EXCEPTION 'invalid_workflow_transition: cannot move editorial_article from % to %', OLD.status, NEW.status
        USING ERRCODE = '22023';
    END IF;

    -- Role enforcement when executed under user session JWT
    IF auth.role() <> 'service_role' THEN
      IF v_norm_new = 'published' AND NOT public.has_editorial_role(ARRAY['senior_editor', 'admin']) THEN
        RAISE EXCEPTION 'forbidden_publish_transition: only senior_editor or admin can publish articles'
          USING ERRCODE = '42501';
      END IF;

      IF v_norm_new = 'approved' THEN
        IF NOT public.has_editorial_role(ARRAY['fact_checker', 'senior_editor', 'admin']) THEN
          RAISE EXCEPTION 'forbidden_approval_transition: fact_checker or senior_editor role required'
            USING ERRCODE = '42501';
        END IF;
        IF NEW.fact_status <> 'verified' THEN
          SELECT EXISTS (
            SELECT 1 FROM public.fact_check_logs f
            WHERE f.editorial_article_id = NEW.id AND f.verdict = 'verified'
          ) INTO v_has_verified_log;
          IF NOT v_has_verified_log AND NOT public.has_editorial_role(ARRAY['admin']) THEN
            RAISE EXCEPTION 'fact_check_signoff_required: record a verified fact_check_logs entry before approval'
              USING ERRCODE = '23514';
          END IF;
          IF v_has_verified_log THEN
            NEW.fact_status := 'verified';
          END IF;
        END IF;
      END IF;
    END IF;

    IF v_norm_new = 'published' AND NEW.published_at IS NULL THEN
      NEW.published_at := now();
    END IF;
  ELSIF v_norm_old = 'archived' AND auth.role() <> 'service_role' AND NOT public.has_editorial_role(ARRAY['admin']) THEN
    RAISE EXCEPTION 'archived_article_locked: transition back to draft before editing'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS editorial_articles_lifecycle_trg ON public.editorial_articles;
CREATE TRIGGER editorial_articles_lifecycle_trg
  BEFORE UPDATE ON public.editorial_articles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_editorial_article_lifecycle();

-- 4) Fact-Check Sign-off Guard on fact_check_logs
CREATE OR REPLACE FUNCTION public.enforce_fact_check_signoff()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() <> 'service_role' THEN
    IF NOT public.has_editorial_role(ARRAY['fact_checker']) THEN
      RAISE EXCEPTION 'forbidden_fact_check_signoff: only fact_checker role can sign off fact_check_logs'
        USING ERRCODE = '42501';
    END IF;
    IF NEW.checked_by IS NULL THEN
      NEW.checked_by := auth.uid();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS fact_check_logs_signoff_trg ON public.fact_check_logs;
CREATE TRIGGER fact_check_logs_signoff_trg
  BEFORE INSERT OR UPDATE ON public.fact_check_logs
  FOR EACH ROW EXECUTE FUNCTION public.enforce_fact_check_signoff();

-- 5) Explicit SELECT / INSERT / UPDATE / DELETE RLS Policies for All 5 Roles
-- Roles covered explicitly: reporter, fact_checker, senior_editor, broadcast_producer, admin

-- 5a) editorial_memberships
DROP POLICY IF EXISTS editorial_memberships_self_or_admin ON public.editorial_memberships;
DROP POLICY IF EXISTS editorial_memberships_admin_write ON public.editorial_memberships;
DROP POLICY IF EXISTS editorial_memberships_select_all_roles ON public.editorial_memberships;
DROP POLICY IF EXISTS editorial_memberships_insert_admin ON public.editorial_memberships;
DROP POLICY IF EXISTS editorial_memberships_update_admin ON public.editorial_memberships;
DROP POLICY IF EXISTS editorial_memberships_delete_admin ON public.editorial_memberships;

CREATE POLICY editorial_memberships_select_all_roles ON public.editorial_memberships
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_editorial_role(ARRAY['reporter', 'fact_checker', 'senior_editor', 'broadcast_producer', 'admin'])
  );

CREATE POLICY editorial_memberships_insert_admin ON public.editorial_memberships
  FOR INSERT TO authenticated
  WITH CHECK (public.has_editorial_role(ARRAY['admin']));

CREATE POLICY editorial_memberships_update_admin ON public.editorial_memberships
  FOR UPDATE TO authenticated
  USING (public.has_editorial_role(ARRAY['admin']))
  WITH CHECK (public.has_editorial_role(ARRAY['admin']));

CREATE POLICY editorial_memberships_delete_admin ON public.editorial_memberships
  FOR DELETE TO authenticated
  USING (public.has_editorial_role(ARRAY['admin']));

-- 5b) editorial_articles
DROP POLICY IF EXISTS editorial_articles_public_read ON public.editorial_articles;
DROP POLICY IF EXISTS editorial_articles_reporter_insert ON public.editorial_articles;
DROP POLICY IF EXISTS editorial_articles_role_update ON public.editorial_articles;
DROP POLICY IF EXISTS editorial_articles_admin_delete ON public.editorial_articles;
DROP POLICY IF EXISTS editorial_articles_select_policy ON public.editorial_articles;
DROP POLICY IF EXISTS editorial_articles_insert_policy ON public.editorial_articles;
DROP POLICY IF EXISTS editorial_articles_update_policy ON public.editorial_articles;
DROP POLICY IF EXISTS editorial_articles_delete_policy ON public.editorial_articles;

CREATE POLICY editorial_articles_select_policy ON public.editorial_articles
  FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    OR author_id = auth.uid()
    OR public.has_editorial_role(ARRAY['reporter', 'fact_checker', 'senior_editor', 'broadcast_producer', 'admin'])
  );

CREATE POLICY editorial_articles_insert_policy ON public.editorial_articles
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_editorial_role(ARRAY['reporter', 'fact_checker', 'senior_editor', 'broadcast_producer', 'admin'])
    AND (
      public.has_editorial_role(ARRAY['senior_editor', 'admin'])
      OR (status IN ('draft', 'in_fact_check', 'fact_check') AND (author_id IS NULL OR author_id = auth.uid()))
    )
  );

CREATE POLICY editorial_articles_update_policy ON public.editorial_articles
  FOR UPDATE TO authenticated
  USING (
    (public.has_editorial_role(ARRAY['reporter']) AND author_id = auth.uid() AND status IN ('draft', 'in_fact_check', 'fact_check'))
    OR public.has_editorial_role(ARRAY['fact_checker', 'senior_editor', 'broadcast_producer', 'admin'])
  )
  WITH CHECK (
    (public.has_editorial_role(ARRAY['reporter']) AND author_id = auth.uid() AND status IN ('draft', 'in_fact_check', 'fact_check'))
    OR (
      public.has_editorial_role(ARRAY['fact_checker'])
      AND status IN ('draft', 'in_fact_check', 'fact_check', 'approved', 'editor_review')
    )
    OR (
      public.has_editorial_role(ARRAY['broadcast_producer'])
      AND status IN ('approved', 'editor_review', 'scheduled')
    )
    OR public.has_editorial_role(ARRAY['senior_editor', 'admin'])
  );

CREATE POLICY editorial_articles_delete_policy ON public.editorial_articles
  FOR DELETE TO authenticated
  USING (
    (public.has_editorial_role(ARRAY['reporter']) AND author_id = auth.uid() AND status = 'draft')
    OR public.has_editorial_role(ARRAY['senior_editor', 'admin'])
  );

-- 5c) live_blog_entries
DROP POLICY IF EXISTS live_blog_public_read ON public.live_blog_entries;
DROP POLICY IF EXISTS live_blog_staff_write ON public.live_blog_entries;
DROP POLICY IF EXISTS live_blog_select_policy ON public.live_blog_entries;
DROP POLICY IF EXISTS live_blog_insert_policy ON public.live_blog_entries;
DROP POLICY IF EXISTS live_blog_update_policy ON public.live_blog_entries;
DROP POLICY IF EXISTS live_blog_delete_policy ON public.live_blog_entries;

CREATE POLICY live_blog_select_policy ON public.live_blog_entries
  FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    OR public.has_editorial_role(ARRAY['reporter', 'fact_checker', 'senior_editor', 'broadcast_producer', 'admin'])
  );

CREATE POLICY live_blog_insert_policy ON public.live_blog_entries
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_editorial_role(ARRAY['senior_editor', 'broadcast_producer', 'admin'])
    OR (public.has_editorial_role(ARRAY['reporter', 'fact_checker']) AND status = 'draft')
  );

CREATE POLICY live_blog_update_policy ON public.live_blog_entries
  FOR UPDATE TO authenticated
  USING (
    public.has_editorial_role(ARRAY['senior_editor', 'broadcast_producer', 'admin'])
    OR (public.has_editorial_role(ARRAY['reporter', 'fact_checker']) AND author_id = auth.uid() AND status = 'draft')
  )
  WITH CHECK (
    public.has_editorial_role(ARRAY['senior_editor', 'broadcast_producer', 'admin'])
    OR (public.has_editorial_role(ARRAY['reporter', 'fact_checker']) AND status = 'draft')
  );

CREATE POLICY live_blog_delete_policy ON public.live_blog_entries
  FOR DELETE TO authenticated
  USING (public.has_editorial_role(ARRAY['senior_editor', 'broadcast_producer', 'admin']));

-- 5d) breaking_tickers
DROP POLICY IF EXISTS breaking_tickers_public_read ON public.breaking_tickers;
DROP POLICY IF EXISTS breaking_tickers_editor_write ON public.breaking_tickers;
DROP POLICY IF EXISTS breaking_tickers_select_policy ON public.breaking_tickers;
DROP POLICY IF EXISTS breaking_tickers_insert_policy ON public.breaking_tickers;
DROP POLICY IF EXISTS breaking_tickers_update_policy ON public.breaking_tickers;
DROP POLICY IF EXISTS breaking_tickers_delete_policy ON public.breaking_tickers;

CREATE POLICY breaking_tickers_select_policy ON public.breaking_tickers
  FOR SELECT TO anon, authenticated
  USING (
    (is_active = true AND (expires_at IS NULL OR expires_at > now()))
    OR public.has_editorial_role(ARRAY['reporter', 'fact_checker', 'senior_editor', 'broadcast_producer', 'admin'])
  );

CREATE POLICY breaking_tickers_insert_policy ON public.breaking_tickers
  FOR INSERT TO authenticated
  WITH CHECK (public.has_editorial_role(ARRAY['senior_editor', 'broadcast_producer', 'admin']));

CREATE POLICY breaking_tickers_update_policy ON public.breaking_tickers
  FOR UPDATE TO authenticated
  USING (public.has_editorial_role(ARRAY['senior_editor', 'broadcast_producer', 'admin']))
  WITH CHECK (public.has_editorial_role(ARRAY['senior_editor', 'broadcast_producer', 'admin']));

CREATE POLICY breaking_tickers_delete_policy ON public.breaking_tickers
  FOR DELETE TO authenticated
  USING (public.has_editorial_role(ARRAY['senior_editor', 'admin']));

-- 5e) fact_check_logs (strictly fact_checker sign-off on INSERT/UPDATE)
DROP POLICY IF EXISTS fact_check_logs_read ON public.fact_check_logs;
DROP POLICY IF EXISTS fact_check_logs_write ON public.fact_check_logs;
DROP POLICY IF EXISTS fact_check_logs_select_policy ON public.fact_check_logs;
DROP POLICY IF EXISTS fact_check_logs_insert_policy ON public.fact_check_logs;
DROP POLICY IF EXISTS fact_check_logs_update_policy ON public.fact_check_logs;
DROP POLICY IF EXISTS fact_check_logs_delete_policy ON public.fact_check_logs;

CREATE POLICY fact_check_logs_select_policy ON public.fact_check_logs
  FOR SELECT TO anon, authenticated
  USING (
    verdict = 'verified'
    OR public.has_editorial_role(ARRAY['reporter', 'fact_checker', 'senior_editor', 'broadcast_producer', 'admin'])
  );

CREATE POLICY fact_check_logs_insert_policy ON public.fact_check_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.has_editorial_role(ARRAY['fact_checker']));

CREATE POLICY fact_check_logs_update_policy ON public.fact_check_logs
  FOR UPDATE TO authenticated
  USING (public.has_editorial_role(ARRAY['fact_checker']))
  WITH CHECK (public.has_editorial_role(ARRAY['fact_checker']));

CREATE POLICY fact_check_logs_delete_policy ON public.fact_check_logs
  FOR DELETE TO authenticated
  USING (public.has_editorial_role(ARRAY['admin']));

-- 5f) media_assets
DROP POLICY IF EXISTS media_assets_read ON public.media_assets;
DROP POLICY IF EXISTS media_assets_write ON public.media_assets;
DROP POLICY IF EXISTS media_assets_select_policy ON public.media_assets;
DROP POLICY IF EXISTS media_assets_insert_policy ON public.media_assets;
DROP POLICY IF EXISTS media_assets_update_policy ON public.media_assets;
DROP POLICY IF EXISTS media_assets_delete_policy ON public.media_assets;

CREATE POLICY media_assets_select_policy ON public.media_assets
  FOR SELECT TO anon, authenticated
  USING (
    public.has_editorial_role(ARRAY['reporter', 'fact_checker', 'senior_editor', 'broadcast_producer', 'admin'])
    OR EXISTS (
      SELECT 1 FROM public.editorial_articles ea
      WHERE ea.id = media_assets.editorial_article_id AND ea.status = 'published'
    )
    OR asset_kind = 'live_hls'
  );

CREATE POLICY media_assets_insert_policy ON public.media_assets
  FOR INSERT TO authenticated
  WITH CHECK (public.has_editorial_role(ARRAY['reporter', 'fact_checker', 'senior_editor', 'broadcast_producer', 'admin']));

CREATE POLICY media_assets_update_policy ON public.media_assets
  FOR UPDATE TO authenticated
  USING (public.has_editorial_role(ARRAY['reporter', 'fact_checker', 'senior_editor', 'broadcast_producer', 'admin']))
  WITH CHECK (public.has_editorial_role(ARRAY['fact_checker', 'senior_editor', 'broadcast_producer', 'admin']) OR created_by = auth.uid());

CREATE POLICY media_assets_delete_policy ON public.media_assets
  FOR DELETE TO authenticated
  USING (public.has_editorial_role(ARRAY['senior_editor', 'broadcast_producer', 'admin']));

-- 5g) revalidate_outbox (explicit read for admin/ops, service_role full mutation)
DROP POLICY IF EXISTS revalidate_outbox_service_only ON public.revalidate_outbox;
DROP POLICY IF EXISTS revalidate_outbox_select_admin ON public.revalidate_outbox;
DROP POLICY IF EXISTS revalidate_outbox_service_insert ON public.revalidate_outbox;
DROP POLICY IF EXISTS revalidate_outbox_service_update ON public.revalidate_outbox;
DROP POLICY IF EXISTS revalidate_outbox_service_delete ON public.revalidate_outbox;

CREATE POLICY revalidate_outbox_select_admin ON public.revalidate_outbox
  FOR SELECT TO authenticated
  USING (public.has_editorial_role(ARRAY['admin', 'senior_editor']));

CREATE POLICY revalidate_outbox_service_insert ON public.revalidate_outbox
  FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY revalidate_outbox_service_update ON public.revalidate_outbox
  FOR UPDATE TO service_role USING (true) WITH CHECK (true);

CREATE POLICY revalidate_outbox_service_delete ON public.revalidate_outbox
  FOR DELETE TO service_role USING (true);

-- 6) HMAC-SHA256 Signing Helper + Idempotent Outbox Trigger + Exponential Backoff Replay
CREATE OR REPLACE FUNCTION public.compute_outbox_hmac(p_message text, p_secret text)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_sig bytea;
BEGIN
  IF p_secret IS NULL OR p_secret = '' THEN
    RETURN NULL;
  END IF;
  BEGIN
    SELECT extensions.hmac(convert_to(p_message, 'UTF8'), convert_to(p_secret, 'UTF8'), 'sha256')
    INTO v_sig;
    RETURN 'sha256=' || encode(v_sig, 'hex');
  EXCEPTION WHEN undefined_function THEN
    RETURN NULL;
  END;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_editorial_revalidate()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_url text;
  v_key text;
  v_hmac_secret text;
  v_row jsonb;
  v_old jsonb;
  v_payload jsonb;
  v_payload_text text;
  v_idem_key text;
  v_outbox_id uuid;
  v_ts text;
  v_sig text;
  v_headers jsonb;
  v_req_id bigint;
  v_should_fire boolean := false;
BEGIN
  v_row := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  v_old := CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END;

  IF TG_TABLE_NAME = 'editorial_articles' THEN
    v_should_fire := (v_row ->> 'status') = 'published'
      OR (v_old IS NOT NULL AND (v_old ->> 'status') = 'published');
  ELSIF TG_TABLE_NAME IN ('breaking_tickers', 'live_blog_entries') THEN
    v_should_fire := true;
  END IF;

  IF NOT v_should_fire THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  v_payload := jsonb_build_object(
    'type', TG_OP,
    'table', TG_TABLE_NAME,
    'record', v_row,
    'old_record', v_old
  );
  v_payload_text := v_payload::text;
  v_idem_key := md5(
    TG_TABLE_NAME || ':' || COALESCE(v_row ->> 'id', '') || ':' ||
    COALESCE(v_row ->> 'version', '') || ':' || COALESCE(v_row ->> 'updated_at', '') || ':' || TG_OP
  );

  INSERT INTO public.revalidate_outbox (
    table_name, record_id, slug, category, event_type, payload, idempotency_key, next_retry_at
  )
  VALUES (
    TG_TABLE_NAME,
    NULLIF(v_row ->> 'id', '')::uuid,
    v_row ->> 'slug',
    v_row ->> 'category',
    TG_OP,
    v_payload,
    v_idem_key,
    now()
  )
  ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING
  RETURNING id INTO v_outbox_id;

  IF v_outbox_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  BEGIN
    SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'BVAI_REVALIDATE_URL' LIMIT 1;
    SELECT decrypted_secret INTO v_key FROM vault.decrypted_secrets WHERE name = 'NEWSROOM_INGEST_KEY' LIMIT 1;
    SELECT decrypted_secret INTO v_hmac_secret FROM vault.decrypted_secrets WHERE name = 'BVAI_WEBHOOK_HMAC_SECRET' LIMIT 1;
  EXCEPTION WHEN OTHERS THEN
    v_url := NULL;
    v_key := NULL;
    v_hmac_secret := NULL;
  END;

  IF v_url IS NOT NULL AND v_url <> '' AND v_key IS NOT NULL AND v_key <> '' THEN
    v_ts := floor(extract(epoch from clock_timestamp()))::bigint::text;
    v_sig := public.compute_outbox_hmac(v_ts || '.' || v_payload_text, COALESCE(NULLIF(v_hmac_secret, ''), v_key));
    v_headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-ingest-key', v_key,
      'x-idempotency-key', v_idem_key,
      'x-bvai-timestamp', v_ts
    );
    IF v_sig IS NOT NULL THEN
      v_headers := v_headers || jsonb_build_object('x-bvai-signature', v_sig);
    END IF;

    BEGIN
      SELECT net.http_post(
        url := v_url,
        headers := v_headers,
        body := v_payload
      ) INTO v_req_id;

      UPDATE public.revalidate_outbox
      SET dispatched = true,
          dispatched_at = now(),
          pg_net_request_id = v_req_id
      WHERE id = v_outbox_id;
    EXCEPTION WHEN OTHERS THEN
      UPDATE public.revalidate_outbox
      SET retry_count = 1,
          next_retry_at = now() + interval '15 seconds',
          last_error = left(SQLERRM, 500)
      WHERE id = v_outbox_id;
    END;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE OR REPLACE FUNCTION public.process_revalidate_outbox(p_batch_size int DEFAULT 20)
RETURNS TABLE (outbox_id uuid, outcome text, retry_count int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.revalidate_outbox%ROWTYPE;
  v_url text;
  v_key text;
  v_hmac_secret text;
  v_ts text;
  v_sig text;
  v_headers jsonb;
  v_req_id bigint;
  v_next_retry int;
BEGIN
  SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'BVAI_REVALIDATE_URL' LIMIT 1;
  SELECT decrypted_secret INTO v_key FROM vault.decrypted_secrets WHERE name = 'NEWSROOM_INGEST_KEY' LIMIT 1;
  SELECT decrypted_secret INTO v_hmac_secret FROM vault.decrypted_secrets WHERE name = 'BVAI_WEBHOOK_HMAC_SECRET' LIMIT 1;

  IF v_url IS NULL OR v_url = '' OR v_key IS NULL OR v_key = '' THEN
    RETURN;
  END IF;

  FOR v_row IN
    SELECT *
    FROM public.revalidate_outbox
    WHERE dispatched = false
      AND dead_lettered_at IS NULL
      AND next_retry_at <= now()
    ORDER BY next_retry_at ASC
    LIMIT GREATEST(1, LEAST(p_batch_size, 100))
    FOR UPDATE SKIP LOCKED
  LOOP
    BEGIN
      v_ts := floor(extract(epoch from clock_timestamp()))::bigint::text;
      v_sig := public.compute_outbox_hmac(
        v_ts || '.' || v_row.payload::text,
        COALESCE(NULLIF(v_hmac_secret, ''), v_key)
      );
      v_headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-ingest-key', v_key,
        'x-idempotency-key', COALESCE(v_row.idempotency_key, v_row.id::text),
        'x-bvai-timestamp', v_ts
      );
      IF v_sig IS NOT NULL THEN
        v_headers := v_headers || jsonb_build_object('x-bvai-signature', v_sig);
      END IF;

      SELECT net.http_post(url := v_url, headers := v_headers, body := v_row.payload)
      INTO v_req_id;

      UPDATE public.revalidate_outbox
      SET dispatched = true,
          dispatched_at = now(),
          pg_net_request_id = v_req_id,
          last_error = NULL
      WHERE id = v_row.id;

      outbox_id := v_row.id;
      outcome := 'dispatched';
      retry_count := v_row.retry_count;
      RETURN NEXT;
    EXCEPTION WHEN OTHERS THEN
      v_next_retry := v_row.retry_count + 1;
      IF v_next_retry >= v_row.max_retries THEN
        UPDATE public.revalidate_outbox
        SET retry_count = v_next_retry,
            dead_lettered_at = now(),
            last_error = left(SQLERRM, 500)
        WHERE id = v_row.id;
        outbox_id := v_row.id;
        outcome := 'dead_lettered';
      ELSE
        UPDATE public.revalidate_outbox
        SET retry_count = v_next_retry,
            next_retry_at = now() + (interval '15 seconds' * power(2, LEAST(v_next_retry, 8))),
            last_error = left(SQLERRM, 500)
        WHERE id = v_row.id;
        outbox_id := v_row.id;
        outcome := 'rescheduled';
      END IF;
      retry_count := v_next_retry;
      RETURN NEXT;
    END;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.process_revalidate_outbox(int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_revalidate_outbox(int) TO service_role;
`;
}

export function buildRevalidateRouteTs(): string {
  return `import { createHmac, timingSafeEqual } from 'crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { categorySlug, isKnownCategorySlug } from '../../../../lib/category';
import { canonicalSiteUrl } from '../../../../lib/site';
import { submitIndexNow } from '../../../../lib/indexnow';
import {
  extractProvidedKey,
  ingestConfigured,
  ingestExpectedKey,
  ingestKeyOk,
} from '../../../../lib/ingest-auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const MAX_WEBHOOK_BYTES = 64 * 1024;
const CLOUDFLARE_BATCH_LIMIT = 30;
const HMAC_MAX_SKEW_SEC = 300;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SITE = canonicalSiteUrl();

const WebhookRecordSchema = z
  .object({
    id: z.string().optional(),
    slug: z.string().optional(),
    status: z.string().optional(),
    category: z.string().optional(),
    category_key: z.string().optional(),
  })
  .passthrough();

const RevalidateWebhookSchema = z
  .object({
    type: z.string().optional(),
    table: z.string().optional(),
    record: WebhookRecordSchema.nullable().optional(),
    old_record: WebhookRecordSchema.nullable().optional(),
  })
  .passthrough();

type WebhookRecord = z.infer<typeof WebhookRecordSchema>;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function articlePathSegment(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const slug = value.trim();
  if (!slug || slug.length > 200 || /[\\/?#\\u0000-\\u001f]/u.test(slug)) return null;
  return encodeURIComponent(slug);
}

function categoryPath(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const slug = categorySlug(value);
  return isKnownCategorySlug(slug) ? \`/category/\${slug}\` : null;
}

function verifyWebhookHmac(req: Request, rawBody: string): { ok: boolean; reason?: string } {
  const hmacSecret = process.env.BVAI_WEBHOOK_HMAC_SECRET?.trim();
  const sigHeader = req.headers.get('x-bvai-signature')?.trim() || '';
  const tsHeader = req.headers.get('x-bvai-timestamp')?.trim() || '';
  const requireHmac = process.env.BVAI_REQUIRE_WEBHOOK_HMAC === 'true';

  if (!hmacSecret && !sigHeader) {
    return { ok: true };
  }
  if (!hmacSecret && sigHeader) {
    // Signature header sent while HMAC secret unset; still require verified ingest key above
    return requireHmac ? { ok: false, reason: 'hmac_secret_missing' } : { ok: true };
  }
  if (!sigHeader) {
    return requireHmac ? { ok: false, reason: 'missing_signature' } : { ok: true };
  }

  let message = rawBody;
  if (tsHeader) {
    const parsedTs = Number(tsHeader);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(parsedTs) || Math.abs(nowSec - parsedTs) > HMAC_MAX_SKEW_SEC) {
      return { ok: false, reason: 'timestamp_skew_exceeded' };
    }
    message = \`\${tsHeader}.\${rawBody}\`;
  }

  const providedHex = sigHeader.replace(/^sha256=/i, '').toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(providedHex)) {
    return { ok: false, reason: 'malformed_signature' };
  }

  const expectedHex = createHmac('sha256', hmacSecret!).update(message, 'utf8').digest('hex');
  const match = timingSafeEqual(Buffer.from(providedHex, 'hex'), Buffer.from(expectedHex, 'hex'));
  return match ? { ok: true } : { ok: false, reason: 'invalid_signature' };
}

type BatchPurgeReport = {
  attempted: boolean;
  ok: boolean;
  purgedCount: number;
  batches: number;
  failedBatches: Array<{ batchIndex: number; status?: number; error?: string }>;
};

async function purgeCloudflareUrls(paths: string[]): Promise<BatchPurgeReport> {
  const zoneId = process.env.CLOUDFLARE_ZONE_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!zoneId || !apiToken) {
    return { attempted: false, ok: false, purgedCount: 0, batches: 0, failedBatches: [] };
  }

  const base = SITE.replace(/\\/+$/, '');
  const uniqueUrls = [...new Set(paths.map((p) => (p.startsWith('http') ? p : \`\${base}\${p}\`)))];
  const chunks: string[][] = [];
  for (let i = 0; i < uniqueUrls.length; i += CLOUDFLARE_BATCH_LIMIT) {
    chunks.push(uniqueUrls.slice(i, i + CLOUDFLARE_BATCH_LIMIT));
  }

  const failedBatches: Array<{ batchIndex: number; status?: number; error?: string }> = [];
  let purgedCount = 0;

  for (let idx = 0; idx < chunks.length; idx++) {
    const files = chunks[idx];
    try {
      const resp = await fetch(\`https://api.cloudflare.com/client/v4/zones/\${zoneId}/purge_cache\`, {
        method: 'POST',
        headers: {
          Authorization: \`Bearer \${apiToken}\`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ files }),
        signal: AbortSignal.timeout(5000),
      });
      if (resp.ok) {
        purgedCount += files.length;
      } else {
        failedBatches.push({ batchIndex: idx, status: resp.status, error: \`http_\${resp.status}\` });
        console.error(
          JSON.stringify({
            event: 'cloudflare_purge_partial_failure',
            batchIndex: idx,
            status: resp.status,
            count: files.length,
          }),
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'network_error';
      failedBatches.push({ batchIndex: idx, error: msg });
      console.error(
        JSON.stringify({
          event: 'cloudflare_purge_partial_failure',
          batchIndex: idx,
          error: msg,
          count: files.length,
        }),
      );
    }
  }

  return {
    attempted: true,
    ok: failedBatches.length === 0,
    purgedCount,
    batches: chunks.length,
    failedBatches,
  };
}

export async function POST(req: Request) {
  if (!ingestConfigured()) {
    return json({ error: 'ingest_unconfigured' }, 500);
  }
  const provided = extractProvidedKey(req);
  if (!ingestKeyOk(provided, ingestExpectedKey())) {
    return json({ error: 'unauthorized' }, 401);
  }

  const rawBody = await req.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_WEBHOOK_BYTES) {
    return json({ error: 'payload_too_large' }, 413);
  }

  const hmacCheck = verifyWebhookHmac(req, rawBody);
  if (!hmacCheck.ok) {
    return json({ error: hmacCheck.reason || 'invalid_signature' }, 401);
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(rawBody);
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }

  const validated = RevalidateWebhookSchema.safeParse(parsedRaw);
  if (!validated.success) {
    return json({ error: 'invalid_payload', details: validated.error.issues.slice(0, 3) }, 400);
  }

  const payload = validated.data;
  const tableName = typeof payload.table === 'string' ? payload.table : '';
  const record: WebhookRecord = payload.record ?? payload;
  const oldRecord: WebhookRecord | null = payload.old_record ?? null;

  // Live ticker / live blog updates purge homepage & live feeds immediately
  if (tableName === 'breaking_tickers' || tableName === 'live_blog_entries') {
    const livePaths = ['/', '/api/public/feed.json', '/api/public/live.json'];
    for (const p of livePaths) revalidatePath(p);
    revalidateTag('articles');
    const cloudflare = await purgeCloudflareUrls(livePaths);
    return json({
      ok: true,
      revalidated: [...livePaths, 'tag:articles'],
      event: tableName,
      cloudflare,
    });
  }

  const newStatus = typeof record.status === 'string' ? record.status : null;
  const oldStatus = typeof oldRecord?.status === 'string' ? oldRecord.status : null;
  const eventType = typeof payload.type === 'string' ? payload.type.toUpperCase() : '';
  const isPublished = newStatus === 'published';
  const wasPublished = oldStatus === 'published';
  const isRemoval = wasPublished && (eventType === 'DELETE' || (newStatus !== null && newStatus !== 'published'));

  if (!isPublished && !isRemoval) {
    if (
      newStatus &&
      [
        'draft',
        'pending',
        'submitted',
        'in_fact_check',
        'fact_check',
        'approved',
        'editor_review',
        'rejected',
        'archived',
      ].includes(newStatus)
    ) {
      return json({ ok: true, skipped: true, reason: 'article_not_published' });
    }
    return json({ error: 'published_status_required' }, 400);
  }

  const records = [record, oldRecord].filter((value): value is WebhookRecord => Boolean(value));
  const articleSegments = new Set<string>();
  for (const item of records) {
    const slug = articlePathSegment(item.slug);
    if (slug) articleSegments.add(slug);
    if (typeof item.id === 'string' && UUID_RE.test(item.id)) articleSegments.add(item.id);
  }
  if (!articleSegments.size) {
    return json({ error: 'article_identifier_required' }, 400);
  }

  const paths = new Set<string>(['/', '/api/public/feed.json', '/news-sitemap.xml', '/rss.xml']);
  for (const segment of articleSegments) paths.add(\`/article/\${segment}\`);
  for (const item of records) {
    const category = categoryPath(item.category_key) || categoryPath(item.category);
    if (category) paths.add(category);
  }

  const pathList = [...paths];
  for (const path of pathList) revalidatePath(path);
  revalidateTag('articles');

  const cloudflare = await purgeCloudflareUrls(pathList);
  const indexNowUrls = [...articleSegments].map((segment) => \`\${SITE}/article/\${segment}\`);
  const indexNow = await submitIndexNow(indexNowUrls);

  return json({
    ok: true,
    revalidated: [...pathList, 'tag:articles'],
    event: isPublished ? 'published' : 'unpublished',
    cloudflare,
    indexNow,
  });
}
`;
}

