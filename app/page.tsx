"use client";

import {
  ArrowRight,
  Boxes,
  Check,
  Clock3,
  Code2,
  Copy,
  LayoutDashboard,
  Loader2,
  Pencil,
  Rocket,
  Sparkles,
  Trash2,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

type Workspace = {
  id: string;
  name: string;
  email: string;
};

type TemplateType = "dashboard" | "landing" | "workflow" | "crm" | "metrics";

type GeneratedApp = {
  id: string;
  workspaceId?: string;
  name: string;
  type: string;
  template: TemplateType;
  prompt: string;
  summary: string;
  createdAt: string;
  version: number;
  parentId?: string;
};

const agentSteps = ["理解需求", "规划界面", "生成代码", "运行预览", "保存结果"];
const remixSuggestions = [
  "增加一个转化率统计图",
  "加入状态筛选器",
  "改成适合移动端销售团队",
  "增加负责人和截止时间",
];

const templateLabels: Record<TemplateType, string> = {
  dashboard: "Operations Dashboard",
  landing: "Launch Page",
  workflow: "Workflow Tool",
  crm: "CRM Table",
  metrics: "Metrics Studio",
};

function inferTemplate(prompt: string): TemplateType {
  const normalized = prompt.toLowerCase();
  if (/crm|客户|销售|线索|跟进/.test(normalized)) return "crm";
  if (/todo|待办|流程|任务|审批|工单/.test(normalized)) return "workflow";
  if (/落地页|官网|landing|pricing|价格|发布/.test(normalized)) return "landing";
  if (/指标|图表|数据|增长|转化|分析|chart/.test(normalized)) return "metrics";
  return "dashboard";
}

function titleFromPrompt(prompt: string, template: TemplateType) {
  const clean = prompt
    .replace(/[。！？.!?]/g, "")
    .replace(/帮我|生成|一个|一款|适合|使用的/g, "")
    .trim();
  const seed = clean.slice(0, 14) || templateLabels[template];
  const suffix: Record<TemplateType, string> = {
    dashboard: "Ops Hub",
    landing: "Launch Site",
    workflow: "Flow Desk",
    crm: "Pipeline CRM",
    metrics: "Metrics Lab",
  };
  return `${seed} ${suffix[template]}`;
}

function buildGeneratedApp(
  prompt: string,
  workspaceId: string,
  parent?: GeneratedApp
): GeneratedApp {
  const template = inferTemplate(`${parent?.prompt ?? ""} ${prompt}`);
  const version = parent ? parent.version + 1 : 1;
  return {
    id: "pending",
    workspaceId,
    name: titleFromPrompt(prompt, template),
    type: templateLabels[template],
    template,
    prompt,
    summary: parent
      ? `基于 v${parent.version} 继续扩展：${prompt}`
      : `从需求生成 ${templateLabels[template]}，包含可交互预览和可扩展结构。`,
    createdAt: new Date().toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }),
    version,
    parentId: parent?.id,
  };
}

