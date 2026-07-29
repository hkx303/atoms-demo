import { env } from "cloudflare:workers";

export type D1Workspace = {
  id: string;
  name: string;
  email: string;
  created_at: string;
  updated_at: string;
};

export type D1GeneratedApp = {
  id: string;
  workspace_id: string;
  parent_id: string | null;
  name: string;
  type: string;
  template: string;
  prompt: string;
  summary: string;
  source_code: string;
  product_spec: string;
  agent_events: string;
  review: string;
  provider: string;
  model: string;
  version: number;
  created_at: string;
  updated_at: string;
};

export function getD1() {
  if (!env.DB) {
    throw new Error("D1 binding DB is unavailable.");
  }

  return env.DB;
}

let schemaReady: Promise<void> | null = null;

async function initializeSchema() {
  const db = getD1();
  await db.batch([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS workspaces (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`
    ),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS generated_apps (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        parent_id TEXT,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        template TEXT NOT NULL,
        prompt TEXT NOT NULL,
        summary TEXT NOT NULL,
        source_code TEXT NOT NULL DEFAULT '',
        product_spec TEXT NOT NULL DEFAULT '{}',
        agent_events TEXT NOT NULL DEFAULT '[]',
        review TEXT NOT NULL DEFAULT '{}',
        provider TEXT NOT NULL DEFAULT 'legacy',
        model TEXT NOT NULL DEFAULT 'template',
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
      )`
    ),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS generated_apps_workspace_idx ON generated_apps (workspace_id, created_at)"
    ),
    db.prepare(
      `CREATE TABLE IF NOT EXISTS generation_quotas (
        identity TEXT NOT NULL,
        quota_date TEXT NOT NULL,
        usage_count INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (identity, quota_date)
      )`
    ),
  ]);

  const columnResult = await db
    .prepare("PRAGMA table_info(generated_apps)")
    .all<{ name: string }>();
  const existing = new Set(
    columnResult.results.map((column: { name: string }) => column.name),
  );
  const additions = [
    ["source_code", "TEXT NOT NULL DEFAULT ''"],
    ["product_spec", "TEXT NOT NULL DEFAULT '{}'"],
    ["agent_events", "TEXT NOT NULL DEFAULT '[]'"],
    ["review", "TEXT NOT NULL DEFAULT '{}'"],
    ["provider", "TEXT NOT NULL DEFAULT 'legacy'"],
    ["model", "TEXT NOT NULL DEFAULT 'template'"],
  ].filter(([name]) => !existing.has(name));

  if (additions.length > 0) {
    await db.batch(
      additions.map(([name, definition]) =>
        db.prepare(`ALTER TABLE generated_apps ADD COLUMN ${name} ${definition}`),
      ),
    );
  }
}

export async function ensureSchema() {
  schemaReady ??= initializeSchema();
  try {
    await schemaReady;
  } catch (error) {
    schemaReady = null;
    throw error;
  }
}
