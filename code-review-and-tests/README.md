# code-review-and-tests

Repo: [github.com/youssef-omarrr/code-review-and-tests-skill](https://github.com/youssef-omarrr/code-review-and-tests-skill)

A small team of AI subagents that reads what you asked for (a saved prompt log per feature), reviews a Node.js project, writes tests, lists every problem in one place, and fixes them one at a time while you approve each fix.

| Agent | Does |
|---|---|
| test-writer | Turns the prompt log's rules and edge cases into `node --test` tests in `tests/`, reports failing ones |
| static-reviewer | Reads the code for intent mismatches (code ≠ what you asked), logic, security, speed, messy code, and dependency problems |
| findings-lister | Merges both into `FINDINGS.md` + `findings.json` |
| fixer | Fixes ONE finding, adds a regression test, shows the diff |

`SKILL.md` is the orchestrator that runs them in order. `hooks/log-prompt.mjs` saves every prompt you send into a per-feature file so the agents know what the code should do: `.cursor/prompts/<feature>.md` in Cursor, `.claude/prompts/<feature>.md` in Claude Code.

## Install

The skill is installed **per project**. Paths below are relative to the project root. Each tool uses only its own folder: Cursor and Grok Build always use `.cursor/`, Claude Code always uses `.claude/`.

You need Node 18 or newer on your `PATH`, and git (or a way to download a ZIP). Pick one of the three options.

### Option 1: Let the AI install it (easiest)

Copy this prompt into the Grok Build, Cursor or Claude Code chat:

```text
Install the "code-review-and-tests" skill into this project from https://github.com/youssef-omarrr/code-review-and-tests-skill

1. Clone the repo into a temp folder: git clone --depth 1 https://github.com/youssef-omarrr/code-review-and-tests-skill <temp-folder>. If git is not available, download https://github.com/youssef-omarrr/code-review-and-tests-skill/archive/refs/heads/main.zip and unzip it into a temp folder instead.
2. Detect which tool you are running in: Cursor or Grok Build -> .cursor/ ; Claude Code -> .claude/. If you cannot tell, ask me.
3. Run the installer from the temp folder against this project's root: install.sh on macOS/Linux, or install.ps1 in PowerShell on Windows, passing the project root and the tool (cursor, claude). If you cannot run it, copy the files by hand as listed in the README "Option 3: Manual" section.
4. If .cursor/hooks.json or .claude/settings.json already exists, merge the prompt-log hook into it. Never overwrite or drop existing hooks or settings.
5. Make sure .gitignore contains .cursor/prompts/ and .claude/prompts/ (add them only if missing).
6. Do not overwrite an existing agent file in .cursor/agents/ or .claude/agents/ that has different content; skip it and tell me.
7. Verify: list the installed files; run "node --check" on the installed log-prompt.mjs; run the hook once with sample input, e.g. echo '{"prompt":"install test","hook_event_name":"beforeSubmitPrompt"}' | node .cursor/hooks/log-prompt.mjs --tool cursor (for Claude Code: echo '{"prompt":"install test","hook_event_name":"UserPromptSubmit"}' | node .claude/hooks/log-prompt.mjs --tool claude); confirm <tool-dir>/prompts/ was created and does not appear in "git status".
8. Delete the temp folder, then report what you installed, what you merged, what you skipped, and the verification results. Remind me to restart the tool.
```

### Option 2: One command

Run these from the project root. They clone the repo to a temp folder, install into the current project, and delete the clone. The installer's first argument is the project folder (`.` = the current folder), the second is the tool: `cursor` (default, also for Grok Build), `claude`, or `both`.

**Windows (PowerShell)**
```powershell
# Cursor / Grok Build
$tmp = Join-Path $env:TEMP "crt-skill"; Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue; git clone --depth 1 https://github.com/youssef-omarrr/code-review-and-tests-skill.git $tmp; & "$tmp\install.ps1" . cursor; Remove-Item $tmp -Recurse -Force

# Claude Code
$tmp = Join-Path $env:TEMP "crt-skill"; Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue; git clone --depth 1 https://github.com/youssef-omarrr/code-review-and-tests-skill.git $tmp; & "$tmp\install.ps1" . claude; Remove-Item $tmp -Recurse -Force

# Both tools
$tmp = Join-Path $env:TEMP "crt-skill"; Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue; git clone --depth 1 https://github.com/youssef-omarrr/code-review-and-tests-skill.git $tmp; & "$tmp\install.ps1" . both; Remove-Item $tmp -Recurse -Force
```

**macOS / Linux (bash)**
```bash
# Cursor / Grok Build
rm -rf /tmp/crt && git clone --depth 1 https://github.com/youssef-omarrr/code-review-and-tests-skill.git /tmp/crt && bash /tmp/crt/install.sh . cursor && rm -rf /tmp/crt

# Claude Code
rm -rf /tmp/crt && git clone --depth 1 https://github.com/youssef-omarrr/code-review-and-tests-skill.git /tmp/crt && bash /tmp/crt/install.sh . claude && rm -rf /tmp/crt

# Both tools
rm -rf /tmp/crt && git clone --depth 1 https://github.com/youssef-omarrr/code-review-and-tests-skill.git /tmp/crt && bash /tmp/crt/install.sh . both && rm -rf /tmp/crt
```

**Keep a copy:** clone the repo once, then run its installer in each project. Run `git pull` in the clone to get updates.

```bash
git clone https://github.com/youssef-omarrr/code-review-and-tests-skill.git ~/code-review-and-tests-skill
# later, from a project root (macOS / Linux):
bash ~/code-review-and-tests-skill/install.sh . cursor
# Windows (PowerShell):
& "$HOME\code-review-and-tests-skill\install.ps1" . cursor
```

What the installer does:
- Checks that Node 18+ is available, and stops before changing anything if an existing `hooks.json` or `settings.json` is not valid JSON.
- Copies the skill, agents, hook and rule into the right folders (see Option 3).
- Adds the prompt-log hook to `.cursor/hooks.json` (Cursor / Grok Build) or `.claude/settings.json` (Claude Code). If the file already exists, the hook is merged in and your other hooks and settings stay.
- Claude Code only: adds the prompt-log rule to the project's `CLAUDE.md`, between two marker comments.
- Adds `.cursor/prompts/` and `.claude/prompts/` to `.gitignore`.
- Leaves an existing agent file alone if it has the same name but different content, and tells you. Use `-Force` / `--force` to overwrite it.
- Is safe to run again: nothing is duplicated.

### Option 3: Manual

Get the repo first (`git clone https://github.com/youssef-omarrr/code-review-and-tests-skill.git`, or download the ZIP), then copy these files from the repo into the project:

**Cursor / Grok Build**
```text
SKILL.md                    -> .cursor/skills/code-review-and-tests/SKILL.md
templates/                  -> .cursor/skills/code-review-and-tests/templates/
scripts/                    -> .cursor/skills/code-review-and-tests/scripts/
agents/test-writer.md       -> .cursor/agents/test-writer.md
agents/static-reviewer.md   -> .cursor/agents/static-reviewer.md
agents/findings-lister.md   -> .cursor/agents/findings-lister.md
agents/fixer.md             -> .cursor/agents/fixer.md
hooks/log-prompt.mjs        -> .cursor/hooks/log-prompt.mjs
rules/prompt-log.mdc        -> .cursor/rules/prompt-log.mdc
templates/hooks.cursor.json -> .cursor/hooks.json   (only if .cursor/hooks.json does not exist yet)
```
If `.cursor/hooks.json` already exists, add the `beforeSubmitPrompt` entry from `templates/hooks.cursor.json` to its `hooks` object instead of replacing the file.

**Claude Code**
```text
SKILL.md                    -> .claude/skills/code-review-and-tests/SKILL.md
templates/                  -> .claude/skills/code-review-and-tests/templates/
scripts/                    -> .claude/skills/code-review-and-tests/scripts/
agents/test-writer.md       -> .claude/agents/test-writer.md
agents/static-reviewer.md   -> .claude/agents/static-reviewer.md
agents/findings-lister.md   -> .claude/agents/findings-lister.md
agents/fixer.md             -> .claude/agents/fixer.md
hooks/log-prompt.mjs        -> .claude/hooks/log-prompt.mjs
```
Then merge the `UserPromptSubmit` entry from `templates/claude-settings.hooks.json` into `.claude/settings.json` (under `hooks`), and paste the contents of `rules/CLAUDE.prompt-log.md` into the project's `CLAUDE.md`.

**Both:** add these two lines to the project's `.gitignore`:
```text
.cursor/prompts/
.claude/prompts/
```

Notes:
- The `tools:` line in each agent file limits what the agent can use in Claude Code. Cursor ignores that line, so there "never edit app code" is an instruction only.
- The agent files must sit directly in the `agents/` folder, not inside the skill folder, or they won't load as subagents.
- The hook needs Node on your `PATH` (same Node as `node --test`). It works on Windows, macOS and Linux.
- If you use both tools on one project, install both sets (`both`). Each keeps its own log (`.cursor/prompts/` and `.claude/prompts/`); they are not shared. If Cursor also runs your Claude Code hooks, the `--tool claude` hook sees it is inside Cursor and does nothing, so Cursor still writes only to `.cursor/`.

### Check it works

1. Restart Cursor / Grok Build / Claude Code so it loads the new files.
2. Send any prompt.
3. Check that the prompts folder appeared: `.cursor/prompts/` in Cursor / Grok Build, `.claude/prompts/` in Claude Code.
4. Run `git status`: the prompts folder must not be listed.

If the folder does not appear, the hook did not fire. Cursor / Grok Build: check the Hooks tab and the Hooks output channel. Claude Code: run `/hooks`. Also check that `node --version` works in a terminal.

### Update

Re-run the one-command install from Option 2 (or the installer from a kept copy after `git pull`). This refreshes the skill files, the hook, the rule and the templates and scripts. An agent file that was changed locally is kept unless you add `--force` (macOS / Linux) or `-Force` (Windows); with that flag, changed agent files are overwritten too. Hook settings, `.gitignore` and the saved prompts are never reset.

### Uninstall

Delete these, depending on the tool:

- Cursor / Grok Build: `.cursor/skills/code-review-and-tests/`, the four agent files in `.cursor/agents/`, `.cursor/hooks/log-prompt.mjs`, `.cursor/rules/prompt-log.mdc`, and the `beforeSubmitPrompt` entry that runs `log-prompt.mjs` in `.cursor/hooks.json` (or the whole file if it has nothing else).
- Claude Code: `.claude/skills/code-review-and-tests/`, the four agent files in `.claude/agents/`, `.claude/hooks/log-prompt.mjs`, the `UserPromptSubmit` entry that runs `log-prompt.mjs` in `.claude/settings.json`, and the prompt-log block in `CLAUDE.md` (between the `code-review-and-tests:prompt-log` start and end markers).
- Optional: the saved prompts in `.cursor/prompts/` and `.claude/prompts/`, and their two lines in `.gitignore`.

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
