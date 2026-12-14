--
-- PostgreSQL database dump
--

\restrict 24SiZmacBSiyXgceUgLvrIGhxT7eLEa4gt0iP0cCcabECcq7px5xiFvnX6YfoYo

-- Dumped from database version 17.11
-- Dumped by pg_dump version 18.6 (Ubuntu 18.6-0ubuntu0.26.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: auth; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA auth;


--
-- Name: pg_cron; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;


--
-- Name: EXTENSION pg_cron; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pg_cron IS 'Job scheduler for PostgreSQL';


--
-- Name: extensions; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA extensions;


--
-- Name: graphql; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA graphql;


--
-- Name: graphql_public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA graphql_public;


--
-- Name: pg_net; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;


--
-- Name: EXTENSION pg_net; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pg_net IS 'Async HTTP';


--
-- Name: pgbouncer; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA pgbouncer;


--
-- Name: private; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA private;


--
-- Name: realtime; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA realtime;


--
-- Name: storage; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA storage;


--
-- Name: supabase_migrations; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA supabase_migrations;


--
-- Name: vault; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA vault;


--
-- Name: pg_stat_statements; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pg_stat_statements WITH SCHEMA extensions;


--
-- Name: EXTENSION pg_stat_statements; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pg_stat_statements IS 'track planning and execution statistics of all SQL statements executed';


--
-- Name: pg_trgm; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;


--
-- Name: EXTENSION pg_trgm; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pg_trgm IS 'text similarity measurement and index searching based on trigrams';


--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


--
-- Name: supabase_vault; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS supabase_vault WITH SCHEMA vault;


--
-- Name: EXTENSION supabase_vault; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION supabase_vault IS 'Supabase Vault Extension';


--
-- Name: uuid-ossp; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;


--
-- Name: EXTENSION "uuid-ossp"; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION "uuid-ossp" IS 'generate universally unique identifiers (UUIDs)';


--
-- Name: aal_level; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.aal_level AS ENUM (
    'aal1',
    'aal2',
    'aal3'
);


--
-- Name: code_challenge_method; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.code_challenge_method AS ENUM (
    's256',
    'plain'
);


--
-- Name: factor_status; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.factor_status AS ENUM (
    'unverified',
    'verified'
);


--
-- Name: factor_type; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.factor_type AS ENUM (
    'totp',
    'webauthn',
    'phone',
    'recovery_code'
);


--
-- Name: oauth_authorization_status; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.oauth_authorization_status AS ENUM (
    'pending',
    'approved',
    'denied',
    'expired'
);


--
-- Name: oauth_client_type; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.oauth_client_type AS ENUM (
    'public',
    'confidential'
);


--
-- Name: oauth_registration_type; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.oauth_registration_type AS ENUM (
    'dynamic',
    'manual'
);


--
-- Name: oauth_response_type; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.oauth_response_type AS ENUM (
    'code'
);


--
-- Name: one_time_token_type; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.one_time_token_type AS ENUM (
    'confirmation_token',
    'reauthentication_token',
    'recovery_token',
    'email_change_token_new',
    'email_change_token_current',
    'phone_change_token'
);


--
-- Name: app_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.app_role AS ENUM (
    'citizen_reporter',
    'staff_reporter',
    'desk_editor',
    'chief_editor',
    'admin'
);


--
-- Name: live_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.live_status AS ENUM (
    'idle',
    'live',
    'ended'
);


--
-- Name: report_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.report_status AS ENUM (
    'draft',
    'pending_review',
    'approved_for_live',
    'published',
    'rejected'
);


--
-- Name: vault_env; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.vault_env AS ENUM (
    'prod',
    'staging'
);


--
-- Name: action; Type: TYPE; Schema: realtime; Owner: -
--

CREATE TYPE realtime.action AS ENUM (
    'INSERT',
    'UPDATE',
    'DELETE',
    'TRUNCATE',
    'ERROR'
);


--
-- Name: equality_op; Type: TYPE; Schema: realtime; Owner: -
--

CREATE TYPE realtime.equality_op AS ENUM (
    'eq',
    'neq',
    'lt',
    'lte',
    'gt',
    'gte',
    'in',
    'like',
    'ilike',
    'is',
    'match',
    'imatch',
    'isdistinct'
);


--
-- Name: user_defined_filter; Type: TYPE; Schema: realtime; Owner: -
--

CREATE TYPE realtime.user_defined_filter AS (
	column_name text,
	op realtime.equality_op,
	value text,
	negate boolean
);


--
-- Name: wal_column; Type: TYPE; Schema: realtime; Owner: -
--

CREATE TYPE realtime.wal_column AS (
	name text,
	type_name text,
	type_oid oid,
	value jsonb,
	is_pkey boolean,
	is_selectable boolean
);


--
-- Name: wal_rls; Type: TYPE; Schema: realtime; Owner: -
--

CREATE TYPE realtime.wal_rls AS (
	wal jsonb,
	is_rls_enabled boolean,
	subscription_ids uuid[],
	errors text[]
);


--
-- Name: buckettype; Type: TYPE; Schema: storage; Owner: -
--

CREATE TYPE storage.buckettype AS ENUM (
    'STANDARD',
    'ANALYTICS',
    'VECTOR'
);


--
-- Name: email(); Type: FUNCTION; Schema: auth; Owner: -
--

CREATE FUNCTION auth.email() RETURNS text
    LANGUAGE sql STABLE
    AS $$
  select 
  coalesce(
    nullif(current_setting('request.jwt.claim.email', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email')
  )::text
$$;


--
-- Name: FUNCTION email(); Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON FUNCTION auth.email() IS 'Deprecated. Use auth.jwt() -> ''email'' instead.';


--
-- Name: jwt(); Type: FUNCTION; Schema: auth; Owner: -
--

CREATE FUNCTION auth.jwt() RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
  select 
    coalesce(
        nullif(current_setting('request.jwt.claim', true), ''),
        nullif(current_setting('request.jwt.claims', true), '')
    )::jsonb
$$;


--
-- Name: role(); Type: FUNCTION; Schema: auth; Owner: -
--

CREATE FUNCTION auth.role() RETURNS text
    LANGUAGE sql STABLE
    AS $$
  select 
  coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  )::text
$$;


--
-- Name: FUNCTION role(); Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON FUNCTION auth.role() IS 'Deprecated. Use auth.jwt() -> ''role'' instead.';


--
-- Name: uid(); Type: FUNCTION; Schema: auth; Owner: -
--

CREATE FUNCTION auth.uid() RETURNS uuid
    LANGUAGE sql STABLE
    AS $$
  select 
  coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;


--
-- Name: FUNCTION uid(); Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON FUNCTION auth.uid() IS 'Deprecated. Use auth.jwt() -> ''sub'' instead.';


--
-- Name: grant_pg_cron_access(); Type: FUNCTION; Schema: extensions; Owner: -
--

CREATE FUNCTION extensions.grant_pg_cron_access() RETURNS event_trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
BEGIN
  IF EXISTS (
    SELECT
    FROM pg_event_trigger_ddl_commands() AS ev
    JOIN pg_extension AS ext
    ON ev.objid = ext.oid
    WHERE ext.extname = 'pg_cron'
  )
  THEN
    grant usage on schema cron to postgres with grant option;

    alter default privileges in schema cron grant all on tables to postgres with grant option;
    alter default privileges in schema cron grant all on functions to postgres with grant option;
    alter default privileges in schema cron grant all on sequences to postgres with grant option;

    alter default privileges for user supabase_admin in schema cron grant all
        on sequences to postgres with grant option;
    alter default privileges for user supabase_admin in schema cron grant all
        on tables to postgres with grant option;
    alter default privileges for user supabase_admin in schema cron grant all
        on functions to postgres with grant option;

    grant all privileges on all tables in schema cron to postgres with grant option;
    revoke all on table cron.job from postgres;
    grant select on table cron.job to postgres with grant option;
    revoke trigger on cron.job_run_details from postgres;
  END IF;
END;
$$;


--
-- Name: FUNCTION grant_pg_cron_access(); Type: COMMENT; Schema: extensions; Owner: -
--

COMMENT ON FUNCTION extensions.grant_pg_cron_access() IS 'Grants access to pg_cron';


--
-- Name: grant_pg_graphql_access(); Type: FUNCTION; Schema: extensions; Owner: -
--

CREATE FUNCTION extensions.grant_pg_graphql_access() RETURNS event_trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $_$
begin
    if not exists (
        select 1
        from pg_catalog.pg_event_trigger_ddl_commands() ev
        join pg_catalog.pg_extension e on ev.objid = e.oid
        where e.extname = 'pg_graphql'
    ) then
        return;
    end if;

    drop function if exists graphql_public.graphql;
    create or replace function graphql_public.graphql(
        "operationName" text default null,
        query text default null,
        variables jsonb default null,
        extensions jsonb default null
    )
        returns jsonb
        language sql
    as $$
        select graphql.resolve(
            query := query,
            variables := coalesce(variables, '{}'),
            "operationName" := "operationName",
            extensions := extensions
        );
    $$;

    -- Attach the wrapper to the extension so DROP EXTENSION cascades to it,
    -- which in turn triggers set_graphql_placeholder to reinstall the "not enabled" stub.
    alter extension pg_graphql add function graphql_public.graphql(text, text, jsonb, jsonb);

    grant usage on schema graphql to postgres, anon, authenticated, service_role;
    grant execute on function graphql.resolve to postgres, anon, authenticated, service_role;
    grant usage on schema graphql to postgres with grant option;
    grant usage on schema graphql_public to postgres with grant option;
end;
$_$;


--
-- Name: FUNCTION grant_pg_graphql_access(); Type: COMMENT; Schema: extensions; Owner: -
--

COMMENT ON FUNCTION extensions.grant_pg_graphql_access() IS 'Grants access to pg_graphql';


--
-- Name: grant_pg_net_access(); Type: FUNCTION; Schema: extensions; Owner: -
--

CREATE FUNCTION extensions.grant_pg_net_access() RETURNS event_trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_event_trigger_ddl_commands() AS ev
    JOIN pg_extension AS ext
    ON ev.objid = ext.oid
    WHERE ext.extname = 'pg_net'
  )
  THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_roles
      WHERE rolname = 'supabase_functions_admin'
    )
    THEN
      CREATE USER supabase_functions_admin NOINHERIT CREATEROLE LOGIN NOREPLICATION;
    END IF;

    GRANT USAGE ON SCHEMA net TO supabase_functions_admin, postgres, anon, authenticated, service_role;

    IF EXISTS (
      SELECT FROM pg_extension
      WHERE extname = 'pg_net'
      -- all versions in use on existing projects as of 2025-02-20
      -- version 0.12.0 onwards don't need these applied
      AND extversion IN ('0.2', '0.6', '0.7', '0.7.1', '0.8.0', '0.10.0', '0.11.0')
    ) THEN
      ALTER function net.http_get(url text, params jsonb, headers jsonb, timeout_milliseconds integer) SECURITY DEFINER;
      ALTER function net.http_post(url text, body jsonb, params jsonb, headers jsonb, timeout_milliseconds integer) SECURITY DEFINER;

      ALTER function net.http_get(url text, params jsonb, headers jsonb, timeout_milliseconds integer) SET search_path = net;
      ALTER function net.http_post(url text, body jsonb, params jsonb, headers jsonb, timeout_milliseconds integer) SET search_path = net;

      REVOKE ALL ON FUNCTION net.http_get(url text, params jsonb, headers jsonb, timeout_milliseconds integer) FROM PUBLIC;
      REVOKE ALL ON FUNCTION net.http_post(url text, body jsonb, params jsonb, headers jsonb, timeout_milliseconds integer) FROM PUBLIC;

      GRANT EXECUTE ON FUNCTION net.http_get(url text, params jsonb, headers jsonb, timeout_milliseconds integer) TO supabase_functions_admin, postgres, anon, authenticated, service_role;
      GRANT EXECUTE ON FUNCTION net.http_post(url text, body jsonb, params jsonb, headers jsonb, timeout_milliseconds integer) TO supabase_functions_admin, postgres, anon, authenticated, service_role;
    END IF;
  END IF;
END;
$$;


--
-- Name: FUNCTION grant_pg_net_access(); Type: COMMENT; Schema: extensions; Owner: -
--

COMMENT ON FUNCTION extensions.grant_pg_net_access() IS 'Grants access to pg_net';


--
-- Name: pgrst_ddl_watch(); Type: FUNCTION; Schema: extensions; Owner: -
--

CREATE FUNCTION extensions.pgrst_ddl_watch() RETURNS event_trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN SELECT * FROM pg_event_trigger_ddl_commands()
  LOOP
    IF cmd.command_tag IN (
      'CREATE SCHEMA', 'ALTER SCHEMA'
    , 'CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO', 'ALTER TABLE'
    , 'CREATE FOREIGN TABLE', 'ALTER FOREIGN TABLE'
    , 'CREATE VIEW', 'ALTER VIEW'
    , 'CREATE MATERIALIZED VIEW', 'ALTER MATERIALIZED VIEW'
    , 'CREATE FUNCTION', 'ALTER FUNCTION'
    , 'CREATE TRIGGER'
    , 'CREATE TYPE', 'ALTER TYPE'
    , 'CREATE RULE'
    , 'COMMENT'
    )
    -- don't notify in case of CREATE TEMP table or other objects created on pg_temp
    AND cmd.schema_name is distinct from 'pg_temp'
    THEN
      NOTIFY pgrst, 'reload schema';
    END IF;
  END LOOP;
END; $$;


--
-- Name: pgrst_drop_watch(); Type: FUNCTION; Schema: extensions; Owner: -
--

CREATE FUNCTION extensions.pgrst_drop_watch() RETURNS event_trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
DECLARE
  obj record;
BEGIN
  FOR obj IN SELECT * FROM pg_event_trigger_dropped_objects()
  LOOP
    IF obj.object_type IN (
      'schema'
    , 'table'
    , 'foreign table'
    , 'view'
    , 'materialized view'
    , 'function'
    , 'trigger'
    , 'type'
    , 'rule'
    )
    AND obj.is_temporary IS false -- no pg_temp objects
    THEN
      NOTIFY pgrst, 'reload schema';
    END IF;
  END LOOP;
END; $$;


--
-- Name: set_graphql_placeholder(); Type: FUNCTION; Schema: extensions; Owner: -
--

CREATE FUNCTION extensions.set_graphql_placeholder() RETURNS event_trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $_$
    DECLARE
    graphql_is_dropped bool;
    BEGIN
    graphql_is_dropped = (
        SELECT ev.schema_name = 'graphql_public'
        FROM pg_event_trigger_dropped_objects() AS ev
        WHERE ev.schema_name = 'graphql_public'
    );

    IF graphql_is_dropped
    THEN
        create or replace function graphql_public.graphql(
            "operationName" text default null,
            query text default null,
            variables jsonb default null,
            extensions jsonb default null
        )
            returns jsonb
            language plpgsql
            set search_path to ''
        as $$
            DECLARE
                server_version float;
            BEGIN
                server_version = (SELECT (SPLIT_PART((select version()), ' ', 2))::float);

                IF server_version >= 14 THEN
                    RETURN jsonb_build_object(
                        'errors', jsonb_build_array(
                            jsonb_build_object(
                                'message', 'pg_graphql extension is not enabled.'
                            )
                        )
                    );
                ELSE
                    RETURN jsonb_build_object(
                        'errors', jsonb_build_array(
                            jsonb_build_object(
                                'message', 'pg_graphql is only available on projects running Postgres 14 onwards.'
                            )
                        )
                    );
                END IF;
            END;
        $$;
    END IF;

    END;
$_$;


--
-- Name: FUNCTION set_graphql_placeholder(); Type: COMMENT; Schema: extensions; Owner: -
--

COMMENT ON FUNCTION extensions.set_graphql_placeholder() IS 'Reintroduces placeholder function for graphql_public.graphql';


--
-- Name: graphql(text, text, jsonb, jsonb); Type: FUNCTION; Schema: graphql_public; Owner: -
--

CREATE FUNCTION graphql_public.graphql("operationName" text DEFAULT NULL::text, query text DEFAULT NULL::text, variables jsonb DEFAULT NULL::jsonb, extensions jsonb DEFAULT NULL::jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
            DECLARE
                server_version float;
            BEGIN
                server_version = (SELECT (SPLIT_PART((select version()), ' ', 2))::float);

                IF server_version >= 14 THEN
                    RETURN jsonb_build_object(
                        'errors', jsonb_build_array(
                            jsonb_build_object(
                                'message', 'pg_graphql extension is not enabled.'
                            )
                        )
                    );
                ELSE
                    RETURN jsonb_build_object(
                        'errors', jsonb_build_array(
                            jsonb_build_object(
                                'message', 'pg_graphql is only available on projects running Postgres 14 onwards.'
                            )
                        )
                    );
                END IF;
            END;
        $$;


--
-- Name: get_auth(text); Type: FUNCTION; Schema: pgbouncer; Owner: -
--

CREATE FUNCTION pgbouncer.get_auth(p_usename text) RETURNS TABLE(username text, password text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
  BEGIN
      RAISE DEBUG 'PgBouncer auth request: %', p_usename;

      RETURN QUERY
      SELECT
          rolname::text,
          CASE WHEN rolvaliduntil < now()
              THEN null
              ELSE rolpassword::text
          END
      FROM pg_authid
      WHERE rolname=$1 and rolcanlogin;
  END;
  $_$;


--
-- Name: video_distribution_is_enabled(); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.video_distribution_is_enabled() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(
    (select c.enabled from private.video_distribution_config c where c.singleton = true),
    false
  );
$$;


--
-- Name: acquire_news_pipeline_lock(timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.acquire_news_pipeline_lock(p_stale_before timestamp with time zone) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public'
    AS $$
DECLARE run_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('banglarvoice:news-cron', 0));
  UPDATE public.news_pipeline_runs
  SET status='failed', error_message='stale_lock',
      completed_at=COALESCE(completed_at, now())
  WHERE stage='cron' AND status='running' AND completed_at IS NULL
    AND created_at <= p_stale_before;
  IF EXISTS (
    SELECT 1 FROM public.news_pipeline_runs
    WHERE stage='cron' AND status='running' AND completed_at IS NULL
  ) THEN RETURN NULL; END IF;
  INSERT INTO public.news_pipeline_runs(stage,status,details)
  VALUES('cron','running',jsonb_build_object('locked_by','cron','sources','{}'::jsonb))
  RETURNING id INTO run_id;
  RETURN run_id;
END;
$$;


--
-- Name: approve_reporter_article(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.approve_reporter_article(p_article_id uuid, p_note text DEFAULT ''::text) RETURNS TABLE(id uuid, status text, published_at timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE actor uuid:=auth.uid();
BEGIN
 IF actor IS NULL OR COALESCE(public.current_app_role()::text,'') NOT IN ('desk_editor','chief_editor','admin') THEN RAISE EXCEPTION 'authenticated_editor_required'; END IF;
 RETURN QUERY UPDATE public.articles a SET status='published',editorial_status='approved',verification_status='verified',
 human_verified=true,workflow_status='published',review_reason=NULL,published_at=now(),updated_at=now()
 WHERE a.id=p_article_id AND a.status='pending' RETURNING a.id,a.status::text,a.published_at;
 IF FOUND THEN INSERT INTO public.video_pipeline_events(article_id,event_type,actor_id,details)
 VALUES(p_article_id,'article_editor_approved',actor,jsonb_build_object('note',left(COALESCE(p_note,''),4000))); END IF;
END $$;


--
-- Name: archive_newsletter_message(bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.archive_newsletter_message(p_msg_id bigint) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
  UPDATE public.email_queue
  SET status = 'sent',
      sent_at = pg_catalog.now(),
      locked_until = NULL
  WHERE msg_id = p_msg_id
    AND status = 'pending';
  RETURN FOUND;
END;
$$;


--
-- Name: articles_field_report_publish_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.articles_field_report_publish_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF TG_OP='UPDATE' AND (OLD.field_report_id IS NOT NULL OR OLD.origin IS DISTINCT FROM 'aggregated')
 AND (auth.uid() IS NULL OR COALESCE(public.current_app_role()::text,'') NOT IN ('desk_editor','chief_editor','admin')) THEN
  NEW.field_report_id:=OLD.field_report_id; NEW.origin:=OLD.origin;
 END IF;
 IF (NEW.field_report_id IS NOT NULL OR NEW.origin IS DISTINCT FROM 'aggregated') THEN
  IF NEW.human_verified IS TRUE AND (TG_OP='INSERT' OR OLD.human_verified IS NOT TRUE)
  AND (auth.uid() IS NULL OR COALESCE(public.current_app_role()::text,'') NOT IN ('desk_editor','chief_editor','admin')) THEN
   NEW.human_verified:=false; NEW.verification_status:='pending';
  END IF;
  IF TG_OP='UPDATE' AND (NEW.title_bn IS DISTINCT FROM OLD.title_bn OR NEW.content_bn IS DISTINCT FROM OLD.content_bn OR NEW.featured_image IS DISTINCT FROM OLD.featured_image) THEN
   IF auth.uid() IS NULL OR COALESCE(public.current_app_role()::text,'') NOT IN ('desk_editor','chief_editor','admin') THEN
    NEW.human_verified:=false; NEW.verification_status:='pending';
   END IF;
  END IF;
  IF NEW.status='published' AND (NEW.human_verified IS NOT TRUE OR NEW.verification_status IS DISTINCT FROM 'verified') THEN
   NEW.status:='pending'; NEW.editorial_status:='pending_review'; NEW.workflow_status:='draft'; NEW.published_at:=NULL;
   NEW.review_reason:='reporter_requires_editorial_approval';
  END IF;
 END IF;
 RETURN NEW;
END $$;


--
-- Name: assert_video_publication(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.assert_video_publication(p_video_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
DECLARE asset public.video_delivery_assets%ROWTYPE; a public.articles%ROWTYPE; report jsonb; basis text; gate text;
BEGIN
 SELECT d.* INTO asset FROM public.video_delivery_assets d WHERE d.video_id=p_video_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'asset_bound_technical_report_required'; END IF;
 SELECT ar.* INTO a FROM public.articles ar JOIN public.videos v ON v.article_id=ar.id WHERE v.id=p_video_id;
 basis:=public.video_gate_basis(a.id);
 IF basis IS NULL THEN RAISE EXCEPTION 'editorial_authorization_required'; END IF;
 report:=asset.manifest->'technical_qc';
 IF report IS NULL OR report->>'version' IS DISTINCT FROM '1' OR report->>'policy_version' IS DISTINCT FROM '2026-11-16.v2'
 OR report->>'video_sha256' IS DISTINCT FROM asset.sha256
 OR report->>'script_sha256' IS DISTINCT FROM asset.manifest->>'spoken_script_hash'
 OR COALESCE(asset.manifest->>'spoken_script_hash','') !~ '^[a-f0-9]{64}$'
 OR report->>'inspected_at' IS NULL OR (report->>'inspected_at')::timestamptz<now()-interval '24 hours'
 OR (report->>'inspected_at')::timestamptz>now()+interval '1 minute' THEN RAISE EXCEPTION 'asset_bound_technical_report_required'; END IF;
 FOREACH gate IN ARRAY ARRAY['master','decode','loudness','captions','rights','source_credit','script_binding'] LOOP
  IF report->'checks'->gate IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'technical_check_required: %',gate; END IF;
 END LOOP;
 IF report->'measured'->>'integrated_lufs' IS NULL OR NOT ((report->'measured'->>'integrated_lufs')::numeric BETWEEN -16 AND -12)
 OR report->'measured'->>'true_peak_dbtp' IS NULL OR NOT ((report->'measured'->>'true_peak_dbtp')::numeric<=-1)
 OR report->'measured'->>'duration_sec' IS NULL OR NOT ((report->'measured'->>'duration_sec')::numeric BETWEEN 40 AND 120)
 THEN RAISE EXCEPTION 'technical_measurements_invalid'; END IF;
 IF basis='editorial' THEN
  IF NOT EXISTS(SELECT 1 FROM public.video_quality_approvals q WHERE q.job_id=asset.job_id AND q.video_sha256=asset.sha256
   AND q.script_sha256=asset.manifest->>'spoken_script_hash' AND q.expires_at>now()) THEN RAISE EXCEPTION 'fresh_asset_bound_human_approval_required'; END IF;
 ELSE
  -- Existing published international-source story: no new multi-source truth hurdle.
  IF a.source_published_at<now()-interval '24 hours' OR a.source_published_at>now()+interval '5 minutes' THEN RAISE EXCEPTION 'primary_source_stale'; END IF;
  IF jsonb_typeof(asset.manifest->'evidence') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'credited_source_evidence_required'; END IF;
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(asset.manifest->'evidence') e WHERE e->>'role'='news_source'
   AND e->>'url'=a.source_url AND e->>'sha256' ~ '^[a-f0-9]{64}$' AND e->>'fetched_at' IS NOT NULL
   AND (e->>'fetched_at')::timestamptz BETWEEN now()-interval '24 hours' AND now()+interval '1 minute')
  THEN RAISE EXCEPTION 'credited_source_evidence_required'; END IF;
 END IF;
END $_$;


--
-- Name: checkpoint_media_delivery(uuid, uuid, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.checkpoint_media_delivery(p_id uuid, p_token uuid, p_checkpoint jsonb) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
  UPDATE public.video_delivery_outbox SET checkpoint=checkpoint||p_checkpoint,lease_expires_at=now()+interval '15 minutes',updated_at=now()
  WHERE id=p_id AND claim_token=p_token AND status='processing' AND lease_expires_at>now();
  IF NOT FOUND THEN RAISE EXCEPTION 'delivery_fence_lost'; END IF;
  RETURN true;
END $$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: video_delivery_outbox; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_delivery_outbox (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    video_id uuid NOT NULL,
    platform text NOT NULL,
    account_id text NOT NULL,
    status text DEFAULT 'queued'::text NOT NULL,
    attempt_count integer DEFAULT 0 NOT NULL,
    claim_token uuid,
    lease_expires_at timestamp with time zone,
    next_attempt_at timestamp with time zone DEFAULT now() NOT NULL,
    checkpoint jsonb DEFAULT '{}'::jsonb NOT NULL,
    result jsonb,
    last_error text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT video_delivery_outbox_account_id_check CHECK ((length(account_id) > 0)),
    CONSTRAINT video_delivery_outbox_platform_check CHECK ((platform = ANY (ARRAY['youtube'::text, 'facebook'::text, 'instagram'::text, 'tiktok'::text]))),
    CONSTRAINT video_delivery_outbox_status_check CHECK ((status = ANY (ARRAY['queued'::text, 'processing'::text, 'retrying'::text, 'succeeded'::text, 'needs_reconciliation'::text, 'dead_letter'::text, 'cancelled'::text])))
);


--
-- Name: claim_media_delivery(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.claim_media_delivery(p_platform text, p_account_id text) RETURNS SETOF public.video_delivery_outbox
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE chosen uuid;
BEGIN
  -- Expired in-flight side effects MUST NOT blindly create a second public post.
  UPDATE public.video_delivery_outbox SET status=CASE WHEN checkpoint='{}'::jsonb THEN 'retrying' ELSE 'needs_reconciliation' END,claim_token=NULL,lease_expires_at=NULL,updated_at=now(),last_error='Worker lease expired; inspect provider checkpoint'
  WHERE status='processing' AND lease_expires_at<now();
  SELECT q.id INTO chosen FROM public.video_delivery_outbox q JOIN public.videos v ON v.id=q.video_id
    WHERE q.platform=p_platform AND q.account_id=p_account_id AND q.status IN ('queued','retrying') AND q.next_attempt_at<=now() AND q.attempt_count<5 AND v.status='published'
    ORDER BY q.next_attempt_at FOR UPDATE OF q SKIP LOCKED LIMIT 1;
  IF chosen IS NULL THEN RETURN; END IF;
  RETURN QUERY UPDATE public.video_delivery_outbox SET status='processing',attempt_count=attempt_count+1,claim_token=gen_random_uuid(),lease_expires_at=now()+interval '15 minutes',updated_at=now() WHERE id=chosen RETURNING *;
END $$;


--
-- Name: claim_reviewed_video_job(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.claim_reviewed_video_job(p_article_id uuid DEFAULT NULL::uuid) RETURNS TABLE(article_id uuid, job_id uuid, claim_token uuid)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare chosen uuid;
begin
  perform pg_catalog.pg_advisory_xact_lock(73920511);
  if not public.video_slot_available(p_article_id is not null) then return; end if;
  select a.id into chosen from public.articles a
   where a.status = 'published' and length(a.content_bn) > 200
     and public.video_gate_basis(a.id) is not null
     and coalesce(a.source_published_at, a.published_at) between now() - interval '24 hours' and now() + interval '5 minutes'
     and (p_article_id is null or a.id = p_article_id)
     and not exists (select 1 from public.videos v where v.article_id = a.id)
     and not exists (select 1 from public.video_generation_jobs j where j.article_id = a.id and j.status in ('queued','processing','needs_review'))
     and not exists (select 1 from public.video_generation_jobs j where j.article_id = a.id and j.status = 'failed'
                       and j.created_at > now() - interval '24 hours'
                       and (j.error_message like 'article_too_short_for_video%' or j.error_message like 'duplicate_story_or_script%'))
     and (select count(*) from public.video_generation_jobs j where j.article_id = a.id and j.created_at > now() - interval '24 hours') < 3
   order by a.published_at desc nulls last, a.id
   for update of a skip locked
   limit 1;
  if chosen is null then return; end if;
  return query select * from public.claim_video_generation_job(chosen);
end $$;


--
-- Name: claim_social_posts(text[], integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.claim_social_posts(p_platforms text[], p_limit integer, p_lease_seconds integer) RETURNS TABLE(id uuid, article_id uuid, platform text, attempt_count integer, claim_token uuid)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 40 OR p_lease_seconds IS NULL OR p_lease_seconds < 120 OR p_lease_seconds > 3600 THEN RAISE EXCEPTION 'invalid_social_claim_bounds'; END IF;
  RETURN QUERY WITH candidates AS (
    SELECT q.id FROM public.social_posts q WHERE q.platform=ANY(p_platforms) AND q.dispatch_started_at IS NULL AND (q.status='pending' OR (q.status='failed' AND q.attempt_count<5)) AND (q.claim_token IS NULL OR q.claimed_at<clock_timestamp()-make_interval(secs=>p_lease_seconds)) ORDER BY q.created_at FOR UPDATE SKIP LOCKED LIMIT p_limit
  ), claimed AS (
    UPDATE public.social_posts q SET claim_token=gen_random_uuid(), claimed_at=clock_timestamp(), updated_at=clock_timestamp() FROM candidates c WHERE q.id=c.id RETURNING q.id,q.article_id,q.platform,q.attempt_count,q.claim_token
  ) SELECT c.id,c.article_id,c.platform,c.attempt_count,c.claim_token FROM claimed c;
END;
$$;


--
-- Name: claim_video_generation_job(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.claim_video_generation_job(p_article_id uuid DEFAULT NULL::uuid) RETURNS TABLE(article_id uuid, job_id uuid, claim_token uuid)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_article_id uuid;
  v_job_id uuid;
  v_claim_token uuid := gen_random_uuid();
BEGIN
  PERFORM pg_advisory_xact_lock(73920511);

  IF (
    SELECT count(*)
    FROM public.video_generation_jobs j
    WHERE j.created_at >= date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
      AND j.status IN ('queued','processing','needs_review','publishing','completed')
  ) >= 10 THEN
    RETURN;
  END IF;

  SELECT a.id INTO v_article_id
  FROM public.articles a
  WHERE a.status='published'
    AND a.content_bn IS NOT NULL
    AND length(a.content_bn)>200
    AND (p_article_id IS NULL OR a.id=p_article_id)
    AND NOT EXISTS (SELECT 1 FROM public.videos v WHERE v.article_id=a.id)
    AND NOT EXISTS (
      SELECT 1 FROM public.video_generation_jobs j
      WHERE j.article_id=a.id
        AND j.status IN ('queued','processing','needs_review','publishing')
    )
  ORDER BY a.published_at DESC NULLS LAST,a.id
  FOR UPDATE OF a SKIP LOCKED
  LIMIT 1;

  IF v_article_id IS NULL THEN RETURN; END IF;

  INSERT INTO public.video_generation_jobs
    (article_id,status,attempt_count,claim_token,lease_expires_at,error_message)
  VALUES
    (v_article_id,'processing',1,v_claim_token,now()+interval '25 minutes',NULL)
  RETURNING id INTO v_job_id;

  RETURN QUERY SELECT v_article_id,v_job_id,v_claim_token;
END;
$$;


--
-- Name: complete_newsletter_delivery(bigint, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.complete_newsletter_delivery(p_msg_id bigint, p_provider_message_id text DEFAULT NULL::text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
  UPDATE public.email_queue
  SET status = 'sent',
      sent_at = pg_catalog.now(),
      locked_until = NULL,
      provider_message_id = COALESCE(p_provider_message_id, provider_message_id)
  WHERE msg_id = p_msg_id
    AND status = 'pending';
  RETURN FOUND;
END;
$$;


--
-- Name: create_api_key(text, public.vault_env, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_api_key(p_service_name text, p_environment public.vault_env, p_key_value text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'vault'
    AS $$
declare v_secret_id uuid;
begin
  if auth.role() <> 'service_role' then raise exception 'forbidden: service_role required'; end if;
  v_secret_id := vault.create_secret(p_key_value, p_service_name || '_' || extract(epoch from now())::text);
  insert into public.api_vault (service_name, key_encrypted, environment, is_active)
  values (p_service_name, v_secret_id, p_environment, true)
  on conflict (service_name, environment) do update
  set key_encrypted = v_secret_id, is_active = true, updated_at = now();
  return v_secret_id;
end;
$$;


--
-- Name: create_pending_article_from_field_report(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_pending_article_from_field_report() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_name  text;
  v_title text;
begin
  if NEW.status is distinct from 'pending_review'::public.report_status then return NEW; end if;
  if TG_OP = 'UPDATE' and OLD.status is not distinct from NEW.status then return NEW; end if;
  if exists (select 1 from public.articles a where a.field_report_id = NEW.id) then return NEW; end if;

  select nullif(trim(p.full_name), '') into v_name from public.profiles p where p.id = NEW.reporter_id;
  v_title := coalesce(nullif(trim(NEW.title), ''), nullif(left(trim(NEW.description), 80), ''), 'Field report');

  insert into public.articles (
    field_report_id, title_bn, content_bn, excerpt_bn, category_key, category,
    status, workflow_status, editorial_status, verification_status, human_verified,
    origin, source_type, source_name, media_type, risk_level, review_reason, is_breaking
  ) values (
    NEW.id, v_title, NEW.description, left(NEW.description, 200), 'national', 'national',
    'pending', 'draft', 'pending_review', 'pending', false,
    'manual', 'editorial', coalesce(v_name, 'Field reporter'), 'none', 'medium', 'field_report', false
  );
  return NEW;
end $$;


--
-- Name: current_app_role(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.current_app_role() RETURNS public.app_role
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select role from public.profiles where id = auth.uid();
$$;


--
-- Name: dead_letter_newsletter_message(bigint, text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dead_letter_newsletter_message(p_msg_id bigint, p_failure_code text DEFAULT 'provider_error'::text, p_attempt_count integer DEFAULT 1) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
  UPDATE public.email_queue
  SET status = 'failed',
      locked_until = NULL,
      failure_code = COALESCE(p_failure_code, failure_code),
      attempt_count = GREATEST(attempt_count, COALESCE(p_attempt_count, 1))
  WHERE msg_id = p_msg_id
    AND status = 'pending';
  RETURN FOUND;
END;
$$;


--
-- Name: decrypt_vault_secret(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.decrypt_vault_secret(p_secret_id uuid) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_plain text;
begin
  if auth.role() <> 'service_role' then
    raise exception 'forbidden';
  end if;
  select decrypted_secret into v_plain
    from vault.decrypted_secrets
   where id = p_secret_id
   limit 1;
  return v_plain;
exception
  when others then return null;   -- secret missing or key not mounted
end $$;


--
-- Name: defer_newsletter_message(bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.defer_newsletter_message(p_msg_id bigint) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
  UPDATE public.email_queue
  SET locked_until = NULL
  WHERE msg_id = p_msg_id
    AND status = 'pending';
  RETURN FOUND;
END;
$$;


--
-- Name: delete_api_key(text, public.vault_env); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_api_key(p_service_name text, p_environment public.vault_env) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'vault'
    AS $$
declare v_row record;
begin
  if auth.role() <> 'service_role' then raise exception 'forbidden: service_role required'; end if;
  select * into v_row from public.api_vault
  where service_name = p_service_name and environment = p_environment;
  if not found then return false; end if;
  begin delete from vault.secrets where id = v_row.key_encrypted;
  exception when others then null; end;
  delete from public.api_vault where id = v_row.id;
  return true;
end;
$$;


--
-- Name: deployment_setting(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.deployment_setting(p_key text) RETURNS text
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public'
    AS $$
declare v text;
begin
 select value into v from public.deployment_settings where key = p_key;
 if coalesce(v,'') = '' then raise exception 'deployment_setting_missing: %',p_key; end if;
 return rtrim(v,'/');
end; $$;


--
-- Name: dispatch_newsletter_worker(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dispatch_newsletter_worker() RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_enabled boolean;
BEGIN
  SELECT c.enabled
  INTO v_enabled
  FROM public.newsletter_worker_config AS c
  WHERE c.singleton IS TRUE;

  RETURN COALESCE(v_enabled, false);
END;
$$;


--
-- Name: dispatch_video_delivery(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dispatch_video_delivery() RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare last_at timestamptz; tok text; repo text; ref text; req bigint;
begin
  if not pg_catalog.pg_try_advisory_xact_lock(73920516) then return null; end if;
  select last_delivery_dispatched_at into last_at from public.video_dispatch_state where id for update;
  if last_at is not null and now() < last_at + interval '30 minutes' then return null; end if;
  if not exists (select 1 from public.video_delivery_outbox o
                  where (o.status in ('queued','retrying') and coalesce(o.next_attempt_at, now()) <= now())
                     or (o.status = 'processing' and coalesce(o.lease_expires_at, now()) <= now())) then
    return null;
  end if;
  select btrim(ds.decrypted_secret) into tok from public.api_vault v join vault.decrypted_secrets ds on ds.id = v.key_encrypted
   where v.service_name = 'GITHUB_DISPATCH_TOKEN' and v.environment = 'prod' and v.is_active limit 1;
  if coalesce(tok, '') = '' then
    select btrim(ds.decrypted_secret) into tok from vault.decrypted_secrets ds where ds.name = 'GITHUB_DISPATCH_TOKEN' order by ds.updated_at desc limit 1;
  end if;
  select btrim(ds.decrypted_secret) into repo from vault.decrypted_secrets ds where ds.name = 'GITHUB_REPO' order by ds.updated_at desc limit 1;
  select nullif(btrim(ds.decrypted_secret), '') into ref from vault.decrypted_secrets ds where ds.name = 'GITHUB_REF' order by ds.updated_at desc limit 1;
  if coalesce(tok, '') = '' or coalesce(repo, '') !~ '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$' then return null; end if;
  select net.http_post(
    url := 'https://api.github.com/repos/' || repo || '/actions/workflows/video-delivery.yml/dispatches',
    headers := jsonb_build_object('Authorization', 'Bearer ' || tok, 'Accept', 'application/vnd.github+json',
                                  'X-GitHub-Api-Version', '2022-11-28', 'User-Agent', 'bvai-pg-net', 'Content-Type', 'application/json'),
    body := jsonb_build_object('ref', coalesce(ref, 'main')), timeout_milliseconds := 15000) into req;
  update public.video_dispatch_state set last_delivery_dispatched_at = now() where id;
  return req;
end $_$;


--
-- Name: dispatch_video_render(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.dispatch_video_render() RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare last_at timestamptz; tok text; repo text; ref text; req bigint;
begin
  if not pg_catalog.pg_try_advisory_xact_lock(73920515) then return null; end if;
  select last_dispatched_at into last_at from public.video_dispatch_state where id for update;
  if last_at is not null and now() < last_at + interval '20 minutes' then return null; end if;
  if not public.video_job_due() then return null; end if;

  -- Token: a registered api_vault link wins, otherwise the Vault secret of the same name.
  select btrim(ds.decrypted_secret) into tok
    from public.api_vault v join vault.decrypted_secrets ds on ds.id = v.key_encrypted
   where v.service_name = 'GITHUB_DISPATCH_TOKEN' and v.environment = 'prod' and v.is_active limit 1;
  if coalesce(tok, '') = '' then
    select btrim(ds.decrypted_secret) into tok from vault.decrypted_secrets ds
     where ds.name = 'GITHUB_DISPATCH_TOKEN' order by ds.updated_at desc limit 1;
  end if;
  select btrim(ds.decrypted_secret) into repo from vault.decrypted_secrets ds
   where ds.name = 'GITHUB_REPO' order by ds.updated_at desc limit 1;
  select nullif(btrim(ds.decrypted_secret), '') into ref from vault.decrypted_secrets ds
   where ds.name = 'GITHUB_REF' order by ds.updated_at desc limit 1;

  if coalesce(tok, '') = '' or coalesce(repo, '') !~ '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$' then
    update public.video_dispatch_state
       set last_note = 'dispatcher inactive: GITHUB_DISPATCH_TOKEN or GITHUB_REPO missing/invalid in Vault' where id;
    return null;
  end if;

  select net.http_post(
    url := 'https://api.github.com/repos/' || repo || '/actions/workflows/video-render.yml/dispatches',
    headers := jsonb_build_object('Authorization', 'Bearer ' || tok, 'Accept', 'application/vnd.github+json',
                                  'X-GitHub-Api-Version', '2022-11-28', 'User-Agent', 'bvai-pg-net', 'Content-Type', 'application/json'),
    body := jsonb_build_object('ref', coalesce(ref, 'main')),
    timeout_milliseconds := 15000) into req;
  update public.video_dispatch_state set last_dispatched_at = now(), last_request_id = req, last_note = 'dispatched' where id;
  return req;
end $_$;


--
-- Name: fail_video_generation_job(uuid, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fail_video_generation_job(p_job_id uuid, p_claim_token uuid, p_reason text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE v_count integer;
BEGIN
  UPDATE public.video_generation_jobs
  SET status = 'failed',
      error_message = left(COALESCE(p_reason, 'Pipeline failed'), 1000),
      lease_expires_at = NULL,
      updated_at = now()
  WHERE id = p_job_id
    AND status = 'processing'
    AND (p_claim_token IS NULL OR claim_token = p_claim_token);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count = 1;
END;
$$;


--
-- Name: finalize_media_delivery(uuid, uuid, uuid, text, text, integer, text, bigint, boolean, jsonb, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.finalize_media_delivery(p_job_id uuid, p_article_id uuid, p_claim_token uuid, p_path text, p_signed_url text, p_duration_sec integer, p_sha256 text, p_size_bytes bigint, p_publish boolean, p_manifest jsonb, p_targets jsonb DEFAULT '[]'::jsonb) RETURNS TABLE(video_id uuid, job_status text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE vid uuid; state text; target jsonb;
BEGIN
 IF p_publish IS NULL OR p_targets IS NULL OR jsonb_typeof(p_targets) IS DISTINCT FROM 'array' OR jsonb_array_length(p_targets)>4 THEN RAISE EXCEPTION 'invalid_delivery_targets'; END IF;
 IF NOT p_publish AND jsonb_array_length(p_targets)>0 THEN RAISE EXCEPTION 'review_cannot_distribute'; END IF;
 FOR target IN SELECT value FROM jsonb_array_elements(p_targets) LOOP
  IF COALESCE(target->>'platform','') NOT IN ('youtube','facebook','instagram','tiktok') OR length(btrim(COALESCE(target->>'account_id',''))) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'invalid_delivery_target'; END IF;
 END LOOP;
 SELECT f.video_id,f.job_status INTO vid,state FROM public.finalize_media_delivery_v1(p_job_id,p_article_id,p_claim_token,p_path,p_signed_url,p_duration_sec,p_sha256,p_size_bytes,false,p_manifest,'[]'::jsonb) f;
 IF p_publish THEN
  PERFORM public.assert_video_publication(vid);
  UPDATE public.videos SET status='published',updated_at=now() WHERE id=vid;
  UPDATE public.video_generation_jobs SET status='completed',lease_expires_at=NULL,updated_at=now() WHERE id=p_job_id;
  UPDATE public.articles SET video_generated=true,video_generated_at=COALESCE(video_generated_at,now()),updated_at=now() WHERE id=p_article_id;
  FOR target IN SELECT value FROM jsonb_array_elements(p_targets) LOOP
   INSERT INTO public.video_delivery_outbox(video_id,platform,account_id) VALUES(vid,target->>'platform',target->>'account_id')
   ON CONFLICT ON CONSTRAINT video_delivery_outbox_video_id_platform_account_id_key DO NOTHING;
  END LOOP;
  INSERT INTO public.video_pipeline_events(job_id,article_id,event_type,details)
   VALUES(p_job_id,p_article_id,'video_published',jsonb_build_object('basis',public.video_gate_basis(p_article_id),'sha256',p_sha256)) ON CONFLICT DO NOTHING;
  state:='completed';
 END IF;
 RETURN QUERY SELECT vid,state;
END $$;


--
-- Name: finalize_media_delivery_v1(uuid, uuid, uuid, text, text, integer, text, bigint, boolean, jsonb, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.finalize_media_delivery_v1(p_job_id uuid, p_article_id uuid, p_claim_token uuid, p_path text, p_signed_url text, p_duration_sec integer, p_sha256 text, p_size_bytes bigint, p_publish boolean, p_manifest jsonb, p_targets jsonb DEFAULT '[]'::jsonb) RETURNS TABLE(video_id uuid, job_status text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
DECLARE v_id uuid; v_status text; target jsonb; a public.articles%ROWTYPE; j public.video_generation_jobs%ROWTYPE;
BEGIN
  IF p_publish IS NULL OR p_path IS NULL OR p_signed_url IS NULL OR p_duration_sec IS NULL OR p_duration_sec<40 OR p_duration_sec>120 OR p_sha256 IS NULL OR p_size_bytes IS NULL OR p_manifest IS NULL OR p_targets IS NULL THEN RAISE EXCEPTION 'invalid_media_contract'; END IF;
  IF jsonb_typeof(p_targets)<>'array' OR jsonb_array_length(p_targets)>4 THEN RAISE EXCEPTION 'invalid_delivery_targets'; END IF;
  SELECT * INTO j FROM public.video_generation_jobs WHERE id=p_job_id AND article_id=p_article_id FOR UPDATE;
  IF NOT FOUND OR j.claim_token IS DISTINCT FROM p_claim_token THEN RAISE EXCEPTION 'media_claim_mismatch'; END IF;
  IF j.status='processing' AND (j.lease_expires_at IS NULL OR j.lease_expires_at<=now()) THEN RAISE EXCEPTION 'media_lease_expired'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.video_story_reservations WHERE job_id=p_job_id AND script_hash=p_manifest->>'script_hash' AND content_key=p_manifest->>'content_key') THEN RAISE EXCEPTION 'missing_story_reservation'; END IF;
  SELECT * INTO a FROM public.articles WHERE id=p_article_id;
  -- Policy: editor-approved content OR curated trusted-source news (see video_gate_basis). Reporter/field/original content stays human-gated.
  IF p_publish AND public.video_gate_basis(p_article_id) IS NULL THEN RAISE EXCEPTION 'editorial_verification_required'; END IF;
  IF p_publish AND (a.source_published_at IS NULL OR a.source_published_at<now()-interval '24 hours' OR a.source_published_at>now()+interval '5 minutes') THEN RAISE EXCEPTION 'primary_source_stale'; END IF;
  IF p_publish AND (jsonb_typeof(p_manifest->'evidence') IS DISTINCT FROM 'array' OR (SELECT count(*) FROM jsonb_array_elements(p_manifest->'evidence') e WHERE e->>'role'='news_source' AND e->>'sha256' ~ '^[a-f0-9]{64}$' AND (e->>'fetched_at')::timestamptz>now()-interval '24 hours')<(CASE WHEN public.video_gate_basis(p_article_id)='trusted_source' THEN 1 ELSE 2 END)) THEN RAISE EXCEPTION 'fresh_evidence_required'; END IF;
  IF NOT p_publish AND jsonb_array_length(p_targets)>0 THEN RAISE EXCEPTION 'review_cannot_distribute'; END IF;
  IF p_manifest->>'caption_method' NOT IN ('groq-whisper','edge-matched','tts-sentence-timed','tts-whisper-anchored') OR p_manifest->>'caption_method' IS NULL THEN RAISE EXCEPTION 'actual_audio_captions_required'; END IF;
  -- Strip worker claim credentials and local filesystem paths from stored manifest.
  SELECT f.video_id,f.job_status INTO v_id,v_status FROM public.finalize_website_video(p_job_id,p_article_id,p_claim_token,p_path,p_signed_url,p_duration_sec,p_sha256,p_size_bytes,p_publish) f;
  INSERT INTO public.video_delivery_assets(video_id,job_id,sha256,manifest)
  VALUES(v_id,p_job_id,p_sha256,p_manifest-'claim_token'-'video_path')
  ON CONFLICT ON CONSTRAINT video_delivery_assets_pkey DO UPDATE SET manifest=EXCLUDED.manifest WHERE video_delivery_assets.sha256=EXCLUDED.sha256;
  IF NOT EXISTS(SELECT 1 FROM public.video_delivery_assets WHERE video_delivery_assets.video_id=v_id AND sha256=p_sha256) THEN RAISE EXCEPTION 'asset_replay_mismatch'; END IF;
  -- Keep complete rights/source attribution visible on the website as well as social descriptions.
  UPDATE public.videos SET description_bn=COALESCE(a.content_bn,'') || E'\n\nসূত্র:\n' ||
    COALESCE((SELECT string_agg(e->>'url',E'\n') FROM jsonb_array_elements(COALESCE(p_manifest->'evidence','[]'::jsonb)) e WHERE e->>'role'='news_source' AND e ? 'sha256'),'') || E'\n\nপ্রতীকী দৃশ্য — উৎস ও লাইসেন্স:\n' ||
    COALESCE((SELECT string_agg(concat_ws(' | ',m->>'author',m->>'license',m->>'source_url',m->>'license_url'),E'\n') FROM jsonb_array_elements(COALESCE(p_manifest->'media','[]'::jsonb)) m),'')
  WHERE videos.id=v_id;
  IF p_publish THEN
    -- articles.video_id is legacy external-YouTube TEXT, not public.videos UUID.
    -- Do not corrupt that semantic contract by writing a local UUID into it.
    UPDATE public.articles SET video_generated=true,video_generated_at=COALESCE(video_generated_at,now()),updated_at=now() WHERE id=p_article_id;
    FOR target IN SELECT value FROM jsonb_array_elements(p_targets) LOOP
      INSERT INTO public.video_delivery_outbox(video_id,platform,account_id)
      VALUES(v_id,target->>'platform',target->>'account_id') ON CONFLICT ON CONSTRAINT video_delivery_outbox_video_id_platform_account_id_key DO NOTHING;
    END LOOP;
  END IF;
  RETURN QUERY SELECT v_id,v_status;
END $_$;


--
-- Name: finalize_video_generation_job(uuid, uuid, uuid, text, text, integer, text, bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.finalize_video_generation_job(p_job_id uuid, p_article_id uuid, p_claim_token uuid, p_path text, p_signed_url text, p_duration_sec integer, p_sha256 text, p_size_bytes bigint) RETURNS TABLE(video_id uuid, asset_id uuid, job_status text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $_$
DECLARE
  v_job public.video_generation_jobs%ROWTYPE;
  v_article public.articles%ROWTYPE;
  v_video_id uuid;
  v_asset_id uuid;
BEGIN
  IF p_path IS NULL OR p_path !~ ('^' || p_article_id::text || '/' || p_job_id::text || '-[0-9a-f-]+[.]mp4$')
     OR p_signed_url IS NULL OR p_duration_sec < 1 OR p_duration_sec > 3600
     OR p_size_bytes < 1024 OR p_size_bytes > 104857600
     OR p_sha256 !~ '^[a-f0-9]{64}$' THEN
    RAISE EXCEPTION 'invalid_finalization_metadata';
  END IF;

  SELECT * INTO v_job
  FROM public.video_generation_jobs
  WHERE id = p_job_id AND article_id = p_article_id
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'generation_job_not_found'; END IF;

  IF v_job.status = 'needs_review' AND v_job.render_path = p_path AND v_job.video_id IS NOT NULL THEN
    SELECT id INTO v_asset_id
    FROM public.video_generation_assets
    WHERE job_id = p_job_id AND kind = 'render';
    RETURN QUERY SELECT v_job.video_id, v_asset_id, v_job.status;
    RETURN;
  END IF;

  IF v_job.status <> 'processing' OR v_job.claim_token IS DISTINCT FROM p_claim_token THEN
    RAISE EXCEPTION 'job_claim_mismatch_or_not_processing';
  END IF;

  SELECT * INTO v_article FROM public.articles WHERE id = p_article_id AND status = 'published';
  IF NOT FOUND THEN RAISE EXCEPTION 'article_not_published'; END IF;

  INSERT INTO public.videos (
    article_id, title_bn, title_en, description_bn, category_key,
    thumbnail_url, video_url, source_url, duration_sec, duration_seconds, status
  ) VALUES (
    p_article_id, v_article.title_bn, COALESCE(v_article.title_en, ''),
    COALESCE(v_article.content_bn, ''), COALESCE(v_article.category, 'national'),
    COALESCE(v_article.thumbnail_url, ''), p_signed_url, NULL,
    p_duration_sec, p_duration_sec, 'needs_review'
  )
  RETURNING id INTO v_video_id;

  INSERT INTO public.video_generation_assets (
    job_id, kind, provider, external_id, url, license, metadata
  ) VALUES (
    p_job_id, 'render', 'supabase_storage', p_path, p_signed_url,
    'original_or_cleared',
    jsonb_build_object(
      'bucket', 'reels', 'path', p_path, 'sha256', p_sha256,
      'size_bytes', p_size_bytes, 'duration_sec', p_duration_sec,
      'mime_type', 'video/mp4', 'verified_at', now()
    )
  )
  RETURNING id INTO v_asset_id;

  UPDATE public.video_generation_jobs
  SET video_id = v_video_id, render_path = p_path, status = 'needs_review',
      lease_expires_at = NULL, updated_at = now(), error_message = NULL
  WHERE id = p_job_id;

  RETURN QUERY SELECT v_video_id, v_asset_id, 'needs_review'::text;
END;
$_$;


--
-- Name: finalize_website_video(uuid, uuid, uuid, text, text, integer, text, bigint, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.finalize_website_video(p_job_id uuid, p_article_id uuid, p_claim_token uuid, p_path text, p_signed_url text, p_duration_sec integer, p_sha256 text, p_size_bytes bigint, p_publish boolean DEFAULT true) RETURNS TABLE(video_id uuid, job_status text)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_job public.video_generation_jobs%ROWTYPE;
  v_video_id uuid;
BEGIN
  SELECT * INTO v_job
  FROM public.video_generation_jobs
  WHERE id=p_job_id AND article_id=p_article_id
  FOR UPDATE;

  IF NOT FOUND OR v_job.claim_token IS DISTINCT FROM p_claim_token THEN
    RAISE EXCEPTION 'website_job_claim_mismatch';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.articles
    WHERE id=p_article_id AND status='published'
  ) THEN
    RAISE EXCEPTION 'source_article_not_published';
  END IF;

  IF v_job.status='completed' THEN
    IF v_job.render_path IS DISTINCT FROM p_path THEN
      RAISE EXCEPTION 'website_asset_mismatch';
    END IF;
    RETURN QUERY SELECT v_job.video_id,'completed'::text;
    RETURN;
  END IF;

  IF v_job.status NOT IN ('processing','needs_review') THEN
    RAISE EXCEPTION 'website_job_not_finalizable';
  END IF;

  SELECT f.video_id INTO v_video_id
  FROM public.finalize_video_generation_job(
    p_job_id,p_article_id,p_claim_token,p_path,p_signed_url,
    p_duration_sec,p_sha256,p_size_bytes
  ) f;

  IF p_publish THEN
    UPDATE public.videos SET status='published',updated_at=now() WHERE id=v_video_id;
    UPDATE public.articles SET video_generated=true,updated_at=now() WHERE id=p_article_id;
    UPDATE public.video_generation_jobs
    SET status='completed',lease_expires_at=NULL,updated_at=now()
    WHERE id=p_job_id;
    RETURN QUERY SELECT v_video_id,'completed'::text;
  ELSE
    RETURN QUERY SELECT v_video_id,'needs_review'::text;
  END IF;
END;
$$;


--
-- Name: finish_media_delivery(uuid, uuid, text, jsonb, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.finish_media_delivery(p_id uuid, p_token uuid, p_status text, p_result jsonb DEFAULT NULL::jsonb, p_error text DEFAULT NULL::text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE q public.video_delivery_outbox%ROWTYPE;
BEGIN
  IF p_status NOT IN ('succeeded','retrying','needs_reconciliation','dead_letter') THEN RAISE EXCEPTION 'invalid_delivery_status'; END IF;
  SELECT * INTO q FROM public.video_delivery_outbox WHERE id=p_id AND claim_token=p_token AND status='processing' AND lease_expires_at>now() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'delivery_fence_lost'; END IF;
  IF p_status='succeeded' AND COALESCE(p_result->>'id','')='' THEN RAISE EXCEPTION 'missing_provider_receipt'; END IF;
  UPDATE public.video_delivery_outbox SET status=CASE WHEN p_status='retrying' AND attempt_count>=5 THEN 'dead_letter' ELSE p_status END,result=p_result,last_error=left(p_error,1000),claim_token=NULL,lease_expires_at=NULL,next_attempt_at=now()+make_interval(secs=>least(3600,60*(2^q.attempt_count)::integer)),updated_at=now() WHERE id=p_id;
  IF p_status='succeeded' THEN
    UPDATE public.videos SET platform_posted=COALESCE(platform_posted,'{}'::jsonb)||jsonb_build_object(q.platform,p_result),updated_at=now() WHERE id=q.video_id;
    IF q.platform='youtube' THEN
      UPDATE public.articles SET video_id=p_result->>'id',updated_at=now() WHERE id=(SELECT article_id FROM public.videos WHERE id=q.video_id);
    END IF;
  END IF;
  RETURN true;
END $$;


--
-- Name: get_secret(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_secret(secret_name text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
    secret_val TEXT;
BEGIN
    SELECT decrypted_secret INTO secret_val 
    FROM vault.decrypted_secrets 
    WHERE name = secret_name 
    LIMIT 1;
    
    RETURN secret_val;
END;
$$;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end $$;


--
-- Name: heartbeat_reviewed_render(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.heartbeat_reviewed_render(p_job_id uuid, p_claim_token uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 UPDATE public.video_generation_jobs SET lease_expires_at=now()+interval '25 minutes',updated_at=now()
 WHERE id=p_job_id AND claim_token=p_claim_token AND status='processing' AND lease_expires_at>now();
 IF NOT FOUND THEN RAISE EXCEPTION 'render_fence_lost'; END IF;
 RETURN true;
END $$;


--
-- Name: is_rate_limited(text, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_rate_limited(p_identifier text, p_window_minutes integer DEFAULT 1, p_max integer DEFAULT 60) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare v_count int;
begin
  select count(*) into v_count
    from public.login_attempts
   where identifier = p_identifier
     and attempted_at > now() - make_interval(mins => p_window_minutes);
  return v_count >= p_max;
end;
$$;


--
-- Name: news_pipeline_last_success(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.news_pipeline_last_success() RETURNS timestamp with time zone
    LANGUAGE sql STABLE
    SET search_path TO 'pg_catalog', 'public'
    AS $$
  SELECT COALESCE(completed_at, created_at)
  FROM public.news_pipeline_runs
  WHERE status='success'
  ORDER BY created_at DESC LIMIT 1;
$$;


--
-- Name: newsroom_due_slot(timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.newsroom_due_slot(p_now timestamp with time zone) RETURNS timestamp with time zone
    LANGUAGE sql IMMUTABLE STRICT
    SET search_path TO ''
    AS $$
  WITH local AS (SELECT p_now AT TIME ZONE 'Asia/Dhaka' AS t), anchor AS (
    SELECT t, date_trunc('day', t) + CASE WHEN t::time < time '06:00' THEN interval '0 hours' ELSE interval '6 hours' END AS a,
           CASE WHEN t::time < time '06:00' THEN 3600 ELSE 840 END AS seconds FROM local
  ) SELECT (a + floor(extract(epoch FROM (t - a)) / seconds) * make_interval(secs => seconds)) AT TIME ZONE 'Asia/Dhaka' FROM anchor
$$;


--
-- Name: on_subscription_created(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.on_subscription_created() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  new.updated_at = now();
  return new;
end;
$$;


--
-- Name: purge_video_experiment_events(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.purge_video_experiment_events() RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE n bigint; BEGIN DELETE FROM public.video_experiment_events WHERE created_at<now()-interval '90 days'; GET DIAGNOSTICS n=ROW_COUNT; RETURN n; END $$;


--
-- Name: quarantine_failing_news_sources(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.quarantine_failing_news_sources() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare n integer;
begin
  with q as (
    update public.news_sources
       set enabled = false,
           last_probe_status = 'disabled',
           last_probe_error = left(coalesce(last_probe_error, 'unknown') || ' [auto-quarantined ' || to_char(now(), 'YYYY-MM-DD"T"HH24:MI"Z"') || ']', 500)
     where enabled
       and coalesce(consecutive_failures, 0) >= 5
    returning 1
  )
  select count(*) into n from q;
  return n;
end $$;


--
-- Name: read_newsletter_queue(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.read_newsletter_queue(p_batch_size integer DEFAULT 100) RETURNS TABLE(msg_id bigint, read_ct integer, message jsonb)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_limit integer := LEAST(GREATEST(COALESCE(p_batch_size, 100), 1), 100);
BEGIN
  RETURN QUERY
  WITH claimed AS (
    SELECT q.msg_id
    FROM public.email_queue AS q
    WHERE q.status = 'pending'
      AND q.template = 'newsletter_welcome'
      AND (q.locked_until IS NULL OR q.locked_until < pg_catalog.now())
    ORDER BY q.created_at ASC
    LIMIT v_limit
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.email_queue AS q
  SET read_ct = q.read_ct + 1,
      attempt_count = q.attempt_count + 1,
      locked_until = pg_catalog.now() + interval '5 minutes'
  FROM claimed AS c
  WHERE q.msg_id = c.msg_id
  RETURNING q.msg_id,
            q.read_ct,
            pg_catalog.jsonb_build_object(
              'email', q.to_email,
              'subscriber_id', q.payload -> 'subscriber_id'
            );
END;
$$;


--
-- Name: record_ops_alerts(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_ops_alerts() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public'
    AS $$
declare
  s jsonb := public.video_ops_snapshot();
  h int := (s ->> 'dhaka_hour')::int;
  art_gap int := (s #>> '{articles,minutes_since_last}')::int;
  vid_gap int := (s #>> '{videos,minutes_since_last}')::int;
  vid_24h int := (s #>> '{videos,published_24h}')::int;
  open_count integer;
begin
  create temporary table if not exists _ops_candidates (code text, severity text, message text, detail jsonb) on commit drop;
  delete from _ops_candidates;

  if art_gap is not null and ((h between 6 and 23 and art_gap > 30) or art_gap > 90) then
    insert into _ops_candidates values ('article_gap', case when art_gap > 90 then 'critical' else 'warning' end,
      format('No article published for %s minutes (target: every 14 minutes 06:00-24:00 Dhaka, hourly overnight)', art_gap), jsonb_build_object('minutes', art_gap));
  end if;
  if h between 7 and 23 and (vid_gap is null or vid_gap > 360) then
    insert into _ops_candidates values ('no_video_6h', case when vid_gap is null or vid_gap > 720 then 'critical' else 'warning' end,
      'No video published in the last 6 hours during the Dhaka daytime', jsonb_build_object('minutes_since_last', vid_gap));
  end if;
  if vid_24h < 10 then
    insert into _ops_candidates values ('video_daily_target', 'info',
      format('%s videos in the last 24 h (target 10; GitHub Actions free minutes allow about 8-9)', vid_24h), jsonb_build_object('published_24h', vid_24h));
  end if;
  if (s #>> '{jobs,failed_6h}')::int >= 3 and (s #>> '{jobs,completed_6h}')::int = 0 then
    insert into _ops_candidates values ('render_failing', 'critical', 'Three or more render jobs failed in 6 h and none completed', s -> 'jobs');
  end if;
  if (s #>> '{jobs,stuck_processing}')::int > 0 then
    insert into _ops_candidates values ('job_stuck', 'warning', 'A render job has been processing past its lease for over 30 minutes', jsonb_build_object('count', (s #>> '{jobs,stuck_processing}')::int));
  end if;
  if (s #>> '{gateway,last_30m_exhausted}')::int >= 2 and (s #>> '{gateway,last_30m_ok}')::int = 0 then
    insert into _ops_candidates values ('gateway_down', 'critical', 'Every AI provider failed in the last 30 minutes; scripts fall back to the rule-based narration', s -> 'gateway');
  end if;
  if exists (select 1 from public.ai_gateway_key_state where is_enabled and state <> 'healthy' and cooldown_until > now()) then
    insert into _ops_candidates values ('provider_cooling', 'info', 'One or more AI providers are cooling down (failover is active)',
      (select jsonb_agg(jsonb_build_object('provider', provider, 'state', state, 'cooldown_until', cooldown_until, 'code', last_failure_code)) from public.ai_gateway_key_state where is_enabled and state <> 'healthy' and cooldown_until > now()));
  end if;
  if (s ->> 'youtube_status') ~ '^(invalid_grant|oauth_error|wrong_scope|missing_credentials|channel_mismatch|ambiguous_channel|no_channel)' then
    insert into _ops_candidates values ('youtube_auth', 'warning', 'YouTube uploads are paused: ' || (s ->> 'youtube_status') || ' - run scripts/pipeline/youtube-reauth.mjs', jsonb_build_object('status', s ->> 'youtube_status'));
  end if;
  if exists (select 1 from public.video_dispatch_state d
              where d.id and d.last_note = 'dispatched' and d.last_dispatched_at < now() - interval '15 minutes'
                and not exists (select 1 from public.video_generation_jobs j where j.created_at >= d.last_dispatched_at)) then
    insert into _ops_candidates
    select 'render_not_starting',
           case when d.last_dispatched_at < now() - interval '45 minutes' then 'critical' else 'warning' end,
           'A render was dispatched but no job was claimed. Check GitHub Actions: billing / spending limit ("recent account payments have failed"), runner availability, workflow errors',
           jsonb_build_object('last_dispatched_at', d.last_dispatched_at)
      from public.video_dispatch_state d where d.id;
  end if;
  if (s #>> '{delivery,stale_actionable}')::int > 0 or (s #>> '{delivery,dead_letter_24h}')::int > 0 then
    insert into _ops_candidates values ('delivery_backlog', 'warning', 'Delivery outbox has stale or dead-lettered rows', s -> 'delivery');
  end if;

  insert into public.ops_alerts as a (code, severity, message, detail, opened_at, last_seen_at, resolved_at)
  select code, severity, message, coalesce(detail, '{}'::jsonb), now(), now(), null from _ops_candidates
  on conflict (code) do update set
    severity = excluded.severity, message = excluded.message, detail = excluded.detail, last_seen_at = now(),
    opened_at = case when a.resolved_at is not null then now() else a.opened_at end,
    resolved_at = null;
  update public.ops_alerts set resolved_at = now()
   where resolved_at is null and code not in (select code from _ops_candidates);
  select count(*) into open_count from public.ops_alerts where resolved_at is null;
  return open_count;
end $$;


--
-- Name: record_video_experiment_event(text, text, uuid, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_video_experiment_event(p_experiment_id text, p_subject_hash text, p_video_id uuid, p_variant text, p_event text, p_event_key text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE definition public.video_experiments%ROWTYPE;
BEGIN
 SELECT * INTO definition FROM public.video_experiments WHERE id=p_experiment_id FOR SHARE;
 IF NOT FOUND OR definition.status<>'running' THEN RAISE EXCEPTION 'experiment_not_running'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(definition.variants) v WHERE v->>'id'=p_variant)
 OR NOT EXISTS(SELECT 1 FROM public.videos WHERE id=p_video_id AND status='published') THEN RAISE EXCEPTION 'experiment_variant_or_video_invalid'; END IF;
 -- Serialize subject/video events so click-before-exposure cannot race another writer.
 PERFORM pg_advisory_xact_lock(hashtextextended(p_experiment_id||':'||p_subject_hash||':'||p_video_id::text,0));
 IF p_event IN ('click','complete') AND NOT EXISTS(SELECT 1 FROM public.video_experiment_events WHERE experiment_id=p_experiment_id AND subject_hash=p_subject_hash AND video_id=p_video_id AND variant=p_variant AND event='exposure') THEN RAISE EXCEPTION 'experiment_exposure_required'; END IF;
 IF EXISTS(SELECT 1 FROM public.video_experiment_events WHERE experiment_id=p_experiment_id AND subject_hash=p_subject_hash AND video_id=p_video_id AND variant<>p_variant) THEN RAISE EXCEPTION 'experiment_assignment_changed'; END IF;
 INSERT INTO public.video_experiment_events(experiment_id,subject_hash,video_id,variant,event,event_key)
 VALUES(p_experiment_id,p_subject_hash,p_video_id,p_variant,p_event,p_event_key) ON CONFLICT DO NOTHING;
 RETURN FOUND;
END $$;


--
-- Name: record_video_quality_review(uuid, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_video_quality_review(p_job_id uuid, p_review jsonb) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE actor uuid:=auth.uid(); asset public.video_delivery_assets%ROWTYPE; gate text;
BEGIN
 IF actor IS NULL OR COALESCE(public.current_app_role()::text,'') NOT IN ('desk_editor','chief_editor','admin') THEN RAISE EXCEPTION 'authenticated_editor_required'; END IF;
 IF p_review->>'version'='1' THEN RETURN public.record_video_quality_review_v1(p_job_id,p_review); END IF;
 SELECT * INTO asset FROM public.video_delivery_assets WHERE job_id=p_job_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'private_review_asset_required'; END IF;
 IF p_review IS NULL OR p_review->>'version' IS DISTINCT FROM '2'
  OR p_review->>'reviewer_id' IS DISTINCT FROM actor::text
  OR p_review->>'video_sha256' IS DISTINCT FROM asset.sha256
  OR p_review->>'script_sha256' IS DISTINCT FROM asset.manifest->>'spoken_script_hash'
  OR asset.manifest->>'spoken_script_hash' IS NULL
  OR p_review->>'reviewed_at' IS NULL
  OR (p_review->>'reviewed_at')::timestamptz>now()+interval '1 minute'
  OR (p_review->>'reviewed_at')::timestamptz<now()-interval '1 hour'
  THEN RAISE EXCEPTION 'asset_bound_fresh_review_required'; END IF;
 IF p_review->'editorial_authorized' IS DISTINCT FROM 'true'::jsonb
   OR length(btrim(COALESCE(p_review->>'editorial_note',''))) NOT BETWEEN 10 AND 4000
   OR p_review ? 'facebook_edit' THEN RAISE EXCEPTION 'explicit_editorial_authorization_required'; END IF;
 FOREACH gate IN ARRAY ARRAY['names_numbers_dates','pronunciation','scene_relevance','caption_spelling','safe_zones','rights','human_perceptual_qc'] LOOP
  IF p_review->'qc'->gate IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'perceptual_qc_required'; END IF;
 END LOOP;
 IF p_review->>'duration_sec' IS NULL OR (p_review->>'duration_sec')::numeric NOT BETWEEN 40 AND 120
 OR asset.manifest->>'render_duration' IS NULL
 OR abs((p_review->>'duration_sec')::numeric-(asset.manifest->>'render_duration')::numeric)>0.5 THEN RAISE EXCEPTION 'review_duration_mismatch'; END IF;
 INSERT INTO public.video_quality_approvals(job_id,video_sha256,script_sha256,reviewer_id,review,reviewed_at,expires_at)
 VALUES(p_job_id,asset.sha256,asset.manifest->>'spoken_script_hash',actor,p_review,now(),now()+interval '24 hours')
 ON CONFLICT(job_id) DO UPDATE SET video_sha256=EXCLUDED.video_sha256,script_sha256=EXCLUDED.script_sha256,
 reviewer_id=EXCLUDED.reviewer_id,review=EXCLUDED.review,reviewed_at=EXCLUDED.reviewed_at,expires_at=EXCLUDED.expires_at;
 INSERT INTO public.video_pipeline_events(job_id,event_type,actor_id) VALUES(p_job_id,'video_editor_approved',actor);
 RETURN true;
END $$;


--
-- Name: recover_expired_video_generation_jobs(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recover_expired_video_generation_jobs() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE v_count integer;
BEGIN
  UPDATE public.video_generation_jobs
  SET status = 'failed',
      error_message = 'Worker lease expired; safe to retry after inspection',
      lease_expires_at = NULL,
      updated_at = now()
  WHERE status = 'processing'
    AND lease_expires_at IS NOT NULL
    AND lease_expires_at < now();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;


--
-- Name: renew_media_upload_claim(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.renew_media_upload_claim(p_job_id uuid, p_claim_token uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE j public.video_generation_jobs%ROWTYPE;
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(73920511);
  SELECT * INTO j FROM public.video_generation_jobs WHERE id=p_job_id FOR UPDATE;
  IF NOT FOUND OR j.claim_token IS DISTINCT FROM p_claim_token OR j.status NOT IN ('processing','failed') OR j.video_id IS NOT NULL THEN RAISE EXCEPTION 'upload_recovery_not_safe'; END IF;
  IF EXISTS(SELECT 1 FROM public.videos WHERE article_id=j.article_id) OR EXISTS(SELECT 1 FROM public.video_generation_jobs WHERE article_id=j.article_id AND id<>j.id AND status IN ('queued','processing','needs_review','publishing','completed')) THEN RAISE EXCEPTION 'replacement_media_job_exists'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.video_story_reservations WHERE job_id=j.id) THEN RAISE EXCEPTION 'original_story_reservation_missing'; END IF;
  UPDATE public.video_generation_jobs SET status='processing',lease_expires_at=now()+interval '25 minutes',error_message=NULL,updated_at=now() WHERE id=j.id;
  RETURN true;
END $$;


--
-- Name: renew_render_claim(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.renew_render_claim(p_job_id uuid, p_claim_token uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE j public.video_generation_jobs%ROWTYPE; token uuid:=gen_random_uuid();
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(73920511);
  SELECT * INTO j FROM public.video_generation_jobs WHERE id=p_job_id FOR UPDATE;
  IF NOT FOUND OR j.claim_token IS DISTINCT FROM p_claim_token THEN RAISE EXCEPTION 'recovery_claim_mismatch'; END IF;
  IF j.status IN ('needs_review','completed') OR (j.status='processing' AND j.lease_expires_at>now()) THEN RETURN j.claim_token; END IF;
  IF j.status NOT IN ('processing','failed') OR j.video_id IS NOT NULL
    OR EXISTS(SELECT 1 FROM public.videos WHERE article_id=j.article_id)
    OR EXISTS(SELECT 1 FROM public.video_generation_jobs WHERE article_id=j.article_id AND id<>j.id AND status IN ('processing','queued','needs_review','publishing'))
    OR NOT EXISTS(SELECT 1 FROM public.video_story_reservations WHERE job_id=j.id) THEN RAISE EXCEPTION 'render_not_safely_recoverable'; END IF;
  UPDATE public.video_generation_jobs SET claim_token=token,status='processing',lease_expires_at=now()+interval '25 minutes',error_message=NULL,updated_at=now() WHERE id=j.id;
  RETURN token;
END $$;


--
-- Name: require_video_quality_approval(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.require_video_quality_approval() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE vid uuid;
BEGIN
 -- Receipt/description updates of an already-published row are not a new publication.
 -- Otherwise expiring approvals could prevent reconciliation of a successful provider call.
 IF TG_TABLE_NAME='videos' AND TG_OP='UPDATE' THEN
  IF NEW.status IS NOT DISTINCT FROM OLD.status AND NEW.article_id IS NOT DISTINCT FROM OLD.article_id THEN RETURN NEW; END IF;
 END IF;
 IF TG_TABLE_NAME='video_delivery_assets' THEN
  IF TG_OP='DELETE' THEN vid:=OLD.video_id; ELSE vid:=NEW.video_id; END IF;
 ELSE
  vid:=NEW.id;
 END IF;
 -- Read current committed-in-transaction state, not an intermediate NEW status.
 IF EXISTS(SELECT 1 FROM public.videos WHERE id=vid AND status='published') THEN PERFORM public.assert_video_publication(vid); END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;


--
-- Name: reserve_ai_gateway_request(text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reserve_ai_gateway_request(p_task text, p_limit integer) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public'
    AS $_$
declare v_requests integer;
begin
  if p_task is null or p_task !~ '^[a-z][a-z0-9_-]{1,40}$' or p_limit is null or p_limit < 1 or p_limit > 10000 then return false; end if;
  insert into public.ai_gateway_daily_budget(task, day_utc, requests)
  values (p_task, timezone('UTC', now())::date, 1)
  on conflict (task, day_utc) do update
  set requests = ai_gateway_daily_budget.requests + 1
  where ai_gateway_daily_budget.requests < p_limit
  returning requests into v_requests;
  return v_requests is not null;
end;
$_$;


--
-- Name: reserve_video_broll(uuid, uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reserve_video_broll(p_job_id uuid, p_claim_token uuid, p_sha256 text, p_source_url text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE old_job uuid; old_status text;
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(73920513);
  IF NOT EXISTS(SELECT 1 FROM public.video_generation_jobs WHERE id=p_job_id AND claim_token=p_claim_token AND status='processing' AND lease_expires_at>now()) THEN RAISE EXCEPTION 'invalid_broll_claim'; END IF;
  SELECT r.job_id,j.status INTO old_job,old_status FROM public.video_broll_reservations r JOIN public.video_generation_jobs j ON j.id=r.job_id WHERE r.sha256=p_sha256;
  IF old_job=p_job_id THEN RETURN true; END IF;
  IF old_job IS NOT NULL THEN
    IF old_status NOT IN ('failed','cancelled') OR EXISTS(SELECT 1 FROM public.video_generation_jobs WHERE id=old_job AND video_id IS NOT NULL) THEN RAISE EXCEPTION 'broll_already_used'; END IF;
    DELETE FROM public.video_broll_reservations WHERE sha256=p_sha256;
  END IF;
  INSERT INTO public.video_broll_reservations(sha256,job_id,source_url) VALUES(p_sha256,p_job_id,p_source_url);
  RETURN true;
END $$;


--
-- Name: reserve_video_story(uuid, uuid, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reserve_video_story(p_job_id uuid, p_claim_token uuid, p_content_key text, p_script_hash text, p_content_text text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE old_job uuid; old_status text;
BEGIN
  -- Serialize global exact-content reservations across all runners.
  PERFORM pg_catalog.pg_advisory_xact_lock(73920512);
  IF NOT EXISTS(SELECT 1 FROM public.video_generation_jobs WHERE id=p_job_id AND claim_token=p_claim_token AND status='processing' AND lease_expires_at>now()) THEN RAISE EXCEPTION 'invalid_story_claim'; END IF;
  SELECT r.job_id,j.status INTO old_job,old_status FROM public.video_story_reservations r JOIN public.video_generation_jobs j ON j.id=r.job_id WHERE r.content_key=p_content_key OR r.script_hash=p_script_hash LIMIT 1;
  IF old_job=p_job_id THEN RETURN true; END IF;
  IF old_job IS NOT NULL THEN
    IF old_status NOT IN ('failed','cancelled') OR EXISTS(SELECT 1 FROM public.video_generation_jobs WHERE id=old_job AND video_id IS NOT NULL) THEN RAISE EXCEPTION 'duplicate_story_or_script'; END IF;
    DELETE FROM public.video_story_reservations WHERE job_id=old_job;
  END IF;
  INSERT INTO public.video_story_reservations(content_key,script_hash,job_id,content_text) VALUES(p_content_key,p_script_hash,p_job_id,left(p_content_text,30000));
  RETURN true;
END $$;


--
-- Name: reserve_video_visual(uuid, uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reserve_video_visual(p_job_id uuid, p_claim_token uuid, p_sha256 text, p_source_url text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE owner_job uuid;
BEGIN
 PERFORM pg_catalog.pg_advisory_xact_lock(73920513);
 IF NOT EXISTS(SELECT 1 FROM public.video_generation_jobs WHERE id=p_job_id AND claim_token=p_claim_token AND status='processing' AND lease_expires_at>now()) THEN RAISE EXCEPTION 'invalid_visual_claim'; END IF;
 SELECT r.job_id INTO owner_job FROM public.video_visual_reservations r WHERE sha256=p_sha256;
 IF owner_job=p_job_id THEN RETURN true; END IF;
 IF owner_job IS NOT NULL THEN
  IF NOT EXISTS(SELECT 1 FROM public.video_generation_jobs WHERE id=owner_job AND status IN ('failed','cancelled') AND video_id IS NULL) THEN RAISE EXCEPTION 'video_visual_already_used'; END IF;
  DELETE FROM public.video_visual_reservations WHERE sha256=p_sha256;
 END IF;
 INSERT INTO public.video_visual_reservations(sha256,job_id,source_url) VALUES(p_sha256,p_job_id,p_source_url);
 RETURN true;
END $$;


--
-- Name: resume_media_delivery(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.resume_media_delivery(p_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
  UPDATE public.video_delivery_outbox SET status='retrying',next_attempt_at=now(),updated_at=now()
  WHERE id=p_id AND status='needs_reconciliation' AND attempt_count<5
    AND ((platform='youtube' AND checkpoint ? 'upload_url') OR (platform='facebook' AND checkpoint ? 'provider_id') OR (platform='instagram' AND checkpoint ? 'container_id'));
  RETURN FOUND;
END $$;


--
-- Name: rls_auto_enable(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rls_auto_enable() RETURNS event_trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;


--
-- Name: rotate_vault_secret(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rotate_vault_secret(p_service_name text, p_value text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public'
    AS $$
declare v_id uuid;
begin
  if auth.role() <> 'service_role' then raise exception 'forbidden'; end if;
  if p_service_name not in ('YOUTUBE_REFRESH_TOKEN','TIKTOK_ACCESS_TOKEN','SOCIAL_FACEBOOK_PAGE_TOKEN','SOCIAL_INSTAGRAM_ACCESS_TOKEN') then
    raise exception 'name_not_rotatable';
  end if;
  if p_value is null or length(p_value) < 20 or length(p_value) > 4096 or p_value ~ '[[:space:]]' then raise exception 'invalid_value'; end if;
  select key_encrypted into v_id from public.api_vault
   where service_name = p_service_name and environment = 'prod' and is_active;
  if v_id is null then raise exception 'secret_not_registered'; end if;
  perform vault.update_secret(v_id, p_value);
  update public.api_vault set updated_at = now(), last_tested = null
   where service_name = p_service_name and environment = 'prod';
  return true;
end $$;


--
-- Name: set_article_slug_from_id(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_article_slug_from_id() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog', 'public'
    AS $$
BEGIN
  IF NEW.slug IS NULL OR btrim(NEW.slug) = '' THEN
    NEW.slug := NEW.id::text;
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: set_breaking_ticker(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_breaking_ticker(p_text text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if auth.uid() is null
     or public.current_app_role() is distinct from 'admin'::public.app_role then
    raise exception 'forbidden: admin role required';
  end if;
  update public.breaking_ticker
     set text_bn = p_text, is_active = true
   where id = 1;
  return found;
end;
$$;


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
begin
  new.updated_at = now();
  return new;
end $$;


--
-- Name: set_user_role(uuid, public.app_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_user_role(p_user_id uuid, p_role public.app_role) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if auth.uid() is null
     or public.current_app_role() is distinct from 'admin'::public.app_role then
    raise exception 'forbidden: admin role required';
  end if;
  update public.profiles set role = p_role where id = p_user_id;
end;
$$;


--
-- Name: submit_field_report(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_field_report(p_report_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not exists (
    select 1 from public.field_reports
     where id = p_report_id and reporter_id = auth.uid() and status = 'draft'
  ) then
    raise exception 'report not found or not in draft';
  end if;
  update public.field_reports
     set status = 'pending_review', updated_at = now()
   where id = p_report_id;
end $$;


--
-- Name: subscribe_and_queue_newsletter(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.subscribe_and_queue_newsletter(p_email text) RETURNS jsonb
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT public.subscribe_and_queue_newsletter(p_email, NULL::text)
$$;


--
-- Name: subscribe_and_queue_newsletter(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.subscribe_and_queue_newsletter(p_email text, p_name text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
DECLARE
  v_email text := pg_catalog.lower(pg_catalog.btrim(p_email));
  v_name text := NULLIF(pg_catalog.btrim(p_name), '');
  v_sub_id uuid;
BEGIN
  IF v_email IS NULL
     OR v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     OR pg_catalog.length(v_email) > 254 THEN
    RETURN pg_catalog.jsonb_build_object('success', false, 'error', 'invalid_email');
  END IF;

  INSERT INTO public.newsletter_subscribers (email, full_name, status)
  VALUES (v_email, v_name, 'pending')
  ON CONFLICT (email) DO NOTHING
  RETURNING id INTO v_sub_id;

  IF v_sub_id IS NULL THEN
    UPDATE public.newsletter_subscribers
    SET full_name = COALESCE(v_name, full_name)
    WHERE email = v_email
    RETURNING id INTO v_sub_id;
  ELSE
    INSERT INTO public.email_queue (to_email, template, payload, status)
    VALUES (
      v_email,
      'newsletter_welcome',
      pg_catalog.jsonb_build_object(
        'email', v_email,
        'subscriber_id', v_sub_id::text,
        'name', v_name
      ),
      'pending'
    );
  END IF;

  RETURN pg_catalog.jsonb_build_object('success', true);
END;
$_$;


--
-- Name: sync_ai_gateway_key_state(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sync_ai_gateway_key_state() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public'
    AS $$
declare
  v_provider text;
  v_priority integer;
begin
  if new.service_name like 'AI_GATEWAY_OPENROUTER%' then
    v_provider := 'openrouter';
    v_priority := case when new.service_name = 'AI_GATEWAY_OPENROUTER_PRIMARY' then 10 else 30 end;
  elsif new.service_name like 'AI_GATEWAY_GROQ%' then
    v_provider := 'groq';
    v_priority := case when new.service_name = 'AI_GATEWAY_GROQ_BACKUP' then 20 else 40 end;
  elsif new.service_name like 'AI_GATEWAY_AGNES%' then
    v_provider := 'agnes';
    v_priority := 50;
  elsif new.service_name like 'AI_GATEWAY_GEMINI%' then
    v_provider := 'gemini';
    v_priority := 60;
  else
    return new;
  end if;

  insert into public.ai_gateway_key_state (
    api_vault_id, provider, account_label, priority, is_enabled, state, updated_at
  ) values (
    new.id, v_provider, new.service_name, v_priority, new.is_active, 'healthy', now()
  )
  on conflict (api_vault_id) do update set
    is_enabled = excluded.is_enabled,
    updated_at = now();
  return new;
end;
$$;


--
-- Name: tick_newsroom_14m(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tick_newsroom_14m() RETURNS bigint
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
DECLARE
  last_tick timestamptz; secret text; origin text; request_id bigint; due_slot timestamptz;
BEGIN
  IF NOT pg_catalog.pg_try_advisory_xact_lock(73920514) THEN RETURN NULL; END IF;
  due_slot := public.newsroom_due_slot(now());
  SELECT last_requested_at INTO last_tick FROM public.newsroom_cadence_state WHERE id = true FOR UPDATE;
  -- One request per slot; no catch-up burst after an outage.
  IF last_tick IS NOT NULL AND last_tick >= due_slot THEN RETURN NULL; END IF;
  SELECT ds.decrypted_secret INTO secret FROM public.api_vault v JOIN vault.decrypted_secrets ds ON ds.id = v.key_encrypted
   WHERE v.service_name = 'NEWSROOM_INGEST_KEY' AND v.environment = 'prod' AND v.is_active LIMIT 1;
  origin := rtrim(public.deployment_setting('SITE_URL'), '/');
  IF length(COALESCE(secret, '')) < 32 OR origin !~ '^https://[a-zA-Z0-9.-]+(:443)?$' THEN RAISE EXCEPTION 'cadence_configuration_missing'; END IF;
  SELECT net.http_post(
    url := origin || '/api/newsroom/cron-trigger',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret),
    body := '{}'::jsonb, timeout_milliseconds := 90000) INTO request_id;
  IF request_id IS NULL THEN RAISE EXCEPTION 'cadence_enqueue_failed'; END IF;
  UPDATE public.newsroom_cadence_state SET last_requested_at = now(), last_request_id = request_id WHERE id = true;
  -- A request receipt, never a claim that an article was published.
  RETURN request_id;
END
$_$;


--
-- Name: FUNCTION tick_newsroom_14m(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.tick_newsroom_14m() IS 'Dhaka-local cadence: every 14 minutes 06:00-23:59, hourly 00:00-05:59. Trigger receipt only; not a publication guarantee.';


--
-- Name: touch_source_registry(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.touch_source_registry() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  new.updated_at := now();
  return new;
end $$;


--
-- Name: validate_video_experiment(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validate_video_experiment() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $_$
DECLARE v jsonb; total integer:=0; ids text[]:=ARRAY[]::text[];
BEGIN
 FOR v IN SELECT value FROM jsonb_array_elements(NEW.variants) LOOP
  IF COALESCE(v->>'id','') !~ '^[a-z0-9_-]{1,40}$' OR COALESCE(v->>'weight','') !~ '^[0-9]{1,5}$'
    OR (v->>'weight')::integer<1 OR (v->>'weight')::integer>10000 OR v->>'id'=ANY(ids) THEN RAISE EXCEPTION 'experiment_definition_invalid'; END IF;
  ids:=array_append(ids,v->>'id');total:=total+(v->>'weight')::integer;
 END LOOP;
 IF total<>10000 THEN RAISE EXCEPTION 'experiment_weights_must_total_10000'; END IF;
 IF TG_OP='UPDATE' AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.variants IS DISTINCT FROM OLD.variants)
   AND EXISTS(SELECT 1 FROM public.video_experiment_events WHERE experiment_id=OLD.id) THEN RAISE EXCEPTION 'exposed_experiment_definition_immutable'; END IF;
 RETURN NEW;
END $_$;


--
-- Name: video_gate_basis(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.video_gate_basis(p_article_id uuid) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $_$
 SELECT CASE
 WHEN a.id IS NULL OR a.status IS DISTINCT FROM 'published' THEN NULL
 WHEN a.field_report_id IS NOT NULL OR a.origin IS DISTINCT FROM 'aggregated' THEN
   CASE WHEN a.human_verified IS TRUE AND a.verification_status='verified' THEN 'editorial' ELSE NULL END
 WHEN s.id IS NOT NULL AND s.enabled IS TRUE AND s.kill_switch IS NOT TRUE
   AND nullif(btrim(a.source_name),'') IS NOT NULL AND a.source_url ~* '^https?://[^ ]+$'
   AND a.verification_status IN ('auto_verified','verified') AND a.source_published_at IS NOT NULL THEN 'trusted_source'
 ELSE NULL END
 FROM (SELECT 1) x LEFT JOIN public.articles a ON a.id=p_article_id
 LEFT JOIN public.news_sources s ON s.id=a.source_id
$_$;


--
-- Name: video_job_due(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.video_job_due() RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  hr integer := extract(hour from timezone('Asia/Dhaka', now()))::integer;
  day_start timestamptz := date_trunc('day', timezone('Asia/Dhaka', now())) at time zone 'Asia/Dhaka';
  w record; last_in_window timestamptz; gap interval;
begin
  if not public.video_slot_available(false) then return false; end if;
  select * into w from public.video_peak_windows where enabled and quota > 0 and hr >= start_hour and hr < end_hour order by start_hour limit 1;
  if not found then return false; end if;
  -- Spread the window quota across the window instead of firing every slot at its first minute (20% jitter allowance).
  gap := make_interval(secs => floor(((w.end_hour - w.start_hour) * 3600.0 / w.quota) * 0.8)::integer);
  select max(created_at) into last_in_window from public.video_generation_jobs
   where status <> 'failed' and created_at >= day_start + make_interval(hours => w.start_hour) and created_at < day_start + make_interval(hours => w.end_hour);
  if last_in_window is not null and now() < last_in_window + gap then return false; end if;
  return exists (
    select 1 from public.articles a
     where a.status = 'published' and length(a.content_bn) > 200
       and public.video_gate_basis(a.id) is not null
       and coalesce(a.source_published_at, a.published_at) between now() - interval '24 hours' and now() + interval '5 minutes'
       and not exists (select 1 from public.videos v where v.article_id = a.id)
       and not exists (select 1 from public.video_generation_jobs j where j.article_id = a.id and j.status in ('queued','processing','needs_review'))
       and not exists (select 1 from public.video_generation_jobs j where j.article_id = a.id and j.status = 'failed' and j.created_at > now() - interval '24 hours'
                         and (j.error_message like 'article_too_short_for_video%' or j.error_message like 'duplicate_story_or_script%'))
       and (select count(*) from public.video_generation_jobs j where j.article_id = a.id and j.created_at > now() - interval '24 hours') < 3);
end $$;


--
-- Name: video_ops_snapshot(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.video_ops_snapshot() RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO 'pg_catalog', 'public'
    AS $$
select jsonb_build_object(
  'generated_at', now(),
  'dhaka_hour', extract(hour from (now() at time zone 'Asia/Dhaka'))::int,
  'articles', jsonb_build_object(
    'published_24h', (select count(*) from public.articles where status = 'published' and published_at > now() - interval '24 hours'),
    'minutes_since_last', (select round(extract(epoch from (now() - max(published_at))) / 60)::int from public.articles where status = 'published')),
  'videos', jsonb_build_object(
    'published_24h', (select count(*) from public.videos where status = 'published' and coalesce(published_at, created_at) > now() - interval '24 hours'),
    'on_youtube_24h', (select count(*) from public.videos where youtube_id is not null and coalesce(published_at, created_at) > now() - interval '24 hours'),
    'minutes_since_last', (select round(extract(epoch from (now() - max(coalesce(published_at, created_at)))) / 60)::int from public.videos where status = 'published')),
  'jobs', jsonb_build_object(
    'by_status_24h', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from public.video_generation_jobs where created_at > now() - interval '24 hours' group by status) j),
    'completed_6h', (select count(*) from public.video_generation_jobs where status = 'completed' and updated_at > now() - interval '6 hours'),
    'failed_6h', (select count(*) from public.video_generation_jobs where status = 'failed' and updated_at > now() - interval '6 hours'),
    'stuck_processing', (select count(*) from public.video_generation_jobs where status = 'processing' and lease_expires_at < now() - interval '30 minutes')),
  'delivery', jsonb_build_object(
    'by_platform_status', (select coalesce(jsonb_object_agg(platform || ':' || status, n), '{}'::jsonb) from (select platform, status, count(*) n from public.video_delivery_outbox group by platform, status) d),
    'stale_actionable', (select count(*) from public.video_delivery_outbox where status in ('queued', 'retrying', 'processing') and updated_at < now() - interval '2 hours'),
    'dead_letter_24h', (select count(*) from public.video_delivery_outbox where status = 'dead_letter' and updated_at > now() - interval '24 hours')),
  'gateway', jsonb_build_object(
    'last_30m_ok', (select count(*) from public.ai_gateway_usage_events where created_at > now() - interval '30 minutes' and outcome = 'success'),
    'last_30m_exhausted', (select count(*) from public.ai_gateway_usage_events where created_at > now() - interval '30 minutes' and provider = 'gateway' and outcome <> 'success'),
    'by_provider_24h', (select coalesce(jsonb_agg(jsonb_build_object('provider', provider, 'ok', ok, 'fail', fail) order by provider), '[]'::jsonb)
                        from (select provider, count(*) filter (where outcome = 'success') ok, count(*) filter (where outcome <> 'success') fail
                              from public.ai_gateway_usage_events where created_at > now() - interval '24 hours' and provider <> 'gateway' group by provider) p),
    'providers', (select coalesce(jsonb_agg(jsonb_build_object('provider', provider, 'state', state, 'cooldown_until', cooldown_until, 'last_failure_code', last_failure_code, 'last_success_at', last_success_at) order by priority), '[]'::jsonb) from public.ai_gateway_key_state where is_enabled)),
  'youtube_status', (select value from public.pipeline_settings where key = 'YOUTUBE_STATUS')
);
$$;


--
-- Name: video_slot_available(boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.video_slot_available(p_ignore_window boolean DEFAULT false) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  day_start  timestamptz := date_trunc('day', timezone('Asia/Dhaka', now())) at time zone 'Asia/Dhaka';
  hr         integer     := extract(hour from timezone('Asia/Dhaka', now()))::integer;
  w          record;
  day_active integer;
  day_failed integer;
  win_used   integer;
  day_cap    constant integer := 10;
  failed_cap constant integer := 12;
begin
  select count(*) filter (where status <> 'failed'), count(*) filter (where status = 'failed')
    into day_active, day_failed
    from public.video_generation_jobs
   where created_at >= day_start;
  if day_active >= day_cap or day_failed >= failed_cap then return false; end if;
  if p_ignore_window then return true; end if;

  select * into w
    from public.video_peak_windows
   where enabled and quota > 0 and hr >= start_hour and hr < end_hour
   order by start_hour
   limit 1;
  if not found then return false; end if;

  select count(*) into win_used
    from public.video_generation_jobs
   where status <> 'failed'
     and created_at >= day_start + make_interval(hours => w.start_hour)
     and created_at <  day_start + make_interval(hours => w.end_hour);
  return win_used < w.quota;
end $$;


--
-- Name: apply_rls(jsonb, integer); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.apply_rls(wal jsonb, max_record_bytes integer DEFAULT (1024 * 1024)) RETURNS SETOF realtime.wal_rls
    LANGUAGE plpgsql
    AS $$
declare
    -- Regclass of the table e.g. public.notes
    entity_ regclass = (quote_ident(wal ->> 'schema') || '.' || quote_ident(wal ->> 'table'))::regclass;

    -- I, U, D, T: insert, update ...
    action realtime.action = (
        case wal ->> 'action'
            when 'I' then 'INSERT'
            when 'U' then 'UPDATE'
            when 'D' then 'DELETE'
            else 'ERROR'
        end
    );

    -- Is row level security enabled for the table
    is_rls_enabled bool = relrowsecurity from pg_class where oid = entity_;

    subscriptions realtime.subscription[] = array_agg(subs)
        from
            realtime.subscription subs
        where
            subs.entity = entity_
            -- Filter by action early - only get subscriptions interested in this action
            -- action_filter column can be: '*' (all), 'INSERT', 'UPDATE', or 'DELETE'
            and (subs.action_filter = '*' or subs.action_filter = action::text);

    -- Subscription vars
    working_role regrole;
    working_selected_columns text[];
    claimed_role regrole;
    claims jsonb;

    subscription_id uuid;
    subscription_has_access bool;
    visible_to_subscription_ids uuid[] = '{}';

    -- structured info for wal's columns
    columns realtime.wal_column[];
    -- previous identity values for update/delete
    old_columns realtime.wal_column[];

    -- the same values as wal2json sent them, which is what filters compare against
    raw_columns realtime.wal_column[] =
        array_agg((x->>'name', x->>'type', x->>'typeoid', x->'value', null, null)::realtime.wal_column)
        from jsonb_array_elements(wal -> 'columns') x;
    raw_old_columns realtime.wal_column[] =
        array_agg((x->>'name', x->>'type', x->>'typeoid', x->'value', null, null)::realtime.wal_column)
        from jsonb_array_elements(wal -> 'identity') x;

    error_record_exceeds_max_size boolean = octet_length(wal::text) > max_record_bytes;

    -- Primary jsonb output for record
    output jsonb;

    -- Loop record for iterating unique roles (outer loop)
    role_record record;
    -- Loop record for iterating unique selected_columns within a role (inner loop)
    cols_record record;
    -- Subscription ids visible at the role level (before fanning out by selected_columns)
    visible_role_sub_ids uuid[] = '{}';

begin
    perform set_config('role', null, true);

    columns =
        array_agg(
            (
                x->>'name',
                x->>'type',
                x->>'typeoid',
                realtime.cast(
                    (x->'value') #>> '{}',
                    coalesce(
                        (x->>'typeoid')::regtype, -- null when wal2json version <= 2.4
                        (x->>'type')::regtype
                    )
                ),
                (pks ->> 'name') is not null,
                true
            )::realtime.wal_column
        )
        from
            jsonb_array_elements(wal -> 'columns') x
            left join jsonb_array_elements(wal -> 'pk') pks
                on (x ->> 'name') = (pks ->> 'name');

    old_columns =
        array_agg(
            (
                x->>'name',
                x->>'type',
                x->>'typeoid',
                realtime.cast(
                    (x->'value') #>> '{}',
                    coalesce(
                        (x->>'typeoid')::regtype, -- null when wal2json version <= 2.4
                        (x->>'type')::regtype
                    )
                ),
                (pks ->> 'name') is not null,
                true
            )::realtime.wal_column
        )
        from
            jsonb_array_elements(wal -> 'identity') x
            left join jsonb_array_elements(wal -> 'pk') pks
                on (x ->> 'name') = (pks ->> 'name');

    for role_record in
        select claims_role
        from (select distinct claims_role from unnest(subscriptions)) t
        order by claims_role::text
    loop
        working_role := role_record.claims_role;

        -- Update `is_selectable` for columns and old_columns (once per role)
        columns =
            array_agg(
                (
                    c.name,
                    c.type_name,
                    c.type_oid,
                    c.value,
                    c.is_pkey,
                    pg_catalog.has_column_privilege(working_role, entity_, c.name, 'SELECT')
                )::realtime.wal_column
            )
            from
                unnest(columns) c;

        old_columns =
                array_agg(
                    (
                        c.name,
                        c.type_name,
                        c.type_oid,
                        c.value,
                        c.is_pkey,
                        pg_catalog.has_column_privilege(working_role, entity_, c.name, 'SELECT')
                    )::realtime.wal_column
                )
                from
                    unnest(old_columns) c;

        if action <> 'DELETE' and count(1) = 0 from unnest(columns) c where c.is_pkey then
            -- Fan out 400 error per distinct selected_columns for this role
            for cols_record in
                select selected_columns
                from (select distinct selected_columns from unnest(subscriptions) s where s.claims_role = working_role) t
                order by coalesce(array_to_string(selected_columns, ','), '')
            loop
                working_selected_columns := cols_record.selected_columns;
                return next (
                    jsonb_build_object(
                        'schema', wal ->> 'schema',
                        'table', wal ->> 'table',
                        'type', action
                    ),
                    is_rls_enabled,
                    (select array_agg(s.subscription_id) from unnest(subscriptions) as s where s.claims_role = working_role and (s.selected_columns is not distinct from working_selected_columns)),
                    array['Error 400: Bad Request, no primary key']
                )::realtime.wal_rls;
            end loop;

        -- The claims role does not have SELECT permission to the primary key of entity
        elsif action <> 'DELETE' and sum(c.is_selectable::int) <> count(1) from unnest(columns) c where c.is_pkey then
            -- Fan out 401 error per distinct selected_columns for this role
            for cols_record in
                select selected_columns
                from (select distinct selected_columns from unnest(subscriptions) s where s.claims_role = working_role) t
                order by coalesce(array_to_string(selected_columns, ','), '')
            loop
                working_selected_columns := cols_record.selected_columns;
                return next (
                    jsonb_build_object(
                        'schema', wal ->> 'schema',
                        'table', wal ->> 'table',
                        'type', action
                    ),
                    is_rls_enabled,
                    (select array_agg(s.subscription_id) from unnest(subscriptions) as s where s.claims_role = working_role and (s.selected_columns is not distinct from working_selected_columns)),
                    array['Error 401: Unauthorized']
                )::realtime.wal_rls;
            end loop;

        else
            -- Create the prepared statement (once per role)
            if is_rls_enabled and action <> 'DELETE' then
                if (select 1 from pg_prepared_statements where name = 'walrus_rls_stmt' limit 1) > 0 then
                    deallocate walrus_rls_stmt;
                end if;
                execute realtime.build_prepared_statement_sql('walrus_rls_stmt', entity_, columns);
            end if;

            -- Collect all visible subscription IDs for this role (filter check + RLS check)
            visible_role_sub_ids = '{}';

            for subscription_id, claims in (
                    select
                        subs.subscription_id,
                        subs.claims
                    from
                        unnest(subscriptions) subs
                    where
                        subs.entity = entity_
                        and subs.claims_role = working_role
                        and (
                            realtime.is_visible_through_filters(raw_columns, subs.filters)
                            or (
                              action = 'DELETE'
                              and realtime.is_visible_through_filters(raw_old_columns, subs.filters)
                            )
                        )
            ) loop

                if not is_rls_enabled or action = 'DELETE' then
                    visible_role_sub_ids = visible_role_sub_ids || subscription_id;
                else
                    -- Check if RLS allows the role to see the record
                    perform
                        -- Trim leading and trailing quotes from working_role because set_config
                        -- doesn't recognize the role as valid if they are included
                        set_config('role', trim(both '"' from working_role::text), true),
                        set_config('request.jwt.claims', claims::text, true);

                    execute 'execute walrus_rls_stmt' into subscription_has_access;

                    -- Reset the role on every FOR..LOOP batch execution.
                    -- The first batch of 10 rows is pre-fetched using the current connection role (PG internal behaviour)
                    -- then we have to reset it again otherwise it would use the role defined in the `set_config` above
                    -- to fetch the remaining rows when rows>10, which could be a user-defined role that lacks execution grants.
                    -- The flow is:
                    --   1. run batch with conn role
                    --   2. set_config working_role
                    --   3. execute walrus
                    --   4. reset role (revert)
                    --   5. repeat
                    perform set_config('role', null, true);

                    if subscription_has_access then
                        visible_role_sub_ids = visible_role_sub_ids || subscription_id;
                    end if;
                end if;
            end loop;

            perform set_config('role', null, true);

            -- Inner loop: per distinct selected_columns for this role
            for cols_record in
                select selected_columns
                from (select distinct selected_columns from unnest(subscriptions) s where s.claims_role = working_role) t
                order by coalesce(array_to_string(selected_columns, ','), '')
            loop
                working_selected_columns := cols_record.selected_columns;

                output = jsonb_build_object(
                    'schema', wal ->> 'schema',
                    'table', wal ->> 'table',
                    'type', action,
                    'commit_timestamp', to_char(
                        ((wal ->> 'timestamp')::timestamptz at time zone 'utc'),
                        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
                    ),
                    'columns', (
                        select
                            jsonb_agg(
                                jsonb_build_object(
                                    'name', pa.attname,
                                    'type', pt.typname
                                )
                                order by pa.attnum asc
                            )
                        from
                            pg_attribute pa
                            join pg_type pt
                                on pa.atttypid = pt.oid
                            left join (
                                select unnest(conkey) as pkey_attnum
                                from pg_constraint
                                where conrelid = entity_ and contype = 'p'
                            ) pk on pk.pkey_attnum = pa.attnum
                        where
                            attrelid = entity_
                            and attnum > 0
                            and pg_catalog.has_column_privilege(working_role, entity_, pa.attname, 'SELECT')
                            and (working_selected_columns is null or pa.attname = any(working_selected_columns) or pk.pkey_attnum is not null)
                    )
                )
                -- Add "record" key for insert and update
                || case
                    when action in ('INSERT', 'UPDATE') then
                        jsonb_build_object(
                            'record',
                            (
                                select
                                    jsonb_object_agg(
                                        -- if unchanged toast, get column name and value from old record
                                        coalesce((c).name, (oc).name),
                                        case
                                            when (c).name is null then (oc).value
                                            else (c).value
                                        end
                                    )
                                from
                                    unnest(columns) c
                                    full outer join unnest(old_columns) oc
                                        on (c).name = (oc).name
                                where
                                    coalesce((c).is_selectable, (oc).is_selectable)
                                    and (working_selected_columns is null or coalesce((c).name, (oc).name) = any(working_selected_columns) or coalesce((c).is_pkey, (oc).is_pkey))
                                    and ( not error_record_exceeds_max_size or (octet_length((c).value::text) <= 64))
                            )
                        )
                    else '{}'::jsonb
                end
                -- Add "old_record" key for update and delete
                || case
                    when action = 'UPDATE' then
                        jsonb_build_object(
                                'old_record',
                                (
                                    select jsonb_object_agg((c).name, (c).value)
                                    from unnest(old_columns) c
                                    where
                                        (c).is_selectable
                                        and (working_selected_columns is null or (c).name = any(working_selected_columns) or (c).is_pkey)
                                        and ( not error_record_exceeds_max_size or (octet_length((c).value::text) <= 64))
                                )
                            )
                    when action = 'DELETE' then
                        jsonb_build_object(
                            'old_record',
                            (
                                select jsonb_object_agg((c).name, (c).value)
                                from unnest(old_columns) c
                                where
                                    (c).is_selectable
                                    and (working_selected_columns is null or (c).name = any(working_selected_columns) or (c).is_pkey)
                                    and ( not error_record_exceeds_max_size or (octet_length((c).value::text) <= 64))
                                    and ( not is_rls_enabled or (c).is_pkey ) -- if RLS enabled, we can't secure deletes so filter to pkey
                            )
                        )
                    else '{}'::jsonb
                end;

                -- Filter visible_role_sub_ids to those matching the current selected_columns group
                visible_to_subscription_ids = coalesce(
                    (
                        select array_agg(s.subscription_id)
                        from unnest(subscriptions) s
                        where s.claims_role = working_role
                          and (s.selected_columns is not distinct from working_selected_columns)
                          and s.subscription_id = any(visible_role_sub_ids)
                    ),
                    '{}'::uuid[]
                );

                return next (
                    output,
                    is_rls_enabled,
                    visible_to_subscription_ids,
                    case
                        when error_record_exceeds_max_size then array['Error 413: Payload Too Large']
                        else '{}'
                    end
                )::realtime.wal_rls;
            end loop;

        end if;
    end loop;

    perform set_config('role', null, true);
end;
$$;


--
-- Name: authorize(text, text, text, text, text, text[], text[]); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.authorize(role_name text, topic_name text, claims text, sub text, headers text, read_extensions text[], write_extensions text[], OUT read_allowed boolean[], OUT write_allowed boolean[]) RETURNS record
    LANGUAGE plpgsql
    AS $$
declare
  probe_ids uuid[];
  probe_inserted_at timestamp := now() at time zone 'utc';
  visible_ids uuid[];
  ext text;
  allowed boolean;
begin
  -- The probe inserts are rolled back, but they still give the transaction an xid, so it ends
  -- in a commit. Nothing durable was written, so skip waiting on the WAL flush and sync standbys.
  -- Set outside the block below, whose rollback would undo it.
  perform set_config('synchronous_commit', 'off', true);

  -- The RAISE at the end of this block rolls back everything in it.
  begin
    probe_ids := array(select gen_random_uuid() from unnest(read_extensions));

    insert into realtime.messages (id, topic, extension, inserted_at, updated_at)
    select p.id, topic_name, p.extension, probe_inserted_at, probe_inserted_at
    from unnest(probe_ids, read_extensions) as p(id, extension);

    perform set_config('role', role_name, true),
            set_config('realtime.topic', topic_name, true),
            set_config('request.jwt.claims', claims, true),
            set_config('request.jwt.claim.sub', sub, true),
            set_config('request.jwt.claim.role', role_name, true),
            set_config('request.headers', headers, true);

    -- One lookup for every probe, by the full primary key. Skipped without probes, so the
    -- SELECT policies are not planned for a write.
    if cardinality(probe_ids) > 0 then
      visible_ids := array(
        select m.id
        from realtime.messages m
        where m.inserted_at = probe_inserted_at
          and m.id = any(probe_ids));
    end if;

    read_allowed := array(
      select p.id = any(visible_ids)
      from unnest(probe_ids) with ordinality as p(id, n)
      order by p.n);

    write_allowed := '{}';

    foreach ext in array write_extensions loop
      begin
        insert into realtime.messages (topic, extension, inserted_at, updated_at)
        values (topic_name, ext, now() at time zone 'utc', now() at time zone 'utc');

        allowed := true;
      exception when insufficient_privilege then
        allowed := false;
      end;

      write_allowed := write_allowed || allowed;
    end loop;

    raise sqlstate 'RTA01';
  exception when sqlstate 'RTA01' then
    null;
  end;
end;
$$;


--
-- Name: broadcast_changes(text, text, text, text, text, record, record, text); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.broadcast_changes(topic_name text, event_name text, operation text, table_name text, table_schema text, new record, old record, level text DEFAULT 'ROW'::text) RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE
    -- Declare a variable to hold the JSONB representation of the row
    row_data jsonb := '{}'::jsonb;
BEGIN
    IF level = 'STATEMENT' THEN
        RAISE EXCEPTION 'function can only be triggered for each row, not for each statement';
    END IF;
    -- Check the operation type and handle accordingly
    IF operation = 'INSERT' OR operation = 'UPDATE' OR operation = 'DELETE' THEN
        row_data := jsonb_build_object('old_record', OLD, 'record', NEW, 'operation', operation, 'table', table_name, 'schema', table_schema);
        PERFORM realtime.send (row_data, event_name, topic_name);
    ELSE
        RAISE EXCEPTION 'Unexpected operation type: %', operation;
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Failed to process the row: %', SQLERRM;
END;

$$;


--
-- Name: build_prepared_statement_sql(text, regclass, realtime.wal_column[]); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.build_prepared_statement_sql(prepared_statement_name text, entity regclass, columns realtime.wal_column[]) RETURNS text
    LANGUAGE sql
    AS $$
      /*
      Builds a sql string that, if executed, creates a prepared statement to
      tests retrive a row from *entity* by its primary key columns.
      Example
          select realtime.build_prepared_statement_sql('public.notes', '{"id"}'::text[], '{"bigint"}'::text[])
      */
          select
      'prepare ' || prepared_statement_name || ' as
          select
              exists(
                  select
                      1
                  from
                      ' || entity || '
                  where
                      ' || string_agg(quote_ident(pkc.name) || '=' || quote_nullable(pkc.value #>> '{}') , ' and ') || '
              )'
          from
              unnest(columns) pkc
          where
              pkc.is_pkey
          group by
              entity
      $$;


--
-- Name: cast(text, regtype); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime."cast"(val text, type_ regtype) RETURNS jsonb
    LANGUAGE plpgsql IMMUTABLE
    AS $$
declare
  res jsonb;
begin
  if type_::text = 'bytea' then
    return to_jsonb(val);
  end if;
  execute format('select to_jsonb(%L::'|| type_::text || ')', val) into res;
  return res;
end
$$;


--
-- Name: check_equality_op(realtime.equality_op, regtype, text, text); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.check_equality_op(op realtime.equality_op, type_ regtype, val_1 text, val_2 text) RETURNS boolean
    LANGUAGE plpgsql IMMUTABLE
    AS $$
/*
Casts *val_1* and *val_2* as type *type_* and check the *op* condition for truthiness
*/
declare
    op_symbol text = (
        case
            when op = 'eq' then '='
            when op = 'neq' then '!='
            when op = 'lt' then '<'
            when op = 'lte' then '<='
            when op = 'gt' then '>'
            when op = 'gte' then '>='
            when op = 'in' then '= any'
            else 'UNKNOWN OP'
        end
    );
    res boolean;
begin
    execute format(
        'select %L::'|| type_::text || ' ' || op_symbol
        || ' ( %L::'
        || (
            case
                when op = 'in' then type_::text || '[]'
                else type_::text end
        )
        || ')', val_1, val_2) into res;
    return res;
end;
$$;


--
-- Name: check_equality_op(realtime.equality_op, regtype, text, text, boolean); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.check_equality_op(op realtime.equality_op, type_ regtype, val_1 text, val_2 text, negate boolean) RETURNS boolean
    LANGUAGE plpgsql STABLE
    AS $$
declare
    op_symbol text;
    res boolean;
begin
    -- IS DISTINCT FROM / IS NOT DISTINCT FROM: infix, both sides typed literals
    if op = 'isdistinct' then
        execute format(
            'select %L::%s %s %L::%s',
            val_1,
            type_::text,
            case when negate then 'IS NOT DISTINCT FROM' else 'IS DISTINCT FROM' end,
            val_2,
            type_::text
        ) into res;
        return res;
    end if;

    -- IS requires a keyword RHS (NULL, TRUE, FALSE, UNKNOWN), not a typed literal
    if op = 'is' then
        if val_2 not in ('null', 'true', 'false', 'unknown') then
            raise exception 'invalid value for is filter: must be null, true, false, or unknown';
        end if;
        execute format(
            'select %L::%s %s %s',
            val_1,
            type_::text,
            case when negate then 'IS NOT' else 'IS' end,
            upper(val_2)
        ) into res;
        return res;
    end if;

    op_symbol = case
        when op = 'eq'    then '='
        when op = 'neq'   then '!='
        when op = 'lt'    then '<'
        when op = 'lte'   then '<='
        when op = 'gt'    then '>'
        when op = 'gte'   then '>='
        when op = 'in'    then '= any'
        when op = 'like'   then 'LIKE'
        when op = 'ilike'  then 'ILIKE'
        when op = 'match'  then '~'
        when op = 'imatch' then '~*'
        else null
    end;

    if op_symbol is null then
        raise exception 'unsupported equality operator: %', op::text;
    end if;

    execute format(
        'select %L::%s %s (%L::%s)',
        val_1,
        type_::text,
        op_symbol,
        val_2,
        case when op = 'in' then type_::text || '[]' else type_::text end
    ) into res;

    return case when negate then not res else res end;
end;
$$;


--
-- Name: filters_hash(realtime.user_defined_filter[]); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.filters_hash(filters realtime.user_defined_filter[]) RETURNS bytea
    LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
    AS $$
  select pg_catalog.int8send(pg_catalog.hash_array_extended(filters, 0))
      || pg_catalog.int8send(pg_catalog.hash_array_extended(filters, 1))
$$;


--
-- Name: is_visible_through_filters(realtime.wal_column[], realtime.user_defined_filter[]); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.is_visible_through_filters(columns realtime.wal_column[], filters realtime.user_defined_filter[]) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
    select
        filters is null
        or array_length(filters, 1) is null
        or coalesce(
            count(col.name) = count(1)
            and sum(
                realtime.check_equality_op(
                    op:=f.op,
                    type_:=coalesce(col.type_oid::regtype, col.type_name::regtype),
                    val_1:=col.value #>> '{}',
                    val_2:=f.value,
                    negate:=coalesce(f.negate, false)
                )::int
            ) filter (where col.name is not null) = count(col.name),
            false
        )
    from
        unnest(filters) f
        left join unnest(columns) col
            on f.column_name = col.name;
$$;


--
-- Name: list_changes(name, name, integer, integer); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.list_changes(publication name, slot_name name, max_changes integer, max_record_bytes integer) RETURNS TABLE(wal jsonb, is_rls_enabled boolean, subscription_ids uuid[], errors text[], slot_changes_count bigint)
    LANGUAGE sql
    SET log_min_messages TO 'fatal'
    AS $$
  WITH pub AS (
    SELECT
      concat_ws(
        ',',
        CASE WHEN bool_or(pubinsert) THEN 'insert' ELSE NULL END,
        CASE WHEN bool_or(pubupdate) THEN 'update' ELSE NULL END,
        CASE WHEN bool_or(pubdelete) THEN 'delete' ELSE NULL END
      ) AS w2j_actions,
      coalesce(
        string_agg(
          realtime.quote_wal2json(format('%I.%I', schemaname, tablename)::regclass),
          ','
        ) filter (WHERE ppt.tablename IS NOT NULL),
        ''
      ) AS w2j_add_tables
    FROM pg_publication pp
    LEFT JOIN pg_publication_tables ppt ON pp.pubname = ppt.pubname
    WHERE pp.pubname = publication
    GROUP BY pp.pubname
    LIMIT 1
  ),
  -- MATERIALIZED ensures pg_logical_slot_get_changes is called exactly once
  w2j AS MATERIALIZED (
    SELECT x.*, pub.w2j_add_tables
    FROM pub,
         pg_logical_slot_get_changes(
           slot_name, null, max_changes,
           'include-pk', 'true',
           'include-transaction', 'false',
           'include-timestamp', 'true',
           'include-type-oids', 'true',
           'format-version', '2',
           'actions', pub.w2j_actions,
           'add-tables', pub.w2j_add_tables
         ) x
  ),
  slot_count AS (
    SELECT count(*)::bigint AS cnt
    FROM w2j
    WHERE w2j.w2j_add_tables <> ''
  ),
  rls_filtered AS (
    SELECT xyz.wal, xyz.is_rls_enabled, xyz.subscription_ids, xyz.errors
    FROM w2j,
         realtime.apply_rls(
           wal := w2j.data::jsonb,
           max_record_bytes := max_record_bytes
         ) xyz(wal, is_rls_enabled, subscription_ids, errors)
    WHERE w2j.w2j_add_tables <> ''
      AND xyz.subscription_ids[1] IS NOT NULL
  )
  SELECT rf.wal, rf.is_rls_enabled, rf.subscription_ids, rf.errors, sc.cnt
  FROM rls_filtered rf, slot_count sc

  UNION ALL

  SELECT null, null, null, null, sc.cnt
  FROM slot_count sc
  WHERE NOT EXISTS (SELECT 1 FROM rls_filtered)
$$;


--
-- Name: list_changes_sync(name, name, integer, integer); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.list_changes_sync(publication name, slot_name name, max_changes integer, max_record_bytes integer) RETURNS TABLE(wal jsonb, is_rls_enabled boolean, subscription_ids uuid[], errors text[], slot_changes_count bigint)
    LANGUAGE sql
    SET log_min_messages TO 'fatal'
    AS $$
  WITH pub AS (
    SELECT
      concat_ws(
        ',',
        CASE WHEN bool_or(pubinsert) THEN 'insert' ELSE NULL END,
        CASE WHEN bool_or(pubupdate) THEN 'update' ELSE NULL END,
        CASE WHEN bool_or(pubdelete) THEN 'delete' ELSE NULL END
      ) AS w2j_actions,
      coalesce(
        string_agg(
          realtime.quote_wal2json(format('%I.%I', schemaname, tablename)::regclass),
          ','
        ) filter (WHERE ppt.tablename IS NOT NULL),
        ''
      ) AS w2j_add_tables
    FROM pg_publication pp
    LEFT JOIN pg_publication_tables ppt ON pp.pubname = ppt.pubname
    WHERE pp.pubname = publication
    GROUP BY pp.pubname
    LIMIT 1
  ),
  -- MATERIALIZED ensures the slot is read exactly once.
  consumed AS MATERIALIZED (
    SELECT x.*, pub.w2j_add_tables
    FROM pub,
         realtime.settled_changes(
           slot_name, max_changes,
           'include-pk', 'true',
           'include-transaction', 'false',
           'include-timestamp', 'true',
           'include-type-oids', 'true',
           'format-version', '2',
           'actions', pub.w2j_actions,
           'add-tables', pub.w2j_add_tables
         ) x
  ),
  slot_count AS (
    SELECT count(*)::bigint AS cnt
    FROM consumed
    WHERE consumed.w2j_add_tables <> ''
  ),
  rls_filtered AS (
    SELECT xyz.wal, xyz.is_rls_enabled, xyz.subscription_ids, xyz.errors
    FROM consumed,
         realtime.apply_rls(
           wal := consumed.data::jsonb,
           max_record_bytes := max_record_bytes
         ) xyz(wal, is_rls_enabled, subscription_ids, errors)
    WHERE consumed.w2j_add_tables <> ''
      AND xyz.subscription_ids[1] IS NOT NULL
  )
  SELECT rf.wal, rf.is_rls_enabled, rf.subscription_ids, rf.errors, sc.cnt
  FROM rls_filtered rf, slot_count sc

  UNION ALL

  SELECT null, null, null, null, sc.cnt
  FROM slot_count sc
  WHERE NOT EXISTS (SELECT 1 FROM rls_filtered)
$$;


--
-- Name: quote_wal2json(regclass); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.quote_wal2json(entity regclass) RETURNS text
    LANGUAGE sql IMMUTABLE STRICT
    AS $$
  SELECT
    realtime.wal2json_escape_identifier(nsp.nspname::text)
    || '.'
    || realtime.wal2json_escape_identifier(pc.relname::text)
  FROM pg_class pc
  JOIN pg_namespace nsp ON pc.relnamespace = nsp.oid
  WHERE pc.oid = entity
$$;


--
-- Name: send(jsonb, text, text, boolean); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.send(payload jsonb, event text, topic text, private boolean DEFAULT true) RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE
  generated_id uuid;
  final_payload jsonb;
BEGIN
  BEGIN
    generated_id := gen_random_uuid();

    -- Check if payload has an 'id' key, if not, add the generated UUID
    IF payload ? 'id' THEN
      final_payload := payload;
    ELSE
      final_payload := jsonb_set(payload, '{id}', to_jsonb(generated_id));
    END IF;

    -- Set the topic configuration
    EXECUTE format('SET LOCAL realtime.topic TO %L', topic);

    INSERT INTO realtime.messages (id, payload, event, topic, private, extension)
    VALUES (generated_id, final_payload, event, topic, private, 'broadcast');
  EXCEPTION
    WHEN OTHERS THEN
      RAISE WARNING 'WarnSendingBroadcastMessage: %', SQLERRM;
  END;
END;
$$;


--
-- Name: send_binary(bytea, text, text, boolean); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.send_binary(payload bytea, event text, topic text, private boolean DEFAULT true) RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE
  generated_id uuid;
BEGIN
  BEGIN
    generated_id := gen_random_uuid();

    EXECUTE format('SET LOCAL realtime.topic TO %L', topic);

    INSERT INTO realtime.messages (id, binary_payload, event, topic, private, extension)
    VALUES (generated_id, payload, event, topic, private, 'broadcast');
  EXCEPTION
    WHEN OTHERS THEN
      RAISE WARNING 'WarnSendingBroadcastMessage: %', SQLERRM;
  END;
END;
$$;


--
-- Name: settled_changes(name, integer, text[]); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.settled_changes(slot_name name, max_changes integer, VARIADIC opts text[]) RETURNS TABLE(lsn pg_lsn, xid xid, data text)
    LANGUAGE plpgsql
    AS $$
declare
  upto pg_lsn;
  total bigint;
  xids xid[];
  starts bigint[];
  snapshot pg_snapshot;
  running_xids xid[];
  xmax_age int;
  cut bigint;
begin
  -- Each statement in a volatile function takes its own snapshot, which is what lets the
  -- check below see a writer that was still in flight when the peek ran. Under REPEATABLE
  -- READ the snapshot never advances, so a deferred change would never be released.
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'realtime.settled_changes requires READ COMMITTED';
  end if;

  -- The peek and the read below cover the same WAL, so the read cannot reach a commit the
  -- check never saw.
  upto := pg_current_wal_flush_lsn();

  -- One entry per transaction, in commit order: its xid and the position of its first
  -- change. The peek uses the caller's own options, so max_changes counts exactly what the
  -- read counts. A non-transactional logical message is emitted as soon as it is decoded,
  -- tagged with the xid of whatever transaction wrote it, so it does not mark where that
  -- transaction starts.
  select coalesce(sum(g.n), 0),
         array_agg(g.x order by g.first) filter (where g.first is not null),
         array_agg(g.first order by g.first) filter (where g.first is not null)
    into total, xids, starts
    from (
      select p.xid as x, count(*) as n,
             min(p.ord) filter (where not case
               when starts_with(p.data, '{"action":"M"') then (p.data::jsonb->>'transactional')::boolean is false
               else false
             end) as first
      from pg_logical_slot_peek_changes(slot_name, upto, max_changes, variadic opts)
           with ordinality as p(lsn, xid, data, ord)
      group by p.xid
    ) g;

  -- Nothing for the caller, but the slot still has to move past what the peek covered.
  if total = 0 then
    perform pg_replication_slot_advance(slot_name, upto);
    return;
  end if;

  if xids is not null then
    -- Taken after the peek is materialized, so a writer that was still in flight during
    -- decoding is guaranteed to show up here.
    snapshot := pg_current_snapshot();

    -- A commit record reaches the WAL before the writer leaves the proc array, so a change
    -- can be decoded while its row is invisible. apply_rls would resolve a policy against a
    -- row it cannot see and authorize it for nobody, while the read consumed it regardless.
    --
    -- xip lists transactions running when the snapshot was taken. It does not cover a writer
    -- whose xid sits at or beyond xmax, which never appears there, so the horizon is checked
    -- too. age() counts backwards from the current xid and so compares correctly across
    -- wraparound.
    select coalesce(array_agg(running.x::xid), array[]::xid[])
      into running_xids
      from pg_snapshot_xip(snapshot) running(x);
    xmax_age := age(pg_snapshot_xmax(snapshot)::xid);

    select min(u.s) into cut
      from unnest(xids, starts) as u(x, s)
      where u.x = any(running_xids) or age(u.x) <= xmax_age;
  end if;

  -- The read stops right after the commit that brings its count to upto_nchanges, so the
  -- count of changes in front of the first unsettled transaction stops it just before that
  -- transaction.
  if cut is null then
    return query
      select p.* from pg_logical_slot_get_changes(slot_name, upto, max_changes, variadic opts) p;
  elsif cut > 1 then
    return query
      select p.* from pg_logical_slot_get_changes(slot_name, upto, (cut - 1)::int, variadic opts) p;
  end if;
end;
$$;


--
-- Name: subscription_check_filters(); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.subscription_check_filters() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
declare
    col_names text[] = coalesce(
            array_agg(a.attname order by a.attnum),
            '{}'::text[]
        )
        from
            pg_catalog.pg_attribute a
        where
            a.attrelid = new.entity
            and a.attnum > 0
            and not a.attisdropped
            and pg_catalog.has_column_privilege(
                (new.claims ->> 'role'),
                a.attrelid,
                a.attnum,
                'SELECT'
            );
    filter realtime.user_defined_filter;
    col_type regtype;
    in_val jsonb;
    selected_col text;
begin
    for filter in select * from unnest(new.filters) loop
        if not filter.column_name = any(col_names) then
            raise exception 'invalid column for filter %', filter.column_name;
        end if;

        col_type = (
            select atttypid::regtype
            from pg_catalog.pg_attribute
            where attrelid = new.entity
                  and attname = filter.column_name
        );
        if col_type is null then
            raise exception 'failed to lookup type for column %', filter.column_name;
        end if;

        if filter.op = 'in'::realtime.equality_op then
            in_val = realtime.cast(filter.value, (col_type::text || '[]')::regtype);
            if coalesce(jsonb_array_length(in_val), 0) > 100 then
                raise exception 'too many values for `in` filter. Maximum 100';
            end if;
        elsif filter.op = 'is'::realtime.equality_op then
            -- `is` requires a keyword RHS rather than a typed literal
            if filter.value not in ('null', 'true', 'false', 'unknown') then
                raise exception 'invalid value for is filter: must be null, true, false, or unknown';
            end if;
            -- IS NULL works for any type, but IS TRUE/FALSE/UNKNOWN require a boolean
            -- operand. Reject the non-null keywords on non-boolean columns here so they
            -- don't abort apply_rls at WAL time.
            if filter.value <> 'null' and col_type <> 'boolean'::regtype then
                raise exception 'is % filter requires a boolean column, got %', filter.value, col_type::text;
            end if;
        elsif filter.op in ('like'::realtime.equality_op, 'ilike'::realtime.equality_op) then
            -- like/ilike apply the text pattern operator (~~); reject column types that
            -- have no such operator instead of failing at WAL time
            if not exists (
                select 1 from pg_catalog.pg_operator
                where oprname = '~~' and oprleft = col_type
            ) then
                raise exception 'operator % requires a text-compatible column type, got %', filter.op::text, col_type::text;
            end if;
        elsif filter.op in ('match'::realtime.equality_op, 'imatch'::realtime.equality_op) then
            -- match/imatch apply the regex operators ~ / ~*; reject column types that have
            -- no such operator (e.g. integer) instead of failing at WAL time, mirroring the
            -- like/ilike guard above.
            if not exists (
                select 1 from pg_catalog.pg_operator
                where oprname = case when filter.op = 'imatch'::realtime.equality_op then '~*' else '~' end
                  and oprleft = col_type
                  and oprright = col_type
                  and oprresult = 'boolean'::regtype
            ) then
                raise exception 'operator % requires a text-compatible column type, got %', filter.op::text, col_type::text;
            end if;
            -- validate the regex eagerly so a bad pattern is rejected here, not inside
            -- apply_rls where it would abort the WAL stream for the entity
            begin
                perform '' ~ filter.value;
            exception when others then
                raise exception 'invalid regular expression for % filter: %', filter.op::text, sqlerrm;
            end;
        else
            -- eq/neq/lt/lte/gt/gte: value must be coercable to the type
            perform realtime.cast(filter.value, col_type);
        end if;
    end loop;

    if new.selected_columns is not null then
        for selected_col in select * from unnest(new.selected_columns) loop
            if not selected_col = any(col_names) then
                raise exception 'invalid column for select %', selected_col;
            end if;
        end loop;
    end if;

    -- Apply consistent order to filters so the unique constraint can't be tricked by a
    -- different filter order. negate is part of the sort key.
    new.filters = coalesce(
        array_agg(f order by f.column_name, f.op, f.value, f.negate),
        '{}'
    ) from unnest(new.filters) f;

    -- Normalize selected_columns order so ARRAY['a','b'] and ARRAY['b','a'] are treated
    -- as the same subscription group in apply_rls. Preserve an empty array as '{}'
    -- ("primary keys only") so it stays distinct from NULL ("all columns"); array_agg
    -- over an empty set would otherwise collapse '{}' back to NULL.
    if new.selected_columns is not null then
        new.selected_columns = coalesce(
            (
                select array_agg(c order by c)
                from unnest(new.selected_columns) c
            ),
            '{}'::text[]
        );
    end if;

    return new;
end;
$$;


--
-- Name: to_regrole(text); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.to_regrole(role_name text) RETURNS regrole
    LANGUAGE sql IMMUTABLE
    AS $$ select role_name::regrole $$;


--
-- Name: topic(); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.topic() RETURNS text
    LANGUAGE sql STABLE
    AS $$
select nullif(current_setting('realtime.topic', true), '')::text;
$$;


--
-- Name: wal2json_escape_identifier(text); Type: FUNCTION; Schema: realtime; Owner: -
--

CREATE FUNCTION realtime.wal2json_escape_identifier(name text) RETURNS text
    LANGUAGE sql IMMUTABLE STRICT
    AS $$
  -- Prefix `\`, `,`, `.`, and any whitespace with `\`
  SELECT regexp_replace(name, '([\\,.[:space:]])', '\\\1', 'g')
$$;


--
-- Name: allow_any_operation(text[]); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.allow_any_operation(expected_operations text[]) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
  WITH current_operation AS (
    SELECT storage.operation() AS raw_operation
  ),
  normalized AS (
    SELECT CASE
      WHEN raw_operation LIKE 'storage.%' THEN substr(raw_operation, 9)
      ELSE raw_operation
    END AS current_operation
    FROM current_operation
  )
  SELECT EXISTS (
    SELECT 1
    FROM normalized n
    CROSS JOIN LATERAL unnest(expected_operations) AS expected_operation
    WHERE expected_operation IS NOT NULL
      AND expected_operation <> ''
      AND n.current_operation = CASE
        WHEN expected_operation LIKE 'storage.%' THEN substr(expected_operation, 9)
        ELSE expected_operation
      END
  );
$$;


--
-- Name: allow_only_operation(text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.allow_only_operation(expected_operation text) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
  WITH current_operation AS (
    SELECT storage.operation() AS raw_operation
  ),
  normalized AS (
    SELECT
      CASE
        WHEN raw_operation LIKE 'storage.%' THEN substr(raw_operation, 9)
        ELSE raw_operation
      END AS current_operation,
      CASE
        WHEN expected_operation LIKE 'storage.%' THEN substr(expected_operation, 9)
        ELSE expected_operation
      END AS requested_operation
    FROM current_operation
  )
  SELECT CASE
    WHEN requested_operation IS NULL OR requested_operation = '' THEN FALSE
    ELSE COALESCE(current_operation = requested_operation, FALSE)
  END
  FROM normalized;
$$;


--
-- Name: can_insert_object(text, text, uuid, jsonb); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.can_insert_object(bucketid text, name text, owner uuid, metadata jsonb) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
  INSERT INTO "storage"."objects" ("bucket_id", "name", "owner", "metadata") VALUES (bucketid, name, owner, metadata);
  -- hack to rollback the successful insert
  RAISE sqlstate 'PT200' using
  message = 'ROLLBACK',
  detail = 'rollback successful insert';
END
$$;


--
-- Name: delete_lifecycle_objects(uuid[]); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.delete_lifecycle_objects(object_ids uuid[]) RETURNS TABLE(id uuid, is_delete_marker boolean, metadata jsonb)
    LANGUAGE plpgsql
    AS $$
DECLARE
    object_id uuid;
    deleted_row storage.objects%ROWTYPE;
    deleted_ids uuid[];
    deleted_markers boolean[];
    deleted_metadata jsonb[];
    bulk_deleted boolean := false;
BEGIN
    -- Surface pre-existing deferred violations instead of treating them as blocked rows.
    SET CONSTRAINTS ALL IMMEDIATE;
    PERFORM set_config('storage.allow_delete_query', 'true', true);

    -- One subxact keeps the subxid cache from overflowing; rows return only once it commits.
    BEGIN
        WITH deleted AS (
            DELETE FROM storage.objects AS object_row
              WHERE object_row.id = ANY(object_ids) AND object_row.archived_at IS NOT NULL
              RETURNING object_row.id, object_row.is_delete_marker, object_row.metadata
        )
        SELECT array_agg(deleted.id), array_agg(deleted.is_delete_marker), array_agg(deleted.metadata)
          INTO deleted_ids, deleted_markers, deleted_metadata
          FROM deleted;
        bulk_deleted := true;
    EXCEPTION
        WHEN OTHERS THEN
            -- User triggers may use insufficient_privilege to block a row.
            IF SQLSTATE <> '42501' AND left(SQLSTATE, 2) IN ('08', '40', '42', '53', '55', '57', '58', 'XX') THEN
                RAISE;
            END IF;
    END;
    IF bulk_deleted THEN
        RETURN QUERY SELECT * FROM unnest(deleted_ids, deleted_markers, deleted_metadata);
        RETURN;
    END IF;

    FOREACH object_id IN ARRAY object_ids LOOP
        BEGIN
            DELETE FROM storage.objects AS object_row
              WHERE object_row.id = object_id AND object_row.archived_at IS NOT NULL
              RETURNING object_row.* INTO deleted_row;
            IF FOUND THEN
                id := deleted_row.id;
                is_delete_marker := deleted_row.is_delete_marker;
                metadata := deleted_row.metadata;
                RETURN NEXT;
            END IF;
        EXCEPTION
            WHEN OTHERS THEN
                IF SQLSTATE <> '42501' AND left(SQLSTATE, 2) IN ('08', '40', '42', '53', '55', '57', '58', 'XX') THEN
                    RAISE;
                END IF;
        END;
    END LOOP;
END;
$$;


--
-- Name: enforce_bucket_lifecycle_service_role(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.enforce_bucket_lifecycle_service_role() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $$
BEGIN
  IF current_user::text IS DISTINCT FROM TG_ARGV[0] THEN
    -- Keep this check AFTER caller RLS accepts the proposed row. The API
    -- recognizes this exact signal after rolling back its permission probe.
    RAISE EXCEPTION 'bucket control columns may only be changed by the configured storage service role'
      USING ERRCODE = 'PST01',
            SCHEMA = TG_TABLE_SCHEMA,
            TABLE = TG_TABLE_NAME,
            CONSTRAINT = TG_NAME;
  END IF;

  RETURN NULL;
END;
$$;


--
-- Name: enforce_bucket_name_length(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.enforce_bucket_name_length() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
    if length(new.name) > 100 then
        raise exception 'bucket name "%" is too long (% characters). Max is 100.', new.name, length(new.name);
    end if;
    return new;
end;
$$;


--
-- Name: enforce_versioning_status_transition(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.enforce_versioning_status_transition() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.versioning_status = OLD.versioning_status THEN
        RETURN NEW;
    END IF;

    IF NEW.versioning_status = 'DISABLED' OR
       (OLD.versioning_status = 'DISABLED' AND NEW.versioning_status = 'SUSPENDED') THEN
        RAISE EXCEPTION 'Cannot transition bucket versioning status from % to %',
            OLD.versioning_status, NEW.versioning_status;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: extension(text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.extension(name text) RETURNS text
    LANGUAGE plpgsql IMMUTABLE
    AS $$
DECLARE
    _parts text[];
    _filename text;
BEGIN
    -- Split on "/" to get path segments
    SELECT string_to_array(name, '/') INTO _parts;
    -- Get the last path segment (the actual filename)
    SELECT _parts[array_length(_parts, 1)] INTO _filename;
    -- Extract extension: reverse, split on '.', then reverse again
    RETURN reverse(split_part(reverse(_filename), '.', 1));
END
$$;


--
-- Name: filename(text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.filename(name text) RETURNS text
    LANGUAGE plpgsql IMMUTABLE
    AS $$
DECLARE
    _parts text[];
BEGIN
    SELECT string_to_array(name, '/') INTO _parts;
    RETURN _parts[array_length(_parts, 1)];
END
$$;


--
-- Name: foldername(text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.foldername(name text) RETURNS text[]
    LANGUAGE plpgsql IMMUTABLE
    AS $$
DECLARE
    _parts text[];
BEGIN
    -- Split on "/" to get path segments
    SELECT string_to_array(name, '/') INTO _parts;
    -- Return everything except the last segment
    RETURN _parts[1 : array_length(_parts,1) - 1];
END
$$;


--
-- Name: get_common_prefix(text, text, text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.get_common_prefix(p_key text, p_prefix text, p_delimiter text) RETURNS text
    LANGUAGE sql IMMUTABLE
    AS $$
SELECT CASE
    WHEN p_delimiter <> ''
         AND position(p_delimiter IN substring(p_key FROM length(p_prefix) + 1)) > 0
    THEN left(
        p_key,
        length(p_prefix)
            + position(p_delimiter IN substring(p_key FROM length(p_prefix) + 1))
            + length(p_delimiter) - 1
    )
    ELSE NULL
END;
$$;


--
-- Name: get_size_by_bucket(text, text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.get_size_by_bucket(noncurrent_versions text DEFAULT 'include'::text, delete_markers text DEFAULT 'include'::text) RETURNS TABLE(size bigint, bucket_id text)
    LANGUAGE plpgsql STABLE
    AS $$
BEGIN
    -- COALESCE first: NULL NOT IN (...) evaluates to NULL (not TRUE), so a
    -- bare NOT IN check silently leaves an explicit NULL argument unreset.
    noncurrent_versions := COALESCE(noncurrent_versions, 'include');
    delete_markers := COALESCE(delete_markers, 'include');
    IF noncurrent_versions NOT IN ('exclude', 'only', 'include') THEN
        noncurrent_versions := 'include';
    END IF;
    IF delete_markers NOT IN ('exclude', 'only', 'include') THEN
        delete_markers := 'include';
    END IF;

    return query
        select sum((metadata->>'size')::bigint)::bigint as size, obj.bucket_id
        from "storage".objects as obj
        where (noncurrent_versions != 'exclude' OR obj.archived_at IS NULL)
          and (noncurrent_versions != 'only' OR obj.archived_at IS NOT NULL)
          and (delete_markers != 'exclude' OR NOT obj.is_delete_marker)
          and (delete_markers != 'only' OR obj.is_delete_marker)
        group by obj.bucket_id;
END
$$;


--
-- Name: list_multipart_uploads_with_delimiter(text, text, text, integer, text, text, text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.list_multipart_uploads_with_delimiter(bucket_id text, prefix_param text, delimiter_param text, max_keys integer DEFAULT 100, next_key_token text DEFAULT ''::text, next_upload_token text DEFAULT ''::text, raw_prefix_param text DEFAULT NULL::text) RETURNS TABLE(key text, id text, created_at timestamp with time zone)
    LANGUAGE sql STABLE
    AS $_$
WITH candidates AS (
    SELECT
        upload.key AS object_key,
        CASE
            WHEN position($3 IN substring(upload.key FROM length(coalesce($7, $2)) + 1)) > 0
            THEN left(
                upload.key,
                length(coalesce($7, $2))
                    + position($3 IN substring(upload.key FROM length(coalesce($7, $2)) + 1))
                    + length($3) - 1
            )
            ELSE upload.key
        END AS result_key,
        upload.id,
        upload.created_at,
        position($3 IN substring(upload.key FROM length(coalesce($7, $2)) + 1)) > 0 AS is_common_prefix
    FROM storage.s3_multipart_uploads AS upload
    WHERE upload.bucket_id = $1
      AND upload.key COLLATE "C" LIKE $2 || '%'
), filtered AS (
    SELECT candidate.*
    FROM candidates AS candidate
    WHERE $5 = ''
       OR candidate.result_key COLLATE "C" > $5
       OR (
           candidate.result_key COLLATE "C" = $5
           AND NOT candidate.is_common_prefix
           AND $6 <> ''
           -- A completed or aborted marker repeats the remaining same-key uploads.
           AND COALESCE(
               (candidate.created_at, candidate.id COLLATE "C") > (
                   SELECT marker.created_at, marker.id COLLATE "C"
                   FROM storage.s3_multipart_uploads AS marker
                   WHERE marker.bucket_id = $1
                     AND marker.key COLLATE "C" = $5
                     AND marker.id = $6
               ),
               TRUE
           )
       )
), ranked AS (
    SELECT
        filtered.*,
        row_number() OVER (
            PARTITION BY filtered.result_key COLLATE "C"
            ORDER BY filtered.created_at, filtered.id COLLATE "C"
        ) AS prefix_rank
    FROM filtered
)
SELECT ranked.result_key, ranked.id, ranked.created_at
FROM ranked
WHERE NOT ranked.is_common_prefix OR ranked.prefix_rank = 1
ORDER BY ranked.result_key COLLATE "C", ranked.created_at, ranked.id COLLATE "C"
LIMIT $4;
$_$;


--
-- Name: list_objects_with_delimiter(text, text, text, integer, text, text, text, text, text, timestamp with time zone, text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.list_objects_with_delimiter(_bucket_id text, prefix_param text, delimiter_param text, max_keys integer DEFAULT 100, start_after text DEFAULT ''::text, next_token text DEFAULT ''::text, sort_order text DEFAULT 'asc'::text, noncurrent_versions text DEFAULT 'exclude'::text, delete_markers text DEFAULT 'exclude'::text, next_token_archived_at timestamp with time zone DEFAULT NULL::timestamp with time zone, next_token_version text DEFAULT ''::text) RETURNS TABLE(name text, id uuid, metadata jsonb, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, version text, archived_at timestamp with time zone, is_delete_marker boolean, is_versioned boolean)
    LANGUAGE plpgsql STABLE
    AS $_$
DECLARE
    v_peek_name TEXT;
    v_current RECORD;
    v_common_prefix TEXT;

    -- Configuration
    v_is_asc BOOLEAN;
    v_prefix TEXT;
    v_start TEXT;
    v_start_relative TEXT;
    v_upper_bound TEXT;
    v_file_batch_size INT;
    v_version_filter TEXT;

    -- true when noncurrent_versions can return >1 row per name; keeps them
    -- ordered most-recent-first and lets pagination resume mid-key
    v_multi_row BOOLEAN;
    v_name_order TEXT;
    v_exact_range_predicate TEXT;
    v_strict_range_predicate TEXT;
    v_inclusive_range_predicate TEXT;

    -- Seek state for the current name. archived_at is normalized to JavaScript's
    -- millisecond precision and version breaks ties within the same millisecond.
    -- Current rows use 'infinity'; NULL means no tiebreak has been established.
    v_next_seek TEXT;
    v_next_seek_at TIMESTAMPTZ;
    v_next_seek_version TEXT;
    v_next_seek_strict BOOLEAN := false;
    v_cursor_is_folder BOOLEAN;
    v_count INT := 0;
    v_previous_seek TEXT;
    v_previous_seek_at TIMESTAMPTZ;
    v_previous_seek_version TEXT;
    v_previous_count INT;

    -- Dynamic SQL for batch query only
    v_batch_query TEXT;
    v_batch_query_strict TEXT;
    v_delete_marker_peek_query TEXT;
    v_delete_marker_peek_query_strict TEXT;

BEGIN
    -- ========================================================================
    -- INITIALIZATION
    -- ========================================================================
    v_is_asc := lower(coalesce(sort_order, 'asc')) = 'asc';
    v_prefix := coalesce(prefix_param, '');
    v_start := CASE WHEN coalesce(next_token, '') <> '' THEN next_token ELSE coalesce(start_after, '') END;
    v_file_batch_size := LEAST(GREATEST(max_keys * 2, 100), 1000);
    v_next_seek_at := NULL;
    v_next_seek_version := '';

    -- COALESCE first: NULL NOT IN (...) evaluates to NULL (not TRUE), so a
    -- bare NOT IN check silently leaves an explicit NULL argument unreset.
    noncurrent_versions := COALESCE(noncurrent_versions, 'exclude');
    delete_markers := COALESCE(delete_markers, 'exclude');
    IF noncurrent_versions NOT IN ('exclude', 'only', 'include') THEN
        noncurrent_versions := 'exclude';
    END IF;
    IF delete_markers NOT IN ('exclude', 'only', 'include') THEN
        delete_markers := 'exclude';
    END IF;

    v_multi_row := noncurrent_versions IN ('only', 'include');
    v_name_order := CASE WHEN v_is_asc THEN 'ASC' ELSE 'DESC' END;

    v_version_filter := '';
    IF noncurrent_versions = 'exclude' THEN
        v_version_filter := v_version_filter || ' AND o.archived_at IS NULL';
    ELSIF noncurrent_versions = 'only' THEN
        v_version_filter := v_version_filter || ' AND o.archived_at IS NOT NULL';
    END IF;
    IF delete_markers = 'exclude' THEN
        v_version_filter := v_version_filter || ' AND NOT o.is_delete_marker';
    ELSIF delete_markers = 'only' THEN
        v_version_filter := v_version_filter || ' AND o.is_delete_marker';
    END IF;

    -- Calculate upper bound for prefix filtering (bytewise, using COLLATE "C")
    IF v_prefix = '' THEN
        v_upper_bound := NULL;
    ELSE
        v_upper_bound := left(v_prefix, -1) || chr(ascii(right(v_prefix, 1)) + 1);
    END IF;

    -- Keep caller-provided cursors inside the requested prefix range.
    IF v_start <> '' AND v_upper_bound IS NOT NULL THEN
        IF v_is_asc THEN
            IF v_start COLLATE "C" < v_prefix COLLATE "C" THEN
                v_start := '';
            ELSIF v_start COLLATE "C" >= v_upper_bound COLLATE "C" THEN
                RETURN;
            END IF;
        ELSE
            IF v_start COLLATE "C" < v_prefix COLLATE "C" THEN
                RETURN;
            ELSIF v_start COLLATE "C" >= v_upper_bound COLLATE "C" THEN
                v_start := '';
            END IF;
        END IF;
    END IF;

    v_start_relative := substring(v_start FROM length(v_prefix) + 1);

    -- Direction affects only the indexed name range and its ordering. Cursor
    -- state transitions and within-key version ordering stay shared.
    IF v_is_asc THEN
        v_exact_range_predicate := 'TRUE';
        v_strict_range_predicate := 'o.name COLLATE "C" > $2';
        v_inclusive_range_predicate := 'o.name COLLATE "C" >= $2';
        IF v_upper_bound IS NOT NULL THEN
            v_exact_range_predicate := 'o.name COLLATE "C" < $3';
            v_strict_range_predicate := v_strict_range_predicate || ' AND o.name COLLATE "C" < $3';
            v_inclusive_range_predicate := v_inclusive_range_predicate || ' AND o.name COLLATE "C" < $3';
        END IF;
    ELSE
        v_exact_range_predicate := 'TRUE';
        v_strict_range_predicate := 'o.name COLLATE "C" < $2';
        v_inclusive_range_predicate := 'o.name COLLATE "C" < $2';
        IF v_prefix <> '' THEN
            v_exact_range_predicate := 'o.name COLLATE "C" >= $3';
            v_strict_range_predicate := v_strict_range_predicate || ' AND o.name COLLATE "C" >= $3';
            v_inclusive_range_predicate := v_inclusive_range_predicate || ' AND o.name COLLATE "C" >= $3';
        END IF;
    END IF;

    -- Build batch query (dynamic SQL - called infrequently, amortized over many rows)
    -- The multi-row order matches the externally serialized cursor exactly:
    -- archived_at at millisecond precision, then version as the final tiebreak.
    --
    -- When v_multi_row, the seek is a keyset tuple comparison ("name > $2 OR
    -- (name = $2 AND tiebreak)") - Postgres won't split that OR into indexable
    -- form (confirmed even with fully literal values), so as one WHERE clause
    -- it forces a full bucket scan filtered row-by-row. Splitting it into two
    -- independently-indexable branches (exact name match with the tiebreak
    -- filter, vs. strictly-past names) combined with UNION ALL lets each
    -- branch keep name as a real index condition; the outer ORDER BY/LIMIT
    -- re-merges them into the same page the single query used to produce.
    IF v_multi_row THEN
        v_batch_query := format(
            $sql$
            SELECT *
            FROM (
                (
                    SELECT o.name, o.id, o.updated_at, o.created_at,
                           o.last_accessed_at, o.metadata, o.version,
                           o.archived_at, o.is_delete_marker, o.is_versioned
                    FROM storage.objects o
                    WHERE o.bucket_id = $1
                      AND o.name COLLATE "C" = $2
                      AND %s
                      AND NOT $7::boolean
                      AND (
                          $5::timestamptz IS NULL
                          OR COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) < $5
                          OR (
                              COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) = $5
                              AND COALESCE(o.version, '') > $6
                          )
                      )
                      %s
                    ORDER BY
                        COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) DESC,
                        COALESCE(o.version, '') ASC
                    LIMIT $4
                )
                UNION ALL
                (
                    SELECT o.name, o.id, o.updated_at, o.created_at,
                           o.last_accessed_at, o.metadata, o.version,
                           o.archived_at, o.is_delete_marker, o.is_versioned
                    FROM storage.objects o
                    WHERE o.bucket_id = $1
                      AND %s
                      %s
                    ORDER BY
                        o.name COLLATE "C" %s,
                        COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) DESC,
                        COALESCE(o.version, '') ASC
                    LIMIT $4
                )
            ) sub
            ORDER BY
                sub.name COLLATE "C" %s,
                COALESCE(date_trunc('milliseconds', sub.archived_at), 'infinity'::timestamptz) DESC,
                COALESCE(sub.version, '') ASC
            LIMIT $4
            $sql$,
            v_exact_range_predicate,
            v_version_filter,
            v_strict_range_predicate,
            v_version_filter,
            v_name_order,
            v_name_order
        );
    ELSE
        v_batch_query := format(
            $sql$
            SELECT o.name, o.id, o.updated_at, o.created_at,
                   o.last_accessed_at, o.metadata, o.version,
                   o.archived_at, o.is_delete_marker, o.is_versioned
            FROM storage.objects o
            WHERE o.bucket_id = $1
              AND %s
              %s
            ORDER BY o.name COLLATE "C" %s, o.archived_at DESC
            LIMIT $4
            $sql$,
            v_inclusive_range_predicate,
            v_version_filter,
            v_name_order
        );

        -- Strict counterpart of the query above: used once the single-row
        -- ASC batch advance (below) has left v_next_seek pointing at the
        -- last row already emitted, so an inclusive predicate would
        -- re-match it forever. Only single-row mode ever sets strict mode,
        -- so this variant is never needed when v_multi_row.
        v_batch_query_strict := format(
            $sql$
            SELECT o.name, o.id, o.updated_at, o.created_at,
                   o.last_accessed_at, o.metadata, o.version,
                   o.archived_at, o.is_delete_marker, o.is_versioned
            FROM storage.objects o
            WHERE o.bucket_id = $1
              AND %s
              %s
            ORDER BY o.name COLLATE "C" %s, o.archived_at DESC
            LIMIT $4
            $sql$,
            v_strict_range_predicate,
            v_version_filter,
            v_name_order
        );
    END IF;

    -- The static peek predicates cannot use the partial delete-marker index
    -- once PL/pgSQL switches to a generic plan because whether
    -- is_delete_marker is required remains parameter-dependent. Reuse the
    -- already-specialized batch query with a one-row limit for this sparse
    -- filter so the plan sees a literal `o.is_delete_marker` predicate.
    IF delete_markers = 'only' THEN
        v_delete_marker_peek_query :=
            'SELECT marker_page.name FROM (' || v_batch_query || ') marker_page LIMIT 1';
        IF NOT v_multi_row THEN
            v_delete_marker_peek_query_strict :=
                'SELECT marker_page.name FROM (' || v_batch_query_strict || ') marker_page LIMIT 1';
        END IF;
    END IF;

    -- ========================================================================
    -- SEEK INITIALIZATION: Determine starting position
    -- ========================================================================
    IF v_start = '' THEN
        IF v_is_asc THEN
            v_next_seek := v_prefix;
        ELSE
            -- DESC without cursor performs one specialized initial seek so
            -- partial current-version and delete-marker indexes remain available.
            EXECUTE format(
                'SELECT o.name FROM storage.objects o WHERE o.bucket_id = $1%s%s ORDER BY o.name COLLATE "C" DESC LIMIT 1',
                CASE WHEN v_upper_bound IS NOT NULL
                    THEN ' AND o.name COLLATE "C" >= $2 AND o.name COLLATE "C" < $3'
                    ELSE ''
                END,
                v_version_filter
            )
            INTO v_next_seek
            USING _bucket_id, v_prefix, v_upper_bound;

            IF v_next_seek IS NOT NULL THEN
                v_next_seek := v_next_seek || delimiter_param;
            ELSE
                RETURN;
            END IF;
        END IF;
    ELSE
        -- Folder continuation tokens retain their trailing delimiter. A
        -- delimiter-less startAfter is always a literal key boundary.
        v_cursor_is_folder := delimiter_param <> ''
            AND v_start_relative <> ''
            AND right(v_start_relative, length(delimiter_param)) = delimiter_param;

        IF v_cursor_is_folder THEN
            v_next_seek := CASE
                WHEN right(v_start, length(delimiter_param)) = delimiter_param
                    THEN v_start
                ELSE v_start || delimiter_param
            END;
            IF v_is_asc THEN
                v_next_seek := left(v_next_seek, -1)
                    || chr(ascii(right(v_next_seek, 1)) + 1);
            END IF;
            v_next_seek_strict := NOT v_is_asc;
        ELSE
            -- leaf object: when v_multi_row, stay on v_start with the
            -- caller-supplied tiebreak so a page boundary mid-key resumes
            -- that key's remaining rows instead of skipping them. Truncate
            -- to milliseconds like every other v_next_seek_at assignment -
            -- harmless today since object.ts's cursor always round-trips
            -- through JS Date first, but this shouldn't rely on that.
            IF v_multi_row THEN
                v_next_seek := v_start;
                v_next_seek_at := date_trunc('milliseconds', next_token_archived_at);
                v_next_seek_version := coalesce(next_token_version, '');
                v_next_seek_strict := coalesce(next_token, '') = '';
            ELSIF v_is_asc THEN
                v_next_seek := v_start;
                v_next_seek_strict := true;
            ELSE
                v_next_seek := v_start;
            END IF;
        END IF;
    END IF;

    -- ========================================================================
    -- MAIN LOOP: Hybrid peek-then-batch algorithm
    -- Uses STATIC SQL for peek (hot path) and DYNAMIC SQL for batch
    -- ========================================================================
    LOOP
        EXIT WHEN v_count >= max_keys;

        v_previous_seek := v_next_seek;
        v_previous_seek_at := v_next_seek_at;
        v_previous_seek_version := v_next_seek_version;
        v_previous_count := v_count;

        -- STEP 1: PEEK using STATIC SQL (plan cached, very fast)
        -- v_multi_row is branched here (rather than folded into the WHERE
        -- clause as a bound parameter) so each concrete query keeps an
        -- unconditional seek predicate - once PL/pgSQL switches to its
        -- cached generic plan (after 5 calls), a parameter-gated
        -- "(NOT v_multi_row AND name >= $x) OR (v_multi_row AND ...)"
        -- predicate stops the planner from using name as an index
        -- condition at all, degrading every subsequent peek to a full
        -- index scan filtered row-by-row instead of a bounded range scan.
        -- v_multi_row's seek predicate is a keyset tuple comparison
        -- ("name > x OR (name = x AND tiebreak)") - Postgres does not
        -- split this OR into indexable form even with fully literal
        -- values, so it falls back to a full scan filtered row-by-row.
        -- Splitting it into two independently-indexable branches (exact
        -- name match with the tiebreak filter, vs. strictly-past name)
        -- combined with UNION ALL lets each branch keep name as a real
        -- index condition; the outer ORDER BY/LIMIT picks whichever of
        -- the (at most 2) rows sorts first.
        IF delete_markers = 'only' THEN
            EXECUTE CASE WHEN v_next_seek_strict AND NOT v_multi_row
                THEN v_delete_marker_peek_query_strict
                ELSE v_delete_marker_peek_query
            END
                INTO v_peek_name
                USING _bucket_id, v_next_seek,
                    CASE WHEN v_is_asc THEN COALESCE(v_upper_bound, v_prefix) ELSE v_prefix END,
                    1, v_next_seek_at, v_next_seek_version, v_next_seek_strict;
        ELSIF v_multi_row THEN
            IF v_is_asc THEN
                IF v_upper_bound IS NOT NULL THEN
                    SELECT sub.name INTO v_peek_name FROM (
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" = v_next_seek
                           AND o.name COLLATE "C" < v_upper_bound
                           AND NOT v_next_seek_strict
                           AND (v_next_seek_at IS NULL
                                OR COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) < v_next_seek_at
                                OR (COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) = v_next_seek_at
                                    AND COALESCE(o.version, '') > v_next_seek_version))
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) DESC, COALESCE(o.version, '') ASC LIMIT 1)
                        UNION ALL
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" > v_next_seek AND o.name COLLATE "C" < v_upper_bound
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY o.name COLLATE "C" ASC LIMIT 1)
                    ) sub ORDER BY sub.name COLLATE "C" ASC LIMIT 1;
                ELSE
                    SELECT sub.name INTO v_peek_name FROM (
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" = v_next_seek
                           AND NOT v_next_seek_strict
                           AND (v_next_seek_at IS NULL
                                OR COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) < v_next_seek_at
                                OR (COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) = v_next_seek_at
                                    AND COALESCE(o.version, '') > v_next_seek_version))
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) DESC, COALESCE(o.version, '') ASC LIMIT 1)
                        UNION ALL
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" > v_next_seek
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY o.name COLLATE "C" ASC LIMIT 1)
                    ) sub ORDER BY sub.name COLLATE "C" ASC LIMIT 1;
                END IF;
            ELSE
                IF v_upper_bound IS NOT NULL THEN
                    SELECT sub.name INTO v_peek_name FROM (
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" = v_next_seek
                           AND o.name COLLATE "C" >= v_prefix
                           AND NOT v_next_seek_strict
                           AND (v_next_seek_at IS NULL
                                OR COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) < v_next_seek_at
                                OR (COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) = v_next_seek_at
                                    AND COALESCE(o.version, '') > v_next_seek_version))
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) DESC, COALESCE(o.version, '') ASC LIMIT 1)
                        UNION ALL
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" < v_next_seek AND o.name COLLATE "C" >= v_prefix
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY o.name COLLATE "C" DESC LIMIT 1)
                    ) sub ORDER BY sub.name COLLATE "C" DESC LIMIT 1;
                ELSE
                    SELECT sub.name INTO v_peek_name FROM (
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" = v_next_seek
                           AND NOT v_next_seek_strict
                           AND (v_next_seek_at IS NULL
                                OR COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) < v_next_seek_at
                                OR (COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) = v_next_seek_at
                                    AND COALESCE(o.version, '') > v_next_seek_version))
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY COALESCE(date_trunc('milliseconds', o.archived_at), 'infinity'::timestamptz) DESC, COALESCE(o.version, '') ASC LIMIT 1)
                        UNION ALL
                        (SELECT o.name FROM storage.objects o
                         WHERE o.bucket_id = _bucket_id AND o.name COLLATE "C" < v_next_seek
                           AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                           AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                           AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                           AND (delete_markers != 'only' OR o.is_delete_marker)
                         ORDER BY o.name COLLATE "C" DESC LIMIT 1)
                    ) sub ORDER BY sub.name COLLATE "C" DESC LIMIT 1;
                END IF;
            END IF;
        ELSE
            -- Single-row mode is always noncurrent_versions='exclude'. Keep
            -- this predicate literal so generic plans use the current index.
            IF v_is_asc THEN
                IF v_next_seek_strict AND v_upper_bound IS NOT NULL THEN
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = _bucket_id
                      AND o.name COLLATE "C" > v_next_seek
                      AND o.name COLLATE "C" < v_upper_bound
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                      AND (delete_markers != 'only' OR o.is_delete_marker)
                    ORDER BY o.name COLLATE "C" ASC LIMIT 1;
                ELSIF v_next_seek_strict THEN
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = _bucket_id
                      AND o.name COLLATE "C" > v_next_seek
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                      AND (delete_markers != 'only' OR o.is_delete_marker)
                    ORDER BY o.name COLLATE "C" ASC LIMIT 1;
                ELSIF v_upper_bound IS NOT NULL THEN
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = _bucket_id
                      AND o.name COLLATE "C" >= v_next_seek
                      AND o.name COLLATE "C" < v_upper_bound
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                      AND (delete_markers != 'only' OR o.is_delete_marker)
                    ORDER BY o.name COLLATE "C" ASC LIMIT 1;
                ELSE
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = _bucket_id
                      AND o.name COLLATE "C" >= v_next_seek
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                      AND (delete_markers != 'only' OR o.is_delete_marker)
                    ORDER BY o.name COLLATE "C" ASC LIMIT 1;
                END IF;
            ELSE
                IF v_upper_bound IS NOT NULL THEN
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = _bucket_id
                      AND o.name COLLATE "C" < v_next_seek
                      AND o.name COLLATE "C" >= v_prefix
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                      AND (delete_markers != 'only' OR o.is_delete_marker)
                    ORDER BY o.name COLLATE "C" DESC LIMIT 1;
                ELSE
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = _bucket_id
                      AND o.name COLLATE "C" < v_next_seek
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                      AND (delete_markers != 'only' OR o.is_delete_marker)
                    ORDER BY o.name COLLATE "C" DESC LIMIT 1;
                END IF;
            END IF;
        END IF;

        EXIT WHEN v_peek_name IS NULL;

        -- STEP 2: Check if this is a FOLDER or FILE
        v_common_prefix := storage.get_common_prefix(v_peek_name, v_prefix, delimiter_param);

        IF v_common_prefix IS NOT NULL THEN
            -- FOLDER: Emit and skip to next folder (no heap access needed)
            name := v_common_prefix;
            id := NULL;
            updated_at := NULL;
            created_at := NULL;
            last_accessed_at := NULL;
            metadata := NULL;
            version := NULL;
            archived_at := NULL;
            is_delete_marker := NULL;
            is_versioned := NULL;
            RETURN NEXT;
            v_count := v_count + 1;

            -- Advance seek past the folder range
            IF v_is_asc THEN
                v_next_seek := left(v_common_prefix, -1)
                    || chr(ascii(right(v_common_prefix, 1)) + 1);
            ELSE
                v_next_seek := v_common_prefix;
            END IF;
            v_next_seek_at := NULL;
            v_next_seek_version := '';
            v_next_seek_strict := NOT v_is_asc;
        ELSE
            -- FILE: Batch fetch using DYNAMIC SQL (overhead amortized over many rows)
            -- For ASC: upper_bound is the exclusive upper limit (< condition)
            -- For DESC: prefix is the inclusive lower limit (>= condition)
            FOR v_current IN EXECUTE CASE WHEN v_next_seek_strict AND NOT v_multi_row THEN v_batch_query_strict ELSE v_batch_query END
                USING _bucket_id, v_next_seek,
                CASE WHEN v_is_asc THEN COALESCE(v_upper_bound, v_prefix) ELSE v_prefix END, v_file_batch_size, v_next_seek_at, v_next_seek_version,
                v_next_seek_strict
            LOOP
                v_common_prefix := storage.get_common_prefix(v_current.name, v_prefix, delimiter_param);

                IF v_common_prefix IS NOT NULL THEN
                    -- Hit a folder: exit batch, let peek handle it. Reset
                    -- strict mode too it may have been set by an earlier
                    -- row in this same batch (see the single-row ASC advance
                    -- below), and v_next_seek here is the folder-triggering
                    -- row's own name, which the next peek must find inclusively.
                    v_next_seek := CASE
                        WHEN v_is_asc THEN v_current.name
                        ELSE v_current.name || delimiter_param
                    END;
                    v_next_seek_at := NULL;
                    v_next_seek_version := '';
                    v_next_seek_strict := false;
                    EXIT;
                END IF;

                -- Emit file
                name := v_current.name;
                id := v_current.id;
                updated_at := v_current.updated_at;
                created_at := v_current.created_at;
                last_accessed_at := v_current.last_accessed_at;
                metadata := v_current.metadata;
                version := v_current.version;
                archived_at := v_current.archived_at;
                is_delete_marker := v_current.is_delete_marker;
                is_versioned := v_current.is_versioned;
                RETURN NEXT;
                v_count := v_count + 1;

                -- when v_multi_row, stay on this name and record its
                -- archived_at as the new tiebreak so remaining rows for the
                -- same key are picked up before moving to the next name
                IF v_multi_row THEN
                    v_next_seek := v_current.name;
                    v_next_seek_at := COALESCE(date_trunc('milliseconds', v_current.archived_at), 'infinity'::timestamptz);
                    v_next_seek_version := COALESCE(v_current.version, '');
                    v_next_seek_strict := false;
                ELSIF v_is_asc THEN
                    -- Appending the delimiter as a fake lexical successor
                    -- would skip a real key like `name || '!'` (or any
                    -- character sorting below the delimiter), which sorts
                    -- between `name` and `name || delimiter`. Track the real
                    -- name and mark the next comparison strict instead.
                    v_next_seek := v_current.name;
                    v_next_seek_strict := true;
                ELSE
                    v_next_seek := v_current.name;
                END IF;

                EXIT WHEN v_count >= max_keys;
            END LOOP;
        END IF;

        IF v_count = v_previous_count
           AND v_next_seek IS NOT DISTINCT FROM v_previous_seek
           AND v_next_seek_at IS NOT DISTINCT FROM v_previous_seek_at
           AND v_next_seek_version IS NOT DISTINCT FROM v_previous_seek_version THEN
            RAISE EXCEPTION 'storage.list_objects_with_delimiter made no progress at seek (%, %, %)',
                v_next_seek, v_next_seek_at, v_next_seek_version;
        END IF;
    END LOOP;
END;
$_$;


--
-- Name: operation(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.operation() RETURNS text
    LANGUAGE plpgsql STABLE
    AS $$
BEGIN
    RETURN current_setting('storage.operation', true);
END;
$$;


--
-- Name: protect_active_lifecycle_states(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.protect_active_lifecycle_states() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM storage.bucket_lifecycle_states
        WHERE bucket_id = OLD.id
          AND NOT (
              continuation IS NULL
              OR (continuation @> '{"continuationVersion": 1}' AND continuation #> '{batch,inFlight}' IS NULL)
          )
    ) THEN
        RAISE EXCEPTION 'update or delete on table "buckets" violates foreign key constraint "bucket_lifecycle_states_bucket_id_fkey" on table "bucket_lifecycle_states"'
            USING ERRCODE = 'foreign_key_violation',
                  DETAIL = format('Key (id)=(%s) is still referenced from table "bucket_lifecycle_states".', OLD.id),
                  SCHEMA = 'storage',
                  TABLE = 'bucket_lifecycle_states',
                  CONSTRAINT = 'bucket_lifecycle_states_bucket_id_fkey';
    END IF;
    RETURN OLD;
END;
$$;


--
-- Name: protect_bucket_control_columns(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.protect_bucket_control_columns() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'pg_catalog'
    AS $$
DECLARE
  configuration_changed boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.lifecycle_configuration IS NOT NULL
       OR NEW.lifecycle_configuration_generation IS NOT NULL THEN
      IF NOT pg_has_role(current_user, TG_ARGV[0], 'MEMBER') THEN
        RAISE EXCEPTION 'only members of the configured storage service role may insert lifecycle policy state'
          USING ERRCODE = '42501',
                HINT = format(
                  'Insert with both lifecycle columns NULL and configure lifecycle through the Storage API afterward, or insert as a member of %I.',
                  TG_ARGV[0]
                );
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  configuration_changed =
    OLD.lifecycle_configuration IS DISTINCT FROM NEW.lifecycle_configuration
    OR OLD.lifecycle_configuration_generation IS DISTINCT FROM NEW.lifecycle_configuration_generation;

  IF NOT configuration_changed THEN
    RETURN NEW;
  END IF;

  IF NEW.type IS DISTINCT FROM 'STANDARD' THEN
    RAISE EXCEPTION 'bucket versioning and lifecycle controls require a Standard bucket'
      USING ERRCODE = '0A000';
  END IF;

  IF NEW.lifecycle_configuration IS NULL
     AND NEW.lifecycle_configuration_generation IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.lifecycle_configuration IS NULL
     OR NEW.lifecycle_configuration_generation IS NULL
     OR OLD.lifecycle_configuration IS NOT DISTINCT FROM NEW.lifecycle_configuration
     OR OLD.lifecycle_configuration_generation IS NOT DISTINCT FROM NEW.lifecycle_configuration_generation THEN
    RAISE EXCEPTION 'a changed lifecycle policy requires a new non-null generation'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: protect_delete(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.protect_delete() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    -- Check if storage.allow_delete_query is set to 'true'
    IF COALESCE(current_setting('storage.allow_delete_query', true), 'false') != 'true' THEN
        RAISE EXCEPTION 'Direct deletion from storage tables is not allowed. Use the Storage API instead.'
            USING HINT = 'This prevents accidental data loss from orphaned objects.',
                  ERRCODE = '42501';
    END IF;
    RETURN NULL;
END;
$$;


--
-- Name: reconcile_lifecycle_state(text, boolean); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.reconcile_lifecycle_state(target_bucket_id text, policy_changed boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
DECLARE
    bucket storage.buckets%ROWTYPE;
    active boolean;
    idle boolean;
    state_generation uuid;
BEGIN
    SELECT * INTO bucket FROM storage.buckets WHERE id = target_bucket_id FOR NO KEY UPDATE;
    IF NOT FOUND THEN
        RETURN;
    END IF;

    SELECT continuation IS NULL OR (
               continuation @> '{"continuationVersion": 1}'
               AND continuation #> '{batch,inFlight}' IS NULL
           ), generation
    INTO idle, state_generation
    FROM storage.bucket_lifecycle_states
    WHERE bucket_id = target_bucket_id
    FOR UPDATE;

    IF bucket.lifecycle_configuration IS NULL THEN
        DELETE FROM storage.bucket_lifecycle_states
        WHERE bucket_id = target_bucket_id
          AND idle IS TRUE;

        UPDATE storage.bucket_lifecycle_states
        SET next_run_at = clock_timestamp(), updated_at = clock_timestamp()
        WHERE bucket_id = target_bucket_id
          AND idle IS NOT TRUE;
        RETURN;
    END IF;

    active := bucket.versioning_status <> 'DISABLED'
        AND bucket.lifecycle_configuration @> '{"rules":[{"status":"Enabled"}]}'::jsonb;

    -- The state row records the generation it was reconciled with so callers need not detect
    -- policy changes. Rows without a recorded generation keep their work.
    policy_changed := policy_changed OR (
        state_generation IS NOT NULL AND state_generation <> bucket.lifecycle_configuration_generation
    );

    INSERT INTO storage.bucket_lifecycle_states AS state (bucket_id, generation, next_run_at)
    VALUES (bucket.id, bucket.lifecycle_configuration_generation, CASE WHEN active THEN clock_timestamp() END)
    ON CONFLICT (bucket_id) DO UPDATE
    SET next_run_at = CASE
            WHEN policy_changed THEN
                CASE WHEN active OR idle IS NOT TRUE THEN clock_timestamp() END
            ELSE EXCLUDED.next_run_at
        END,
        generation = EXCLUDED.generation,
        claim_id = CASE WHEN policy_changed AND idle IS TRUE
                        THEN NULL ELSE state.claim_id END,
        claim_until = CASE WHEN policy_changed AND idle IS TRUE
                           THEN NULL ELSE state.claim_until END,
        continuation = CASE WHEN policy_changed AND idle IS TRUE
                            THEN NULL ELSE state.continuation END,
        failure_count = CASE WHEN policy_changed AND idle IS TRUE
                             THEN 0 ELSE state.failure_count END,
        last_error = CASE WHEN policy_changed AND idle IS TRUE
                          THEN NULL ELSE state.last_error END,
        updated_at = clock_timestamp()
    WHERE policy_changed OR (state.next_run_at IS NULL AND EXCLUDED.next_run_at IS NOT NULL);
END;
$$;


--
-- Name: search(text, text, integer, integer, integer, text, text, text, text, text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.search(prefix text, bucketname text, limits integer DEFAULT 100, levels integer DEFAULT 1, offsets integer DEFAULT 0, search text DEFAULT ''::text, sortcolumn text DEFAULT 'name'::text, sortorder text DEFAULT 'asc'::text, noncurrent_versions text DEFAULT 'exclude'::text, delete_markers text DEFAULT 'exclude'::text) RETURNS TABLE(name text, id uuid, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb, version text, archived_at timestamp with time zone, is_delete_marker boolean, is_versioned boolean)
    LANGUAGE plpgsql STABLE
    AS $_$
DECLARE
    v_peek_name TEXT;
    v_current RECORD;
    v_common_prefix TEXT;
    v_delimiter CONSTANT TEXT := '/';

    -- Configuration
    v_limit INT;
    v_prefix TEXT;
    v_prefix_lower TEXT;
    v_prefix_len INT;
    v_prefix_start INT;
    v_combined_levels INT;
    v_is_asc BOOLEAN;
    v_order_by TEXT;
    v_sort_order TEXT;
    v_upper_bound TEXT;
    v_file_batch_size INT;
    v_version_filter TEXT;
    v_multi_row BOOLEAN;

    -- Dynamic SQL for batch query only
    v_batch_query TEXT;
    v_delete_marker_peek_query TEXT;
    v_delete_marker_peek_query_strict TEXT;

    -- Seek state
    v_next_seek TEXT;
    v_next_seek_at TIMESTAMPTZ;
    v_next_seek_version TEXT;
    v_next_seek_strict BOOLEAN := false;
    v_count INT := 0;
    v_skipped INT := 0;
    v_previous_seek TEXT;
    v_previous_seek_at TIMESTAMPTZ;
    v_previous_seek_version TEXT;
    v_previous_count INT;
    v_previous_skipped INT;
BEGIN
    -- ========================================================================
    -- INITIALIZATION
    -- ========================================================================
    v_limit := LEAST(coalesce(limits, 100), 1500);
    v_prefix := coalesce(prefix, '') || coalesce(search, '');
    v_prefix_lower := lower(v_prefix);
    v_prefix_len := length(coalesce(prefix, ''));
    v_prefix_start := coalesce(array_length(string_to_array(coalesce(prefix, ''), v_delimiter), 1), 1);
    v_combined_levels := coalesce(array_length(string_to_array(v_prefix, v_delimiter), 1), 1);
    v_is_asc := lower(coalesce(sortorder, 'asc')) = 'asc';
    v_file_batch_size := LEAST(GREATEST(v_limit * 2, 100), 1000);
    v_next_seek_at := NULL;
    v_next_seek_version := '';

    -- COALESCE first: NULL NOT IN (...) evaluates to NULL (not TRUE), so a
    -- bare NOT IN check silently leaves an explicit NULL argument unreset.
    noncurrent_versions := COALESCE(noncurrent_versions, 'exclude');
    delete_markers := COALESCE(delete_markers, 'exclude');
    IF noncurrent_versions NOT IN ('exclude', 'only', 'include') THEN
        noncurrent_versions := 'exclude';
    END IF;
    IF delete_markers NOT IN ('exclude', 'only', 'include') THEN
        delete_markers := 'exclude';
    END IF;

    v_multi_row := noncurrent_versions IN ('only', 'include');

    v_version_filter := '';
    IF noncurrent_versions = 'exclude' THEN
        v_version_filter := v_version_filter || ' AND o.archived_at IS NULL';
    ELSIF noncurrent_versions = 'only' THEN
        v_version_filter := v_version_filter || ' AND o.archived_at IS NOT NULL';
    END IF;
    IF delete_markers = 'exclude' THEN
        v_version_filter := v_version_filter || ' AND NOT o.is_delete_marker';
    ELSIF delete_markers = 'only' THEN
        v_version_filter := v_version_filter || ' AND o.is_delete_marker';
    END IF;

    -- Validate sort column
    CASE lower(coalesce(sortcolumn, 'name'))
        WHEN 'name' THEN v_order_by := 'name';
        WHEN 'updated_at' THEN v_order_by := 'updated_at';
        WHEN 'created_at' THEN v_order_by := 'created_at';
        WHEN 'last_accessed_at' THEN v_order_by := 'last_accessed_at';
        ELSE v_order_by := 'name';
    END CASE;

    v_sort_order := CASE WHEN v_is_asc THEN 'asc' ELSE 'desc' END;

    -- ========================================================================
    -- NON-NAME SORTING: Use path_tokens approach
    -- ========================================================================
    IF v_order_by != 'name' THEN
        RETURN QUERY EXECUTE format(
            $sql$
            WITH folders AS (
                SELECT array_to_string(path_tokens[$1:$2], '/') AS folder
                FROM storage.objects
                WHERE objects.name ILIKE $3 || '%%'
                  AND bucket_id = $4
                  AND array_length(objects.path_tokens, 1) <> $2
                  AND ($7 != 'exclude' OR objects.archived_at IS NULL)
                  AND ($7 != 'only' OR objects.archived_at IS NOT NULL)
                  AND ($8 != 'exclude' OR NOT objects.is_delete_marker)
                  AND ($8 != 'only' OR objects.is_delete_marker)
                GROUP BY folder
                ORDER BY folder %s
            )
            (SELECT folder AS "name",
                   NULL::uuid AS id,
                   NULL::timestamptz AS updated_at,
                   NULL::timestamptz AS created_at,
                   NULL::timestamptz AS last_accessed_at,
                   NULL::jsonb AS metadata,
                   NULL::text AS version,
                   NULL::timestamptz AS archived_at,
                   NULL::boolean AS is_delete_marker,
                   NULL::boolean AS is_versioned FROM folders)
            UNION ALL
            (SELECT array_to_string(path_tokens[$1:$2], '/') AS "name",
                   id, updated_at, created_at, last_accessed_at, metadata,
                   version, archived_at, is_delete_marker, is_versioned
             FROM storage.objects
             WHERE objects.name ILIKE $3 || '%%'
               AND bucket_id = $4
               AND array_length(objects.path_tokens, 1) = $2
               AND ($7 != 'exclude' OR objects.archived_at IS NULL)
               AND ($7 != 'only' OR objects.archived_at IS NOT NULL)
               AND ($8 != 'exclude' OR NOT objects.is_delete_marker)
               AND ($8 != 'only' OR objects.is_delete_marker)
             -- name, then version, as tiebreaks so two versions of the same
             -- key tying on the sort column still sort deterministically
             ORDER BY %I %s, name COLLATE "C" %s, COALESCE(version, '') %s)
            LIMIT $5 OFFSET $6
            $sql$, v_sort_order, v_order_by, v_sort_order, v_sort_order, v_sort_order
        ) USING v_prefix_start, v_combined_levels, v_prefix, bucketname, v_limit, offsets, noncurrent_versions, delete_markers;
        RETURN;
    END IF;

    -- ========================================================================
    -- NAME SORTING: Hybrid skip-scan with batch optimization
    -- ========================================================================

    -- Calculate upper bound for prefix filtering
    IF v_prefix_lower = '' THEN
        v_upper_bound := NULL;
    ELSIF right(v_prefix_lower, 1) = v_delimiter THEN
        v_upper_bound := left(v_prefix_lower, -1) || chr(ascii(v_delimiter) + 1);
    ELSE
        v_upper_bound := left(v_prefix_lower, -1) || chr(ascii(right(v_prefix_lower, 1)) + 1);
    END IF;

    -- Build a resume-safe batch query. The exact-name branch returns remaining
    -- versions after the current (archived_at, version) boundary; the strict
    -- name branch returns subsequent keys. UNION ALL keeps both predicates
    -- independently indexable.
    IF v_is_asc THEN
        IF v_upper_bound IS NOT NULL THEN
            v_batch_query := 'SELECT * FROM (' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" = $2 AND ($5::timestamptz IS NULL OR COALESCE(o.archived_at, ''infinity''::timestamptz) < $5 OR (COALESCE(o.archived_at, ''infinity''::timestamptz) = $5 AND COALESCE(o.version, '''') > $6))' ||
                v_version_filter || ' ORDER BY COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4) UNION ALL ' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" > $2 AND lower(o.name) COLLATE "C" < $3' || v_version_filter ||
                ' ORDER BY lower(o.name) COLLATE "C" ASC, COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4)' ||
                ') sub ORDER BY lower(sub.name) COLLATE "C" ASC, COALESCE(sub.archived_at, ''infinity''::timestamptz) DESC, COALESCE(sub.version, '''') ASC LIMIT $4';
        ELSE
            v_batch_query := 'SELECT * FROM (' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" = $2 AND ($5::timestamptz IS NULL OR COALESCE(o.archived_at, ''infinity''::timestamptz) < $5 OR (COALESCE(o.archived_at, ''infinity''::timestamptz) = $5 AND COALESCE(o.version, '''') > $6))' ||
                v_version_filter || ' ORDER BY COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4) UNION ALL ' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" > $2' || v_version_filter ||
                ' ORDER BY lower(o.name) COLLATE "C" ASC, COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4)' ||
                ') sub ORDER BY lower(sub.name) COLLATE "C" ASC, COALESCE(sub.archived_at, ''infinity''::timestamptz) DESC, COALESCE(sub.version, '''') ASC LIMIT $4';
        END IF;
    ELSE
        IF v_upper_bound IS NOT NULL THEN
            v_batch_query := 'SELECT * FROM (' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" = $2 AND ($5::timestamptz IS NULL OR COALESCE(o.archived_at, ''infinity''::timestamptz) < $5 OR (COALESCE(o.archived_at, ''infinity''::timestamptz) = $5 AND COALESCE(o.version, '''') > $6))' ||
                v_version_filter || ' ORDER BY COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4) UNION ALL ' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" < $2 AND lower(o.name) COLLATE "C" >= $3' || v_version_filter ||
                ' ORDER BY lower(o.name) COLLATE "C" DESC, COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4)' ||
                ') sub ORDER BY lower(sub.name) COLLATE "C" DESC, COALESCE(sub.archived_at, ''infinity''::timestamptz) DESC, COALESCE(sub.version, '''') ASC LIMIT $4';
        ELSE
            v_batch_query := 'SELECT * FROM (' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" = $2 AND ($5::timestamptz IS NULL OR COALESCE(o.archived_at, ''infinity''::timestamptz) < $5 OR (COALESCE(o.archived_at, ''infinity''::timestamptz) = $5 AND COALESCE(o.version, '''') > $6))' ||
                v_version_filter || ' ORDER BY COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4) UNION ALL ' ||
                '(SELECT o.name, o.id, o.updated_at, o.created_at, o.last_accessed_at, o.metadata, o.version, o.archived_at, o.is_delete_marker, o.is_versioned FROM storage.objects o ' ||
                'WHERE o.bucket_id = $1 AND lower(o.name) COLLATE "C" < $2' || v_version_filter ||
                ' ORDER BY lower(o.name) COLLATE "C" DESC, COALESCE(o.archived_at, ''infinity''::timestamptz) DESC, COALESCE(o.version, '''') ASC LIMIT $4)' ||
                ') sub ORDER BY lower(sub.name) COLLATE "C" DESC, COALESCE(sub.archived_at, ''infinity''::timestamptz) DESC, COALESCE(sub.version, '''') ASC LIMIT $4';
        END IF;
    END IF;

    -- Keep the delete-marker predicate literal so the cached generic
    -- plan can use idx_objects_delete_markers during the main-loop peek.
    IF delete_markers = 'only' THEN
        IF v_multi_row THEN
            v_delete_marker_peek_query :=
                'SELECT marker_page.name FROM (' || v_batch_query || ') marker_page LIMIT 1';
        ELSIF v_is_asc THEN
            -- Two separate literal query strings, not one gated by a bound
            -- boolean: folding "$n AND op1 OR NOT $n AND op2" into a single
            -- query defeats the generic plan's ability to push either
            -- comparison into the index. Branching in PL/pgSQL control flow
            -- instead keeps each query's index condition intact.
            v_delete_marker_peek_query :=
                'SELECT o.name FROM storage.objects o WHERE o.bucket_id = $1 ' ||
                'AND lower(o.name) COLLATE "C" >= $2' ||
                CASE WHEN v_upper_bound IS NOT NULL
                    THEN ' AND lower(o.name) COLLATE "C" < $3'
                    ELSE ''
                END ||
                v_version_filter ||
                ' ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1';
            -- Strict variant: used once the single-row ASC batch advance
            -- (below) has left v_next_seek pointing at the last row already
            -- emitted, so a plain >= would re-match it forever.
            v_delete_marker_peek_query_strict :=
                'SELECT o.name FROM storage.objects o WHERE o.bucket_id = $1 ' ||
                'AND lower(o.name) COLLATE "C" > $2' ||
                CASE WHEN v_upper_bound IS NOT NULL
                    THEN ' AND lower(o.name) COLLATE "C" < $3'
                    ELSE ''
                END ||
                v_version_filter ||
                ' ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1';
        ELSE
            v_delete_marker_peek_query :=
                'SELECT o.name FROM storage.objects o WHERE o.bucket_id = $1 ' ||
                'AND lower(o.name) COLLATE "C" < $2' ||
                CASE WHEN v_upper_bound IS NOT NULL
                    THEN ' AND lower(o.name) COLLATE "C" >= $3'
                    ELSE ''
                END ||
                v_version_filter ||
                ' ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1';
        END IF;
    END IF;

    -- Initialize seek position
    IF v_is_asc THEN
        v_next_seek := v_prefix_lower;
    ELSE
        -- DESC performs one specialized initial seek so partial current-version
        -- and delete-marker indexes remain available.
        EXECUTE format(
            'SELECT o.name FROM storage.objects o WHERE o.bucket_id = $1%s%s ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1',
            CASE WHEN v_upper_bound IS NOT NULL
                THEN ' AND lower(o.name) COLLATE "C" >= $2 AND lower(o.name) COLLATE "C" < $3'
                ELSE ''
            END,
            v_version_filter
        )
        INTO v_peek_name
        USING bucketname, v_prefix_lower, v_upper_bound;

        IF v_peek_name IS NOT NULL THEN
            v_next_seek := lower(v_peek_name) || v_delimiter;
        ELSE
            RETURN;
        END IF;
    END IF;

    -- ========================================================================
    -- MAIN LOOP: Hybrid peek-then-batch algorithm
    -- Uses STATIC SQL for peek (hot path) and DYNAMIC SQL for batch and
    -- the delete-marker-only path
    -- ========================================================================
    LOOP
        EXIT WHEN v_count >= v_limit;

        v_previous_seek := v_next_seek;
        v_previous_seek_at := v_next_seek_at;
        v_previous_seek_version := v_next_seek_version;
        v_previous_count := v_count;
        v_previous_skipped := v_skipped;

        -- STEP 1: PEEK
        v_peek_name := NULL;
        IF delete_markers = 'only' THEN
            EXECUTE CASE WHEN v_next_seek_strict
                THEN v_delete_marker_peek_query_strict
                ELSE v_delete_marker_peek_query
            END
                INTO v_peek_name
                USING bucketname, v_next_seek,
                    CASE WHEN v_is_asc THEN COALESCE(v_upper_bound, v_prefix_lower) ELSE v_prefix_lower END,
                    1, v_next_seek_at, v_next_seek_version;
        ELSIF v_multi_row AND v_next_seek_at IS NOT NULL THEN
            SELECT o.name INTO v_peek_name
            FROM storage.objects o
            WHERE o.bucket_id = bucketname
              AND lower(o.name) COLLATE "C" = v_next_seek
              AND (COALESCE(o.archived_at, 'infinity'::timestamptz) < v_next_seek_at
                   OR (COALESCE(o.archived_at, 'infinity'::timestamptz) = v_next_seek_at
                       AND COALESCE(o.version, '') > v_next_seek_version))
              AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
              AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
              AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
              AND (delete_markers != 'only' OR o.is_delete_marker)
            ORDER BY COALESCE(o.archived_at, 'infinity'::timestamptz) DESC,
                     COALESCE(o.version, '') ASC
            LIMIT 1;

            -- The current key is exhausted. Clear its version boundary and
            -- make the following ASC name peek strict. Appending '/' is not a
            -- valid lexical successor because keys ending in characters such
            -- as '!' sort between the exhausted name and name || '/'.
            IF v_peek_name IS NULL THEN
                IF v_is_asc THEN
                    v_next_seek_strict := true;
                END IF;
                v_next_seek_at := NULL;
                v_next_seek_version := '';
            END IF;
        END IF;

        -- Single-row mode is always noncurrent_versions='exclude'. Keep the
        -- current-row predicate literal so generic plans use the current index.
        IF delete_markers != 'only' AND v_peek_name IS NULL AND NOT v_multi_row THEN
            IF v_is_asc THEN
                IF v_next_seek_strict AND v_upper_bound IS NOT NULL THEN
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" > v_next_seek AND lower(o.name) COLLATE "C" < v_upper_bound
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                    ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
                ELSIF v_next_seek_strict THEN
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" > v_next_seek
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                    ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
                ELSIF v_upper_bound IS NOT NULL THEN
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_next_seek AND lower(o.name) COLLATE "C" < v_upper_bound
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                    ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
                ELSE
                    SELECT o.name INTO v_peek_name FROM storage.objects o
                    WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_next_seek
                      AND o.archived_at IS NULL
                      AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                    ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
                END IF;
            ELSIF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" < v_next_seek AND lower(o.name) COLLATE "C" >= v_prefix_lower
                  AND o.archived_at IS NULL
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
            ELSE
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" < v_next_seek
                  AND o.archived_at IS NULL
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
            END IF;
        ELSIF delete_markers != 'only' AND v_peek_name IS NULL AND v_is_asc THEN
            IF v_next_seek_strict AND v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" > v_next_seek AND lower(o.name) COLLATE "C" < v_upper_bound
                  AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                  AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                  AND (delete_markers != 'only' OR o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
            ELSIF v_next_seek_strict THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" > v_next_seek
                  AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                  AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                  AND (delete_markers != 'only' OR o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
            ELSIF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_next_seek AND lower(o.name) COLLATE "C" < v_upper_bound
                  AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                  AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                  AND (delete_markers != 'only' OR o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
            ELSE
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" >= v_next_seek
                  AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                  AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                  AND (delete_markers != 'only' OR o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" ASC LIMIT 1;
            END IF;
        ELSIF delete_markers != 'only' AND v_peek_name IS NULL THEN
            IF v_upper_bound IS NOT NULL THEN
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" < v_next_seek AND lower(o.name) COLLATE "C" >= v_prefix_lower
                  AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                  AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                  AND (delete_markers != 'only' OR o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
            ELSE
                SELECT o.name INTO v_peek_name FROM storage.objects o
                WHERE o.bucket_id = bucketname AND lower(o.name) COLLATE "C" < v_next_seek
                  AND (noncurrent_versions != 'exclude' OR o.archived_at IS NULL)
                  AND (noncurrent_versions != 'only' OR o.archived_at IS NOT NULL)
                  AND (delete_markers != 'exclude' OR NOT o.is_delete_marker)
                  AND (delete_markers != 'only' OR o.is_delete_marker)
                ORDER BY lower(o.name) COLLATE "C" DESC LIMIT 1;
            END IF;
        END IF;

        EXIT WHEN v_peek_name IS NULL;

        -- If the peek landed on a different key than we were tracking, any
        -- version boundary belongs to the OLD key and must not leak into the
        -- new one - e.g. the deleteMarkers='only' peek doesn't know or care
        -- whether it's continuing the same key or jumping to a new one, so
        -- it never clears these itself.
        IF lower(v_peek_name) IS DISTINCT FROM v_next_seek THEN
            v_next_seek_at := NULL;
            v_next_seek_version := '';
        END IF;

        -- The peek is authoritative for the next key to process. This is
        -- especially important after exhausting a multi-version key: the
        -- version boundary has been cleared, so executing the batch against
        -- a stale v_next_seek would replay every version of that old key.
        v_next_seek := lower(v_peek_name);
        v_next_seek_strict := false;

        -- STEP 2: Check if this is a FOLDER or FILE
        v_common_prefix := storage.get_common_prefix(lower(v_peek_name), v_prefix_lower, v_delimiter);

        IF v_common_prefix IS NOT NULL THEN
            -- FOLDER: Handle offset, emit if needed, skip to next folder
            IF v_skipped < offsets THEN
                v_skipped := v_skipped + 1;
            ELSE
                name := substring(rtrim(storage.get_common_prefix(v_peek_name, v_prefix, v_delimiter), v_delimiter) from v_prefix_len + 1);
                id := NULL;
                updated_at := NULL;
                created_at := NULL;
                last_accessed_at := NULL;
                metadata := NULL;
                version := NULL;
                archived_at := NULL;
                is_delete_marker := NULL;
                is_versioned := NULL;
                RETURN NEXT;
                v_count := v_count + 1;
            END IF;

            -- Advance seek past the folder range
            IF v_is_asc THEN
                v_next_seek := lower(left(v_common_prefix, -1)) || chr(ascii(v_delimiter) + 1);
            ELSE
                v_next_seek := lower(v_common_prefix);
            END IF;
            v_next_seek_at := NULL;
            v_next_seek_version := '';
        ELSE
            -- FILE: Batch fetch using DYNAMIC SQL (overhead amortized over many rows)
            -- For ASC: upper_bound is the exclusive upper limit (< condition)
            -- For DESC: prefix_lower is the inclusive lower limit (>= condition)
            FOR v_current IN EXECUTE v_batch_query
                USING bucketname, v_next_seek,
                    CASE WHEN v_is_asc THEN COALESCE(v_upper_bound, v_prefix_lower) ELSE v_prefix_lower END, v_file_batch_size,
                    v_next_seek_at, v_next_seek_version
            LOOP
                v_common_prefix := storage.get_common_prefix(lower(v_current.name), v_prefix_lower, v_delimiter);

                IF v_common_prefix IS NOT NULL THEN
                    -- Hit a folder: exit batch, let peek handle it. Reset
                    -- strict mode too - it may have been set by an earlier
                    -- row in this same batch (see the single-row ASC advance
                    -- below), and v_next_seek here is the folder-triggering
                    -- row's own name, which the next peek must find inclusively.
                    v_next_seek := CASE
                        WHEN v_is_asc THEN lower(v_current.name)
                        ELSE lower(v_current.name) || v_delimiter
                    END;
                    v_next_seek_at := NULL;
                    v_next_seek_version := '';
                    v_next_seek_strict := false;
                    EXIT;
                END IF;

                -- Handle offset skipping
                IF v_skipped < offsets THEN
                    v_skipped := v_skipped + 1;
                ELSE
                    -- Emit file
                    name := substring(v_current.name from v_prefix_len + 1);
                    id := v_current.id;
                    updated_at := v_current.updated_at;
                    created_at := v_current.created_at;
                    last_accessed_at := v_current.last_accessed_at;
                    metadata := v_current.metadata;
                    version := v_current.version;
                    archived_at := v_current.archived_at;
                    is_delete_marker := v_current.is_delete_marker;
                    is_versioned := v_current.is_versioned;
                    RETURN NEXT;
                    v_count := v_count + 1;
                END IF;

                -- Multi-row mode must remain on this key until all of its
                -- versions have crossed the internal batch boundary.
                IF v_multi_row THEN
                    v_next_seek := lower(v_current.name);
                    v_next_seek_at := COALESCE(v_current.archived_at, 'infinity'::timestamptz);
                    v_next_seek_version := COALESCE(v_current.version, '');
                ELSIF v_is_asc THEN
                    -- Appending the delimiter as a fake lexical successor would
                    -- skip a real key like `name || '!'` (or any character
                    -- sorting below the delimiter), which sorts between `name`
                    -- and `name || delimiter`. Track the real name and mark the
                    -- next comparison strict instead - same fix as the
                    -- exhausted-key case above.
                    v_next_seek := lower(v_current.name);
                    v_next_seek_strict := true;
                ELSE
                    v_next_seek := lower(v_current.name);
                END IF;

                EXIT WHEN v_count >= v_limit;
            END LOOP;
        END IF;

        IF v_count = v_previous_count
           AND v_skipped = v_previous_skipped
           AND v_next_seek IS NOT DISTINCT FROM v_previous_seek
           AND v_next_seek_at IS NOT DISTINCT FROM v_previous_seek_at
           AND v_next_seek_version IS NOT DISTINCT FROM v_previous_seek_version THEN
            RAISE EXCEPTION 'storage.search made no progress at seek (%, %, %)',
                v_next_seek, v_next_seek_at, v_next_seek_version;
        END IF;
    END LOOP;
END;
$_$;


--
-- Name: search_by_timestamp(text, text, integer, integer, text, text, text, text, text, text, text); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.search_by_timestamp(p_prefix text, p_bucket_id text, p_limit integer, p_level integer, p_start_after text, p_sort_order text, p_sort_column text, p_sort_column_after text, noncurrent_versions text DEFAULT 'exclude'::text, delete_markers text DEFAULT 'exclude'::text, p_start_after_version text DEFAULT ''::text) RETURNS TABLE(key text, name text, id uuid, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb, version text, archived_at timestamp with time zone, is_delete_marker boolean, is_versioned boolean)
    LANGUAGE plpgsql STABLE
    AS $_$
DECLARE
    v_cursor_op text;
    v_query text;
    v_prefix text;
    v_prefix_pattern text;
    v_sort_order text;
    v_sort_column text;
    v_version_tiebreak text;
BEGIN
    v_prefix := coalesce(p_prefix, '');
    -- Keep the raw prefix for common-prefix calculations and escape only LIKE metacharacters.
    v_prefix_pattern := replace(v_prefix, chr(92), chr(92) || chr(92));
    v_prefix_pattern := replace(v_prefix_pattern, '%', chr(92) || '%');
    v_prefix_pattern := replace(v_prefix_pattern, '_', chr(92) || '_');

    -- COALESCE first: NULL NOT IN (...) evaluates to NULL (not TRUE), so a
    -- bare NOT IN check silently leaves an explicit NULL argument unreset.
    noncurrent_versions := COALESCE(noncurrent_versions, 'exclude');
    delete_markers := COALESCE(delete_markers, 'exclude');
    IF noncurrent_versions NOT IN ('exclude', 'only', 'include') THEN
        noncurrent_versions := 'exclude';
    END IF;
    IF delete_markers NOT IN ('exclude', 'only', 'include') THEN
        delete_markers := 'exclude';
    END IF;

    -- $9 is only populated in multi-row mode; it's always '' otherwise, so
    -- only use each row's real version as a tiebreak in multi-row mode.
    v_version_tiebreak := CASE WHEN noncurrent_versions IN ('only', 'include') THEN 'COALESCE(version, '''')' ELSE '''''' END;

    -- Defense-in-depth: this function is independently reachable and must
    -- not trust p_sort_order/p_sort_column to already be validated by a
    -- caller. Normalize to the same strict allow-list storage.search_v2
    -- uses before interpolating anything into dynamic SQL below.
    v_sort_order := lower(coalesce(p_sort_order, 'asc'));
    IF v_sort_order NOT IN ('asc', 'desc') THEN
        v_sort_order := 'asc';
    END IF;

    v_sort_column := lower(coalesce(p_sort_column, 'updated_at'));
    IF v_sort_column NOT IN ('updated_at', 'created_at') THEN
        v_sort_column := 'updated_at';
    END IF;

    IF v_sort_order = 'asc' THEN
        v_cursor_op := '>';
    ELSE
        v_cursor_op := '<';
    END IF;

    v_query := format($sql$
        WITH raw_objects AS (
            SELECT
                o.name AS obj_name,
                o.id AS obj_id,
                o.updated_at AS obj_updated_at,
                o.created_at AS obj_created_at,
                o.last_accessed_at AS obj_last_accessed_at,
                o.metadata AS obj_metadata,
                o.version AS obj_version,
                o.archived_at AS obj_archived_at,
                o.is_delete_marker AS obj_is_delete_marker,
                o.is_versioned AS obj_is_versioned,
                storage.get_common_prefix(o.name, $1, '/') AS common_prefix
            FROM storage.objects o
            WHERE o.bucket_id = $2
              AND o.name COLLATE "C" LIKE $10 || '%%'
              AND ($7 != 'exclude' OR o.archived_at IS NULL)
              AND ($7 != 'only' OR o.archived_at IS NOT NULL)
              AND ($8 != 'exclude' OR NOT o.is_delete_marker)
              AND ($8 != 'only' OR o.is_delete_marker)
        ),
        -- Aggregate common prefixes (folders)
        -- Both created_at and updated_at use MIN(obj_created_at) to match the old prefixes table behavior
        aggregated_prefixes AS (
            SELECT
                common_prefix AS name,
                NULL::uuid AS id,
                MIN(obj_created_at) AS updated_at,
                MIN(obj_created_at) AS created_at,
                NULL::timestamptz AS last_accessed_at,
                NULL::jsonb AS metadata,
                NULL::text AS version,
                NULL::timestamptz AS archived_at,
                NULL::boolean AS is_delete_marker,
                NULL::boolean AS is_versioned,
                TRUE AS is_prefix
            FROM raw_objects
            WHERE common_prefix IS NOT NULL
            GROUP BY common_prefix
        ),
        leaf_objects AS (
            SELECT
                obj_name AS name,
                obj_id AS id,
                obj_updated_at AS updated_at,
                obj_created_at AS created_at,
                obj_last_accessed_at AS last_accessed_at,
                obj_metadata AS metadata,
                obj_version AS version,
                obj_archived_at AS archived_at,
                obj_is_delete_marker AS is_delete_marker,
                obj_is_versioned AS is_versioned,
                FALSE AS is_prefix
            FROM raw_objects
            WHERE common_prefix IS NULL
        ),
        combined AS (
            SELECT * FROM aggregated_prefixes
            UNION ALL
            SELECT * FROM leaf_objects
        ),
        filtered AS (
            SELECT *
            FROM combined
            WHERE (
                $5 = ''
                OR ROW(
                    COALESCE(date_trunc('milliseconds', %I), 'epoch'::timestamptz),
                    name COLLATE "C",
                    %s
                ) %s ROW(
                    -- truncated the same way as the stored value above
                    date_trunc('milliseconds', COALESCE(NULLIF($6, '')::timestamptz, 'epoch'::timestamptz)),
                    $5,
                    $9
                )
            )
        )
        SELECT
            split_part(name, '/', $3) AS key,
            name,
            id,
            updated_at,
            created_at,
            last_accessed_at,
            metadata,
            version,
            archived_at,
            is_delete_marker,
            is_versioned
        FROM filtered
        ORDER BY
            COALESCE(date_trunc('milliseconds', %I), 'epoch'::timestamptz) %s,
            name COLLATE "C" %s,
            COALESCE(version, '') %s
        LIMIT $4
    $sql$,
        v_sort_column,
        v_version_tiebreak,
        v_cursor_op,
        v_sort_column,
        v_sort_order,
        v_sort_order,
        v_sort_order
    );

    -- version is the third tiebreak component for two versions of the same
    -- key tying on both timestamp and name (see filtered CTE / ORDER BY above)
    RETURN QUERY EXECUTE v_query
    USING v_prefix, p_bucket_id, p_level, p_limit, p_start_after, p_sort_column_after, noncurrent_versions, delete_markers, coalesce(p_start_after_version, ''), v_prefix_pattern;
END;
$_$;


--
-- Name: search_v2(text, text, integer, integer, text, text, text, text, text, text, timestamp with time zone, text, boolean); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.search_v2(prefix text, bucket_name text, limits integer DEFAULT 100, levels integer DEFAULT 1, start_after text DEFAULT ''::text, sort_order text DEFAULT 'asc'::text, sort_column text DEFAULT 'name'::text, sort_column_after text DEFAULT ''::text, noncurrent_versions text DEFAULT 'exclude'::text, delete_markers text DEFAULT 'exclude'::text, start_after_archived_at timestamp with time zone DEFAULT NULL::timestamp with time zone, start_after_version text DEFAULT ''::text, start_after_is_continuation boolean DEFAULT false) RETURNS TABLE(key text, name text, id uuid, updated_at timestamp with time zone, created_at timestamp with time zone, last_accessed_at timestamp with time zone, metadata jsonb, version text, archived_at timestamp with time zone, is_delete_marker boolean, is_versioned boolean)
    LANGUAGE plpgsql STABLE
    AS $$
DECLARE
    v_sort_col text;
    v_sort_ord text;
    v_limit int;
BEGIN
    -- Cap limit to maximum of 1500 records
    v_limit := LEAST(coalesce(limits, 100), 1500);

    -- Validate and normalize sort_order
    v_sort_ord := lower(coalesce(sort_order, 'asc'));
    IF v_sort_ord NOT IN ('asc', 'desc') THEN
        v_sort_ord := 'asc';
    END IF;

    -- Validate and normalize sort_column
    v_sort_col := lower(coalesce(sort_column, 'name'));
    IF v_sort_col NOT IN ('name', 'updated_at', 'created_at') THEN
        v_sort_col := 'name';
    END IF;

    -- Route to appropriate implementation
    IF v_sort_col = 'name' THEN
        -- Use list_objects_with_delimiter for name sorting (most efficient: O(k * log n))
        RETURN QUERY
        SELECT
            split_part(l.name, '/', levels) AS key,
            l.name AS name,
            l.id,
            l.updated_at,
            l.created_at,
            l.last_accessed_at,
            l.metadata,
            l.version,
            l.archived_at,
            l.is_delete_marker,
            l.is_versioned
        FROM storage.list_objects_with_delimiter(
            bucket_name,
            coalesce(prefix, ''),
            '/',
            v_limit,
            CASE WHEN start_after_is_continuation THEN '' ELSE start_after END,
            CASE WHEN start_after_is_continuation THEN start_after ELSE '' END,
            v_sort_ord,
            noncurrent_versions,
            delete_markers,
            start_after_archived_at,
            start_after_version
        ) l;
    ELSE
        -- Use aggregation approach for timestamp sorting
        -- Not efficient for large datasets but supports correct pagination
        RETURN QUERY SELECT * FROM storage.search_by_timestamp(
            prefix, bucket_name, v_limit, levels, start_after,
            v_sort_ord, v_sort_col, sort_column_after,
            noncurrent_versions, delete_markers, start_after_version
        );
    END IF;
END;
$$;


--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW; 
END;
$$;


--
-- Name: wake_lifecycle_state(); Type: FUNCTION; Schema: storage; Owner: -
--

CREATE FUNCTION storage.wake_lifecycle_state() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
BEGIN
    IF TG_OP = 'INSERT' AND NEW.lifecycle_configuration IS NULL THEN
        RETURN NEW;
    END IF;

    PERFORM storage.reconcile_lifecycle_state(NEW.id, false);
    RETURN NEW;
END;
$$;


--
-- Name: audit_log_entries; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.audit_log_entries (
    instance_id uuid,
    id uuid NOT NULL,
    payload json,
    created_at timestamp with time zone,
    ip_address character varying(64) DEFAULT ''::character varying NOT NULL
);


--
-- Name: TABLE audit_log_entries; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.audit_log_entries IS 'Auth: Audit trail for user actions.';


--
-- Name: custom_oauth_providers; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.custom_oauth_providers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    provider_type text NOT NULL,
    identifier text NOT NULL,
    name text NOT NULL,
    client_id text NOT NULL,
    client_secret text NOT NULL,
    acceptable_client_ids text[] DEFAULT '{}'::text[] NOT NULL,
    scopes text[] DEFAULT '{}'::text[] NOT NULL,
    pkce_enabled boolean DEFAULT true NOT NULL,
    attribute_mapping jsonb DEFAULT '{}'::jsonb NOT NULL,
    authorization_params jsonb DEFAULT '{}'::jsonb NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    email_optional boolean DEFAULT false NOT NULL,
    issuer text,
    discovery_url text,
    skip_nonce_check boolean DEFAULT false NOT NULL,
    cached_discovery jsonb,
    discovery_cached_at timestamp with time zone,
    authorization_url text,
    token_url text,
    userinfo_url text,
    jwks_uri text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    custom_claims_allowlist text[] DEFAULT '{}'::text[] NOT NULL,
    CONSTRAINT custom_oauth_providers_authorization_url_https CHECK (((authorization_url IS NULL) OR (authorization_url ~~ 'https://%'::text))),
    CONSTRAINT custom_oauth_providers_authorization_url_length CHECK (((authorization_url IS NULL) OR (char_length(authorization_url) <= 2048))),
    CONSTRAINT custom_oauth_providers_client_id_length CHECK (((char_length(client_id) >= 1) AND (char_length(client_id) <= 512))),
    CONSTRAINT custom_oauth_providers_discovery_url_length CHECK (((discovery_url IS NULL) OR (char_length(discovery_url) <= 2048))),
    CONSTRAINT custom_oauth_providers_identifier_format CHECK ((identifier ~ '^[a-z0-9][a-z0-9:-]{0,48}[a-z0-9]$'::text)),
    CONSTRAINT custom_oauth_providers_issuer_length CHECK (((issuer IS NULL) OR ((char_length(issuer) >= 1) AND (char_length(issuer) <= 2048)))),
    CONSTRAINT custom_oauth_providers_jwks_uri_https CHECK (((jwks_uri IS NULL) OR (jwks_uri ~~ 'https://%'::text))),
    CONSTRAINT custom_oauth_providers_jwks_uri_length CHECK (((jwks_uri IS NULL) OR (char_length(jwks_uri) <= 2048))),
    CONSTRAINT custom_oauth_providers_name_length CHECK (((char_length(name) >= 1) AND (char_length(name) <= 100))),
    CONSTRAINT custom_oauth_providers_oauth2_requires_endpoints CHECK (((provider_type <> 'oauth2'::text) OR ((authorization_url IS NOT NULL) AND (token_url IS NOT NULL) AND (userinfo_url IS NOT NULL)))),
    CONSTRAINT custom_oauth_providers_oidc_discovery_url_https CHECK (((provider_type <> 'oidc'::text) OR (discovery_url IS NULL) OR (discovery_url ~~ 'https://%'::text))),
    CONSTRAINT custom_oauth_providers_oidc_issuer_https CHECK (((provider_type <> 'oidc'::text) OR (issuer IS NULL) OR (issuer ~~ 'https://%'::text))),
    CONSTRAINT custom_oauth_providers_oidc_requires_issuer CHECK (((provider_type <> 'oidc'::text) OR (issuer IS NOT NULL))),
    CONSTRAINT custom_oauth_providers_provider_type_check CHECK ((provider_type = ANY (ARRAY['oauth2'::text, 'oidc'::text]))),
    CONSTRAINT custom_oauth_providers_token_url_https CHECK (((token_url IS NULL) OR (token_url ~~ 'https://%'::text))),
    CONSTRAINT custom_oauth_providers_token_url_length CHECK (((token_url IS NULL) OR (char_length(token_url) <= 2048))),
    CONSTRAINT custom_oauth_providers_userinfo_url_https CHECK (((userinfo_url IS NULL) OR (userinfo_url ~~ 'https://%'::text))),
    CONSTRAINT custom_oauth_providers_userinfo_url_length CHECK (((userinfo_url IS NULL) OR (char_length(userinfo_url) <= 2048)))
);


--
-- Name: flow_state; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.flow_state (
    id uuid NOT NULL,
    user_id uuid,
    auth_code text,
    code_challenge_method auth.code_challenge_method,
    code_challenge text,
    provider_type text NOT NULL,
    provider_access_token text,
    provider_refresh_token text,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    authentication_method text NOT NULL,
    auth_code_issued_at timestamp with time zone,
    invite_token text,
    referrer text,
    oauth_client_state_id uuid,
    linking_target_id uuid,
    email_optional boolean DEFAULT false NOT NULL
);


--
-- Name: TABLE flow_state; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.flow_state IS 'Stores metadata for all OAuth/SSO login flows';


--
-- Name: identities; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.identities (
    provider_id text NOT NULL,
    user_id uuid NOT NULL,
    identity_data jsonb NOT NULL,
    provider text NOT NULL,
    last_sign_in_at timestamp with time zone,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    email text GENERATED ALWAYS AS (lower((identity_data ->> 'email'::text))) STORED,
    id uuid DEFAULT gen_random_uuid() NOT NULL
);


--
-- Name: TABLE identities; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.identities IS 'Auth: Stores identities associated to a user.';


--
-- Name: COLUMN identities.email; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON COLUMN auth.identities.email IS 'Auth: Email is a generated column that references the optional email property in the identity_data';


--
-- Name: instances; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.instances (
    id uuid NOT NULL,
    uuid uuid,
    raw_base_config text,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


--
-- Name: TABLE instances; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.instances IS 'Auth: Manages users across multiple sites.';


--
-- Name: mfa_amr_claims; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.mfa_amr_claims (
    session_id uuid NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    authentication_method text NOT NULL,
    id uuid NOT NULL
);


--
-- Name: TABLE mfa_amr_claims; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.mfa_amr_claims IS 'auth: stores authenticator method reference claims for multi factor authentication';


--
-- Name: mfa_challenges; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.mfa_challenges (
    id uuid NOT NULL,
    factor_id uuid NOT NULL,
    created_at timestamp with time zone NOT NULL,
    verified_at timestamp with time zone,
    ip_address inet NOT NULL,
    otp_code text,
    web_authn_session_data jsonb
);


--
-- Name: TABLE mfa_challenges; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.mfa_challenges IS 'auth: stores metadata about challenge requests made';


--
-- Name: mfa_factors; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.mfa_factors (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    friendly_name text,
    factor_type auth.factor_type NOT NULL,
    status auth.factor_status NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    secret text,
    phone text,
    last_challenged_at timestamp with time zone,
    web_authn_credential jsonb,
    web_authn_aaguid uuid,
    last_webauthn_challenge_data jsonb
);


--
-- Name: TABLE mfa_factors; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.mfa_factors IS 'auth: stores metadata about factors';


--
-- Name: COLUMN mfa_factors.last_webauthn_challenge_data; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON COLUMN auth.mfa_factors.last_webauthn_challenge_data IS 'Stores the latest WebAuthn challenge data including attestation/assertion for customer verification';


--
-- Name: mfa_recovery_code_sets; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.mfa_recovery_code_sets (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    mfa_factor_id uuid NOT NULL,
    failed_verification_count integer DEFAULT 0 NOT NULL,
    verification_locked_until timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT mfa_recovery_code_sets_failed_verification_count_check CHECK ((failed_verification_count >= 0))
);


--
-- Name: mfa_recovery_codes; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.mfa_recovery_codes (
    id uuid NOT NULL,
    mfa_recovery_code_set_id uuid NOT NULL,
    code_hash text NOT NULL,
    consumed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: oauth_authorizations; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.oauth_authorizations (
    id uuid NOT NULL,
    authorization_id text NOT NULL,
    client_id uuid NOT NULL,
    user_id uuid,
    redirect_uri text NOT NULL,
    scope text NOT NULL,
    state text,
    resource text,
    code_challenge text,
    code_challenge_method auth.code_challenge_method,
    response_type auth.oauth_response_type DEFAULT 'code'::auth.oauth_response_type NOT NULL,
    status auth.oauth_authorization_status DEFAULT 'pending'::auth.oauth_authorization_status NOT NULL,
    authorization_code text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '00:03:00'::interval) NOT NULL,
    approved_at timestamp with time zone,
    nonce text,
    CONSTRAINT oauth_authorizations_authorization_code_length CHECK ((char_length(authorization_code) <= 255)),
    CONSTRAINT oauth_authorizations_code_challenge_length CHECK ((char_length(code_challenge) <= 128)),
    CONSTRAINT oauth_authorizations_expires_at_future CHECK ((expires_at > created_at)),
    CONSTRAINT oauth_authorizations_nonce_length CHECK ((char_length(nonce) <= 255)),
    CONSTRAINT oauth_authorizations_redirect_uri_length CHECK ((char_length(redirect_uri) <= 2048)),
    CONSTRAINT oauth_authorizations_resource_length CHECK ((char_length(resource) <= 2048)),
    CONSTRAINT oauth_authorizations_scope_length CHECK ((char_length(scope) <= 4096)),
    CONSTRAINT oauth_authorizations_state_length CHECK ((char_length(state) <= 4096))
);


--
-- Name: oauth_client_states; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.oauth_client_states (
    id uuid NOT NULL,
    provider_type text NOT NULL,
    code_verifier text,
    created_at timestamp with time zone NOT NULL
);


--
-- Name: TABLE oauth_client_states; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.oauth_client_states IS 'Stores OAuth states for third-party provider authentication flows where Supabase acts as the OAuth client.';


--
-- Name: oauth_clients; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.oauth_clients (
    id uuid NOT NULL,
    client_secret_hash text,
    registration_type auth.oauth_registration_type NOT NULL,
    redirect_uris text NOT NULL,
    grant_types text NOT NULL,
    client_name text,
    client_uri text,
    logo_uri text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    client_type auth.oauth_client_type DEFAULT 'confidential'::auth.oauth_client_type NOT NULL,
    token_endpoint_auth_method text NOT NULL,
    CONSTRAINT oauth_clients_client_name_length CHECK ((char_length(client_name) <= 1024)),
    CONSTRAINT oauth_clients_client_uri_length CHECK ((char_length(client_uri) <= 2048)),
    CONSTRAINT oauth_clients_logo_uri_length CHECK ((char_length(logo_uri) <= 2048)),
    CONSTRAINT oauth_clients_token_endpoint_auth_method_check CHECK ((token_endpoint_auth_method = ANY (ARRAY['client_secret_basic'::text, 'client_secret_post'::text, 'none'::text])))
);


--
-- Name: oauth_consents; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.oauth_consents (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    client_id uuid NOT NULL,
    scopes text NOT NULL,
    granted_at timestamp with time zone DEFAULT now() NOT NULL,
    revoked_at timestamp with time zone,
    CONSTRAINT oauth_consents_revoked_after_granted CHECK (((revoked_at IS NULL) OR (revoked_at >= granted_at))),
    CONSTRAINT oauth_consents_scopes_length CHECK ((char_length(scopes) <= 2048)),
    CONSTRAINT oauth_consents_scopes_not_empty CHECK ((char_length(TRIM(BOTH FROM scopes)) > 0))
);


--
-- Name: one_time_tokens; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.one_time_tokens (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    token_type auth.one_time_token_type NOT NULL,
    token_hash text NOT NULL,
    relates_to text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone,
    link_token_hash text,
    CONSTRAINT one_time_tokens_token_hash_check CHECK ((char_length(token_hash) > 0))
);


--
-- Name: refresh_tokens; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.refresh_tokens (
    instance_id uuid,
    id bigint NOT NULL,
    token character varying(255),
    user_id character varying(255),
    revoked boolean,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    parent character varying(255),
    session_id uuid
);


--
-- Name: TABLE refresh_tokens; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.refresh_tokens IS 'Auth: Store of tokens used to refresh JWT tokens once they expire.';


--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE; Schema: auth; Owner: -
--

CREATE SEQUENCE auth.refresh_tokens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: auth; Owner: -
--

ALTER SEQUENCE auth.refresh_tokens_id_seq OWNED BY auth.refresh_tokens.id;


--
-- Name: saml_providers; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.saml_providers (
    id uuid NOT NULL,
    sso_provider_id uuid NOT NULL,
    entity_id text NOT NULL,
    metadata_xml text NOT NULL,
    metadata_url text,
    attribute_mapping jsonb,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    name_id_format text,
    dedicated_scope boolean,
    CONSTRAINT "entity_id not empty" CHECK ((char_length(entity_id) > 0)),
    CONSTRAINT "metadata_url not empty" CHECK (((metadata_url = NULL::text) OR (char_length(metadata_url) > 0))),
    CONSTRAINT "metadata_xml not empty" CHECK ((char_length(metadata_xml) > 0))
);


--
-- Name: TABLE saml_providers; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.saml_providers IS 'Auth: Manages SAML Identity Provider connections.';


--
-- Name: saml_relay_states; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.saml_relay_states (
    id uuid NOT NULL,
    sso_provider_id uuid NOT NULL,
    request_id text NOT NULL,
    for_email text,
    redirect_to text,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    flow_state_id uuid,
    CONSTRAINT "request_id not empty" CHECK ((char_length(request_id) > 0))
);


--
-- Name: TABLE saml_relay_states; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.saml_relay_states IS 'Auth: Contains SAML Relay State information for each Service Provider initiated login.';


--
-- Name: schema_migrations; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.schema_migrations (
    version character varying(255) NOT NULL
);


--
-- Name: TABLE schema_migrations; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.schema_migrations IS 'Auth: Manages updates to the auth system.';


--
-- Name: scim_tokens; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.scim_tokens (
    id uuid NOT NULL,
    sso_provider_id uuid NOT NULL,
    token_hash text NOT NULL,
    prefix text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone,
    revoked_at timestamp with time zone,
    last_used_at timestamp with time zone,
    CONSTRAINT scim_tokens_expires_at_future CHECK (((expires_at IS NULL) OR (expires_at > created_at))),
    CONSTRAINT scim_tokens_revoked_after_created CHECK (((revoked_at IS NULL) OR (revoked_at >= created_at))),
    CONSTRAINT scim_tokens_token_hash_check CHECK ((token_hash ~ '^[0-9a-f]{64}$'::text))
);


--
-- Name: scim_users; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.scim_users (
    id uuid NOT NULL,
    sso_provider_id uuid NOT NULL,
    user_id uuid,
    resource jsonb NOT NULL,
    user_name text GENERATED ALWAYS AS (lower((resource ->> 'userName'::text))) STORED NOT NULL,
    external_id text GENERATED ALWAYS AS ((resource ->> 'externalId'::text)) STORED,
    active boolean GENERATED ALWAYS AS (COALESCE(((resource ->> 'active'::text))::boolean, true)) STORED NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);


--
-- Name: sessions; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.sessions (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    factor_id uuid,
    aal auth.aal_level,
    not_after timestamp with time zone,
    refreshed_at timestamp without time zone,
    user_agent text,
    ip inet,
    tag text,
    oauth_client_id uuid,
    refresh_token_hmac_key text,
    refresh_token_counter bigint,
    scopes text,
    CONSTRAINT sessions_scopes_length CHECK ((char_length(scopes) <= 4096))
);


--
-- Name: TABLE sessions; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.sessions IS 'Auth: Stores session data associated to a user.';


--
-- Name: COLUMN sessions.not_after; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON COLUMN auth.sessions.not_after IS 'Auth: Not after is a nullable column that contains a timestamp after which the session should be regarded as expired.';


--
-- Name: COLUMN sessions.refresh_token_hmac_key; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON COLUMN auth.sessions.refresh_token_hmac_key IS 'Holds a HMAC-SHA256 key used to sign refresh tokens for this session.';


--
-- Name: COLUMN sessions.refresh_token_counter; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON COLUMN auth.sessions.refresh_token_counter IS 'Holds the ID (counter) of the last issued refresh token.';


--
-- Name: sso_domains; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.sso_domains (
    id uuid NOT NULL,
    sso_provider_id uuid NOT NULL,
    domain text NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    CONSTRAINT "domain not empty" CHECK ((char_length(domain) > 0))
);


--
-- Name: TABLE sso_domains; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.sso_domains IS 'Auth: Manages SSO email address domain mapping to an SSO Identity Provider.';


--
-- Name: sso_providers; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.sso_providers (
    id uuid NOT NULL,
    resource_id text,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    disabled boolean,
    CONSTRAINT "resource_id not empty" CHECK (((resource_id = NULL::text) OR (char_length(resource_id) > 0)))
);


--
-- Name: TABLE sso_providers; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.sso_providers IS 'Auth: Manages SSO identity provider information; see saml_providers for SAML.';


--
-- Name: COLUMN sso_providers.resource_id; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON COLUMN auth.sso_providers.resource_id IS 'Auth: Uniquely identifies a SSO provider according to a user-chosen resource ID (case insensitive), useful in infrastructure as code.';


--
-- Name: users; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.users (
    instance_id uuid,
    id uuid NOT NULL,
    aud character varying(255),
    role character varying(255),
    email character varying(255),
    encrypted_password character varying(255),
    email_confirmed_at timestamp with time zone,
    invited_at timestamp with time zone,
    confirmation_token character varying(255),
    confirmation_sent_at timestamp with time zone,
    recovery_token character varying(255),
    recovery_sent_at timestamp with time zone,
    email_change_token_new character varying(255),
    email_change character varying(255),
    email_change_sent_at timestamp with time zone,
    last_sign_in_at timestamp with time zone,
    raw_app_meta_data jsonb,
    raw_user_meta_data jsonb,
    is_super_admin boolean,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    phone text DEFAULT NULL::character varying,
    phone_confirmed_at timestamp with time zone,
    phone_change text DEFAULT ''::character varying,
    phone_change_token character varying(255) DEFAULT ''::character varying,
    phone_change_sent_at timestamp with time zone,
    confirmed_at timestamp with time zone GENERATED ALWAYS AS (LEAST(email_confirmed_at, phone_confirmed_at)) STORED,
    email_change_token_current character varying(255) DEFAULT ''::character varying,
    email_change_confirm_status smallint DEFAULT 0,
    banned_until timestamp with time zone,
    reauthentication_token character varying(255) DEFAULT ''::character varying,
    reauthentication_sent_at timestamp with time zone,
    is_sso_user boolean DEFAULT false NOT NULL,
    deleted_at timestamp with time zone,
    is_anonymous boolean DEFAULT false NOT NULL,
    CONSTRAINT users_email_change_confirm_status_check CHECK (((email_change_confirm_status >= 0) AND (email_change_confirm_status <= 2)))
);


--
-- Name: TABLE users; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.users IS 'Auth: Stores user login data within a secure schema.';


--
-- Name: COLUMN users.is_sso_user; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON COLUMN auth.users.is_sso_user IS 'Auth: Set this column to true when the account comes from SSO. These accounts can have duplicate emails.';


--
-- Name: webauthn_challenges; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.webauthn_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    challenge_type text NOT NULL,
    session_data jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    CONSTRAINT webauthn_challenges_challenge_type_check CHECK ((challenge_type = ANY (ARRAY['signup'::text, 'registration'::text, 'authentication'::text])))
);


--
-- Name: webauthn_credentials; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.webauthn_credentials (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    credential_id bytea NOT NULL,
    public_key bytea NOT NULL,
    attestation_type text DEFAULT ''::text NOT NULL,
    aaguid uuid,
    sign_count bigint DEFAULT 0 NOT NULL,
    transports jsonb DEFAULT '[]'::jsonb NOT NULL,
    backup_eligible boolean DEFAULT false NOT NULL,
    backed_up boolean DEFAULT false NOT NULL,
    friendly_name text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    last_used_at timestamp with time zone
);


--
-- Name: video_distribution_config; Type: TABLE; Schema: private; Owner: -
--

CREATE TABLE private.video_distribution_config (
    singleton boolean DEFAULT true NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by text DEFAULT CURRENT_USER NOT NULL,
    CONSTRAINT video_distribution_config_singleton_check CHECK (singleton)
);


--
-- Name: ads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    placement_key text NOT NULL,
    title text NOT NULL,
    image_url text,
    link_url text,
    html_code text,
    impressions bigint DEFAULT 0 NOT NULL,
    clicks bigint DEFAULT 0 NOT NULL,
    revenue_bdt numeric(10,2) DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ads_placement_key_check CHECK ((placement_key = ANY (ARRAY['header'::text, 'sidebar'::text, 'in_article'::text, 'homepage_top'::text])))
);


--
-- Name: ai_audit_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_audit_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    model text NOT NULL,
    provider text NOT NULL,
    prompt_version text,
    input_tokens integer DEFAULT 0,
    output_tokens integer DEFAULT 0,
    cost_usd numeric(10,6) DEFAULT 0,
    latency_ms integer DEFAULT 0,
    status text DEFAULT 'success'::text,
    error_message text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT ai_audit_log_status_check CHECK ((status = ANY (ARRAY['success'::text, 'error'::text])))
);


--
-- Name: ai_gateway_daily_budget; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_gateway_daily_budget (
    task text NOT NULL,
    day_utc date NOT NULL,
    requests integer NOT NULL,
    CONSTRAINT ai_gateway_daily_budget_requests_check CHECK ((requests >= 0))
);


--
-- Name: ai_gateway_daily_usage; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_gateway_daily_usage (
    task text NOT NULL,
    day date DEFAULT CURRENT_DATE NOT NULL,
    request_count integer DEFAULT 0 NOT NULL
);


--
-- Name: ai_gateway_key_state; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_gateway_key_state (
    api_vault_id uuid NOT NULL,
    provider text NOT NULL,
    account_label text NOT NULL,
    priority integer DEFAULT 100 NOT NULL,
    model text,
    base_url text,
    monthly_budget_units bigint,
    is_enabled boolean DEFAULT true NOT NULL,
    state text DEFAULT 'healthy'::text NOT NULL,
    failure_count integer DEFAULT 0 NOT NULL,
    cooldown_until timestamp with time zone,
    last_probe_at timestamp with time zone,
    last_success_at timestamp with time zone,
    last_failure_code text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ai_gateway_key_state_failure_count_check CHECK ((failure_count >= 0)),
    CONSTRAINT ai_gateway_key_state_priority_check CHECK (((priority >= 0) AND (priority <= 10000))),
    CONSTRAINT ai_gateway_key_state_provider_check CHECK ((provider = ANY (ARRAY['openrouter'::text, 'groq'::text, 'ollama'::text, 'gemini'::text, 'meta'::text, 'agnes'::text]))),
    CONSTRAINT ai_gateway_key_state_state_check CHECK ((state = ANY (ARRAY['healthy'::text, 'degraded'::text, 'quarantined'::text])))
);


--
-- Name: ai_gateway_policies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_gateway_policies (
    task text NOT NULL,
    max_tokens integer DEFAULT 1000 NOT NULL,
    max_prompt_chars integer DEFAULT 16000 NOT NULL,
    daily_request_limit integer DEFAULT 5000,
    max_concurrency integer DEFAULT 2 NOT NULL,
    cache_seconds integer DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ai_gateway_policies_cache_seconds_check CHECK (((cache_seconds >= 0) AND (cache_seconds <= 86400))),
    CONSTRAINT ai_gateway_policies_max_concurrency_check CHECK (((max_concurrency >= 1) AND (max_concurrency <= 100)))
);


--
-- Name: ai_gateway_usage_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_gateway_usage_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    request_id uuid NOT NULL,
    task text NOT NULL,
    provider text NOT NULL,
    api_vault_id uuid,
    account_label text,
    model text,
    status_code integer,
    outcome text NOT NULL,
    latency_ms integer,
    input_chars integer,
    output_chars integer,
    error_code text,
    retry_count integer DEFAULT 0 NOT NULL,
    final_error_code text,
    tenant_id uuid,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT ai_gateway_usage_events_outcome_check CHECK ((outcome = ANY (ARRAY['success'::text, 'provider_error'::text, 'timeout'::text, 'invalid_request'::text, 'rejected'::text])))
);


--
-- Name: api_vault; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.api_vault (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    service_name text NOT NULL,
    key_encrypted uuid,
    environment public.vault_env DEFAULT 'prod'::public.vault_env NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    last_tested timestamp with time zone,
    usage_percent integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT api_vault_usage_percent_check CHECK (((usage_percent >= 0) AND (usage_percent <= 100)))
);


--
-- Name: TABLE api_vault; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.api_vault IS 'Encrypted 3rd-party keys. key_encrypted = pgsodium vault secret id. Decrypt ONLY via getApiKey edge fn.';


--
-- Name: articles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.articles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    field_report_id uuid,
    title_bn text NOT NULL,
    title_en text DEFAULT ''::text NOT NULL,
    content_bn text DEFAULT ''::text NOT NULL,
    content_en text DEFAULT ''::text NOT NULL,
    thumbnail_url text DEFAULT ''::text NOT NULL,
    category text DEFAULT 'national'::text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    slug text,
    excerpt_bn text DEFAULT ''::text NOT NULL,
    category_key text DEFAULT 'national'::text NOT NULL,
    editorial_status text DEFAULT 'pending_review'::text NOT NULL,
    verification_status text DEFAULT 'pending'::text NOT NULL,
    human_verified boolean DEFAULT false NOT NULL,
    risk_level text DEFAULT 'low'::text NOT NULL,
    review_reason text,
    source_type text DEFAULT ''::text NOT NULL,
    source_language text DEFAULT 'bn'::text NOT NULL,
    source_name text DEFAULT ''::text NOT NULL,
    source_url text,
    canonical_url text,
    source_published_at timestamp with time zone,
    source_id uuid,
    fact_sources jsonb DEFAULT '[]'::jsonb NOT NULL,
    claims jsonb DEFAULT '[]'::jsonb NOT NULL,
    context_blocks jsonb DEFAULT '[]'::jsonb NOT NULL,
    featured_image text DEFAULT ''::text NOT NULL,
    image_alt_bn text DEFAULT ''::text NOT NULL,
    image_credit text DEFAULT ''::text NOT NULL,
    image_license text DEFAULT ''::text NOT NULL,
    image_is_representational boolean DEFAULT false NOT NULL,
    image_source_url text,
    image_relevance_score integer,
    image_rights_checked_at timestamp with time zone,
    image_license_url text,
    image_rights_verified boolean DEFAULT false NOT NULL,
    is_fallback boolean DEFAULT false NOT NULL,
    media_type text DEFAULT 'none'::text NOT NULL,
    ai_model text DEFAULT ''::text NOT NULL,
    ai_confidence numeric,
    video_id text,
    video_generated_at timestamp with time zone,
    workflow_status text DEFAULT 'draft'::text NOT NULL,
    content_hash text DEFAULT ''::text NOT NULL,
    is_breaking boolean DEFAULT false NOT NULL,
    origin text DEFAULT 'original'::text NOT NULL,
    video_generated boolean DEFAULT false,
    CONSTRAINT articles_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'scheduled'::text, 'published'::text, 'archived'::text, 'pending'::text])))
);


--
-- Name: audit_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_id uuid,
    action text NOT NULL,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: breaking_ticker; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.breaking_ticker (
    id integer DEFAULT 1 NOT NULL,
    text_bn text DEFAULT 'এআই অটোমেশন এর মাধ্যমে পরিচালিত বাংলার ভয়েস এর পরীক্ষামূলক সম্প্রচার চলছে।'::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT breaking_ticker_id_check CHECK ((id = 1))
);


--
-- Name: TABLE breaking_ticker; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.breaking_ticker IS 'Singleton row feeding the website header marquee.';


--
-- Name: deployment_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.deployment_settings (
    key text NOT NULL,
    value text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT deployment_settings_key_check CHECK ((key = ANY (ARRAY['SITE_URL'::text, 'SUPABASE_URL'::text]))),
    CONSTRAINT deployment_settings_value_check CHECK ((value ~ '^https://[^/[:space:]]+$'::text))
);


--
-- Name: email_queue; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_queue (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    to_email text NOT NULL,
    template text DEFAULT 'newsletter_welcome'::text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    sent_at timestamp with time zone,
    msg_id bigint NOT NULL,
    read_ct integer DEFAULT 0 NOT NULL,
    locked_until timestamp with time zone,
    provider_message_id text,
    failure_code text,
    attempt_count integer DEFAULT 0 NOT NULL,
    CONSTRAINT email_queue_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'sent'::text, 'failed'::text])))
);


--
-- Name: email_queue_msg_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.email_queue ALTER COLUMN msg_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.email_queue_msg_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: epapers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.epapers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    publish_date date DEFAULT CURRENT_DATE NOT NULL,
    pdf_url text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: field_reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.field_reports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reporter_id uuid NOT NULL,
    title text DEFAULT ''::text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    media_urls text[] DEFAULT '{}'::text[] NOT NULL,
    location text DEFAULT ''::text NOT NULL,
    lat double precision,
    lng double precision,
    captured_at timestamp with time zone,
    status public.report_status DEFAULT 'draft'::public.report_status NOT NULL,
    ai_score integer,
    ai_transcript text DEFAULT ''::text NOT NULL,
    ai_summary text DEFAULT ''::text NOT NULL,
    ai_translation_en text DEFAULT ''::text NOT NULL,
    ai_duplicate_of uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT field_reports_ai_score_check CHECK (((ai_score >= 0) AND (ai_score <= 100)))
);

ALTER TABLE ONLY public.field_reports REPLICA IDENTITY FULL;


--
-- Name: TABLE field_reports; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.field_reports IS 'Reporter submissions; Realtime-enabled. Status approved_for_live feeds breaking/live apps.';


--
-- Name: live_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.live_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text DEFAULT ''::text NOT NULL,
    rtmp_key_ref uuid,
    stream_url text DEFAULT ''::text NOT NULL,
    status public.live_status DEFAULT 'idle'::public.live_status NOT NULL,
    viewer_count integer DEFAULT 0 NOT NULL,
    started_by uuid,
    started_at timestamp with time zone,
    ended_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE live_sessions; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.live_sessions IS 'Live TV sessions. rtmp_key_ref is a vault secret id — raw RTMP key never stored.';


--
-- Name: login_attempts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.login_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    identifier text NOT NULL,
    success boolean DEFAULT false NOT NULL,
    attempted_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: news_ingest_queue; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.news_ingest_queue (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    source_name text DEFAULT ''::text NOT NULL,
    source_url text NOT NULL,
    source_published_at timestamp with time zone,
    title text DEFAULT ''::text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    image_url text,
    category_hint text,
    status text DEFAULT 'queued'::text NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    locked_at timestamp with time zone,
    locked_by text,
    article_id uuid,
    processed_at timestamp with time zone,
    last_error text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT news_ingest_queue_attempts_check CHECK ((attempts >= 0)),
    CONSTRAINT news_ingest_queue_status_check CHECK ((status = ANY (ARRAY['queued'::text, 'processing'::text, 'skipped'::text, 'published'::text, 'pending_review'::text, 'failed'::text])))
);


--
-- Name: news_pipeline_runs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.news_pipeline_runs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    stage text NOT NULL,
    status text DEFAULT 'running'::text NOT NULL,
    fetched integer DEFAULT 0 NOT NULL,
    queued integer DEFAULT 0 NOT NULL,
    processed integer DEFAULT 0 NOT NULL,
    published integer DEFAULT 0 NOT NULL,
    pending_review integer DEFAULT 0 NOT NULL,
    skipped integer DEFAULT 0 NOT NULL,
    failed integer DEFAULT 0 NOT NULL,
    duration_ms integer DEFAULT 0 NOT NULL,
    details jsonb DEFAULT '{}'::jsonb NOT NULL,
    error_message text,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: news_sources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.news_sources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    feed_url text NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    kill_switch boolean DEFAULT false NOT NULL,
    interval_minutes integer DEFAULT 15 NOT NULL,
    licence_note text DEFAULT 'Public RSS'::text NOT NULL,
    consecutive_failures integer DEFAULT 0 NOT NULL,
    last_probe_at timestamp with time zone,
    last_probe_status text,
    last_probe_http_status integer,
    last_probe_items integer,
    last_probe_error text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT news_sources_consecutive_failures_check CHECK ((consecutive_failures >= 0)),
    CONSTRAINT news_sources_interval_minutes_check CHECK ((interval_minutes > 0)),
    CONSTRAINT news_sources_last_probe_status_check CHECK (((last_probe_status IS NULL) OR (last_probe_status = ANY (ARRAY['ok'::text, 'error'::text, 'disabled'::text, 'skipped'::text]))))
);


--
-- Name: newsletter_subscribers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.newsletter_subscribers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    confirmed_at timestamp with time zone,
    full_name text,
    CONSTRAINT newsletter_subscribers_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'unsubscribed'::text])))
);


--
-- Name: newsletter_worker_config; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.newsletter_worker_config (
    singleton boolean DEFAULT true NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT newsletter_worker_config_singleton_check CHECK (singleton)
);


--
-- Name: newsroom_cadence_state; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.newsroom_cadence_state (
    id boolean DEFAULT true NOT NULL,
    last_requested_at timestamp with time zone,
    last_request_id bigint,
    previous_jobs jsonb DEFAULT '[]'::jsonb NOT NULL,
    CONSTRAINT newsroom_cadence_state_id_check CHECK (id)
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    type text DEFAULT 'breaking'::text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_read boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT notifications_type_check CHECK ((type = ANY (ARRAY['breaking'::text, 'approved_for_live'::text, 'comment'::text, 'report_status'::text, 'subscription'::text])))
);


--
-- Name: ops_alerts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ops_alerts (
    code text NOT NULL,
    severity text NOT NULL,
    message text NOT NULL,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    opened_at timestamp with time zone DEFAULT now() NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    resolved_at timestamp with time zone,
    CONSTRAINT ops_alerts_severity_check CHECK ((severity = ANY (ARRAY['info'::text, 'warning'::text, 'critical'::text])))
);


--
-- Name: pipeline_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pipeline_settings (
    key text NOT NULL,
    value text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT pipeline_settings_key_check CHECK ((key = ANY (ARRAY['VIDEO_DELIVERY_PLATFORMS'::text, 'YOUTUBE_CHANNEL_ID'::text, 'YOUTUBE_PRIVACY'::text, 'YOUTUBE_STATUS'::text, 'SOCIAL_FACEBOOK_PAGE_ID'::text, 'SOCIAL_INSTAGRAM_BUSINESS_ACCOUNT_ID'::text, 'TIKTOK_OPEN_ID'::text, 'TIKTOK_PRIVACY'::text, 'FACEBOOK_GRAPH_VERSION'::text, 'VIDEO_PUBLISH_MODE'::text, 'TTS_ORDER'::text, 'SARVAM_SPEAKER'::text, 'SARVAM_PACE'::text, 'EDGE_VOICES'::text, 'AGNES_IMAGES_PER_VIDEO'::text, 'CAPTION_WORD_ANCHORS'::text, 'VIDEO_VISUAL_BRIEF'::text, 'VIDEO_SCRIPT_MATCHED_VISUALS'::text]))),
    CONSTRAINT pipeline_settings_value_check CHECK ((value ~ '^[A-Za-z0-9_.,:@-]{0,200}$'::text))
);


--
-- Name: TABLE pipeline_settings; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.pipeline_settings IS 'Allow-listed non-secret pipeline settings; service-role only. Secrets stay in vault/api_vault.';


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    role public.app_role DEFAULT 'citizen_reporter'::public.app_role NOT NULL,
    district text DEFAULT ''::text NOT NULL,
    phone text DEFAULT ''::text NOT NULL,
    verified boolean DEFAULT false NOT NULL,
    full_name text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    two_factor_secret text DEFAULT ''::text NOT NULL,
    two_factor_enabled boolean DEFAULT false NOT NULL
);


--
-- Name: reading_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reading_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    article_id uuid,
    progress_percent integer DEFAULT 0 NOT NULL,
    last_read_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT reading_history_progress_percent_check CHECK (((progress_percent >= 0) AND (progress_percent <= 100)))
);


--
-- Name: social_platforms; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.social_platforms (
    platform text NOT NULL,
    display_name text NOT NULL,
    required_secrets text[] DEFAULT '{}'::text[] NOT NULL,
    names_verified boolean DEFAULT false NOT NULL,
    daily_post_limit integer,
    min_gap_minutes integer DEFAULT 30 NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    is_enabled boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT social_platforms_daily_post_limit_check CHECK ((daily_post_limit > 0)),
    CONSTRAINT social_platforms_min_gap_minutes_check CHECK ((min_gap_minutes >= 0)),
    CONSTRAINT social_platforms_platform_check CHECK ((platform = ANY (ARRAY['facebook'::text, 'instagram'::text, 'x'::text, 'linkedin'::text, 'telegram'::text, 'tiktok'::text, 'youtube'::text])))
);


--
-- Name: social_dispatch_readiness_v2; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.social_dispatch_readiness_v2 WITH (security_invoker='true') AS
 SELECT platform,
    daily_post_limit,
    min_gap_minutes,
    (enabled AND is_enabled AND names_verified AND (cardinality(required_secrets) > 0) AND (NOT (EXISTS ( SELECT 1
           FROM unnest(p.required_secrets) secret_name(secret_name)
          WHERE (NOT (EXISTS ( SELECT 1
                   FROM public.api_vault v
                  WHERE ((v.service_name = secret_name.secret_name) AND (v.environment = 'prod'::public.vault_env) AND v.is_active AND (v.key_encrypted IS NOT NULL))))))))) AS is_ready
   FROM public.social_platforms p;


--
-- Name: social_platform_readiness; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.social_platform_readiness WITH (security_invoker='true') AS
 SELECT platform,
    daily_post_limit,
    min_gap_minutes,
    is_ready
   FROM public.social_dispatch_readiness_v2 v;


--
-- Name: VIEW social_platform_readiness; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON VIEW public.social_platform_readiness IS 'Compatibility alias of social_dispatch_readiness_v2 for newsroom cron-trigger / social dispatch readers.';


--
-- Name: social_posts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.social_posts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    article_id uuid NOT NULL,
    platform text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    external_post_id text,
    error_message text,
    attempt_count integer DEFAULT 1 NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    posted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    claim_token uuid,
    claimed_at timestamp with time zone,
    reconciliation_class text,
    reconciliation_reason text,
    reconciled_at timestamp with time zone,
    reconciled_by text,
    dispatch_started_at timestamp with time zone,
    CONSTRAINT social_posts_attempt_count_check CHECK ((attempt_count > 0)),
    CONSTRAINT social_posts_platform_check CHECK ((platform = ANY (ARRAY['facebook'::text, 'instagram'::text, 'x'::text, 'linkedin'::text, 'telegram'::text, 'tiktok'::text, 'youtube'::text]))),
    CONSTRAINT social_posts_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'published'::text, 'failed'::text, 'skipped'::text])))
);


--
-- Name: COLUMN social_posts.dispatch_started_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.social_posts.dispatch_started_at IS 'Durable side-effect barrier: rows after provider invocation require receipt reconciliation and are never auto-republished.';


--
-- Name: source_registry; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.source_registry (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name_bn text NOT NULL,
    name_en text NOT NULL,
    domain text,
    credibility integer DEFAULT 50 NOT NULL,
    bias_leaning text,
    daily_cap_pct integer DEFAULT 30 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT source_registry_bias_leaning_check CHECK ((bias_leaning = ANY (ARRAY['left'::text, 'center'::text, 'right'::text, 'unknown'::text]))),
    CONSTRAINT source_registry_credibility_check CHECK (((credibility >= 0) AND (credibility <= 100))),
    CONSTRAINT source_registry_daily_cap_pct_check CHECK (((daily_cap_pct >= 5) AND (daily_cap_pct <= 100)))
);


--
-- Name: source_registry_summary; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.source_registry_summary AS
 SELECT id,
    name_bn,
    name_en,
    domain,
    credibility,
    bias_leaning,
    daily_cap_pct,
    is_active,
    updated_at
   FROM public.source_registry
  ORDER BY credibility DESC, name_bn;


--
-- Name: subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    plan text DEFAULT 'free'::text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    amount_bdt numeric(10,2) DEFAULT 0 NOT NULL,
    "interval" text DEFAULT 'monthly'::text NOT NULL,
    provider text DEFAULT 'bkash'::text NOT NULL,
    provider_ref text,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT subscriptions_interval_check CHECK (("interval" = ANY (ARRAY['monthly'::text, 'yearly'::text]))),
    CONSTRAINT subscriptions_plan_check CHECK ((plan = ANY (ARRAY['free'::text, 'premium'::text, 'team'::text]))),
    CONSTRAINT subscriptions_provider_check CHECK ((provider = ANY (ARRAY['bkash'::text, 'nagad'::text, 'stripe'::text, 'manual'::text]))),
    CONSTRAINT subscriptions_status_check CHECK ((status = ANY (ARRAY['active'::text, 'past_due'::text, 'canceled'::text, 'expired'::text])))
);


--
-- Name: tts_usage; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tts_usage (
    id bigint NOT NULL,
    provider text NOT NULL,
    key_index integer DEFAULT 1 NOT NULL,
    month text NOT NULL,
    chars_used integer DEFAULT 0 NOT NULL,
    videos integer DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: tts_usage_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tts_usage ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.tts_usage_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: video_broll_reservations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_broll_reservations (
    sha256 text NOT NULL,
    job_id uuid NOT NULL,
    source_url text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT video_broll_reservations_sha256_check CHECK ((sha256 ~ '^[a-f0-9]{64}$'::text))
);


--
-- Name: video_delivery_assets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_delivery_assets (
    video_id uuid NOT NULL,
    job_id uuid NOT NULL,
    sha256 text NOT NULL,
    manifest jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT video_delivery_assets_manifest_check CHECK ((jsonb_typeof(manifest) = 'object'::text)),
    CONSTRAINT video_delivery_assets_sha256_check CHECK ((sha256 ~ '^[a-f0-9]{64}$'::text))
);


--
-- Name: video_delivery_outbox_age; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.video_delivery_outbox_age AS
 SELECT platform,
    status,
    count(*) AS jobs,
    min(created_at) AS oldest_created,
    max(created_at) AS newest_created,
    min(next_attempt_at) AS next_due,
    max(attempt_count) AS max_attempts,
    count(*) FILTER (WHERE ((status = ANY (ARRAY['queued'::text, 'retrying'::text])) AND (next_attempt_at < (now() - '00:30:00'::interval)))) AS overdue_30m,
    count(*) FILTER (WHERE (status = 'needs_reconciliation'::text)) AS needs_reconciliation,
    count(*) FILTER (WHERE (status = 'dead_letter'::text)) AS dead_letter
   FROM public.video_delivery_outbox
  GROUP BY platform, status;


--
-- Name: video_dispatch_state; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_dispatch_state (
    id boolean DEFAULT true NOT NULL,
    last_dispatched_at timestamp with time zone,
    last_request_id bigint,
    last_note text,
    last_delivery_dispatched_at timestamp with time zone,
    CONSTRAINT video_dispatch_state_id_check CHECK (id)
);


--
-- Name: video_experiment_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_experiment_assignments (
    article_id uuid NOT NULL,
    experiment_key text NOT NULL,
    arm text NOT NULL,
    assigned_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: video_experiment_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_experiment_events (
    id bigint NOT NULL,
    experiment_id text NOT NULL,
    video_id uuid NOT NULL,
    subject_hash text NOT NULL,
    variant text NOT NULL,
    event text NOT NULL,
    event_key text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT video_experiment_events_event_check CHECK ((event = ANY (ARRAY['exposure'::text, 'click'::text, 'complete'::text]))),
    CONSTRAINT video_experiment_events_event_key_check CHECK ((event_key ~ '^[a-f0-9]{64}$'::text)),
    CONSTRAINT video_experiment_events_subject_hash_check CHECK ((subject_hash ~ '^[a-f0-9]{64}$'::text)),
    CONSTRAINT video_experiment_events_variant_check CHECK ((variant ~ '^[a-z0-9_-]{1,40}$'::text))
);


--
-- Name: video_experiment_events_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.video_experiment_events ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.video_experiment_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: video_experiments_legacy_20261118; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_experiments_legacy_20261118 (
    key text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    arms jsonb NOT NULL,
    min_samples integer DEFAULT 30 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT video_experiments_arms_check CHECK (((jsonb_typeof(arms) = 'array'::text) AND ((jsonb_array_length(arms) >= 2) AND (jsonb_array_length(arms) <= 6)))),
    CONSTRAINT video_experiments_key_check CHECK ((key ~ '^[a-z][a-z0-9_]{2,40}$'::text)),
    CONSTRAINT video_experiments_min_samples_check CHECK ((min_samples >= 5)),
    CONSTRAINT video_experiments_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'running'::text, 'stopped'::text])))
);


--
-- Name: videos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.videos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    article_id uuid,
    video_url text DEFAULT ''::text,
    duration_seconds integer,
    platform_posted jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    title_bn text DEFAULT ''::text NOT NULL,
    title_en text DEFAULT ''::text NOT NULL,
    description_bn text DEFAULT ''::text NOT NULL,
    category_key text DEFAULT 'national'::text NOT NULL,
    thumbnail_url text DEFAULT ''::text NOT NULL,
    source_url text,
    duration_sec integer,
    status text DEFAULT 'draft'::text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    embed_url text,
    youtube_id text,
    is_live boolean DEFAULT false NOT NULL,
    view_count integer DEFAULT 0 NOT NULL,
    published_at timestamp with time zone,
    CONSTRAINT videos_duration_seconds_check CHECK (((duration_seconds IS NULL) OR (duration_seconds > 0))),
    CONSTRAINT videos_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'needs_review'::text, 'published'::text, 'rejected'::text, 'live'::text, 'archived'::text])))
);


--
-- Name: video_experiment_results; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.video_experiment_results WITH (security_invoker='true') AS
 SELECT e.key AS experiment_key,
    a.arm,
    count(*) AS assigned,
    count(v.id) AS videos,
    count(*) FILTER (WHERE (v.youtube_id IS NOT NULL)) AS on_youtube,
    round(avg(v.view_count) FILTER (WHERE (v.id IS NOT NULL)), 2) AS avg_views,
    e.min_samples,
    (count(v.id) >= e.min_samples) AS enough_samples,
    max(a.assigned_at) AS last_assigned
   FROM ((public.video_experiment_assignments a
     JOIN public.video_experiments_legacy_20261118 e ON ((e.key = a.experiment_key)))
     LEFT JOIN public.videos v ON ((v.article_id = a.article_id)))
  GROUP BY e.key, e.min_samples, a.arm;


--
-- Name: video_experiments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_experiments (
    id text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    variants jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    CONSTRAINT video_experiments_id_check CHECK ((id ~ '^[a-z0-9_-]{1,80}$'::text)),
    CONSTRAINT video_experiments_status_check1 CHECK ((status = ANY (ARRAY['draft'::text, 'running'::text, 'stopped'::text]))),
    CONSTRAINT video_experiments_variants_check CHECK (((jsonb_typeof(variants) = 'array'::text) AND ((jsonb_array_length(variants) >= 2) AND (jsonb_array_length(variants) <= 8))))
);


--
-- Name: video_generation_assets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_generation_assets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_id uuid NOT NULL,
    kind text NOT NULL,
    provider text NOT NULL,
    external_id text,
    url text,
    license text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: video_generation_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_generation_jobs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    article_id uuid NOT NULL,
    video_id uuid,
    status text DEFAULT 'queued'::text NOT NULL,
    render_path text,
    attempt_count integer DEFAULT 0 NOT NULL,
    error_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    claim_token uuid,
    lease_expires_at timestamp with time zone,
    CONSTRAINT video_generation_jobs_attempt_count_check CHECK ((attempt_count >= 0)),
    CONSTRAINT video_generation_jobs_status_check CHECK ((status = ANY (ARRAY['queued'::text, 'processing'::text, 'needs_review'::text, 'completed'::text, 'failed'::text, 'cancelled'::text])))
);


--
-- Name: video_peak_windows; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_peak_windows (
    window_key text NOT NULL,
    start_hour smallint NOT NULL,
    end_hour smallint NOT NULL,
    quota smallint NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    CONSTRAINT video_peak_windows_check CHECK ((end_hour > start_hour)),
    CONSTRAINT video_peak_windows_end_hour_check CHECK (((end_hour >= 1) AND (end_hour <= 24))),
    CONSTRAINT video_peak_windows_quota_check CHECK ((quota >= 0)),
    CONSTRAINT video_peak_windows_start_hour_check CHECK (((start_hour >= 0) AND (start_hour <= 23)))
);


--
-- Name: TABLE video_peak_windows; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.video_peak_windows IS 'Asia/Dhaka local-hour windows [start_hour,end_hour) and how many new video jobs may start in each. Default total = 10/day. Tune with YouTube/Facebook audience analytics.';


--
-- Name: video_pipeline_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_pipeline_events (
    id bigint NOT NULL,
    job_id uuid,
    article_id uuid,
    event_type text NOT NULL,
    actor_id uuid,
    details jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT video_pipeline_events_event_type_check CHECK (((length(event_type) >= 1) AND (length(event_type) <= 80)))
);


--
-- Name: video_pipeline_events_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.video_pipeline_events ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.video_pipeline_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: video_story_reservations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_story_reservations (
    content_key text NOT NULL,
    script_hash text NOT NULL,
    job_id uuid NOT NULL,
    content_text text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT video_story_reservations_content_key_check CHECK ((content_key ~ '^[a-f0-9]{64}$'::text)),
    CONSTRAINT video_story_reservations_script_hash_check CHECK ((script_hash ~ '^[a-f0-9]{64}$'::text))
);


--
-- Name: video_visual_reservations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.video_visual_reservations (
    sha256 text NOT NULL,
    job_id uuid NOT NULL,
    source_url text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT video_visual_reservations_sha256_check CHECK ((sha256 ~ '^[a-f0-9]{64}$'::text))
);


--
-- Name: messages; Type: TABLE; Schema: realtime; Owner: -
--

CREATE TABLE realtime.messages (
    topic text NOT NULL,
    extension text NOT NULL,
    payload jsonb,
    event text,
    private boolean DEFAULT false,
    updated_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    inserted_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    binary_payload bytea,
    skip_broadcast boolean DEFAULT false NOT NULL,
    expires_at timestamp without time zone
)
PARTITION BY RANGE (inserted_at);


--
-- Name: messages_2026_11_16; Type: TABLE; Schema: realtime; Owner: -
--

CREATE TABLE realtime.messages_2026_11_16 (
    topic text NOT NULL,
    extension text NOT NULL,
    payload jsonb,
    event text,
    private boolean DEFAULT false,
    updated_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    inserted_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    binary_payload bytea,
    skip_broadcast boolean DEFAULT false NOT NULL,
    expires_at timestamp without time zone,
    CONSTRAINT messages_payload_exclusive CHECK (((payload IS NULL) OR (binary_payload IS NULL)))
);


--
-- Name: messages_2026_11_17; Type: TABLE; Schema: realtime; Owner: -
--

CREATE TABLE realtime.messages_2026_11_17 (
    topic text NOT NULL,
    extension text NOT NULL,
    payload jsonb,
    event text,
    private boolean DEFAULT false,
    updated_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    inserted_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    binary_payload bytea,
    skip_broadcast boolean DEFAULT false NOT NULL,
    expires_at timestamp without time zone,
    CONSTRAINT messages_payload_exclusive CHECK (((payload IS NULL) OR (binary_payload IS NULL)))
);


--
-- Name: messages_2026_11_18; Type: TABLE; Schema: realtime; Owner: -
--

CREATE TABLE realtime.messages_2026_11_18 (
    topic text NOT NULL,
    extension text NOT NULL,
    payload jsonb,
    event text,
    private boolean DEFAULT false,
    updated_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    inserted_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    binary_payload bytea,
    skip_broadcast boolean DEFAULT false NOT NULL,
    expires_at timestamp without time zone,
    CONSTRAINT messages_payload_exclusive CHECK (((payload IS NULL) OR (binary_payload IS NULL)))
);


--
-- Name: messages_2026_11_19; Type: TABLE; Schema: realtime; Owner: -
--

CREATE TABLE realtime.messages_2026_11_19 (
    topic text NOT NULL,
    extension text NOT NULL,
    payload jsonb,
    event text,
    private boolean DEFAULT false,
    updated_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    inserted_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    binary_payload bytea,
    skip_broadcast boolean DEFAULT false NOT NULL,
    expires_at timestamp without time zone,
    CONSTRAINT messages_payload_exclusive CHECK (((payload IS NULL) OR (binary_payload IS NULL)))
);


--
-- Name: messages_2026_11_20; Type: TABLE; Schema: realtime; Owner: -
--

CREATE TABLE realtime.messages_2026_11_20 (
    topic text NOT NULL,
    extension text NOT NULL,
    payload jsonb,
    event text,
    private boolean DEFAULT false,
    updated_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    inserted_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    binary_payload bytea,
    skip_broadcast boolean DEFAULT false NOT NULL,
    expires_at timestamp without time zone,
    CONSTRAINT messages_payload_exclusive CHECK (((payload IS NULL) OR (binary_payload IS NULL)))
);


--
-- Name: messages_2026_11_21; Type: TABLE; Schema: realtime; Owner: -
--

CREATE TABLE realtime.messages_2026_11_21 (
    topic text NOT NULL,
    extension text NOT NULL,
    payload jsonb,
    event text,
    private boolean DEFAULT false,
    updated_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    inserted_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    binary_payload bytea,
    skip_broadcast boolean DEFAULT false NOT NULL,
    expires_at timestamp without time zone,
    CONSTRAINT messages_payload_exclusive CHECK (((payload IS NULL) OR (binary_payload IS NULL)))
);


--
-- Name: messages_2026_11_22; Type: TABLE; Schema: realtime; Owner: -
--

CREATE TABLE realtime.messages_2026_11_22 (
    topic text NOT NULL,
    extension text NOT NULL,
    payload jsonb,
    event text,
    private boolean DEFAULT false,
    updated_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    inserted_at timestamp without time zone DEFAULT timezone('utc'::text, clock_timestamp()) NOT NULL,
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    binary_payload bytea,
    skip_broadcast boolean DEFAULT false NOT NULL,
    expires_at timestamp without time zone,
    CONSTRAINT messages_payload_exclusive CHECK (((payload IS NULL) OR (binary_payload IS NULL)))
);


--
-- Name: schema_migrations; Type: TABLE; Schema: realtime; Owner: -
--

CREATE TABLE realtime.schema_migrations (
    version bigint NOT NULL,
    inserted_at timestamp(0) without time zone DEFAULT now()
);


--
-- Name: subscription; Type: TABLE; Schema: realtime; Owner: -
--

CREATE TABLE realtime.subscription (
    id bigint NOT NULL,
    subscription_id uuid NOT NULL,
    entity regclass NOT NULL,
    filters realtime.user_defined_filter[] DEFAULT '{}'::realtime.user_defined_filter[] NOT NULL,
    claims jsonb NOT NULL,
    claims_role regrole GENERATED ALWAYS AS (realtime.to_regrole((claims ->> 'role'::text))) STORED NOT NULL,
    created_at timestamp without time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    action_filter text DEFAULT '*'::text,
    selected_columns text[],
    CONSTRAINT subscription_action_filter_check CHECK ((action_filter = ANY (ARRAY['*'::text, 'INSERT'::text, 'UPDATE'::text, 'DELETE'::text])))
);


--
-- Name: subscription_id_seq; Type: SEQUENCE; Schema: realtime; Owner: -
--

ALTER TABLE realtime.subscription ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME realtime.subscription_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: bucket_lifecycle_states; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.bucket_lifecycle_states (
    bucket_id text NOT NULL,
    generation uuid,
    next_run_at timestamp with time zone,
    claim_id uuid,
    claim_until timestamp with time zone,
    continuation jsonb,
    last_started_at timestamp with time zone,
    last_completed_at timestamp with time zone,
    last_success_at timestamp with time zone,
    last_result jsonb,
    failure_count integer DEFAULT 0 NOT NULL,
    last_error jsonb,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT bucket_lifecycle_continuation_object_check CHECK (((continuation IS NULL) OR (jsonb_typeof(continuation) = 'object'::text))),
    CONSTRAINT bucket_lifecycle_failure_count_check CHECK ((failure_count >= 0)),
    CONSTRAINT bucket_lifecycle_last_result_object_check CHECK (((last_result IS NULL) OR (jsonb_typeof(last_result) = 'object'::text))),
    CONSTRAINT bucket_lifecycle_recovery_due_check CHECK (((next_run_at IS NOT NULL) OR (NOT jsonb_path_exists(COALESCE(continuation, '{}'::jsonb), '$."batch"."inFlight"'::jsonpath))))
);


--
-- Name: buckets; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.buckets (
    id text NOT NULL,
    name text NOT NULL,
    owner uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    public boolean DEFAULT false,
    avif_autodetection boolean DEFAULT false,
    file_size_limit bigint,
    allowed_mime_types text[],
    owner_id text,
    type storage.buckettype DEFAULT 'STANDARD'::storage.buckettype NOT NULL,
    versioning_status text DEFAULT 'DISABLED'::text NOT NULL,
    lifecycle_configuration jsonb,
    lifecycle_configuration_generation uuid,
    CONSTRAINT buckets_lifecycle_configuration_pair_check CHECK (((lifecycle_configuration IS NULL) = (lifecycle_configuration_generation IS NULL))),
    CONSTRAINT buckets_lifecycle_configuration_shape_check CHECK (((lifecycle_configuration IS NULL) OR ((jsonb_typeof(lifecycle_configuration) = 'object'::text) AND (lifecycle_configuration ? 'rules'::text) AND
CASE
    WHEN (jsonb_typeof((lifecycle_configuration -> 'rules'::text)) = 'array'::text) THEN ((jsonb_array_length((lifecycle_configuration -> 'rules'::text)) >= 1) AND (jsonb_array_length((lifecycle_configuration -> 'rules'::text)) <= 1000))
    ELSE false
END))),
    CONSTRAINT buckets_lifecycle_configuration_standard_only_check CHECK (((type = 'STANDARD'::storage.buckettype) OR ((lifecycle_configuration IS NULL) AND (lifecycle_configuration_generation IS NULL)))),
    CONSTRAINT buckets_versioning_standard_only_check CHECK (((type = 'STANDARD'::storage.buckettype) OR (versioning_status = 'DISABLED'::text))),
    CONSTRAINT buckets_versioning_status_check CHECK ((versioning_status = ANY (ARRAY['DISABLED'::text, 'ENABLED'::text, 'SUSPENDED'::text])))
);


--
-- Name: COLUMN buckets.owner; Type: COMMENT; Schema: storage; Owner: -
--

COMMENT ON COLUMN storage.buckets.owner IS 'Field is deprecated, use owner_id instead';


--
-- Name: buckets_analytics; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.buckets_analytics (
    name text NOT NULL,
    type storage.buckettype DEFAULT 'ANALYTICS'::storage.buckettype NOT NULL,
    format text DEFAULT 'ICEBERG'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    deleted_at timestamp with time zone
);


--
-- Name: buckets_vectors; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.buckets_vectors (
    id text NOT NULL,
    type storage.buckettype DEFAULT 'VECTOR'::storage.buckettype NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: lifecycle_abandoned_artifacts; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.lifecycle_abandoned_artifacts (
    bucket_id text NOT NULL,
    key text NOT NULL,
    name text NOT NULL,
    version text,
    attempted_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: migrations; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.migrations (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    hash character varying(40) NOT NULL,
    executed_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: objects; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.objects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    bucket_id text,
    name text,
    owner uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    last_accessed_at timestamp with time zone DEFAULT now(),
    metadata jsonb,
    path_tokens text[] GENERATED ALWAYS AS (string_to_array(name, '/'::text)) STORED,
    version text,
    owner_id text,
    user_metadata jsonb,
    archived_at timestamp with time zone,
    is_delete_marker boolean DEFAULT false NOT NULL,
    is_versioned boolean DEFAULT false NOT NULL
);


--
-- Name: COLUMN objects.owner; Type: COMMENT; Schema: storage; Owner: -
--

COMMENT ON COLUMN storage.objects.owner IS 'Field is deprecated, use owner_id instead';


--
-- Name: s3_multipart_uploads; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.s3_multipart_uploads (
    id text NOT NULL,
    in_progress_size bigint DEFAULT 0 NOT NULL,
    upload_signature text NOT NULL,
    bucket_id text NOT NULL,
    key text NOT NULL COLLATE pg_catalog."C",
    version text NOT NULL,
    owner_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    user_metadata jsonb,
    metadata jsonb
);


--
-- Name: s3_multipart_uploads_parts; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.s3_multipart_uploads_parts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    upload_id text NOT NULL,
    size bigint DEFAULT 0 NOT NULL,
    part_number integer NOT NULL,
    bucket_id text NOT NULL,
    key text NOT NULL COLLATE pg_catalog."C",
    etag text NOT NULL,
    owner_id text,
    version text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: vector_indexes; Type: TABLE; Schema: storage; Owner: -
--

CREATE TABLE storage.vector_indexes (
    id text DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL COLLATE pg_catalog."C",
    bucket_id text NOT NULL,
    data_type text NOT NULL,
    dimension integer NOT NULL,
    distance_metric text NOT NULL,
    metadata_configuration jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: schema_migrations; Type: TABLE; Schema: supabase_migrations; Owner: -
--

CREATE TABLE supabase_migrations.schema_migrations (
    version text NOT NULL,
    statements text[],
    name text,
    created_by text,
    idempotency_key text,
    rollback text[]
);


--
-- Name: messages_2026_11_16; Type: TABLE ATTACH; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages ATTACH PARTITION realtime.messages_2026_11_16 FOR VALUES FROM ('2026-11-16 00:00:00') TO ('2026-11-17 00:00:00');


--
-- Name: messages_2026_11_17; Type: TABLE ATTACH; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages ATTACH PARTITION realtime.messages_2026_11_17 FOR VALUES FROM ('2026-11-17 00:00:00') TO ('2026-11-18 00:00:00');


--
-- Name: messages_2026_11_18; Type: TABLE ATTACH; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages ATTACH PARTITION realtime.messages_2026_11_18 FOR VALUES FROM ('2026-11-18 00:00:00') TO ('2026-11-19 00:00:00');


--
-- Name: messages_2026_11_19; Type: TABLE ATTACH; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages ATTACH PARTITION realtime.messages_2026_11_19 FOR VALUES FROM ('2026-11-19 00:00:00') TO ('2026-11-20 00:00:00');


--
-- Name: messages_2026_11_20; Type: TABLE ATTACH; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages ATTACH PARTITION realtime.messages_2026_11_20 FOR VALUES FROM ('2026-11-20 00:00:00') TO ('2026-11-21 00:00:00');


--
-- Name: messages_2026_11_21; Type: TABLE ATTACH; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages ATTACH PARTITION realtime.messages_2026_11_21 FOR VALUES FROM ('2026-11-21 00:00:00') TO ('2026-11-22 00:00:00');


--
-- Name: messages_2026_11_22; Type: TABLE ATTACH; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages ATTACH PARTITION realtime.messages_2026_11_22 FOR VALUES FROM ('2026-11-22 00:00:00') TO ('2026-11-23 00:00:00');


--
-- Name: refresh_tokens id; Type: DEFAULT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.refresh_tokens ALTER COLUMN id SET DEFAULT nextval('auth.refresh_tokens_id_seq'::regclass);


--
-- Name: mfa_amr_claims amr_id_pk; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_amr_claims
    ADD CONSTRAINT amr_id_pk PRIMARY KEY (id);


--
-- Name: audit_log_entries audit_log_entries_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.audit_log_entries
    ADD CONSTRAINT audit_log_entries_pkey PRIMARY KEY (id);


--
-- Name: custom_oauth_providers custom_oauth_providers_identifier_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.custom_oauth_providers
    ADD CONSTRAINT custom_oauth_providers_identifier_key UNIQUE (identifier);


--
-- Name: custom_oauth_providers custom_oauth_providers_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.custom_oauth_providers
    ADD CONSTRAINT custom_oauth_providers_pkey PRIMARY KEY (id);


--
-- Name: flow_state flow_state_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.flow_state
    ADD CONSTRAINT flow_state_pkey PRIMARY KEY (id);


--
-- Name: identities identities_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.identities
    ADD CONSTRAINT identities_pkey PRIMARY KEY (id);


--
-- Name: identities identities_provider_id_provider_unique; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.identities
    ADD CONSTRAINT identities_provider_id_provider_unique UNIQUE (provider_id, provider);


--
-- Name: instances instances_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.instances
    ADD CONSTRAINT instances_pkey PRIMARY KEY (id);


--
-- Name: mfa_amr_claims mfa_amr_claims_session_id_authentication_method_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_amr_claims
    ADD CONSTRAINT mfa_amr_claims_session_id_authentication_method_pkey UNIQUE (session_id, authentication_method);


--
-- Name: mfa_challenges mfa_challenges_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_challenges
    ADD CONSTRAINT mfa_challenges_pkey PRIMARY KEY (id);


--
-- Name: mfa_factors mfa_factors_last_challenged_at_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_factors
    ADD CONSTRAINT mfa_factors_last_challenged_at_key UNIQUE (last_challenged_at);


--
-- Name: mfa_factors mfa_factors_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_factors
    ADD CONSTRAINT mfa_factors_pkey PRIMARY KEY (id);


--
-- Name: mfa_recovery_code_sets mfa_recovery_code_sets_mfa_factor_id_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_recovery_code_sets
    ADD CONSTRAINT mfa_recovery_code_sets_mfa_factor_id_key UNIQUE (mfa_factor_id);


--
-- Name: mfa_recovery_code_sets mfa_recovery_code_sets_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_recovery_code_sets
    ADD CONSTRAINT mfa_recovery_code_sets_pkey PRIMARY KEY (id);


--
-- Name: mfa_recovery_code_sets mfa_recovery_code_sets_user_id_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_recovery_code_sets
    ADD CONSTRAINT mfa_recovery_code_sets_user_id_key UNIQUE (user_id);


--
-- Name: mfa_recovery_codes mfa_recovery_codes_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_recovery_codes
    ADD CONSTRAINT mfa_recovery_codes_pkey PRIMARY KEY (id);


--
-- Name: oauth_authorizations oauth_authorizations_authorization_code_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_authorizations
    ADD CONSTRAINT oauth_authorizations_authorization_code_key UNIQUE (authorization_code);


--
-- Name: oauth_authorizations oauth_authorizations_authorization_id_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_authorizations
    ADD CONSTRAINT oauth_authorizations_authorization_id_key UNIQUE (authorization_id);


--
-- Name: oauth_authorizations oauth_authorizations_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_authorizations
    ADD CONSTRAINT oauth_authorizations_pkey PRIMARY KEY (id);


--
-- Name: oauth_client_states oauth_client_states_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_client_states
    ADD CONSTRAINT oauth_client_states_pkey PRIMARY KEY (id);


--
-- Name: oauth_clients oauth_clients_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_clients
    ADD CONSTRAINT oauth_clients_pkey PRIMARY KEY (id);


--
-- Name: oauth_consents oauth_consents_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_consents
    ADD CONSTRAINT oauth_consents_pkey PRIMARY KEY (id);


--
-- Name: oauth_consents oauth_consents_user_client_unique; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_consents
    ADD CONSTRAINT oauth_consents_user_client_unique UNIQUE (user_id, client_id);


--
-- Name: one_time_tokens one_time_tokens_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.one_time_tokens
    ADD CONSTRAINT one_time_tokens_pkey PRIMARY KEY (id);


--
-- Name: refresh_tokens refresh_tokens_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.refresh_tokens
    ADD CONSTRAINT refresh_tokens_pkey PRIMARY KEY (id);


--
-- Name: refresh_tokens refresh_tokens_token_unique; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.refresh_tokens
    ADD CONSTRAINT refresh_tokens_token_unique UNIQUE (token);


--
-- Name: saml_providers saml_providers_entity_id_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.saml_providers
    ADD CONSTRAINT saml_providers_entity_id_key UNIQUE (entity_id);


--
-- Name: saml_providers saml_providers_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.saml_providers
    ADD CONSTRAINT saml_providers_pkey PRIMARY KEY (id);


--
-- Name: saml_relay_states saml_relay_states_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.saml_relay_states
    ADD CONSTRAINT saml_relay_states_pkey PRIMARY KEY (id);


--
-- Name: schema_migrations schema_migrations_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.schema_migrations
    ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (version);


--
-- Name: scim_tokens scim_tokens_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.scim_tokens
    ADD CONSTRAINT scim_tokens_pkey PRIMARY KEY (id);


--
-- Name: scim_users scim_users_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.scim_users
    ADD CONSTRAINT scim_users_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: sso_domains sso_domains_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.sso_domains
    ADD CONSTRAINT sso_domains_pkey PRIMARY KEY (id);


--
-- Name: sso_providers sso_providers_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.sso_providers
    ADD CONSTRAINT sso_providers_pkey PRIMARY KEY (id);


--
-- Name: users users_phone_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.users
    ADD CONSTRAINT users_phone_key UNIQUE (phone);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: webauthn_challenges webauthn_challenges_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.webauthn_challenges
    ADD CONSTRAINT webauthn_challenges_pkey PRIMARY KEY (id);


--
-- Name: webauthn_credentials webauthn_credentials_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.webauthn_credentials
    ADD CONSTRAINT webauthn_credentials_pkey PRIMARY KEY (id);


--
-- Name: video_distribution_config video_distribution_config_pkey; Type: CONSTRAINT; Schema: private; Owner: -
--

ALTER TABLE ONLY private.video_distribution_config
    ADD CONSTRAINT video_distribution_config_pkey PRIMARY KEY (singleton);


--
-- Name: ads ads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ads
    ADD CONSTRAINT ads_pkey PRIMARY KEY (id);


--
-- Name: ai_audit_log ai_audit_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_audit_log
    ADD CONSTRAINT ai_audit_log_pkey PRIMARY KEY (id);


--
-- Name: ai_gateway_daily_budget ai_gateway_daily_budget_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_gateway_daily_budget
    ADD CONSTRAINT ai_gateway_daily_budget_pkey PRIMARY KEY (task, day_utc);


--
-- Name: ai_gateway_daily_usage ai_gateway_daily_usage_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_gateway_daily_usage
    ADD CONSTRAINT ai_gateway_daily_usage_pkey PRIMARY KEY (task, day);


--
-- Name: ai_gateway_key_state ai_gateway_key_state_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_gateway_key_state
    ADD CONSTRAINT ai_gateway_key_state_pkey PRIMARY KEY (api_vault_id);


--
-- Name: ai_gateway_policies ai_gateway_policies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_gateway_policies
    ADD CONSTRAINT ai_gateway_policies_pkey PRIMARY KEY (task);


--
-- Name: ai_gateway_usage_events ai_gateway_usage_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_gateway_usage_events
    ADD CONSTRAINT ai_gateway_usage_events_pkey PRIMARY KEY (id);


--
-- Name: api_vault api_vault_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.api_vault
    ADD CONSTRAINT api_vault_pkey PRIMARY KEY (id);


--
-- Name: api_vault api_vault_service_name_environment_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.api_vault
    ADD CONSTRAINT api_vault_service_name_environment_key UNIQUE (service_name, environment);


--
-- Name: articles articles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_pkey PRIMARY KEY (id);


--
-- Name: audit_log audit_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_pkey PRIMARY KEY (id);


--
-- Name: breaking_ticker breaking_ticker_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.breaking_ticker
    ADD CONSTRAINT breaking_ticker_pkey PRIMARY KEY (id);


--
-- Name: deployment_settings deployment_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deployment_settings
    ADD CONSTRAINT deployment_settings_pkey PRIMARY KEY (key);


--
-- Name: email_queue email_queue_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_queue
    ADD CONSTRAINT email_queue_pkey PRIMARY KEY (id);


--
-- Name: epapers epapers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.epapers
    ADD CONSTRAINT epapers_pkey PRIMARY KEY (id);


--
-- Name: epapers epapers_publish_date_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.epapers
    ADD CONSTRAINT epapers_publish_date_key UNIQUE (publish_date);


--
-- Name: field_reports field_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.field_reports
    ADD CONSTRAINT field_reports_pkey PRIMARY KEY (id);


--
-- Name: live_sessions live_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_sessions
    ADD CONSTRAINT live_sessions_pkey PRIMARY KEY (id);


--
-- Name: login_attempts login_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.login_attempts
    ADD CONSTRAINT login_attempts_pkey PRIMARY KEY (id);


--
-- Name: news_ingest_queue news_ingest_queue_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.news_ingest_queue
    ADD CONSTRAINT news_ingest_queue_pkey PRIMARY KEY (id);


--
-- Name: news_ingest_queue news_ingest_queue_source_url_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.news_ingest_queue
    ADD CONSTRAINT news_ingest_queue_source_url_key UNIQUE (source_url);


--
-- Name: news_pipeline_runs news_pipeline_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.news_pipeline_runs
    ADD CONSTRAINT news_pipeline_runs_pkey PRIMARY KEY (id);


--
-- Name: news_sources news_sources_feed_url_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.news_sources
    ADD CONSTRAINT news_sources_feed_url_key UNIQUE (feed_url);


--
-- Name: news_sources news_sources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.news_sources
    ADD CONSTRAINT news_sources_pkey PRIMARY KEY (id);


--
-- Name: newsletter_subscribers newsletter_subscribers_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.newsletter_subscribers
    ADD CONSTRAINT newsletter_subscribers_email_key UNIQUE (email);


--
-- Name: newsletter_subscribers newsletter_subscribers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.newsletter_subscribers
    ADD CONSTRAINT newsletter_subscribers_pkey PRIMARY KEY (id);


--
-- Name: newsletter_worker_config newsletter_worker_config_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.newsletter_worker_config
    ADD CONSTRAINT newsletter_worker_config_pkey PRIMARY KEY (singleton);


--
-- Name: newsroom_cadence_state newsroom_cadence_state_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.newsroom_cadence_state
    ADD CONSTRAINT newsroom_cadence_state_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: ops_alerts ops_alerts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ops_alerts
    ADD CONSTRAINT ops_alerts_pkey PRIMARY KEY (code);


--
-- Name: pipeline_settings pipeline_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pipeline_settings
    ADD CONSTRAINT pipeline_settings_pkey PRIMARY KEY (key);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: reading_history reading_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reading_history
    ADD CONSTRAINT reading_history_pkey PRIMARY KEY (id);


--
-- Name: reading_history reading_history_user_id_article_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reading_history
    ADD CONSTRAINT reading_history_user_id_article_id_key UNIQUE (user_id, article_id);


--
-- Name: social_platforms social_platforms_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.social_platforms
    ADD CONSTRAINT social_platforms_pkey PRIMARY KEY (platform);


--
-- Name: social_posts social_posts_article_id_platform_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.social_posts
    ADD CONSTRAINT social_posts_article_id_platform_key UNIQUE (article_id, platform);


--
-- Name: social_posts social_posts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.social_posts
    ADD CONSTRAINT social_posts_pkey PRIMARY KEY (id);


--
-- Name: source_registry source_registry_name_bn_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.source_registry
    ADD CONSTRAINT source_registry_name_bn_key UNIQUE (name_bn);


--
-- Name: source_registry source_registry_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.source_registry
    ADD CONSTRAINT source_registry_pkey PRIMARY KEY (id);


--
-- Name: subscriptions subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_pkey PRIMARY KEY (id);


--
-- Name: tts_usage tts_usage_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tts_usage
    ADD CONSTRAINT tts_usage_pkey PRIMARY KEY (id);


--
-- Name: tts_usage tts_usage_provider_check; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.tts_usage
    ADD CONSTRAINT tts_usage_provider_check CHECK ((provider = ANY (ARRAY['openrouter'::text, 'groq'::text, 'ollama'::text, 'gemini'::text, 'meta'::text]))) NOT VALID;


--
-- Name: tts_usage tts_usage_provider_key_index_month_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tts_usage
    ADD CONSTRAINT tts_usage_provider_key_index_month_key UNIQUE (provider, key_index, month);


--
-- Name: video_broll_reservations video_broll_reservations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_broll_reservations
    ADD CONSTRAINT video_broll_reservations_pkey PRIMARY KEY (sha256);


--
-- Name: video_delivery_assets video_delivery_assets_job_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_delivery_assets
    ADD CONSTRAINT video_delivery_assets_job_id_key UNIQUE (job_id);


--
-- Name: video_delivery_assets video_delivery_assets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_delivery_assets
    ADD CONSTRAINT video_delivery_assets_pkey PRIMARY KEY (video_id);


--
-- Name: video_delivery_assets video_delivery_assets_sha256_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_delivery_assets
    ADD CONSTRAINT video_delivery_assets_sha256_key UNIQUE (sha256);


--
-- Name: video_delivery_outbox video_delivery_outbox_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_delivery_outbox
    ADD CONSTRAINT video_delivery_outbox_pkey PRIMARY KEY (id);


--
-- Name: video_delivery_outbox video_delivery_outbox_video_id_platform_account_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_delivery_outbox
    ADD CONSTRAINT video_delivery_outbox_video_id_platform_account_id_key UNIQUE (video_id, platform, account_id);


--
-- Name: video_dispatch_state video_dispatch_state_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_dispatch_state
    ADD CONSTRAINT video_dispatch_state_pkey PRIMARY KEY (id);


--
-- Name: video_experiment_assignments video_experiment_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_experiment_assignments
    ADD CONSTRAINT video_experiment_assignments_pkey PRIMARY KEY (article_id, experiment_key);


--
-- Name: video_experiment_events video_experiment_events_event_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_experiment_events
    ADD CONSTRAINT video_experiment_events_event_key_key UNIQUE (event_key);


--
-- Name: video_experiment_events video_experiment_events_experiment_id_video_id_subject_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_experiment_events
    ADD CONSTRAINT video_experiment_events_experiment_id_video_id_subject_hash_key UNIQUE (experiment_id, video_id, subject_hash, event);


--
-- Name: video_experiment_events video_experiment_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_experiment_events
    ADD CONSTRAINT video_experiment_events_pkey PRIMARY KEY (id);


--
-- Name: video_experiments_legacy_20261118 video_experiments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_experiments_legacy_20261118
    ADD CONSTRAINT video_experiments_pkey PRIMARY KEY (key);


--
-- Name: video_experiments video_experiments_pkey1; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_experiments
    ADD CONSTRAINT video_experiments_pkey1 PRIMARY KEY (id);


--
-- Name: video_generation_assets video_generation_assets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_generation_assets
    ADD CONSTRAINT video_generation_assets_pkey PRIMARY KEY (id);


--
-- Name: video_generation_jobs video_generation_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_generation_jobs
    ADD CONSTRAINT video_generation_jobs_pkey PRIMARY KEY (id);


--
-- Name: video_peak_windows video_peak_windows_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_peak_windows
    ADD CONSTRAINT video_peak_windows_pkey PRIMARY KEY (window_key);


--
-- Name: video_pipeline_events video_pipeline_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_pipeline_events
    ADD CONSTRAINT video_pipeline_events_pkey PRIMARY KEY (id);


--
-- Name: video_story_reservations video_story_reservations_job_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_story_reservations
    ADD CONSTRAINT video_story_reservations_job_id_key UNIQUE (job_id);


--
-- Name: video_story_reservations video_story_reservations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_story_reservations
    ADD CONSTRAINT video_story_reservations_pkey PRIMARY KEY (content_key);


--
-- Name: video_story_reservations video_story_reservations_script_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_story_reservations
    ADD CONSTRAINT video_story_reservations_script_hash_key UNIQUE (script_hash);


--
-- Name: video_visual_reservations video_visual_reservations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_visual_reservations
    ADD CONSTRAINT video_visual_reservations_pkey PRIMARY KEY (sha256);


--
-- Name: videos videos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.videos
    ADD CONSTRAINT videos_pkey PRIMARY KEY (id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id, inserted_at);


--
-- Name: messages_2026_11_16 messages_2026_11_16_pkey; Type: CONSTRAINT; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages_2026_11_16
    ADD CONSTRAINT messages_2026_11_16_pkey PRIMARY KEY (id, inserted_at);


--
-- Name: messages_2026_11_17 messages_2026_11_17_pkey; Type: CONSTRAINT; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages_2026_11_17
    ADD CONSTRAINT messages_2026_11_17_pkey PRIMARY KEY (id, inserted_at);


--
-- Name: messages_2026_11_18 messages_2026_11_18_pkey; Type: CONSTRAINT; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages_2026_11_18
    ADD CONSTRAINT messages_2026_11_18_pkey PRIMARY KEY (id, inserted_at);


--
-- Name: messages_2026_11_19 messages_2026_11_19_pkey; Type: CONSTRAINT; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages_2026_11_19
    ADD CONSTRAINT messages_2026_11_19_pkey PRIMARY KEY (id, inserted_at);


--
-- Name: messages_2026_11_20 messages_2026_11_20_pkey; Type: CONSTRAINT; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages_2026_11_20
    ADD CONSTRAINT messages_2026_11_20_pkey PRIMARY KEY (id, inserted_at);


--
-- Name: messages_2026_11_21 messages_2026_11_21_pkey; Type: CONSTRAINT; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages_2026_11_21
    ADD CONSTRAINT messages_2026_11_21_pkey PRIMARY KEY (id, inserted_at);


--
-- Name: messages_2026_11_22 messages_2026_11_22_pkey; Type: CONSTRAINT; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.messages_2026_11_22
    ADD CONSTRAINT messages_2026_11_22_pkey PRIMARY KEY (id, inserted_at);


--
-- Name: messages messages_payload_exclusive; Type: CHECK CONSTRAINT; Schema: realtime; Owner: -
--

ALTER TABLE realtime.messages
    ADD CONSTRAINT messages_payload_exclusive CHECK (((payload IS NULL) OR (binary_payload IS NULL))) NOT VALID;


--
-- Name: subscription pk_subscription; Type: CONSTRAINT; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.subscription
    ADD CONSTRAINT pk_subscription PRIMARY KEY (id);


--
-- Name: schema_migrations schema_migrations_pkey; Type: CONSTRAINT; Schema: realtime; Owner: -
--

ALTER TABLE ONLY realtime.schema_migrations
    ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (version);


--
-- Name: bucket_lifecycle_states bucket_lifecycle_states_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.bucket_lifecycle_states
    ADD CONSTRAINT bucket_lifecycle_states_pkey PRIMARY KEY (bucket_id);


--
-- Name: buckets_analytics buckets_analytics_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.buckets_analytics
    ADD CONSTRAINT buckets_analytics_pkey PRIMARY KEY (id);


--
-- Name: buckets buckets_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.buckets
    ADD CONSTRAINT buckets_pkey PRIMARY KEY (id);


--
-- Name: buckets_vectors buckets_vectors_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.buckets_vectors
    ADD CONSTRAINT buckets_vectors_pkey PRIMARY KEY (id);


--
-- Name: lifecycle_abandoned_artifacts lifecycle_abandoned_artifacts_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.lifecycle_abandoned_artifacts
    ADD CONSTRAINT lifecycle_abandoned_artifacts_pkey PRIMARY KEY (bucket_id, key);


--
-- Name: migrations migrations_name_key; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.migrations
    ADD CONSTRAINT migrations_name_key UNIQUE (name);


--
-- Name: migrations migrations_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.migrations
    ADD CONSTRAINT migrations_pkey PRIMARY KEY (id);


--
-- Name: objects objects_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.objects
    ADD CONSTRAINT objects_pkey PRIMARY KEY (id);


--
-- Name: s3_multipart_uploads_parts s3_multipart_uploads_parts_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.s3_multipart_uploads_parts
    ADD CONSTRAINT s3_multipart_uploads_parts_pkey PRIMARY KEY (id);


--
-- Name: s3_multipart_uploads s3_multipart_uploads_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.s3_multipart_uploads
    ADD CONSTRAINT s3_multipart_uploads_pkey PRIMARY KEY (id);


--
-- Name: vector_indexes vector_indexes_pkey; Type: CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.vector_indexes
    ADD CONSTRAINT vector_indexes_pkey PRIMARY KEY (id);


--
-- Name: schema_migrations schema_migrations_idempotency_key_key; Type: CONSTRAINT; Schema: supabase_migrations; Owner: -
--

ALTER TABLE ONLY supabase_migrations.schema_migrations
    ADD CONSTRAINT schema_migrations_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: schema_migrations schema_migrations_pkey; Type: CONSTRAINT; Schema: supabase_migrations; Owner: -
--

ALTER TABLE ONLY supabase_migrations.schema_migrations
    ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (version);


--
-- Name: audit_logs_instance_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX audit_logs_instance_id_idx ON auth.audit_log_entries USING btree (instance_id);


--
-- Name: confirmation_token_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX confirmation_token_idx ON auth.users USING btree (confirmation_token) WHERE ((confirmation_token)::text !~ '^[0-9 ]*$'::text);


--
-- Name: custom_oauth_providers_created_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX custom_oauth_providers_created_at_idx ON auth.custom_oauth_providers USING btree (created_at);


--
-- Name: custom_oauth_providers_enabled_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX custom_oauth_providers_enabled_idx ON auth.custom_oauth_providers USING btree (enabled);


--
-- Name: custom_oauth_providers_identifier_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX custom_oauth_providers_identifier_idx ON auth.custom_oauth_providers USING btree (identifier);


--
-- Name: custom_oauth_providers_provider_type_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX custom_oauth_providers_provider_type_idx ON auth.custom_oauth_providers USING btree (provider_type);


--
-- Name: email_change_token_current_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX email_change_token_current_idx ON auth.users USING btree (email_change_token_current) WHERE ((email_change_token_current)::text !~ '^[0-9 ]*$'::text);


--
-- Name: email_change_token_new_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX email_change_token_new_idx ON auth.users USING btree (email_change_token_new) WHERE ((email_change_token_new)::text !~ '^[0-9 ]*$'::text);


--
-- Name: factor_id_created_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX factor_id_created_at_idx ON auth.mfa_factors USING btree (user_id, created_at);


--
-- Name: flow_state_created_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX flow_state_created_at_idx ON auth.flow_state USING btree (created_at DESC);


--
-- Name: identities_email_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX identities_email_idx ON auth.identities USING btree (email text_pattern_ops);


--
-- Name: INDEX identities_email_idx; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON INDEX auth.identities_email_idx IS 'Auth: Ensures indexed queries on the email column';


--
-- Name: identities_user_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX identities_user_id_idx ON auth.identities USING btree (user_id);


--
-- Name: idx_auth_code; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX idx_auth_code ON auth.flow_state USING btree (auth_code);


--
-- Name: idx_oauth_client_states_created_at; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX idx_oauth_client_states_created_at ON auth.oauth_client_states USING btree (created_at);


--
-- Name: idx_user_id_auth_method; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX idx_user_id_auth_method ON auth.flow_state USING btree (user_id, authentication_method);


--
-- Name: idx_users_created_at_desc; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX idx_users_created_at_desc ON auth.users USING btree (created_at DESC);


--
-- Name: idx_users_email; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX idx_users_email ON auth.users USING btree (email);


--
-- Name: idx_users_last_sign_in_at_desc; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX idx_users_last_sign_in_at_desc ON auth.users USING btree (last_sign_in_at DESC);


--
-- Name: idx_users_name; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX idx_users_name ON auth.users USING btree (((raw_user_meta_data ->> 'name'::text))) WHERE ((raw_user_meta_data ->> 'name'::text) IS NOT NULL);


--
-- Name: mfa_challenge_created_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX mfa_challenge_created_at_idx ON auth.mfa_challenges USING btree (created_at DESC);


--
-- Name: mfa_factors_user_friendly_name_unique; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX mfa_factors_user_friendly_name_unique ON auth.mfa_factors USING btree (friendly_name, user_id) WHERE (TRIM(BOTH FROM friendly_name) <> ''::text);


--
-- Name: mfa_factors_user_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX mfa_factors_user_id_idx ON auth.mfa_factors USING btree (user_id);


--
-- Name: mfa_recovery_codes_set_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX mfa_recovery_codes_set_id_idx ON auth.mfa_recovery_codes USING btree (mfa_recovery_code_set_id);


--
-- Name: oauth_auth_pending_exp_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX oauth_auth_pending_exp_idx ON auth.oauth_authorizations USING btree (expires_at) WHERE (status = 'pending'::auth.oauth_authorization_status);


--
-- Name: oauth_clients_deleted_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX oauth_clients_deleted_at_idx ON auth.oauth_clients USING btree (deleted_at);


--
-- Name: oauth_consents_active_client_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX oauth_consents_active_client_idx ON auth.oauth_consents USING btree (client_id) WHERE (revoked_at IS NULL);


--
-- Name: oauth_consents_active_user_client_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX oauth_consents_active_user_client_idx ON auth.oauth_consents USING btree (user_id, client_id) WHERE (revoked_at IS NULL);


--
-- Name: oauth_consents_user_order_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX oauth_consents_user_order_idx ON auth.oauth_consents USING btree (user_id, granted_at DESC);


--
-- Name: one_time_tokens_link_token_hash_hash_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX one_time_tokens_link_token_hash_hash_idx ON auth.one_time_tokens USING hash (link_token_hash);


--
-- Name: one_time_tokens_relates_to_hash_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX one_time_tokens_relates_to_hash_idx ON auth.one_time_tokens USING hash (relates_to);


--
-- Name: one_time_tokens_token_hash_hash_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX one_time_tokens_token_hash_hash_idx ON auth.one_time_tokens USING hash (token_hash);


--
-- Name: one_time_tokens_user_id_token_type_key; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX one_time_tokens_user_id_token_type_key ON auth.one_time_tokens USING btree (user_id, token_type);


--
-- Name: reauthentication_token_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX reauthentication_token_idx ON auth.users USING btree (reauthentication_token) WHERE ((reauthentication_token)::text !~ '^[0-9 ]*$'::text);


--
-- Name: recovery_token_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX recovery_token_idx ON auth.users USING btree (recovery_token) WHERE ((recovery_token)::text !~ '^[0-9 ]*$'::text);


--
-- Name: refresh_tokens_instance_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX refresh_tokens_instance_id_idx ON auth.refresh_tokens USING btree (instance_id);


--
-- Name: refresh_tokens_instance_id_user_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX refresh_tokens_instance_id_user_id_idx ON auth.refresh_tokens USING btree (instance_id, user_id);


--
-- Name: refresh_tokens_parent_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX refresh_tokens_parent_idx ON auth.refresh_tokens USING btree (parent);


--
-- Name: refresh_tokens_session_id_revoked_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX refresh_tokens_session_id_revoked_idx ON auth.refresh_tokens USING btree (session_id, revoked);


--
-- Name: refresh_tokens_updated_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX refresh_tokens_updated_at_idx ON auth.refresh_tokens USING btree (updated_at DESC);


--
-- Name: saml_providers_sso_provider_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX saml_providers_sso_provider_id_idx ON auth.saml_providers USING btree (sso_provider_id);


--
-- Name: saml_relay_states_created_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX saml_relay_states_created_at_idx ON auth.saml_relay_states USING btree (created_at DESC);


--
-- Name: saml_relay_states_for_email_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX saml_relay_states_for_email_idx ON auth.saml_relay_states USING btree (for_email);


--
-- Name: saml_relay_states_sso_provider_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX saml_relay_states_sso_provider_id_idx ON auth.saml_relay_states USING btree (sso_provider_id);


--
-- Name: scim_tokens_expires_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_tokens_expires_at_idx ON auth.scim_tokens USING btree (expires_at);


--
-- Name: scim_tokens_revoked_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_tokens_revoked_at_idx ON auth.scim_tokens USING btree (revoked_at);


--
-- Name: scim_tokens_sso_provider_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_tokens_sso_provider_id_idx ON auth.scim_tokens USING btree (sso_provider_id);


--
-- Name: scim_tokens_token_hash_key; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX scim_tokens_token_hash_key ON auth.scim_tokens USING btree (token_hash);


--
-- Name: scim_users_created_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_users_created_at_idx ON auth.scim_users USING btree (sso_provider_id, created_at, id) WHERE (deleted_at IS NULL);


--
-- Name: scim_users_deleted_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_users_deleted_at_idx ON auth.scim_users USING btree (deleted_at);


--
-- Name: scim_users_external_id_key; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX scim_users_external_id_key ON auth.scim_users USING btree (sso_provider_id, external_id) WHERE ((external_id IS NOT NULL) AND (deleted_at IS NULL));


--
-- Name: scim_users_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_users_id_idx ON auth.scim_users USING btree (sso_provider_id, id) WHERE (deleted_at IS NULL);


--
-- Name: scim_users_sso_provider_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_users_sso_provider_id_idx ON auth.scim_users USING btree (sso_provider_id);


--
-- Name: scim_users_updated_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_users_updated_at_idx ON auth.scim_users USING btree (sso_provider_id, updated_at, id) WHERE (deleted_at IS NULL);


--
-- Name: scim_users_user_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_users_user_id_idx ON auth.scim_users USING btree (user_id);


--
-- Name: scim_users_user_name_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_users_user_name_idx ON auth.scim_users USING btree (sso_provider_id, user_name COLLATE "C", id) WHERE (deleted_at IS NULL);


--
-- Name: scim_users_user_name_key; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX scim_users_user_name_key ON auth.scim_users USING btree (sso_provider_id, user_name) WHERE (deleted_at IS NULL);


--
-- Name: sessions_not_after_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX sessions_not_after_idx ON auth.sessions USING btree (not_after DESC);


--
-- Name: sessions_oauth_client_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX sessions_oauth_client_id_idx ON auth.sessions USING btree (oauth_client_id);


--
-- Name: sessions_user_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX sessions_user_id_idx ON auth.sessions USING btree (user_id);


--
-- Name: sso_domains_domain_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX sso_domains_domain_idx ON auth.sso_domains USING btree (lower(domain));


--
-- Name: sso_domains_sso_provider_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX sso_domains_sso_provider_id_idx ON auth.sso_domains USING btree (sso_provider_id);


--
-- Name: sso_providers_resource_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX sso_providers_resource_id_idx ON auth.sso_providers USING btree (lower(resource_id));


--
-- Name: sso_providers_resource_id_pattern_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX sso_providers_resource_id_pattern_idx ON auth.sso_providers USING btree (resource_id text_pattern_ops);


--
-- Name: unique_phone_factor_per_user; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX unique_phone_factor_per_user ON auth.mfa_factors USING btree (user_id, phone);


--
-- Name: user_id_created_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX user_id_created_at_idx ON auth.sessions USING btree (user_id, created_at);


--
-- Name: users_email_partial_key; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX users_email_partial_key ON auth.users USING btree (email) WHERE (is_sso_user = false);


--
-- Name: INDEX users_email_partial_key; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON INDEX auth.users_email_partial_key IS 'Auth: A partial unique index that applies only when is_sso_user is false';


--
-- Name: users_instance_id_email_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX users_instance_id_email_idx ON auth.users USING btree (instance_id, lower((email)::text));


--
-- Name: users_instance_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX users_instance_id_idx ON auth.users USING btree (instance_id);


--
-- Name: users_is_anonymous_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX users_is_anonymous_idx ON auth.users USING btree (is_anonymous);


--
-- Name: webauthn_challenges_expires_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX webauthn_challenges_expires_at_idx ON auth.webauthn_challenges USING btree (expires_at);


--
-- Name: webauthn_challenges_user_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX webauthn_challenges_user_id_idx ON auth.webauthn_challenges USING btree (user_id);


--
-- Name: webauthn_credentials_credential_id_key; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX webauthn_credentials_credential_id_key ON auth.webauthn_credentials USING btree (credential_id);


--
-- Name: webauthn_credentials_user_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX webauthn_credentials_user_id_idx ON auth.webauthn_credentials USING btree (user_id);


--
-- Name: ads_placement_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ads_placement_idx ON public.ads USING btree (placement_key, is_active);


--
-- Name: ai_audit_log_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_audit_log_created_at_idx ON public.ai_audit_log USING btree (created_at DESC);


--
-- Name: ai_audit_log_date_provider_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_audit_log_date_provider_idx ON public.ai_audit_log USING btree (created_at DESC, provider);


--
-- Name: ai_audit_log_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_audit_log_user_id_idx ON public.ai_audit_log USING btree (user_id);


--
-- Name: ai_gateway_key_state_route_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_gateway_key_state_route_idx ON public.ai_gateway_key_state USING btree (provider, is_enabled, state, priority, cooldown_until);


--
-- Name: ai_gateway_usage_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_gateway_usage_created_idx ON public.ai_gateway_usage_events USING btree (created_at DESC);


--
-- Name: ai_gateway_usage_request_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_gateway_usage_request_idx ON public.ai_gateway_usage_events USING btree (request_id);


--
-- Name: ai_gateway_usage_tenant_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_gateway_usage_tenant_idx ON public.ai_gateway_usage_events USING btree (tenant_id, created_at DESC);


--
-- Name: api_vault_service_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX api_vault_service_idx ON public.api_vault USING btree (service_name);


--
-- Name: articles_category_key_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX articles_category_key_idx ON public.articles USING btree (category_key);


--
-- Name: articles_content_hash_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX articles_content_hash_uidx ON public.articles USING btree (content_hash) WHERE ((content_hash IS NOT NULL) AND (content_hash <> ''::text));


--
-- Name: articles_field_report_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX articles_field_report_uidx ON public.articles USING btree (field_report_id) WHERE (field_report_id IS NOT NULL);


--
-- Name: articles_public_feed_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX articles_public_feed_idx ON public.articles USING btree (status, published_at DESC);


--
-- Name: articles_slug_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX articles_slug_uidx ON public.articles USING btree (slug) WHERE ((slug IS NOT NULL) AND (slug <> ''::text));


--
-- Name: articles_source_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX articles_source_id_idx ON public.articles USING btree (source_id);


--
-- Name: articles_source_url_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX articles_source_url_uidx ON public.articles USING btree (source_url) WHERE ((source_url IS NOT NULL) AND (source_url <> ''::text));


--
-- Name: articles_status_published_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX articles_status_published_idx ON public.articles USING btree (status, published_at DESC);


--
-- Name: articles_title_bn_trgm_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX articles_title_bn_trgm_idx ON public.articles USING gin (title_bn public.gin_trgm_ops);


--
-- Name: audit_log_actor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_log_actor_idx ON public.audit_log USING btree (actor_id, created_at DESC);


--
-- Name: email_queue_claim_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX email_queue_claim_idx ON public.email_queue USING btree (status, locked_until, created_at) WHERE (status = 'pending'::text);


--
-- Name: email_queue_msg_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX email_queue_msg_id_idx ON public.email_queue USING btree (msg_id);


--
-- Name: field_reports_reporter_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX field_reports_reporter_idx ON public.field_reports USING btree (reporter_id);


--
-- Name: field_reports_status_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX field_reports_status_created_idx ON public.field_reports USING btree (status, created_at DESC);


--
-- Name: login_attempts_identifier_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX login_attempts_identifier_idx ON public.login_attempts USING btree (identifier, attempted_at DESC);


--
-- Name: news_ingest_queue_article_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX news_ingest_queue_article_id_idx ON public.news_ingest_queue USING btree (article_id);


--
-- Name: news_ingest_queue_status_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX news_ingest_queue_status_created_idx ON public.news_ingest_queue USING btree (status, created_at DESC);


--
-- Name: news_pipeline_runs_active_cron_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX news_pipeline_runs_active_cron_uidx ON public.news_pipeline_runs USING btree (stage) WHERE ((stage = 'cron'::text) AND (status = 'running'::text) AND (completed_at IS NULL));


--
-- Name: news_pipeline_runs_stage_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX news_pipeline_runs_stage_created_idx ON public.news_pipeline_runs USING btree (stage, created_at DESC);


--
-- Name: notifications_user_read_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX notifications_user_read_idx ON public.notifications USING btree (user_id, is_read, created_at DESC);


--
-- Name: profiles_role_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX profiles_role_idx ON public.profiles USING btree (role);


--
-- Name: social_posts_dispatch_claim_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX social_posts_dispatch_claim_idx ON public.social_posts USING btree (status, created_at, updated_at) WHERE (status = ANY (ARRAY['pending'::text, 'failed'::text]));


--
-- Name: subscriptions_active_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX subscriptions_active_user_idx ON public.subscriptions USING btree (user_id, expires_at) WHERE (status = 'active'::text);


--
-- Name: subscriptions_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX subscriptions_user_idx ON public.subscriptions USING btree (user_id, status, expires_at DESC);


--
-- Name: video_delivery_due; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX video_delivery_due ON public.video_delivery_outbox USING btree (next_attempt_at) WHERE (status = ANY (ARRAY['queued'::text, 'retrying'::text]));


--
-- Name: video_experiment_assignments_arm_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX video_experiment_assignments_arm_idx ON public.video_experiment_assignments USING btree (experiment_key, arm);


--
-- Name: video_experiment_events_aggregate_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX video_experiment_events_aggregate_idx ON public.video_experiment_events USING btree (experiment_id, variant, event);


--
-- Name: video_generation_assets_job_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX video_generation_assets_job_idx ON public.video_generation_assets USING btree (job_id, created_at DESC);


--
-- Name: video_generation_assets_job_kind_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX video_generation_assets_job_kind_uidx ON public.video_generation_assets USING btree (job_id, kind);


--
-- Name: video_generation_jobs_article_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX video_generation_jobs_article_idx ON public.video_generation_jobs USING btree (article_id, created_at DESC);


--
-- Name: video_generation_jobs_one_active_per_article; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX video_generation_jobs_one_active_per_article ON public.video_generation_jobs USING btree (article_id) WHERE (status = ANY (ARRAY['queued'::text, 'processing'::text, 'needs_review'::text]));


--
-- Name: video_generation_jobs_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX video_generation_jobs_status_idx ON public.video_generation_jobs USING btree (status, created_at);


--
-- Name: video_generation_jobs_video_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX video_generation_jobs_video_id_idx ON public.video_generation_jobs USING btree (video_id) WHERE (video_id IS NOT NULL);


--
-- Name: video_pipeline_events_time_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX video_pipeline_events_time_idx ON public.video_pipeline_events USING btree (created_at DESC);


--
-- Name: video_pipeline_publication_event_once; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX video_pipeline_publication_event_once ON public.video_pipeline_events USING btree (job_id, ((details ->> 'sha256'::text))) WHERE (event_type = 'video_published'::text);


--
-- Name: videos_article_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX videos_article_id_idx ON public.videos USING btree (article_id);


--
-- Name: videos_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX videos_created_at_idx ON public.videos USING btree (created_at DESC);


--
-- Name: videos_one_per_article_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX videos_one_per_article_uidx ON public.videos USING btree (article_id) WHERE (article_id IS NOT NULL);


--
-- Name: videos_status_published_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX videos_status_published_idx ON public.videos USING btree (status, is_live DESC, published_at DESC);


--
-- Name: videos_youtube_id_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX videos_youtube_id_uidx ON public.videos USING btree (youtube_id) WHERE ((youtube_id IS NOT NULL) AND (youtube_id <> ''::text));


--
-- Name: ix_realtime_subscription_entity; Type: INDEX; Schema: realtime; Owner: -
--

CREATE INDEX ix_realtime_subscription_entity ON realtime.subscription USING btree (entity);


--
-- Name: messages_replay_index; Type: INDEX; Schema: realtime; Owner: -
--

CREATE INDEX messages_replay_index ON ONLY realtime.messages USING btree (topic, inserted_at DESC, COALESCE(expires_at, 'infinity'::timestamp without time zone)) WHERE ((extension = 'broadcast'::text) AND (private = true));


--
-- Name: messages_2026_11_16_topic_inserted_at_coalesce_idx; Type: INDEX; Schema: realtime; Owner: -
--

CREATE INDEX messages_2026_11_16_topic_inserted_at_coalesce_idx ON realtime.messages_2026_11_16 USING btree (topic, inserted_at DESC, COALESCE(expires_at, 'infinity'::timestamp without time zone)) WHERE ((extension = 'broadcast'::text) AND (private = true));


--
-- Name: messages_2026_11_17_topic_inserted_at_coalesce_idx; Type: INDEX; Schema: realtime; Owner: -
--

CREATE INDEX messages_2026_11_17_topic_inserted_at_coalesce_idx ON realtime.messages_2026_11_17 USING btree (topic, inserted_at DESC, COALESCE(expires_at, 'infinity'::timestamp without time zone)) WHERE ((extension = 'broadcast'::text) AND (private = true));


--
-- Name: messages_2026_11_18_topic_inserted_at_coalesce_idx; Type: INDEX; Schema: realtime; Owner: -
--

CREATE INDEX messages_2026_11_18_topic_inserted_at_coalesce_idx ON realtime.messages_2026_11_18 USING btree (topic, inserted_at DESC, COALESCE(expires_at, 'infinity'::timestamp without time zone)) WHERE ((extension = 'broadcast'::text) AND (private = true));


--
-- Name: messages_2026_11_19_topic_inserted_at_coalesce_idx; Type: INDEX; Schema: realtime; Owner: -
--

CREATE INDEX messages_2026_11_19_topic_inserted_at_coalesce_idx ON realtime.messages_2026_11_19 USING btree (topic, inserted_at DESC, COALESCE(expires_at, 'infinity'::timestamp without time zone)) WHERE ((extension = 'broadcast'::text) AND (private = true));


--
-- Name: messages_2026_11_20_topic_inserted_at_coalesce_idx; Type: INDEX; Schema: realtime; Owner: -
--

CREATE INDEX messages_2026_11_20_topic_inserted_at_coalesce_idx ON realtime.messages_2026_11_20 USING btree (topic, inserted_at DESC, COALESCE(expires_at, 'infinity'::timestamp without time zone)) WHERE ((extension = 'broadcast'::text) AND (private = true));


--
-- Name: messages_2026_11_21_topic_inserted_at_coalesce_idx; Type: INDEX; Schema: realtime; Owner: -
--

CREATE INDEX messages_2026_11_21_topic_inserted_at_coalesce_idx ON realtime.messages_2026_11_21 USING btree (topic, inserted_at DESC, COALESCE(expires_at, 'infinity'::timestamp without time zone)) WHERE ((extension = 'broadcast'::text) AND (private = true));


--
-- Name: messages_2026_11_22_topic_inserted_at_coalesce_idx; Type: INDEX; Schema: realtime; Owner: -
--

CREATE INDEX messages_2026_11_22_topic_inserted_at_coalesce_idx ON realtime.messages_2026_11_22 USING btree (topic, inserted_at DESC, COALESCE(expires_at, 'infinity'::timestamp without time zone)) WHERE ((extension = 'broadcast'::text) AND (private = true));


--
-- Name: subscription_subscription_id_entity_filters_hash_key; Type: INDEX; Schema: realtime; Owner: -
--

CREATE UNIQUE INDEX subscription_subscription_id_entity_filters_hash_key ON realtime.subscription USING btree (subscription_id, entity, realtime.filters_hash(filters), action_filter, COALESCE(selected_columns, '{}'::text[]));


--
-- Name: bname; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX bname ON storage.buckets USING btree (name);


--
-- Name: bucket_lifecycle_states_due_idx; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX bucket_lifecycle_states_due_idx ON storage.bucket_lifecycle_states USING btree (next_run_at, bucket_id) WHERE (next_run_at IS NOT NULL);


--
-- Name: buckets_analytics_unique_name_idx; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX buckets_analytics_unique_name_idx ON storage.buckets_analytics USING btree (name) WHERE (deleted_at IS NULL);


--
-- Name: idx_multipart_uploads_list; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX idx_multipart_uploads_list ON storage.s3_multipart_uploads USING btree (bucket_id, key, created_at);


--
-- Name: idx_objects_bucket_id_name; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX idx_objects_bucket_id_name ON storage.objects USING btree (bucket_id, name COLLATE "C");


--
-- Name: idx_objects_bucket_id_name_lower; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX idx_objects_bucket_id_name_lower ON storage.objects USING btree (bucket_id, lower(name) COLLATE "C");


--
-- Name: idx_objects_current_version; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX idx_objects_current_version ON storage.objects USING btree (bucket_id, name COLLATE "C") WHERE (archived_at IS NULL);


--
-- Name: idx_objects_delete_markers; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX idx_objects_delete_markers ON storage.objects USING btree (bucket_id, name COLLATE "C") WHERE is_delete_marker;


--
-- Name: idx_objects_null_version; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX idx_objects_null_version ON storage.objects USING btree (bucket_id, name COLLATE "C") WHERE (NOT is_versioned);


--
-- Name: lifecycle_abandoned_artifacts_attempted_at_idx; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX lifecycle_abandoned_artifacts_attempted_at_idx ON storage.lifecycle_abandoned_artifacts USING btree (attempted_at);


--
-- Name: name_prefix_search; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX name_prefix_search ON storage.objects USING btree (name text_pattern_ops);


--
-- Name: objects_archived_due_idx; Type: INDEX; Schema: storage; Owner: -
--

CREATE INDEX objects_archived_due_idx ON storage.objects USING btree (bucket_id, archived_at, name COLLATE "C") INCLUDE (id, version, is_delete_marker) WHERE (archived_at IS NOT NULL);


--
-- Name: objects_archived_order_uq; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX objects_archived_order_uq ON storage.objects USING btree (bucket_id, name COLLATE "C", archived_at) WHERE (archived_at IS NOT NULL);


--
-- Name: objects_bucket_id_name_version_key; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX objects_bucket_id_name_version_key ON storage.objects USING btree (bucket_id, name COLLATE "C", version) NULLS NOT DISTINCT;


--
-- Name: vector_indexes_name_bucket_id_idx; Type: INDEX; Schema: storage; Owner: -
--

CREATE UNIQUE INDEX vector_indexes_name_bucket_id_idx ON storage.vector_indexes USING btree (name, bucket_id);


--
-- Name: messages_2026_11_16_pkey; Type: INDEX ATTACH; Schema: realtime; Owner: -
--

ALTER INDEX realtime.messages_pkey ATTACH PARTITION realtime.messages_2026_11_16_pkey;


--
-- Name: messages_2026_11_16_topic_inserted_at_coalesce_idx; Type: INDEX ATTACH; Schema: realtime; Owner: -
--

ALTER INDEX realtime.messages_replay_index ATTACH PARTITION realtime.messages_2026_11_16_topic_inserted_at_coalesce_idx;


--
-- Name: messages_2026_11_17_pkey; Type: INDEX ATTACH; Schema: realtime; Owner: -
--

ALTER INDEX realtime.messages_pkey ATTACH PARTITION realtime.messages_2026_11_17_pkey;


--
-- Name: messages_2026_11_17_topic_inserted_at_coalesce_idx; Type: INDEX ATTACH; Schema: realtime; Owner: -
--

ALTER INDEX realtime.messages_replay_index ATTACH PARTITION realtime.messages_2026_11_17_topic_inserted_at_coalesce_idx;


--
-- Name: messages_2026_11_18_pkey; Type: INDEX ATTACH; Schema: realtime; Owner: -
--

ALTER INDEX realtime.messages_pkey ATTACH PARTITION realtime.messages_2026_11_18_pkey;


--
-- Name: messages_2026_11_18_topic_inserted_at_coalesce_idx; Type: INDEX ATTACH; Schema: realtime; Owner: -
--

ALTER INDEX realtime.messages_replay_index ATTACH PARTITION realtime.messages_2026_11_18_topic_inserted_at_coalesce_idx;


--
-- Name: messages_2026_11_19_pkey; Type: INDEX ATTACH; Schema: realtime; Owner: -
--

ALTER INDEX realtime.messages_pkey ATTACH PARTITION realtime.messages_2026_11_19_pkey;


--
-- Name: messages_2026_11_19_topic_inserted_at_coalesce_idx; Type: INDEX ATTACH; Schema: realtime; Owner: -
--

ALTER INDEX realtime.messages_replay_index ATTACH PARTITION realtime.messages_2026_11_19_topic_inserted_at_coalesce_idx;


--
-- Name: messages_2026_11_20_pkey; Type: INDEX ATTACH; Schema: realtime; Owner: -
--

ALTER INDEX realtime.messages_pkey ATTACH PARTITION realtime.messages_2026_11_20_pkey;


--
-- Name: messages_2026_11_20_topic_inserted_at_coalesce_idx; Type: INDEX ATTACH; Schema: realtime; Owner: -
--

ALTER INDEX realtime.messages_replay_index ATTACH PARTITION realtime.messages_2026_11_20_topic_inserted_at_coalesce_idx;


--
-- Name: messages_2026_11_21_pkey; Type: INDEX ATTACH; Schema: realtime; Owner: -
--

ALTER INDEX realtime.messages_pkey ATTACH PARTITION realtime.messages_2026_11_21_pkey;


--
-- Name: messages_2026_11_21_topic_inserted_at_coalesce_idx; Type: INDEX ATTACH; Schema: realtime; Owner: -
--

ALTER INDEX realtime.messages_replay_index ATTACH PARTITION realtime.messages_2026_11_21_topic_inserted_at_coalesce_idx;


--
-- Name: messages_2026_11_22_pkey; Type: INDEX ATTACH; Schema: realtime; Owner: -
--

ALTER INDEX realtime.messages_pkey ATTACH PARTITION realtime.messages_2026_11_22_pkey;


--
-- Name: messages_2026_11_22_topic_inserted_at_coalesce_idx; Type: INDEX ATTACH; Schema: realtime; Owner: -
--

ALTER INDEX realtime.messages_replay_index ATTACH PARTITION realtime.messages_2026_11_22_topic_inserted_at_coalesce_idx;


--
-- Name: users on_auth_user_created; Type: TRIGGER; Schema: auth; Owner: -
--

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


--
-- Name: api_vault api_vault_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER api_vault_updated_at BEFORE UPDATE ON public.api_vault FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: articles articles_field_report_publish_guard; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER articles_field_report_publish_guard BEFORE INSERT OR UPDATE ON public.articles FOR EACH ROW EXECUTE FUNCTION public.articles_field_report_publish_guard();


--
-- Name: articles articles_set_slug_from_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER articles_set_slug_from_id BEFORE INSERT ON public.articles FOR EACH ROW EXECUTE FUNCTION public.set_article_slug_from_id();


--
-- Name: articles articles_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER articles_updated_at BEFORE UPDATE ON public.articles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: breaking_ticker breaking_ticker_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER breaking_ticker_updated_at BEFORE UPDATE ON public.breaking_ticker FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: video_delivery_assets enforce_video_asset_approval; Type: TRIGGER; Schema: public; Owner: -
--

CREATE CONSTRAINT TRIGGER enforce_video_asset_approval AFTER INSERT OR DELETE OR UPDATE ON public.video_delivery_assets DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.require_video_quality_approval();


--
-- Name: videos enforce_video_quality_approval; Type: TRIGGER; Schema: public; Owner: -
--

CREATE CONSTRAINT TRIGGER enforce_video_quality_approval AFTER INSERT OR UPDATE ON public.videos DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.require_video_quality_approval();


--
-- Name: field_reports field_reports_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER field_reports_updated_at BEFORE UPDATE ON public.field_reports FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: live_sessions live_sessions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER live_sessions_updated_at BEFORE UPDATE ON public.live_sessions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: profiles profiles_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: field_reports trg_field_report_to_pending_article; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_field_report_to_pending_article AFTER INSERT OR UPDATE OF status ON public.field_reports FOR EACH ROW EXECUTE FUNCTION public.create_pending_article_from_field_report();


--
-- Name: source_registry trg_source_registry_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_source_registry_touch BEFORE UPDATE ON public.source_registry FOR EACH ROW EXECUTE FUNCTION public.touch_source_registry();


--
-- Name: subscriptions trg_subscription_created; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_subscription_created AFTER INSERT ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION public.on_subscription_created();


--
-- Name: api_vault trg_sync_ai_gateway_key_state; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_sync_ai_gateway_key_state AFTER INSERT OR UPDATE OF service_name, is_active, key_encrypted ON public.api_vault FOR EACH ROW EXECUTE FUNCTION public.sync_ai_gateway_key_state();


--
-- Name: video_experiments validate_video_experiment; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER validate_video_experiment BEFORE INSERT OR UPDATE ON public.video_experiments FOR EACH ROW EXECUTE FUNCTION public.validate_video_experiment();


--
-- Name: subscription tr_check_filters; Type: TRIGGER; Schema: realtime; Owner: -
--

CREATE TRIGGER tr_check_filters BEFORE INSERT OR UPDATE ON realtime.subscription FOR EACH ROW EXECUTE FUNCTION realtime.subscription_check_filters();


--
-- Name: buckets enforce_bucket_name_length_trigger; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER enforce_bucket_name_length_trigger BEFORE INSERT OR UPDATE OF name ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.enforce_bucket_name_length();


--
-- Name: buckets enforce_versioning_status_transition; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER enforce_versioning_status_transition BEFORE UPDATE OF versioning_status ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.enforce_versioning_status_transition();


--
-- Name: buckets protect_active_lifecycle_states; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER protect_active_lifecycle_states BEFORE DELETE ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.protect_active_lifecycle_states();


--
-- Name: buckets protect_bucket_control_insert; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER protect_bucket_control_insert BEFORE INSERT ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.protect_bucket_control_columns('service_role');


--
-- Name: buckets protect_bucket_control_update; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER protect_bucket_control_update BEFORE UPDATE OF lifecycle_configuration, lifecycle_configuration_generation ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.protect_bucket_control_columns();


--
-- Name: buckets protect_bucket_control_update_role; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER protect_bucket_control_update_role AFTER UPDATE OF lifecycle_configuration, lifecycle_configuration_generation ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.enforce_bucket_lifecycle_service_role('service_role');


--
-- Name: buckets protect_buckets_delete; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER protect_buckets_delete BEFORE DELETE ON storage.buckets FOR EACH STATEMENT EXECUTE FUNCTION storage.protect_delete();


--
-- Name: objects protect_objects_delete; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER protect_objects_delete BEFORE DELETE ON storage.objects FOR EACH STATEMENT EXECUTE FUNCTION storage.protect_delete();


--
-- Name: objects update_objects_updated_at; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER update_objects_updated_at BEFORE UPDATE ON storage.objects FOR EACH ROW EXECUTE FUNCTION storage.update_updated_at_column();


--
-- Name: buckets wake_lifecycle_on_policy_write; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER wake_lifecycle_on_policy_write AFTER INSERT OR UPDATE OF lifecycle_configuration_generation ON storage.buckets FOR EACH ROW EXECUTE FUNCTION storage.wake_lifecycle_state();


--
-- Name: buckets wake_lifecycle_on_versioning_enable; Type: TRIGGER; Schema: storage; Owner: -
--

CREATE TRIGGER wake_lifecycle_on_versioning_enable AFTER UPDATE OF versioning_status ON storage.buckets FOR EACH ROW WHEN ((new.lifecycle_configuration IS NOT NULL)) EXECUTE FUNCTION storage.wake_lifecycle_state();


--
-- Name: identities identities_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.identities
    ADD CONSTRAINT identities_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: mfa_amr_claims mfa_amr_claims_session_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_amr_claims
    ADD CONSTRAINT mfa_amr_claims_session_id_fkey FOREIGN KEY (session_id) REFERENCES auth.sessions(id) ON DELETE CASCADE;


--
-- Name: mfa_challenges mfa_challenges_auth_factor_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_challenges
    ADD CONSTRAINT mfa_challenges_auth_factor_id_fkey FOREIGN KEY (factor_id) REFERENCES auth.mfa_factors(id) ON DELETE CASCADE;


--
-- Name: mfa_factors mfa_factors_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_factors
    ADD CONSTRAINT mfa_factors_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: mfa_recovery_code_sets mfa_recovery_code_sets_mfa_factor_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_recovery_code_sets
    ADD CONSTRAINT mfa_recovery_code_sets_mfa_factor_id_fkey FOREIGN KEY (mfa_factor_id) REFERENCES auth.mfa_factors(id) ON DELETE CASCADE;


--
-- Name: mfa_recovery_code_sets mfa_recovery_code_sets_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_recovery_code_sets
    ADD CONSTRAINT mfa_recovery_code_sets_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: mfa_recovery_codes mfa_recovery_codes_mfa_recovery_code_set_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_recovery_codes
    ADD CONSTRAINT mfa_recovery_codes_mfa_recovery_code_set_id_fkey FOREIGN KEY (mfa_recovery_code_set_id) REFERENCES auth.mfa_recovery_code_sets(id) ON DELETE CASCADE;


--
-- Name: oauth_authorizations oauth_authorizations_client_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_authorizations
    ADD CONSTRAINT oauth_authorizations_client_id_fkey FOREIGN KEY (client_id) REFERENCES auth.oauth_clients(id) ON DELETE CASCADE;


--
-- Name: oauth_authorizations oauth_authorizations_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_authorizations
    ADD CONSTRAINT oauth_authorizations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: oauth_consents oauth_consents_client_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_consents
    ADD CONSTRAINT oauth_consents_client_id_fkey FOREIGN KEY (client_id) REFERENCES auth.oauth_clients(id) ON DELETE CASCADE;


--
-- Name: oauth_consents oauth_consents_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_consents
    ADD CONSTRAINT oauth_consents_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: one_time_tokens one_time_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.one_time_tokens
    ADD CONSTRAINT one_time_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: refresh_tokens refresh_tokens_session_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.refresh_tokens
    ADD CONSTRAINT refresh_tokens_session_id_fkey FOREIGN KEY (session_id) REFERENCES auth.sessions(id) ON DELETE CASCADE;


--
-- Name: saml_providers saml_providers_sso_provider_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.saml_providers
    ADD CONSTRAINT saml_providers_sso_provider_id_fkey FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE;


--
-- Name: saml_relay_states saml_relay_states_flow_state_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.saml_relay_states
    ADD CONSTRAINT saml_relay_states_flow_state_id_fkey FOREIGN KEY (flow_state_id) REFERENCES auth.flow_state(id) ON DELETE CASCADE;


--
-- Name: saml_relay_states saml_relay_states_sso_provider_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.saml_relay_states
    ADD CONSTRAINT saml_relay_states_sso_provider_id_fkey FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE;


--
-- Name: scim_tokens scim_tokens_sso_provider_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.scim_tokens
    ADD CONSTRAINT scim_tokens_sso_provider_id_fkey FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE;


--
-- Name: scim_users scim_users_sso_provider_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.scim_users
    ADD CONSTRAINT scim_users_sso_provider_id_fkey FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE;


--
-- Name: scim_users scim_users_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.scim_users
    ADD CONSTRAINT scim_users_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: sessions sessions_oauth_client_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.sessions
    ADD CONSTRAINT sessions_oauth_client_id_fkey FOREIGN KEY (oauth_client_id) REFERENCES auth.oauth_clients(id) ON DELETE CASCADE;


--
-- Name: sessions sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.sessions
    ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: sso_domains sso_domains_sso_provider_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.sso_domains
    ADD CONSTRAINT sso_domains_sso_provider_id_fkey FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE;


--
-- Name: webauthn_challenges webauthn_challenges_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.webauthn_challenges
    ADD CONSTRAINT webauthn_challenges_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: webauthn_credentials webauthn_credentials_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.webauthn_credentials
    ADD CONSTRAINT webauthn_credentials_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ai_audit_log ai_audit_log_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_audit_log
    ADD CONSTRAINT ai_audit_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: ai_gateway_key_state ai_gateway_key_state_api_vault_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_gateway_key_state
    ADD CONSTRAINT ai_gateway_key_state_api_vault_id_fkey FOREIGN KEY (api_vault_id) REFERENCES public.api_vault(id) ON DELETE CASCADE;


--
-- Name: ai_gateway_usage_events ai_gateway_usage_events_api_vault_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_gateway_usage_events
    ADD CONSTRAINT ai_gateway_usage_events_api_vault_id_fkey FOREIGN KEY (api_vault_id) REFERENCES public.api_vault(id) ON DELETE SET NULL;


--
-- Name: articles articles_field_report_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_field_report_id_fkey FOREIGN KEY (field_report_id) REFERENCES public.field_reports(id) ON DELETE SET NULL;


--
-- Name: articles articles_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_source_id_fkey FOREIGN KEY (source_id) REFERENCES public.news_sources(id) ON DELETE SET NULL;


--
-- Name: audit_log audit_log_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- Name: field_reports field_reports_ai_duplicate_of_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.field_reports
    ADD CONSTRAINT field_reports_ai_duplicate_of_fkey FOREIGN KEY (ai_duplicate_of) REFERENCES public.field_reports(id) ON DELETE SET NULL;


--
-- Name: field_reports field_reports_reporter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.field_reports
    ADD CONSTRAINT field_reports_reporter_id_fkey FOREIGN KEY (reporter_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: live_sessions live_sessions_started_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_sessions
    ADD CONSTRAINT live_sessions_started_by_fkey FOREIGN KEY (started_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: news_ingest_queue news_ingest_queue_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.news_ingest_queue
    ADD CONSTRAINT news_ingest_queue_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE SET NULL;


--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: reading_history reading_history_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reading_history
    ADD CONSTRAINT reading_history_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: social_posts social_posts_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.social_posts
    ADD CONSTRAINT social_posts_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE;


--
-- Name: subscriptions subscriptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: video_broll_reservations video_broll_reservations_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_broll_reservations
    ADD CONSTRAINT video_broll_reservations_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.video_generation_jobs(id);


--
-- Name: video_delivery_assets video_delivery_assets_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_delivery_assets
    ADD CONSTRAINT video_delivery_assets_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.video_generation_jobs(id);


--
-- Name: video_delivery_assets video_delivery_assets_video_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_delivery_assets
    ADD CONSTRAINT video_delivery_assets_video_id_fkey FOREIGN KEY (video_id) REFERENCES public.videos(id);


--
-- Name: video_delivery_outbox video_delivery_outbox_video_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_delivery_outbox
    ADD CONSTRAINT video_delivery_outbox_video_id_fkey FOREIGN KEY (video_id) REFERENCES public.videos(id);


--
-- Name: video_experiment_assignments video_experiment_assignments_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_experiment_assignments
    ADD CONSTRAINT video_experiment_assignments_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE;


--
-- Name: video_experiment_assignments video_experiment_assignments_experiment_key_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_experiment_assignments
    ADD CONSTRAINT video_experiment_assignments_experiment_key_fkey FOREIGN KEY (experiment_key) REFERENCES public.video_experiments_legacy_20261118(key) ON DELETE CASCADE;


--
-- Name: video_experiment_events video_experiment_events_experiment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_experiment_events
    ADD CONSTRAINT video_experiment_events_experiment_id_fkey FOREIGN KEY (experiment_id) REFERENCES public.video_experiments(id);


--
-- Name: video_experiment_events video_experiment_events_video_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_experiment_events
    ADD CONSTRAINT video_experiment_events_video_id_fkey FOREIGN KEY (video_id) REFERENCES public.videos(id);


--
-- Name: video_experiments video_experiments_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_experiments
    ADD CONSTRAINT video_experiments_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: video_generation_assets video_generation_assets_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_generation_assets
    ADD CONSTRAINT video_generation_assets_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.video_generation_jobs(id) ON DELETE CASCADE;


--
-- Name: video_generation_jobs video_generation_jobs_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_generation_jobs
    ADD CONSTRAINT video_generation_jobs_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE;


--
-- Name: video_generation_jobs video_generation_jobs_video_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_generation_jobs
    ADD CONSTRAINT video_generation_jobs_video_id_fkey FOREIGN KEY (video_id) REFERENCES public.videos(id) ON DELETE SET NULL;


--
-- Name: video_pipeline_events video_pipeline_events_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_pipeline_events
    ADD CONSTRAINT video_pipeline_events_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE SET NULL;


--
-- Name: video_pipeline_events video_pipeline_events_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_pipeline_events
    ADD CONSTRAINT video_pipeline_events_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.video_generation_jobs(id) ON DELETE SET NULL;


--
-- Name: video_story_reservations video_story_reservations_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_story_reservations
    ADD CONSTRAINT video_story_reservations_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.video_generation_jobs(id);


--
-- Name: video_visual_reservations video_visual_reservations_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.video_visual_reservations
    ADD CONSTRAINT video_visual_reservations_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.video_generation_jobs(id);


--
-- Name: videos videos_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.videos
    ADD CONSTRAINT videos_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE;


--
-- Name: bucket_lifecycle_states bucket_lifecycle_states_bucket_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.bucket_lifecycle_states
    ADD CONSTRAINT bucket_lifecycle_states_bucket_id_fkey FOREIGN KEY (bucket_id) REFERENCES storage.buckets(id) ON DELETE CASCADE;


--
-- Name: objects objects_bucketId_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.objects
    ADD CONSTRAINT "objects_bucketId_fkey" FOREIGN KEY (bucket_id) REFERENCES storage.buckets(id);


--
-- Name: s3_multipart_uploads s3_multipart_uploads_bucket_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.s3_multipart_uploads
    ADD CONSTRAINT s3_multipart_uploads_bucket_id_fkey FOREIGN KEY (bucket_id) REFERENCES storage.buckets(id);


--
-- Name: s3_multipart_uploads_parts s3_multipart_uploads_parts_bucket_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.s3_multipart_uploads_parts
    ADD CONSTRAINT s3_multipart_uploads_parts_bucket_id_fkey FOREIGN KEY (bucket_id) REFERENCES storage.buckets(id);


--
-- Name: s3_multipart_uploads_parts s3_multipart_uploads_parts_upload_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.s3_multipart_uploads_parts
    ADD CONSTRAINT s3_multipart_uploads_parts_upload_id_fkey FOREIGN KEY (upload_id) REFERENCES storage.s3_multipart_uploads(id) ON DELETE CASCADE;


--
-- Name: vector_indexes vector_indexes_bucket_id_fkey; Type: FK CONSTRAINT; Schema: storage; Owner: -
--

ALTER TABLE ONLY storage.vector_indexes
    ADD CONSTRAINT vector_indexes_bucket_id_fkey FOREIGN KEY (bucket_id) REFERENCES storage.buckets_vectors(id);


--
-- Name: audit_log_entries; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.audit_log_entries ENABLE ROW LEVEL SECURITY;

--
-- Name: flow_state; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.flow_state ENABLE ROW LEVEL SECURITY;

--
-- Name: identities; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.identities ENABLE ROW LEVEL SECURITY;

--
-- Name: instances; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.instances ENABLE ROW LEVEL SECURITY;

--
-- Name: mfa_amr_claims; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.mfa_amr_claims ENABLE ROW LEVEL SECURITY;

--
-- Name: mfa_challenges; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.mfa_challenges ENABLE ROW LEVEL SECURITY;

--
-- Name: mfa_factors; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.mfa_factors ENABLE ROW LEVEL SECURITY;

--
-- Name: one_time_tokens; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.one_time_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: refresh_tokens; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.refresh_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: saml_providers; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.saml_providers ENABLE ROW LEVEL SECURITY;

--
-- Name: saml_relay_states; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.saml_relay_states ENABLE ROW LEVEL SECURITY;

--
-- Name: schema_migrations; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.schema_migrations ENABLE ROW LEVEL SECURITY;

--
-- Name: sessions; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: sso_domains; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.sso_domains ENABLE ROW LEVEL SECURITY;

--
-- Name: sso_providers; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.sso_providers ENABLE ROW LEVEL SECURITY;

--
-- Name: users; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.users ENABLE ROW LEVEL SECURITY;

--
-- Name: video_distribution_config; Type: ROW SECURITY; Schema: private; Owner: -
--

ALTER TABLE private.video_distribution_config ENABLE ROW LEVEL SECURITY;

--
-- Name: articles Allow Public Select Articles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow Public Select Articles" ON public.articles FOR SELECT USING ((status = 'published'::text));


--
-- Name: epapers Allow Public Select Epapers; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow Public Select Epapers" ON public.epapers FOR SELECT USING (true);


--
-- Name: source_registry Public can read source_registry; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public can read source_registry" ON public.source_registry FOR SELECT USING (true);


--
-- Name: articles Service Role Full Access Articles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service Role Full Access Articles" ON public.articles USING ((auth.role() = 'service_role'::text));


--
-- Name: videos Service Role Full Access Videos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service Role Full Access Videos" ON public.videos USING ((auth.role() = 'service_role'::text));


--
-- Name: source_registry Service role can write source_registry; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role can write source_registry" ON public.source_registry USING ((auth.role() = 'service_role'::text));


--
-- Name: ai_audit_log Staff and admins can view ai_audit_log; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Staff and admins can view ai_audit_log" ON public.ai_audit_log FOR SELECT USING ((public.current_app_role() = ANY (ARRAY['desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role])));


--
-- Name: field_reports admin deletes any report; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin deletes any report" ON public.field_reports FOR DELETE TO authenticated USING ((public.current_app_role() = 'admin'::public.app_role));


--
-- Name: audit_log admin reads audit log; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin reads audit log" ON public.audit_log FOR SELECT USING ((public.current_app_role() = 'admin'::public.app_role));


--
-- Name: breaking_ticker admin update ticker; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin update ticker" ON public.breaking_ticker FOR UPDATE TO authenticated USING ((public.current_app_role() = 'admin'::public.app_role));


--
-- Name: ads; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ads ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_audit_log; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_audit_log ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_gateway_daily_budget; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_gateway_daily_budget ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_gateway_daily_usage; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_gateway_daily_usage ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_gateway_key_state; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_gateway_key_state ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_gateway_policies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_gateway_policies ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_gateway_usage_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_gateway_usage_events ENABLE ROW LEVEL SECURITY;

--
-- Name: ads anyone reads active ads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "anyone reads active ads" ON public.ads FOR SELECT USING (((is_active = true) OR (auth.role() = 'service_role'::text)));


--
-- Name: api_vault; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.api_vault ENABLE ROW LEVEL SECURITY;

--
-- Name: articles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;

--
-- Name: audit_log; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

--
-- Name: breaking_ticker; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.breaking_ticker ENABLE ROW LEVEL SECURITY;

--
-- Name: api_vault deny all api_vault clients; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "deny all api_vault clients" ON public.api_vault TO authenticated, anon USING (false) WITH CHECK (false);


--
-- Name: news_ingest_queue deny client news_ingest_queue; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "deny client news_ingest_queue" ON public.news_ingest_queue TO authenticated, anon USING (false) WITH CHECK (false);


--
-- Name: news_pipeline_runs deny client news_pipeline_runs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "deny client news_pipeline_runs" ON public.news_pipeline_runs TO authenticated, anon USING (false) WITH CHECK (false);


--
-- Name: deployment_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.deployment_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: video_experiment_events editor_read_experiment_events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY editor_read_experiment_events ON public.video_experiment_events FOR SELECT TO authenticated USING (((public.current_app_role())::text = ANY (ARRAY['desk_editor'::text, 'chief_editor'::text, 'admin'::text])));


--
-- Name: video_pipeline_events editor_read_pipeline_events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY editor_read_pipeline_events ON public.video_pipeline_events FOR SELECT TO authenticated USING (((public.current_app_role())::text = ANY (ARRAY['desk_editor'::text, 'chief_editor'::text, 'admin'::text])));


--
-- Name: video_experiments editor_read_video_experiments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY editor_read_video_experiments ON public.video_experiments FOR SELECT TO authenticated USING (((public.current_app_role())::text = ANY (ARRAY['desk_editor'::text, 'chief_editor'::text, 'admin'::text])));


--
-- Name: articles editorial insert articles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "editorial insert articles" ON public.articles FOR INSERT TO authenticated WITH CHECK ((public.current_app_role() = ANY (ARRAY['desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role])));


--
-- Name: live_sessions editorial manage live sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "editorial manage live sessions" ON public.live_sessions TO authenticated USING ((public.current_app_role() = ANY (ARRAY['desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role]))) WITH CHECK ((public.current_app_role() = ANY (ARRAY['desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role])));


--
-- Name: videos editorial manage videos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "editorial manage videos" ON public.videos TO authenticated USING ((public.current_app_role() = ANY (ARRAY['desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role]))) WITH CHECK ((public.current_app_role() = ANY (ARRAY['desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role])));


--
-- Name: news_pipeline_runs editorial read news_pipeline_runs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "editorial read news_pipeline_runs" ON public.news_pipeline_runs FOR SELECT TO authenticated USING ((public.current_app_role() = ANY (ARRAY['desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role])));


--
-- Name: articles editorial update articles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "editorial update articles" ON public.articles FOR UPDATE TO authenticated USING ((public.current_app_role() = ANY (ARRAY['desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role])));


--
-- Name: field_reports editorial updates status; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "editorial updates status" ON public.field_reports FOR UPDATE TO authenticated USING ((public.current_app_role() = ANY (ARRAY['desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role]))) WITH CHECK ((public.current_app_role() = ANY (ARRAY['desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role])));


--
-- Name: email_queue; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.email_queue ENABLE ROW LEVEL SECURITY;

--
-- Name: epapers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.epapers ENABLE ROW LEVEL SECURITY;

--
-- Name: field_reports; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.field_reports ENABLE ROW LEVEL SECURITY;

--
-- Name: live_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: login_attempts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;

--
-- Name: news_sources news sources service manage; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "news sources service manage" ON public.news_sources TO service_role USING (true) WITH CHECK (true);


--
-- Name: news_ingest_queue; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.news_ingest_queue ENABLE ROW LEVEL SECURITY;

--
-- Name: news_pipeline_runs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.news_pipeline_runs ENABLE ROW LEVEL SECURITY;

--
-- Name: news_sources; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.news_sources ENABLE ROW LEVEL SECURITY;

--
-- Name: newsletter_subscribers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

--
-- Name: newsletter_worker_config; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.newsletter_worker_config ENABLE ROW LEVEL SECURITY;

--
-- Name: newsroom_cadence_state; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.newsroom_cadence_state ENABLE ROW LEVEL SECURITY;

--
-- Name: notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: ops_alerts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ops_alerts ENABLE ROW LEVEL SECURITY;

--
-- Name: field_reports owner deletes own draft; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "owner deletes own draft" ON public.field_reports FOR DELETE TO authenticated USING (((reporter_id = auth.uid()) AND (status = 'draft'::public.report_status)));


--
-- Name: field_reports owner edits own draft; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "owner edits own draft" ON public.field_reports FOR UPDATE TO authenticated USING (((reporter_id = auth.uid()) AND (status = 'draft'::public.report_status))) WITH CHECK (((reporter_id = auth.uid()) AND (status = 'draft'::public.report_status)));


--
-- Name: pipeline_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pipeline_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles profiles read own or editorial; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "profiles read own or editorial" ON public.profiles FOR SELECT TO authenticated USING (((id = auth.uid()) OR (public.current_app_role() = ANY (ARRAY['staff_reporter'::public.app_role, 'desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role]))));


--
-- Name: profiles profiles update own fields; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "profiles update own fields" ON public.profiles FOR UPDATE TO authenticated USING ((id = auth.uid())) WITH CHECK (((id = auth.uid()) AND (role = ( SELECT profiles_1.role
   FROM public.profiles profiles_1
  WHERE (profiles_1.id = auth.uid())))));


--
-- Name: breaking_ticker public read active ticker; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "public read active ticker" ON public.breaking_ticker FOR SELECT USING ((is_active = true));


--
-- Name: live_sessions public read live sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "public read live sessions" ON public.live_sessions FOR SELECT USING (((status <> 'ended'::public.live_status) OR (status = 'live'::public.live_status)));


--
-- Name: articles public read published articles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "public read published articles" ON public.articles FOR SELECT USING ((status = 'published'::text));


--
-- Name: epapers public_read_epapers; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_read_epapers ON public.epapers FOR SELECT TO authenticated, anon USING (true);


--
-- Name: videos public_read_videos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY public_read_videos ON public.videos FOR SELECT TO authenticated, anon USING ((status = ANY (ARRAY['published'::text, 'live'::text])));


--
-- Name: reading_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.reading_history ENABLE ROW LEVEL SECURITY;

--
-- Name: field_reports report owner or staff or published; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "report owner or staff or published" ON public.field_reports FOR SELECT TO authenticated USING (((reporter_id = auth.uid()) OR (public.current_app_role() = ANY (ARRAY['staff_reporter'::public.app_role, 'desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role])) OR (status = 'published'::public.report_status)));


--
-- Name: field_reports reporters insert own report; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "reporters insert own report" ON public.field_reports FOR INSERT TO authenticated WITH CHECK (((reporter_id = auth.uid()) AND (public.current_app_role() = ANY (ARRAY['citizen_reporter'::public.app_role, 'staff_reporter'::public.app_role]))));


--
-- Name: notifications service inserts notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "service inserts notifications" ON public.notifications FOR INSERT TO service_role WITH CHECK (true);


--
-- Name: ads service manages ads; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "service manages ads" ON public.ads USING ((auth.role() = 'service_role'::text));


--
-- Name: login_attempts service manages login attempts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "service manages login attempts" ON public.login_attempts USING ((auth.role() = 'service_role'::text));


--
-- Name: reading_history service manages reading history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "service manages reading history" ON public.reading_history USING ((auth.role() = 'service_role'::text));


--
-- Name: subscriptions service manages subscriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "service manages subscriptions" ON public.subscriptions USING ((auth.role() = 'service_role'::text));


--
-- Name: audit_log service writes audit log; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "service writes audit log" ON public.audit_log FOR INSERT WITH CHECK ((auth.role() = 'service_role'::text));


--
-- Name: newsroom_cadence_state service_only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY service_only ON public.newsroom_cadence_state TO service_role USING (true) WITH CHECK (true);


--
-- Name: video_broll_reservations service_only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY service_only ON public.video_broll_reservations TO service_role USING (true) WITH CHECK (true);


--
-- Name: video_delivery_assets service_only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY service_only ON public.video_delivery_assets TO service_role USING (true) WITH CHECK (true);


--
-- Name: video_delivery_outbox service_only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY service_only ON public.video_delivery_outbox TO service_role USING (true) WITH CHECK (true);


--
-- Name: video_story_reservations service_only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY service_only ON public.video_story_reservations TO service_role USING (true) WITH CHECK (true);


--
-- Name: video_visual_reservations service_only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY service_only ON public.video_visual_reservations TO service_role USING (true) WITH CHECK (true);


--
-- Name: articles service_role_manage_articles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY service_role_manage_articles ON public.articles TO service_role USING (true) WITH CHECK (true);


--
-- Name: epapers service_role_manage_epapers; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY service_role_manage_epapers ON public.epapers TO service_role USING (true) WITH CHECK (true);


--
-- Name: videos service_role_manage_videos; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY service_role_manage_videos ON public.videos TO service_role USING (true) WITH CHECK (true);


--
-- Name: social_platforms; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.social_platforms ENABLE ROW LEVEL SECURITY;

--
-- Name: social_posts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.social_posts ENABLE ROW LEVEL SECURITY;

--
-- Name: source_registry; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.source_registry ENABLE ROW LEVEL SECURITY;

--
-- Name: subscriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

--
-- Name: tts_usage; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.tts_usage ENABLE ROW LEVEL SECURITY;

--
-- Name: notifications user marks own read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "user marks own read" ON public.notifications FOR UPDATE TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));


--
-- Name: notifications user reads own notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "user reads own notifications" ON public.notifications FOR SELECT TO authenticated USING ((user_id = auth.uid()));


--
-- Name: reading_history user reads own reading history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "user reads own reading history" ON public.reading_history FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: subscriptions user reads own subscription; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "user reads own subscription" ON public.subscriptions FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: subscriptions user updates own subscription; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "user updates own subscription" ON public.subscriptions FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: reading_history user writes own reading history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "user writes own reading history" ON public.reading_history FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: video_generation_assets video_assets_service_role_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY video_assets_service_role_all ON public.video_generation_assets TO service_role USING (true) WITH CHECK (true);


--
-- Name: video_broll_reservations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_broll_reservations ENABLE ROW LEVEL SECURITY;

--
-- Name: video_delivery_assets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_delivery_assets ENABLE ROW LEVEL SECURITY;

--
-- Name: video_delivery_outbox; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_delivery_outbox ENABLE ROW LEVEL SECURITY;

--
-- Name: video_dispatch_state; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_dispatch_state ENABLE ROW LEVEL SECURITY;

--
-- Name: video_experiment_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_experiment_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: video_experiment_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_experiment_events ENABLE ROW LEVEL SECURITY;

--
-- Name: video_experiments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_experiments ENABLE ROW LEVEL SECURITY;

--
-- Name: video_experiments_legacy_20261118; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_experiments_legacy_20261118 ENABLE ROW LEVEL SECURITY;

--
-- Name: video_generation_assets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_generation_assets ENABLE ROW LEVEL SECURITY;

--
-- Name: video_generation_jobs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_generation_jobs ENABLE ROW LEVEL SECURITY;

--
-- Name: video_generation_jobs video_jobs_service_role_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY video_jobs_service_role_all ON public.video_generation_jobs TO service_role USING (true) WITH CHECK (true);


--
-- Name: video_peak_windows; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_peak_windows ENABLE ROW LEVEL SECURITY;

--
-- Name: video_pipeline_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_pipeline_events ENABLE ROW LEVEL SECURITY;

--
-- Name: video_story_reservations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_story_reservations ENABLE ROW LEVEL SECURITY;

--
-- Name: video_visual_reservations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.video_visual_reservations ENABLE ROW LEVEL SECURITY;

--
-- Name: videos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;

--
-- Name: messages; Type: ROW SECURITY; Schema: realtime; Owner: -
--

ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

--
-- Name: objects Public read videos; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY "Public read videos" ON storage.objects FOR SELECT USING ((bucket_id = 'videos'::text));


--
-- Name: objects admin deletes field-media; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY "admin deletes field-media" ON storage.objects FOR DELETE TO authenticated USING (((bucket_id = 'field-media'::text) AND (public.current_app_role() = 'admin'::public.app_role)));


--
-- Name: objects admin insert logos; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY "admin insert logos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'logos'::text) AND (public.current_app_role() = 'admin'::public.app_role)));


--
-- Name: objects admin update logos; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY "admin update logos" ON storage.objects FOR UPDATE TO authenticated USING (((bucket_id = 'logos'::text) AND (public.current_app_role() = 'admin'::public.app_role))) WITH CHECK (((bucket_id = 'logos'::text) AND (public.current_app_role() = 'admin'::public.app_role)));


--
-- Name: bucket_lifecycle_states; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.bucket_lifecycle_states ENABLE ROW LEVEL SECURITY;

--
-- Name: buckets; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;

--
-- Name: buckets_analytics; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.buckets_analytics ENABLE ROW LEVEL SECURITY;

--
-- Name: buckets_vectors; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.buckets_vectors ENABLE ROW LEVEL SECURITY;

--
-- Name: objects editorial write thumbnails; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY "editorial write thumbnails" ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'thumbnails'::text) AND (public.current_app_role() = ANY (ARRAY['desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role]))));


--
-- Name: lifecycle_abandoned_artifacts; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.lifecycle_abandoned_artifacts ENABLE ROW LEVEL SECURITY;

--
-- Name: migrations; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.migrations ENABLE ROW LEVEL SECURITY;

--
-- Name: objects; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

--
-- Name: objects owner deletes own field-media; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY "owner deletes own field-media" ON storage.objects FOR DELETE TO authenticated USING (((bucket_id = 'field-media'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));


--
-- Name: objects owner or staff read field-media; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY "owner or staff read field-media" ON storage.objects FOR SELECT TO authenticated USING (((bucket_id = 'field-media'::text) AND (((storage.foldername(name))[1] = (auth.uid())::text) OR (public.current_app_role() = ANY (ARRAY['staff_reporter'::public.app_role, 'desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role])))));


--
-- Name: objects public read logos; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY "public read logos" ON storage.objects FOR SELECT TO authenticated, anon USING ((bucket_id = 'logos'::text));


--
-- Name: objects public read thumbnails; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY "public read thumbnails" ON storage.objects FOR SELECT TO authenticated, anon USING ((bucket_id = 'thumbnails'::text));


--
-- Name: objects reporters upload own field-media; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY "reporters upload own field-media" ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'field-media'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text) AND (public.current_app_role() = ANY (ARRAY['citizen_reporter'::public.app_role, 'staff_reporter'::public.app_role]))));


--
-- Name: s3_multipart_uploads; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.s3_multipart_uploads ENABLE ROW LEVEL SECURITY;

--
-- Name: s3_multipart_uploads_parts; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.s3_multipart_uploads_parts ENABLE ROW LEVEL SECURITY;

--
-- Name: objects staff upload field-media shared; Type: POLICY; Schema: storage; Owner: -
--

CREATE POLICY "staff upload field-media shared" ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'field-media'::text) AND ((storage.foldername(name))[1] = 'staff'::text) AND (public.current_app_role() = ANY (ARRAY['staff_reporter'::public.app_role, 'desk_editor'::public.app_role, 'chief_editor'::public.app_role, 'admin'::public.app_role]))));


--
-- Name: vector_indexes; Type: ROW SECURITY; Schema: storage; Owner: -
--

ALTER TABLE storage.vector_indexes ENABLE ROW LEVEL SECURITY;

--
-- Name: supabase_realtime; Type: PUBLICATION; Schema: -; Owner: -
--

CREATE PUBLICATION supabase_realtime WITH (publish = 'insert, update, delete, truncate');


--
-- Name: supabase_realtime_messages_publication; Type: PUBLICATION; Schema: -; Owner: -
--

CREATE PUBLICATION supabase_realtime_messages_publication WITH (publish = 'insert, update, delete, truncate');


--
-- Name: supabase_realtime breaking_ticker; Type: PUBLICATION TABLE; Schema: public; Owner: -
--

ALTER PUBLICATION supabase_realtime ADD TABLE ONLY public.breaking_ticker;


--
-- Name: supabase_realtime field_reports; Type: PUBLICATION TABLE; Schema: public; Owner: -
--

ALTER PUBLICATION supabase_realtime ADD TABLE ONLY public.field_reports;


--
-- Name: supabase_realtime_messages_publication messages; Type: PUBLICATION TABLE; Schema: realtime; Owner: -
--

ALTER PUBLICATION supabase_realtime_messages_publication ADD TABLE ONLY realtime.messages;


--
-- Name: ensure_rls; Type: EVENT TRIGGER; Schema: -; Owner: -
--

CREATE EVENT TRIGGER ensure_rls ON ddl_command_end
         WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
   EXECUTE FUNCTION public.rls_auto_enable();


--
-- Name: issue_graphql_placeholder; Type: EVENT TRIGGER; Schema: -; Owner: -
--

CREATE EVENT TRIGGER issue_graphql_placeholder ON sql_drop
         WHEN TAG IN ('DROP EXTENSION')
   EXECUTE FUNCTION extensions.set_graphql_placeholder();


--
-- Name: issue_pg_cron_access; Type: EVENT TRIGGER; Schema: -; Owner: -
--

CREATE EVENT TRIGGER issue_pg_cron_access ON ddl_command_end
         WHEN TAG IN ('CREATE EXTENSION')
   EXECUTE FUNCTION extensions.grant_pg_cron_access();


--
-- Name: issue_pg_graphql_access; Type: EVENT TRIGGER; Schema: -; Owner: -
--

CREATE EVENT TRIGGER issue_pg_graphql_access ON ddl_command_end
         WHEN TAG IN ('CREATE EXTENSION')
   EXECUTE FUNCTION extensions.grant_pg_graphql_access();


--
-- Name: issue_pg_net_access; Type: EVENT TRIGGER; Schema: -; Owner: -
--

CREATE EVENT TRIGGER issue_pg_net_access ON ddl_command_end
         WHEN TAG IN ('CREATE EXTENSION')
   EXECUTE FUNCTION extensions.grant_pg_net_access();


--
-- Name: pgrst_ddl_watch; Type: EVENT TRIGGER; Schema: -; Owner: -
--

CREATE EVENT TRIGGER pgrst_ddl_watch ON ddl_command_end
   EXECUTE FUNCTION extensions.pgrst_ddl_watch();


--
-- Name: pgrst_drop_watch; Type: EVENT TRIGGER; Schema: -; Owner: -
--

CREATE EVENT TRIGGER pgrst_drop_watch ON sql_drop
   EXECUTE FUNCTION extensions.pgrst_drop_watch();


--
-- PostgreSQL database dump complete
--

\unrestrict 24SiZmacBSiyXgceUgLvrIGhxT7eLEa4gt0iP0cCcabECcq7px5xiFvnX6YfoYo

