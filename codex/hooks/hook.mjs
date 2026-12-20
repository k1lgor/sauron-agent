#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = process.env.PLUGIN_ROOT || process.env.CLAUDE_PLUGIN_ROOT || path.resolve(HERE, "..", "..");
const BUDGET = 3;
const SUBAGENT_CALL = 'spawn_agent({ agent_type: "<name>", message: "<the Ring>" })';
const ESCALATION = "their final report to the parent";
const DISPATCH_TOOLS = new Set(["Agent", "spawn_agent", "collaboration.spawn_agent", "multi_agent_v1.spawn_agent"]);
const SHELL_RECON =
  /^\s*(?:cd\s+[^&;]+\s*&&\s*)?(?:cat|head|tail|sed\s+-n|rg|grep|find|ls|dir|type|get-content|gc|select-string|sls|get-childitem|gci|git\s+(?:show|log|diff|blame|status)|wc|file|stat|tree|bat)\b/i;

function isOff(value) {
  return String(value || "").trim().toLowerCase() === "off";
}

function findLedger(cwd) {
  let dir = path.resolve(cwd || ".");
  for (let i = 0; i < 8; i++) {
    const candidate = path.join(dir, ".dev", "sauron");
    try {
      if (fs.statSync(candidate).isDirectory()) return candidate;
    } catch {}
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

function doctrineText(cwd) {
  const base = fs
    .readFileSync(path.join(PLUGIN_ROOT, "core", "doctrine.txt"), "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\n$/, "")
    .split("{{SUBAGENT_CALL}}")
    .join(SUBAGENT_CALL)
    .split("{{ESCALATION}}")
    .join(ESCALATION);
  const ledger = findLedger(cwd);
  if (!ledger) return base;
  return (
    base +
    "\n\nRing ledger\nThis project keeps one at " +
    ledger +
    ". Write each Ring to a numbered file there before dispatching, and the Eye's verdict beside it after."
  );
}

function isSubagent(payload) {
  if (payload.agent_type || payload.agentType || payload.agent_role || payload.agentRole || payload.agent_id) return true;
  const transcript = typeof payload.transcript_path === "string" ? payload.transcript_path.trim() : "";
  if (!transcript) return false;
  try {
    const fd = fs.openSync(transcript, "r");
    const buffer = Buffer.alloc(64 * 1024);
    const read = fs.readSync(fd, buffer, 0, buffer.length, 0);
    fs.closeSync(fd);
    const firstLine = buffer.subarray(0, read).toString("utf8").split(/\r?\n/, 1)[0].trim();
    if (!firstLine) return false;
    const record = JSON.parse(firstLine);
    const source = record && record.type === "session_meta" ? record.payload && record.payload.source : null;
    return Boolean(source && typeof source === "object" && source.subagent);
  } catch {
    return false;
  }
}

function isReconCall(toolName, input) {
  if (toolName === "Bash") {
    const command = input && typeof input.command === "string" ? input.command : "";
    return SHELL_RECON.test(command);
  }
  if (toolName.startsWith("mcp__")) {
    return /__(?:read|get|list|search|find|grep|query|fetch|view|show)/i.test(toolName);
  }
  return false;
}

function targetOf(toolName, input) {
  let raw = "";
  if (toolName === "Bash") raw = input && typeof input.command === "string" ? input.command : "";
  else if (input && typeof input === "object") raw = input.path || input.file_path || input.url || input.query || "";
  if (typeof raw !== "string" || !raw) return "that call";
  return raw.length > 80 ? raw.slice(0, 77) + "..." : raw;
}

function guardState(payload) {
  const base = process.env.PLUGIN_DATA || path.join(os.tmpdir(), "sauron-agent");
  fs.mkdirSync(base, { recursive: true });
  const key = String(payload.session_id || "session") + ":" + String(payload.turn_id || "turn");
  return { base, file: path.join(base, "guard-" + key.replace(/[^A-Za-z0-9_.-]/g, "_") + ".json") };
}

function readState(file) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    return { recon: Number(parsed.recon) || 0, dispatches: Number(parsed.dispatches) || 0 };
  } catch {
    return { recon: 0, dispatches: 0 };
  }
}

function writeState(file, state) {
  fs.writeFileSync(file, JSON.stringify(state));
}

function pruneState(base) {
  try {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    for (const name of fs.readdirSync(base)) {
      if (!name.startsWith("guard-") || !name.endsWith(".json")) continue;
      const file = path.join(base, name);
      try {
        if (fs.statSync(file).mtimeMs < cutoff) fs.unlinkSync(file);
      } catch {}
    }
  } catch {}
}

async function readPayload() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function emit(value) {
  process.stdout.write(JSON.stringify(value));
}

const payload = await readPayload();
if (!payload || isOff(process.env.PI_SAURON)) process.exit(0);

const event = payload.hook_event_name;
const cwd = typeof payload.cwd === "string" && payload.cwd ? payload.cwd : process.cwd();

if (event === "SessionStart") {
  if (isSubagent(payload)) process.exit(0);
  emit({
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: doctrineText(cwd) }
  });
  process.exit(0);
}

if (event === "PreToolUse") {
  if (String(process.env.PI_SAURON_GUARD || "").trim().toLowerCase() !== "on") process.exit(0);
  if (isSubagent(payload)) process.exit(0);
  const toolName = String(payload.tool_name || "");
  const input = payload.tool_input && typeof payload.tool_input === "object" ? payload.tool_input : {};
  const { base, file } = guardState(payload);
  pruneState(base);
  const state = readState(file);
  if (DISPATCH_TOOLS.has(toolName)) {
    state.dispatches += 1;
    writeState(file, state);
    process.exit(0);
  }
  if (!isReconCall(toolName, input)) process.exit(0);
  if (state.dispatches > 0) process.exit(0);
  if (state.recon < BUDGET) {
    state.recon += 1;
    writeState(file, state);
    process.exit(0);
  }
  const reason =
    "Sauron guard: the Eye sees direct recon call #" +
    (state.recon + 1) +
    " (" +
    toolName +
    ", " +
    targetOf(toolName, input) +
    ") with no servant dispatched. You are the Eye, not a worker: you command the Nine, you do not gather facts with your own hands. Dispatch a ring-servant instead with a Ring (TASK, BOUND, FORBIDDEN, EVIDENCE, RETURN): nazgul-scout for a map with file:line, lore-master for past decisions, quartermaster for dependencies and drift, eye to verify a claim. Recon (read-only shell commands and read/search MCP tools) stays open for a single lookup, or after a dispatch when you must check a servant's evidence yourself. If this task truly is one lookup, say so — the budget resets next turn.";
  emit({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: reason
    }
  });
  process.exit(0);
}
