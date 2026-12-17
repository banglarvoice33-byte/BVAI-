import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import type { DbBackendMode } from './types.ts';

const ALLOWED_CLOUD_TABLES = new Set([
  'articles',
  'videos',
  'epaper_editions',
  'newsletter_subscribers',
  'field_submissions',
  'admin_rbac_roles',
  'admin_kill_switches',
  'compliance_audit_logs',
  'ai_provider_keys',
  'social_publish_logs',
  'episodic_memory',
  'semantic_entities',
  'visual_phash_memory',
  'broadcast_packages',
  'scheduler_config',
  'scheduler_logs',
  'staff_auth_config',
]);

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

const EPHEMERAL_VAULT_KEY = crypto.randomBytes(32);

function getVaultKeyBuffer(): Buffer {
  const configured = process.env.VAULT_ENCRYPTION_KEY?.trim();
  if (configured && configured.length >= 8) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  return EPHEMERAL_VAULT_KEY;
}

export function isValidYoutubeVideoId(id: string): boolean {
  return YOUTUBE_ID_REGEX.test(id.trim());
}

export function encryptVaultSecret(plaintext: string): {
  encryptedKeyB64: string;
  ivB64: string;
  authTagB64: string;
  keyHint: string;
} {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getVaultKeyBuffer(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const trimmed = plaintext.trim();
  const keyHint =
    trimmed.length >= 8
      ? `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`
      : '••••••';

  return {
    encryptedKeyB64: encrypted.toString('base64'),
    ivB64: iv.toString('base64'),
    authTagB64: authTag.toString('base64'),
    keyHint,
  };
}

export function decryptVaultSecret(payload: {
  encryptedKeyB64: string;
  ivB64: string;
  authTagB64: string;
}): string {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getVaultKeyBuffer(),
    Buffer.from(payload.ivB64, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(payload.authTagB64, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payload.encryptedKeyB64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function resolveDbBackendMode(env: NodeJS.ProcessEnv = process.env): DbBackendMode {
  if (env.DATABASE_URL && env.DATABASE_URL.trim().length > 0) {
    return 'postgres';
  }
  if (
    env.SUPABASE_URL &&
    env.SUPABASE_URL.trim().length > 0 &&
    env.SUPABASE_SERVICE_ROLE_KEY &&
    env.SUPABASE_SERVICE_ROLE_KEY.trim().length > 0
  ) {
    return 'supabase_rest';
  }
  return 'sqlite_local';
}

let pgPool: Pool | null = null;
let cloudReady = false;
let lastCloudError: string | null = null;

function getPgPool(): Pool | null {
  if (resolveDbBackendMode() !== 'postgres') return null;
  if (!pgPool) {
    const connStr = process.env.DATABASE_URL!.trim();
    const needsSsl = !/localhost|127\.0\.0\.1/.test(connStr);
    pgPool = new Pool({
      connectionString: connStr,
      max: 8,
      idleTimeoutMillis: 30_000,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
  }
  return pgPool;
}

export function getCloudBridgeStatus(): {
  mode: DbBackendMode;
  cloudConfigured: boolean;
  cloudReady: boolean;
  lastError: string | null;
} {
  const mode = resolveDbBackendMode();
  return {
    mode,
    cloudConfigured: mode !== 'sqlite_local',
    cloudReady: mode === 'sqlite_local' ? true : cloudReady,
    lastError: lastCloudError,
  };
}

export async function initializeCloudDatabase(): Promise<DbBackendMode> {
  const mode = resolveDbBackendMode();
  if (mode === 'postgres') {
    const pool = getPgPool();
    if (pool) {
      try {
        const schemaPath = path.resolve(process.cwd(), 'supabase/schema.sql');
        if (fs.existsSync(schemaPath)) {
          const schemaSql = fs.readFileSync(schemaPath, 'utf8');
          await pool.query(schemaSql);
        }
        cloudReady = true;
        lastCloudError = null;
      } catch (err) {
        cloudReady = false;
        lastCloudError = err instanceof Error ? err.message : 'PostgreSQL initialization error';
      }
    }
  } else if (mode === 'supabase_rest') {
    try {
      const baseUrl = process.env.SUPABASE_URL!.trim().replace(/\/+$/, '');
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
      const res = await fetch(`${baseUrl}/rest/v1/articles?select=id&limit=1`, {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) {
        throw new Error(`Supabase REST status ${res.status}`);
      }
      cloudReady = true;
      lastCloudError = null;
    } catch (err) {
      cloudReady = false;
      lastCloudError = err instanceof Error ? err.message : 'Supabase REST connection error';
    }
  } else {
    cloudReady = true;
    lastCloudError = null;
  }
  return mode;
}

const IDENTIFIER_REGEX = /^[a-z_][a-z0-9_]*$/;

export async function mirrorUpsertToCloud(
  table: string,
  conflictColumn: string,
  row: Record<string, unknown>,
): Promise<void> {
  const mode = resolveDbBackendMode();
  if (mode === 'sqlite_local') return;
  if (!ALLOWED_CLOUD_TABLES.has(table)) {
    throw new Error(`Unsupported cloud table: ${table}`);
  }
  if (!IDENTIFIER_REGEX.test(conflictColumn)) {
    throw new Error(`Invalid conflict column: ${conflictColumn}`);
  }

  const columns = Object.keys(row);
  for (const col of columns) {
    if (!IDENTIFIER_REGEX.test(col)) {
      throw new Error(`Invalid column identifier: ${col}`);
    }
  }

  if (mode === 'postgres') {
    const pool = getPgPool();
    if (!pool) return;
    const values = columns.map((c) => row[c]);
    const placeholders = columns.map((_, idx) => `$${idx + 1}`).join(', ');
    const updates = columns
      .filter((c) => c !== conflictColumn)
      .map((c) => `${c} = EXCLUDED.${c}`)
      .join(', ');

    const sql = updates
      ? `INSERT INTO public.${table} (${columns.join(', ')}) VALUES (${placeholders}) ON CONFLICT (${conflictColumn}) DO UPDATE SET ${updates}`
      : `INSERT INTO public.${table} (${columns.join(', ')}) VALUES (${placeholders}) ON CONFLICT (${conflictColumn}) DO NOTHING`;

    try {
      await pool.query(sql, values);
      cloudReady = true;
      lastCloudError = null;
    } catch (err) {
      lastCloudError = err instanceof Error ? err.message : 'PostgreSQL upsert error';
    }
    return;
  }

  if (mode === 'supabase_rest') {
    const baseUrl = process.env.SUPABASE_URL!.trim().replace(/\/+$/, '');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
    try {
      const res = await fetch(
        `${baseUrl}/rest/v1/${table}?on_conflict=${encodeURIComponent(conflictColumn)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            Prefer: 'resolution=merge-duplicates,return=minimal',
          },
          body: JSON.stringify(row),
          signal: AbortSignal.timeout(6000),
        },
      );
      if (!res.ok) {
        throw new Error(`Supabase upsert ${table} failed (${res.status})`);
      }
      cloudReady = true;
      lastCloudError = null;
    } catch (err) {
      lastCloudError = err instanceof Error ? err.message : 'Supabase REST upsert error';
    }
  }
}

export async function mirrorInsertToCloud(
  table: string,
  row: Record<string, unknown>,
): Promise<void> {
  const mode = resolveDbBackendMode();
  if (mode === 'sqlite_local') return;
  if (!ALLOWED_CLOUD_TABLES.has(table)) {
    throw new Error(`Unsupported cloud table: ${table}`);
  }

  const columns = Object.keys(row);
  for (const col of columns) {
    if (!IDENTIFIER_REGEX.test(col)) {
      throw new Error(`Invalid column identifier: ${col}`);
    }
  }

  if (mode === 'postgres') {
    const pool = getPgPool();
    if (!pool) return;
    const values = columns.map((c) => row[c]);
    const placeholders = columns.map((_, idx) => `$${idx + 1}`).join(', ');
    try {
      await pool.query(
        `INSERT INTO public.${table} (${columns.join(', ')}) VALUES (${placeholders})`,
        values,
      );
      cloudReady = true;
      lastCloudError = null;
    } catch (err) {
      lastCloudError = err instanceof Error ? err.message : 'PostgreSQL insert error';
    }
    return;
  }

  if (mode === 'supabase_rest') {
    const baseUrl = process.env.SUPABASE_URL!.trim().replace(/\/+$/, '');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
    try {
      const res = await fetch(`${baseUrl}/rest/v1/${table}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          Prefer: 'return=minimal',
        },
        body: JSON.stringify(row),
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) {
        throw new Error(`Supabase insert ${table} failed (${res.status})`);
      }
      cloudReady = true;
      lastCloudError = null;
    } catch (err) {
      lastCloudError = err instanceof Error ? err.message : 'Supabase REST insert error';
    }
  }
}

export async function mirrorDeleteFromCloud(
  table: string,
  column: string,
  value: string,
): Promise<void> {
  const mode = resolveDbBackendMode();
  if (mode === 'sqlite_local') return;
  if (!ALLOWED_CLOUD_TABLES.has(table) || !IDENTIFIER_REGEX.test(column)) {
    return;
  }

  if (mode === 'postgres') {
    const pool = getPgPool();
    if (!pool) return;
    try {
      await pool.query(`DELETE FROM public.${table} WHERE ${column} = $1`, [value]);
    } catch (err) {
      lastCloudError = err instanceof Error ? err.message : 'PostgreSQL delete error';
    }
    return;
  }

  if (mode === 'supabase_rest') {
    const baseUrl = process.env.SUPABASE_URL!.trim().replace(/\/+$/, '');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
    try {
      await fetch(
        `${baseUrl}/rest/v1/${table}?${encodeURIComponent(column)}=eq.${encodeURIComponent(value)}`,
        {
          method: 'DELETE',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
          signal: AbortSignal.timeout(6000),
        },
      );
    } catch (err) {
      lastCloudError = err instanceof Error ? err.message : 'Supabase REST delete error';
    }
  }
}

export async function fetchTableRowsFromCloud<T extends Record<string, unknown>>(
  table: string,
  limit = 100,
): Promise<T[] | null> {
  const mode = resolveDbBackendMode();
  if (mode === 'sqlite_local') return null;
  if (!ALLOWED_CLOUD_TABLES.has(table)) return null;

  if (mode === 'postgres') {
    const pool = getPgPool();
    if (!pool) return null;
    try {
      const result = await pool.query(`SELECT * FROM public.${table} LIMIT $1`, [limit]);
      return result.rows as T[];
    } catch {
      return null;
    }
  }

  if (mode === 'supabase_rest') {
    const baseUrl = process.env.SUPABASE_URL!.trim().replace(/\/+$/, '');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
    try {
      const res = await fetch(`${baseUrl}/rest/v1/${table}?select=*&limit=${limit}`, {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return null;
      return (await res.json()) as T[];
    } catch {
      return null;
    }
  }

  return null;
}
