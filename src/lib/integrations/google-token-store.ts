import { neon } from "@neondatabase/serverless";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export interface GoogleTokens {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  scope?: string;
  token_type?: string;
  email?: string;
  name?: string;
}

const connectionKey = "primary";
const tokenDirectory = path.join(process.cwd(), ".data");
const tokenFile = path.join(tokenDirectory, "google-tokens.json");

type SqlClient = ReturnType<typeof neon>;
let sqlClient: SqlClient | null = null;
let tableReady: Promise<void> | null = null;

function getDatabaseClient() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return null;
  if (!sqlClient) sqlClient = neon(databaseUrl);
  return sqlClient;
}

async function ensureTokenTable(sql: SqlClient) {
  if (!tableReady) {
    tableReady = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS google_oauth_connections (
          connection_key TEXT PRIMARY KEY,
          encrypted_tokens TEXT NOT NULL,
          email TEXT,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
    })().catch((error) => {
      tableReady = null;
      throw error;
    });
  }
  await tableReady;
}

function getEncryptionKey() {
  const secret = process.env.TOKEN_ENCRYPTION_KEY;
  if (!secret) throw new Error("Chave de criptografia dos tokens não configurada.");
  return createHash("sha256").update(secret).digest();
}

function encryptTokens(tokens: GoogleTokens) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(tokens), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), encrypted.toString("base64url")].join(".");
}

function decryptTokens(payload: string) {
  const [version, ivValue, tagValue, encryptedValue] = payload.split(".");
  if (version !== "v1" || !ivValue || !tagValue || !encryptedValue) throw new Error("Tokens do Google inválidos.");

  const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), Buffer.from(ivValue, "base64url"));
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedValue, "base64url")),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString("utf8")) as GoogleTokens;
}

export async function readGoogleTokens() {
  const sql = getDatabaseClient();
  if (sql) {
    await ensureTokenTable(sql);
    const rows = await sql`
      SELECT encrypted_tokens
      FROM google_oauth_connections
      WHERE connection_key = ${connectionKey}
      LIMIT 1
    `;
    const payload = (rows as Array<{ encrypted_tokens?: unknown }>)[0]?.encrypted_tokens;
    return typeof payload === "string" ? decryptTokens(payload) : null;
  }

  try {
    return JSON.parse(await readFile(tokenFile, "utf8")) as GoogleTokens;
  } catch {
    return null;
  }
}

export async function writeGoogleTokens(tokens: GoogleTokens) {
  const sql = getDatabaseClient();
  if (sql) {
    await ensureTokenTable(sql);
    const encryptedTokens = encryptTokens(tokens);
    await sql`
      INSERT INTO google_oauth_connections (connection_key, encrypted_tokens, email, updated_at)
      VALUES (${connectionKey}, ${encryptedTokens}, ${tokens.email ?? null}, NOW())
      ON CONFLICT (connection_key)
      DO UPDATE SET
        encrypted_tokens = EXCLUDED.encrypted_tokens,
        email = EXCLUDED.email,
        updated_at = NOW()
    `;
    return;
  }

  await mkdir(tokenDirectory, { recursive: true });
  const temporaryFile = `${tokenFile}.tmp`;
  await writeFile(temporaryFile, JSON.stringify(tokens, null, 2), { encoding: "utf8", mode: 0o600 });
  await rename(temporaryFile, tokenFile);
}
