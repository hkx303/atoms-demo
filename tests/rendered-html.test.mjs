import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("ships a real agent builder with BYOK and sandbox preview", async () => {
  const [page, agentRoute, provider, layout, hosting] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/api/agent/generate/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../lib/model-provider.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../.openai/hosting.json", import.meta.url), "utf8"),
  ]);

  assert.match(page, /\/api\/agent\/generate/);
  assert.match(page, /sandbox="allow-forms allow-modals allow-scripts"/);
  assert.match(page, /仅保存在当前页面内存/);
  assert.match(page, /atoms-demo-model-preferences/);
  assert.match(page, /safePreferences/);
  assert.doesNotMatch(page, /safePreferences\s*=\s*\{[^}]*apiKey/s);

  assert.match(agentRoute, /Product Agent/);
  assert.match(agentRoute, /Engineer Agent/);
  assert.match(agentRoute, /Review Agent/);
  assert.match(agentRoute, /text\/event-stream/);
  assert.match(provider, /Private network endpoints are not allowed/);
  assert.match(provider, /Content-Security-Policy/);
  assert.match(provider, /connect-src 'none'/);
  assert.match(layout, /og\.png/);
  assert.match(hosting, /"d1": "DB"/);
});

test("persists generated source and agent evidence", async () => {
  const [schema, appsRoute, migration] = await Promise.all([
    readFile(new URL("../db/schema.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/apps/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0001_dizzy_callisto.sql", import.meta.url), "utf8"),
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
    assert.match(migration, new RegExp(field));
  }
});

test("build emits all production API routes", async () => {
  const serverEntry = await readFile(
    new URL("../dist/server/index.js", import.meta.url),
    "utf8",
  );

  for (const route of [
    "api/agent/generate",
    "api/model/catalog",
    "api/model/test",
    "api/apps",
    "api/workspaces",
  ]) {
    assert.match(serverEntry, new RegExp(route.replaceAll("/", "\\/")));
  }
});
