# pi and omo

sauron-agent runs in **pi** and **omo** (OmO Native / oh-my-openagent, the senpi-based harness) as a
pi package: one extension, eleven subagent definitions, and seven skills. The general doctrine,
roster, and Ring contract live in the [README](../README.md).

## Install and restart

Requires [pi-subagents](https://github.com/nicobailon/pi-subagents) — it loads the agent roster and
publishes the run events behind the status line and notices.

In pi:

```bash
pi install npm:pi-subagents
pi install npm:sauron-agent
```

In omo:

```bash
omo install npm:pi-subagents
omo install npm:sauron-agent
```

From GitHub (before npm publish):

```bash
pi install git:github.com/k1lgor/sauron-agent
omo install git:github.com/k1lgor/sauron-agent
```

Restart pi or run `/reload` after changing agent frontmatter, a skill, or the extension.

## How it works

`extensions/sauron.ts` registers `before_agent_start`. On hosts that expose structured prompt
sections it sets the `sauron` section in `systemPromptOptions.sections`; on senpi it returns the
composed system prompt with an XML-wrapped `<sauron>` section appended. Either way the doctrine
is in the system prompt before the agent starts. The same hook appends three `promptGuidelines`
where the host honours them, without duplicating them on later turns: dispatch before
self-serving, announce every dispatch, and never state a count, version, path, or "passes"
that a command this turn did not produce.

The package manifest declares the resources:

- `pi.extensions`: `./extensions/sauron.ts`
- `pi.skills`: `./skills`
- `pi.subagents.agents`: `./agents`

## The recon guard

The extension blocks on `tool_call`:

- **Budget:** `READ_BUDGET = 3` direct information-gathering calls in one run (one run = one user
  turn; counters reset on every `before_agent_start`) with no servant dispatched before the 4th
  is refused.
- **Counted set (exact):** `read`, `grep`, `find`, `ls`, `powershell`, `ctx_execute`,
  `ctx_search`, `ctx_batch`, `fetch_content`, `web_search`, `source_check`. The block reason
  lists this set from the same constant the guard enforces.
- **Block reason:** names the offending call number, the tool, and its target — a path, command,
  query, or URL (truncated at 80 chars; `that call` when none is present).
- **Dispatch re-opens recon:** once a `subagent` call has happened (`dispatches > 0`), the guard
  steps aside.
- **Mutating tools never counted:** `write`, `edit`, and every other non-recon tool are never
  counted or blocked.

Turn it off with `/sauron guard off` or `PI_SAURON_GUARD=off` when you want an ordinary reading
session.

## Seeing the servants work

pi-subagents publishes run lifecycle events on the extension bus (`subagent:async-started`,
`subagent:async-complete`, `subagent:foreground-complete`), and the extension turns them into
visible state:

- **Status line** — `Sauron: nazgul-scout, eye working (2) — the Eye sees`, cleared when the last
  servant finishes.
- **Spawn notice** — `-> eye: verify roster — a Ring rides`, using the run's task label when it
  has one (`-> eye dispatched — a Ring rides` when it does not).
- **Completion notice** — `<- eye finished in 28.6s`, marked `(failed) — the Eye marks it` on a
  failed run.

The workflow coordinator is deliberately excluded: it is a scheduler, not a servant
(`mode: "workflow"`), and its leaves publish their own events. Counting both would double every
lane.

`PI_SAURON_TRACE=<file>` appends one line per event, prefixed with an ISO timestamp:
`started`, `finished`, or `coordinator`, with the run id, agent, and timing. The workflow
coordinator traces as `coordinator id=<id>` rather than as a started servant:

```
<ISO timestamp> coordinator id=0373bae6... task=audit
<ISO timestamp> started id=63618ae3... agent=nazgul-scout
<ISO timestamp> finished id=63618ae3... agent=nazgul-scout secs=80.2
<ISO timestamp> started id=b25a755c... agent=eye
<ISO timestamp> finished id=b25a755c... agent=eye secs=28.6
```

Note the asymmetry: the model already gets an `active_subagents` prompt section listing its
running children, so it knows what it dispatched. The status line and notices are for the human.

## Silence in children, and the off-switches

- **Never in a child session.** If `PI_SUBAGENT_CHILD=1` (set by pi-subagents for every child),
  the extension registers nothing at all: no handlers, no commands, no status line. A servant
  must not believe it is Sauron; its own agent definition is the whole truth.
- **`PI_SAURON=off`** does the same for a whole process — extension, persona, guard, and controls
  all stay out of the way.
- **`/sauron off`** silences the persona for this session: removes the `sauron` section and
  leaves the guard dormant until `/sauron on` restores both.
- **Doctrine, not machinery.** It changes how the parent behaves. It does not restrict tools,
  rewrite messages, or auto-dispatch. The machinery is the eleven agent definitions plus the
  recon guard.

## Controls

| Action | Effect |
|---|---|
| `/sauron`, `/sauron status` | reports `watching`/`silent`, recon guard state, dispatches this turn, `eleven servants`, and the ledger path (or how to create one) |
| `/sauron on` / `/sauron off` | toggle the persona for this session: restores/removes the `sauron` section (guard is dormant while off) |
| `/sauron guard on` / `/sauron guard off` | toggle the recon guard; bare `/sauron guard` flips it. `on` reports the budget of 3 recon calls |
| `/sauron rings` | list the Ring ledger's `.md` files (last 10), or report that the ledger is missing/empty |
| `PI_SAURON=off` | disable everything for a process: no persona, guard, controls, or status line |
| `PI_SAURON_GUARD=off` | keep the persona, drop the recon guard |
| `PI_SAURON_TRACE=<file>` | append one line per servant lifecycle event |

## Verification

```bash
bun test/smoke.ts                        # parent session: full package checks
PI_SUBAGENT_CHILD=1 bun test/smoke.ts    # child session must register nothing
```

No model calls. Each check prints one `PASS` line; the parent run currently reports **183 PASS,
`ALL PASS`** and the child run **2 PASS, `ALL PASS`**. It checks:

- **Agents:** eleven agent files, no stale `sauron-` names, `ring-smith` retired for
  `celebrimbor`; every agent's frontmatter name, pinned model, `thinking: low`, tool grant,
  "not Sauron" statement, and `REFUSED` contract; `witch-king` delegation rights and roster;
  read-only `eye`, `galadriel`, `mirror`; `celebrimbor` write-without-edit.
- **Manifest and skills:** `package.json` declares the extension, the agents directory, and
  `./skills`; seven skill directories with matching frontmatter names, trigger phrases in each
  description, substantial bodies, and sibling cross-references.
- **Doctrine:** injection of the single `sauron` section, all eleven servants and seven skills
  named, the One Ring verse, the Spells section, Galadriel's refusal gate, the breach policy,
  and no theme leakage; no ledger note when no ledger exists.
- **Ledger and controls:** discovery from a nested cwd, `/sauron off` removes the section,
  `/sauron on` restores it, `status` and `rings` notices.
- **Guard:** budget of 3, the exact counted tool set, block reason naming tool and target,
  per-tool counting, one shared budget, non-recon tools ignored, dispatch re-opening recon,
  `guard off` disabling blocks, per-run budget reset.
- **Visibility:** status line on spawn/completion/concurrency, notices, workflow coordinator
  exclusion, leaf visibility under a coordinator. In child mode: no handlers and no commands.

If the shell already has `PI_SUBAGENT_CHILD=1` set (for example inside a servant), only the
child checks run — unset it for the full parent run.
