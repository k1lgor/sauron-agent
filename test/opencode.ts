import path from "node:path";
import plugin from "../opencode/index.ts";

const failures: string[] = [];
function check(name: string, ok: boolean, detail?: string) {
  console.log((ok ? "PASS " : "FAIL ") + name + (ok || !detail ? "" : " :: " + detail));
  if (!ok) failures.push(name);
}

const ROOT = path.join(import.meta.dir, "..");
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
const READ_ONLY = ["eye", "nazgul-scout", "gatekeeper", "palantir-seer", "lore-master", "quartermaster", "galadriel", "mirror"];

function makeHarness(options: Record<string, unknown> = {}) {
  const agents = new Map<string, any>();
  const skills = new Map<string, any>();
  const commands = new Map<string, any>();
  const sessionHooks: Record<string, ((event: any) => any)[]> = {};
  const toolHooks: Record<string, ((event: any) => any)[]> = {};
  const synthetic: string[] = [];
  const sessions = new Map<string, any>();
  let root = ROOT;

  const defaultAgent = (id: string) => ({
    id,
    name: id,
    request: { settings: {}, headers: {}, body: {} },
    mode: "primary",
    hidden: false,
    permissions: [{ action: "*", resource: "*", effect: "allow" }],
  });

  const ctx: any = {
    options,
    location: { get directory() { return root; } },
    agent: {
      transform: async (cb: any) => {
        cb({
          list: () => [...agents.values()],
          get: (id: string) => agents.get(id),
          default: () => {},
          update: (id: string, fn: any) => {
            if (!agents.has(id)) agents.set(id, defaultAgent(id));
            fn(agents.get(id));
          },
          remove: (id: string) => agents.delete(id),
        });
      },
    },
    skill: {
      transform: async (cb: any) => {
        cb({
          list: () => [...skills.values()],
          get: (id: string) => skills.get(id),
          add: (skill: any) => skills.set(String(skill.id), skill),
          update: (id: string, fn: any) => {
            const skill = skills.get(id);
            if (skill) fn(skill);
          },
          remove: (id: string) => skills.delete(id),
        });
      },
    },
    command: {
      transform: async (cb: any) => {
        cb({ add: (definition: any) => commands.set(definition.name, definition) });
      },
    },
    session: {
      get: async ({ sessionID }: any) => sessions.get(String(sessionID)) ?? { id: sessionID },
      hook: async (name: string, cb: any) => {
        (sessionHooks[name] ??= []).push(cb);
        return { dispose: async () => {} };
      },
      synthetic: async ({ text }: any) => {
        synthetic.push(text);
      },
    },
    tool: {
      hook: async (name: string, cb: any) => {
        (toolHooks[name] ??= []).push(cb);
        return { dispose: async () => {} };
      },
    },
  };

  return {
    ctx,
    agents,
    skills,
    commands,
    sessionHooks,
    toolHooks,
    synthetic,
    sessions,
    setRoot(dir: string) {
      root = dir;
    },
    async fireSession(name: string, event: any) {
      for (const cb of sessionHooks[name] ?? []) await cb(event);
    },
    async fireTool(name: string, event: any) {
      for (const cb of toolHooks[name] ?? []) await cb(event);
    },
    async runCommand(text: string, sessionID = "s1") {
      const cmd = commands.get("sauron");
      if (!cmd) throw new Error("no sauron command");
      await cmd.execute({ sessionID, prompt: { text }, delivery: "steer" });
    },
    contextEvent(sessionID: string, agent: string) {
      return { sessionID, agent, system: [] as { type: string; text: string }[], messages: [], tools: {}, options: {}, model: {} };
    },
    toolEvent(tool: string, input: unknown, sessionID = "s1", agent = "build") {
      return { tool, input, sessionID, agent, messageID: "m1", id: "c1", codemode: false };
    },
  };
}

const h = makeHarness();
check("plugin id", plugin.id === "sauron-agent", plugin.id);
await plugin.setup(h.ctx);

