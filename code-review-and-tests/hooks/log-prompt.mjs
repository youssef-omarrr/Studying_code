#!/usr/bin/env node
// log-prompt.mjs - saves each user prompt into a per-feature prompt log.
// Works as a Cursor "beforeSubmitPrompt" hook and a Claude Code "UserPromptSubmit" hook.
// No dependencies, no AI, no API keys. Never blocks or changes the prompt: hook runs always exit 0.
//
// Which folder: the tool decides, always.
//   --tool cursor  ->  .cursor/prompts/      --tool claude  ->  .claude/prompts/
//
// Hook use (reads the hook JSON from stdin; the hook config passes --tool):
//   node .cursor/hooks/log-prompt.mjs --tool cursor
//   node .claude/hooks/log-prompt.mjs --tool claude
//
// The hook always adds the prompt to the ACTIVE feature file. It does not guess the topic.
// The agent decides by meaning (see rules/prompt-log.mdc) and, when the prompt belongs to another
// feature, moves it with the commands below. You can also run them by hand.
//
//   --switch "<name>"            start a new feature or go back to an earlier one (becomes active)
//     --move-last                also move the newest prompt from the old active feature into it (same P-id)
//     --describe "<one line>"    set the feature's one-line description (used to match later prompts)
//     --carry-over               new feature only: ask the agent to write a carry-over summary from the old one
//   --describe "<one line>" [--feature <name>]   set a description without switching
//   --status                     print the index (active feature, descriptions, newest id) as JSON
//   --root <folder>              project folder (default: found from the script's location or the current folder)
//
// Settings (environment variables, all optional):
//   PROMPT_LOG_MAX_LINES (300)  PROMPT_LOG_MAX_KB (20)  PROMPT_LOG_KEEP (8)  PROMPT_LOG_MAX_ENTRY_CHARS (4000)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_LINES = Number(process.env.PROMPT_LOG_MAX_LINES) || 300;
const MAX_BYTES = (Number(process.env.PROMPT_LOG_MAX_KB) || 20) * 1024;
const KEEP = Number(process.env.PROMPT_LOG_KEEP) || 8;
const MAX_ENTRY_CHARS = Number(process.env.PROMPT_LOG_MAX_ENTRY_CHARS) || 4000;
const NOT_USER_PROMPT = /^\s*<(task-notification|system-reminder)\b/i; // Claude Code also fires on background reports
const ENTRY_HEADING = /^### P-\d+ · /m;
const TOOL_DIRS = { cursor: '.cursor', claude: '.claude' };
const SCRIPT_PATH = (() => { try { return fileURLToPath(import.meta.url); } catch { return ''; } })();

const args = process.argv.slice(2);
const argValue = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const IS_CLI = ['--switch', '--status', '--describe', '--move-last'].some((a) => args.includes(a));
let tool = argValue('--tool');
let replyContext = '';

main()
  .catch((err) => {
    try { process.stderr.write('[log-prompt] ' + (IS_CLI ? err.message : (err && err.stack || err)) + '\n'); } catch {}
    process.exitCode = IS_CLI ? 1 : 0; // a hook run must never block the prompt
  })
  .finally(() => { reply(); if (!IS_CLI) process.exitCode = 0; try { process.stdin.destroy(); } catch {} });

async function main() {
  if (IS_CLI) return runCli();

  const raw = await readStdin();
  if (!raw.trim()) return;
  const input = JSON.parse(raw.replace(/^\uFEFF/, ''));
  if (!TOOL_DIRS[tool]) tool = scriptHome()?.tool || (input.hook_event_name === 'beforeSubmitPrompt' || input.cursor_version ? 'cursor' : 'claude');
  // Cursor can also run Claude Code hook configs. Inside Cursor only the --tool cursor hook writes (to .cursor/).
  if (tool === 'claude' && input.cursor_version) return;
  const prompt = typeof input.prompt === 'string' ? input.prompt : '';
  if (!prompt.trim() || NOT_USER_PROMPT.test(prompt)) return;

  const store = openStore(findRoot(input));
  withLock(store, () => logPrompt(store, prompt, input));
}

