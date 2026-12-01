# Models per role

Decided 2026-11-27. Pick the agent and model for a worker from this table.

| Role | Agent | Model |
|---|---|---|
| Bot Home Chat (Nix, Gea) | claude | opus (Claude Opus 5.5), medium effort |
| Scheduled reviews (Daily/Weekly) | claude | sonnet (Executor OAuth is stable there) |
| Code / writing / mechanical worker (default) | antigravity | gemini-4-neon-medium; then kiro (Claude Sonnet 5.5) → codex → claude sonnet |
| Large multi-file task | antigravity | Orchestrator (Neon) planner + Hydrogen executor, then review by risk |
| Verify / PR review (read-only, never pushes) | claude | per [Review by risk](#review-by-risk); never the agent that wrote the change |
| Hard bug / architecture | antigravity | gemini-4-carbon-high |
| Trivial search | antigravity | gemini-4-hydrogen-low; then claude haiku when agy is out of quota |
| Reviews when Claude Pro is exhausted | codex | gpt-6.2-sol (never Kiro; see [Review by risk](#review-by-risk)) |
| Workers when agy, Kiro and Claude Pro are exhausted | codex | gpt-6.2-sol (ChatGPT Plus trial, renews ~2026-12-27; fallback only) |

## Load

- Neon Medium is the workhorse of the Antigravity subscription: send volume there. Use Hydrogen Low only for trivial search, Carbon High only for hard bugs and architecture.
- Spend Claude Pro only on the bots' Home Chat (opus), scheduled reviews (sonnet) and the reviews below.
- A review never runs on the same agent that wrote the change (see [Rules](#rules)). When Claude Pro is exhausted, reviews go to Codex, not to Kiro; the reasoning is in [Review by risk](#review-by-risk).

## Fallback

- Workers always start in antigravity, with the model from the table (Neon Medium by default). Check `agy models` if a model name is in doubt; models leaving Antigravity (see [Rules](#rules)) are never picked.
- Code, writing and mechanical workers fall back in this order when the one above refuses for quota: **antigravity gemini-4-neon-medium → kiro (Claude Sonnet 5.5) → codex → claude sonnet**. Kiro runs its configured default model (Claude Sonnet 5.5); check its quota state before declaring it out (see [Kiro](#kiro)). Note the move on the item so the next worker returns to agy once the quota resets.
- Trivial search falls back from antigravity Hydrogen Low to claude haiku when agy is out of quota.
- Reviews stay on claude sonnet (opus for large PRs). When Claude Pro is exhausted, reviews fall back to Codex (`gpt-6.2-sol`), not to Kiro — see [Review by risk](#review-by-risk) for why.
- For other worker tasks when agy, Kiro and Claude Pro are all out of quota, fall back to OpenAI Codex (`codex`, `gpt-6.2-sol`; `gpt-6.2-astra` for hard bugs) on ChatGPT Plus. Codex is fallback-only, and the Plus trial started 2026-11-27 (renews paid around 2026-12-27 unless cancelled). Orca launches Codex with the default model from `codex/config.toml`, which `./install.ps1 -Components codex` merges into `~/.codex/config.toml`; pass `--model gpt-6.2-astra` for hard bugs.

## Review by risk

If a change fits several rows, use the highest risk.

| Risk | Change | Review |
|---|---|---|
| Low | Docs, text, config, or under ~50 lines with CI green | No reviewer worker: the bot reads the diff itself and merges |
| Normal | Other code | One read-only reviewer, claude sonnet, one round |
| High | Writes to production data, migrations, money, auth, or over ~300 lines | Full review: claude sonnet; opus for large PRs |

The reviewer must be a **different agent from the author**, not just a different model — a worker never reviews its own work (see [Rules](#rules)). So the author's agent decides the reviewer: a change written on Claude is reviewed on a different account or, if Claude Pro is out, on Codex; a change written on Kiro or antigravity is reviewed on claude sonnet, or on Codex when Claude Pro is out.

**Kiro is not a reviewer.** Two reasons. First, Kiro is already a worker in the fallback chain, so reviewing a Kiro-authored change on Kiro would be the same agent reviewing itself. Second, Orca launches every Kiro session with a fixed `--agent kiro` and cannot pass `--model`, so putting a review on Claude Opus 5.5 would mean changing Kiro's global default model — which every other Kiro worker running at the same time would pick up. A dedicated review agent with a pinned `model` is possible in Kiro's config, but Orca can't select it per task and a standing always-Opus (2.0x) Kiro agent isn't worth it for a fallback path. When Claude Pro is exhausted, reviews go to Codex instead.

For normal changes:

- The reviewer reads only `gh pr diff` and the files it touches.
- It does not re-run what CI already ran; it runs something only to reproduce a specific failure.
- Requested changes go back to the same author worker (`orca orchestration send`), and the re-review looks only at the fix diff.

## Kiro

- **Plan: Kiro Students** — 1,000 credits/month for 12 months, no overage and no rollover. The multipliers below are the Pro tier, which Students uses.
- **Budget: ~250 credits/week.** Spread the 1,000 across the month so a single week can't drain it; what isn't spent is lost at month end, not carried over.
- **Orca uses Kiro's configured default model (Claude Sonnet 5.5).** Orca launches Kiro with `--agent kiro` and cannot pass `--model`, so the model is whatever Kiro's settings hold, shared by every Kiro session at once. The installer sets it to Claude Sonnet 5.5 (1.3x). Don't flip the global default for one task: it changes the model under every other Kiro worker running. This is why Kiro is a worker but not a reviewer (see [Review by risk](#review-by-risk)).
- **Check quota state before claiming Kiro is out.** The 5-hour usage limits reset on their own, so a "limit reached" seen earlier may already be clear. Confirm the current state before falling back off Kiro or declaring it exhausted.

Credit multipliers (per unit of model usage; Students = Pro tier):

| Model | Multiplier |
|---|---|
| Auto | 1.0x (routes to Opus-class or better on paid tiers) |
| Claude Haiku 5.5 | 0.06x |
| Qwen3 Coder Next | 0.05x |
| GPT-5.6 Luna | 0.6x |
| Claude Sonnet 5.5 | 1.3x |
| Claude Opus 5.5 | 2.0x |
| GPT-5.6 Sol | 4.4x |

Fable models are Enterprise-only and not available on Students.

## Unattended workers

What each harness needs so an Orca worker runs with nobody at the keyboard. Verified on kiro-cli 3.7.1, Codex 0.172.0, agy 1.5.20 and Orca's bundled launch code.

| Agent | Set by `install.ps1` | Still needs a person |
|---|---|---|
| Kiro | `chat.disableTrustAllConfirmation = true` removes the trust-all-tools gate (Orca launches `kiro-cli chat --tui --trust-all-tools`) | The "Trust this workspace?" prompt. A trusted parent folder does not cover its children, so each new worktree asks once. `--trust-workspace` skips it per launch |
| Codex | `[tui] disable_paste_burst = true` in `~/.codex/config.toml`, so the Enter after a brief submits it instead of being folded into a paste | `executor` shows "Not logged in": run `codex mcp login executor` once |
| agy | `agentMode = auto` (the default) | The "Do you trust the contents of this project?" prompt. `trustedWorkspaces` matches the exact folder, not its children (google-antigravity/antigravity-cli#1704), so adding `D:\Code` does nothing. `--settings '{"trustedWorkspaces":["<path>"]}'` trusts one launch |
| Claude Code | `permissions.defaultMode = auto` and `skipDangerousModePermissionPrompt = true` already in `claude/settings.json` | Nothing added; not re-tested |

- **Orca's launch arguments are not managed from here.** Both ways to add a flag live in `%APPDATA%\orca\orca-data.json`, which Orca rewrites while it runs, so an installer edit would be overwritten or race with it. `settings.agentDefaultArgs.kiro` (Settings > Agents > Kiro > Arguments) is the right field for `--trust-all-tools --trust-workspace`: it keeps Orca's own launch handling. `settings.agentCmdOverrides.kiro` replaces the whole `kiro-cli chat --tui` command and turns off Orca's structured chat for Kiro, so don't use it. The same field takes agy's `--settings` JSON.
- **Executor MCP** is registered in all four harnesses by the installer (`executor` at `https://mcp.executor.sh/mcp`), so no agent lacks it. Each one still needs its own OAuth login after a fresh install (`/mcp` in Claude Code, agy and Kiro; `codex mcp login executor` in Codex), and Codex is the one not logged in today.
- **Trade-off of the Codex key.** Orca itself passes `-c disable_paste_burst=true` only off Windows, because Codex on Windows reads console input records and relies on the burst for pastes. The key is global, so a multi-line paste by hand into Codex on Windows may submit at its first newline. If that bites, remove the key; Orca retries the Enter after 1.2 s on its own.
## Rules

- One worker per task; whether its change gets a separate read-only reviewer follows [Review by risk](#review-by-risk). A worker never reviews its own work, and the reviewer is a different agent from the author (not just a different model): Gemini and Kiro write, Claude verifies, and Codex verifies when Claude Pro is out.
- Never verify inside agy Orchestrator mode: it drops verifier subagents to Hydrogen (reported for agy 1.5.13, https://discuss.ai.google.dev/t/203336).
- Gemini 4 Argon, Gemini 3.8 Flash, GPT-OSS-120b and Claude 4.6 leave Antigravity on 2026-11-30. Don't use them.
