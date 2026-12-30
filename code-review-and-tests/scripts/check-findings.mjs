#!/usr/bin/env node
// check-findings.mjs - checks findings.json against the rules in findings.schema.json, with no dependencies.
// Usage: node <tool-dir>/skills/code-review-and-tests/scripts/check-findings.mjs [findings.json]
//   <tool-dir> is .cursor in Cursor and .claude in Claude Code.
// Exit 0 = OK, exit 1 = problems (printed one per line). The orchestrator runs this after findings-lister.

import fs from 'node:fs';

const file = process.argv[2] || 'findings.json';
const errors = [];
const bad = (where, msg) => errors.push(where + ': ' + msg);

let data;
try { data = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); }
catch (err) { console.error(file + ': not valid JSON (' + err.message + ')'); process.exit(1); }

const SEVERITY = ['critical', 'high', 'medium', 'low'];
const CATEGORY = ['logic', 'security', 'performance', 'maintainability', 'dependency', 'test', 'intent-mismatch'];
const STATUS = ['open', 'in-progress', 'fixed', 'wont-fix'];
const EVIDENCE = ['test', 'code', 'tool', 'data_flow', 'spec'];
const ID = /^F-[0-9]{3,}$/;
const TOP = ['generated_at', 'project', 'scope', 'summary', 'findings', 'spec_file'];
const FIELDS = ['id', 'title', 'severity', 'category', 'file', 'line', 'end_line', 'explanation', 'evidence', 'spec_reference',
  'suggested_fix', 'acceptance_check', 'files_allowed', 'depends_on', 'status', 'sources', 'confidence', 'fix_summary'];
const REQUIRED = ['id', 'title', 'severity', 'category', 'file', 'explanation', 'evidence', 'suggested_fix', 'acceptance_check',
  'files_allowed', 'depends_on', 'status'];
const str = (v) => typeof v === 'string' && v.length > 0;

if (!data || typeof data !== 'object' || Array.isArray(data)) { console.error(file + ': must be a JSON object'); process.exit(1); }
for (const k of Object.keys(data)) if (!TOP.includes(k)) bad('top level', 'unknown field "' + k + '"');
if (!str(data.generated_at) || Number.isNaN(Date.parse(data.generated_at))) bad('top level', 'generated_at must be a date-time');
if (!Array.isArray(data.findings)) { bad('top level', 'findings must be an array'); data.findings = []; }

const ids = new Set();
data.findings.forEach((f, i) => {
  const at = (f && f.id) || 'findings[' + i + ']';
  if (!f || typeof f !== 'object') return bad(at, 'must be an object');
  for (const k of Object.keys(f)) if (!FIELDS.includes(k)) bad(at, 'unknown field "' + k + '"');
  for (const k of REQUIRED) if (f[k] === undefined) bad(at, 'missing "' + k + '"');
  if (!ID.test(f.id || '')) bad(at, 'id must look like F-001');
  if (ids.has(f.id)) bad(at, 'duplicate id'); ids.add(f.id);
  if (!SEVERITY.includes(f.severity)) bad(at, 'severity must be one of ' + SEVERITY.join(', '));
  if (!CATEGORY.includes(f.category)) bad(at, 'category must be one of ' + CATEGORY.join(', '));
  if (!STATUS.includes(f.status)) bad(at, 'status must be one of ' + STATUS.join(', '));
  for (const k of ['title', 'file', 'explanation', 'suggested_fix']) if (f[k] !== undefined && !str(f[k])) bad(at, k + ' must be a non-empty string');
  for (const k of ['line', 'end_line']) if (f[k] !== undefined && !(Number.isInteger(f[k]) && f[k] >= 1)) bad(at, k + ' must be a whole number >= 1');
  if (!Array.isArray(f.evidence) || f.evidence.length === 0) bad(at, 'evidence must be a non-empty array');
  else f.evidence.forEach((e, j) => {
    if (!e || !EVIDENCE.includes(e.type) || typeof e.detail !== 'string') bad(at, 'evidence[' + j + '] needs type (' + EVIDENCE.join('/') + ') and detail');
  });
  const sr = f.spec_reference;
  if (f.category === 'intent-mismatch' && !sr) bad(at, 'intent-mismatch needs spec_reference (what the user asked for)');
  if (sr && (!str(sr.file) || !str(sr.quote))) bad(at, 'spec_reference needs file and quote');
  if (sr && sr.entry !== undefined && !/^(P-[0-9]{3,}|summary)$/.test(sr.entry)) bad(at, 'spec_reference.entry must be P-007 or summary');
  const ac = f.acceptance_check;
  if (!ac || !Array.isArray(ac.commands) || ac.commands.length === 0) bad(at, 'acceptance_check.commands needs at least one command');
  if (!Array.isArray(f.files_allowed) || f.files_allowed.length === 0) bad(at, 'files_allowed needs at least one file');
  else if (new Set(f.files_allowed).size !== f.files_allowed.length) bad(at, 'files_allowed has repeats');
  if (!Array.isArray(f.depends_on)) bad(at, 'depends_on must be an array (use [] for none)');
  if (f.confidence !== undefined && !['high', 'medium', 'low'].includes(f.confidence)) bad(at, 'confidence must be high, medium or low');
});

// depends_on must point at real findings, and must not loop (F-001 -> F-002 -> F-001).
const byId = new Map(data.findings.filter((f) => f && f.id).map((f) => [f.id, f]));
for (const f of byId.values()) for (const d of f.depends_on || []) {
  if (d === f.id) bad(f.id, 'depends on itself');
  else if (!byId.has(d)) bad(f.id, 'depends_on ' + d + ' does not exist');
}
const state = new Map();
const visit = (id, trail) => {
  if (state.get(id) === 'done') return;
  if (state.get(id) === 'open') return bad(id, 'depends_on loop: ' + [...trail, id].join(' -> '));
  state.set(id, 'open');
  for (const d of (byId.get(id) || {}).depends_on || []) if (byId.has(d) && d !== id) visit(d, [...trail, id]);
  state.set(id, 'done');
};
for (const id of byId.keys()) visit(id, []);

// summary counts must match the number of findings of each severity (any status).
if (data.summary) {
  for (const s of SEVERITY) {
    const real = data.findings.filter((f) => f && f.severity === s).length;
    if (data.summary[s] !== undefined && data.summary[s] !== real) bad('summary', s + ' says ' + data.summary[s] + ' but there are ' + real);
  }
}

if (errors.length) { console.error(errors.join('\n')); console.error(errors.length + ' problem(s) in ' + file); process.exit(1); }
console.log('OK: ' + data.findings.length + ' finding(s) in ' + file);
