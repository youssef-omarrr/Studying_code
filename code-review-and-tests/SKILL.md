---
name: code-review-and-tests
description: Run a team of subagents that read the per-feature prompt log (what the user asked for) as the spec, write node --test unit tests, do a static review (intent mismatch, logic, security, performance, maintainability, dependencies), merge everything into one ranked findings list, and then fix one finding per fixer after a human approves. Use when asked to "review this code", "audit this repo", "find bugs", "add tests", or "fix the findings" in a Node.js / JavaScript / TypeScript project.
---

# Code review + tests (multi-agent)

Code that works can still hide bugs. Tests show what happened on the paths we ran. Static review helps us think about the paths we did not run. This skill uses both, then fixes problems one at a time, with a human approving each fix.

You are the **orchestrator**. You don't review or fix code yourself. You start the subagents, pass them context, and stop at the approval gate.

## Which folder: `.cursor/` or `.claude/`

The tool you run in decides, always. In this skill, `<tool-dir>` means:

- **Cursor** (also Grok Build's Cursor setup): `.cursor/` → prompts in `.cursor/prompts/`, hook in `.cursor/hooks/`, skill in `.cursor/skills/`, agents in `.cursor/agents/`, rule in `.cursor/rules/`.
- **Claude Code**: `.claude/` → prompts in `.claude/prompts/`, hook in `.claude/hooks/`, skill in `.claude/skills/`, agents in `.claude/agents/`, rule in `CLAUDE.md`.

Each hook config passes `--tool cursor` or `--tool claude`, so the hook only ever writes to its own tool's folder. The two logs are separate; never read or write the other tool's folder. Both `.cursor/prompts/` and `.claude/prompts/` go in `.gitignore`.

## The prompt log (the spec)

A hook saves every user prompt into one file per feature: `<tool-dir>/prompts/<feature>.md`, with `_index.json` naming the `active` feature and a one-line `description` of each feature. The folder is in `.gitignore` and is never committed. Reviewers use it to judge logic against what the user actually asked for.

- **Capture (code):** `hooks/log-prompt.mjs` runs on every prompt (Cursor `beforeSubmitPrompt`, Claude Code `UserPromptSubmit`). It is plain Node with no AI: it adds the prompt to the **active** feature with the next id (`P-001`, `P-002`, ... unique across the whole folder), skips a double-fire, and never blocks or changes the prompt.
- **Pick the feature (agent, by meaning):** at the start of each turn, the always-on rule (`rules/prompt-log.mdc` / `rules/CLAUDE.prompt-log.md`) has the agent compare the prompt with the active feature and with each feature's description. Same feature, small talk, or a question about the tool → leave it. Going back to an earlier feature → `node <tool-dir>/hooks/log-prompt.mjs --tool <tool> --switch "<slug>" --move-last`. New feature → the same with a new name plus `--describe "<one line>"`, and `--carry-over` only when the earlier feature's context still applies. The agent asks the user only when it is truly unclear. There is no keyword to type. In Claude Code the hook also hands the agent a short note with the new id, the feature list and the exact command; Cursor can't take that note, so there the agent reads `_index.json`.
- **Manual override:** you can run the same `--switch` command yourself, and `--status` to see the index.
- **Compact (code):** past ~300 lines or ~20 KB, the hook moves old entries to `archive/<feature>-<n>.md`, keeps the last 8, and sets `needs-summary: true`. The agent then folds the archived rules, edge cases and decisions into **Requirements & decisions so far**.

File format: `templates/prompt-log.template.md`.

## The team

| Agent | File | Job | Edits app code? |
|---|---|---|---|
| test-writer | `agents/test-writer.md` | Writes `node --test` tests in `tests/`, runs them, reports failures | No |
| static-reviewer | `agents/static-reviewer.md` | Reads the code without running it, checks dependencies | No |
| findings-lister | `agents/findings-lister.md` | Merges both reports into one ranked list | No |
| fixer | `agents/fixer.md` | Fixes exactly ONE finding | Yes, only the files the finding lists |

The `tools:` line in each agent file limits tools in Claude Code. Cursor ignores it (Cursor only has `readonly`, which would also stop the agents writing their reports), so in Cursor "don't edit app code" is an instruction, not a hard limit.

## Flow

```mermaid
flowchart TD
    P[(.cursor or .claude/prompts/feature.md<br/>saved by hook on every prompt)] -.spec.-> B
    A[User: review this code] --> B[Orchestrator: find scope + active feature]
    B -->|needs-summary?| S[Summarize archive first]
    S --> B
    B --> C[test-writer]
    B --> D[static-reviewer]
    P -.spec.-> C
    P -.spec.-> D
    C -->|reports/tests.json| E[findings-lister]
    D -->|reports/static-review.json| E
    E -->|FINDINGS.md + findings.json| V[check-findings.mjs]
    V -->|problems| E
    V -->|OK| G{Human reviews FINDINGS.md}
    G -->|approves F-001, F-003...| H[Plan batches: depends_on + same-file rule]
    G -->|wont-fix| W[Mark wont-fix]
    H --> I1[fixer F-001]
    P -.spec_reference.-> I1
    H --> I2[fixer F-003]
    I1 -->|diff| J{Human approves each diff}
    I2 -->|diff| J
    J -->|yes: merge, status fixed| K[Re-run node --test + summary]
    J -->|no: discard, status open| G
```

## Steps

1. **Scope.** If the user names files, a PR, or a branch, use those (`git diff <base>...HEAD` for a branch). Otherwise use the whole repo. Note the Node version (`node --version`), module type (`"type"` in `package.json`), whether it is TypeScript, and the test command the project already uses (`"test"` script, existing `test/` or `tests/` folder).
   - **No `package.json`:** tell the subagents; dependency checks are skipped and tests use `.mjs` files.
   - **No git repo:** say so. Fixers then run one at a time in this folder (no worktrees), and you show before/after snippets instead of `git diff`.
   - **The skill's own files** (templates, scripts) are in `<tool-dir>/skills/code-review-and-tests/`. Call this `<skill>` below and give the full paths to subagents, because they don't run from the skill folder.
2. **Find the spec.** Read `<tool-dir>/prompts/_index.json` and take the active feature's file. If the user asks to review a different feature, use that feature's file instead (match by its description). If it has `needs-summary: true` or `needs-carryover: true`, do that first (see `rules/prompt-log.mdc`) so the subagents get a clean summary. If there is no prompt log, carry on and tell the user the review has no stated spec.
3. **Run test-writer and static-reviewer in parallel.** Give each one the scope, the project facts from step 1, and the prompt log path from step 2. They don't depend on each other.
4. **Run findings-lister** after both finish. If one report is missing, run it on the one that exists and say so.
   Then check its output: `node <skill>/scripts/check-findings.mjs findings.json`. If it prints problems, send them back to findings-lister to fix. Don't show the list to the human until it passes.
5. **Stop. Show the human `FINDINGS.md`.** Ask which findings to fix and which are `wont-fix`. Do not start any fixer before this answer.
6. **Plan fixer batches** for the approved findings (see rules below). Set `wont-fix` on the ones the human declined.
7. **Launch one fixer per finding.** Pass the finding id, the full path to `findings.json`, and (in parallel mode) the worktree folder plus the full path of `reports/fixes/` in the main checkout. Show each fixer's diff to the human and wait for approval.
   - **Approved:** commit it on the fix branch, merge (see rules below), and set the finding to `fixed` in `findings.json`.
   - **Rejected:** throw the change away (`git checkout -- .` in that worktree, or remove the worktree and branch) and set the finding back to `open` (or `wont-fix` if the human says so).
8. **Finish.** Run `node --test` on everything and give a short summary: fixed, still open, wont-fix, and test results before vs after.
   - Tests for `wont-fix` findings still fail on purpose. Ask the human whether to keep them failing or mark them `{ todo: 'F-004 wont-fix' }` so CI stays green. Never delete them.
   - To check the fixes, run the whole flow again (step 3 onward). The old reports are stale after fixes, so test-writer and static-reviewer write new ones, and findings-lister keeps the old ids and statuses (see `agents/findings-lister.md`).

## Rules for running fixers in parallel

- **depends_on first.** A finding waits until every id in its `depends_on` list is `fixed`.
- **Same file = one after another.** If two findings share any file in `files_allowed`, run them in sequence (higher severity first).
- **Independent findings can run in parallel.** Give each fixer its own git worktree. A worktree only has **committed** files, so first ask the human to commit the new `tests/` files on a review branch (not main), then branch every worktree from it:
  ```bash
  git switch -c review/<feature>          # once, after the human says OK
  git add tests && git commit -m "Add tests from code review"
  git worktree add ../fix-F-001 -b fix/F-001 review/<feature>
  ```
  The prompts folder, `findings.json` and `reports/` are not committed, so they are **not** in the worktree. That is why the fixer gets full paths to them in the main checkout.
  After the diff is approved: commit in the worktree, then in the main checkout run `git merge fix/F-001` (on `review/<feature>`), `git worktree remove ../fix-F-001` and `git branch -d fix/F-001`. If the merge conflicts, stop and ask the human.
- **A finding with `depends_on` starts only after its dependencies are merged**, and its worktree is created from the branch that has them.
- **One writer for findings.json.** In parallel mode, fixers write their result to `reports/fixes/<id>.json` and do not edit `findings.json`. You (the orchestrator) copy each result's status into `findings.json` after merging. When a single fixer runs alone in the main checkout, it may update its own entry in `findings.json` directly.
- If unsure whether two findings overlap, run them in sequence.

## Shared file layout

```text
<project>/
  .cursor/                  Cursor only (Claude Code: .claude/, see below)
    hooks.json              hook config: beforeSubmitPrompt -> node .cursor/hooks/log-prompt.mjs --tool cursor
    hooks/log-prompt.mjs    saves each prompt; --switch / --describe / --status commands
    rules/prompt-log.mdc    always-on rule: pick the feature by meaning, read/summarize the log
    skills/code-review-and-tests/   SKILL.md, scripts/, templates/
    agents/                 test-writer.md, static-reviewer.md, findings-lister.md, fixer.md
    prompts/                GITIGNORED, never committed
      _index.json           active feature, lastId, each feature's file, description, status, updated
      <feature>.md          carry-over, requirements summary, prompt log
      archive/<feature>-1.md  old prompts moved out by compaction
  .claude/                  Claude Code only: same as .cursor/, except
    settings.json           hook config: UserPromptSubmit -> node .../.claude/hooks/log-prompt.mjs --tool claude
                            (no rules/ folder: the rule is pasted into CLAUDE.md)
  CLAUDE.md                 Claude Code only: includes rules/CLAUDE.prompt-log.md
  tests/                    test-writer: *.test.js files (node --test); uses test/ instead if the project already has it
  reports/
    tests.json              test-writer: results + failing tests
    static-review.json      static-reviewer: findings + tool output
    fixes/F-001.json        fixer: result of one fix (parallel mode, written to the main checkout)
  FINDINGS.md               findings-lister: human-readable table
  findings.json             findings-lister: machine-readable list (schema below)
```

## findings.json schema

The full JSON Schema is in `templates/findings.schema.json`, and `scripts/check-findings.mjs` checks a file against the same rules with no installs (plus: ids exist in `depends_on`, no loops, summary counts match). Short version:

```json
{
  "generated_at": "2026-12-29T15:00:00Z",
  "project": "my-app",
  "summary": { "critical": 0, "high": 1, "medium": 0, "low": 0 },
  "findings": [
    {
      "id": "F-001",
      "title": "getExcuse skips the first item (off-by-one)",
      "severity": "high",
      "category": "logic",
      "file": "src/excuses.js",
      "line": 7,
      "explanation": "Arrays start at 0, but the code reads index + 1.",
      "spec_reference": { "file": ".cursor/prompts/excuse-picker.md", "entry": "P-001", "quote": "getExcuse(i) returns excuses[i]" },
      "evidence": [
        { "type": "test", "source": "tests/excuses.test.js > getExcuse(0) returns the first excuse", "detail": "expected 'My dog ate my code', got 'Traffic was bad'" },
        { "type": "code", "source": "src/excuses.js:7", "detail": "return excuses[index + 1];" }
      ],
      "suggested_fix": "Return excuses[index].",
      "acceptance_check": { "tests": ["tests/excuses.test.js"], "commands": ["node --test"] },
      "files_allowed": ["src/excuses.js", "tests/excuses.test.js"],
      "depends_on": [],
      "status": "open",
      "sources": ["test-writer", "static-reviewer"]
    }
  ]
}
```

`spec_reference` points at the prompt entry (the example is from Cursor; in Claude Code the file is under `.claude/prompts/`) that defines the intended behavior. It is required when `category` is `intent-mismatch` (code does something different from what the user asked).

Severity: **critical** (security hole or data loss, fix before deploy), **high** (wrong results or crashes), **medium** (slow, fragile, or risky dependency), **low** (style, cleanup, info).

Status: `open` → `in-progress` → `fixed` (only after the human approves the diff), or `wont-fix` (human decided). A rejected fix goes back to `open`.

Category `test` is for a failing test that no static finding explains and whose right behavior is unclear (test-writer label `unsure`).

`files_allowed` always includes the test file the fixer may add or change (for example `tests/excuses.test.js`), except for dependency findings (`package.json`, lockfile).

## Ground rules for every agent

- Only the fixer edits app code, and only for one finding.
- Use only your own tool's folder (`.cursor/` in Cursor, `.claude/` in Claude Code).
- Read the prompt log before judging logic. Never edit old prompt entries, and never commit the prompts folder.
- Never weaken a test to make it pass.
- Never install packages, push, or deploy without asking the human first.
- Keep explanations plain and short.
