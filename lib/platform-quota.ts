import { env } from "cloudflare:workers";

import { ensureSchema, getD1 } from "../db/d1";

const DEFAULT_DAILY_LIMIT = 3;

export function getPlatformDailyLimit() {
  const runtimeEnv = env as unknown as Record<string, string | undefined>;
  const configured = Number.parseInt(runtimeEnv.PLATFORM_DAILY_LIMIT || "", 10);
  return Number.isFinite(configured) && configured > 0
    ? Math.min(configured, 20)
    : DEFAULT_DAILY_LIMIT;
}

async function hashIdentity(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function consumePlatformQuota(
  request: Request,
  workspaceId?: string,
) {
  await ensureSchema();
  const runtimeEnv = env as unknown as Record<string, string | undefined>;
  const forwardedIp =
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const quotaSubject =
    forwardedIp === "unknown" ? workspaceId || "anonymous" : forwardedIp;
  const identity = await hashIdentity(
    `${runtimeEnv.RATE_LIMIT_SALT || "atoms-demo"}:${quotaSubject}`,
  );
  const quotaDate = new Date().toISOString().slice(0, 10);
  const limit = getPlatformDailyLimit();
  const row = await getD1()
    .prepare(
      `INSERT INTO generation_quotas (
        identity,
        quota_date,
        usage_count,
        updated_at
      ) VALUES (?, ?, 1, CURRENT_TIMESTAMP)
      ON CONFLICT(identity, quota_date) DO UPDATE SET
        usage_count = usage_count + 1,
        updated_at = CURRENT_TIMESTAMP
      WHERE usage_count < ?
      RETURNING usage_count`,
    )
    .bind(identity, quotaDate, limit)
    .first<{ usage_count: number }>();

  return {
    allowed: Boolean(row),
    limit,
    used: row?.usage_count ?? limit,
  };
}
