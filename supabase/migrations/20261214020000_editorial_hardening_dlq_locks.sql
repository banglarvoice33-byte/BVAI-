-- =============================================================================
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
