# Models per role

Decided 2026-11-27. Pick the agent and model for a worker from this table.

| Role | Agent | Model |
|---|---|---|
| Bot Home Chat (Nix, Gea) | claude | opus (Claude Opus 5.5), medium effort |
| Scheduled reviews (Daily/Weekly) | claude | sonnet (Executor OAuth is stable there) |
| Code / writing / mechanical worker (default) | antigravity | gemini-4-neon-medium; then kiro (Claude Sonnet 5.5) → codex → claude sonnet |
| Large multi-file task | antigravity | Orchestrator (Neon) planner + Hydrogen executor, then review by risk |
| Verify / PR review (read-only, never pushes) | claude | per [Review by risk](#review-by-risk) |
| Hard bug / architecture | antigravity | gemini-4-carbon-high |
| Trivial search | antigravity | gemini-4-hydrogen-low |
| Claude Pro exhausted (reviews) | kiro | Claude Opus 5.5 |
| Antigravity and Claude Pro exhausted | codex | gpt-6.2-sol (ChatGPT Plus trial, renews ~2026-12-27; fallback only) |

## Load

- Neon Medium is the workhorse of the Antigravity subscription: send volume there. Use Hydrogen Low only for trivial search, Carbon High only for hard bugs and architecture.
- Spend Claude Pro only on the bots' Home Chat (opus), scheduled reviews (sonnet) and the reviews below.
- When Claude Pro is exhausted, reviews go to kiro with Claude Opus 5.5 (set Kiro's model to Claude Opus 5.5 for the review, then back to Claude Sonnet 5.5).

## Fallback

- Workers always start in antigravity, with the model from the table (Neon Medium by default). Check `agy models` if a model name is in doubt; models leaving Antigravity (see [Rules](#rules)) are never picked.
- Code, writing and mechanical workers fall back in this order when the one above refuses for quota: **antigravity gemini-4-neon-medium → kiro (Claude Sonnet 5.5) → codex → claude sonnet**. Kiro runs its configured default model (Claude Sonnet 5.5); check its quota state before declaring it out (see [Kiro](#kiro)). Note the move on the item so the next worker returns to agy once the quota resets.
- Reviews stay on claude sonnet (opus for large PRs). When Claude Pro is exhausted, reviews go to kiro with Claude Opus 5.5.
- For other worker tasks when agy, Kiro and Claude Pro are all out of quota, fall back to OpenAI Codex (`codex`, `gpt-6.2-sol`; `gpt-6.2-astra` for hard bugs) on ChatGPT Plus. Codex is fallback-only, and the Plus trial started 2026-11-27 (renews paid around 2026-12-27 unless cancelled). Orca launches Codex with the default model from `codex/config.toml`, which `./install.ps1 -Components codex` merges into `~/.codex/config.toml`; pass `--model gpt-6.2-astra` for hard bugs.

## Review by risk

If a change fits several rows, use the highest risk.

| Risk | Change | Review |
|---|---|---|
| Low | Docs, text, config, or under ~50 lines with CI green | No reviewer worker: the bot reads the diff itself and merges |
| Normal | Other code | One read-only reviewer, claude sonnet, one round |
| High | Writes to production data, migrations, money, auth, or over ~300 lines | Full review: claude sonnet; opus for large PRs |

When Claude Pro is exhausted, reviews move to kiro with Claude Opus 5.5 (not to a worker that could end up reviewing its own change; see [Rules](#rules)).

For normal changes:

- The reviewer reads only `gh pr diff` and the files it touches.
- It does not re-run what CI already ran; it runs something only to reproduce a specific failure.
- Requested changes go back to the same author worker (`orca orchestration send`), and the re-review looks only at the fix diff.

## Kiro

- **Plan: Kiro Students** — 1,000 credits/month for 12 months, no overage and no rollover. The multipliers below are the Pro tier, which Students uses.
- **Budget: ~250 credits/week.** Spread the 1,000 across the month so a single week can't drain it; what isn't spent is lost at month end, not carried over.
- **Orca uses Kiro's configured default model (Claude Sonnet 5.5).** Orca launches Kiro with `--agent kiro` and cannot pass `--model`, so the model is whatever Kiro's settings hold. The installer sets it to Claude Sonnet 5.5 (1.3x). To run a review on Claude Opus 5.5, change Kiro's model for that session, then set it back to Claude Sonnet 5.5.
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

## Rules

- One worker per task; whether its change gets a separate read-only reviewer follows [Review by risk](#review-by-risk). Gemini writes, Claude verifies; a worker never reviews its own work.
- Never verify inside agy Orchestrator mode: it drops verifier subagents to Hydrogen (reported for agy 1.5.13, https://discuss.ai.google.dev/t/203336).
- Gemini 4 Argon, Gemini 3.8 Flash, GPT-OSS-120b and Claude 4.6 leave Antigravity on 2026-11-30. Don't use them.
