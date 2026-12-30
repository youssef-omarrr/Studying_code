# code-review-and-tests

A small team of AI subagents that reads what you asked for (a saved prompt log per feature), reviews a Node.js project, writes tests, lists every problem in one place, and fixes them one at a time while you approve each fix.

| Agent | Does |
|---|---|
| test-writer | Turns the prompt log's rules and edge cases into `node --test` tests in `tests/`, reports failing ones |
| static-reviewer | Reads the code for intent mismatches (code ≠ what you asked), logic, security, speed, messy code, and dependency problems |
| findings-lister | Merges both into `FINDINGS.md` + `findings.json` |
| fixer | Fixes ONE finding, adds a regression test, shows the diff |

`SKILL.md` is the orchestrator that runs them in order. `hooks/log-prompt.mjs` saves every prompt you send into a per-feature file so the agents know what the code should do: `.cursor/prompts/<feature>.md` in Cursor, `.claude/prompts/<feature>.md` in Claude Code.

## Install

Copy the files into your project. Paths below are relative to the project root. Each tool uses only its own folder: Cursor (including Grok Build's Cursor setup) always uses `.cursor/`, Claude Code always uses `.claude/`.

**Cursor**
```text
.cursor/skills/code-review-and-tests/SKILL.md
.cursor/skills/code-review-and-tests/templates/
.cursor/skills/code-review-and-tests/scripts/
.cursor/agents/test-writer.md
.cursor/agents/static-reviewer.md
.cursor/agents/findings-lister.md
.cursor/agents/fixer.md
.cursor/hooks/log-prompt.mjs          <- from hooks/
.cursor/rules/prompt-log.mdc          <- from rules/
```
Then add the hook: copy `templates/hooks.cursor.json` to `.cursor/hooks.json`. If that file already exists, add the `beforeSubmitPrompt` entry to its `hooks` object instead.

**Claude Code**
```text
.claude/skills/code-review-and-tests/SKILL.md
.claude/skills/code-review-and-tests/templates/
.claude/skills/code-review-and-tests/scripts/
.claude/agents/test-writer.md
.claude/agents/static-reviewer.md
.claude/agents/findings-lister.md
.claude/agents/fixer.md
.claude/hooks/log-prompt.mjs          <- from hooks/
```
Then add the hook: merge `templates/claude-settings.hooks.json` into `.claude/settings.json` (the `UserPromptSubmit` entry goes under `hooks`). Paste `rules/CLAUDE.prompt-log.md` into your project's `CLAUDE.md`.

**Both:** the first prompt after install adds `.cursor/prompts/` and `.claude/prompts/` to `.gitignore` for you. To do it now, add those two lines yourself. Check with `git status`: the prompts folder must not show up.

Notes:
- The `tools:` line in each agent file limits what the agent can use in Claude Code. Cursor ignores that line, so there "never edit app code" is an instruction only.
- The agent files must sit directly in the `agents/` folder, not inside the skill folder, or they won't load as subagents.
- The hook needs Node on your `PATH` (same Node as `node --test`). It works on Windows, macOS and Linux.
- If you use both tools on one project, install both sets. Each keeps its own log (`.cursor/prompts/` and `.claude/prompts/`); they are not shared. If Cursor also runs your Claude Code hooks, the `--tool claude` hook sees it is inside Cursor and does nothing, so Cursor still writes only to `.cursor/`.
- Restart Cursor / Claude Code if the hook doesn't fire. Cursor: check the Hooks tab and Hooks output channel. Claude Code: run `/hooks`.

## Prompt log

- **Saved on every prompt** to `<tool-dir>/prompts/<feature>.md` (`.cursor` or `.claude`), with a time and an id (`P-001`, `P-002`, ...). Ids never repeat in the folder. `_index.json` says which feature is active and has a one-line description of each feature.
- **Feature by meaning, no keyword:** the hook always adds the prompt to the active feature. Then the agent (told by the always-on rule) checks what the prompt is about. A follow-up, small talk or a question about the tool stays where it is. If it belongs to an earlier feature, or starts a new one, the agent runs `node <tool-dir>/hooks/log-prompt.mjs --tool <cursor|claude> --switch "<name>" --move-last` (plus `--describe "<one line>"` for a new feature). That moves the prompt to the right file with the same id. A new file gets a carry-over summary from the previous feature only when that context still matters (`--carry-over`). The agent asks you only if it really can't tell.
- **By hand:** run the same `--switch` command yourself to override, `--describe "<one line>"` to fix a description, or `--status` to see the index.
- **First feature name:** your git branch name, or `general` on main/master. Small talk before any feature also lands there.
- **Too big** (over 300 lines or 20 KB): old prompts move to `archive/`, the last 8 stay, and the agent rewrites them as a short "Requirements & decisions so far" list, keeping every rule and edge case.
- Change the limits with environment variables `PROMPT_LOG_MAX_LINES`, `PROMPT_LOG_MAX_KB`, `PROMPT_LOG_KEEP`.

## Run

- Whole flow: *"Review this code and add tests"*, or */code-review-and-tests*.
- Just one agent: *"Use the test-writer subagent on src/excuses.js"*.
- Fix one problem: *"Use the fixer subagent on F-002"*.

The flow always stops after `FINDINGS.md` so you can choose what to fix. Each fix waits for your approval.

## Needs

Node 18+ (`node --test`), npm, and git (for parallel fixes in worktrees; without git, fixes run one at a time). `scripts/check-findings.mjs` checks `findings.json` with no installs. Tools like eslint, tsc, semgrep, and depcheck are used only if already installed.
