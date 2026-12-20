import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Plugin } from "@opencode/plugin";
import { LEDGER_DIR, OPENCODE_ESCALATION, OPENCODE_SUBAGENT_CALL, READ_BUDGET, doctrine, findLedger } from "../core/doctrine.ts";
import { createGuard, type ReconGuard } from "../core/guard.ts";
import { loadAgents } from "../core/roster.ts";
import { registerAgents } from "./agents.ts";
import { registerSkills } from "./skills.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RECON_TOOLS = ["read", "glob", "grep", "webfetch", "websearch"] as const;
const DISPATCH_TOOL = "subagent";

function isOff(value: unknown): boolean {
  return typeof value === "string" && value.trim().toLowerCase() === "off";
}

export default Plugin.define({
  id: "sauron-agent",
  async setup(ctx) {
    if (isOff(process.env.PI_SAURON) || process.env.PI_SUBAGENT_CHILD === "1") return;

    const options = (ctx.options ?? {}) as Record<string, unknown>;
    const enabled = options.enabled !== false;
    let guardOn = !isOff(process.env.PI_SAURON_GUARD) && options.guard !== false;
    const servants = new Set(loadAgents(ROOT).map((agent) => agent.name));
    const disabledSessions = new Set<string>();
    const guards = new Map<string, ReconGuard>();
    const childSessions = new Map<string, boolean>();

    const guardFor = (sessionID: string): ReconGuard => {
      let guard = guards.get(sessionID);
      if (!guard) {
        guard = createGuard({ reconTools: [...RECON_TOOLS], dispatchTool: DISPATCH_TOOL, budget: READ_BUDGET });
        guards.set(sessionID, guard);
      }
      return guard;
    };

    const isChildSession = async (sessionID: string): Promise<boolean> => {
      const cached = childSessions.get(sessionID);
      if (cached !== undefined) return cached;
      try {
        const session = await ctx.session.get({ sessionID: sessionID as never });
        const child = Boolean((session as { parentID?: unknown } | undefined)?.parentID);
        childSessions.set(sessionID, child);
        return child;
      } catch {
        return false;
      }
    };

    await registerAgents(ctx, ROOT);
    await registerSkills(ctx, ROOT);

    await ctx.session.hook("prompt", (event) => {
      guardFor(String(event.sessionID)).reset();
    });

    await ctx.session.hook("context", async (event) => {
      if (!enabled) return;
      const sessionID = String(event.sessionID);
      if (servants.has(String(event.agent))) return;
      if (disabledSessions.has(sessionID)) return;
      if (await isChildSession(sessionID)) return;
      const cwd = ctx.location.directory;
      event.system.push({
        type: "text",
        text: doctrine(cwd, findLedger(cwd), OPENCODE_SUBAGENT_CALL, OPENCODE_ESCALATION),
      });
    });

    await ctx.tool.hook("execute.before", async (event) => {
      if (!enabled || !guardOn) return;
      const sessionID = String(event.sessionID);
      if (servants.has(String(event.agent))) return;
      if (disabledSessions.has(sessionID)) return;
      if (await isChildSession(sessionID)) return;
      const verdict = guardFor(sessionID).check(event.tool, event.input);
      if (verdict) throw new Error(verdict.reason);
    });

    await ctx.command.transform((editor) => {
      editor.add({
        name: "sauron",
        description: "Sauron persona: status | on | off | guard on|off | rings",
        execute: async ({ sessionID, prompt }) => {
          const sid = String(sessionID);
          let parts = String(prompt?.text ?? "")
            .trim()
            .toLowerCase()
            .split(/\s+/)
            .filter(Boolean);
          if (parts[0] === "/sauron" || parts[0] === "sauron") parts = parts.slice(1);
          const cmd = parts[0] ?? "";
          const cwd = ctx.location.directory;
          const ledger = findLedger(cwd);
          const say = (text: string) => ctx.session.synthetic({ sessionID, text });

          if (cmd === "on" || cmd === "off") {
            if (cmd === "on") disabledSessions.delete(sid);
            else disabledSessions.add(sid);
            await say(
              "Sauron " +
                (cmd === "on" ? "is watching — the Eye is open" : "is silent for this session — the Eye closes"),
            );
            return;
          }

          if (cmd === "guard") {
            const arg = parts[1] ?? "";
            if (arg === "on" || arg === "off") guardOn = arg === "on";
            else guardOn = !guardOn;
            await say(
              "Sauron recon guard " +
                (guardOn ? "on (budget " + READ_BUDGET + " recon calls)" : "off — the Eye looks elsewhere"),
            );
            return;
          }

          if (cmd === "rings") {
            if (!ledger) {
              await say(
                "No Ring ledger: create " + LEDGER_DIR + " in this project to keep one — the Eye remembers what is written",
              );
              return;
            }
            let names: string[] = [];
            try {
              names = fs.readdirSync(ledger).filter((n) => n.endsWith(".md")).sort();
            } catch (err) {
              await say("Ring ledger unreadable: " + String((err as Error).message));
              return;
            }
            await say(
              names.length === 0
                ? "Ring ledger empty: " + ledger + " — no Rings written yet"
                : names.length + " ring(s) in " + ledger + " — the Eye remembers" + "\n" + names.slice(-10).join("\n"),
            );
            return;
          }

          await say(
            "Sauron: " +
              (disabledSessions.has(sid) ? "silent" : "watching") +
              " | recon guard: " +
              (guardOn ? "on" : "off") +
              " | dispatches this turn: " +
              (guards.get(sid)?.dispatches ?? 0) +
              " | eleven servants | ledger: " +
              (ledger || "none (create " + LEDGER_DIR + " to keep one)"),
          );
        },
      });
    });
  },
});
