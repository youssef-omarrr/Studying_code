<!-- Paste into your project's CLAUDE.md (Claude Code). Cursor uses rules/prompt-log.mdc instead. -->

# Prompt log

You are running in Claude Code, so everything for this skill lives in `.claude/`: prompts in `.claude/prompts/`, the hook in `.claude/hooks/`. Never read or write the other tool's folder. Cursor uses `.cursor/` with its own copy of this rule in `.cursor/rules/prompt-log.mdc`.

The user's prompts are saved per feature in `.claude/prompts/`. That log is the spec: what the code SHOULD do.

- `_index.json` → `active` is the current feature, `lastId` is the newest prompt id, and `features.<slug>` has `file`, `description` (one line) and `status`.
- Each feature file has: frontmatter, **Carry-over context**, **Requirements & decisions so far**, **Prompt log** (entries `### P-001 · <time> · <tool>`). P-ids are unique across the whole folder.
- The hook adds every prompt to the ACTIVE feature. It never guesses the topic. Choosing the right feature is your job.

## Start of every turn

1. **Pick the feature by meaning.** Compare the new prompt with the active feature's description and recent entries, and with each other feature's `description` in `_index.json`. The hook also adds a short note to your context: the new prompt's id, the active feature, the other features with their descriptions, and the exact command to run. Use it.
   - **Same feature, or no real feature** (small talk, a question about the tool or this log, a one-off ask like "what time is it"): do nothing. It stays in the active feature. If nothing is active yet, the hook already put it in `general` (or the git branch name).
   - **An earlier feature** (the user goes back to it, even with different words): `node .claude/hooks/log-prompt.mjs --tool claude --switch "<that slug>" --move-last`
   - **A new feature** (new goal, new screen or module, not a follow-up): `node .claude/hooks/log-prompt.mjs --tool claude --switch "<short name>" --move-last --describe "<one line: what it is>"`. Add `--carry-over` only if rules or decisions from the old feature still matter here (shared models, conventions). Otherwise leave it off.
   - `--move-last` moves the newest prompt into that feature and keeps its P-id. It refuses (and changes nothing) if that prompt is not the newest one.
   - **Don't ask the user.** Ask one short question only when it is truly unclear (for example it could equally be two features). When in doubt between "same feature" and "new feature", keep it in the same feature.
   - If the active feature's description is empty or just the first prompt copied, set a better one: `node .claude/hooks/log-prompt.mjs --tool claude --describe "<one line>"`.
2. **Read the active feature file** (summary + recent entries). Treat it as the spec. If the code or your plan disagrees with it, say so.
3. **No hook fired?** (The newest entry is not this prompt.) Append it yourself to the right feature: id = `lastId` + 1 (`P-` + 3 digits), local ISO time, prompt as a `> ` quote. Update `updated` in the frontmatter, and `lastId` + `updated` in `_index.json`. Create the folder, `_index.json` and the `.gitignore` lines if missing.
4. **`needs-summary: true`** → read the archive file named in the `TODO(agent)` line. Fold it into **Requirements & decisions so far**: rules, edge cases, acceptance criteria, decisions, each with its source id (P-012). Never drop a rule or edge case; drop chatter and repeats; when a later prompt changes a rule, keep only the new rule and note "(changed in P-020)". Delete the TODO line, set `needs-summary: false`. Do this quickly, before the main task.
5. **`needs-carryover: true`** → read the `carry-over-from` file. Write 3-8 bullets that still apply. If nothing applies, write `_None._` Set `needs-carryover: false`.

## Never

- Never commit, push, or paste these files anywhere else. Keep `.cursor/prompts/` and `.claude/prompts/` in `.gitignore`.
- Never edit old prompt entries. Only the summary, carry-over and description are yours. Move entries only with `--move-last`.
