#!/usr/bin/env bash
# Installs the code-review-and-tests skill into a project (macOS / Linux).
#
# Usage: install.sh [project-path] [cursor|claude|both] [--force]
#   project-path  project root to install into (default: current directory)
#   tool          cursor (default, also Grok Build) -> .cursor/, claude -> .claude/, both -> both
#   --force       overwrite agent files that already exist with the same name
#
# Safe to run again: hook entries, .gitignore lines and the CLAUDE.md block are never duplicated,
# and existing hooks.json / settings.json files are merged, not overwritten.
set -euo pipefail

SKILL_NAME="code-review-and-tests"
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

usage() { sed -n '2,10p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

PROJECT=""
TOOL=""
FORCE=0
for arg in "$@"; do
  case "$arg" in
    -h|--help) usage; exit 0 ;;
    -f|--force) FORCE=1 ;;
    cursor|claude|both) TOOL="$arg" ;;
    -*) echo "Unknown option: $arg" >&2; usage; exit 2 ;;
    *)
      if [ -z "$PROJECT" ]; then PROJECT="$arg"
      elif [ -z "$TOOL" ]; then echo "Unknown tool: $arg (use cursor, claude or both)" >&2; exit 2
      else echo "Too many arguments: $arg" >&2; exit 2
      fi ;;
  esac
done
PROJECT="${PROJECT:-$PWD}"
TOOL="${TOOL:-cursor}"

# ---------- checks ----------
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js was not found. Install Node 18 or newer, then run this again." >&2; exit 1
fi
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 18 ]; then
  echo "Node $(node -v) is too old. This skill needs Node 18 or newer." >&2; exit 1
fi
if [ ! -d "$PROJECT" ]; then
  echo "Project folder not found: $PROJECT" >&2; exit 1
fi
PROJECT="$(cd "$PROJECT" && pwd)"
for f in SKILL.md hooks/log-prompt.mjs scripts/merge-hook-config.mjs; do
  if [ ! -e "$SRC/$f" ]; then echo "Missing $f next to this script. Run the installer from the full $SKILL_NAME folder." >&2; exit 1; fi
done

INSTALLED=()
SKIPPED=()
NOTES=()

copy_file() { # src dst  (agent files are protected unless --force)
  local src="$1" dst="$2" kind="${3:-normal}"
  mkdir -p "$(dirname "$dst")"
  if [ "$kind" = agent ] && [ -e "$dst" ] && [ "$FORCE" -ne 1 ]; then
    if cmp -s "$src" "$dst"; then SKIPPED+=("${dst#$PROJECT/} (already up to date)")
    else SKIPPED+=("${dst#$PROJECT/} (exists and differs; use --force to overwrite)"); fi
    return
  fi
  cp "$src" "$dst"
  INSTALLED+=("${dst#$PROJECT/}")
}

