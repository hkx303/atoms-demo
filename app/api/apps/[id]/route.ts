import { ensureSchema, getD1 } from "../../../../db/d1";

function sanitize(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchema();
    const { id } = await context.params;
    const payload = (await request.json()) as { name?: string };
    const name = sanitize(payload.name);

    if (!name) {
      return Response.json({ error: "name is required" }, { status: 400 });
    }

    await getD1()
      .prepare("UPDATE generated_apps SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(name, id)
      .run();

    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchema();
    const { id } = await context.params;
    await getD1().prepare("DELETE FROM generated_apps WHERE id = ?").bind(id).run();
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return Response.json({ error: message }, { status: 500 });
  }
}
