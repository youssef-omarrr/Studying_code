<#
Installs the code-review-and-tests skill into a project (Windows PowerShell 5.1 or PowerShell 7+).

Usage: .\install.ps1 [project-path] [cursor|claude|both] [-Force]
  project-path  project root to install into (default: current directory)
  tool          cursor (default, also Grok Build) -> .cursor/, claude -> .claude/, both -> both
  -Force        overwrite agent files that already exist with the same name

Safe to run again: hook entries, .gitignore lines and the CLAUDE.md block are never duplicated,
and existing hooks.json / settings.json files are merged, not overwritten.
#>
[CmdletBinding()]
param(
  [Parameter(Position = 0)][string]$ProjectPath = "",
  [Parameter(Position = 1)][string]$Tool = "",
  [switch]$Force
)

$ErrorActionPreference = "Stop"
$SkillName = "code-review-and-tests"
$Src = $PSScriptRoot
$Tools = @("cursor", "claude", "both")

# "install.ps1 claude" means tool = claude, project = current directory
if ($Tools -contains $ProjectPath.ToLower() -and -not $Tool) { $Tool = $ProjectPath; $ProjectPath = "" }
if (-not $ProjectPath) { $ProjectPath = (Get-Location).Path }
if (-not $Tool) { $Tool = "cursor" }
$Tool = $Tool.ToLower()
if ($Tools -notcontains $Tool) { Write-Error "Unknown tool '$Tool'. Use cursor, claude or both."; exit 2 }

# ---------- checks ----------
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { Write-Host "Node.js was not found. Install Node 18 or newer, then run this again." -ForegroundColor Red; exit 1 }
$nodeVersion = (& node -p "process.versions.node").Trim()
$nodeMajor = [int]($nodeVersion.Split(".")[0])
if ($nodeMajor -lt 18) { Write-Host "Node $nodeVersion is too old. This skill needs Node 18 or newer." -ForegroundColor Red; exit 1 }
if (-not (Test-Path -LiteralPath $ProjectPath -PathType Container)) { Write-Host "Project folder not found: $ProjectPath" -ForegroundColor Red; exit 1 }
$Project = (Resolve-Path -LiteralPath $ProjectPath).Path
foreach ($f in @("SKILL.md", "hooks\log-prompt.mjs", "scripts\merge-hook-config.mjs")) {
  if (-not (Test-Path -LiteralPath (Join-Path $Src $f))) { Write-Host "Missing $f next to this script. Run the installer from the full $SkillName folder." -ForegroundColor Red; exit 1 }
}

