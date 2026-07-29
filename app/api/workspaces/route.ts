import { ensureSchema, getD1, type D1Workspace } from "../../../db/d1";

function sanitize(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const payload = (await request.json()) as { name?: string; email?: string };
    const name = sanitize(payload.name);
    const email = sanitize(payload.email).toLowerCase();

    if (!name || !email) {
      return Response.json(
        { error: "name and email are required" },
        { status: 400 }
      );
    }

    const db = getD1();
    const existing = await db
      .prepare("SELECT * FROM workspaces WHERE email = ? ORDER BY created_at DESC LIMIT 1")
      .bind(email)
      .first<D1Workspace>();

    if (existing) {
      await db
        .prepare("UPDATE workspaces SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .bind(name, existing.id)
        .run();
      return Response.json({
        workspace: { id: existing.id, name, email, createdAt: existing.created_at },
      });
    }

    const id = crypto.randomUUID();
    await db
      .prepare("INSERT INTO workspaces (id, name, email) VALUES (?, ?, ?)")
      .bind(id, name, email)
      .run();

    return Response.json(
      { workspace: { id, name, email, createdAt: new Date().toISOString() } },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return Response.json({ error: message }, { status: 500 });
  }
}