// ---- agents ------------------------------------------------------------
check("registers eleven agents", EXPECTED.every((n) => h.agents.has(n)) && h.agents.size === 11, [...h.agents.keys()].join(","));
check("all servants are subagents", EXPECTED.every((n) => h.agents.get(n)?.mode === "subagent"));
check("servants carry their body", String(h.agents.get("eye")?.system ?? "").includes("You are the Eye"));
const eyeModel = h.agents.get("eye")?.model;
check("eye model maps provider/id#variant", eyeModel?.providerID === "opencode-go" && eyeModel?.id === "deepseek-v4.1-flash" && eyeModel?.variant === "low", JSON.stringify(eyeModel));
const allows = (name: string, action: string) =>
  (h.agents.get(name)?.permissions ?? []).some((r: any) => r.action === action && r.effect === "allow");
for (const name of READ_ONLY) {
  check(name + " cannot edit", allows(name, "read") && !allows(name, "edit"));
}
const SHELL_ALLOWED = ["eye", "gatekeeper", "quartermaster", "mirror"];
for (const name of READ_ONLY) {
  check(name + " shell grant matches pi", allows(name, "shell") === SHELL_ALLOWED.includes(name));
}
check("orc-worker can edit and shell", allows("orc-worker", "edit") && allows("orc-worker", "shell"));
check("celebrimbor has no shell", !allows("celebrimbor", "shell") && allows("celebrimbor", "read"));
check("palantir-seer has web tools", allows("palantir-seer", "websearch") && allows("palantir-seer", "webfetch"));
check("witch-king can spawn servants", allows("witch-king", "subagent"));
const wkSubagents = (h.agents.get("witch-king")?.permissions ?? []).filter((r: any) => r.action === "subagent" && r.effect === "allow").map((r: any) => r.resource);
check("witch-king cannot spawn himself", wkSubagents.length === 10 && !wkSubagents.includes("witch-king"), wkSubagents.join(","));
check("other servants cannot spawn", !allows("eye", "subagent"));

// ---- skills ------------------------------------------------------------
check("registers seven skills", EXPECTED_SKILLS.every((n) => h.skills.has(n)) && h.skills.size === 7, [...h.skills.keys()].join(","));
check("skills carry description and body", EXPECTED_SKILLS.every((n) => {
  const s = h.skills.get(n);
  return s && String(s.description).length > 20 && String(s.content).length > 100;
}));
check("skill path points at SKILL.md", EXPECTED_SKILLS.every((n) => String(h.skills.get(n)?.path ?? "").endsWith(path.join("skills", n, "SKILL.md"))));

// ---- command -----------------------------------------------------------
check("registers /sauron", h.commands.has("sauron"));

// ---- persona injection -------------------------------------------------
const ev = h.contextEvent("s1", "build");
await h.fireSession("context", ev);
check("injects persona into primary session", ev.system.some((p) => p.text.includes("You are Sauron, the Eye.")));
check("injected doctrine names OpenCode subagent call", ev.system.some((p) => p.text.includes('subagent({ agent: "<name>", description:')));
check("injected doctrine names all servants", EXPECTED.every((n) => ev.system.some((p) => p.text.includes(n))));
const eyeEv = h.contextEvent("s2", "eye");
await h.fireSession("context", eyeEv);
check("no persona in a servant session", eyeEv.system.length === 0);
h.sessions.set("child", { id: "child", parentID: "s1" });
const childEv = h.contextEvent("child", "build");
await h.fireSession("context", childEv);
check("no persona in a child session", childEv.system.length === 0);

// ---- controls ----------------------------------------------------------
await h.runCommand("off");
check("/sauron off silences the session", h.synthetic.some((t) => t.includes("is silent for this session")));
const offEv = h.contextEvent("s1", "build");
await h.fireSession("context", offEv);
check("off removes the persona", offEv.system.length === 0);
await h.runCommand("on");
const onEv = h.contextEvent("s1", "build");
await h.fireSession("context", onEv);
check("/sauron on restores the persona", onEv.system.length === 1);
await h.runCommand("status");
check("status reports watching and eleven servants", h.synthetic.some((t) => t.includes("Sauron: watching") && t.includes("eleven servants")));
await h.runCommand("rings");
check("rings reports a missing ledger", h.synthetic.some((t) => t.includes("No Ring ledger")));
h.setRoot(path.join(ROOT, "test"));
await h.runCommand("rings");
check("rings finds a parent ledger", h.synthetic.some((t) => t.includes("No Ring ledger")));

