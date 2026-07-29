import { chat, type ModelConfig } from "../../../../lib/model-provider";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as { config?: ModelConfig };
    if (!payload.config) {
      return Response.json({ error: "Model configuration is required." }, { status: 400 });
    }
    const startedAt = Date.now();
    const result = await chat(
      payload.config,
      [
        {
          role: "system",
          content: "You are a connection test. Reply with exactly OK.",
        },
        { role: "user", content: "Test this model connection." },
      ],
      16,
    );
    return Response.json({
      ok: result.trim().toUpperCase().includes("OK"),
      latencyMs: Date.now() - startedAt,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Connection test failed.";
    return Response.json({ error: message }, { status: 400 });
  }
}
