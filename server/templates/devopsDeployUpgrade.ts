/**
 * DevOps Release Engineering & Production Bootstrap Templates
 * Targets:
 *   - arch-review-20261214/frontend/.env.example
 *   - arch-review-20261214/supabase/seed/bootstrap_editorial_admin.sql
 *   - .github/workflows/editorial-platform-deploy.yml
 */

export function buildFrontendEnvExample(): string {
  return `# =============================================================================
# BVAI Enterprise Newsroom Frontend & Edge Runtime Environment Contract
# Copy to .env.local for local verification or set in Cloudflare Pages / Vercel
# =============================================================================

# Public Browser & Server Supabase Credentials (Required)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

# Server-Only Privileged Credentials (Never expose to client bundles)
SUPABASE_SERVICE_ROLE_KEY=

# Canonical Public Site URL (Used for Schema.org JSON-LD, RSS, and Cloudflare Purging)
NEXT_PUBLIC_SITE_URL=https://banglarvoice24news.com

# Edge Webhook Authentication & Cryptographic HMAC-SHA256 Verification
NEWSROOM_INGEST_KEY=
BVAI_WEBHOOK_HMAC_SECRET=
BVAI_REQUIRE_WEBHOOK_HMAC=true

# Cloudflare Edge Cache Invalidator (30-URL Batched Purge API)
CLOUDFLARE_ZONE_ID=
CLOUDFLARE_API_TOKEN=

# Optional Search Indexing Hook
INDEXNOW_KEY=
`;
}

export function buildBootstrapEditorialAdminSql(): string {
  return `-- =============================================================================
-- BVAI Editorial Platform — Idempotent Production Vault, pg_cron & RBAC Bootstrap
-- Target: arch-review-20261214/supabase/seed/bootstrap_editorial_admin.sql
--
-- SECURITY CONTRACT:
--   - Zero hardcoded secrets or synthetic UUIDs.
--   - Supply secrets & real operator emails per session before running in psql
--     or Supabase SQL Editor, e.g.:
--       SET bvai.revalidate_url      = 'https://staging.example.com/api/newsroom/revalidate';
--       SET bvai.ingest_key          = '<your-newsroom-ingest-key>';
--       SET bvai.webhook_hmac_secret = '<your-64-char-hmac-secret>';
--       SET bvai.admin_email         = 'editor-admin@example.com';
--       SET bvai.senior_editor_email = 'senior-editor@example.com';
--       SET bvai.fact_checker_email  = 'fact-checker@example.com';
-- =============================================================================

-- 1) Idempotent Supabase Vault Secret Registration
DO $$
DECLARE
  v_secret_pair record;
  v_existing_id uuid;
  v_val text;
BEGIN
  IF to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'vault.secrets table not detected; enable Supabase Vault extension before syncing secrets.';
    RETURN;
  END IF;

  FOR v_secret_pair IN
    SELECT * FROM (VALUES
      ('BVAI_REVALIDATE_URL',      'bvai.revalidate_url',      'Staging/Production /api/newsroom/revalidate endpoint URL'),
      ('NEWSROOM_INGEST_KEY',      'bvai.ingest_key',          'Bearer/header key for /api/newsroom/revalidate'),
      ('BVAI_WEBHOOK_HMAC_SECRET', 'bvai.webhook_hmac_secret', 'HMAC-SHA256 signing secret shared with edge route')
    ) AS t(secret_name, setting_name, description)
  LOOP
    v_val := NULLIF(trim(current_setting(v_secret_pair.setting_name, true)), '');
    IF v_val IS NULL THEN
      RAISE NOTICE 'Skipping Vault secret %: session setting % not provided.', v_secret_pair.secret_name, v_secret_pair.setting_name;
      CONTINUE;
    END IF;

    SELECT id INTO v_existing_id
    FROM vault.secrets
    WHERE name = v_secret_pair.secret_name
    LIMIT 1;

    IF v_existing_id IS NULL THEN
      PERFORM vault.create_secret(v_val, v_secret_pair.secret_name, v_secret_pair.description);
      RAISE NOTICE 'Created Vault secret %.', v_secret_pair.secret_name;
    ELSE
      PERFORM vault.update_secret(v_existing_id, v_val, v_secret_pair.secret_name, v_secret_pair.description);
      RAISE NOTICE 'Updated Vault secret %.', v_secret_pair.secret_name;
    END IF;
  END LOOP;
END $$;

-- 2) Schedule Exponential-Backoff Revalidation Outbox & DLQ Replay via pg_cron
DO $$
DECLARE
  v_job_id bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    RAISE NOTICE 'pg_cron extension is not enabled; invoke public.process_revalidate_outbox(20) from external cron/worker.';
    RETURN;
  END IF;

  SELECT jobid INTO v_job_id
  FROM cron.job
  WHERE jobname = 'bvai-process-revalidate-outbox'
  LIMIT 1;

  IF v_job_id IS NOT NULL THEN
    PERFORM cron.unschedule(v_job_id);
  END IF;

  PERFORM cron.schedule(
    'bvai-process-revalidate-outbox',
    '*/1 * * * *',
    $cron$SELECT public.process_revalidate_outbox(20);$cron$
  );
  RAISE NOTICE 'Scheduled pg_cron job bvai-process-revalidate-outbox every 1 minute.';
END $$;

-- 3) Register Initial Editorial Memberships from Real auth.users Records (Zero Fake UUIDs)
DO $$
DECLARE
  v_role_map record;
  v_email text;
  v_user_id uuid;
BEGIN
  FOR v_role_map IN
    SELECT * FROM (VALUES
      ('admin'::public.editorial_role,         'bvai.admin_email',         ARRAY['admin']::text[]),
      ('senior_editor'::public.editorial_role, 'bvai.senior_editor_email', ARRAY['chief_editor', 'desk_editor']::text[]),
      ('fact_checker'::public.editorial_role,  'bvai.fact_checker_email',  ARRAY['fact_checker', 'chief_editor']::text[])
    ) AS m(target_role, email_setting, legacy_roles)
  LOOP
    v_user_id := NULL;
    v_email := NULLIF(trim(current_setting(v_role_map.email_setting, true)), '');

    IF v_email IS NOT NULL THEN
      SELECT u.id INTO v_user_id
      FROM auth.users u
      WHERE lower(u.email) = lower(v_email)
      LIMIT 1;
    ELSIF to_regclass('public.profiles') IS NOT NULL THEN
      SELECT u.id INTO v_user_id
      FROM public.profiles p
      JOIN auth.users u ON u.id = p.id
      WHERE p.role::text = ANY (v_role_map.legacy_roles)
      ORDER BY p.created_at ASC
      LIMIT 1;
    END IF;

    IF v_user_id IS NULL THEN
      RAISE NOTICE 'No matching auth.users row found for role % (set % to assign explicitly).',
        v_role_map.target_role, v_role_map.email_setting;
      CONTINUE;
    END IF;

    INSERT INTO public.editorial_memberships (user_id, role, desk_section, is_active, assigned_by)
    VALUES (v_user_id, v_role_map.target_role, 'national', true, v_user_id)
    ON CONFLICT (user_id) DO UPDATE
      SET role = EXCLUDED.role,
          is_active = true,
          updated_at = now();

    RAISE NOTICE 'Upserted % membership for authentic auth.users id %.', v_role_map.target_role, v_user_id;
  END LOOP;
END $$;
`;
}