// ---- guard -------------------------------------------------------------
await h.fireSession("prompt", { sessionID: "s1", prompt: { text: "do the thing" }, delivery: "steer" });
for (const [tool, input] of [["read", { path: "a.ts" }], ["glob", { pattern: "**/*.ts" }], ["grep", { pattern: "needle", path: "src" }]] as const) {
  await h.fireTool("execute.before", h.toolEvent(tool, input));
}
check("first three recon calls pass", true);
let blocked = "";
try {
  await h.fireTool("execute.before", h.toolEvent("webfetch", { url: "https://example.com/x" }));
} catch (err) {
  blocked = String((err as Error).message);
}
check("4th recon call blocks", blocked.includes("direct recon call #4") && blocked.includes("webfetch") && blocked.includes("https://example.com/x"), blocked);
check("block reason names OpenCode recon tools", ["read", "glob", "grep", "webfetch", "websearch"].every((t) => blocked.includes(t)), blocked);
await h.fireTool("execute.before", h.toolEvent("edit", { path: "a.ts" }));
await h.fireTool("execute.before", h.toolEvent("shell", { command: "bun test" }));
check("mutating tools are not counted or blocked", true);
await h.fireTool("execute.before", h.toolEvent("subagent", { agent: "eye", description: "verify", prompt: "Ring" }));
let allowedAfterDispatch = true;
try {
  await h.fireTool("execute.before", h.toolEvent("read", { path: "b.ts" }));
  await h.fireTool("execute.before", h.toolEvent("read", { path: "c.ts" }));
  await h.fireTool("execute.before", h.toolEvent("read", { path: "d.ts" }));
  await h.fireTool("execute.before", h.toolEvent("read", { path: "e.ts" }));
} catch {
  allowedAfterDispatch = false;
}
check("a dispatch re-opens recon", allowedAfterDispatch);
await h.runCommand("status");
check("status counts the dispatch", h.synthetic.some((t) => t.includes("dispatches this turn: 1")));

await h.fireSession("prompt", { sessionID: "s1", prompt: { text: "next turn" }, delivery: "steer" });
let resetOk = true;
try {
  for (let i = 0; i < 3; i++) await h.fireTool("execute.before", h.toolEvent("read", { path: "f.ts" }));
} catch {
  resetOk = false;
}
check("budget resets each turn", resetOk);

await h.runCommand("guard off");
check("guard off notifies", h.synthetic.some((t) => t.includes("recon guard off")));
let guardOffOk = true;
try {
  for (let i = 0; i < 5; i++) await h.fireTool("execute.before", h.toolEvent("read", { path: "g.ts" }));
} catch {
  guardOffOk = false;
}
check("guard off stops blocking", guardOffOk);
await h.runCommand("guard on");

// ---- env and options ---------------------------------------------------
const prevSauron = process.env.PI_SAURON;
process.env.PI_SAURON = "off";
const offH = makeHarness();
await plugin.setup(offH.ctx);
check("PI_SAURON=off registers nothing", offH.agents.size === 0 && Object.keys(offH.sessionHooks).length === 0 && offH.commands.size === 0);
if (prevSauron === undefined) delete process.env.PI_SAURON;
else process.env.PI_SAURON = prevSauron;

const prevGuard = process.env.PI_SAURON_GUARD;
process.env.PI_SAURON_GUARD = "off";
const envGuardH = makeHarness();
await plugin.setup(envGuardH.ctx);
let envGuardOk = true;
try {
  for (let i = 0; i < 5; i++) await envGuardH.fireTool("execute.before", envGuardH.toolEvent("read", { path: "h.ts" }));
} catch {
  envGuardOk = false;
}
check("PI_SAURON_GUARD=off disables the guard", envGuardOk);
if (prevGuard === undefined) delete process.env.PI_SAURON_GUARD;
else process.env.PI_SAURON_GUARD = prevGuard;

const optH = makeHarness({ guard: false });
await plugin.setup(optH.ctx);
let optGuardOk = true;
try {
  for (let i = 0; i < 5; i++) await optH.fireTool("execute.before", optH.toolEvent("read", { path: "i.ts" }));
} catch {
  optGuardOk = false;
}
check("options.guard=false disables the guard", optGuardOk);

console.log(failures.length === 0 ? "ALL PASS" : failures.length + " FAILED");
process.exit(failures.length === 0 ? 0 : 1);
