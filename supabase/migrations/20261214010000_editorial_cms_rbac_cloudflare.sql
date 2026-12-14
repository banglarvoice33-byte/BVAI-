-- =============================================================================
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
