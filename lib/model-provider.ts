import { env } from "cloudflare:workers";

export type ProviderId = "openai" | "deepseek" | "openrouter" | "custom";

export type ModelConfig = {
  mode: "demo" | "platform" | "byok";
  provider: ProviderId;
  model: string;
  apiKey?: string;
  baseUrl?: string;
};

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type ProductSpec = {
  title: string;
  kind: string;
  summary: string;
  audience: string;
  features: string[];
  designDirection: {
    palette: string;
    density: string;
    mood: string;
  };
  acceptanceCriteria: string[];
};

export type ReviewResult = {
  passed: boolean;
  score: number;
  notes: string[];
};

export const providerCatalog = [
  {
    id: "openai",
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    models: ["gpt-5-mini", "gpt-5.4-mini", "gpt-4.1-mini"],
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    baseUrl: "https://api.deepseek.com",
    models: ["deepseek-chat", "deepseek-reasoner"],
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    models: ["openai/gpt-5-mini", "anthropic/claude-sonnet-4"],
  },
  {
    id: "custom",
    name: "OpenAI-compatible",
    baseUrl: "",
    models: [],
  },
] as const;

const providerBaseUrls: Record<Exclude<ProviderId, "custom">, string> = {
  openai: "https://api.openai.com/v1",
  deepseek: "https://api.deepseek.com",
  openrouter: "https://openrouter.ai/api/v1",
};

function getPlatformConfig(): { apiKey: string; model: string } | null {
  const runtimeEnv = env as unknown as Record<string, string | undefined>;
  const apiKey = runtimeEnv.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;
  return {
    apiKey,
    model: runtimeEnv.OPENAI_MODEL?.trim() || "gpt-5-mini",
  };
}

export function platformModelStatus() {
  const config = getPlatformConfig();
  return {
    available: Boolean(config),
    model: config?.model ?? null,
  };
}

function isPrivateIpv4(hostname: string) {
  const parts = hostname.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part))) return false;
  return (
    parts[0] === 10 ||
    parts[0] === 127 ||
    (parts[0] === 169 && parts[1] === 254) ||
    (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
    (parts[0] === 192 && parts[1] === 168)
  );
}

function validateCustomBaseUrl(value: string) {
  const url = new URL(value);
  const hostname = url.hostname.toLowerCase();
  if (url.protocol !== "https:") {
    throw new Error("Custom endpoint must use HTTPS.");
  }
  if (
    hostname === "localhost" ||
    hostname === "::1" ||
    hostname.endsWith(".local") ||
    isPrivateIpv4(hostname)
  ) {
    throw new Error("Private network endpoints are not allowed.");
  }
  return url.toString().replace(/\/+$/, "");
}

export function resolveModelConfig(input: ModelConfig) {
  if (input.mode === "platform") {
    const platform = getPlatformConfig();
    if (!platform) {
      throw new Error("平台模型尚未配置，请使用自己的 API Key。");
    }
    return {
      provider: "openai" as const,
      model: platform.model,
      apiKey: platform.apiKey,
      baseUrl: providerBaseUrls.openai,
    };
  }

  const apiKey = input.apiKey?.trim();
  const model = input.model?.trim();
  if (!apiKey) throw new Error("API Key is required.");
  if (!model) throw new Error("Model is required.");

  const provider = input.provider;
  if (!["openai", "deepseek", "openrouter", "custom"].includes(provider)) {
    throw new Error("Unsupported model provider.");
  }
  const baseUrl =
    provider === "custom"
      ? validateCustomBaseUrl(input.baseUrl?.trim() || "")
      : providerBaseUrls[provider];

  return { provider, model, apiKey, baseUrl };
}

function extractText(payload: unknown) {
  const data = payload as {
    choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((part) => part.text ?? "").join("");
  }
  throw new Error("The model returned an empty response.");
}

