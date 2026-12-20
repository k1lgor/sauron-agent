/**
 * Proof that the Sauron package does what it claims, without a model call.
 *
 *   bun test/smoke.ts                        -> persona + agent-definition assertions
 *   PI_SUBAGENT_CHILD=1 bun test/smoke.ts    -> child session must stay silent
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import extension from "../extensions/sauron.ts";

const failures: string[] = [];
function check(name: string, ok: boolean, detail?: string) {
  console.log((ok ? "PASS " : "FAIL ") + name + (ok || !detail ? "" : " :: " + detail));
  if (!ok) failures.push(name);
}

const isChild = process.env.PI_SUBAGENT_CHILD === "1";
const AGENTS_DIR = path.join(import.meta.dir, "..", "agents");

const EXPECTED = [
  "eye",
  "nazgul-scout",
  "celebrimbor",
  "orc-worker",
  "gatekeeper",
  "palantir-seer",
  "lore-master",
  "quartermaster",
  "witch-king",
  "galadriel",
  "mirror",
];
const EXPECTED_SKILLS = [
  "forge-the-ring",
  "the-rings-of-power",
  "palantir",
  "summon-the-nine",
  "mordor-mode",
  "unleash-mordor",
  "black-speech",
];
const SKILL_TRIGGERS: Record<string, string> = {
  "forge-the-ring": "forge it",
  "the-rings-of-power": "line them up",
  palantir: "palantir",
  "summon-the-nine": "summon the Nine",
  "mordor-mode": "Mordor mode",
  "unleash-mordor": "unleash Mordor",
  "black-speech": "black speech",
};
const ROOT_DIR = path.join(import.meta.dir, "..");
const SKILLS_DIR = path.join(ROOT_DIR, "skills");
const MODEL = "opencode-go/deepseek-v4.1-flash";

function harness() {
  const handlers: Record<string, any> = {};
  const commands: Record<string, any> = {};
  const notices: string[] = [];
  const statuses: Array<{ key: string; text: string | undefined }> = [];
  const bus = new Map<string, Array<(d: any) => void>>();
  const pi = {
    on: (ev: string, h: any) => {
      handlers[ev] = h;
      return () => {};
    },
    registerCommand: (name: string, options: any) => {
      commands[name] = options;
    },
    events: {
      on: (channel: string, handler: (d: any) => void) => {
        const list = bus.get(channel) ?? [];
        list.push(handler);
        bus.set(channel, list);
        return () => {};
      },
      emit: (channel: string, data: any) => {
        for (const handler of bus.get(channel) ?? []) handler(data);
      },
    },
  };
  const ctx = {
    cwd: process.cwd(),
    hasUI: true,
    ui: {
      notify: (m: string) => notices.push(m),
      setStatus: (key: string, text: string | undefined) => statuses.push({ key, text }),
    },
  };
  const lastStatus = () => statuses[statuses.length - 1]?.text;
  return { pi, handlers, commands, notices, statuses, bus, lastStatus, ctx };
}

if (!isChild) {
  // ---- agent definitions -------------------------------------------------
  const files = fs.existsSync(AGENTS_DIR) ? fs.readdirSync(AGENTS_DIR).filter((n) => n.endsWith(".md")) : [];
  check("eleven agent files", files.length === 11, files.join(","));
  check("no leftover sauron- prefixed agents", !files.some((n) => n.startsWith("sauron-")), files.join(","));
  check("ring-smith retired for celebrimbor", !files.includes("ring-smith.md") && files.includes("celebrimbor.md"));

  for (const name of EXPECTED) {
    const file = path.join(AGENTS_DIR, name + ".md");
    if (!fs.existsSync(file)) {
      check("agent " + name + " exists", false);
      continue;
    }
    const text = fs.readFileSync(file, "utf8");
    const front = text.split("---")[1] ?? "";
    check(name + ": name matches filename", front.includes("\nname: " + name + "\n") || front.startsWith("name: " + name + "\n"), front.slice(0, 120));
    check(name + ": pins " + MODEL, front.includes("model: " + MODEL));
    check(name + ": thinking low", front.includes("thinking: low"));
    check(name + ": grants tools", /^tools: \S/m.test(front));
    check(name + ": says it is not Sauron", text.includes("You are not Sauron") || text.includes("not Sauron"));
    check(name + ": defines REFUSED", text.includes("REFUSED"));
  }

  const wk = fs.readFileSync(path.join(AGENTS_DIR, "witch-king.md"), "utf8");
  check("witch-king may delegate", /^tools: .*subagent/m.test(wk));
  check("witch-king cannot dispatch itself", !/allowedAgents: .*witch-king/.test(wk));
  check("witch-king can call celebrimbor, galadriel, mirror", ["celebrimbor", "galadriel", "mirror"].every((n) => new RegExp("allowedAgents: .*" + n).test(wk)));
  check("witch-king roster drops ring-smith", !/allowedAgents: .*ring-smith/.test(wk));
  const eye = fs.readFileSync(path.join(AGENTS_DIR, "eye.md"), "utf8");
  check("eye cannot write", !/^tools: .*(write|edit)/m.test(eye));
  for (const ro of ["galadriel", "mirror"]) {
    const t = fs.readFileSync(path.join(AGENTS_DIR, ro + ".md"), "utf8");
    check(ro + " is read-only", !/^tools: .*(write|edit)/m.test(t));
  }
  const cel = fs.readFileSync(path.join(AGENTS_DIR, "celebrimbor.md"), "utf8");
  check("celebrimbor never edits production code", /^tools: .*write/m.test(cel) && !/^tools: .*edit/m.test(cel) && /never/i.test(cel));

  // ---- package manifest + skills ----------------------------------------
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "package.json"), "utf8"));
  check("package declares skills", Array.isArray(pkg?.pi?.skills) && pkg.pi.skills.includes("./skills"), JSON.stringify(pkg?.pi));
  check("package declares agents", JSON.stringify(pkg?.pi?.subagents?.agents ?? []).includes("./agents"));
  check("package declares extensions", JSON.stringify(pkg?.pi?.extensions ?? []).includes("./extensions/sauron.ts"), JSON.stringify(pkg?.pi?.extensions));
  const skillDirs = fs.existsSync(SKILLS_DIR) ? fs.readdirSync(SKILLS_DIR).filter((n) => fs.statSync(path.join(SKILLS_DIR, n)).isDirectory()) : [];
  check("seven skill directories", EXPECTED_SKILLS.every((n) => skillDirs.includes(n)), skillDirs.join(","));
  for (const name of EXPECTED_SKILLS) {
    const file = path.join(SKILLS_DIR, name, "SKILL.md");
    if (!fs.existsSync(file)) { check("skill " + name + " exists", false); continue; }
    const text = fs.readFileSync(file, "utf8");
    const front = text.split("---")[1] ?? "";
    check("skill " + name + ": name matches dir", new RegExp("^name: " + name + "$", "m").test(front), front.slice(0, 100));
    check("skill " + name + ": description has trigger", /^description: \"/m.test(front) && front.toLowerCase().includes(SKILL_TRIGGERS[name].toLowerCase()), front.slice(0, 160));
    check("skill " + name + ": substantial body", text.length > 1500, String(text.length));
    const others = EXPECTED_SKILLS.filter((n) => n !== name);
    check("skill " + name + ": cross-references a sibling", others.some((n) => text.includes(n)), "none");
  }

  // ---- persona injection ------------------------------------------------
  const h = harness();
  extension(h.pi);
  check("registers before_agent_start", typeof h.handlers.before_agent_start === "function");
  check("registers /sauron", typeof h.commands.sauron?.handler === "function");

  const event: any = { systemPromptOptions: { sections: {} } };
  await h.handlers.before_agent_start(event, h.ctx);
  const injected: string = event.systemPromptOptions.sections.sauron ?? "";
  check("injects one section named sauron", typeof event.systemPromptOptions.sections.sauron === "string");
  check("section carries the doctrine", injected.includes("You are Sauron, the Eye."));
  check("doctrine has a dispatch trigger", injected.includes("Dispatch trigger") && injected.includes("subagent({ agent:"));
  check("doctrine requires a visible dispatch line", injected.includes("-> <servant>:"));
  check("doctrine forbids unverified facts", injected.includes("If you did not run it, say \"not run\""));
  check("doctrine names asymmetric verification", injected.includes("self-report is a claim, not evidence"));
  check("doctrine names all eleven servants", EXPECTED.every((n) => injected.includes(n)), EXPECTED.filter((n) => !injected.includes(n)).join(","));
  check("doctrine has no stale sauron- names", !injected.includes("sauron-"));
  check("doctrine retires ring-smith", !injected.includes("ring-smith"));
  check("doctrine names all seven skills", EXPECTED_SKILLS.every((n) => injected.includes(n)), EXPECTED_SKILLS.filter((n) => !injected.includes(n)).join(","));
  check("doctrine carries the One Ring verse", /One Ring to rule them all/i.test(injected));
  check("doctrine has a Spells section", /Spells/i.test(injected));
  check("doctrine names galadriel's refusal gate", injected.includes("galadriel") && /PROCEED/.test(injected) && /REFUSE/.test(injected));
  check("doctrine keeps the breach policy", /break-glass|break glass/i.test(injected));
  check("doctrine forbids theme leakage", injected.includes("no Mordor in a commit message"));
  check("no ledger note without a ledger", !injected.includes("Ring ledger"));

  // ---- ledger discovery -------------------------------------------------
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sauron-"));
  fs.mkdirSync(path.join(tmp, ".dev", "sauron"), { recursive: true });
  const nested = path.join(tmp, "a", "b");
  fs.mkdirSync(nested, { recursive: true });
  const led = harness();
  extension(led.pi);
  const ledEvent: any = { systemPromptOptions: { sections: {} } };
  await led.handlers.before_agent_start(ledEvent, { ...led.ctx, cwd: nested });
  const ledText: string = ledEvent.systemPromptOptions.sections.sauron ?? "";
  check("finds the ring ledger from a nested cwd", ledText.includes(path.join(tmp, ".dev", "sauron")));

  // ---- toggles ----------------------------------------------------------
  const offEvent: any = { systemPromptOptions: { sections: { sauron: "stale" } } };
  await h.commands.sauron.handler("off", h.ctx);
  await h.handlers.before_agent_start(offEvent, h.ctx);
  check("off removes the section", !("sauron" in offEvent.systemPromptOptions.sections));
  check("off notifies", h.notices.some((n) => n.includes("silent")));

  const onEvent: any = { systemPromptOptions: { sections: {} } };
  await h.commands.sauron.handler("on", h.ctx);
  await h.handlers.before_agent_start(onEvent, h.ctx);
  check("on restores the section", typeof onEvent.systemPromptOptions.sections.sauron === "string");

  await h.commands.sauron.handler("status", h.ctx);
  check("status reports watching", h.notices.some((n) => n.includes("watching")));
  await h.commands.sauron.handler("rings", h.ctx);
  check("rings handles a missing ledger", h.notices.some((n) => n.includes("ledger empty") || n.includes("No Ring ledger")));

  // ---- read guard: the part that changes behavior ------------------------
  const g = harness();
  extension(g.pi);
  check("registers tool_call", typeof g.handlers.tool_call === "function");

  const runEvent: any = { systemPromptOptions: { sections: {}, promptGuidelines: [] } };
  await g.handlers.before_agent_start(runEvent, g.ctx);
  check("pushes dispatch guidelines", runEvent.systemPromptOptions.promptGuidelines.length === 3, String(runEvent.systemPromptOptions.promptGuidelines.length));
  await g.handlers.before_agent_start(runEvent, g.ctx);
  check("does not duplicate guidelines", runEvent.systemPromptOptions.promptGuidelines.length === 3, String(runEvent.systemPromptOptions.promptGuidelines.length));

  const call = (h: any, tool: string, input: any = {}) => h.handlers.tool_call({ toolName: tool, input }, h.ctx);
  const startRun = (h: any) => h.handlers.before_agent_start({ systemPromptOptions: { sections: {}, promptGuidelines: [] } }, h.ctx);

  const readCall = (p: string) => g.handlers.tool_call({ toolName: "read", input: { path: p } }, g.ctx);
  const r1 = await readCall("a.md");
  const r2 = await readCall("b.md");
  const r3 = await readCall("c.md");
  check("allows 3 direct reads", !r1 && !r2 && !r3);
  const blocked = await readCall("d.md");
  check("blocks the 4th direct read", Boolean(blocked?.block), JSON.stringify(blocked));
  check("block reason names a servant to dispatch", String(blocked?.reason ?? "").includes("nazgul-scout"));
  check("block reason names the Ring contract", String(blocked?.reason ?? "").includes("TASK, BOUND, FORBIDDEN, EVIDENCE, RETURN"));
  check("block reason counts recon calls", String(blocked?.reason ?? "").includes("recon call #4"), String(blocked?.reason ?? ""));
  check("block reason names the offending call", String(blocked?.reason ?? "").includes("(read, d.md)"), String(blocked?.reason ?? ""));

  // The expected set is duplicated here on purpose: an edit to the extension's
  // RECON_TOOLS must break this test rather than drift with it.
  const RECON = [
    "read",
    "grep",
    "find",
    "ls",
    "powershell",
    "ctx_execute",
    "ctx_search",
    "ctx_batch",
    "fetch_content",
    "web_search",
    "source_check",
  ];
  check("block reason derives the counted set", RECON.every((n) => String(blocked?.reason ?? "").includes(n)), String(blocked?.reason ?? ""));

  const grepCall = await call(g, "grep", { pattern: "x" });
  check("grep is blocked once the budget is spent", Boolean(grepCall?.block), JSON.stringify(grepCall));
  check("grep block reason names grep", String(grepCall?.reason ?? "").includes("(grep, "), String(grepCall?.reason ?? ""));

  for (const tool of RECON) {
    const t = harness();
    extension(t.pi);
    await startRun(t);
    const under: boolean[] = [];
    for (let i = 0; i < 3; i += 1) under.push(Boolean(await call(t, tool)));
    const over = await call(t, tool);
    check("counts " + tool + ": the 4th call blocks", !under.some(Boolean) && Boolean(over?.block), JSON.stringify({ under, over }));
  }

  const mix = harness();
  extension(mix.pi);
  await startRun(mix);
  const mixUnder = [
    !(await call(mix, "read", { path: "a.md" })),
    !(await call(mix, "ls", { path: "." })),
    !(await call(mix, "find", { pattern: "*.ts" })),
  ];
  const mixBlocked = await call(mix, "powershell", { command: "bun test" });
  check("recon tools share one budget", mixUnder.every(Boolean) && Boolean(mixBlocked?.block), JSON.stringify({ mixUnder, mixBlocked }));
  check("shell block names the command, not a file", String(mixBlocked?.reason ?? "").includes("(powershell, bun test)"), String(mixBlocked?.reason ?? ""));

  for (const tool of ["powershell", "ctx_execute", "ctx_search", "fetch_content"]) {
    const u = harness();
    extension(u.pi);
    await startRun(u);
    check(tool + " is allowed under budget", !(await call(u, tool)), tool);
  }

  const pass = harness();
  extension(pass.pi);
  await startRun(pass);
  const passResults: any[] = [];
  for (const tool of ["write", "edit", "sauron_no_such_tool"]) {
    for (let i = 0; i < 4; i += 1) passResults.push(await call(pass, tool));
  }
  check("non-recon tools are not counted or blocked", passResults.every((r) => !r), JSON.stringify(passResults));

  await g.handlers.tool_call({ toolName: "subagent", input: { agent: "nazgul-scout", task: "x" } }, g.ctx);
  check("a dispatch re-enables reading", !(await readCall("e.md")));
  check("a dispatch re-enables a non-read recon tool", !(await call(g, "powershell", { command: "bun test" })));

  const g2 = harness();
  extension(g2.pi);
  await startRun(g2);
  await g2.commands.sauron.handler("guard off", g2.ctx);
  check("guard off notifies", g2.notices.some((n) => n.includes("recon guard off")), g2.notices.join(" | "));
  for (const tool of ["read", "read", "read", "read"]) await call(g2, tool, { path: "a" });
  check("guard off stops blocking", !(await call(g2, "powershell", { command: "bun test" })));

  const g3 = harness();
  extension(g3.pi);
  await startRun(g3);
  await call(g3, "read", { path: "a" });
  await call(g3, "read", { path: "b" });
  await call(g3, "read", { path: "c" });
  await startRun(g3);
  check("budget resets each run", !(await call(g3, "grep", { pattern: "x" })));

  // ---- live visibility: spawned servants -------------------------------
  const v = harness();
  extension(v.pi);
  check("subscribes to subagent:async-started", (v.bus.get("subagent:async-started") ?? []).length === 1);
  check("subscribes to async-complete", (v.bus.get("subagent:async-complete") ?? []).length === 1);
  check("subscribes to foreground-complete", (v.bus.get("subagent:foreground-complete") ?? []).length === 1);

  await v.handlers.before_agent_start({ systemPromptOptions: { sections: {}, promptGuidelines: [] } }, v.ctx);
  v.pi.events.emit("subagent:async-started", { id: "r1", agent: "eye", taskLabel: "verify roster" });
  check("status line shows the working servant", String(v.lastStatus() ?? "").includes("Sauron:") && String(v.lastStatus() ?? "").includes("eye") && String(v.lastStatus() ?? "").includes("(1)"), String(v.lastStatus()));
  check("spawn is announced with its task", v.notices.some((n) => n.includes("-> eye") && n.includes("verify roster")), v.notices.join(" | "));

  v.pi.events.emit("subagent:async-started", { id: "r2", agent: "nazgul-scout" });
  check("two servants are listed together", String(v.lastStatus() ?? "").includes("(2)"), String(v.lastStatus()));

  v.pi.events.emit("subagent:async-complete", { id: "r1" });
  check("completion is announced", v.notices.some((n) => n.includes("<- eye") && n.includes("finished in")), v.notices.join(" | "));
  check("status shrinks to one", String(v.lastStatus() ?? "").includes("(1)"), String(v.lastStatus()));

  v.pi.events.emit("subagent:async-complete", { id: "r2" });
  check("status clears when idle", v.lastStatus() === undefined, String(v.lastStatus()));

  v.pi.events.emit("subagent:async-complete", { id: "unknown" });
  check("unknown completion is ignored", v.lastStatus() === undefined);

  v.pi.events.emit("subagent:async-started", { id: "r3", mode: "workflow" });
  check("workflow coordinator is not counted as a servant", v.lastStatus() === undefined, String(v.lastStatus()));
  check("workflow coordinator is not announced", !v.notices.some((n) => n.includes("-> workflow")), v.notices.join(" | "));
  v.pi.events.emit("subagent:foreground-complete", { id: "r3" });
  check("foreground completion clears too", v.lastStatus() === undefined);

  // a real leaf under a coordinator still shows
  v.pi.events.emit("subagent:async-started", { id: "r4", mode: "workflow" });
  v.pi.events.emit("subagent:async-started", { id: "r5", agent: "gatekeeper", taskLabel: "run suite" });
  check("leaf under a coordinator is visible", String(v.lastStatus() ?? "").includes("gatekeeper working (1)"), String(v.lastStatus()));
  v.pi.events.emit("subagent:async-complete", { id: "r5" });
  v.pi.events.emit("subagent:async-complete", { id: "r4" });
  check("status idle after a workflow lane", v.lastStatus() === undefined);
} else {
  // A ring-servant must never inherit the Eye's persona.
  const h = harness();
  extension(h.pi);
  check("child: no handlers registered", Object.keys(h.handlers).length === 0, JSON.stringify(Object.keys(h.handlers)));
  check("child: no commands registered", Object.keys(h.commands).length === 0, JSON.stringify(Object.keys(h.commands)));
}

console.log(failures.length === 0 ? "ALL PASS" : failures.length + " FAILED");
process.exit(failures.length === 0 ? 0 : 1);