// ---------- manual / agent commands ----------
function runCli() {
  if (!TOOL_DIRS[tool]) tool = scriptHome()?.tool;
  if (!TOOL_DIRS[tool]) throw new Error('Pass --tool cursor or --tool claude.');
  const rootArg = argValue('--root');
  const root = rootArg ? path.resolve(normalizeWinPath(rootArg)) : (scriptHome()?.root || findRoot({}));
  const store = openStore(root);

  if (args.includes('--status')) {
    const index = readIndex(store);
    process.stdout.write(JSON.stringify({ tool, folder: store.rel.split(path.sep).join('/'), ...index }, null, 2) + '\n');
    return;
  }
  const desc = argValue('--describe');
  if (args.includes('--describe') && (!desc || desc.startsWith('--'))) throw new Error('--describe needs a one-line description');

  if (args.includes('--switch')) {
    const name = argValue('--switch');
    if (!name || name.startsWith('--')) throw new Error('--switch needs a feature name');
    const msg = withLock(store, () => {
      const index = readIndex(store);
      const prev = index.active;
      const isNew = !index.features[slugify(name)];
      // Check before changing anything, so a refused move leaves the log as it was.
      if (args.includes('--move-last') && prev && prev !== slugify(name)) newestEntryOf(store, index, prev);
      switchFeature(store, index, name, { carryOver: args.includes('--carry-over') });
      const slug = index.active;
      const lines = [(isNew ? 'New feature: ' : 'Active feature: ') + slug + ' (' + store.rel.split(path.sep).join('/') + '/' + index.features[slug].file + ')'];
      if (args.includes('--move-last')) {
        if (!prev || prev === slug) lines.push('Nothing moved: ' + slug + ' was already the active feature.');
        else lines.push('Moved ' + moveLastEntry(store, index, prev, slug) + ' from ' + prev + ' to ' + slug + '.');
      }
      if (desc) setDescription(store, index, slug, desc, 'agent');
      writeIndex(store, index);
      return lines.join('\n');
    });
    process.stdout.write(msg + '\n');
    return;
  }

  if (args.includes('--describe')) {
    const msg = withLock(store, () => {
      const index = readIndex(store);
      const slug = argValue('--feature') ? slugify(argValue('--feature')) : index.active;
      if (!slug || !index.features[slug]) throw new Error('No such feature: ' + (slug || '(no active feature)'));
      setDescription(store, index, slug, desc, 'agent');
      writeIndex(store, index);
      return 'Description of ' + slug + ': ' + index.features[slug].description;
    });
    process.stdout.write(msg + '\n');
    return;
  }
  throw new Error('--move-last only works together with --switch "<name>".');
}

// ---------- reply to the tool ----------
function reply() {
  if (IS_CLI) return;
  if (tool === 'cursor') {
    process.stdout.write(JSON.stringify({ continue: true }) + '\n');
  } else if (replyContext) {
    // Claude Code: exit 0 + no "decision" field = prompt goes ahead. additionalContext is a hint for the agent.
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: replyContext } }) + '\n');
  }
}

function readStdin() {
  return new Promise((resolve) => {
    if (process.stdin.isTTY) return resolve('');
    let data = '';
    const done = () => resolve(data);
    const timer = setTimeout(done, 5000);
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => { data += c; });
    process.stdin.on('end', () => { clearTimeout(timer); done(); });
    process.stdin.on('error', () => { clearTimeout(timer); done(); });
  });
}

// ---------- where to write ----------
// Cursor on Windows can send "/c:/Users/..."; turn that into "c:/Users/...".
function normalizeWinPath(p) { return String(p).replace(/^\/([a-zA-Z]:)/, '$1'); }

// If this script is installed as <project>/.cursor/hooks/log-prompt.mjs (or .claude/hooks/), return that tool and project.
function scriptHome() {
  if (!SCRIPT_PATH) return null;
  const hooksDir = path.dirname(SCRIPT_PATH);
  const toolDir = path.dirname(hooksDir);
  const t = Object.keys(TOOL_DIRS).find((k) => TOOL_DIRS[k] === path.basename(toolDir));
  return path.basename(hooksDir) === 'hooks' && t ? { tool: t, root: path.dirname(toolDir) } : null;
}

