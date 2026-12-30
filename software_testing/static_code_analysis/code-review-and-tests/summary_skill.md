# Summary: the code-review-and-tests skill

## 🎧 Listen

<audio controls src="assets/summary-voice.mp3"></audio>

If the player doesn't show, open [assets/summary-voice.mp3](assets/summary-voice.mp3).

---

## What it does

It's a small team of AI helpers that check a Node.js project for you:

1. It **remembers what you asked for.** Every prompt you send is saved in a notes file for the feature you're working on. That file is the "spec", the description of what the code should do.
2. A **test writer** turns your rules into small `node --test` tests.
3. A **static reviewer** reads the code without running it. It looks for logic mistakes, security holes, slow code, messy code, package problems, and "intent mismatches" (the code does something different from what you asked).
4. A **findings lister** joins both reports into one numbered list: F-001, F-002, and so on.
5. **You pick** what to fix.
6. A **fixer** fixes one problem at a time, and you approve each change.

Nothing in your code changes until you say yes.

## How it works, step by step

### Overall flow

```mermaid
flowchart TD
    A[You send a prompt] --> B[(Hook saves it in the active feature's notes file)]
    B --> C{Agent: which feature is this about?}
    C -->|same feature or small talk| D[Leave it where it is]
    C -->|another feature| E[Move it with --switch --move-last]
    D --> R[You: review this code and add tests]
    E --> R
    R --> T[Test writer: node --test tests]
    R --> S[Static reviewer: logic, security, speed, messy code, packages, intent]
    T --> L[Findings lister: F-001, F-002 ...]
    S --> L
    L --> V{Checker script: is the list valid?}
    V -->|no| L
    V -->|yes| H{You pick what to fix}
    H -->|skip| W[Marked wont-fix]
    H -->|fix| F[One fixer per finding]
    F --> J{You approve each change}
    J -->|no| H
    J -->|yes| K[Run all tests again + short summary]
```

### 1. Saving your prompts

- A small script, `log-prompt.mjs`, runs **every time you send a prompt**. It's plain Node with no AI and no API key, so it's fast and free.
- It adds the prompt to the **active feature's** file with a number like `P-007`. Numbers never repeat in the folder.
- It never blocks or changes your message, and it skips the same prompt if it fires twice.
- Cursor saves into `.cursor/prompts/`. Claude Code saves into `.claude/prompts/`. Each hook config passes `--tool cursor` or `--tool claude`, so each tool only ever writes to its own folder.
- The first time it runs, it adds `.cursor/prompts/` and `.claude/prompts/` to `.gitignore`, so your prompts are never committed.

### 2. Choosing the feature by meaning (no keyword)

The script can't understand meaning, so it always saves to the active feature first. Then, at the start of the turn, the **agent** reads the prompt and decides:

- **Same feature**, small talk, or a question about the tool: nothing happens.
- **An earlier feature** (you went back to it, even if you used different words): the agent runs `--switch "<that feature>" --move-last`.
- **A new feature**: the agent runs `--switch "<short name>" --move-last --describe "<one line>"`. It adds `--carry-over` only if rules from the old feature still matter.
- It only asks you when it truly can't tell.

To make matching easier, `_index.json` keeps a **one-line description** of every feature. In Claude Code the hook also hands the agent a short note each turn with the new number, the list of features, and the exact command to run. Cursor can't take that note, so in Cursor the agent reads `_index.json` itself.

```mermaid
flowchart TD
    P[You send a prompt] --> H[Hook: plain Node, no AI]
    H --> A[(Adds it to the ACTIVE feature as P-012)]
    A --> I[(_index.json: active feature, newest id, one-line description per feature)]
    A --> Q{Agent compares the prompt with each feature's description}
    Q -->|same feature, small talk, tool question| S[Stays where it is]
    Q -->|earlier feature| B["--switch 'login-page' --move-last"]
    Q -->|new feature| N["--switch 'checkout flow' --move-last --describe '...'"]
    Q -->|truly unclear| U[Ask you one short question]
    B --> M[(P-012 moves to that file, same number)]
    N --> M
    N -->|old context still matters| C[--carry-over: agent writes a short carry-over summary]
    M --> I
    A -->|file over 300 lines or 20 KB| Z[Old prompts go to archive/, last 8 stay]
    Z --> Y[Agent rewrites them as a short list of rules and decisions]
```

