import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("keeps product source aligned with Atoms-Demo", async () => {
  const [page, layout, packageJson, hosting] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
    readFile(new URL("../.openai/hosting.json", import.meta.url), "utf8"),
  ]);

  assert.match(page, /Agentic App Builder/);
  assert.match(page, /用一句需求生成可运行应用/);
  assert.match(page, /进入工作台/);
  assert.match(page, /Remix/);
  assert.match(layout, /Atoms-Demo/);
  assert.match(packageJson, /"name": "atoms-demo"/);
  assert.match(hosting, /"d1": "DB"/);
  assert.doesNotMatch(page, /SkeletonPreview|codex-preview/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
});

test("build emits a deployable server entry", async () => {
  const serverEntry = await readFile(
    new URL("../dist/server/index.js", import.meta.url),
    "utf8",
  );

  assert.match(serverEntry, /Atoms-Demo/);
  assert.match(serverEntry, /api\/apps|generated_apps/);
});
