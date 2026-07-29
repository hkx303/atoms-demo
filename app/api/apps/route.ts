import { ensureSchema, getD1, type D1GeneratedApp } from "../../../db/d1";

function sanitize(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function parseJson(value: string, fallback: unknown) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function toApp(row: D1GeneratedApp) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    parentId: row.parent_id ?? undefined,
    name: row.name,
    type: row.type,
    template: row.template,
    prompt: row.prompt,
    summary: row.summary,
    sourceCode: row.source_code || "",
    productSpec: parseJson(row.product_spec || "{}", {}),
    agentEvents: parseJson(row.agent_events || "[]", []),
    review: parseJson(row.review || "{}", {}),
    provider: row.provider || "legacy",
    model: row.model || "template",
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function GET(request: Request) {
  try {
    await ensureSchema();
    const { searchParams } = new URL(request.url);
    const workspaceId = sanitize(searchParams.get("workspaceId"));

    if (!workspaceId) {
      return Response.json({ error: "workspaceId is required" }, { status: 400 });
    }

    const rows = await getD1()
      .prepare(
        "SELECT * FROM generated_apps WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 50"
      )
      .bind(workspaceId)
      .all<D1GeneratedApp>();

    return Response.json({ apps: rows.results.map(toApp) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const payload = (await request.json()) as {
      workspaceId?: string;
      parentId?: string;
      name?: string;
      type?: string;
      template?: string;
      prompt?: string;
      summary?: string;
      sourceCode?: string;
      productSpec?: unknown;
      agentEvents?: unknown;
      review?: unknown;
      provider?: string;
      model?: string;
      version?: number;
    };

    const workspaceId = sanitize(payload.workspaceId);
    const name = sanitize(payload.name);
    const type = sanitize(payload.type);
    const template = sanitize(payload.template);
    const prompt = sanitize(payload.prompt);
    const summary = sanitize(payload.summary);
    const sourceCode = typeof payload.sourceCode === "string" ? payload.sourceCode : "";
    const productSpec = JSON.stringify(payload.productSpec ?? {});
    const agentEvents = JSON.stringify(payload.agentEvents ?? []);
    const review = JSON.stringify(payload.review ?? {});
    const provider = sanitize(payload.provider) || "legacy";
    const model = sanitize(payload.model) || "template";
    const parentId = sanitize(payload.parentId) || null;
    const version = Number.isFinite(payload.version) ? Number(payload.version) : 1;

    if (!workspaceId || !name || !type || !template || !prompt || !summary) {
      return Response.json({ error: "missing required app fields" }, { status: 400 });
    }
    if (sourceCode.length > 160_000) {
      return Response.json({ error: "generated source is too large" }, { status: 413 });
    }

    const id = crypto.randomUUID();
    await getD1()
      .prepare(
        `INSERT INTO generated_apps
          (id, workspace_id, parent_id, name, type, template, prompt, summary,
           source_code, product_spec, agent_events, review, provider, model, version)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        workspaceId,
        parentId,
        name,
        type,
        template,
        prompt,
        summary,
        sourceCode,
        productSpec,
        agentEvents,
        review,
        provider,
        model,
        version,
      )
      .run();

    const row = await getD1()
      .prepare("SELECT * FROM generated_apps WHERE id = ?")
      .bind(id)
      .first<D1GeneratedApp>();

    return Response.json({ app: row ? toApp(row) : null }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return Response.json({ error: message }, { status: 500 });
  }
}
