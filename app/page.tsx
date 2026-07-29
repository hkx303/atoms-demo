"use client";

import {
  ArrowRight,
  Boxes,
  Clock3,
  Code2,
  LayoutDashboard,
  Rocket,
  Sparkles,
} from "lucide-react";
import { FormEvent, useMemo, useState } from "react";

type Workspace = {
  name: string;
  email: string;
};

const starterApps = [
  {
    id: "sample-1",
    name: "Sales Signal CRM",
    type: "CRM Table",
    prompt: "生成一个销售线索管理工具，包含优先级和跟进状态。",
    updatedAt: "刚刚",
  },
  {
    id: "sample-2",
    name: "Launch Metrics",
    type: "Dashboard",
    prompt: "生成一个产品上线后的指标看板。",
    updatedAt: "演示样例",
  },
];

export default function Home() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [activeApp, setActiveApp] = useState(starterApps[0]);

  function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();

    if (!name || !email) return;
    setWorkspace({ name, email });
  }

  const initials = useMemo(() => {
    if (!workspace?.name) return "AD";
    return workspace.name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("");
  }, [workspace]);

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
          {starterApps.map((app) => (
            <button
              className={`history-item ${activeApp.id === app.id ? "active" : ""}`}
              key={app.id}
              onClick={() => setActiveApp(app)}
              type="button"
            >
              <strong>{app.name}</strong>
              <span>{app.type} · {app.updatedAt}</span>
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
            placeholder="例如：帮我生成一个适合销售团队使用的客户跟进 CRM，包含状态筛选和转化率统计。"
            rows={6}
          />
          <button className="primary-button" type="button">
            <Sparkles size={18} aria-hidden="true" />
            运行 Agent
          </button>
        </div>

        <div className="agent-timeline" aria-label="Agent 执行阶段">
          {["理解需求", "规划界面", "生成代码", "运行预览", "保存结果"].map(
            (step, index) => (
              <div className="timeline-step" key={step}>
                <span>{index + 1}</span>
                <p>{step}</p>
              </div>
            )
          )}
        </div>
      </section>

      <section className="preview-panel" aria-labelledby="preview-title">
        <div className="preview-toolbar">
          <div>
            <p className="eyebrow">Live Preview</p>
            <h2 id="preview-title">{activeApp.name}</h2>
          </div>
          <Code2 size={20} aria-hidden="true" />
        </div>
        <div className="generated-app">
          <div className="generated-header">
            <LayoutDashboard size={22} aria-hidden="true" />
            <div>
              <strong>{activeApp.name}</strong>
              <span>{activeApp.prompt}</span>
            </div>
          </div>
          <div className="metric-grid">
            <div>
              <span>活跃用户</span>
              <strong>2,418</strong>
            </div>
            <div>
              <span>转化率</span>
              <strong>18.7%</strong>
            </div>
            <div>
              <span>待处理</span>
              <strong>36</strong>
            </div>
          </div>
          <div className="mini-table">
            {["Acme Cloud", "Northstar AI", "Vertex Labs"].map((name, index) => (
              <div className="mini-row" key={name}>
                <span>{name}</span>
                <strong>{["高优先级", "跟进中", "已预约"][index]}</strong>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
