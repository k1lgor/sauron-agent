import fs from "node:fs";
import path from "node:path";

export const SECTION = "sauron";
export const LEDGER_DIR = path.join(".dev", "sauron");
export const MAX_WALK_UP = 8;
export const READ_BUDGET = 3;

export const GUIDELINES = [
  "Sauron mode: the Eye sees, the Nine ride, the Ring binds — dispatch before you self-serve. A task needing more than one file read, or a fact that must be verified, goes to a ring-servant via subagent({ agent, task }) with a Ring: TASK, BOUND, FORBIDDEN, EVIDENCE, RETURN.",
  "Announce each dispatch on its own line before making it: -> <servant>: <task>.",
  "Never state a count, version, path, or \"passes\" that a command in this turn did not produce. If it was not run, say \"not run\".",
];

export const DOCTRINE_BASE = fs
  .readFileSync(new URL("./doctrine.txt", import.meta.url), "utf8")
  .replace(/\r\n/g, "\n")
  .replace(/\n$/, "");

export const PI_SUBAGENT_CALL = 'subagent({ agent: "<name>", task: "<the Ring>" })';
export const OPENCODE_SUBAGENT_CALL =
  'subagent({ agent: "<name>", description: "<one line>", prompt: "<the Ring>" })';
export const CODEX_SUBAGENT_CALL = 'spawn_agent({ agent_type: "<name>", message: "<the Ring>" })';

export const PI_ESCALATION = "contact_supervisor";
export const OPENCODE_ESCALATION = "their parent session";
export const CODEX_ESCALATION = "their final report to the parent";

export function buildDoctrine(subagentCall: string, escalation: string = PI_ESCALATION): string {
  return DOCTRINE_BASE.split("{{SUBAGENT_CALL}}").join(subagentCall).split("{{ESCALATION}}").join(escalation);
}

export const DOCTRINE = buildDoctrine(PI_SUBAGENT_CALL);

export function findLedger(cwd: string): string | null {
  let dir = path.resolve(cwd);
  for (let i = 0; i < MAX_WALK_UP; i++) {
    const candidate = path.join(dir, LEDGER_DIR);
    try {
      if (fs.statSync(candidate).isDirectory()) return candidate;
    } catch {
      /* not here */
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

export function doctrine(
  cwd: string,
  ledger: string | null,
  subagentCall: string = PI_SUBAGENT_CALL,
  escalation: string = PI_ESCALATION,
): string {
  const base =
    subagentCall === PI_SUBAGENT_CALL && escalation === PI_ESCALATION
      ? DOCTRINE
      : buildDoctrine(subagentCall, escalation);
  if (!ledger) return base;
  return (
    base +
    "\n\nRing ledger\nThis project keeps one at " +
    ledger +
    ". Write each Ring to a numbered file there before dispatching, and the Eye's verdict beside it after."
  );
}
