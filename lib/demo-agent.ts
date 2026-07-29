import type { ProductSpec, ReviewResult } from "./model-provider";

type DemoKind = "crm" | "workflow" | "quote" | "landing" | "metrics";

type DemoParent = {
  name?: string;
  prompt?: string;
  version?: number;
};

export type DemoArtifact = {
  name: string;
  type: string;
  prompt: string;
  summary: string;
  sourceCode: string;
  productSpec: ProductSpec;
  review: ReviewResult;
  provider: "demo";
  model: "simulation-v1";
};

const kindMeta: Record<
  DemoKind,
  {
    title: string;
    type: string;
    audience: string;
    summary: string;
    features: string[];
    acceptanceCriteria: string[];
    palette: string;
    mood: string;
  }
> = {
  crm: {
    title: "Northstar CRM",
    type: "Sales CRM",
    audience: "销售和客户成功团队",
    summary: "集中管理线索、跟进状态和销售转化的轻量 CRM。",
    features: ["线索搜索", "状态筛选", "新增客户", "转化指标", "跟进记录"],
    acceptanceCriteria: [
      "可以按客户名称搜索",
      "可以按销售阶段筛选",
      "新增客户后列表和指标同步更新",
    ],
    palette: "warm white, charcoal, cobalt, green and amber",
    mood: "quiet, operational and trustworthy",
  },
  workflow: {
    title: "Focus Flow",
    type: "Workflow Board",
    audience: "需要管理日常交付的小型产品团队",
    summary: "通过看板、优先级和负责人管理任务推进。",
    features: ["任务看板", "新增任务", "状态推进", "优先级", "负责人"],
    acceptanceCriteria: [
      "可以新增任务",
      "任务可以在不同阶段之间推进",
      "各列数量随操作实时更新",
    ],
    palette: "paper white, ink, cobalt, coral and green",
    mood: "focused, compact and collaborative",
  },
  quote: {
    title: "Scope Quote",
    type: "Project Quote Calculator",
    audience: "独立设计师和小型创意工作室",
    summary: "根据项目范围、周期和附加服务快速计算报价。",
    features: ["服务选择", "数量调整", "加急系数", "实时报价", "报价摘要"],
    acceptanceCriteria: [
      "修改项目参数后总价即时变化",
      "可以开关附加服务",
      "报价摘要与当前选择一致",
    ],
    palette: "off-white, graphite, vermilion, cobalt and mint",
    mood: "editorial, precise and confident",
  },
  landing: {
    title: "Orbit Launch",
    type: "Product Launch Page",
    audience: "准备验证新产品的创业团队",
    summary: "清晰呈现产品价值并收集早期用户预约。",
    features: ["产品价值展示", "功能导航", "预约表单", "客户证据", "提交反馈"],
    acceptanceCriteria: [
      "导航可以切换内容重点",
      "预约表单可以提交",
      "提交后显示明确成功状态",
    ],
    palette: "white, near-black, cobalt, tomato and teal",
    mood: "direct, modern and launch-ready",
  },
  metrics: {
    title: "Pulse Metrics",
    type: "Analytics Dashboard",
    audience: "关注增长和留存的产品负责人",
    summary: "在一个视图中比较增长、激活和留存趋势。",
    features: ["周期切换", "趋势图", "关键指标", "渠道对比", "洞察摘要"],
    acceptanceCriteria: [
      "切换周期后图表和指标同步变化",
      "渠道数据可比较",
      "当前周期有明确选中状态",
    ],
    palette: "soft gray, charcoal, cobalt, cyan and amber",
    mood: "analytical, crisp and calm",
  },
};