$script:Installed = New-Object System.Collections.Generic.List[string]
$script:Skipped = New-Object System.Collections.Generic.List[string]
$script:Notes = New-Object System.Collections.Generic.List[string]
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Rel([string]$p) {
  $r = $p
  if ($p.StartsWith($Project, [System.StringComparison]::OrdinalIgnoreCase)) { $r = $p.Substring($Project.Length).TrimStart("\", "/") }
  return $r.Replace("\", "/")
}
function EnsureDir([string]$d) { if (-not (Test-Path -LiteralPath $d)) { New-Item -ItemType Directory -Path $d -Force | Out-Null } }

function CopyOne([string]$from, [string]$to, [switch]$Agent) {
  EnsureDir (Split-Path -Parent $to)
  if ($Agent -and (Test-Path -LiteralPath $to) -and -not $Force) {
    $same = (Get-FileHash -LiteralPath $from).Hash -eq (Get-FileHash -LiteralPath $to).Hash
    if ($same) { $script:Skipped.Add("$(Rel $to) (already up to date)") }
    else { $script:Skipped.Add("$(Rel $to) (exists and differs; use -Force to overwrite)") }
    return
  }
  Copy-Item -LiteralPath $from -Destination $to -Force
  $script:Installed.Add((Rel $to))
}

function CopyTree([string]$from, [string]$to) {
  EnsureDir $to
  Get-ChildItem -LiteralPath $from -Recurse -File | ForEach-Object {
    $rel = $_.FullName.Substring($from.Length).TrimStart("\", "/")
    $dest = Join-Path $to $rel
    EnsureDir (Split-Path -Parent $dest)
    Copy-Item -LiteralPath $_.FullName -Destination $dest -Force
  }
  $script:Installed.Add("$(Rel $to)/")
}

function MergeHook([string]$toolName, [string]$cfg, [string]$tpl) {
  EnsureDir (Split-Path -Parent $cfg)
  $out = & node (Join-Path $Src "scripts\merge-hook-config.mjs") $toolName $cfg $tpl
  if ($LASTEXITCODE -ne 0) { Write-Host "Could not update $(Rel $cfg). See the message above." -ForegroundColor Red; exit 1 }
  if ("$out".Trim() -eq "added") { $script:Installed.Add("$(Rel $cfg) (hook added)") } else { $script:Notes.Add("$(Rel $cfg) already had the hook") }
}

function InstallCursor {
  $d = Join-Path $Project ".cursor"
  $s = Join-Path $d "skills\$SkillName"
  EnsureDir $s
  Copy-Item -LiteralPath (Join-Path $Src "SKILL.md") -Destination (Join-Path $s "SKILL.md") -Force
  $script:Installed.Add(".cursor/skills/$SkillName/SKILL.md")
  CopyTree (Join-Path $Src "templates") (Join-Path $s "templates")
  CopyTree (Join-Path $Src "scripts") (Join-Path $s "scripts")
  Get-ChildItem -LiteralPath (Join-Path $Src "agents") -Filter *.md -File | ForEach-Object { CopyOne $_.FullName (Join-Path $d "agents\$($_.Name)") -Agent }
  CopyOne (Join-Path $Src "hooks\log-prompt.mjs") (Join-Path $d "hooks\log-prompt.mjs")
  CopyOne (Join-Path $Src "rules\prompt-log.mdc") (Join-Path $d "rules\prompt-log.mdc")
  MergeHook "cursor" (Join-Path $d "hooks.json") (Join-Path $Src "templates\hooks.cursor.json")
}

function InstallClaude {
  $d = Join-Path $Project ".claude"
  $s = Join-Path $d "skills\$SkillName"
  EnsureDir $s
  Copy-Item -LiteralPath (Join-Path $Src "SKILL.md") -Destination (Join-Path $s "SKILL.md") -Force
  $script:Installed.Add(".claude/skills/$SkillName/SKILL.md")
  CopyTree (Join-Path $Src "templates") (Join-Path $s "templates")
  CopyTree (Join-Path $Src "scripts") (Join-Path $s "scripts")
  Get-ChildItem -LiteralPath (Join-Path $Src "agents") -Filter *.md -File | ForEach-Object { CopyOne $_.FullName (Join-Path $d "agents\$($_.Name)") -Agent }
  CopyOne (Join-Path $Src "hooks\log-prompt.mjs") (Join-Path $d "hooks\log-prompt.mjs")
  MergeHook "claude" (Join-Path $d "settings.json") (Join-Path $Src "templates\claude-settings.hooks.json")

  # CLAUDE.md: append the rule block once, between markers.
  $md = Join-Path $Project "CLAUDE.md"
  $start = "<!-- $SkillName" + ":prompt-log:start -->"
  $end = "<!-- $SkillName" + ":prompt-log:end -->"
  $existing = ""
  if (Test-Path -LiteralPath $md) { $existing = [System.IO.File]::ReadAllText($md) }
  if ($existing.Contains($start)) {
    $script:Notes.Add("CLAUDE.md already had the prompt-log block")
  } else {
    $rule = [System.IO.File]::ReadAllText((Join-Path $Src "rules\CLAUDE.prompt-log.md"))
    $rule = ($rule -replace "(?m)^<!-- Paste into your project[^\r\n]*\r?\n", "").TrimStart([char[]]@([char]13, [char]10)).TrimEnd([char[]]@([char]13, [char]10))
    $nl = if ($existing.Contains("`r`n")) { "`r`n" } else { "`n" }
    $prefix = ""
    if ($existing.Length -gt 0) {
      if (-not ($existing.EndsWith("`n"))) { $prefix += $nl }
      $prefix += $nl
    }
    [System.IO.File]::AppendAllText($md, $prefix + $start + $nl + $rule + $nl + $end + $nl, $Utf8NoBom)
    $script:Installed.Add("CLAUDE.md (prompt-log block added)")
  }
}

function AddGitignore {
  $gi = Join-Path $Project ".gitignore"
  $text = ""
  if (Test-Path -LiteralPath $gi) { $text = [System.IO.File]::ReadAllText($gi) }
  $nl = if ($text.Contains("`r`n")) { "`r`n" } else { "`n" }
  $lines = @($text -split "\r?\n" | ForEach-Object { $_.Trim() })
  $add = ""
  if ($text.Length -gt 0 -and -not $text.EndsWith("`n")) { $add += $nl }
  foreach ($line in @(".cursor/prompts/", ".claude/prompts/")) {
    $bare = $line.TrimEnd("/")
    if (($lines -contains $line) -or ($lines -contains $bare) -or ($lines -contains "/$line") -or ($lines -contains "/$bare")) {
      $script:Notes.Add(".gitignore already had $line")
    } else {
      $add += $line + $nl
      $script:Installed.Add(".gitignore (+ $line)")
    }
  }
  if ($add.Length -gt 0) { [System.IO.File]::AppendAllText($gi, $add, $Utf8NoBom) }
}

# Check existing hook configs before copying anything, so a broken file stops the install cleanly.
function CheckConfig([string]$toolName, [string]$cfg, [string]$tpl) {
  if (Test-Path -LiteralPath $cfg) {
    $null = & node (Join-Path $Src "scripts\merge-hook-config.mjs") $toolName $cfg $tpl --check
    if ($LASTEXITCODE -ne 0) { Write-Host "Nothing was installed." -ForegroundColor Red; exit 1 }
  }
}
if ($Tool -in @("cursor", "both")) { CheckConfig "cursor" (Join-Path $Project ".cursor\hooks.json") (Join-Path $Src "templates\hooks.cursor.json") }
if ($Tool -in @("claude", "both")) { CheckConfig "claude" (Join-Path $Project ".claude\settings.json") (Join-Path $Src "templates\claude-settings.hooks.json") }

Write-Host "Installing $SkillName into $Project (tool: $Tool)"
switch ($Tool) {
  "cursor" { InstallCursor }
  "claude" { InstallClaude }
  "both" { InstallCursor; InstallClaude }
}
AddGitignore

Write-Host ""
Write-Host "Installed / updated:"
$script:Installed | ForEach-Object { Write-Host "  + $_" }
if ($script:Skipped.Count -gt 0) { Write-Host "Skipped:"; $script:Skipped | ForEach-Object { Write-Host "  - $_" } }
if ($script:Notes.Count -gt 0) { Write-Host "Unchanged:"; $script:Notes | ForEach-Object { Write-Host "  = $_" } }
Write-Host @"

Done. Next steps:
  1. Restart Cursor / Grok Build / Claude Code so it loads the new files.
  2. Send any prompt, then check that the prompts folder appeared:
       dir .cursor\prompts    (Cursor / Grok Build)   or   dir .claude\prompts    (Claude Code)
  3. Check it stays out of git:  git status   (the prompts folder must not be listed)
  4. Ask: "Review this code and add tests"
"@
