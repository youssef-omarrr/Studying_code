#!/usr/bin/env node
// Used by install.sh / install.ps1. Merges the prompt-log hook into an existing
// .cursor/hooks.json or .claude/settings.json without touching other settings.
// Usage: node merge-hook-config.mjs <cursor|claude> <config-file> <template-file> [--check]
// --check only validates the file and never writes.
// Prints "added" or "already" (with --check: "ok"). Exits 1 (and changes nothing) if the file is not valid JSON.
import fs from 'node:fs';

const argv = process.argv.slice(2);
const CHECK = argv.includes('--check');
const [tool, file, template] = argv.filter((a) => a !== '--check');
if (!['cursor', 'claude'].includes(tool) || !file || !template) {
  console.error('Usage: node merge-hook-config.mjs <cursor|claude> <config-file> <template-file>');
  process.exit(2);
}

const tpl = JSON.parse(fs.readFileSync(template, 'utf8'));
let cfg = {};
let existed = false;
if (fs.existsSync(file)) {
  const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  if (raw.trim()) {
    existed = true;
    try {
      cfg = JSON.parse(raw);
    } catch (e) {
      console.error(file + ' is not valid JSON (' + e.message + '). Fix it by hand, then run the installer again. Nothing was changed in it.');
      process.exit(1);
    }
  }
}
if (cfg === null || typeof cfg !== 'object' || Array.isArray(cfg)) {
  console.error(file + ' must contain a JSON object. Nothing was changed in it.');
  process.exit(1);
}
if (cfg.hooks === undefined) cfg.hooks = {};
if (cfg.hooks === null || typeof cfg.hooks !== 'object' || Array.isArray(cfg.hooks)) {
  console.error('"hooks" in ' + file + ' is not an object. Nothing was changed in it.');
  process.exit(1);
}

// Our hook is recognised by the script name, so a moved or edited copy still counts as present.
const mentions = (v) => JSON.stringify(v ?? null).includes('log-prompt.mjs');
let changed = false;

if (tool === 'cursor') {
  if (cfg.version === undefined) { cfg.version = tpl.version ?? 1; changed = true; }
  const list = cfg.hooks.beforeSubmitPrompt ?? [];
  if (!Array.isArray(list)) {
    console.error('"hooks.beforeSubmitPrompt" in ' + file + ' is not a list. Nothing was changed in it.');
    process.exit(1);
  }
  if (!list.some(mentions)) { list.push(...tpl.hooks.beforeSubmitPrompt); changed = true; }
  cfg.hooks.beforeSubmitPrompt = list;
} else {
  const list = cfg.hooks.UserPromptSubmit ?? [];
  if (!Array.isArray(list)) {
    console.error('"hooks.UserPromptSubmit" in ' + file + ' is not a list. Nothing was changed in it.');
    process.exit(1);
  }
  if (!list.some(mentions)) { list.push(...tpl.hooks.UserPromptSubmit); changed = true; }
  cfg.hooks.UserPromptSubmit = list;
}

if (!CHECK && (changed || !existed)) {
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n');
}
console.log(CHECK ? 'ok' : (changed ? 'added' : 'already'));