export default function Home() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [apps, setApps] = useState<GeneratedApp[]>([]);
  const [activeApp, setActiveApp] = useState<GeneratedApp | null>(null);
  const [prompt, setPrompt] = useState(
    "帮我生成一个适合销售团队使用的客户跟进 CRM，包含状态筛选和转化率统计。"
  );
  const [remixPrompt, setRemixPrompt] = useState("增加一个转化率统计图");
  const [running, setRunning] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const [statusMessage, setStatusMessage] = useState("");
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const saved = window.localStorage.getItem("atoms-demo-workspace");
    if (!saved) {
      setBooting(false);
      return;
    }

    try {
      const parsed = JSON.parse(saved) as Workspace;
      if (parsed.id && parsed.name && parsed.email) {
        setWorkspace(parsed);
        void loadApps(parsed.id);
      }
    } catch {
      window.localStorage.removeItem("atoms-demo-workspace");
    } finally {
      setBooting(false);
    }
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
    setStatusMessage("工作区已创建，生成记录会自动保存。");
    await loadApps(data.workspace.id);
  }

  async function runAgent(nextPrompt: string, parent?: GeneratedApp) {
    const cleanPrompt = nextPrompt.trim();
    if (!cleanPrompt || running || !workspace) return;

    setRunning(true);
    setStatusMessage(parent ? "正在生成 Remix 版本..." : "Agent 正在生成应用...");
    setActiveStep(0);
    for (let index = 1; index < agentSteps.length; index += 1) {
      await new Promise((resolve) => setTimeout(resolve, 520));
      setActiveStep(index);
    }

    const generated = buildGeneratedApp(cleanPrompt, workspace.id, parent);
    const response = await fetch("/api/apps", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(generated),
    });
    const data = await response.json();
    if (!response.ok || !data.app) {
      setStatusMessage(data.error ?? "保存生成结果失败");
      setRunning(false);
      return;
    }
    setApps((current) => [data.app, ...current]);
    setActiveApp(data.app);
    setStatusMessage("应用已生成并保存到历史记录。");
    setRunning(false);
  }

  async function loadApps(workspaceId: string) {
    const response = await fetch(`/api/apps?workspaceId=${encodeURIComponent(workspaceId)}`);
    const data = await response.json();
    if (!response.ok) {
      setStatusMessage(data.error ?? "读取历史记录失败");
      return;
    }
    setApps(data.apps);
    setActiveApp(data.apps[0] ?? null);
  }

  function resetWorkspace() {
    window.localStorage.removeItem("atoms-demo-workspace");
    setWorkspace(null);
    setApps([]);
    setActiveApp(null);
    setStatusMessage("");
  }

  async function renameActiveApp() {
    if (!activeApp) return;
    const nextName = window.prompt("输入新的应用名称", activeApp.name)?.trim();
    if (!nextName) return;

    const response = await fetch(`/api/apps/${activeApp.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: nextName }),
    });
    if (!response.ok) {
      const data = await response.json();
      setStatusMessage(data.error ?? "重命名失败");
      return;
    }
    setApps((current) =>
      current.map((app) => (app.id === activeApp.id ? { ...app, name: nextName } : app))
    );
    setActiveApp({ ...activeApp, name: nextName });
    setStatusMessage("应用名称已更新。");
  }

  async function deleteActiveApp() {
    if (!activeApp) return;
    const response = await fetch(`/api/apps/${activeApp.id}`, { method: "DELETE" });
    if (!response.ok) {
      const data = await response.json();
      setStatusMessage(data.error ?? "删除失败");
      return;
    }
    setApps((current) => {
      const next = current.filter((app) => app.id !== activeApp.id);
      setActiveApp(next[0] ?? null);
      return next;
    });
    setStatusMessage("生成记录已删除。");
  }

  const initials = useMemo(() => {
    if (!workspace?.name) return "AD";
    return workspace.name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("");
  }, [workspace]);

  const parentApp = activeApp?.parentId
    ? apps.find((app) => app.id === activeApp.parentId)
    : null;

  if (booting) {
    return (
      <main className="auth-screen">
        <section className="auth-panel loading-panel" aria-live="polite">
          <Loader2 className="spin" size={28} aria-hidden="true" />
          <strong>正在恢复工作区</strong>
        </section>
      </main>
    );
  }

  if (!workspace) {
    return (
      <main className="auth-screen">
        <section className="auth-panel" aria-labelledby="auth-title">
          <div className="brand-mark">
            <Boxes size={28} aria-hidden="true" />
          </div>
          <div>
            <p className="eyebrow">Atoms-Demo</p>
            <h1 id="auth-title">用一句需求生成可运行应用</h1>
            <p className="auth-copy">
              创建一个轻量工作区，进入智能体驱动的应用生成流程。
            </p>
          </div>
          <form className="auth-form" onSubmit={createWorkspace}>
            <label>
              昵称
              <input name="name" placeholder="例如：Hank" required />
            </label>
            <label>
              邮箱
              <input
                name="email"
                placeholder="you@example.com"
                type="email"
                required
              />
            </label>
            <button className="primary-button" type="submit">
              进入工作台
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            {statusMessage ? <p className="form-status">{statusMessage}</p> : null}
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar" aria-label="项目历史">
        <div className="workspace-card">
          <div className="avatar" aria-hidden="true">
            {initials}
          </div>
          <div>
            <strong>{workspace.name}</strong>
            <span>{workspace.email}</span>
          </div>
        </div>
        <div className="sidebar-heading">
          <span>生成历史</span>
          <Clock3 size={16} aria-hidden="true" />
        </div>
        <div className="history-list">
          {apps.length === 0 ? (
            <div className="empty-state">
              <strong>还没有生成记录</strong>
              <span>输入需求并运行 Agent 后会自动保存。</span>
            </div>
          ) : null}
          {apps.map((app) => (
            <button
              className={`history-item ${activeApp.id === app.id ? "active" : ""}`}
              key={app.id}
              onClick={() => setActiveApp(app)}
              type="button"
            >
              <strong>{app.name}</strong>
              <span>
                v{app.version} · {app.type} · {app.createdAt}
              </span>
              {app.parentId ? <small>Remix from previous version</small> : null}
            </button>
          ))}
        </div>
      </aside>

      <section className="builder-panel" aria-labelledby="builder-title">
        <header className="topbar">
          <div>
            <p className="eyebrow">Agentic App Builder</p>
            <h1 id="builder-title">描述你的产品，生成可预览应用</h1>
          </div>
          <button className="ghost-button" type="button">
            <Rocket size={17} aria-hidden="true" />
            部署就绪
          </button>
        </header>

        <div className="prompt-box">
          <label htmlFor="prompt">应用需求</label>
          <textarea
            id="prompt"
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="例如：帮我生成一个适合销售团队使用的客户跟进 CRM，包含状态筛选和转化率统计。"
            rows={6}
            value={prompt}
          />
          <button
            className="primary-button"
            disabled={running}
            onClick={() => runAgent(prompt)}
            type="button"
          >
            {running ? (
              <Loader2 className="spin" size={18} aria-hidden="true" />
            ) : (
              <Sparkles size={18} aria-hidden="true" />
            )}
            {running ? "Agent 运行中" : "运行 Agent"}
          </button>
        </div>

        <div className="agent-timeline" aria-label="Agent 执行阶段">
          {agentSteps.map((step, index) => {
            const isDone = activeStep > index || (!running && activeStep === agentSteps.length - 1);
            const isActive = running && activeStep === index;
            return (
              <div
                className={`timeline-step ${isActive ? "active" : ""} ${isDone ? "done" : ""}`}
                key={step}
              >
                <span>
                  {isDone ? <Check size={14} aria-hidden="true" /> : index + 1}
                </span>
                <p>{step}</p>
              </div>
            );
          })}
        </div>

        <div className="remix-box">
          <label htmlFor="remix">继续扩展当前应用</label>
          {activeApp ? (
            <p className="remix-context">
              当前版本 v{activeApp.version}
              {parentApp ? `，基于 ${parentApp.name} 扩展` : "，可继续提出修改需求"}。
            </p>
          ) : null}
          <div className="remix-row">
            <input
              id="remix"
              disabled={!activeApp}
              onChange={(event) => setRemixPrompt(event.target.value)}
              value={remixPrompt}
            />
            <button
              className="ghost-button"
              disabled={running || !activeApp}
              onClick={() => runAgent(remixPrompt, activeApp)}
              type="button"
            >
              <Copy size={17} aria-hidden="true" />
              Remix
            </button>
          </div>
          <div className="suggestion-row" aria-label="Remix 建议">
            {remixSuggestions.map((suggestion) => (
              <button
                key={suggestion}
                onClick={() => setRemixPrompt(suggestion)}
                type="button"
              >
                {suggestion}
              </button>
            ))}
          </div>
          {statusMessage ? <p className="form-status">{statusMessage}</p> : null}
          <button className="text-button" onClick={resetWorkspace} type="button">
            切换工作区
          </button>
        </div>
      </section>

      <section className="preview-panel" aria-labelledby="preview-title">
        <div className="preview-toolbar">
          <div>
            <p className="eyebrow">Live Preview</p>
            <h2 id="preview-title">{activeApp?.name ?? "等待生成"}</h2>
          </div>
          <div className="preview-actions">
            <button
              aria-label="重命名当前应用"
              className="icon-button"
              disabled={!activeApp}
              onClick={renameActiveApp}
              type="button"
            >
              <Pencil size={17} aria-hidden="true" />
            </button>
            <button
              aria-label="删除当前应用"
              className="icon-button danger"
              disabled={!activeApp}
              onClick={deleteActiveApp}
              type="button"
            >
              <Trash2 size={17} aria-hidden="true" />
            </button>
            <Code2 size={20} aria-hidden="true" />
          </div>
        </div>
        {activeApp ? <GeneratedPreview app={activeApp} /> : <EmptyPreview />}
      </section>
    </main>
  );
}

function EmptyPreview() {
  return (
    <div className="generated-app empty-preview">
      <Sparkles size={28} aria-hidden="true" />
      <strong>还没有生成应用</strong>
      <p>在左侧创建工作区后，在中间输入需求并运行 Agent，这里会展示可交互预览。</p>
    </div>
  );
}

function GeneratedPreview({ app }: { app: GeneratedApp }) {
  if (app.template === "landing") return <LandingPreview app={app} />;
  if (app.template === "workflow") return <WorkflowPreview app={app} />;
  if (app.template === "crm") return <CrmPreview app={app} />;
  if (app.template === "metrics") return <MetricsPreview app={app} />;
  return <DashboardPreview app={app} />;
}

function PreviewHeader({ app }: { app: GeneratedApp }) {
  return (
    <div className="generated-header">
      <LayoutDashboard size={22} aria-hidden="true" />
      <div>
        <strong>
          {app.name}
          <em>v{app.version}</em>
        </strong>
        <span>{app.summary}</span>
      </div>
    </div>
  );
}

function DashboardPreview({ app }: { app: GeneratedApp }) {
  return (
    <div className="generated-app">
      <PreviewHeader app={app} />
      <div className="metric-grid">
        <Metric label="活跃项目" value="24" />
        <Metric label="自动化任务" value="86" />
        <Metric label="健康度" value="92%" />
      </div>
      <div className="insight-panel">
        <strong>Agent 建议</strong>
        <p>优先处理阻塞超过 24 小时的任务，并将低风险事项批量自动化。</p>
      </div>
      <Rows values={["需求澄清完成", "接口契约待确认", "部署检查通过"]} />
    </div>
  );
}

function LandingPreview({ app }: { app: GeneratedApp }) {
  return (
    <div className="generated-app landing-preview">
      <PreviewHeader app={app} />
      <div className="launch-hero">
        <p>AI-first product launch</p>
        <h3>{app.name}</h3>
        <button type="button">预约演示</button>
      </div>
      <div className="feature-strip">
        <span>快速上线</span>
        <span>数据留存</span>
        <span>持续迭代</span>
      </div>
    </div>
  );
}

function WorkflowPreview({ app }: { app: GeneratedApp }) {
  return (
    <div className="generated-app">
      <PreviewHeader app={app} />
      <Rows values={["收集需求", "Agent 拆解", "人工确认", "自动交付"]} />
      <div className="kanban-grid">
        <Column title="待处理" count="7" />
        <Column title="进行中" count="3" />
        <Column title="已完成" count="18" />
      </div>
    </div>
  );
}

function CrmPreview({ app }: { app: GeneratedApp }) {
  return (
    <div className="generated-app">
      <PreviewHeader app={app} />
      <div className="metric-grid">
        <Metric label="线索" value="128" />
        <Metric label="转化率" value="18.7%" />
        <Metric label="本周跟进" value="36" />
      </div>
      <Rows values={["Acme Cloud · 高优先级", "Northstar AI · 跟进中", "Vertex Labs · 已预约"]} />
    </div>
  );
}

function MetricsPreview({ app }: { app: GeneratedApp }) {
  return (
    <div className="generated-app">
      <PreviewHeader app={app} />
      <div className="chart-card">
        {[42, 64, 52, 78, 91, 84, 96].map((height, index) => (
          <span key={index} style={{ height: `${height}%` }} />
        ))}
      </div>
      <div className="metric-grid">
        <Metric label="ARR 增长" value="+21%" />
        <Metric label="激活率" value="63%" />
        <Metric label="流失风险" value="低" />
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Rows({ values }: { values: string[] }) {
  return (
    <div className="mini-table">
      {values.map((value) => (
        <div className="mini-row" key={value}>
          <span>{value}</span>
          <strong>Ready</strong>
        </div>
      ))}
    </div>
  );
}

function Column({ title, count }: { title: string; count: string }) {
  return (
    <div>
      <strong>{title}</strong>
      <span>{count} items</span>
    </div>
  );
}
