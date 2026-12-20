# OpenCode v2

sauron-agent ships as an **OpenCode v2 server plugin** in `opencode/`, loaded through the package's
`exports` (`.` and `./server`). It carries the same doctrine, eleven servants, seven skills,
recon guard, ledger, and `/sauron` verbs as the pi adapter. OpenCode **2.6+** is required; the
V1 plugin API is not supported.

## Install

```bash
opencode plugin add sauron-agent
```

From GitHub (before npm publish):

```bash
opencode plugin add github:k1lgor/sauron-agent
```

The package depends on `@opencode/plugin`.

## How it works

- **Persona:** `ctx.session.hook("context")` appends the doctrine to `event.system` on every model
  request. It is skipped for the eleven servant agents and for child sessions (`parentID`).
- **Recon guard:** `ctx.tool.hook("execute.before")` counts `read`, `glob`, `grep`, `webfetch`,
  and `websearch`; the 4th recon call in a turn throws the same block reason as pi. A `subagent`
  call re-opens recon, and `ctx.session.hook("prompt")` resets the budget on every new user turn.
- **Agents:** registered via `ctx.agent.transform` as `subagent` agents, with the agent file's
  body as `system` and `model` + `thinking` mapped to `provider/id#variant` (for example
  `opencode-go/deepseek-v4.1-flash#low`). Tool grants become ordered permission rules:
  - `edit` covers OpenCode's `edit`/`write`/`patch` (so `celebrimbor`'s `write` maps to `edit`)
  - `powershell` maps to `shell`, `codemode` to `execute`
  - `web_search` maps to `websearch`, `fetch_content` to `webfetch`
  - `find`/`ls` map to `glob` + `read`
  - `witch-king`'s `subagent` permission is limited to its `allowedAgents`
  - read-only servants cannot edit; `eye`, `gatekeeper`, `quartermaster`, and `mirror` keep
    `shell` because their pi definitions grant `powershell`
- **Skills:** registered via `ctx.skill.transform` from the package's `skills/*/SKILL.md` files.
- **Controls:** `/sauron` is registered via `ctx.command.transform` with the same verbs as pi
  (`status`, `on`, `off`, `guard on|off`, `rings`); replies arrive as a synthetic session
  message.

## Options

| Option | Effect |
|---|---|
| `PI_SAURON=off` | disable the plugin entirely |
| `PI_SAURON_GUARD=off` | keep the persona, drop the recon guard |
| plugin option `enabled: false` | same as `PI_SAURON=off` |
| plugin option `guard: false` | same as `PI_SAURON_GUARD=off` |

Pass options with the object form in `opencode.json(c)`:

```jsonc
{ "plugins": [{ "package": "sauron-agent", "options": { "enabled": true, "guard": true } }] }
```

## Limitations

- OpenCode's `edit` permission covers `edit`, `write`, and `patch`, so `celebrimbor`'s
  write-without-edit grant cannot be split further; its "never production code" rule is doctrine
  there, not mechanical.
- The pi status line and spawn/completion notices are not ported; OpenCode shows subagent
  activity in its own UI.
- Only OpenCode v2 hooks are implemented.

## Verification

```bash
bun test/opencode.ts     # mock v2 plugin context: agents, skills, persona, guard, /sauron
bunx tsc --noEmit        # typecheck core, both adapters, and tests
```

The mock suite currently reports **54 PASS, `ALL PASS`**. It covers agent registration and
permission rules, skill registration, persona injection and child suppression, `/sauron`
controls, guard budget/dispatch/reset, env vars, and plugin options.

The adapter was also verified live against OpenCode 2.6.4 (isolated temp project, real server,
real model calls):

- `opencode debug agents` / `GET /api/agent` showed all eleven servants with `variant: low` and
  the expected permission rules.
- `GET /api/skill` listed all seven skills; `GET /api/command` listed `sauron`.
- A fresh session answered YES and quoted `You are Sauron, the Eye...`; after `/sauron off` a
  fresh session answered NO; after `off` then `on` it quoted the line again.
- Reading four files in one turn completed three reads and blocked the 4th with the Sauron guard
  message naming `read` and the path; after `/sauron guard off` all four reads completed.
- `POST /api/session/{id}/command` with `status`, `guard off`, and `guard on` produced the
  expected synthetic replies.
