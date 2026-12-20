import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const failures: string[] = [];
function check(name: string, ok: boolean, detail?: string) {
  console.log((ok ? "PASS " : "FAIL ") + name + (ok || !detail ? "" : " :: " + detail));
  if (!ok) failures.push(name);
}

const ROOT = path.join(import.meta.dir, "..");
const HOOK = path.join(ROOT, "codex", "hooks", "hook.mjs");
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

const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "sauron-codex-state-"));
const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "sauron-codex-cwd-"));

function callHook(payload: unknown, env: Record<string, string> = {}) {
  const r = spawnSync("node", [HOOK], {
    cwd: workDir,
    input: JSON.stringify(payload),
    encoding: "utf8",
    env: { ...process.env, PLUGIN_ROOT: ROOT, PLUGIN_DATA: stateDir, ...env },
    timeout: 15000,
  });
  let out: any = null;
  try {
    out = r.stdout.trim() ? JSON.parse(r.stdout) : null;
  } catch {
    out = r.stdout.trim();
  }
  return { status: r.status, out, err: r.stderr.trim() };
}

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, ".codex-plugin", "plugin.json"), "utf8"));
const marketplace = JSON.parse(fs.readFileSync(path.join(ROOT, ".agents", "plugins", "marketplace.json"), "utf8"));
const hooks = JSON.parse(fs.readFileSync(path.join(ROOT, "codex", "hooks", "hooks.json"), "utf8"));

check("manifest name and version match package", manifest.name === pkg.name && manifest.version === pkg.version, JSON.stringify({ name: manifest.name, version: manifest.version }));
check("manifest declares skills", manifest.skills === "./skills/", manifest.skills);
check("manifest declares hooks", manifest.hooks === "./codex/hooks/hooks.json", manifest.hooks);
check("manifest has interface", Boolean(manifest.interface?.displayName && manifest.interface?.shortDescription));
check("marketplace points at this plugin", marketplace.plugins?.[0]?.name === "sauron-agent" && marketplace.plugins?.[0]?.source?.path === "./", JSON.stringify(marketplace.plugins?.[0]));
check("hooks declare SessionStart", Array.isArray(hooks.hooks?.SessionStart) && hooks.hooks.SessionStart.length > 0);
check("hooks declare PreToolUse", Array.isArray(hooks.hooks?.PreToolUse) && hooks.hooks.PreToolUse.length > 0);

const genCheck = spawnSync("node scripts/build-codex-agents.mjs --check", { cwd: ROOT, encoding: "utf8", shell: true, timeout: 30000 });
check("generated agents are in sync", genCheck.status === 0, (genCheck.stdout || "") + (genCheck.stderr || ""));
const agentFiles = fs.readdirSync(path.join(ROOT, "codex", "agents")).filter((f) => f.endsWith(".toml")).sort();
check("eleven codex agent TOMLs", agentFiles.length === 11 && EXPECTED.every((n) => agentFiles.includes(n + ".toml")), agentFiles.join(","));
check("agent TOMLs carry required fields", agentFiles.every((f) => {
  const text = fs.readFileSync(path.join(ROOT, "codex", "agents", f), "utf8");
  return /^name = /m.test(text) && /^description = /m.test(text) && /^model_reasoning_effort = "low"$/m.test(text) && text.includes("developer_instructions = '''");
}));

const session = callHook({ hook_event_name: "SessionStart", source: "startup", session_id: "s1", cwd: workDir, transcript_path: null });
const doctrine = session.out?.hookSpecificOutput?.additionalContext ?? "";
check("SessionStart injects doctrine", session.status === 0 && doctrine.includes("You are Sauron, the Eye."), String(doctrine).slice(0, 120));
check("Codex doctrine names spawn_agent", doctrine.includes('spawn_agent({ agent_type: "<name>", message: "<the Ring>" })'));
check("Codex doctrine names all servants", EXPECTED.every((n) => doctrine.includes(n)));
check("no ledger note without ledger", !doctrine.includes("Ring ledger"));
fs.mkdirSync(path.join(workDir, ".dev", "sauron"), { recursive: true });
const withLedger = callHook({ hook_event_name: "SessionStart", source: "startup", session_id: "s1", cwd: workDir, transcript_path: null });
check("ledger note appears with .dev/sauron", String(withLedger.out?.hookSpecificOutput?.additionalContext ?? "").includes("Ring ledger"));
fs.rmSync(path.join(workDir, ".dev"), { recursive: true, force: true });

const envOff = callHook({ hook_event_name: "SessionStart", source: "startup", session_id: "s1", cwd: workDir }, { PI_SAURON: "off" });
check("PI_SAURON=off stays silent", envOff.status === 0 && envOff.out === null);

const transcript = path.join(stateDir, "subagent.jsonl");
fs.writeFileSync(transcript, JSON.stringify({ type: "session_meta", payload: { source: { subagent: { thread_spawn: { parent_thread_id: "p1", agent_role: "eye" } } } } }) + "\n");
const sub = callHook({ hook_event_name: "SessionStart", source: "startup", session_id: "s2", cwd: workDir, transcript_path: transcript });
check("no doctrine in a subagent session", sub.status === 0 && sub.out === null);