function findRoot(input) {
  const roots = (Array.isArray(input.workspace_roots) ? input.workspace_roots : []).map(normalizeWinPath);
  const envs = tool === 'claude' ? [process.env.CLAUDE_PROJECT_DIR, process.env.CURSOR_PROJECT_DIR] : [process.env.CURSOR_PROJECT_DIR, process.env.CLAUDE_PROJECT_DIR];
  const candidates = [roots[0], ...envs].filter(Boolean).map(normalizeWinPath);
  for (const c of candidates) if (isDir(c)) return path.resolve(c);
  // Walk up from cwd to the nearest folder with .git, .cursor or .claude.
  let dir = path.resolve(input.cwd && isDir(normalizeWinPath(input.cwd)) ? normalizeWinPath(input.cwd) : process.cwd());
  for (let d = dir; ; d = path.dirname(d)) {
    if (['.git', '.cursor', '.claude'].some((n) => fs.existsSync(path.join(d, n)))) return d;
    if (path.dirname(d) === d) return dir;
  }
}

function openStore(root) {
  // Always the running tool's own folder: Cursor -> .cursor/prompts, Claude Code -> .claude/prompts.
  const rel = path.join(TOOL_DIRS[tool], 'prompts');
  const dir = path.join(root, rel);
  fs.mkdirSync(path.join(dir, 'archive'), { recursive: true });
  ensureGitignore(root, ['.cursor/prompts/', '.claude/prompts/']);
  return { root, dir, rel, indexPath: path.join(dir, '_index.json') };
}