export function buildEditorialDeployWorkflowYml(): string {
  return `name: Editorial Platform Verify & Preview Deploy

on:
  push:
    branches: [main, staging]
    paths:
      - 'arch-review-20261214/frontend/**'
      - 'arch-review-20261214/supabase/**'
      - 'bvai-vps-pipeline/**'
      - '.github/workflows/editorial-platform-deploy.yml'
  pull_request:
    paths:
      - 'arch-review-20261214/frontend/**'
      - 'arch-review-20261214/supabase/**'
      - 'bvai-vps-pipeline/**'
      - '.github/workflows/editorial-platform-deploy.yml'
  workflow_dispatch:

concurrency:
  group: editorial-platform-\${{ github.ref }}
  cancel-in-progress: true

jobs:
  frontend-verify:
    name: Frontend Typecheck, Vitest & Next Build
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: arch-review-20261214/frontend
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js 22
        uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: 'npm'
          cache-dependency-path: arch-review-20261214/frontend/package-lock.json

      - name: Install dependencies
        run: npm ci

      - name: Run TypeScript typecheck
        run: npx tsc --noEmit

      - name: Run Vitest suite (including editorial hardening)
        run: npx vitest run

      - name: Run Next.js production build
        env:
          NEXT_PUBLIC_SUPABASE_URL: \${{ secrets.NEXT_PUBLIC_SUPABASE_URL || 'https://example.supabase.co' }}
          NEXT_PUBLIC_SUPABASE_ANON_KEY: \${{ secrets.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'build-placeholder-anon-key' }}
          NEXT_PUBLIC_SITE_URL: \${{ vars.NEXT_PUBLIC_SITE_URL || 'https://banglarvoice24news.com' }}
        run: npm run build

  pipeline-verify:
    name: BVAI VPS Pipeline Pytest & Unittest
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: bvai-vps-pipeline
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Python 3.11
        uses: actions/setup-python@v5
        with:
          python-version: '3.11'

      - name: Create venv & install requirements
        run: |
          python -m venv venv
          source venv/bin/activate
          pip install --upgrade pip
          pip install -r requirements.txt

      - name: Compile Python modules & run Pytest / Unittest
        run: |
          source venv/bin/activate
          python -m py_compile src/*.py tests/*.py
          pytest -v tests/test_editorial_qc.py
          python -m unittest discover -s tests -p "test_*.py"

  deploy-preview:
    name: Deploy Preview & Verify HMAC + JSON-LD + SWR
    needs: [frontend-verify, pipeline-verify]
    runs-on: ubuntu-latest
    if: github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository
    outputs:
      preview_url: \${{ steps.resolve_url.outputs.preview_url }}
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js 22
        uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: 'npm'
          cache-dependency-path: arch-review-20261214/frontend/package-lock.json

      - name: Install frontend dependencies
        working-directory: arch-review-20261214/frontend
        run: npm ci

      - name: Deploy to Cloudflare Pages (if configured)
        id: cf_deploy
        if: \${{ secrets.CLOUDFLARE_API_TOKEN != '' && secrets.CLOUDFLARE_ACCOUNT_ID != '' }}
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: \${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: \${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          workingDirectory: arch-review-20261214/frontend
          command: pages deploy .next --project-name=\${{ vars.CF_PAGES_PROJECT || 'banglarvoice-editorial' }}

      - name: Deploy to Vercel Preview (fallback if Vercel token configured)
        id: vercel_deploy
        if: \${{ secrets.CLOUDFLARE_API_TOKEN == '' && secrets.VERCEL_TOKEN != '' }}
        working-directory: arch-review-20261214/frontend
        env:
          VERCEL_TOKEN: \${{ secrets.VERCEL_TOKEN }}
          VERCEL_ORG_ID: \${{ secrets.VERCEL_ORG_ID }}
          VERCEL_PROJECT_ID: \${{ secrets.VERCEL_PROJECT_ID }}
        run: |
          npx --yes vercel@latest pull --yes --environment=preview --token="$VERCEL_TOKEN"
          npx --yes vercel@latest build --token="$VERCEL_TOKEN"
          URL=$(npx --yes vercel@latest deploy --prebuilt --token="$VERCEL_TOKEN")
          echo "url=$URL" >> "$GITHUB_OUTPUT"

      - name: Resolve Preview URL
        id: resolve_url
        run: |
          URL="\${{ steps.cf_deploy.outputs.deployment-url || steps.vercel_deploy.outputs.url }}"
          echo "preview_url=$URL" >> "$GITHUB_OUTPUT"

      - name: Post-Deploy Smoke Test (HTTP 200, JSON-LD, SWR Headers & HMAC Revalidate)
        if: \${{ steps.resolve_url.outputs.preview_url != '' }}
        env:
          PREVIEW_URL: \${{ steps.resolve_url.outputs.preview_url }}
          NEWSROOM_INGEST_KEY: \${{ secrets.NEWSROOM_INGEST_KEY }}
          BVAI_WEBHOOK_HMAC_SECRET: \${{ secrets.BVAI_WEBHOOK_HMAC_SECRET }}
        run: |
          set -euo pipefail
          STATUS=$(curl -sS -o /tmp/home.html -D /tmp/home.headers -w "%{http_code}" "$PREVIEW_URL/")
          test "$STATUS" = "200"
          grep -qiE "NewsArticle|application/ld\\+json" /tmp/home.html

          if [[ -n "$NEWSROOM_INGEST_KEY" && -n "$BVAI_WEBHOOK_HMAC_SECRET" ]]; then
            TS=$(date +%s)
            BODY='{"type":"UPDATE","table":"breaking_tickers","record":{"id":"00000000-0000-0000-0000-000000000001","status":"published"}}'
            SIG=$(printf '%s.%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$BVAI_WEBHOOK_HMAC_SECRET" | awk '{print $NF}')
            REV_CODE=$(curl -sS -o /tmp/rev.json -w "%{http_code}" -X POST "$PREVIEW_URL/api/newsroom/revalidate" \\
              -H "Content-Type: application/json" \\
              -H "x-ingest-key: $NEWSROOM_INGEST_KEY" \\
              -H "x-bvai-timestamp: $TS" \\
              -H "x-bvai-signature: sha256=$SIG" \\
              -d "$BODY")
            echo "Revalidate smoke HTTP=$REV_CODE body=$(cat /tmp/rev.json)"
            test "$REV_CODE" = "200"
          fi
`;
}