`--move-last` only moves the **newest** prompt. If that prompt isn't the newest one, it refuses and changes nothing. You can also run `--switch` yourself to override the agent, `--describe` to fix a description, and `--status` to see the index.

### 3. Tests and review, side by side

- The **test writer** reads your notes and writes tests for every rule you gave. If a test fails because the code is wrong, it leaves the test failing and marks it as a bug.
- The **static reviewer** reads the code without running it. It also runs `npm audit` and checks for unused or missing packages.
- Neither of them edits your app code.

### 4. One list of findings

The findings lister writes `FINDINGS.md` (easy to read) and `findings.json` (for the tools). Each finding has the problem, proof, a suggested fix, the files the fixer may touch, and, for intent mismatches, the exact prompt quote it breaks. Then `check-findings.mjs` checks that the list is filled in correctly. A broken list is sent back to be fixed.

### 5. You choose, then the fixers fix

```mermaid
flowchart TD
    A[You approve F-001, F-003, F-004] --> P{Plan the order}
    P -->|depends_on another finding| W[Wait until that one is fixed]
    P -->|shares a file with another| Q[Run one after another]
    P -->|independent| PAR[Run side by side]
    PAR --> WT1[Worktree fix/F-001: its own copy of the project]
    PAR --> WT2[Worktree fix/F-003]
    Q --> WT3[Worktree fix/F-004, after F-003]
    WT1 --> X[Fixer: add a test that proves the bug, make the smallest fix, run all tests]
    WT2 --> X
    WT3 --> X
    X --> D{You look at the change}
    D -->|approve| M[Merge into the review branch, status fixed]
    D -->|reject| R[Throw the change away, status open]
    M --> F[Run every test again + summary]
```

Each fixer gets **one** finding and may only touch the files listed for it. Fixers that work at the same time each get a **git worktree**, a separate copy of the project, so they can't step on each other.

## How the rules are enforced (honestly)

Some rules are real locks, done by code. Others are only instructions the AI is asked to follow.

| Real locks (code) | Instructions only (nothing physically stops the AI) |
|---|---|
| The hook runs on **every** prompt, so prompts are always saved | Waiting for your approval before fixing |
| `.gitignore` keeps both prompts folders out of git | One finding per fixer |
| `check-findings.mjs` + `findings.schema.json` reject a broken findings list (missing field, made-up severity, intent mismatch with no quote) | Only touching the files in `files_allowed` |
| The `tools:` list in each agent file limits what that agent can use, **in Claude Code** | Never weakening a test to make it pass |
| Git worktrees keep parallel fixers apart | Choosing the feature by meaning (the agent decides; the script only moves what it's told to) |
| `--move-last` only moves the newest prompt, and keeps its number | In Cursor, "don't edit app code", because **Cursor ignores the `tools:` list** |

## Why it's helpful

- **Tests** show what happens on the paths you tried. **Static review** covers the paths you didn't.
- **Your saved prompts** let the helpers check the code against what you actually wanted, not just whether it runs.
- **Feature by meaning** keeps each notes file small and on topic, without you typing any special words.
- **Small, tested, approved fixes** keep you in control while the boring checking is done for you.

## File layout: Cursor vs Claude Code

```text
my-project/
├── .cursor/                         ← used only when you run in Cursor (Grok Build)
│   ├── hooks.json                   runs: node .cursor/hooks/log-prompt.mjs --tool cursor
│   ├── hooks/log-prompt.mjs
│   ├── rules/prompt-log.mdc         always-on rule (feature by meaning, read the spec)
│   ├── skills/code-review-and-tests/
│   │   ├── SKILL.md
│   │   ├── scripts/check-findings.mjs
│   │   └── templates/
│   ├── agents/                      test-writer, static-reviewer, findings-lister, fixer
│   └── prompts/                     (gitignored)
│       ├── _index.json
│       ├── <feature>.md
│       └── archive/
├── .claude/                         ← used only when you run in Claude Code
│   ├── settings.json                runs: node .../.claude/hooks/log-prompt.mjs --tool claude
│   ├── hooks/log-prompt.mjs
│   ├── skills/code-review-and-tests/  (same as above)
│   ├── agents/                      (same four agents)
│   └── prompts/                     (gitignored)
├── CLAUDE.md                        Claude Code's copy of the always-on rule
├── tests/                           written by the test writer
├── reports/                         tests.json, static-review.json, fixes/
├── FINDINGS.md
└── findings.json
```
