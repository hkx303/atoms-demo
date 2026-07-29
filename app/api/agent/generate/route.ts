import {
  chat,
  normalizeProductSpec,
  normalizeReview,
  parseJsonObject,
  resolveModelConfig,
  secureGeneratedHtml,
  type ModelConfig,
  type ProductSpec,
  type ReviewResult,
} from "../../../../lib/model-provider";
import { buildDemoArtifact } from "../../../../lib/demo-agent";
import { consumePlatformQuota } from "../../../../lib/platform-quota";

type GenerateParent = {
  name?: string;
  prompt?: string;
  sourceCode?: string;
  version?: number;
};

type GeneratePayload = {
  prompt?: string;
  workspaceId?: string;
  config?: ModelConfig;
  parent?: GenerateParent;
};

const encoder = new TextEncoder();

function event(data: unknown) {
  return encoder.encode(`data: ${JSON.stringify(data)}\n\n`);
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function platformFallbackReason(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (/quota|billing|429|rate.?limit/i.test(message)) {
    return "平台模型受到供应商额度或频率限制，本次使用预置生成器。";
  }
  return "平台模型暂时不可用，本次使用预置生成器。";
}

async function runDemoGeneration({
  prompt,
  parent,
  emit,
  fallbackReason,
}: {
  prompt: string;
  parent?: GenerateParent;
  emit: (data: unknown) => void;
  fallbackReason?: string;
}) {
  if (fallbackReason) {
    emit({
      type: "phase",
      event: {
        id: "runtime",
        agent: "Mike",
        role: "Team Lead · Guardrail",
        status: "done",
        title: "已切换到体验模式",
        detail: fallbackReason,
      },
    });
  }

  emit({
    type: "phase",
    event: {
      id: "product",
      agent: "Emma",
      role: "Product Agent · Simulation",
      status: "running",
      title: "正在匹配体验场景",
      detail: "使用预置规则整理产品目标和验收标准。",
    },
  });
  await delay(500);

  const artifact = buildDemoArtifact(prompt, parent);
  const review = fallbackReason
    ? {
        ...artifact.review,
        notes: [fallbackReason, ...artifact.review.notes].slice(0, 5),
      }
    : artifact.review;
  emit({
    type: "phase",
    event: {
      id: "product",
      agent: "Emma",
      role: "Product Agent · Simulation",
      status: "done",
      title: artifact.productSpec.title,
      detail: `${artifact.productSpec.features.length} 个预置能力 · ${artifact.productSpec.audience}`,
    },
  });
  emit({
    type: "artifact",
    artifact: "spec",
    value: artifact.productSpec,
  });

  emit({
    type: "phase",
    event: {
      id: "builder",
      agent: "Alex",
      role: "Engineer Agent · Simulation",
      status: "running",
      title: "正在组装可交互应用",
      detail: "加载确定性模板、示例数据和交互逻辑。",
    },
  });
  await delay(650);
  const sourceCode = secureGeneratedHtml(artifact.sourceCode);
  emit({
    type: "phase",
    event: {
      id: "builder",
      agent: "Alex",
      role: "Engineer Agent · Simulation",
      status: "done",
      title: "应用已编译到安全预览",
      detail: `${Math.round(sourceCode.length / 1024)} KB 单文件体验应用`,
    },
  });
  emit({
    type: "artifact",
    artifact: "source",
    value: sourceCode,
  });

  emit({
    type: "phase",
    event: {
      id: "review",
      agent: "Riley",
      role: "Review Agent · Simulation",
      status: "running",
      title: "正在执行确定性检查",
      detail: "检查预置交互、响应式布局和网络隔离。",
    },
  });
  await delay(450);
  emit({
    type: "phase",
    event: {
      id: "review",
      agent: "Riley",
      role: "Review Agent · Simulation",
      status: "done",
      title: "体验模式检查通过",
      detail: `${review.score}/100 · ${review.notes[0]}`,
    },
  });
  emit({
    type: "complete",
    artifact: {
      ...artifact,
      review,
      sourceCode,
    },
  });
}

export async function POST(request: Request) {
  const payload = (await request.json()) as GeneratePayload;
  const prompt = payload.prompt?.trim();
  if (!prompt || !payload.config) {
    return Response.json(
      { error: "Prompt and model configuration are required." },
      { status: 400 },
    );
  }
  if (prompt.length > 4_000) {
    return Response.json(
      { error: "Prompt must be 4,000 characters or fewer." },
      { status: 400 },
    );
  }
  const config = payload.config;

  const stream = new ReadableStream({
    async start(controller) {
      const emit = (data: unknown) => controller.enqueue(event(data));
      try {
        if (config.mode === "demo") {
          await runDemoGeneration({
            prompt,
            parent: payload.parent,
            emit,
          });
          return;
        }

        const resolvedModel = resolveModelConfig(config);
        if (config.mode === "platform") {
          try {
            const quota = await consumePlatformQuota(
              request,
              payload.workspaceId,
            );
            if (!quota.allowed) {
              await runDemoGeneration({
                prompt,
                parent: payload.parent,
                emit,
                fallbackReason: `平台模型每日 ${quota.limit} 次体验额度已用完，本次使用预置生成器。`,
              });
              return;
            }
          } catch {
            await runDemoGeneration({
              prompt,
              parent: payload.parent,
              emit,
              fallbackReason: "平台额度服务暂不可用，本次使用预置生成器。",
            });
            return;
          }
        }
        emit({
          type: "phase",
          event: {
            id: "product",
            agent: "Emma",
            role: "Product Agent",
            status: "running",
            title: "正在梳理产品需求",
            detail: "识别用户、核心流程和验收标准。",
          },
        });

        const parentContext = payload.parent?.sourceCode
          ? `This is an iteration of "${payload.parent.name}" v${payload.parent.version}.
Existing request: ${payload.parent.prompt}
Requested change: ${prompt}`
          : `New product request: ${prompt}`;
        const specText = await chat(
          config,
          [
            {
              role: "system",
              content: `You are Emma, a decisive product manager for an AI app builder.
Turn the request into a compact product specification.
Return only JSON with this exact shape:
{
  "title": "short product name",
  "kind": "specific application category",
  "summary": "one sentence product summary",
  "audience": "primary user",
  "features": ["3-6 concrete interactive features"],
  "designDirection": {
    "palette": "specific multi-color palette",
    "density": "compact|comfortable|spacious",
    "mood": "specific visual mood"
  },
  "acceptanceCriteria": ["3-6 testable criteria"]
}
Keep the scope feasible as a polished single-page browser application.`,
            },
            { role: "user", content: parentContext },
          ],
          1400,
        );
        const spec = normalizeProductSpec(parseJsonObject<ProductSpec>(specText));
        emit({
          type: "phase",
          event: {
            id: "product",
            agent: "Emma",
            role: "Product Agent",
            status: "done",
            title: spec.title,
            detail: `${spec.features.length} 个核心能力 · ${spec.audience}`,
          },
        });
        emit({ type: "artifact", artifact: "spec", value: spec });

        emit({
          type: "phase",
          event: {
            id: "builder",
            agent: "Alex",
            role: "Engineer Agent",
            status: "running",
            title: "正在设计并编写应用",
            detail: "生成结构、视觉系统和交互逻辑。",
          },
        });
        const existingSource = payload.parent?.sourceCode
          ? `\nExisting application source to improve:\n${payload.parent.sourceCode}`
          : "";
        const htmlText = await chat(
          config,
          [
            {
              role: "system",
              content: `You are Alex, a senior product engineer and UI designer.
Build a polished, self-contained browser application from the product spec.
Return only one complete HTML document, without markdown fences or commentary.

Engineering constraints:
- Include all CSS and JavaScript inline. Do not use external libraries, fonts, images, APIs, fetch, WebSocket, iframe, object, or embed.
- Every promised core flow must genuinely work with local in-memory state.
- Use semantic HTML, accessible labels, keyboard-friendly controls, and responsive layout.
- Buttons must perform real actions. Forms must update the interface without navigation.
- Use lucide-like familiar symbols through text characters only when needed; do not author SVG.
- Avoid gradients, oversized marketing heroes, excessive cards, pill-shaped text controls, and purple-dominated palettes.
- Use multiple coordinated colors, strong typography, clear hierarchy, and an intentional domain-specific visual language.
- Keep border radii at 8px or below and ensure text never overlaps.
- Seed realistic domain-specific data so the first screen feels complete.
- The result must fit naturally from 375px mobile to 1440px desktop.`,
            },
            {
              role: "user",
              content: `Product spec:\n${JSON.stringify(spec, null, 2)}
${existingSource}

Implement the requested product now.`,
            },
          ],
          9000,
        );
        const sourceCode = secureGeneratedHtml(htmlText);
        emit({
          type: "phase",
          event: {
            id: "builder",
            agent: "Alex",
            role: "Engineer Agent",
            status: "done",
            title: "应用已编译到安全预览",
            detail: `${Math.round(sourceCode.length / 1024)} KB 单文件应用`,
          },
        });
        emit({ type: "artifact", artifact: "source", value: sourceCode });

        emit({
          type: "phase",
          event: {
            id: "review",
            agent: "Riley",
            role: "Review Agent",
            status: "running",
            title: "正在检查交付质量",
            detail: "核对功能、交互、响应式和可访问性。",
          },
        });
        const reviewText = await chat(
          config,
          [
            {
              role: "system",
              content: `You are Riley, a strict software reviewer.
Compare the product spec with the supplied HTML application.
Return only JSON:
{
  "passed": true,
  "score": 0,
  "notes": ["up to 5 concise, evidence-based observations"]
}
Set passed true only when the core flows are implemented and the page appears production-ready.`,
            },
            {
              role: "user",
              content: `Product spec:\n${JSON.stringify(spec, null, 2)}

Application source:\n${sourceCode}`,
            },
          ],
          1200,
        );
        const review = normalizeReview(parseJsonObject<ReviewResult>(reviewText));
        emit({
          type: "phase",
          event: {
            id: "review",
            agent: "Riley",
            role: "Review Agent",
            status: "done",
            title: review.passed ? "质量检查通过" : "检查完成，建议继续迭代",
            detail: `${review.score}/100 · ${review.notes[0] || "未发现明显问题"}`,
          },
        });
        emit({
          type: "complete",
          artifact: {
            name: spec.title,
            type: spec.kind,
            prompt,
            summary: spec.summary,
            sourceCode,
            productSpec: spec,
            review,
            provider: config.mode === "platform" ? "platform" : resolvedModel.provider,
            model: resolvedModel.model,
          },
        });
      } catch (error) {
        if (config.mode === "platform") {
          await runDemoGeneration({
            prompt,
            parent: payload.parent,
            emit,
            fallbackReason: platformFallbackReason(error),
          });
          return;
        }
        const message = error instanceof Error ? error.message : "Agent generation failed.";
        emit({ type: "error", error: message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
