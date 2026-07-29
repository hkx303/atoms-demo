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

export async function ensureSchema() {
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
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
      )`
    ),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS generated_apps_workspace_idx ON generated_apps (workspace_id, created_at)"
    ),
  ]);
}
