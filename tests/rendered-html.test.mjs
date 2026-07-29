import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("ships real and simulated agent modes with sandbox preview", async () => {
  const [page, agentRoute, provider, demoAgent, quota, catalog, layout, hosting] =
    await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/api/agent/generate/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../lib/model-provider.ts", import.meta.url), "utf8"),
    readFile(new URL("../lib/demo-agent.ts", import.meta.url), "utf8"),
    readFile(new URL("../lib/platform-quota.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/model/catalog/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../.openai/hosting.json", import.meta.url), "utf8"),
    ]);

  assert.match(page, /\/api\/agent\/generate/);
  assert.match(page, /sandbox="allow-forms allow-modals allow-scripts"/);
  assert.match(page, /Demo Agent · Simulated/);
  assert.match(page, /体验模式使用预置生成器，不调用外部模型/);
  assert.match(page, /mode: "demo"/);
  assert.match(page, /config\.mode === "demo"/);
  assert.match(page, /workspaceId: workspace\.id/);
  assert.match(page, /每天可生成/);
  assert.match(page, /仅保存在当前页面内存/);
  assert.match(page, /atoms-demo-model-preferences/);
  assert.match(page, /safePreferences/);
  assert.doesNotMatch(page, /safePreferences\s*=\s*\{[^}]*apiKey/s);

  assert.match(agentRoute, /Product Agent/);
  assert.match(agentRoute, /Engineer Agent/);
  assert.match(agentRoute, /Review Agent/);
  assert.match(agentRoute, /config\.mode === "demo"/);
  assert.match(agentRoute, /buildDemoArtifact/);
  assert.match(agentRoute, /secureGeneratedHtml\(artifact\.sourceCode\)/);
  assert.match(agentRoute, /consumePlatformQuota/);
  assert.match(agentRoute, /Team Lead · Guardrail/);
  assert.match(agentRoute, /platformFallbackReason/);
  assert.match(agentRoute, /供应商额度或频率限制/);
  assert.match(agentRoute, /if \(config\.mode === "platform"\)/);
  assert.match(agentRoute, /Prompt must be 4,000 characters or fewer/);
  assert.match(agentRoute, /text\/event-stream/);
  assert.match(quota, /ON CONFLICT\(identity, quota_date\)/);
  assert.match(quota, /crypto\.subtle\.digest/);
  assert.match(quota, /DEFAULT_DAILY_LIMIT = 3/);
  assert.doesNotMatch(quota, /INSERT INTO generation_quotas[^]*forwardedIp/);
  assert.match(catalog, /dailyLimit/);
  assert.match(demoAgent, /provider: "demo"/);
  assert.match(demoAgent, /model: "simulation-v1"/);
  assert.match(demoAgent, /addEventListener/);
  assert.match(demoAgent, /showModal/);
  assert.match(demoAgent, /DemoKind = "crm" \| "workflow" \| "quote" \| "landing" \| "metrics"/);
  assert.doesNotMatch(demoAgent, /\bfetch\s*\(/);
  assert.doesNotMatch(demoAgent, /WebSocket/);
  assert.match(provider, /Private network endpoints are not allowed/);
  assert.match(provider, /Content-Security-Policy/);
  assert.match(provider, /connect-src 'none'/);
  assert.match(layout, /og\.png/);
  assert.match(hosting, /"d1": "DB"/);
});

test("persists generated source, agent evidence, and platform quotas", async () => {
  const [schema, d1, appsRoute, artifactMigration, quotaMigration] =
    await Promise.all([
    readFile(new URL("../db/schema.ts", import.meta.url), "utf8"),
    readFile(new URL("../db/d1.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/apps/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0001_dizzy_callisto.sql", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0002_platform_quotas.sql", import.meta.url), "utf8"),
    ]);

  for (const field of [
    "source_code",
    "product_spec",
    "agent_events",
    "review",
    "provider",
    "model",
  ]) {
    assert.match(schema, new RegExp(field));
    assert.match(appsRoute, new RegExp(field));
    assert.match(artifactMigration, new RegExp(field));
  }
  assert.match(schema, /generationQuotas/);
  assert.match(d1, /CREATE TABLE IF NOT EXISTS generation_quotas/);
  assert.match(quotaMigration, /PRIMARY KEY\(`identity`, `quota_date`\)/);
});

test("build emits all production API routes", async () => {
  const [serverEntry, workerConfig, deployConfig, packageJson, workflow, readme] =
    await Promise.all([
      readFile(new URL("../dist/server/index.js", import.meta.url), "utf8"),
      readFile(new URL("../dist/server/wrangler.json", import.meta.url), "utf8"),
      readFile(new URL("../wrangler.deploy.jsonc", import.meta.url), "utf8"),
      readFile(new URL("../package.json", import.meta.url), "utf8"),
      readFile(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8"),
      readFile(new URL("../README.md", import.meta.url), "utf8"),
    ]);

  for (const route of [
    "api/agent/generate",
    "api/model/catalog",
    "api/model/test",
    "api/apps",
    "api/workspaces",
  ]) {
    assert.match(serverEntry, new RegExp(route.replaceAll("/", "\\/")));
  }

  assert.match(workerConfig, /atoms-demo-db/);
  assert.match(workerConfig, /"binding":"DB"/);
  assert.match(deployConfig, /"migrations_dir": "drizzle"/);
  assert.match(packageJson, /deploy:cloudflare/);
  assert.match(workflow, /npm ci/);
  assert.match(workflow, /npm test/);
  assert.match(readme, /https:\/\/atoms-demo\.hkx303\.workers\.dev/);
});