export async function chat(
  input: ModelConfig,
  messages: ChatMessage[],
  maxTokens = 6000,
) {
  const config = resolveModelConfig(input);
  const headers: Record<string, string> = {
    Authorization: `Bearer ${config.apiKey}`,
    "Content-Type": "application/json",
  };
  if (config.provider === "openrouter") {
    headers["HTTP-Referer"] = "https://atoms-demo-hkx303.hkx303303.chatgpt.site";
    headers["X-Title"] = "Atoms-Demo";
  }

  const tokenField =
    config.provider === "openai"
      ? { max_completion_tokens: maxTokens }
      : { max_tokens: maxTokens };
  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: config.model,
      messages,
      ...tokenField,
    }),
  });

  const payload = (await response.json().catch(() => null)) as
    | { error?: { message?: string } }
    | null;
  if (!response.ok) {
    const detail = payload?.error?.message || `Provider request failed (${response.status}).`;
    throw new Error(detail.replace(/sk-[A-Za-z0-9_-]+/g, "[redacted]"));
  }
  return extractText(payload);
}

export function parseJsonObject<T>(value: string): T {
  const trimmed = value.trim();
  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  const start = withoutFence.indexOf("{");
  const end = withoutFence.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error("The model did not return valid JSON.");
  }
  return JSON.parse(withoutFence.slice(start, end + 1)) as T;
}

export function normalizeProductSpec(value: ProductSpec): ProductSpec {
  const design = value.designDirection ?? {
    palette: "neutral with one confident accent",
    density: "comfortable",
    mood: "focused",
  };
  return {
    title: String(value.title || "Untitled app").slice(0, 80),
    kind: String(value.kind || "Web application").slice(0, 80),
    summary: String(value.summary || "Generated web application").slice(0, 240),
    audience: String(value.audience || "General users").slice(0, 160),
    features: Array.isArray(value.features)
      ? value.features.map(String).slice(0, 8)
      : [],
    designDirection: {
      palette: String(design.palette || "neutral").slice(0, 120),
      density: String(design.density || "comfortable").slice(0, 80),
      mood: String(design.mood || "focused").slice(0, 80),
    },
    acceptanceCriteria: Array.isArray(value.acceptanceCriteria)
      ? value.acceptanceCriteria.map(String).slice(0, 8)
      : [],
  };
}

export function normalizeReview(value: ReviewResult): ReviewResult {
  const score = Math.max(0, Math.min(100, Number(value.score) || 0));
  return {
    passed: Boolean(value.passed) && score >= 70,
    score,
    notes: Array.isArray(value.notes) ? value.notes.map(String).slice(0, 6) : [],
  };
}

export function secureGeneratedHtml(value: string) {
  let html = value
    .trim()
    .replace(/^```(?:html)?\s*/i, "")
    .replace(/\s*```$/, "");
  if (html.length > 140_000) throw new Error("Generated source is too large.");
  if (!/<html[\s>]/i.test(html) || !/<body[\s>]/i.test(html)) {
    throw new Error("The model did not return a complete HTML document.");
  }

  const blockedPatterns = [
    /<iframe[\s>]/i,
    /<object[\s>]/i,
    /<embed[\s>]/i,
    /<script[^>]+\bsrc\s*=/i,
    /<meta[^>]+http-equiv\s*=\s*["']?refresh/i,
    /\b(?:window\.)?(?:parent|top|opener)\s*(?:\.|\[)/i,
    /\bdocument\.cookie\b/i,
    /\b(fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(/i,
  ];
  if (blockedPatterns.some((pattern) => pattern.test(html))) {
    throw new Error("Generated source requested capabilities blocked by the preview sandbox.");
  }

  const csp =
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ` +
    `style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: https:; ` +
    `font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">`;
  html = /<head[\s>]/i.test(html)
    ? html.replace(/<head([^>]*)>/i, `<head$1>${csp}`)
    : html.replace(/<html([^>]*)>/i, `<html$1><head>${csp}</head>`);
  return html;
}
