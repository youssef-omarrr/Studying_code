# AI coding agents + static code analysis for safer code

**Source:** [AI Coding Agents + Static Code Analysis for Safer Code](https://www.youtube.com/watch?v=nTD5HuRoBHQ) by IBM Developer (10:52), presented by Sam Anthony, Data Scientist at IBM.

## 🎧 Voice summary

<audio controls src="assets/voice-summary.mp3"></audio>
[Listen to the voice summary](assets/voice-summary.mp3)

The player works in the VS Code / Obsidian preview, and the link works everywhere else.

## The big idea

Broken code is **loud**. It crashes, tests fail, and you know there is a problem.

The real danger is code that **works**: the endpoint returns 200, the tests are green, the pull request gets approved. Hidden inside it may be a security hole, a logic error, a slow spot, or an edge case that only shows up months later in production, with real users.

**Static code analysis** is built to find exactly that kind of problem. It reads your source code **without running it**, and looks for bugs, security holes, slow code, and code that is hard to maintain.

The video compares it to a writer who proofreads and runs spell check before publishing. Programmers need the same kind of check on every commit, so problems get caught the moment they are added.

> **Tests** tell you what happens on the paths you ran.
> **Static analysis** helps you reason about all the other paths you didn't run.

---

## The demo app

The demo is a small **event management** app (the Events API). It was read-only, and the task was to add a **sign-up** feature so people can register for events.

On the `attendee-signup` branch the feature looks finished and ready for a pull request:

- A person can sign up for an event.
- If the event is full, they go on a **waitlist**.
- There is a **roster** view that lists everyone attending, plus a **search** box to find an attendee.

![The demo repo: a small Events API in Python (video 02:06)](assets/01-events-api-demo-repo.jpg)
*Video 02:06: the demo project, an Events API built with Python, FastAPI, and SQLite.*

![The "Attendee Signup" pull request looks ready to merge (video 02:13)](assets/02-attendee-signup-pull-request.jpg)
*Video 02:13: pull request #1, "Attendee Signup". GitHub says it can be merged cleanly, but that says nothing about hidden problems.*

![The changes in the signup feature (video 02:21)](assets/03-signup-feature-diff.jpg)
*Video 02:21: the diff adds sign-up, waitlist, roster, and search. It all looks fine.*

Looking good, running, and passing tests only proves the feature works **under the conditions you tried**. It does not prove it is ready to ship. Manual checking is also biased and doesn't scale.

### Agents can write the tests too

The presenter uses an agentic coding IDE (**IBM Bob**) to create automated tests for the repo. The agent picks out the key behaviors and writes unit tests and integration tests. Testing happens inside development, not in production and not later by a QA team.

Her point: this was never impossible without agents. What changed is that creating and keeping tests now costs much **less time and effort**.

---

## Step 1: Ask the agent for a review

A review can be as simple as asking *"Do an in-depth review of my code"* or *"Analyze this function for a specific security risk."* Some agentic IDEs have a command that scans the important code and lists findings. Here she opens a new task and runs `/review`. Under the hood, the agent scans the **diff** (the changed code) for possible flaws.

![Typing /review in IBM Bob (video 03:42)](assets/04-slash-review-command.jpg)
*Video 03:42: the `/review` command, which asks the agent to review the code changes.*

### What the review found

![The code review summary: 3 critical errors and 4 warnings (video 04:22)](assets/05-review-summary-findings.jpg)
*Video 04:22: the Code Review Summary lists every finding with its file, lines, and a short explanation.*

| # | Level | File | Finding | In plain words |
|---|---|---|---|---|
| 1 | Critical | `app/routes/attendees.py` | SQL injection in `search_attendees` | What the user types in the search box is pasted straight into the database query. |
| 2 | Critical | `app/routes/attendees.py` | Missing 404 check for the event in `sign_up` | If the event doesn't exist, the code crashes with a 500 error instead of saying "not found". |
| 3 | Critical | `app/routes/attendees.py` | `get_roster` ignores `event_id` | The roster returns attendees of **all** events, and the full global roster, whatever the URL says. |
| 4 | Warning | `app/routes/attendees.py` | Redundant and unreachable validation checks in `sign_up` | Pydantic already checks the input, so the hand-written checks are extra and never run. |
| 5 | Warning | `app/routes/attendees.py` | N+1 query pattern in `get_roster` | One query to get the events, then one more query for each event. Slow as data grows. |
| 6 | Warning | `tests/test_events.py` | `test_signup_waitlist` doesn't check the waitlist | The test only checks the status 201, never that the second person really landed on the waitlist. |
| 7 | Warning | `app/database.py` | No unique constraint on `(event_id, email)` | The same email can sign up for the same event many times, which inflates the count and pushes real people onto the waitlist. |

The presenter sums it up as **three high-severity findings** (SQL injection in attendee search, missing error handling in the sign-up flow, and a roster bug that exposes data it shouldn't), plus lower but still meaningful ones about performance, maintainability, test gaps, and missing protection against duplicates.

The agent didn't look for just one kind of error. The findings come from different kinds of static analysis:

- **Tracing how data moves** through the app (data flow).
- **Checking possible paths** the code can take.
- **Spotting risky patterns** in how something is written.
- **Spotting needless complexity.**

She asks: *how many of these would you have noticed in a real pull request?* Static analysis is like another reviewer that looks at the code from many angles. It found every issue they planted on purpose, plus extra ones they hadn't planned. And it doesn't only find security holes: it finds **places where the code does something different from what it seems to do**.

---

## Step 2: Dig into a finding, starting with SQL injection

She selects the attendees file and asks: *"Explain the SQL injection vulnerability."*

![The SQL injection finding in search_attendees (video 05:40)](assets/06-sql-injection-finding.jpg)
*Video 05:40: the finding points at line 84, where the search text is glued into the SQL with an f-string.*

The problem code, as shown on screen:

```python
query = f"SELECT * FROM attendees WHERE event_id = {event_id} AND name LIKE '%{name}%'"
db.execute(query).fetchall()
```

Whatever the user types becomes **part of the SQL command itself**. The agent traces the search value from the moment it enters the app to where it hits the database. That is **data flow analysis**.

![The agent explains the SQL injection and suggests a parameterized query (video 06:06)](assets/07-sql-injection-explained-and-fix.jpg)
*Video 06:06: the agent shows a crafted search value, explains the harm, and recommends a parameterized query, where the database never reads the value as SQL.*

What the agent did:

- Explained **what went wrong**.
- Explained **how an attacker could cause serious harm**.
- Searched the rest of the repo to check whether **other endpoints** have the same problem.
- Explained the **easy fix**: use a **parameterized query**, where the value is passed separately and the database never treats it as part of the command.

The scary part: this endpoint **runs perfectly fine**. It doesn't crash and doesn't return an error. Static analysis found it **without** sending any malicious input, just by following the data.

---

## Step 3: A performance finding, the N+1 query

Not every finding is as serious. Next she asks: *"Tell me about the N+1 query pattern in @attendees.py"*.

![The N+1 query finding in get_roster (video 06:52)](assets/08-n-plus-1-query-finding.jpg)
*Video 06:52: the `get_roster` code fetches all events, then runs a separate attendees query inside the loop.*

![The agent explains the N+1 pattern and the fix (video 07:22)](assets/09-n-plus-1-explained-and-fix.jpg)
*Video 07:22: the agent breaks down the N+1 pattern and suggests replacing the many queries with a single JOIN.*

In plain words:

1. One query gets the list of events.
2. Then, for **each** event, another query gets that event's attendees.

For 100 events, that is **101 database queries**. The work grows with the size of the data.

This is **pattern analysis**: the agent recognized a known coding pattern and linked it to scaling problems. It isn't a crash and isn't a security hole, just slow code, found early before it becomes a bottleneck in production.

---

## Step 4: A maintainability finding, and letting the agent fix it

Code can work, be safe, and be fast, and still be **over-complicated**. She clicks the logic-check finding for sign-up: checking whether an email is valid doesn't need that many lines and complex conditions.

![The redundant validation checks in sign_up (video 08:12)](assets/10-redundant-validation-finding.jpg)
*Video 08:12: the long chain of hand-written checks in `sign_up`, which Pydantic already does.*

She clicks **"Fix with Bob"** (or, if your IDE has no such button, just types the request). The key point: she didn't ask the agent to **guess** what was wrong. She gave it a **specific finding** from the analysis, so the fix is focused.

![The agent's fix as a diff, waiting for a human to approve (video 08:40)](assets/11-agent-fix-diff-awaiting-approval.jpg)
*Video 08:40: the diff removes the manual checks (red, left) and the agent waits for approval: "Approve once", "Approve edit tools for task", or "Reject".*

The fix: instead of the big block of checks, use the ready-made **`EmailStr`** type from **Pydantic**, so the code stops reinventing the wheel.

### The review loop to remember

> Static code analysis **brings the issues to the surface**, the agent **fixes** them, and a **human approves** the change. Then **repeat**.

```mermaid
flowchart LR
  A[Write or change code] --> B[Static analysis finds issues]
  B --> C[Agent explains and fixes a specific finding]
  C --> D[Human reviews and approves]
  D --> A
```

---

## Code review best practices from the video

1. **Combine automatic static analysis with manual review.** Agents are good at spotting patterns and logic errors. Humans check **intent**: is the code doing what was actually wanted?
2. **Set up exclusions.** Not every finding is equally urgent. Mark known, accepted trade-offs so you can focus on what matters.
3. **Run static analysis on every commit.** This is "shift left": catch problems the moment they are added, not later down the line. The earlier a problem is found, the cheaper it is to fix.

AI tools write code faster, so we need automatic reviewers that keep up. Static analysis is **not a slowdown**. It is what makes shipping fast code **safe**.

Some of the issues shown might never appear in a normal test run, and some not until production. So testing and static analysis **work together**:

> **Tests tell us what happened. Static analysis helps us reason about what could happen.**

Her challenge: run static analysis on a codebase you know, and see what surprising thing it finds.

---

## Crash course: static code analysis in plain words

### Static vs dynamic

| | Static analysis | Dynamic analysis (tests, running the app) |
|---|---|---|
| Runs the code? | No, it only reads it | Yes |
| Sees | All paths in the code, even ones no test runs | Only the paths that actually ran |
| Finds | Security holes, risky patterns, slow patterns, messy code | Wrong results, crashes, broken behavior |
| Limit | Can raise false alarms | Can miss paths nobody tested |

### Common kinds of static analysis (as the video describes them)

- **Data flow analysis:** follow a piece of data from where it enters (like user input) to where it is used (like a database query). This is how SQL injection is found.
- **Path analysis:** look at the different ways the code can run, e.g. "what if the event doesn't exist?"
- **Pattern analysis:** recognize known bad or slow patterns, like N+1 queries.
- **Complexity checks:** spot code that is more complicated than it needs to be.

### Words from the video

- **Static code analysis:** checking code by reading it, without running it.
- **Finding:** one problem the analysis reports, with a file, line numbers, and a severity.
- **Severity:** how serious a finding is (here: critical / warning).
- **Diff:** the lines that changed, e.g. in a pull request.
- **SQL injection:** user input ends up inside a SQL command and can change what it does.
- **Parameterized query:** the SQL and the values are sent separately, so values can't become SQL.
- **N+1 query:** 1 query for a list, plus 1 more query for each item in it.
- **Shift left:** move checks earlier in development, closer to when code is written.
- **Agentic coding IDE:** a code editor with an AI agent that can read, review, and edit code (here, IBM Bob).

### Where to run it

- **In the editor**, while you write (as in the video, with `/review`).
- **On every commit or pull request**, in CI, so nothing slips through.
- Classic static analysis tools (linters, security scanners) do a similar job with fixed rules. The video's twist is adding an AI agent that explains findings and proposes fixes.

### Cheat sheet

| Do this | Why |
|---|---|
| Don't trust "it works and tests are green" | Hidden problems don't fail loudly |
| Run a review (`/review` or "Do an in-depth review of my code") on every change | Catch issues when they are added |
| Ask the agent to explain a specific finding | Understand the cause, the risk, and the fix |
| Give the agent the exact finding before asking for a fix | Focused fix, not a guess |
| Always approve changes yourself | A human checks intent |
| Mark accepted trade-offs as excluded | Stay focused on what matters |
| Keep tests **and** static analysis | Tests: what happened. Analysis: what could happen |

**Remember:** analyze → understand → fix with the agent → human approves → repeat, on every commit.