copy_dir() { # src dst
  local src="$1" dst="$2" f
  mkdir -p "$dst"
  while IFS= read -r -d '' f; do
    mkdir -p "$dst/$(dirname "${f#$src/}")"
    cp "$f" "$dst/${f#$src/}"
  done < <(find "$src" -type f -print0)
  INSTALLED+=("${dst#$PROJECT/}/")
}

merge_hook() { # tool config-file template
  local tool="$1" cfg="$2" tpl="$3" out
  mkdir -p "$(dirname "$cfg")"
  if ! out="$(node "$SRC/scripts/merge-hook-config.mjs" "$tool" "$cfg" "$tpl")"; then
    echo "Could not update ${cfg#$PROJECT/}. See the message above." >&2; exit 1
  fi
  if [ "$out" = added ]; then INSTALLED+=("${cfg#$PROJECT/} (hook added)"); else NOTES+=("${cfg#$PROJECT/} already had the hook"); fi
}

install_cursor() {
  local d="$PROJECT/.cursor"
  mkdir -p "$d/skills/$SKILL_NAME"
  cp "$SRC/SKILL.md" "$d/skills/$SKILL_NAME/SKILL.md"; INSTALLED+=(".cursor/skills/$SKILL_NAME/SKILL.md")
  copy_dir "$SRC/templates" "$d/skills/$SKILL_NAME/templates"
  copy_dir "$SRC/scripts" "$d/skills/$SKILL_NAME/scripts"
  local a
  for a in "$SRC"/agents/*.md; do copy_file "$a" "$d/agents/$(basename "$a")" agent; done
  copy_file "$SRC/hooks/log-prompt.mjs" "$d/hooks/log-prompt.mjs"
  copy_file "$SRC/rules/prompt-log.mdc" "$d/rules/prompt-log.mdc"
  merge_hook cursor "$d/hooks.json" "$SRC/templates/hooks.cursor.json"
}

install_claude() {
  local d="$PROJECT/.claude"
  mkdir -p "$d/skills/$SKILL_NAME"
  cp "$SRC/SKILL.md" "$d/skills/$SKILL_NAME/SKILL.md"; INSTALLED+=(".claude/skills/$SKILL_NAME/SKILL.md")
  copy_dir "$SRC/templates" "$d/skills/$SKILL_NAME/templates"
  copy_dir "$SRC/scripts" "$d/skills/$SKILL_NAME/scripts"
  local a
  for a in "$SRC"/agents/*.md; do copy_file "$a" "$d/agents/$(basename "$a")" agent; done
  copy_file "$SRC/hooks/log-prompt.mjs" "$d/hooks/log-prompt.mjs"
  merge_hook claude "$d/settings.json" "$SRC/templates/claude-settings.hooks.json"

  # CLAUDE.md: append the rule block once, between markers.
  local md="$PROJECT/CLAUDE.md" start="<!-- $SKILL_NAME:prompt-log:start -->" end="<!-- $SKILL_NAME:prompt-log:end -->"
  if [ -f "$md" ] && grep -qF "$start" "$md"; then
    NOTES+=("CLAUDE.md already had the prompt-log block")
  else
    if [ -s "$md" ] && [ -n "$(tail -c 1 "$md")" ]; then printf '\n' >> "$md"; fi
    if [ -s "$md" ]; then printf '\n' >> "$md"; fi
    {
      printf '%s\n' "$start"
      # drop the "Paste into..." hint line from the source file
      grep -v '^<!-- Paste into your project' "$SRC/rules/CLAUDE.prompt-log.md" | sed '1{/^$/d;}'
      printf '%s\n' "$end"
    } >> "$md"
    INSTALLED+=("CLAUDE.md (prompt-log block added)")
  fi
}

add_gitignore() {
  local gi="$PROJECT/.gitignore" line
  touch "$gi"
  if [ -s "$gi" ] && [ -n "$(tail -c 1 "$gi")" ]; then printf '\n' >> "$gi"; fi
  for line in ".cursor/prompts/" ".claude/prompts/"; do
    if grep -qxF -e "$line" -e "${line%/}" -e "/$line" -e "/${line%/}" "$gi"; then
      NOTES+=(".gitignore already had $line")
    else
      printf '%s\n' "$line" >> "$gi"
      INSTALLED+=(".gitignore (+ $line)")
    fi
  done
}

# Check existing hook configs before copying anything, so a broken file stops the install cleanly.
check_config() { # tool config template
  if [ -f "$2" ]; then
    local out
    if ! out="$(node "$SRC/scripts/merge-hook-config.mjs" "$1" "$2" "$3" --check 2>&1 >/dev/null)"; then
      echo "$out" >&2; echo "Nothing was installed." >&2; exit 1
    fi
  fi
}
case "$TOOL" in
  cursor|both) check_config cursor "$PROJECT/.cursor/hooks.json" "$SRC/templates/hooks.cursor.json" ;;
esac
case "$TOOL" in
  claude|both) check_config claude "$PROJECT/.claude/settings.json" "$SRC/templates/claude-settings.hooks.json" ;;
esac

echo "Installing $SKILL_NAME into $PROJECT (tool: $TOOL)"
case "$TOOL" in
  cursor) install_cursor ;;
  claude) install_claude ;;
  both) install_cursor; install_claude ;;
esac
add_gitignore

echo
echo "Installed / updated:"
for x in "${INSTALLED[@]}"; do echo "  + $x"; done
if [ "${#SKIPPED[@]}" -gt 0 ]; then echo "Skipped:"; for x in "${SKIPPED[@]}"; do echo "  - $x"; done; fi
if [ "${#NOTES[@]}" -gt 0 ]; then echo "Unchanged:"; for x in "${NOTES[@]}"; do echo "  = $x"; done; fi
cat <<EOF

Done. Next steps:
  1. Restart Cursor / Grok Build / Claude Code so it loads the new files.
  2. Send any prompt, then check that the prompts folder appeared:
       ls .cursor/prompts    (Cursor / Grok Build)   or   ls .claude/prompts    (Claude Code)
  3. Check it stays out of git:  git status   (the prompts folder must not be listed)
  4. Ask: "Review this code and add tests"
EOF
