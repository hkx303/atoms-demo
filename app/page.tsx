"use client";

import {
  ArrowUp,
  Bot,
  Boxes,
  Check,
  ChevronRight,
  Code2,
  Download,
  ExternalLink,
  FileCode2,
  KeyRound,
  Loader2,
  Monitor,
  Plus,
  RefreshCw,
  Settings2,
  Smartphone,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type Workspace = {
  id: string;
  name: string;
  email: string;
};

type ProductSpec = {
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

type ReviewResult = {
  passed?: boolean;
  score?: number;
  notes?: string[];
};

type AgentEvent = {
  id: string;
  agent: string;
  role: string;
  status: "running" | "done" | "error";
  title: string;
  detail: string;
};

type GeneratedApp = {
  id: string;
  workspaceId?: string;
  parentId?: string;
  name: string;
  type: string;
  template: string;
  prompt: string;
  summary: string;
  sourceCode?: string;
  productSpec?: ProductSpec;
  agentEvents?: AgentEvent[];
  review?: ReviewResult;
  provider?: string;
  model?: string;
  createdAt: string;
  version: number;
};

type ProviderId = "openai" | "deepseek" | "openrouter" | "custom";

type ModelConfig = {
  mode: "demo" | "platform" | "byok";
  provider: ProviderId;
  model: string;
  apiKey: string;
  baseUrl: string;
};

type ProviderCatalog = {
  id: ProviderId;
  name: string;
  baseUrl: string;
  models: readonly string[];
};

type Catalog = {
  platform: { available: boolean; model: string | null; dailyLimit: number };
  providers: ProviderCatalog[];
};

type StreamMessage =
  | { type: "phase"; event: AgentEvent }
  | { type: "artifact"; artifact: "spec" | "source"; value: ProductSpec | string }
  | {
      type: "complete";
      artifact: Omit<
        GeneratedApp,
        "id" | "workspaceId" | "parentId" | "template" | "createdAt" | "version"
      >;
    }
  | { type: "error"; error: string };

const starterIdeas = [
  "面向销售团队的客户跟进 CRM",
  "带标签和计时器的专注任务板",
  "独立设计师的项目报价计算器",
];

const defaultModelConfig: ModelConfig = {
  mode: "demo",
  provider: "openai",
  model: "gpt-5-mini",
  apiKey: "",
  baseUrl: "",
};

function formatCreatedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function upsertEvent(events: AgentEvent[], next: AgentEvent) {
  const index = events.findIndex((item) => item.id === next.id);
  if (index === -1) return [...events, next];
  return events.map((item, itemIndex) => (itemIndex === index ? next : item));
}

async function readEventStream(
  response: Response,
  onMessage: (message: StreamMessage) => void,
) {
  if (!response.body) throw new Error("浏览器不支持流式响应。");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      const line = block
        .split("\n")
        .find((candidate) => candidate.startsWith("data: "));
      if (line) onMessage(JSON.parse(line.slice(6)) as StreamMessage);
    }
    if (done) break;
  }
}

async function requestApps(workspaceId: string): Promise<GeneratedApp[]> {
  const response = await fetch(
    `/api/apps?workspaceId=${encodeURIComponent(workspaceId)}`,
  );
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error ?? "读取历史记录失败");
  }
  return data.apps;
}

