# dotfiles

Personal configuration files, symlinked from here to keep them in sync across machines.
`install.ps1` runs on Windows, macOS and Linux under PowerShell 7+, detects the OS and
links each config where that system expects it.

## Contents

- `wezterm/.wezterm.lua` — WezTerm terminal config (theme, keybindings, panes, tab bar)
- `oh-my-posh/material.omp.json` — Oh My Posh prompt theme (Material, tweaked)
- `powershell/Microsoft.PowerShell_profile.ps1` — PowerShell profile (Oh My Posh init + Linux-style aliases + the purple theme applied to `$PSStyle` and PSReadLine; `touch`/`which`/`grep` are defined on Windows only, since on macOS/Linux the real binaries are on PATH and beat these stand-ins. When [eza](https://github.com/eza-community/eza) is installed it takes over the listings: `ls` is the plain grid with icons, `la` adds dotfiles, `ll` is the detailed list (size, relative date, per-file git status and the branch of any subdirectory that is a repo), `lt` is a 2-level tree and `lg` swaps the branch column for the full git status of each subrepo (seconds, not milliseconds). eza prints text rather than objects, so pipe from `gci` instead)
- `claude/settings.json` — global Claude Code settings (model, hooks, plugins, skillOverrides), shared with Orca, which copies it into its own profiles
- `claude/settings.wezterm.json` — the layer only WezTerm loads: the PowerShell profile runs `claude --settings` with it there, turning on the terminal mods that `settings.json` leaves off
- `agents/AGENTS.md` — the one hand-edited source of the global agent instructions (rules shared by Claude Code, `agy` and Kiro). Harness-specific lines sit between `<!-- claude -->` / `<!-- agy -->` / `<!-- kiro -->` markers, and `{{executor}}` and `{{browse}}` expand to each harness's MCP names. `install.ps1` generates `claude/CLAUDE.md`, `agy/AGENTS.md` and `kiro/AGENTS.md` from it, all committed and headed as generated; `./install.ps1 -Check` fails when any is stale
- `agents/models.md` — which agent and model takes each role (bot chats, scheduled reviews, code workers, verifiers), and the rules between them
- `claude/CLAUDE.md` — generated for Claude Code (`~/.claude/CLAUDE.md`, which Orca's Claude profiles import); don't edit it
- `agents/skills/` — personal and vendored skills, shared by Claude Code and `agy` (see the opt-in model below)
- `agy/settings.json` — base Antigravity CLI (`agy`) settings, merged into `~/.gemini/antigravity-cli/settings.json` instead of symlinked so machine state (`trustedWorkspaces`, `model`, `gcp`) stays intact and Orca sessions stay clean
- `agy/settings.wezterm.json` — the `agy` layer only WezTerm loads via `--settings` (full-screen alt-screen, terminal bell notifications, terminal cursor)
- `agy/AGENTS.md` — generated for Antigravity (`~/.gemini/config/AGENTS.md`) with `agy`'s tool names and a Spanish default and the three-line answer limit; don't edit it. Skills from `agents/skills/` are linked individually into `~/.gemini/config/skills/` (leaving out opt-in `lufigir-projects` and `grill-me`, which collides with `agy`'s built-in `/grill-me`), keeping Orca's junctions in `~/.gemini/skills/` untouched. Orca's own skills (`orca-cli`, `orca-computer-use`, `orchestration`, kept in `~/.agents/skills/` by Orca) are linked into both harnesses from there, not copied. Both get the same skill set; `./install.ps1 -Check` fails on any other difference. The only two are `grill-me` and `lufigir-projects`, left out of `agy` because `agy` has a built-in `/grill-me` and no `skillOverrides` equivalent to keep an opt-in skill off
- `kiro/AGENTS.md` — generated for Kiro CLI (`~/.kiro/steering/AGENTS.md`, which Kiro always includes) with Kiro's tool names and a Spanish default and the three-line answer limit; don't edit it. The shared skills from `agents/skills/` plus Orca's set are linked into `~/.kiro/skills/` (same set as Claude Code; Kiro has no built-in that collides, so nothing is excluded). Orca launches Kiro with `--agent kiro`, so the `kiro` component keeps the global `kiro` agent on the house defaults (inherits the MCP set, runs the default model) and sets that default to Auto
- `git/hooks/` — global git hooks, switched on by `./install.ps1 -Components git` (`core.hooksPath`). `commit-msg` rejects a message that credits an AI agent (a `Co-Authored-By` or similar trailer naming Claude, Anthropic, Gemini, Google AI, Copilot, Cursor, Antigravity, Codex or OpenAI, a "Generated with ..." line, an agent's noreply address, a session link). Naming an agent as a topic (`docs(claude): ...`) passes. Every other hook is a stub that hands over to the repo's own `.git/hooks`, so simple-git-hooks and lint-staged keep running. A repo that sets its own `core.hooksPath` (husky, lefthook, `.githooks`) overrides the global one, so its hooks run and the commit-msg guard does not; `git commit --no-verify` skips it as well
- `agents/hooks/guard.py` — the PreToolUse hook that Claude Code (`hooks` in `claude/settings.json`) and `agy` (`agy/hooks.json`, merged into `~/.gemini/config/hooks.json` without touching Orca's group) both call through `~/.dotfiles-hooks`, a link to that folder. It blocks `git push --force`, `-f`, `--force-with-lease` and `+refspec` pushes to `main` or `master`, and any tool call that touches `life-os/documentos` from a working directory outside life-os. `./install.ps1 -Check` runs both guards against temp repos and the two repos with their own hooks, and fails if one stops firing or blocks a normal commit or push
- `zed/settings.json` — Zed editor settings (theme, fonts, LSP, agent)
- `orca/astro/` — Orca theme plugin: Astro's near-black app and terminal colors. `install.ps1 -Components orca` installs it, along with Orca's official OLED theme for the editor
- `lint/` — the lint preset that every project copies: oxlint with the boundary,
  evidence, design-system (`@shadcn/lint`) and framework families, oxfmt for
  formatting, `ls-lint` for the structure (loose files per folder, kebab-case), `anti-slop`
  vendored, a CI workflow, and `rule-tests/`, which asserts the rules still bite.
  One vendor (oxc) for the code, no ESLint, no Prettier. See `lint/README.md`; the reasoning lives
  in `project-architecture`'s `lint-guardrails.md` reference
- `zed/extensions.md` — the extensions Zed installs on startup, mirrored in `settings.json`

### Personal skills

- `commit-and-push` — git add + version bump + commit + push
- `mcp-integrations` — Notion, Context7, Firecrawl, Supabase, Vercel and the rest through Executor (Notion, Supabase and Vercel have 2 accounts each, `lufigir` and `centrodeprototipado`; Firecrawl has 4 free plans)
- `project-architecture` — two modes: bootstrap a new project with a layered architecture, and answer architecture questions mid-build against the repo's own `AGENTS.md`; 27 references on three levels: `core/` for what holds in any stack (framing and scope, layers, DAL, schema, tenancy, API contracts, async work, LLM agents, security, operations, budgets, privacy, testing, maintenance), `surfaces/web/` for the web-only ones (URLs, routing, list views, mutations, design system, accessibility, performance), and `stacks/` for the mechanisms: `mechanisms.md` (the jobs every stack covers, how to research the current tool for each one at bootstrap, and traps found by running configs) and `typescript/lint-guardrails.md` (the worked example in `lint/`). No per-stack presets: each project's guardrails are researched and built for it. Version-specific claims are always verified against the live docs. `scripts/check_skill.py` checks the skill's structure; `scripts/audit_project.py` audits a project against the non-negotiables
- `research` — the entry point for research of any kind: a table that sends each kind of question to its source (Context7, Firecrawl's tools, NotebookLM, or the UNAL library) and says how the three research surfaces chain: the library finds and vouches, Firecrawl reads, NotebookLM holds a chosen corpus to query, and the route to scholarly literature through the UNAL subscriptions (Scopus, Web of Science and ~170 more) in the user's Brave via the `browse` MCP. `references/bases-unal.md` maps questions to bases (full text by field, Latin America, theses, patents, standards, Colombian data); `references/literature-review.md` carries the review method (search equations, recency window, review matrix, gap wording, citation checks). Always on, and routed from `CLAUDE.md`
- `lufigir-projects` — publish/update lufigir.com portfolio projects in Notion; off by default
- `latex-report` — writes a document as a LaTeX PDF in the house grayscale style (the
  Auditorita guide): `template.tex` carries the preamble, header block, summary box, tables and
  TikZ styles; `build.py` compiles with Tectonic (installing it if missing), reports errors and
  overfull lines, and renders preview sheets to inspect. A reader who decides gets a two-page
  brief, with the detail in a separate `-completo` document
- `pruning-agent-memory` — prunes what agents read about a project (`AGENTS.md`, the auto memory, design reasoning that belongs in ADRs): inventory, verify every named thing against the code, classify each block (live rule, ADR, history, pending, preference, environment, duplicate), propose with `AskUserQuestion`, apply and report. Covers what Auto Dream doesn't: checks against the code and `AGENTS.md`
- `coursework` — works on one university course from its repo with only that course in context: README and rubric, that course's open tasks from Notion Pendientes, the plan, and the progress written back
- `humanize` — edits any prose a person will read, in Spanish or English (university
  deliverables, docs, PRs, messages, reviews), so it reads as its author wrote it. Two pattern
  catalogues (`references/patterns-es.md` for Spanish, `references/patterns-en.md` for English, which
  absorbed `unslop`), a claim check that catches misattributed citations, the Find and replace
  procedure for a Google Doc through Brave, and a detector loop (Pangram, GPTZero) in
  `references/detectors.md`. `references/evidence.md` holds the studies behind each pattern.
  Adapted from [blader/humanizer](https://github.com/blader/humanizer) (MIT, Siqi Chen) and
  [unslop](https://github.com/cursor/plugins/tree/main/pstack/skills/unslop) (MIT, Lauren Tan, at
  `e43c7ee`); both licenses are in the skill's `LICENSE`
- `security-audit` — vendored unchanged from
  [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) (MIT) at
  `c1c8a8c`, license in the skill's `LICENSE`. A defensive, source-first audit run by isolated
  agents: reconnaissance, coverage-led hunting, adversarial validation, and reports derived from a
  `findings.json` checked against `report-schema.json`. Its two validators (`validate-findings.cjs`,
  `validate-coverage-ledger.cjs`) refuse to run on Windows, which lacks `O_NOFOLLOW` and
  `O_NONBLOCK`; run full audits from WSL. To update, re-copy `skills/security-audit/` from upstream
  and record the new commit here

Check each skill's `SKILL.md` for the current, authoritative on/off state and
scope — the list above is descriptive, not the source of truth; `claude/settings.json`'s `skillOverrides` is.

### Vendored skills (Lauren Tan, pstack)

From [cursor/plugins](https://github.com/cursor/plugins/tree/main/pstack) (MIT, Lauren Tan) at
`bf0c7cd`, license in each skill's `LICENSE`. Slash-only, as upstream.

- `/create-verification-skill` — generates a project-local `.claude/skills/verify-<app>/`
  that launches the real app, health-checks it, drives it the way a user does and captures
  evidence, plus a **feature map** (one file per user-facing feature: entry points, how to
  drive it, the observable end state, gotchas). The skill is proven end to end before
  handover. Local changes: `.claude` paths, the `browse` MCP as the first web driver with
  repeated journeys turned into scripts, and a pointer line in the repo's `AGENTS.md`
- `/maintain-verification-skill` — the upkeep pass that keeps that skill and its map honest:
  a source read and a live drive of every feature, at most one PR of proven corrections.
  Local change: the source pass runs in the session, one feature at a time, instead of a
  wave of parallel subagents

### Vendored skills (Matt Pocock)

Vendored from [mattpocock/skills](https://github.com/mattpocock/skills) (MIT) at commit
`84fdeff`, replacing the `superpowers` plugin. Vendored rather than installed as a plugin
for two reasons: `Clean-ClaudeBaseline` deletes anything in `~/.claude/skills` that isn't a
symlink into this repo, and the plugin is read-only — the descriptions need editing (see below).

**Auto-invoked** (they fire on their own when the context matches):

- `grilling` — the relentless interview: asks the whole *frontier* of unblocked questions per round, numbered, each with a recommended answer, and dispatches sub-agents to look up facts instead of asking. This is what replaced `superpowers:brainstorming`.
- `diagnosing-bugs` — diagnosis loop for hard bugs, starting from a failing repro
- `writing-for-agents` — how to write skills, `CLAUDE.md` and `AGENTS.md`

**Slash-only** (`disable-model-invocation: true` upstream — deliberate: these are expensive
verbs you trigger, not criteria that fire on their own):

- `/grill-me` — one-line alias that runs a `grilling` session

**Local modifications** — only the `description` frontmatter:

- Each description gained **Spanish trigger phrases**. Upstream only lists English ones, and `claude/settings.json` sets `"language": "Español"`, so a prompt like *"no funciona el login"* or *"vamos a armar el dashboard"* would never have matched.
- `grilling`'s description also carries the "MUST use before any creative work" framing that made `superpowers:brainstorming` fire reliably.

**Deliberately not vendored:** Pocock's `research` (would bypass the Executor rule in `CLAUDE.md`; the personal `research` skill above is a different one),
`code-review` (collides with Claude Code's built-in `/code-review`), `setup-matt-pocock-skills` (writes its own repo
context file, which `AGENTS.md` already is), the `to-spec`/`to-tickets`/`implement`
pipeline, and the human-facing set (`teach`, `triage`, `wizard`, `wayfinder`, `handoff`, `wait-what`, `prototype`).

**Dropped after measuring** — counted over 85 session transcripts, both were invoked zero
times:

- `domain-modeling` maintained a `CONTEXT.md` glossary and ADRs under `docs/adr/`. Neither
  file exists in any of the twenty projects, and both duplicate something that does: the
  glossary is what `AGENTS.md` already carries, and the entity model is the ERD that
  `project-architecture`'s bootstrap produces. Three sources of truth for one domain model
  is the failure mode those references warn about. Every skill that read `CONTEXT.md` now
  reads `AGENTS.md`.
- `resolving-merge-conflicts` never fired because the scenario does not arise: work is solo
  and `commit-and-push` lands everything on `main`.
- `tdd`, `codebase-design` and `/improve-codebase-architecture` were dropped in a second
  count: zero invocations over 28 sessions (2026-09-13 to 2026-09-24), even after
  `project-architecture` started routing into the first two.

The same count explained the rest. `mcp-integrations` (13 invocations), `grilling` (11) and
`commit-and-push` (9) are the only ones with real usage, and the only ones with a **routing
mechanism**: the first is named in `CLAUDE.md`, the second carries a "MUST use before any
creative work" framing, the third is a verb you type. The others were islands — nothing
pointed at them. `project-architecture` now routes into `diagnosing-bugs` at the moment it applies, which is the fix: a good skill nothing reaches
is a skill that does not exist.

**Updating:** there's no auto-update — re-copy from upstream and re-apply the description
edits above. `agents/openai.yaml` is dropped from each skill (it's Codex config).

#### Opt-in model (per-project enablement)

All skills live globally (symlinked, synced), but the global default is **lean**: only the universal ones stay ON. Situational/single-project skills are OFF by default via `skillOverrides` in `claude/settings.json` and get turned on **per project** in that repo's own `.claude/settings.json` (project config overrides the global one).

To enable one in a project, in its `.claude/settings.json`:

```json
{ "skillOverrides": { "lufigir-projects": "on" } }
```

#### Measuring whether a skill fires (`claude plugin eval`)

A skill's `description` is the only thing that decides whether it gets invoked, and editing
one is guesswork until it is measured. [`claude plugin eval`](https://code.claude.com/docs/en/plugin-evals)
runs a prompt in an isolated session and a `tool_used: Skill` grader says whether the skill
was actually chosen, so a description change can be checked before it is committed instead
of being audited months later by counting transcripts.

The command needs a plugin root, so `agents/.claude-plugin/plugin.json` wraps this directory
as a plugin named `dotfiles-skills`. A plugin auto-discovers its skills in `skills/`, which
is already the layout here, so nothing moved and no symlink was needed. The manifest is inert
outside eval runs: `install.ps1` links `settings.json`, `CLAUDE.md` and each skill folder
individually, never this directory, so Claude Code has no path by which to load it as a plugin
in a normal session.

Cases live in `agents/evals/<case>/`, one `prompt.md` plus one or more graders:

```powershell
claude plugin eval ./agents --ablation none --runs 3   # trigger suite, no judge calls
claude plugin eval ./agents --case <case> --runs 1     # one case while iterating
```

`--ablation none` runs only the with-plugin arm. The default also runs every case again with
no plugin loaded and reports `Δ`, the contribution of the plugin, which doubles the cost and
tells you nothing extra when the grader is "was this skill invoked" (that check cannot pass
without the plugin, so the eval excludes it from the score in both arms anyway).

Keep graders free where possible: `regex`, `tool_used`, `tool_order` and `file_exists` are
computed from the transcript, while `llm` and `baseline` call a judge model. Each trigger
case costs about $0.20 per run of the suite, all of it the agent runs themselves.

The first run of `claude plugin validate ./agents` paid for the whole exercise: it found that
`project-architecture`'s `description` was an unquoted YAML scalar containing `week six: where
does this file go`, which fails to parse, so the skill had been loading with **empty metadata**
and no description at all. It could never have been auto-invoked. The description is now a
folded block scalar (`description: >`), the same shape the Pocock skills use.

Note that the `skill-creator` plugin has its own `evals/evals.json` format, which is
unrelated and incompatible with this one.


## Zed

`settings.json` is symlinked from `%APPDATA%\Zed` on Windows and from
`~/.config/zed` on macOS and Linux. Extensions can't be
symlinked (Zed has no CLI or declarative file to install them);
`zed/extensions.md` is just a manual reference list for installing them by
hand from the editor (`Ctrl+Shift+X` or the `zed: extensions` command palette).

## Disk cleanup

`powershell/clean-disk.ps1` (PowerShell 7, Windows) frees space on the C: drive without touching
anything that holds state. It prints what each step would free and the top 15 folders under the
user profile, `%LOCALAPPDATA%` and `%APPDATA%`.

```powershell
pwsh -File powershell/clean-disk.ps1                       # dry run, changes nothing
pwsh -File powershell/clean-disk.ps1 -Apply                # does it
pwsh -File powershell/clean-disk.ps1 -Apply -CompactVhdx   # also compacts Docker/WSL disks
```

`-Drive D` targets another drive. Steps: `%TEMP%` entries older than 7 days, package caches through
their own CLIs (pnpm, npm, pip, uv, yarn), Docker build cache and dangling images (never volumes,
containers or tagged images), `git worktree prune` in every repo under `D:\Code`, and orphan folders
under `C:\dev\worktrees` and `D:\Code\worktrees` (deleted only with `-Apply` and only without a `.git`).
Build leftovers (`node_modules`, `.next`, `.turbo`) in worktrees are reported, never deleted.
`-CompactVhdx` needs an elevated shell and no running containers; it stops Docker Desktop and WSL
and leaves them stopped.

## MCP and plugins

**Rule: every agent (Claude Code, Antigravity CLI `agy`, Codex CLI, Kiro CLI) runs the same tools, and this repo is the only place they are defined.** Nothing is added by hand on the machine: an MCP server or plugin that is not here is removed the next time the installer runs. A new tool goes into `install.ps1` (and `codex/config.toml`), then onto every agent.

Three MCP servers make up the baseline. None of them lives in the repo as a file (each agent keeps them in its own config, which isn't symlinkable); the `claude`, `agy`, `codex` and `kiro` components of `install.ps1` register the same three and prune the rest.

| MCP server | Claude Code (`~/.claude.json`) | agy (`~/.gemini/config/mcp_config.json`) | Codex (`~/.codex/config.toml`) | Kiro (`~/.kiro/settings/mcp.json`) |
| --- | --- | --- | --- | --- |
| `executor` | `https://mcp.executor.sh/mcp` | same URL | same URL | same URL |
| `browse` | `~/.local/bin/browse.exe mcp` | same command | same command | same command |
| `notebooklm-mcp` | `uvx --from notebooklm-mcp-cli notebooklm-mcp` | same command, installed disabled (enable it with `/mcp`) | same command | same command, installed disabled (enable it with `/mcp`) |
| anything else | removed after one confirmation | removed after one confirmation, with its cached tools | removed | removed |

`./install.ps1 -DryRun` prints, per agent, which servers the sync would add (`+`), replace (`~`) or remove (`-`), and changes nothing.

**One Executor URL.** `https://mcp.executor.sh/mcp` is the endpoint every agent uses: the organization is picked when you authorize (`/mcp` in Claude Code, agy and Kiro, `codex mcp login executor` in Codex), so the config carries no account. `https://executor.sh/<org>/mcp` also works, but it pins one organization into the URL and into a file; Codex had it, and that is what the sync replaces. `executor-sh` under `~/.gemini/antigravity-cli/mcp/` was only agy's cache of the tools of an older registration, not a server; the installer deletes caches of servers outside the set.

**Codex plugins.** All of Codex's bundled OpenAI plugins are off, so Codex runs only the house MCP servers, like Claude Code and agy. `browser`, `computer-use` and `unified-computer-use` (and the `node_repl` server they bring) give way to `browse` for the user's Brave and to Firecrawl through Executor for public pages; `google-calendar` and `slack` give way to Executor; `documents`, `pdf`, `spreadsheets`, `presentations`, `template-creator`, `visualize` and `codex-app-tools` have no house equivalent and are off too. `codex/config.toml` sets each as `enabled = false` on every run, so a plugin switched on by hand is switched off again. The installer also removes Codex's top-level `notify` hook, which pointed at the computer-use binary. The rest of `~/.codex/config.toml` (comments, order, trusted projects, hook state, sub-tables like `[mcp_servers.executor.tools.*]`) is kept.

**Kiro.** Orca launches Kiro CLI with `--agent kiro`, so the `kiro` component maintains the global `kiro` agent (`~/.kiro/agents/kiro.json`): `includeMcpJson: true`, so it inherits the three house MCP servers from `~/.kiro/settings/mcp.json`, and `model: null`, so it runs Kiro's configured default model. Kiro cannot take `--model` from Orca, so the default is set to **Claude Sonnet 5.5** in `~/.kiro/settings/cli.json` (`chat.defaultModel = claude-sonnet-5.5`), along with a low (`collapsed`) chat verbosity for both UIs so Kiro doesn't narrate each step. The generated instructions go to `~/.kiro/steering/AGENTS.md` (Kiro always includes it) and the shared skills to `~/.kiro/skills/` (same set as Claude Code). The MCP sync writes `~/.kiro/settings/mcp.json` directly and prunes anything outside the house set. The whole `~/.kiro` root follows `$KIRO_HOME`, which `-DryRun` and the installer tests use to run against a temp HOME. The component skips cleanly when `kiro-cli` is not installed.


- **Executor** (`mcp__executor__*`: `search`, `describe`, `call`, `execute`, `resume`, `skills`) — all external integrations (Notion, Context7, Firecrawl, Supabase, Vercel) go through this single MCP server hosted at executor.sh, which centralizes connections and supports multiple accounts per integration (2 Notion workspaces, 2 Supabase organizations, etc.); each call names its account with an `accountId`. Connections themselves are managed in the Executor dashboard, not in this repo. The first time, authorize it with `/mcp`.
- **browse** (`mcp__browse__*`): the only browser MCP. [browse](https://opencode.ai/browse) drives the user's own Brave, with its sign-ins, through an extension: Playwright-style `execute` scripts, snapshots, screenshots, console and network, and `handoff()` when only the user can go on (a login, 2FA, a captcha). On Windows the installer puts the `browse` binary in `~/.local/bin` (it updates itself). Once per machine, add the extension in Brave and pair it with `browse pair`; after that it never asks to allow the connection. The installer also adds `--silent-debugger-extension-api` to Brave's shortcuts and link handler, which hides the "started debugging this browser" bar; dismissing that bar would detach browse mid-task. It works only while Brave is open. No Google Chrome is needed anywhere. Each agent works in tabs it opens and leaves the others alone.
- **NotebookLM** (`mcp__notebooklm-mcp__*`) — NotebookLM notebooks as a long-context knowledge system: query a notebook (`notebook_query`), add sources (`source_add`), generate/download studio content, share, etc. Runs locally over stdio from PyPI (`uvx --from notebooklm-mcp-cli notebooklm-mcp`, needs [uv](https://docs.astral.sh/uv/): `winget install astral-sh.uv`, `brew install uv`, or `curl -LsSf https://astral.sh/uv/install.sh | sh`), so nothing is installed permanently. Auth is **cookie-based per Google account**: run `uvx --from notebooklm-mcp-cli nlm login` once. It opens its own isolated profile in Brave (the installer sets `nlm config set auth.browser brave`), so the Google sign-in happens there once. It exposes ~43 tools, so keep it **toggled off with `/mcp`** unless the project actually uses a notebook. It uses undocumented internal APIs, so it can break without notice.
- **Plugins:** **`skill-creator`** and three from [Trail of Bits](https://github.com/trailofbits/skills) for security audits: **`insecure-defaults`** (settings that fail open), **`static-analysis`** (Semgrep and CodeQL) and **`supply-chain-risk-auditor`** (risky dependencies). Plugins don't live in the repo (they're installed from their marketplaces); `install.ps1` adds the `trailofbits` marketplace and installs the list in `$baselinePlugins`. **`superpowers` was dropped** — its skill set is replaced by the vendored Matt Pocock skills below, which cover the same ground in a fraction of the words and don't force a fixed idea→ship pipeline.
- **Cleanup:** at the end, `install.ps1` leaves Claude on this exact baseline. It detects whatever's extra on the other PC (plugins outside `$baselinePlugins`, MCP outside executor/browse/notebooklm-mcp, loose skills in `~/.claude/skills`, and unmanaged `rules`/`settings.local.json`), shows the plan, and asks for **one single confirmation** (default No) before deleting. If there's nothing outside the baseline, it doesn't ask.

## Installing on a new machine

1. Install **PowerShell 7+** — it's the shell everywhere and the installer runs on it.
   Windows already ships it via `winget install Microsoft.PowerShell`; on macOS
   `brew install powershell/tap/powershell`; on Linux see [the Microsoft docs](https://learn.microsoft.com/powershell/scripting/install/installing-powershell-on-linux).
2. **Windows only:** enable **Developer Mode** (Settings > Privacy & security > For developers) so symlinks can be created without admin. macOS and Linux need nothing.
3. Clone the repo and run the installer:

   ```powershell
   git clone https://github.com/lufigir/dotfiles.git ~/Code/dotfiles
   pwsh ~/Code/dotfiles/install.ps1
   ```

4. Pick the components you want on this machine — everything starts checked, so a bare
   Enter installs the lot. Anything missing is reported at the end with the install
   command for that OS: the installer links configs, it never installs packages.
5. Restart WezTerm / open a new PowerShell tab.
6. Open Claude Code and run `/mcp` to authorize Executor (Notion, Context7, Supabase, Vercel connections).
7. Authenticate NotebookLM once: `uvx --from notebooklm-mcp-cli nlm login`.
8. Open Zed and install the extensions listed in `zed/extensions.md` by hand.

### Components

The installer opens a picker over these components: `↑↓` (or `j`/`k`) to move, space to toggle,
`a` for all/none, Enter to confirm, Esc to bail out. Everything starts checked. Without an
interactive console — piped input, CI — it falls back to a numbered list you answer
comma-separated. `-All` takes everything and `-Components wezterm,zed` skips the prompt
altogether, which is what you want when re-running it.

| Component | Windows | macOS / Linux |
| --- | --- | --- |
| `wezterm` | `~/.wezterm.lua` | same |
| `oh-my-posh` | `~/.config/oh-my-posh/material.omp.json` | same (`$XDG_CONFIG_HOME` if set) |
| `powershell` | `~/Documents/PowerShell/…` | `~/.config/powershell/…` |
| `zed` | `%APPDATA%\Zed\settings.json` | `~/.config/zed/settings.json` |
| `orca` | Orca plugins (`orca plugin install`) | same |
| `claude` | `~/.claude/…` | same |
| `agy` | `~/.gemini/config/…`, `~/.gemini/antigravity-cli/…` | same |
| `kiro` | `~/.kiro/…` | same |

The `powershell` target is resolved from `$PROFILE`, so it follows a Documents folder
redirected to OneDrive instead of guessing `~/Documents`.

Picking `claude` registers the three MCP servers, installs the plugins and runs the baseline
cleanup; picking `agy` merges `agy/settings.json` into `~/.gemini/antigravity-cli/settings.json`,
links `AGENTS.md`, `settings.wezterm.json` and the shared skills into `~/.gemini/config/`, and
registers the same three MCP servers (`notebooklm-mcp` disabled by default) via `agy mcp add`.
Picking `kiro` links `AGENTS.md` into `~/.kiro/steering/` and the shared skills into `~/.kiro/skills/`,
registers the same three MCP servers in `~/.kiro/settings/mcp.json` (`notebooklm-mcp` disabled),
keeps the `kiro` agent on the house defaults, sets the default model to Claude Sonnet 5.5 and
lowers the chat verbosity.
The other components only create symlinks (or install Orca plugins).
