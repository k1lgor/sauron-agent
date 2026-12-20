# Codex CLI

sauron-agent ships as a **Codex CLI plugin** (manifest in `.codex-plugin/plugin.json`, hooks in
`codex/hooks/`, skills from `skills/`) plus generated agent role files in `codex/agents/*.toml`.
Codex plugins can bundle skills and hooks, but not agent roles, so the eleven servants are
installed into `$CODEX_HOME/agents/` (or `./.codex/agents/`) by the CLI.

## Install

```bash
npx sauron-agent codex install                # once published to npm
npx github:k1lgor/sauron-agent codex install  # directly from GitHub
```

That command:

1. copies the eleven `codex/agents/*.toml` files into `$CODEX_HOME/agents/` (default
   `~/.codex/agents/`),
2. runs `codex plugin marketplace add https://github.com/k1lgor/sauron-agent.git` and
   `codex plugin add sauron-agent@sauron-agent`,
3. prints the `/hooks` reminder.

Options:

- `--project` — install agent roles into `./.codex/agents/` instead of the global directory.
- `--agents-only` — copy agent TOMLs only; skip the marketplace/plugin install.
- `--dir <path>` — explicit agents target directory.
- `--dry-run` — print the actions without changing anything.

Remove the agent roles with `npx sauron-agent codex uninstall [--project] [--dir <path>]`.

After installing, open Codex and run `/hooks` to review and trust the Sauron hooks; Codex does
not trust non-managed hooks automatically. For scripted runs that already vet the hook source,
Codex accepts `--dangerously-bypass-hook-trust`.

Manual alternative (GitHub):

```bash
codex plugin marketplace add k1lgor/sauron-agent
codex plugin add sauron-agent@sauron-agent
# copy codex/agents/*.toml into ~/.codex/agents/ or ./.codex/agents/
```

## How it works

- **Persona:** a `SessionStart` hook (`startup|resume|clear|compact|fork`) returns
  `hookSpecificOutput.additionalContext` with the doctrine; Codex adds it as extra developer
  context. `additionalContextLimit` is set to 5000 so the ~2k-token doctrine is not spilled to a
  truncated preview.
- **Child suppression:** `SessionStart` is skipped for subagent sessions, detected from the
  transcript's `session_meta` (`payload.source.subagent`) or an `agent_type` / `agent_role` field.
  A servant never receives the Sauron persona.
- **Recon guard (opt-in):** set `PI_SAURON_GUARD=on` to enable the `PreToolUse` hook. It counts
  read-only shell commands (`cat`, `head`, `tail`, `sed -n`, `rg`, `grep`, `find`, `ls`, `dir`,
  `type`, `Get-Content`, `Select-String`, `Get-ChildItem`, `git show|log|diff|blame|status`, `wc`,
  `file`, `stat`, `tree`, `bat`) and read/search MCP tools (`mcp__*__read*`, `*get*`, `*list*`,
  `*search*`, `*find*`, `*grep*`, `*query*`, `*fetch*`, `*view*`, `*show*`). The 4th recon call in
  a turn is denied with `permissionDecision: "deny"` and the Sauron guard reason. A dispatch
  (`Agent` / `spawn_agent`) re-opens recon. State is kept per `session_id:turn_id` in
  `$PLUGIN_DATA` (or a `sauron-agent/` temp directory), so the budget resets every turn.
  Non-recon shell calls such as builds and tests are not counted.
- **Agents:** `codex/agents/*.toml` are generated from `agents/*.md` by
  `node scripts/build-codex-agents.mjs` (`--check` verifies they are in sync). Each TOML sets
  `name`, `description`, `model_reasoning_effort = "low"` (from `thinking`), and
  `developer_instructions` (the agent body). The model is inherited from the parent session;
  pi's `opencode-go/deepseek-v4.1-flash` pin is not carried over. `$name` in Codex invokes
  skills, not agent roles: use `$forge-the-ring`, `$summon-the-nine`, etc. for the seven skills,
  and invoke a servant by naming it in a request (for example "have eye verify this") or let
  Sauron dispatch it with `spawn_agent({ agent_type: "<name>", message: "<the Ring>" })`.
  Use `/subagents` to inspect or switch between running agent threads.
- **Skills:** declared by the plugin manifest (`"skills": "./skills/"`), so all seven skills are
  available in Codex (`$name` explicit invocation or implicit description match). Codex custom
  agents inherit the parent's skills, so the eleven servant roles see the same skill catalog;
  the doctrine's Spells section and each skill's `description` trigger phrases tell the model
  which skill to load. No per-agent skill install or `skills.config` restriction is applied.

## Options

| Option | Effect |
|---|---|
| `PI_SAURON=off` | disable hooks entirely: no persona, no guard |
| `PI_SAURON_GUARD=on` | enable the opt-in recon guard (default: off) |
| `/hooks` | review, trust, or disable the Sauron hooks |

## Limitations

- Codex custom agents inherit the parent's tools; there is no per-agent tool allowlist. Read-only
  servants (`eye`, `nazgul-scout`, `gatekeeper`, `palantir-seer`, `lore-master`, `quartermaster`,
  `galadriel`, `mirror`) cannot be mechanically denied shell access, because Codex reads files
  through the shell. Their read-only rule is enforced by doctrine only. `celebrimbor`'s
  write-without-edit rule and `witch-king`'s `allowedAgents` roster likewise have no Codex
  equivalent.
- The recon guard is heuristic: it classifies shell commands by their first token and only sees
  read/search MCP tools. It is off by default and should be treated as a guardrail, not an
  enforcement boundary.
- There is no `/sauron` slash command, status line, or ledger listing command on Codex; use the
  env vars and `/hooks`.
- Plugin hooks require trust review before they run, and a plugin update that changes the hook
  script requires a new review.

## Verification

```bash
bun test/codex.ts     # manifest, hooks, agent TOMLs, installer, guard, child suppression
bunx tsc --noEmit     # typecheck core, both adapters, and tests
```

The Codex suite currently reports **32 PASS, `ALL PASS`**. It covers the plugin manifest and
marketplace, generated agent TOMLs, `SessionStart` persona injection and ledger note, subagent
suppression, the opt-in guard (budget, non-recon shell, MCP reads, dispatch re-opening, turn
reset), the `hooks.json` bootstrap command, and the installer copy/uninstall flow.

The adapter was also verified live against Codex CLI 0.179.0 in an isolated `CODEX_HOME` with a
real model call:

- `codex plugin marketplace add` and `codex plugin add sauron-agent@sauron-agent` installed the
  plugin; `codex plugin list` showed `sauron-agent@sauron-agent  installed, enabled  0.1.0`.
- `node bin/sauron-agent.mjs codex install --agents-only` installed all eleven agent TOMLs into
  `$CODEX_HOME/agents/`.
- `codex debug prompt-input` showed the plugin's skills and agent roles in the model-visible
  prompt input.
- `codex exec --dangerously-bypass-hook-trust` with a real prompt: the model quoted
  `You are Sauron, the Eye.` from the `SessionStart` hook.
- With `PI_SAURON_GUARD=on`, reading four files in one turn completed three reads and blocked the
  fourth with the Sauron guard reason; the model reported the fourth file as not read.
