import "server-only";

import { neon } from "@neondatabase/serverless";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export const APP_STATE_KEYS = [
  "tasks",
  "routines",
  "routine-executions",
  "meeting-records",
  "email-states",
  "coordination-followups",
  "notification-states",
  "meeting-automation",
] as const;

export type AppStateKey = (typeof APP_STATE_KEYS)[number];

type SqlClient = ReturnType<typeof neon>;
type LocalState = Partial<Record<AppStateKey, unknown>>;

const stateDirectory = path.join(process.cwd(), ".data");
const stateFile = path.join(stateDirectory, "app-state.json");
let sqlClient: SqlClient | null = null;
let tableReady: Promise<void> | null = null;
let lockTableReady: Promise<void> | null = null;
const localLocks = new Set<string>();

function getDatabaseClient() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return null;
  if (!sqlClient) sqlClient = neon(databaseUrl);
  return sqlClient;
}

async function ensureStateTable(sql: SqlClient) {
  if (!tableReady) {
    tableReady = sql`
      CREATE TABLE IF NOT EXISTS app_state (
        state_key TEXT PRIMARY KEY,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `.then(() => undefined).catch((error) => {
      tableReady = null;
      throw error;
    });
  }
  await tableReady;
}

async function ensureLockTable(sql: SqlClient) {
  if (!lockTableReady) {
    lockTableReady = sql`
      CREATE TABLE IF NOT EXISTS app_locks (
        lock_key TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        locked_until TIMESTAMPTZ NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `.then(() => undefined).catch((error) => {
      lockTableReady = null;
      throw error;
    });
  }
  await lockTableReady;
}

async function readLocalState(): Promise<LocalState> {
  try {
    return JSON.parse(await readFile(stateFile, "utf8")) as LocalState;
  } catch {
    return {};
  }
}

export function isAppStateKey(value: string): value is AppStateKey {
  return APP_STATE_KEYS.includes(value as AppStateKey);
}

export async function readAppState(key: AppStateKey) {
  const sql = getDatabaseClient();
  if (sql) {
    await ensureStateTable(sql);
    const rows = await sql`
      SELECT payload, updated_at
      FROM app_state
      WHERE state_key = ${key}
      LIMIT 1
    `;
    const row = (rows as Array<{ payload?: unknown; updated_at?: unknown }>)[0];
    return row ? { exists: true, value: row.payload, updatedAt: row.updated_at } : { exists: false, value: null };
  }

  const state = await readLocalState();
  return Object.prototype.hasOwnProperty.call(state, key)
    ? { exists: true, value: state[key] }
    : { exists: false, value: null };
}

export async function writeAppState(key: AppStateKey, value: unknown) {
  const sql = getDatabaseClient();
  if (sql) {
    await ensureStateTable(sql);
    const payload = JSON.stringify(value);
    await sql`
      INSERT INTO app_state (state_key, payload, updated_at)
      VALUES (${key}, ${payload}::jsonb, NOW())
      ON CONFLICT (state_key)
      DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
    `;
    return;
  }

  await mkdir(stateDirectory, { recursive: true });
  const state = await readLocalState();
  state[key] = value;
  const temporaryFile = `${stateFile}.tmp`;
  await writeFile(temporaryFile, JSON.stringify(state, null, 2), { encoding: "utf8", mode: 0o600 });
  await rename(temporaryFile, stateFile);
}

export async function mergeAppStateRecord(key: AppStateKey, recordId: string, value: unknown) {
  const sql = getDatabaseClient();
  const recordPayload = JSON.stringify({ [recordId]: value });
  if (sql) {
    await ensureStateTable(sql);
    await sql`
      INSERT INTO app_state (state_key, payload, updated_at)
      VALUES (${key}, ${recordPayload}::jsonb, NOW())
      ON CONFLICT (state_key)
      DO UPDATE SET
        payload = CASE
          WHEN jsonb_typeof(app_state.payload) = 'object' THEN app_state.payload
          ELSE '{}'::jsonb
        END || EXCLUDED.payload,
        updated_at = NOW()
    `;
    return;
  }

  const current = await readLocalState();
  const records = current[key] && typeof current[key] === "object" && !Array.isArray(current[key])
    ? current[key] as Record<string, unknown>
    : {};
  await writeAppState(key, { ...records, [recordId]: value });
}

export async function acquireAppLock(lockKey: string, durationMilliseconds: number) {
  const sql = getDatabaseClient();
  const ownerId = randomUUID();
  if (sql) {
    await ensureLockTable(sql);
    const rows = await sql`
      INSERT INTO app_locks (lock_key, owner_id, locked_until, updated_at)
      VALUES (${lockKey}, ${ownerId}, NOW() + (${durationMilliseconds} * INTERVAL '1 millisecond'), NOW())
      ON CONFLICT (lock_key)
      DO UPDATE SET
        owner_id = EXCLUDED.owner_id,
        locked_until = EXCLUDED.locked_until,
        updated_at = NOW()
      WHERE app_locks.locked_until < NOW()
      RETURNING lock_key
    `;
    if (!(rows as Array<{ lock_key?: unknown }>).length) return null;
    return async () => {
      await sql`DELETE FROM app_locks WHERE lock_key = ${lockKey} AND owner_id = ${ownerId}`;
    };
  }

  if (localLocks.has(lockKey)) return null;
  localLocks.add(lockKey);
  return async () => { localLocks.delete(lockKey); };
}