const defaultGuard = callHook({ hook_event_name: "PreToolUse", session_id: "s3", turn_id: "t1", tool_name: "Bash", tool_input: { command: "cat a.txt" }, cwd: workDir });
check("guard is off by default", defaultGuard.status === 0 && defaultGuard.out === null);

const guardEnv = { PI_SAURON_GUARD: "on" };
const pre = (tool: string, input: unknown, turn = "t1", sessionId = "s3") =>
  callHook({ hook_event_name: "PreToolUse", session_id: sessionId, turn_id: turn, tool_name: tool, tool_input: input, cwd: workDir }, guardEnv);
for (const command of ["cat a.txt", "rg needle", "git status"]) {
  const r = pre("Bash", { command });
  check("allowed under budget: " + command, r.status === 0 && r.out === null);
}
const nonRecon = pre("Bash", { command: "bun test" });
check("non-recon shell is not counted", nonRecon.status === 0 && nonRecon.out === null);
const blocked = pre("Bash", { command: "cat d.txt" });
const blockOut = blocked.out?.hookSpecificOutput;
check("4th recon call is denied", blocked.status === 0 && blockOut?.permissionDecision === "deny", JSON.stringify(blocked.out));
check("deny reason names call and target", String(blockOut?.permissionDecisionReason ?? "").includes("direct recon call #4") && String(blockOut?.permissionDecisionReason ?? "").includes("cat d.txt"), String(blockOut?.permissionDecisionReason ?? "").slice(0, 120));
const dispatch = pre("Agent", { agent_type: "eye", message: "verify" });
check("dispatch is allowed", dispatch.status === 0 && dispatch.out === null);
const afterDispatch = pre("Bash", { command: "cat e.txt" });
check("dispatch re-opens recon", afterDispatch.status === 0 && afterDispatch.out === null);
const newTurn = pre("Bash", { command: "cat f.txt" }, "t2");
check("budget resets on a new turn", newTurn.status === 0 && newTurn.out === null);
const mcpBlocked = (() => {
  for (let i = 0; i < 3; i++) pre("mcp__filesystem__read_file", { path: "x" }, "t3");
  return pre("mcp__filesystem__read_file", { path: "y" }, "t3");
})();
check("MCP read tools count as recon", mcpBlocked.out?.hookSpecificOutput?.permissionDecision === "deny", JSON.stringify(mcpBlocked.out).slice(0, 160));

const boot = spawnSync(hooks.hooks.SessionStart[0].hooks[0].command, {
  shell: true,
  input: JSON.stringify({ hook_event_name: "SessionStart", source: "startup", session_id: "s9", cwd: workDir, transcript_path: null }),
  encoding: "utf8",
  env: { ...process.env, PLUGIN_ROOT: ROOT },
  timeout: 15000,
});
let bootOut: any = null;
try {
  bootOut = JSON.parse(boot.stdout);
} catch {}
check("hooks.json bootstrap command works", boot.status === 0 && String(bootOut?.hookSpecificOutput?.additionalContext ?? "").includes("You are Sauron, the Eye."));

const dry = spawnSync("node bin/sauron-agent.mjs codex install --dry-run", { cwd: ROOT, encoding: "utf8", shell: true, timeout: 30000 });
check("installer defaults to GitHub marketplace source", dry.status === 0 && (dry.stdout || "").includes("codex plugin marketplace add https://github.com/k1lgor/sauron-agent.git") && (dry.stdout || "").includes("codex plugin add sauron-agent@sauron-agent"), (dry.stdout || "") + (dry.stderr || ""));

const agentTarget = fs.mkdtempSync(path.join(os.tmpdir(), "sauron-codex-install-"));
const install = spawnSync("node bin/sauron-agent.mjs codex install --agents-only --dir " + JSON.stringify(agentTarget), { cwd: ROOT, encoding: "utf8", shell: true, timeout: 30000 });
const installed = fs.readdirSync(agentTarget).filter((f) => f.endsWith(".toml"));
check("installer copies eleven agents", install.status === 0 && installed.length === 11, String(installed.length));
const uninstall = spawnSync("node bin/sauron-agent.mjs codex uninstall --dir " + JSON.stringify(agentTarget), { cwd: ROOT, encoding: "utf8", shell: true, timeout: 30000 });
check("installer removes eleven agents", uninstall.status === 0 && fs.readdirSync(agentTarget).length === 0);

fs.rmSync(stateDir, { recursive: true, force: true });
fs.rmSync(workDir, { recursive: true, force: true });
fs.rmSync(agentTarget, { recursive: true, force: true });

console.log(failures.length === 0 ? "ALL PASS" : failures.length + " FAILED");
process.exit(failures.length === 0 ? 0 : 1);
