# GitHub Actions steps: CI/CD from push to live

**Source:** [Give Me 27 Minutes, I'll Make CI/CD Click Forever](https://www.youtube.com/watch?v=ySw7u7Zn_P4&t=320s) by Zachary Huang (27 min). The slide below is from about 26:15.

## 🎧 Voice summary

<audio controls src="assets/voice-summary.mp3"></audio>
[Listen to the voice summary](assets/voice-summary.mp3)

The player works in the VS Code / Obsidian preview, and the link works everywhere else.

![CI/CD · from push to live](assets/image.png)

## The big idea

**CI/CD** = Continuous Integration + Continuous Deployment.

- **CI:** a computer runs your tests on every change you push, so nobody has to remember to test.
- **CD:** only the changes that passed the tests go live.

In the video, Sam builds a tiny site, **Excuse-O-Matic 3000**. One click shows a random excuse. One night he "tidies up" one line and pushes it straight to the live site. The next morning the button says **"No excuse found"**. CI/CD exists to catch bugs like that *before* users see them.

The bug: Sam wrote `excuses[index + 1]`, but JavaScript lists start at **0**. So index 0 gave the *second* excuse, and index 2 asked for a fourth excuse that doesn't exist. Sam had clicked once, got a real excuse, and thought it was fine. Clicking around only checks what you happen to see.

---

## The 5 steps

### 1. Unit tests: code that checks your code

A **unit test** checks one function on its own. Every test has the same shape: a **name**, some **code to run**, and an **assertion** (what the answer must be).

`excuse.test.js` (Node has a test runner built in, so nothing to install):

```js
const test = require("node:test");
const assert = require("node:assert");
const { getExcuse } = require("./excuse.js");

test("returns the first excuse", () => {
  assert.strictEqual(getExcuse(0), "My cat ate my internet.");
});
```

`assert.strictEqual(a, b)` means "a and b must be exactly the same, or the test fails".

For the test to load `getExcuse`, the function has to be shared from `excuse.js`. Add at the bottom:

```js
if (typeof module !== "undefined") {
  module.exports = { getExcuse };
}
```

Run it:

```bash
node --test
```

Node finds every file ending in `.test.js` and runs it. With the `+ 1` bug it failed: *expected* "My cat ate my internet.", *got* "My keyboard is on strike." After removing the `+ 1`: 1 test, 1 pass, 0 fails.

![The unit test fails: expected the first excuse, got the second (video 06:44)](assets/01-unit-test-fails.jpg)
*Video 06:44: `node --test` catches the `+ 1` bug in a fraction of a second, without a single click.*

### 2. CI with GitHub Actions: every push tested by a computer

A test only helps if someone runs it. Later Sam added a new excuse, forgot a comma, skipped the tests, and pushed. The button stopped working. So the video hands the job to a server that never forgets. **GitHub Actions** is that server, built into GitHub.

The instructions live in one file: `.github/workflows/ci.yml`.

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - name: Get the code
        uses: actions/checkout@v4

      - name: Set up Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Install dependencies
        run: npm ci

      - name: Run the tests
        run: npm test
```

Line by line, in plain words:

- `name`: the name GitHub shows for this workflow.
- `on`: **when** it runs. Here: every push to `main`, and every pull request into `main`.
- `jobs`: the work to do. A **job** is a group of steps on one computer.
- `runs-on: ubuntu-latest`: the computer is a fresh Linux machine GitHub starts for this job and throws away after. That machine is called a **runner**.
- `steps`: the to-do list, run top to bottom.
  - `actions/checkout`: copies your repo onto the runner (it starts empty).
  - `actions/setup-node`: installs Node.js.
  - `npm ci`: installs the packages listed in `package.json`. Skip it if your project has no packages (Sam's app had none, so the video just runs `node --test`).
  - `npm test`: runs the tests. In `package.json`, set `"scripts": { "test": "node --test" }`.

> The video uses `actions/checkout@v6` and `actions/setup-node@v7`. `@v4` is the same idea, just an older version number.

![The CI workflow file: on push, ubuntu-latest, three steps (video 09:52)](assets/02-ci-workflow-yaml.jpg)
*Video 09:52: the workflow file lives in `.github/workflows/`.*

You can see every run in the repo's **Actions** tab: green check = passed, red cross = failed. Click a run to see each step and its log.

![First CI run passed: Get the code, Set up Node.js, Run the tests (video 11:52)](assets/03-actions-run-passed.jpg)
*Video 11:52: Sam just pushed, and a computer at GitHub ran the tests for him.*

### 3. CD: only code that passed goes live

CI alone was not enough. Sam put the `+ 1` bug back and pushed. The test went **red**, but the bug **went live anyway**. Why? GitHub Pages was publishing straight from `main`, no matter what the tests said. The check and the publish were two separate things.

![CI failed, but Pages published the branch anyway (video 13:46)](assets/04-ci-failed-but-site-published.jpg)
*Video 13:46: the CI run is red, yet "pages build and deployment" succeeded. CI told us about the bug but didn't stop it.*

The fix: let the workflow do the publishing, in a second job that **only runs if the tests passed**.

```yaml
name: CI/CD

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - name: Get the code
        uses: actions/checkout@v4
      - name: Set up Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Install dependencies
        run: npm ci
      - name: Run the tests
        run: npm test

  deploy:
    needs: test
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - name: Get the code
        uses: actions/checkout@v4
      - name: Deploy
        run: echo "Put your real deploy commands here"
```

- `needs: test`: wait for the `test` job, and run **only if it passed**. If `test` fails, `deploy` is **skipped**. This one line connects the check to the publish.
- `if: ...`: deploy only on a **push** to **main**. A pull request is not on main yet, so it should only be tested, not shipped.
- The deploy job gets the code again, because every job starts on a fresh runner.
- In the video, Sam first switches Pages in **Settings → Pages → Source** from "Deploy from a branch" to **GitHub Actions**. His deploy job then copies only `index.html` and `excuse.js` into a folder and publishes it with `actions/upload-pages-artifact` and `actions/deploy-pages`.

![Test passes, then deploy runs (video 16:52)](assets/05-test-then-deploy.jpg)
*Video 16:52: `deploy` waits for `test` (`needs: test`) and starts only after it is green.*

![Red test, deploy skipped, live site unchanged (video 17:30)](assets/06-red-test-deploy-skipped.jpg)
*Video 17:30: the `+ 1` bug is back, `test` fails, and `deploy` never starts. The live site stays on the last version that passed.*

**Deployment vs delivery:** *continuous deployment* = every change that passes goes live by itself. *Continuous delivery* = every change that passes is ready to go live, but a person may choose when.

### 4. Pull requests with required checks: main only takes code that passed

A red push no longer reached the live site, but it still landed on `main`, the shared code. When Ben pushed a missing comma straight to main, the site was safe, but main was broken, and every later push went red, so nobody could ship.

Two pieces fix this:

1. **Pull request (PR):** a page on GitHub that holds a change from a side branch until someone merges it into main. The `pull_request` event makes the tests run on it *before* it reaches main.
2. **Required check:** a rule that keeps the merge button locked until the tests are green.

Where to set it (names can differ a little between GitHub versions):

1. Open the repo → **Settings** → **Branches** (or **Rules → Rulesets**).
2. Add a branch protection rule (or ruleset) for `main`.
3. Turn on **Require a pull request before merging**.
4. Turn on **Require status checks to pass before merging**, and pick the `test` job as the required check.
5. Optional: **Require approvals**, so a teammate must review too.

![Branch protection rule on main with test as a required check (video 22:06)](assets/07-branch-protection-required-check.jpg)
*Video 22:06: main refuses anything that hasn't passed.*

![Ben's pull request fails the test and cannot merge (video 22:28)](assets/08-pull-request-blocked.jpg)
*Video 22:28: the test is red, so the Merge button is locked. After Ben adds the comma, the test goes green, the PR merges, and that merge counts as a push, so deploy ships it.*

### 5. Rollbacks: when a bug gets past the tests

Some bugs slip through. Sam renamed `generateExcuse` to `showExcuse` in `excuse.js` but forgot the button in `index.html`, which still called the old name. His unit test only calls `getExcuse` and never clicks the button, so the tests passed, it deployed, and every visitor's button was dead.

An **end-to-end test** (opens the real page and clicks the real button) would have caught it. But the next bug may be one nobody thought to test, so you need a fast way back: a **rollback**.

- On the merged PR, GitHub shows a **Revert** button. It opens a new PR that undoes the change.
- On the command line:

```bash
git revert <commit>
```

`git revert` makes a **new commit that undoes an old one**. History stays intact, so it is safe on a shared branch like main. The revert goes through the same pipeline: tests run, it merges, it deploys, and the working version is back.

`git reset` is different: it **moves the branch back** and removes later commits from the history. That rewrites history, which is risky if others already pulled those commits. Use `revert` for shared branches.

![Revert undoes a change with a new commit (video 25:12)](assets/09-git-revert.jpg)
*Video 25:12: the revert PR passed and merged, and the working button is back. "With a pipeline, rolling back is just another change."*

---

## Crash course on GitHub Actions

### Key words in plain terms

| Word | Simple meaning |
|---|---|
| **Workflow** | The whole recipe file in `.github/workflows/*.yml`. |
| **Event / trigger** | What starts it, written under `on:` (push, pull_request, schedule, manual...). |
| **Job** | A group of steps that runs on one machine. Jobs run side by side unless `needs` says otherwise. |
| **Step** | One item on a job's to-do list. Either `uses:` an action or `run:` a command. |
| **Runner** | The fresh computer GitHub gives a job (e.g. `ubuntu-latest`). Thrown away after. |
| **Action** | A ready-made, reusable step someone wrote, like `actions/checkout`. |
| **needs** | "Wait for this other job, and run only if it passed." |
| **Secrets** | Saved passwords/keys (Settings → Secrets and variables → Actions), used as `${{ secrets.NAME }}`. Never write them in the file. |
| **Artifact** | A file a job saves to pass on or download later (e.g. the built website). |

### How a run flows

```mermaid
flowchart LR
  A[Push or pull request] --> B[GitHub starts the workflow]
  B --> C[test job on a fresh runner]
  C -->|pass| D[deploy job]
  C -->|fail| E[deploy skipped]
  D --> F[Live site updated]
  E --> G[Live site stays on last good version]
```

1. Something happens (a push).
2. GitHub reads the workflow files and starts the ones whose `on:` matches.
3. Each job gets a fresh runner and runs its steps top to bottom.
4. Results show in the **Actions** tab. Click a run, then a job, to read the logs and see which step failed.

![The whole workflow, every line (video 25:32)](assets/10-whole-workflow.jpg)
*Video 25:32: runs on push and pull request to main; `deploy` needs `test` and only runs for a push.*

### Common tips

- **Keep main green.** Fix a red main before adding more changes.
- **Secrets:** store keys in repo secrets, never in code or YAML.
- **Cache:** reuse downloaded packages to make runs faster (`actions/setup-node` has `cache: npm`).
- **Matrix:** run the same job several times with different settings, e.g. Node 20 and 22:

```yaml
strategy:
  matrix:
    node-version: [20, 22]
```

- **Read the logs** when a run is red. The failing step usually says exactly what went wrong.
- **Test what users do.** Unit tests check single functions; add end-to-end tests for clicks and pages.

### Cheat sheet

```yaml
on: push                      # when to run
jobs:
  test:
    runs-on: ubuntu-latest    # which machine
    steps:
      - uses: actions/checkout@v4   # use a ready-made action
      - run: npm test               # or run a command
  deploy:
    needs: test               # only after test passes
```

```bash
node --test            # run the unit tests locally
git revert <commit>    # undo a commit with a new commit
```

**Remember:** write the code → test it automatically → ship only what passed → keep a way back.
