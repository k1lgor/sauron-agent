#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AGENTS_SRC = path.join(ROOT, "codex", "agents");
const DEFAULT_SOURCE = "https://github.com/k1lgor/sauron-agent.git";

function usage() {
  console.log(
    [
      "sauron-agent — Sauron, the Eye",
      "",
      "Usage:",
      "  sauron-agent codex install [--project] [--agents-only] [--dir <path>] [--dry-run]",
      "  sauron-agent codex uninstall [--project] [--dir <path>] [--dry-run]",
      "",
      "Options:",
      "  --project      install agents into ./.codex/agents instead of $CODEX_HOME/agents",
      "  --agents-only  copy agent TOMLs only; skip the Codex plugin marketplace install",
      "  --dir <path>   explicit agents target directory",
      "  --dry-run      print what would happen without changing anything",
      "",
      "The Codex plugin marketplace is installed from " + DEFAULT_SOURCE + ".",
    ].join("\n"),
  );
}

function parseArgs(argv) {
  const opts = { project: false, agentsOnly: false, dir: null, source: DEFAULT_SOURCE, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--project") opts.project = true;
    else if (arg === "--agents-only") opts.agentsOnly = true;
    else if (arg === "--dry-run") opts.dryRun = true;
    else if (arg === "--dir") opts.dir = argv[++i] || null;
  }
  return opts;
}

function agentTarget(opts) {
  if (opts.dir) return path.resolve(opts.dir);
  if (opts.project) return path.join(process.cwd(), ".codex", "agents");
  const codexHome = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
  return path.join(codexHome, "agents");
}

function agentFiles() {
  if (!fs.existsSync(AGENTS_SRC)) return [];
  return fs.readdirSync(AGENTS_SRC).filter((f) => f.endsWith(".toml")).sort();
}

function installAgents(target, opts) {
  const files = agentFiles();
  if (opts.dryRun) {
    console.log("Would install " + files.length + " Codex agents into " + target);
    return;
  }
  fs.mkdirSync(target, { recursive: true });
  for (const file of files) fs.copyFileSync(path.join(AGENTS_SRC, file), path.join(target, file));
  console.log("Installed " + files.length + " Codex agents into " + target);
}

function uninstallAgents(target, opts) {
  const files = agentFiles();
  if (opts.dryRun) {
    console.log("Would remove Codex agents from " + target);
    return;
  }
  let removed = 0;
  for (const file of files) {
    const dest = path.join(target, file);
    if (fs.existsSync(dest)) {
      fs.rmSync(dest);
      removed++;
    }
  }
  console.log("Removed " + removed + " Codex agents from " + target);
}

function runCodex(args, opts) {
  if (opts.dryRun) {
    console.log("Would run: codex " + args.join(" "));
    return true;
  }
  const result = spawnSync("codex", args, { stdio: "inherit" });
  if (result.error && result.error.code === "ENOENT") {
    console.log("codex CLI not found on PATH; install the plugin manually:");
    console.log("  codex plugin marketplace add " + opts.source);
    console.log("  codex plugin add sauron-agent@sauron-agent");
    return false;
  }
  return result.status === 0;
}

const [command, action, ...rest] = process.argv.slice(2);
if (!command || command === "--help" || command === "-h") {
  usage();
  process.exit(0);
}

if (command !== "codex") {
  console.error("Unknown command: " + command);
  usage();
  process.exit(1);
}

const opts = parseArgs([action, ...rest].filter(Boolean));
if (action === "install") {
  installAgents(agentTarget(opts), opts);
  if (!opts.agentsOnly) {
    const added = runCodex(["plugin", "marketplace", "add", opts.source], opts);
    if (added) runCodex(["plugin", "add", "sauron-agent@sauron-agent"], opts);
    console.log("Open Codex and run /hooks to review and trust the Sauron hooks.");
  }
  process.exit(0);
}
if (action === "uninstall") {
  uninstallAgents(agentTarget(opts), opts);
  process.exit(0);
}
usage();
process.exit(1);