function inferKind(prompt: string): DemoKind {
  const normalized = prompt.toLowerCase();
  if (/报价|quote|预算|价格|成本|设计师/.test(normalized)) return "quote";
  if (/landing|落地页|官网|发布|预约|营销/.test(normalized)) return "landing";
  if (/指标|数据|分析|增长|留存|图表|metrics/.test(normalized)) return "metrics";
  if (/任务|看板|待办|流程|工单|审批|专注/.test(normalized)) return "workflow";
  return "crm";
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function shell(title: string, eyebrow: string, content: string, script: string) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>
    :root{--paper:#f6f5f1;--surface:#fff;--ink:#1b1d22;--muted:#6e727b;--line:#deddd7;--blue:#3157d5;--green:#16845b;--amber:#b4731d;--red:#c64a4a}
    *{box-sizing:border-box}body{margin:0;min-height:100vh;background:var(--paper);color:var(--ink);font-family:Arial,Helvetica,sans-serif}
    button,input,select{font:inherit}button{cursor:pointer}.app{min-height:100vh;display:grid;grid-template-columns:196px minmax(0,1fr)}
    aside{display:grid;align-content:start;gap:24px;padding:22px 16px;background:#202126;color:#fff}.logo{display:flex;align-items:center;gap:10px;font-weight:800}.mark{width:30px;height:30px;display:grid;place-items:center;border-radius:6px;background:#fff;color:#202126}
    nav{display:grid;gap:5px}nav button{display:flex;align-items:center;gap:9px;width:100%;height:38px;border:0;border-radius:6px;padding:0 10px;background:transparent;color:#aeb0b8;text-align:left}nav button.active,nav button:hover{background:#33343a;color:#fff}
    main{min-width:0;padding:26px 30px}.topbar{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;margin-bottom:26px}.eyebrow{margin:0 0 7px;color:var(--blue);font-size:10px;font-weight:900;text-transform:uppercase}.topbar h1{margin:0;font-size:28px;letter-spacing:0}.topbar p{margin:7px 0 0;color:var(--muted);font-size:12px}
    .primary,.secondary{min-height:38px;border-radius:6px;padding:0 14px;font-weight:800}.primary{border:0;background:var(--blue);color:#fff}.secondary{border:1px solid var(--line);background:#fff;color:var(--ink)}
    .metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:18px}.metric{display:grid;gap:9px;border:1px solid var(--line);border-radius:7px;padding:16px;background:#fff}.metric span{color:var(--muted);font-size:11px}.metric strong{font-size:24px}.metric small{color:var(--green);font-weight:800}
    .panel{border:1px solid var(--line);border-radius:7px;background:#fff;overflow:hidden}.panel-head{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line);padding:14px 16px}.panel-head h2{margin:0;font-size:14px}.controls{display:flex;flex-wrap:wrap;gap:8px}
    input,select{height:36px;border:1px solid var(--line);border-radius:5px;background:#fff;padding:0 10px;color:var(--ink)}input:focus,select:focus{outline:2px solid #a9b7e9;outline-offset:1px}
    .badge{display:inline-flex;align-items:center;min-height:24px;border-radius:999px;padding:0 8px;background:#eef1fb;color:var(--blue);font-size:10px;font-weight:800}.badge.green{background:#e8f5ee;color:var(--green)}.badge.amber{background:#fff3df;color:var(--amber)}
    .notice{margin:0 0 18px;border-left:3px solid var(--blue);padding:10px 12px;background:#eceffa;color:#3e4b7d;font-size:11px;line-height:1.5}
    table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid var(--line);padding:12px 14px;text-align:left;font-size:11px}th{color:var(--muted);font-size:9px;text-transform:uppercase}tr:last-child td{border-bottom:0}
    .empty{padding:32px;text-align:center;color:var(--muted)}dialog{width:min(420px,calc(100% - 28px));border:1px solid var(--line);border-radius:8px;padding:0;box-shadow:0 24px 70px rgba(20,20,24,.22)}dialog::backdrop{background:rgba(20,21,25,.45)}.dialog-body{display:grid;gap:14px;padding:20px}.dialog-body h2{margin:0}.dialog-body label{display:grid;gap:6px;font-size:11px;font-weight:700}.dialog-actions{display:flex;justify-content:flex-end;gap:8px}
    @media(max-width:720px){.app{grid-template-columns:1fr}aside{display:flex;align-items:center;justify-content:space-between;padding:12px 14px}aside nav{display:none}main{padding:20px 14px}.topbar{align-items:flex-start}.metrics,.quote-layout,.launch-features{grid-template-columns:1fr!important}.launch-title{font-size:34px!important}.signup-form{display:grid!important}.panel-head{align-items:flex-start;flex-direction:column}table{min-width:620px}.panel{overflow:auto}}
  </style>
</head>
<body>
  <div class="app">
    <aside>
      <div class="logo"><span class="mark">A</span><span>${escapeHtml(title)}</span></div>
      <nav>
        <button class="active">Overview</button>
        <button>Workspace</button>
        <button>Reports</button>
        <button>Settings</button>
      </nav>
    </aside>
    <main>
      <div class="topbar">
        <div><p class="eyebrow">${escapeHtml(eyebrow)}</p><h1>${escapeHtml(title)}</h1><p>Interactive demo workspace</p></div>
      </div>
      ${content}
    </main>
  </div>
  <script>${script}</script>
</body>
</html>`;
}

function crmHtml(title: string, request: string) {
  const content = `
    <p class="notice">Build brief: ${escapeHtml(request)}</p>
    <section class="metrics">
      <div class="metric"><span>Active pipeline</span><strong id="pipeline">$84.2k</strong><small>+12.4%</small></div>
      <div class="metric"><span>Open leads</span><strong id="leadCount">4</strong><small>This month</small></div>
      <div class="metric"><span>Conversion</span><strong>18.7%</strong><small>+2.1 pts</small></div>
    </section>
    <section class="panel">
      <header class="panel-head">
        <h2>Customer pipeline</h2>
        <div class="controls">
          <input id="search" aria-label="Search customers" placeholder="Search customers">
          <select id="stage" aria-label="Filter by stage"><option value="all">All stages</option><option>Qualified</option><option>Proposal</option><option>Won</option></select>
          <button class="primary" id="openDialog">+ Add lead</button>
        </div>
      </header>
      <table><thead><tr><th>Account</th><th>Owner</th><th>Stage</th><th>Value</th></tr></thead><tbody id="rows"></tbody></table>
    </section>
    <dialog id="leadDialog"><form class="dialog-body" id="leadForm"><h2>Add customer</h2><label>Account<input name="account" required></label><label>Owner<input name="owner" required></label><label>Value<input name="value" type="number" min="1000" value="12000" required></label><div class="dialog-actions"><button class="secondary" type="button" id="cancelDialog">Cancel</button><button class="primary" type="submit">Save lead</button></div></form></dialog>`;
  const script = `
    const leads=[{account:"Acme Cloud",owner:"Mia Chen",stage:"Qualified",value:18000},{account:"Northstar AI",owner:"Leo Wang",stage:"Proposal",value:32000},{account:"Vertex Labs",owner:"Ava Lin",stage:"Won",value:24200},{account:"Signal Works",owner:"Noah Li",stage:"Qualified",value:10000}];
    const rows=document.querySelector("#rows"),search=document.querySelector("#search"),stage=document.querySelector("#stage"),dialog=document.querySelector("#leadDialog");
    function badge(value){return value==="Won"?"green":value==="Proposal"?"amber":""}
    function render(){const q=search.value.toLowerCase();const filtered=leads.filter(x=>(stage.value==="all"||x.stage===stage.value)&&x.account.toLowerCase().includes(q));rows.innerHTML=filtered.map(x=>'<tr><td><strong>'+x.account+'</strong></td><td>'+x.owner+'</td><td><span class="badge '+badge(x.stage)+'">'+x.stage+'</span></td><td>$'+x.value.toLocaleString()+'</td></tr>').join("")||'<tr><td class="empty" colspan="4">No matching customers</td></tr>';document.querySelector("#leadCount").textContent=String(leads.length);document.querySelector("#pipeline").textContent="$"+(leads.reduce((sum,x)=>sum+x.value,0)/1000).toFixed(1)+"k"}
    search.addEventListener("input",render);stage.addEventListener("change",render);document.querySelector("#openDialog").onclick=()=>dialog.showModal();document.querySelector("#cancelDialog").onclick=()=>dialog.close();document.querySelector("#leadForm").onsubmit=e=>{e.preventDefault();const data=new FormData(e.currentTarget);leads.unshift({account:data.get("account"),owner:data.get("owner"),stage:"Qualified",value:Number(data.get("value"))});dialog.close();e.currentTarget.reset();render()};render();`;
  return shell(title, "Sales workspace", content, script);
}

function workflowHtml(title: string, request: string) {
  const content = `
    <p class="notice">Build brief: ${escapeHtml(request)}</p>
    <section class="panel">
      <header class="panel-head"><h2>Delivery board</h2><div class="controls"><input id="taskName" aria-label="Task name" placeholder="New task"><button class="primary" id="addTask">+ Add task</button></div></header>
      <div id="board" style="display:grid;grid-template-columns:repeat(3,minmax(180px,1fr));gap:12px;padding:14px;overflow:auto"></div>
    </section>`;
  const script = `
    const tasks=[{name:"Confirm API contract",status:0,priority:"High"},{name:"Polish empty states",status:1,priority:"Medium"},{name:"Run mobile QA",status:1,priority:"High"},{name:"Prepare release notes",status:2,priority:"Low"}];const labels=["To do","In progress","Done"],board=document.querySelector("#board");
    function render(){board.innerHTML=labels.map((label,index)=>'<section style="min-width:180px"><div style="display:flex;justify-content:space-between;margin-bottom:10px"><strong style="font-size:12px">'+label+'</strong><span class="badge">'+tasks.filter(x=>x.status===index).length+'</span></div><div style="display:grid;gap:8px">'+tasks.map((task,taskIndex)=>task.status===index?'<article style="border:1px solid var(--line);border-radius:6px;padding:12px;background:#fafafa"><span class="badge '+(task.priority==="High"?"amber":"")+'">'+task.priority+'</span><p style="margin:10px 0;font-size:12px;font-weight:700">'+task.name+'</p><button class="secondary" data-move="'+taskIndex+'">'+(index===2?"Reopen":"Move forward")+'</button></article>':"").join("")+'</div></section>').join("");document.querySelectorAll("[data-move]").forEach(button=>button.onclick=()=>{const task=tasks[Number(button.dataset.move)];task.status=task.status===2?0:task.status+1;render()})}
    document.querySelector("#addTask").onclick=()=>{const input=document.querySelector("#taskName");if(!input.value.trim())return;tasks.unshift({name:input.value.trim(),status:0,priority:"Medium"});input.value="";render()};render();`;
  return shell(title, "Team workflow", content, script);
}

function quoteHtml(title: string, request: string) {
  const content = `
    <p class="notice">Build brief: ${escapeHtml(request)}</p>
    <div class="quote-layout" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,.65fr);gap:16px">
      <section class="panel"><header class="panel-head"><h2>Project scope</h2></header><div style="display:grid;gap:16px;padding:18px">
        <label>Design screens <input id="screens" type="range" min="3" max="24" value="8"><strong id="screenValue">8</strong></label>
        <label>Timeline <select id="timeline"><option value="1">Standard · 6 weeks</option><option value="1.25">Priority · 4 weeks</option><option value="1.55">Rush · 2 weeks</option></select></label>
        <label><input id="research" type="checkbox" checked style="width:auto;height:auto"> User research</label>
        <label><input id="prototype" type="checkbox" checked style="width:auto;height:auto"> Interactive prototype</label>
      </div></section>
      <section class="panel"><header class="panel-head"><h2>Estimate</h2></header><div style="padding:20px"><p style="color:var(--muted);font-size:11px">PROJECT TOTAL</p><strong id="total" style="font-size:38px">$9,600</strong><p id="summary" style="color:var(--muted);font-size:11px;line-height:1.6"></p><button class="primary" id="approve">Approve estimate</button><p id="approved" style="color:var(--green);font-size:11px"></p></div></section>
    </div>`;
  const script = `
    const screens=document.querySelector("#screens"),timeline=document.querySelector("#timeline"),research=document.querySelector("#research"),prototype=document.querySelector("#prototype");
    function calculate(){const count=Number(screens.value);let base=count*850+(research.checked?1800:0)+(prototype.checked?1000:0);base*=Number(timeline.value);document.querySelector("#screenValue").textContent=count;document.querySelector("#total").textContent="$"+Math.round(base).toLocaleString();document.querySelector("#summary").textContent=count+" screens · "+(research.checked?"Research included · ":"")+(prototype.checked?"Prototype included":"Production files only")}
    [screens,timeline,research,prototype].forEach(item=>item.addEventListener("input",calculate));document.querySelector("#approve").onclick=()=>document.querySelector("#approved").textContent="Estimate approved and saved.";calculate();`;
  return shell(title, "Studio estimate", content, script);
}

function landingHtml(title: string, request: string) {
  const content = `
    <p class="notice">Build brief: ${escapeHtml(request)}</p>
    <section style="min-height:360px;display:grid;align-content:center;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:36px 0">
      <p class="eyebrow">Build less. Learn faster.</p><h2 class="launch-title" style="max-width:680px;margin:0;font-size:48px;line-height:1.05">Turn scattered feedback into decisions your team can ship.</h2><p style="max-width:580px;color:var(--muted);line-height:1.7">A focused research workspace for product teams who need evidence, not another inbox.</p>
      <form class="signup-form" id="signup" style="display:flex;gap:8px;max-width:520px"><input name="email" type="email" required placeholder="Work email" style="height:42px"><button class="primary">Book a demo</button></form><p id="success" style="color:var(--green);font-size:12px"></p>
    </section>
    <section class="launch-features" style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;padding:24px 0"><article><span class="badge">01</span><h3>Collect</h3><p style="color:var(--muted);font-size:11px;line-height:1.6">Bring interviews and notes into one searchable source.</p></article><article><span class="badge green">02</span><h3>Synthesize</h3><p style="color:var(--muted);font-size:11px;line-height:1.6">Turn raw evidence into themes without losing context.</p></article><article><span class="badge amber">03</span><h3>Decide</h3><p style="color:var(--muted);font-size:11px;line-height:1.6">Connect product decisions to the evidence behind them.</p></article></section>`;
  const script = `document.querySelector("#signup").onsubmit=e=>{e.preventDefault();const email=new FormData(e.currentTarget).get("email");document.querySelector("#success").textContent="Thanks — invitation reserved for "+email;e.currentTarget.reset()};`;
  return shell(title, "Product launch", content, script);
}

function metricsHtml(title: string, request: string) {
  const content = `
    <p class="notice">Build brief: ${escapeHtml(request)}</p>
    <div class="controls" style="margin-bottom:14px"><button class="secondary range active" data-range="7">7 days</button><button class="secondary range" data-range="30">30 days</button><button class="secondary range" data-range="90">Quarter</button></div>
    <section class="metrics"><div class="metric"><span>Activation</span><strong id="activation">64%</strong><small id="activationDelta">+4.2%</small></div><div class="metric"><span>Weekly active</span><strong id="active">12.8k</strong><small>Healthy</small></div><div class="metric"><span>Retention</span><strong id="retention">82%</strong><small>+1.8 pts</small></div></section>
    <section class="panel"><header class="panel-head"><h2>Growth signal</h2><span class="badge green">Live sample</span></header><div id="chart" style="height:260px;display:flex;align-items:end;gap:8px;border-bottom:1px solid var(--line);padding:24px;background:#fafafa"></div></section>`;
  const script = `
    const sets={7:[38,45,43,61,58,72,78],30:[32,37,42,39,51,55,62,59,68,74,79,76],90:[24,28,35,31,40,48,44,53,59,64,70,76]};function render(range){const data=sets[range];document.querySelector("#chart").innerHTML=data.map((value,index)=>'<span title="'+value+'" style="flex:1;min-width:10px;height:'+value+'%;border-radius:5px 5px 0 0;background:'+(index===data.length-1?"var(--green)":"var(--blue)")+'"></span>').join("");document.querySelector("#activation").textContent=(range==="7"?"64":range==="30"?"61":"57")+"%";document.querySelector("#active").textContent=range==="7"?"12.8k":range==="30"?"48.3k":"132k";document.querySelector("#retention").textContent=range==="7"?"82%":range==="30"?"79%":"75%";document.querySelectorAll(".range").forEach(button=>button.classList.toggle("active",button.dataset.range===range))}
    document.querySelectorAll(".range").forEach(button=>button.onclick=()=>render(button.dataset.range));render("7");`;
  return shell(title, "Analytics workspace", content, script);
}

function sourceFor(kind: DemoKind, title: string, prompt: string) {
  if (kind === "workflow") return workflowHtml(title, prompt);
  if (kind === "quote") return quoteHtml(title, prompt);
  if (kind === "landing") return landingHtml(title, prompt);
  if (kind === "metrics") return metricsHtml(title, prompt);
  return crmHtml(title, prompt);
}

export function buildDemoArtifact(
  prompt: string,
  parent?: DemoParent,
): DemoArtifact {
  const combinedPrompt = `${parent?.prompt || ""} ${prompt}`;
  const kind = inferKind(combinedPrompt);
  const meta = kindMeta[kind];
  const title = parent?.name
    ? parent.name.replace(/\s+v\d+$/i, "")
    : meta.title;
  const versionNote = parent
    ? ` 基于 v${parent.version || 1} 的体验模式迭代。`
    : "";
  const spec: ProductSpec = {
    title,
    kind: meta.type,
    summary: `${meta.summary}${versionNote}`,
    audience: meta.audience,
    features: meta.features,
    designDirection: {
      palette: meta.palette,
      density: kind === "landing" ? "spacious" : "compact",
      mood: meta.mood,
    },
    acceptanceCriteria: meta.acceptanceCriteria,
  };

  return {
    name: title,
    type: meta.type,
    prompt,
    summary: spec.summary,
    sourceCode: sourceFor(kind, title, prompt),
    productSpec: spec,
    review: {
      passed: true,
      score: 92,
      notes: [
        "预置交互流程已通过确定性检查。",
        "响应式布局覆盖桌面和移动端。",
        "体验模式产物未调用外部网络。",
      ],
    },
    provider: "demo",
    model: "simulation-v1",
  };
}