// Both lines go in, so switching tools later can never commit a prompt log.
function ensureGitignore(root, entries) {
  const file = path.join(root, '.gitignore');
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const have = new Set(text.split(/\r?\n/).map((l) => l.trim().replace(/^\//, '').replace(/\/$/, '')));
  const missing = entries.filter((e) => !have.has(e.replace(/\/$/, '')));
  if (!missing.length) return;
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const sep = text && !text.endsWith('\n') ? nl : '';
  fs.writeFileSync(file, text + sep + '# Prompt logs (code-review-and-tests skill), never commit' + nl + missing.join(nl) + nl);
}

// ---------- index ----------
// _index.json: { version, active, lastId, features: { <slug>: { file, description, description_source, status, created, updated, archives } } }
// lastId is shared by all features, so a P-id is unique in the whole prompts folder and keeps its number when moved.
function readIndex(store) {
  let index;
  try { index = JSON.parse(fs.readFileSync(store.indexPath, 'utf8')); } catch (err) {
    if (err.code === 'ENOENT') return { version: 2, active: null, lastId: maxIdInFolder(store), features: {} };
    // Corrupt index (half-written, hand-edited): keep a copy and rebuild it from the feature files,
    // so prompt ids keep counting up instead of starting again at P-001.
    try { fs.copyFileSync(store.indexPath, store.indexPath + '.corrupt-' + Date.now()); } catch {}
    index = null;
  }
  if (!index || typeof index !== 'object' || typeof index.features !== 'object' || !index.features) index = rebuildIndex(store);
  if (typeof index.lastId !== 'number') index.lastId = maxIdInFolder(store); // index from an older version
  index.version = 2;
  if (index.active && !index.features[index.active]) index.active = null;
  return index;
}
function rebuildIndex(store) {
  const index = { version: 2, active: null, lastId: maxIdInFolder(store), features: {} };
  let newest = 0;
  for (const name of fs.readdirSync(store.dir)) {
    if (!name.endsWith('.md') || name.startsWith('_')) continue;
    const text = fs.readFileSync(path.join(store.dir, name), 'utf8');
    const slug = getFront(text, 'feature') || name.slice(0, -3);
    const status = getFront(text, 'status') || 'paused';
    const updated = getFront(text, 'updated') || '';
    const archives = fs.readdirSync(path.join(store.dir, 'archive')).filter((a) => new RegExp('^' + slug + '-\\d+\\.md$').test(a)).length;
    index.features[slug] = { file: name, description: getFront(text, 'description') || '', description_source: getFront(text, 'description') ? 'file' : 'none',
      status, created: getFront(text, 'created') || updated, updated, archives };
    const t = Date.parse(updated) || 0;
    if (status === 'active' && t >= newest) { newest = t; index.active = slug; }
  }
  return index;
}
function maxIdIn(text) { let max = 0; for (const m of text.matchAll(/^### P-(\d+) · /gm)) max = Math.max(max, Number(m[1])); return max; }
// Highest P-number anywhere in the prompts folder (feature files and archives).
function maxIdInFolder(store) {
  let max = 0;
  for (const d of [store.dir, path.join(store.dir, 'archive')]) {
    let names = [];
    try { names = fs.readdirSync(d); } catch {}
    for (const n of names) if (n.endsWith('.md')) { try { max = Math.max(max, maxIdIn(fs.readFileSync(path.join(d, n), 'utf8'))); } catch {} }
  }
  return max;
}
function writeIndex(store, index) { writeAtomic(store.indexPath, JSON.stringify(index, null, 2) + '\n'); }

// ---------- main actions ----------
function logPrompt(store, prompt, input) {
  const index = readIndex(store);
  if (!index.active) switchFeature(store, index, defaultFeatureName(store.root), {});

  const slug = index.active;
  const meta = index.features[slug];
  const file = path.join(store.dir, meta.file);
  if (!fs.existsSync(file)) writeAtomic(file, newFeatureFile(slug, null, false));
  let text = fs.readFileSync(file, 'utf8');

  // Skip a duplicate (same prompt logged in the last 15 s, e.g. the hook fired twice).
  // Compare only the first MAX_ENTRY_CHARS, so a long (clipped) prompt is also caught.
  const last = lastEntry(text);
  if (last && last.body.startsWith(quote(prompt.slice(0, MAX_ENTRY_CHARS))) && Date.now() - Date.parse(last.iso) < 15000) return;

  const now = new Date();
  index.lastId = Math.max(index.lastId || 0, maxIdIn(text)) + 1;
  const id = 'P-' + String(index.lastId).padStart(3, '0');
  const clipped = clip(prompt, slug, store, id);
  const who = [tool, input.conversation_id || input.session_id].filter(Boolean).join(' ');
  text = text.replace(/\s*$/, '\n\n') + '### ' + id + ' · ' + isoLocal(now) + ' · ' + who + '\n' + quote(clipped.text) + '\n';
  text = setFront(text, 'updated', isoLocal(now));
  if (lineCount(text) > MAX_LINES || Buffer.byteLength(text) > MAX_BYTES) text = compact(store, slug, meta, text);
  writeAtomic(file, text);
  meta.updated = isoLocal(now);
  meta.status = 'active';
  // Until the agent writes a real description, use the first prompt's first line, so later prompts have something to match.
  if (!meta.description) setDescription(store, index, slug, prompt, 'first-prompt');
  writeIndex(store, index);

  // Claude Code shows this to the agent. Cursor cannot, so there the always-on rule does the same job.
  replyContext = buildAgentHint(store, index, id, text);
}

function buildAgentHint(store, index, id, text) {
  const folder = store.rel.split(path.sep).join('/');
  const slug = index.active;
  const meta = index.features[slug];
  const others = Object.entries(index.features).filter(([s]) => s !== slug)
    .sort((a, b) => String(b[1].updated).localeCompare(String(a[1].updated))).slice(0, 12)
    .map(([s, m]) => s + ' = "' + (m.description || '') + '"');
  const script = scriptCommand(store);
  const lines = [
    'Prompt log: this prompt was saved as ' + id + ' in ' + folder + '/' + meta.file + ' (active feature: ' + slug + ' = "' + (meta.description || '') + '").',
    'Other features: ' + (others.length ? others.join('; ') : 'none') + '.',
    'Decide by meaning, without asking the user: same feature, small talk or a question about the tool -> do nothing. ' +
      'Earlier feature -> ' + script + ' --switch "<that name>" --move-last. ' +
      'New feature -> ' + script + ' --switch "<short name>" --move-last --describe "<one line>" (add --carry-over only if the earlier feature\'s context still matters). Ask only if it is truly unclear.',
  ];
  if (meta.description_source === 'first-prompt') lines.push('The active feature has no real description yet: set one with ' + script + ' --describe "<one line>".');
  if (getFront(text, 'needs-summary') === 'true') lines.push('needs-summary is true: fold the archived entries into "Requirements & decisions so far", then set it to false.');
  if (getFront(text, 'needs-carryover') === 'true') lines.push('needs-carryover is true: write the "Carry-over context" section, then set it to false.');
  return lines.join('\n');
}
function scriptCommand(store) {
  const rel = SCRIPT_PATH ? path.relative(store.root, SCRIPT_PATH) : '';
  const p = !rel || rel.startsWith('..') || path.isAbsolute(rel) ? (SCRIPT_PATH || TOOL_DIRS[tool] + '/hooks/log-prompt.mjs') : rel;
  return 'node "' + p.split(path.sep).join('/') + '" --tool ' + tool;
}

// Make <name> the active feature (create it if new). Changes index; the caller writes it.
function switchFeature(store, index, name, { carryOver = false } = {}) {
  const slug = slugify(name);
  const now = isoLocal(new Date());
  const prev = index.active;
  if (prev && prev !== slug && index.features[prev]) {
    index.features[prev].status = 'paused';
    setFileStatus(store, index.features[prev].file, 'paused');
  }
  if (!index.features[slug]) {
    const file = slug + '.md';
    const from = prev && prev !== slug ? prev : null;
    index.features[slug] = { file, description: '', description_source: 'none', status: 'active', created: now, updated: now, archives: 0 };
    const target = path.join(store.dir, file);
    if (!fs.existsSync(target)) writeAtomic(target, newFeatureFile(slug, from, carryOver && !!from));
  } else {
    index.features[slug].status = 'active';
    setFileStatus(store, index.features[slug].file, 'active');
  }
  index.active = slug;
  return index;
}

// Move the newest prompt entry from feature <from> to feature <to>. It keeps its P-id (ids are unique in the folder).
// Only the newest prompt in the whole folder may be moved, and only from the feature that holds it.
function newestEntryOf(store, index, from) {
  const srcPath = path.join(store.dir, index.features[from].file);
  const src = fs.existsSync(srcPath) ? fs.readFileSync(srcPath, 'utf8') : '';
  const parts = src.split(/(?=^### P-\d+ · )/m);
  if (parts.length < 2) throw new Error('No prompt to move in ' + from + '. Nothing changed.');
  const entry = parts.pop();
  const id = idOf(entry);
  const newest = Math.max(index.lastId || 0, maxIdInFolder(store));
  if (Number(id.slice(2)) !== newest)
    throw new Error('The last prompt in ' + from + ' is ' + id + ', but the newest prompt is P-' + String(newest).padStart(3, '0') + '. Nothing changed; move it by hand if needed.');
  return { srcPath, parts, entry, id };
}
function moveLastEntry(store, index, from, to) {
  const { srcPath, parts, entry, id } = newestEntryOf(store, index, from);
  writeAtomic(srcPath, parts.join('').replace(/\s*$/, '\n'));

  const dstMeta = index.features[to];
  const dstPath = path.join(store.dir, dstMeta.file);
  let dst = fs.existsSync(dstPath) ? fs.readFileSync(dstPath, 'utf8') : newFeatureFile(to, null, false);
  const [headLine, ...body] = entry.replace(/\s*$/, '').split('\n');
  const now = isoLocal(new Date());
  dst = dst.replace(/\s*$/, '\n\n') + headLine + ' · moved from ' + from + '\n' + body.join('\n') + '\n';
  dst = setFront(dst, 'updated', now);
  if (lineCount(dst) > MAX_LINES || Buffer.byteLength(dst) > MAX_BYTES) dst = compact(store, to, dstMeta, dst);
  writeAtomic(dstPath, dst);
  dstMeta.updated = now;
  if (!dstMeta.description) setDescription(store, index, to, body.join(' ').replace(/^>\s?/gm, ''), 'first-prompt');
  return id;
}

function setDescription(store, index, slug, text, source) {
  let d = String(text).replace(/^\s*>\s?/gm, '').replace(/\s+/g, ' ').replace(/\s#/g, ' ').trim();
  if (source === 'first-prompt' && d.length > 100) d = d.slice(0, 97).trimEnd() + '...';
  if (d.length > 200) d = d.slice(0, 197).trimEnd() + '...';
  const meta = index.features[slug];
  meta.description = d;
  meta.description_source = source;
  const p = path.join(store.dir, meta.file);
  if (fs.existsSync(p)) writeAtomic(p, setFront(fs.readFileSync(p, 'utf8'), 'description', d));
}

function setFileStatus(store, file, status) {
  const p = path.join(store.dir, file);
  if (fs.existsSync(p)) writeAtomic(p, setFront(fs.readFileSync(p, 'utf8'), 'status', status));
}

// Mechanical compaction: move old entries to archive/<slug>-<n>.md and flag the file for the agent.
function compact(store, slug, meta, text) {
  const at = text.search(/^## Prompt log[ \t]*$/m);
  if (at < 0) return setFront(text, 'needs-summary', 'true');
  const head = text.slice(0, at);
  const logPart = text.slice(at);
  const firstEntry = logPart.search(ENTRY_HEADING);
  if (firstEntry < 0) return setFront(text, 'needs-summary', 'true');
  const logHeader = logPart.slice(0, firstEntry);
  const entries = logPart.slice(firstEntry).split(/(?=^### P-\d+ · )/m);
  if (entries.length <= KEEP) return setFront(text, 'needs-summary', 'true'); // too big but nothing old to move: agent must tighten the summary

  const moved = entries.slice(0, entries.length - KEEP);
  const kept = entries.slice(entries.length - KEEP);
  const movedText = moved.join('').replace(/\s*$/, '\n');
  const pending = head.match(/^> TODO\(agent\): (P-\d+)\.\.(P-\d+) were moved to archive\/(\S+?)\. .*$/m);
  let newHead;
  if (pending && fs.existsSync(path.join(store.dir, 'archive', pending[3]))) {
    // The agent has not summarized the last archive yet: add to it and widen the one TODO line.
    fs.appendFileSync(path.join(store.dir, 'archive', pending[3]), '\n' + movedText);
    newHead = head.replace(pending[0], todoLine(pending[1], idOf(moved[moved.length - 1]), pending[3]));
  } else {
    meta.archives = (meta.archives || 0) + 1;
    const archiveName = slug + '-' + meta.archives + '.md';
    writeAtomic(path.join(store.dir, 'archive', archiveName),
      '# ' + slug + ' archive ' + meta.archives + '\n\nOld prompts moved here by log-prompt.mjs. Raw text, kept so nothing is lost.\n\n' + movedText);
    const note = todoLine(idOf(moved[0]), idOf(moved[moved.length - 1]), archiveName) + '\n';
    newHead = head.replace(/(^## Requirements & decisions so far[ \t]*\r?\n)/m, '$1\n' + note);
    if (newHead === head) newHead = head + '## Requirements & decisions so far\n\n' + note + '\n';
  }
  return setFront(newHead + logHeader + kept.join('').replace(/\s*$/, '\n'), 'needs-summary', 'true');
}

// ---------- file format ----------
// carryFrom = the feature that was active before; needsCarry = the agent said its context still matters here.
function newFeatureFile(slug, carryFrom, needsCarry) {
  const now = isoLocal(new Date());
  return [
    '---',
    'feature: ' + slug,
    'description: ',
    'created: ' + now,
    'updated: ' + now,
    'status: active',
    'needs-summary: false',
    'needs-carryover: ' + (needsCarry ? 'true' : 'false'),
    'carry-over-from: ' + (carryFrom || ''),
    '---',
    '',
    '# Prompt log: ' + slug,
    '',
    'What the user asked for while building this feature. Reviewers and test writers use it as the spec. Never commit this file.',
    '',
    '## Carry-over context',
    '',
    needsCarry
      ? '> TODO(agent): read ' + carryFrom + '.md and write 3-8 bullets that still apply here (shared models, conventions, decisions). Then set needs-carryover: false.'
      : '_None._',
    '',
    '## Requirements & decisions so far',
    '',
    '_Nothing summarized yet. The agent fills this in when needs-summary is true._',
    '',
    '## Prompt log',
    '',
  ].join('\n');
}

function getFront(text, key) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return undefined;
  const line = m[1].split(/\r?\n/).find((l) => l.startsWith(key + ':'));
  return line ? line.slice(key.length + 1).replace(/\s+#.*$/, '').trim() : undefined;
}
function setFront(text, key, value) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return text;
  const lines = m[1].split(/\r?\n/);
  const i = lines.findIndex((l) => l.startsWith(key + ':'));
  if (i >= 0) lines[i] = key + ': ' + value; else lines.push(key + ': ' + value);
  return '---\n' + lines.join('\n') + '\n---' + text.slice(m[0].length);
}

function lastEntry(text) {
  const parts = text.split(/(?=^### P-\d+ · )/m);
  const lastPart = parts[parts.length - 1];
  const m = lastPart.match(/^### P-\d+ · (\S+)[^\n]*\n([\s\S]*)$/);
  return m ? { iso: m[1], body: m[2].replace(/\s*$/, '') } : null;
}
function todoLine(from, to, archiveName) {
  return '> TODO(agent): ' + from + '..' + to + ' were moved to archive/' + archiveName +
    '. Fold every rule, edge case, acceptance criterion and decision from them into this section, then delete this line and set needs-summary: false.';
}
function idOf(entry) { return (entry.match(/^### (P-\d+)/) || [])[1] || '?'; }
function quote(s) { return s.replace(/\r\n?/g, '\n').replace(/\s*$/, '').split('\n').map((l) => (l ? '> ' + l : '>')).join('\n'); }

// Very long prompts (big pastes): keep the start in the log, save the full text in archive/.
function clip(prompt, slug, store, id) {
  if (prompt.length <= MAX_ENTRY_CHARS) return { text: prompt };
  const name = slug + '-' + (id || 'long') + '-full.md';
  if (id) writeAtomic(path.join(store.dir, 'archive', name), prompt);
  return { text: prompt.slice(0, MAX_ENTRY_CHARS) + '\n[... cut at ' + MAX_ENTRY_CHARS + ' chars; full prompt in archive/' + name + ']' };
}

function defaultFeatureName(root) {
  // No active feature yet (first prompt): use the git branch name, unless it is main/master.
  try {
    // In a git worktree, .git is a file ("gitdir: <path>") instead of a folder.
    let gitDir = path.join(root, '.git');
    if (fs.statSync(gitDir).isFile()) gitDir = path.resolve(root, fs.readFileSync(gitDir, 'utf8').replace(/^gitdir:\s*/, '').trim());
    const head = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
    const m = head.match(/^ref: refs\/heads\/(.+)$/);
    if (m && !['main', 'master', 'develop', 'dev', 'trunk'].includes(m[1])) return m[1];
  } catch {}
  return 'general';
}

// ---------- small helpers ----------
function slugify(name) {
  const s = String(name).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return s || 'general';
}
function isoLocal(d) {
  const pad = (n) => String(Math.abs(n)).padStart(2, '0');
  const off = -d.getTimezoneOffset();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' +
    pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + (off >= 0 ? '+' : '-') + pad(Math.trunc(off / 60)) + ':' + pad(off % 60);
}
function lineCount(s) { return s.split('\n').length; }
function isDir(p) { try { return fs.statSync(p).isDirectory(); } catch { return false; } }
function writeAtomic(file, contents) {
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, contents);
  try { fs.renameSync(tmp, file); }
  catch { fs.writeFileSync(file, contents); try { fs.unlinkSync(tmp); } catch {} } // Windows: file open in an editor or scanner
}
function sleep(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }
function withLock(store, fn) {
  const lock = path.join(store.dir, '.lock');
  for (let i = 0; i < 40; i++) {
    try {
      fs.writeFileSync(lock, String(process.pid), { flag: 'wx' });
      try { return fn(); } finally { try { fs.unlinkSync(lock); } catch {} }
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      try { if (Date.now() - fs.statSync(lock).mtimeMs > 10000) fs.unlinkSync(lock); } catch {}
      sleep(50);
    }
  }
  return fn(); // lock stuck: write anyway rather than lose the prompt
}