export default function Home() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [apps, setApps] = useState<GeneratedApp[]>([]);
  const [activeApp, setActiveApp] = useState<GeneratedApp | null>(null);
  const [prompt, setPrompt] = useState("");
  const [running, setRunning] = useState(false);
  const [runEvents, setRunEvents] = useState<AgentEvent[]>([]);
  const [liveSpec, setLiveSpec] = useState<ProductSpec | null>(null);
  const [liveSource, setLiveSource] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [booting, setBooting] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [previewKey, setPreviewKey] = useState(0);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [modelConfig, setModelConfig] = useState<ModelConfig>(defaultModelConfig);
  const [connectionState, setConnectionState] = useState<
    "idle" | "testing" | "success" | "error"
  >("idle");
  const [connectionMessage, setConnectionMessage] = useState("");
  const composerRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const savedWorkspace = window.localStorage.getItem("atoms-demo-workspace");
    const savedModel = window.localStorage.getItem("atoms-demo-model-preferences");
    if (savedModel) {
      void Promise.resolve(savedModel).then((value) => {
        try {
          const parsed = JSON.parse(value) as Partial<ModelConfig>;
          setModelConfig((current) => ({
            ...current,
            mode:
              parsed.mode === "platform"
                ? "platform"
                : parsed.mode === "byok"
                  ? "byok"
                  : "demo",
            provider: parsed.provider ?? current.provider,
            model: parsed.model ?? current.model,
            baseUrl: parsed.baseUrl ?? "",
            apiKey: "",
          }));
        } catch {
          window.localStorage.removeItem("atoms-demo-model-preferences");
        }
      });
    }

    void fetch("/api/model/catalog")
      .then((response) => response.json())
      .then((data: Catalog) => {
        setCatalog(data);
        if (data.platform.available && !savedModel) {
          setModelConfig((current) => ({
            ...current,
            mode: "platform",
            model: data.platform.model || current.model,
          }));
        }
      })
      .catch(() => setStatusMessage("模型目录暂时不可用。"));

    void Promise.resolve(savedWorkspace).then(async (value) => {
      if (!value) {
        setBooting(false);
        return;
      }
      try {
        const parsed = JSON.parse(value) as Workspace;
        if (parsed.id && parsed.name && parsed.email) {
          setWorkspace(parsed);
          const items = await requestApps(parsed.id);
          setApps(items);
          setActiveApp(items[0] ?? null);
        }
      } catch (error) {
        if (error instanceof SyntaxError) {
          window.localStorage.removeItem("atoms-demo-workspace");
        } else {
          setStatusMessage(
            error instanceof Error ? error.message : "读取历史记录失败",
          );
        }
      } finally {
        setBooting(false);
      }
    });
  }, []);

  async function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    if (!name || !email) return;

    setStatusMessage("正在创建工作区...");
    const response = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email }),
    });
    const data = await response.json();
    if (!response.ok) {
      setStatusMessage(data.error ?? "工作区创建失败");
      return;
    }
    setWorkspace(data.workspace);
    window.localStorage.setItem("atoms-demo-workspace", JSON.stringify(data.workspace));
    setStatusMessage("");
    try {
      const items = await requestApps(data.workspace.id);
      setApps(items);
      setActiveApp(items[0] ?? null);
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "读取历史记录失败",
      );
    }
  }

  function hasUsableModel() {
    if (modelConfig.mode === "demo") return true;
    if (modelConfig.mode === "platform") return Boolean(catalog?.platform.available);
    return Boolean(modelConfig.apiKey.trim() && modelConfig.model.trim());
  }

  async function runAgent(nextPrompt: string, parent?: GeneratedApp | null) {
    const cleanPrompt = nextPrompt.trim();
    if (!cleanPrompt || running || !workspace) return;
    if (!hasUsableModel()) {
      setSettingsOpen(true);
      setConnectionMessage("请先配置一个可用模型。");
      return;
    }

    setRunning(true);
    setRunEvents([]);
    setLiveSpec(null);
    setLiveSource("");
    setStatusMessage("");
    let capturedEvents: AgentEvent[] = [];
    let artifact:
      | Extract<StreamMessage, { type: "complete" }>["artifact"]
      | undefined;

    try {
      const response = await fetch("/api/agent/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: cleanPrompt,
          workspaceId: workspace.id,
          config: modelConfig,
          parent: parent?.sourceCode
            ? {
                name: parent.name,
                prompt: parent.prompt,
                sourceCode: parent.sourceCode,
                version: parent.version,
              }
            : undefined,
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? "Agent 请求失败。");
      }

      await readEventStream(response, (message) => {
        if (message.type === "phase") {
          capturedEvents = upsertEvent(capturedEvents, message.event);
          setRunEvents([...capturedEvents]);
        }
        if (message.type === "artifact" && message.artifact === "spec") {
          setLiveSpec(message.value as ProductSpec);
        }
        if (message.type === "artifact" && message.artifact === "source") {
          setLiveSource(message.value as string);
        }
        if (message.type === "complete") artifact = message.artifact;
        if (message.type === "error") throw new Error(message.error);
      });

      if (!artifact) throw new Error("Agent 没有返回可运行产物。");
      const nextVersion = parent ? parent.version + 1 : 1;
      const pendingApp = {
        ...artifact,
        workspaceId: workspace.id,
        parentId: parent?.id,
        template: "generated",
        version: nextVersion,
        agentEvents: capturedEvents,
      };
      const saveResponse = await fetch("/api/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pendingApp),
      });
      const saved = await saveResponse.json();
      if (!saveResponse.ok || !saved.app) {
        throw new Error(saved.error ?? "保存生成结果失败。");
      }
      setApps((current) => [saved.app, ...current]);
      setActiveApp(saved.app);
      setPrompt("");
      setStatusMessage(
        artifact.provider === "demo" && modelConfig.mode === "platform"
          ? "平台体验额度已用完，本次已自动切换体验模式并保存。"
          : "已保存为新的可运行版本。",
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "生成失败。";
      setStatusMessage(message);
    } finally {
      setRunning(false);
    }
  }

  function startNewProject() {
    setActiveApp(null);
    setRunEvents([]);
    setLiveSpec(null);
    setLiveSource("");
    setPrompt("");
    setStatusMessage("");
    composerRef.current?.focus();
  }

  function saveModelPreferences() {
    const safePreferences = {
      mode: modelConfig.mode,
      provider: modelConfig.provider,
      model: modelConfig.model,
      baseUrl: modelConfig.baseUrl,
    };
    window.localStorage.setItem(
      "atoms-demo-model-preferences",
      JSON.stringify(safePreferences),
    );
    setSettingsOpen(false);
  }

  async function testConnection() {
    setConnectionState("testing");
    setConnectionMessage("正在验证模型...");
    try {
      const response = await fetch("/api/model/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: modelConfig }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error ?? "连接失败。");
      setConnectionState("success");
      setConnectionMessage(`连接成功 · ${data.latencyMs}ms`);
    } catch (error) {
      setConnectionState("error");
      setConnectionMessage(error instanceof Error ? error.message : "连接失败。");
    }
  }

  async function deleteActiveApp() {
    if (!activeApp) return;
    const response = await fetch(`/api/apps/${activeApp.id}`, { method: "DELETE" });
    if (!response.ok) {
      setStatusMessage("删除失败，请稍后重试。");
      return;
    }
    setApps((current) => {
      const next = current.filter((item) => item.id !== activeApp.id);
      setActiveApp(next[0] ?? null);
      return next;
    });
    setStatusMessage("版本已删除。");
  }

  function downloadSource() {
    const source = activeSource;
    if (!source) return;
    const blob = new Blob([source], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(activeApp?.name || "generated-app")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.html`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function openPreview() {
    if (!activeSource) return;
    const blob = new Blob([activeSource], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  function resetWorkspace() {
    window.localStorage.removeItem("atoms-demo-workspace");
    setWorkspace(null);
    setApps([]);
    setActiveApp(null);
    setStatusMessage("");
  }

  const activeSource = liveSource || activeApp?.sourceCode || "";
  const savedSpec =
    activeApp?.productSpec && Array.isArray(activeApp.productSpec.features)
      ? activeApp.productSpec
      : null;
  const activeSpec = liveSpec || savedSpec;
  const visibleEvents = running ? runEvents : activeApp?.agentEvents || [];
  const selectedProvider = catalog?.providers.find(
    (provider) => provider.id === modelConfig.provider,
  );
  const displayedModel =
    modelConfig.mode === "demo"
      ? "Demo Agent · Simulated"
      : modelConfig.mode === "platform"
        ? catalog?.platform.model || "Platform model"
        : modelConfig.model;
  const initials = useMemo(
    () =>
      workspace?.name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("") || "AD",
    [workspace],
  );

  if (booting) {
    return (
      <main className="boot-screen" aria-live="polite">
        <Boxes size={28} />
        <Loader2 className="spin" size={20} />
      </main>
    );
  }

  if (!workspace) {
    return (
      <main className="onboarding">
        <header className="onboarding-brand">
          <span className="brand-symbol">
            <Boxes size={21} />
          </span>
          <strong>Atoms-Demo</strong>
        </header>
        <section className="onboarding-content" aria-labelledby="onboarding-title">
          <p className="kicker">AI product studio</p>
          <h1 id="onboarding-title">从一个想法，开始构建。</h1>
          <p className="onboarding-copy">
            创建你的工作区。项目、源码和每次 Agent 迭代都会保存下来。
          </p>
          <form className="onboarding-form" onSubmit={createWorkspace}>
            <label>
              昵称
              <input name="name" placeholder="Hank" autoComplete="name" required />
            </label>
            <label>
              邮箱
              <input
                name="email"
                placeholder="you@example.com"
                type="email"
                autoComplete="email"
                required
              />
            </label>
            <button className="primary-command" type="submit">
              创建工作区
              <ChevronRight size={17} />
            </button>
            {statusMessage ? <p className="inline-status error">{statusMessage}</p> : null}
          </form>
        </section>
        <footer className="onboarding-footer">
          <span>Agent planning</span>
          <span>Sandbox preview</span>
          <span>Version history</span>
        </footer>
      </main>
    );
  }

  return (
    <main className="studio-shell">
      <aside className="project-sidebar" aria-label="项目导航">
        <div className="studio-brand">
          <span className="brand-symbol">
            <Boxes size={19} />
          </span>
          <strong>Atoms-Demo</strong>
        </div>
        <button className="new-project" onClick={startNewProject} type="button">
          <Plus size={17} />
          新应用
        </button>
        <div className="history-heading">
          <span>项目</span>
          <span>{apps.length}</span>
        </div>
        <nav className="project-list">
          {apps.map((app) => (
            <button
              className={`project-item ${activeApp?.id === app.id ? "active" : ""}`}
              key={app.id}
              onClick={() => {
                setActiveApp(app);
                setRunEvents([]);
                setLiveSpec(null);
                setLiveSource("");
              }}
              type="button"
            >
              <span className="project-icon">
                <FileCode2 size={15} />
              </span>
              <span className="project-copy">
                <strong>{app.name}</strong>
                <small>
                  v{app.version} · {formatCreatedAt(app.createdAt)}
                </small>
              </span>
            </button>
          ))}
          {apps.length === 0 ? (
            <p className="sidebar-empty">生成的应用会出现在这里。</p>
          ) : null}
        </nav>
        <div className="workspace-menu">
          <span className="avatar">{initials}</span>
          <span>
            <strong>{workspace.name}</strong>
            <small>{workspace.email}</small>
          </span>
          <button
            aria-label="模型与工作区设置"
            className="bare-icon"
            onClick={() => setSettingsOpen(true)}
            title="模型与工作区设置"
            type="button"
          >
            <Settings2 size={17} />
          </button>
        </div>
      </aside>

      <section className="agent-workspace" aria-label="Agent 工作区">
        <header className="agent-header">
          <div>
            <span>{activeApp ? `VERSION ${activeApp.version}` : "NEW BUILD"}</span>
            <strong>{activeApp?.name || "Build session"}</strong>
          </div>
          <button
            className="model-trigger"
            onClick={() => setSettingsOpen(true)}
            type="button"
          >
            <span className={`model-dot ${hasUsableModel() ? "online" : ""}`} />
            {displayedModel}
            <Settings2 size={14} />
          </button>
        </header>

        <div className="conversation">
          {modelConfig.mode === "demo" ? (
            <div className="simulation-notice" role="status">
              <Bot size={14} />
              <span>体验模式</span>
              使用预置生成器，不调用外部模型
            </div>
          ) : null}
          {!activeApp && !running ? (
            <section className="conversation-empty">
              <span className="empty-mark">
                <Sparkles size={22} />
              </span>
              <h1>What should we build?</h1>
              <div className="idea-list">
                {starterIdeas.map((idea) => (
                  <button key={idea} onClick={() => setPrompt(idea)} type="button">
                    <span>{idea}</span>
                    <ArrowUp size={15} />
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <>
              <div className="request-message">
                <span className="message-avatar">
                  <UserRound size={15} />
                </span>
                <div>
                  <small>{running ? "Current request" : "Last request"}</small>
                  <p>{running ? prompt : activeApp?.prompt}</p>
                </div>
              </div>
              <div className="agent-feed">
                {visibleEvents.map((item) => (
                  <article className="agent-event" key={item.id}>
                    <span className={`agent-avatar ${item.status}`}>
                      {item.status === "running" ? (
                        <Loader2 className="spin" size={15} />
                      ) : (
                        <Bot size={15} />
                      )}
                    </span>
                    <div>
                      <div className="event-meta">
                        <strong>{item.agent}</strong>
                        <span>{item.role}</span>
                        {item.status === "done" ? <Check size={13} /> : null}
                      </div>
                      <p>{item.title}</p>
                      <small>{item.detail}</small>
                    </div>
                  </article>
                ))}
              </div>
              {activeSpec ? (
                <section className="spec-artifact">
                  <header>
                    <span>
                      <FileCode2 size={15} />
                      Product brief
                    </span>
                    <strong>{activeSpec.kind}</strong>
                  </header>
                  <p>{activeSpec.summary}</p>
                  <div className="feature-list">
                    {activeSpec.features.slice(0, 5).map((feature) => (
                      <span key={feature}>{feature}</span>
                    ))}
                  </div>
                </section>
              ) : null}
              {!running && activeApp?.review?.score ? (
                <section className="review-result">
                  <span className="review-score">{activeApp.review.score}</span>
                  <div>
                    <strong>Review score</strong>
                    <p>{activeApp.review.notes?.[0] || "核心流程检查完成。"}</p>
                  </div>
                </section>
              ) : null}
            </>
          )}
        </div>

        <div className="composer-area">
          {statusMessage ? (
            <p className={`inline-status ${statusMessage.includes("失败") ? "error" : ""}`}>
              {statusMessage}
            </p>
          ) : null}
          <div className="composer">
            <textarea
              aria-label={activeApp ? "继续修改当前应用" : "描述要生成的应用"}
              disabled={running}
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                  void runAgent(prompt, activeApp);
                }
              }}
              placeholder={
                activeApp
                  ? "继续修改当前应用..."
                  : "描述产品、用户和必须完成的核心流程..."
              }
              ref={composerRef}
              rows={3}
              value={prompt}
            />
            <div className="composer-footer">
              <span>{activeApp ? `Remix v${activeApp.version}` : "New application"}</span>
              <button
                aria-label="发送给 Agent"
                className="send-button"
                disabled={running || !prompt.trim()}
                onClick={() => void runAgent(prompt, activeApp)}
                title="发送给 Agent"
                type="button"
              >
                {running ? (
                  <Loader2 className="spin" size={17} />
                ) : (
                  <ArrowUp size={17} />
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="preview-workspace" aria-label="应用预览">
        <header className="preview-toolbar">
          <div className="preview-location">
            <span className="traffic-lights" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="preview-address">
              {activeApp ? `preview/${activeApp.id.slice(0, 8)}` : "preview/new"}
            </span>
          </div>
          <div className="preview-tools">
            <div className="viewport-control" aria-label="预览尺寸">
              <button
                aria-label="桌面预览"
                className={viewport === "desktop" ? "active" : ""}
                onClick={() => setViewport("desktop")}
                title="桌面预览"
                type="button"
              >
                <Monitor size={16} />
              </button>
              <button
                aria-label="手机预览"
                className={viewport === "mobile" ? "active" : ""}
                onClick={() => setViewport("mobile")}
                title="手机预览"
                type="button"
              >
                <Smartphone size={16} />
              </button>
            </div>
            <button
              aria-label="刷新预览"
              className="toolbar-icon"
              disabled={!activeSource}
              onClick={() => setPreviewKey((value) => value + 1)}
              title="刷新预览"
              type="button"
            >
              <RefreshCw size={16} />
            </button>
            <button
              aria-label="查看源码"
              className="toolbar-icon"
              disabled={!activeSource}
              onClick={() => setCodeOpen(true)}
              title="查看源码"
              type="button"
            >
              <Code2 size={17} />
            </button>
            <button
              aria-label="下载应用源码"
              className="toolbar-icon"
              disabled={!activeSource}
              onClick={downloadSource}
              title="下载应用源码"
              type="button"
            >
              <Download size={16} />
            </button>
            <button
              aria-label="在新窗口打开"
              className="toolbar-icon"
              disabled={!activeSource}
              onClick={openPreview}
              title="在新窗口打开"
              type="button"
            >
              <ExternalLink size={16} />
            </button>
            {activeApp ? (
              <button
                aria-label="删除当前版本"
                className="toolbar-icon danger"
                onClick={() => void deleteActiveApp()}
                title="删除当前版本"
                type="button"
              >
                <Trash2 size={16} />
              </button>
            ) : null}
          </div>
        </header>

        <div className={`preview-canvas ${viewport}`}>
          {activeSource ? (
            <iframe
              key={`${previewKey}-${activeSource.length}`}
              sandbox="allow-forms allow-modals allow-scripts"
              srcDoc={activeSource}
              title={activeApp?.name || liveSpec?.title || "Generated application"}
            />
          ) : running ? (
            <div className="preview-building">
              <span className="build-pulse">
                <Sparkles size={22} />
              </span>
              <strong>{runEvents.at(-1)?.title || "Agent 正在启动"}</strong>
              <p>{runEvents.at(-1)?.detail || "连接模型并准备生成环境。"}</p>
              <div className="build-progress">
                <i style={{ width: `${Math.max(14, runEvents.length * 30)}%` }} />
              </div>
            </div>
          ) : activeApp ? (
            <LegacyPreview app={activeApp} />
          ) : (
            <div className="preview-empty">
              <span className="preview-grid-icon">
                <i />
                <i />
                <i />
                <i />
              </span>
              <strong>Preview canvas</strong>
              <p>生成结果将在这里运行。</p>
            </div>
          )}
        </div>
      </section>

      {settingsOpen ? (
        <ModelSettings
          catalog={catalog}
          config={modelConfig}
          connectionMessage={connectionMessage}
          connectionState={connectionState}
          onChange={(next) => {
            setModelConfig(next);
            setConnectionState("idle");
            setConnectionMessage("");
          }}
          onClose={() => setSettingsOpen(false)}
          onResetWorkspace={resetWorkspace}
          onSave={saveModelPreferences}
          onTest={() => void testConnection()}
          selectedProvider={selectedProvider}
        />
      ) : null}

      {codeOpen && activeSource ? (
        <div className="overlay" role="presentation">
          <section className="code-drawer" role="dialog" aria-modal="true">
            <header>
              <div>
                <span>GENERATED ARTIFACT</span>
                <strong>{activeApp?.name || liveSpec?.title}.html</strong>
              </div>
              <button
                aria-label="关闭源码"
                className="bare-icon"
                onClick={() => setCodeOpen(false)}
                title="关闭"
                type="button"
              >
                <X size={18} />
              </button>
            </header>
            <pre>
              <code>{activeSource}</code>
            </pre>
            <footer>
              <span>{activeSource.split("\n").length} lines</span>
              <button className="secondary-command" onClick={downloadSource} type="button">
                <Download size={16} />
                下载 HTML
              </button>
            </footer>
          </section>
        </div>
      ) : null}
    </main>
  );
}

function ModelSettings({
  catalog,
  config,
  connectionMessage,
  connectionState,
  onChange,
  onClose,
  onResetWorkspace,
  onSave,
  onTest,
  selectedProvider,
}: {
  catalog: Catalog | null;
  config: ModelConfig;
  connectionMessage: string;
  connectionState: "idle" | "testing" | "success" | "error";
  onChange: (config: ModelConfig) => void;
  onClose: () => void;
  onResetWorkspace: () => void;
  onSave: () => void;
  onTest: () => void;
  selectedProvider?: ProviderCatalog;
}) {
  return (
    <div className="overlay" role="presentation">
      <section className="settings-dialog" role="dialog" aria-modal="true">
        <header>
          <div>
            <span>MODEL RUNTIME</span>
            <h2>模型配置</h2>
          </div>
          <button
            aria-label="关闭模型配置"
            className="bare-icon"
            onClick={onClose}
            title="关闭"
            type="button"
          >
            <X size={18} />
          </button>
        </header>

        <div className="mode-control">
          <button
            className={config.mode === "demo" ? "active" : ""}
            onClick={() => onChange({ ...config, mode: "demo" })}
            type="button"
          >
            Demo Agent
          </button>
          <button
            className={config.mode === "platform" ? "active" : ""}
            onClick={() => onChange({ ...config, mode: "platform" })}
            type="button"
          >
            平台模型
          </button>
          <button
            className={config.mode === "byok" ? "active" : ""}
            onClick={() => onChange({ ...config, mode: "byok" })}
            type="button"
          >
            自定义 Key
          </button>
        </div>

        {config.mode === "demo" ? (
          <div className="platform-runtime demo-runtime">
            <span className="runtime-icon demo">
              <Bot size={19} />
            </span>
            <div>
              <strong>
                Demo Agent <span className="simulation-badge">SIMULATED</span>
              </strong>
              <p>体验模式使用预置生成器，不调用外部模型，也不需要 API Key。</p>
            </div>
          </div>
        ) : config.mode === "platform" ? (
          <div className="platform-runtime">
            <span className={`runtime-icon ${catalog?.platform.available ? "ready" : ""}`}>
              <Sparkles size={19} />
            </span>
            <div>
              <strong>{catalog?.platform.model || "Platform model"}</strong>
              <p>
                {catalog?.platform.available
                  ? `服务端模型已配置，每个工作区每天可生成 ${catalog.platform.dailyLimit} 次。`
                  : "线上暂未配置平台 Key，请切换到自定义 Key。"}
              </p>
            </div>
          </div>
        ) : (
          <div className="settings-fields">
            <label>
              Provider
              <select
                onChange={(event) => {
                  const provider = catalog?.providers.find(
                    (item) => item.id === event.target.value,
                  );
                  onChange({
                    ...config,
                    provider: event.target.value as ProviderId,
                    model: provider?.models[0] || "",
                    baseUrl: provider?.id === "custom" ? config.baseUrl : "",
                  });
                }}
                value={config.provider}
              >
                {(catalog?.providers || []).map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {provider.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Model ID
              <input
                list="model-options"
                onChange={(event) => onChange({ ...config, model: event.target.value })}
                placeholder="输入模型 ID"
                value={config.model}
              />
              <datalist id="model-options">
                {(selectedProvider?.models || []).map((model) => (
                  <option key={model} value={model} />
                ))}
              </datalist>
            </label>
            {config.provider === "custom" ? (
              <label>
                Base URL
                <input
                  onChange={(event) =>
                    onChange({ ...config, baseUrl: event.target.value })
                  }
                  placeholder="https://api.example.com/v1"
                  type="url"
                  value={config.baseUrl}
                />
              </label>
            ) : null}
            <label>
              API Key
              <span className="secret-input">
                <KeyRound size={16} />
                <input
                  autoComplete="off"
                  onChange={(event) =>
                    onChange({ ...config, apiKey: event.target.value })
                  }
                  placeholder="仅保存在当前页面内存"
                  type="password"
                  value={config.apiKey}
                />
              </span>
            </label>
          </div>
        )}

        {connectionMessage ? (
          <p className={`connection-status ${connectionState}`}>
            {connectionState === "success" ? <Check size={15} /> : null}
            {connectionState === "testing" ? (
              <Loader2 className="spin" size={15} />
            ) : null}
            {connectionMessage}
          </p>
        ) : null}

        <footer className="settings-actions">
          <button className="text-command danger" onClick={onResetWorkspace} type="button">
            退出工作区
          </button>
          <span />
          {config.mode === "byok" ? (
            <button
              className="secondary-command"
              disabled={connectionState === "testing"}
              onClick={onTest}
              type="button"
            >
              测试连接
            </button>
          ) : null}
          <button className="primary-command compact" onClick={onSave} type="button">
            保存配置
          </button>
        </footer>
      </section>
    </div>
  );
}

function LegacyPreview({ app }: { app: GeneratedApp }) {
  return (
    <div className="legacy-preview">
      <header>
        <span className="legacy-logo">{app.name.slice(0, 1).toUpperCase()}</span>
        <strong>{app.name}</strong>
        <button type="button">New record</button>
      </header>
      <section>
        <p>Overview</p>
        <h2>{app.type}</h2>
        <div className="legacy-metrics">
          <span>
            <small>Active</small>
            <strong>128</strong>
          </span>
          <span>
            <small>Conversion</small>
            <strong>18.7%</strong>
          </span>
          <span>
            <small>Health</small>
            <strong>92</strong>
          </span>
        </div>
        <div className="legacy-table">
          {["Discovery complete", "Interface ready", "Deployment verified"].map(
            (item) => (
              <p key={item}>
                <span>{item}</span>
                <strong>Ready</strong>
              </p>
            ),
          )}
        </div>
      </section>
    </div>
  );
}
