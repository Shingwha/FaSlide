<#
.SYNOPSIS
  FaSlide CLI installer for Windows (PowerShell 5.1+). Installs the CLI runtime only.

.DESCRIPTION
  Downloads (or uses a local) self-contained faslide-runtime-win32-<arch>.zip, verifies SHA256
  against SHA256SUMS, installs it under ~/.faslide/cli/versions/<version>, switches current.txt,
  writes faslide.cmd plus a POSIX sh launcher (for Git Bash) and optionally adds the launcher
  directory to USER PATH.
  It never runs npm, installs skills, downloads fonts, or creates projects. Use `faslide skill install`
  after installing the CLI to install the SKILL into your agent directory.

  Usage:
    powershell -ExecutionPolicy Bypass -File install.ps1
    powershell -ExecutionPolicy Bypass -File install.ps1 -ArchivePath .\faslide-runtime-win32-x64.zip
    powershell -ExecutionPolicy Bypass -File install.ps1 -Repo owner/repo -Version 0.1.0
    powershell -ExecutionPolicy Bypass -File install.ps1 -InstallHome D:\sf-cli -NoPath
#>
[CmdletBinding()]
param(
  [string]$Version = "",
  [string]$InstallHome = "",
  [string]$ArchivePath = "",
  [string]$Repo = "",
  [switch]$Force,
  [switch]$DryRun,
  [switch]$NoPath
)

$ErrorActionPreference = "Stop"
# Replace with the public repository once provided; env FASLIDE_REPO or -Repo also work.
$DefaultRepo = "Shingwha/FaSlide"
if (-not $Repo) { $Repo = if ($env:FASLIDE_REPO) { $env:FASLIDE_REPO } else { $DefaultRepo } }

function Say([string]$m) { Write-Host $m }
function Die([string]$m) { Write-Error $m; exit 1 }

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { Die "Node.js >= 22 was not found on PATH. Install Node.js first, then re-run this installer." }
$nodeVersion = (& node -p "process.versions.node").Trim()
$nodeMajor = [int]($nodeVersion.Split('.')[0])
if ($nodeMajor -lt 22) { Die "Node.js >= 22 is required (found $nodeVersion)." }

$arch = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
$arch = switch ($arch.ToUpperInvariant()) { "AMD64" { "x64" } "ARM64" { "arm64" } default { Die "Unsupported Windows architecture: $arch" } }
$assetName = "faslide-runtime-win32-$arch.zip"

if ($InstallHome) { $HomeDir = $InstallHome }
elseif ($env:FASLIDE_CLI_HOME) { $HomeDir = $env:FASLIDE_CLI_HOME }
else { $HomeDir = Join-Path $env:USERPROFILE ".faslide\cli" }
$HomeDir = [IO.Path]::GetFullPath($HomeDir)
$versionsDir = Join-Path $HomeDir "versions"
$binDir = Join-Path $HomeDir "bin"
$isLocal = [bool]$ArchivePath
$remoteRepo = ($Repo -and $Repo -ne "OWNER/REPO")
if (-not $isLocal -and -not $remoteRepo) { Die "Remote repository is not configured yet. Pass -ArchivePath <runtime zip> for local install, or -Repo owner/repo / `$env:FASLIDE_REPO." }
if ($Version) { $Version = $Version.TrimStart("v") }
if ($Version -and $Version -notmatch '^[0-9A-Za-z._-]+$') { Die "Invalid version: $Version" }
# Latest release is downloaded via GitHub's /releases/latest/download redirect (no API, no rate limit).
if ($DryRun) {
  Say "FaSlide CLI installer (dry-run)"
  Say "  home    : $HomeDir"
  Say "  asset   : $assetName"
  if ($isLocal) { Say "  archive : $ArchivePath" } elseif ($Version) { Say "  source  : https://github.com/$Repo/releases/download/v$Version/$assetName" } else { Say "  source  : https://github.com/$Repo/releases/latest/download/$assetName" }
  Say "  Node    : $nodeVersion"
  Say "  actions : download/verify -> unpack versions/<version> -> write current.txt + faslide.cmd + faslide -> add bin to user PATH (unless -NoPath)"
  exit 0
}

$tmp = Join-Path $HomeDir ("tmp\install-" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$zipPath = Join-Path $tmp $assetName
$sumsPath = Join-Path $tmp "SHA256SUMS"
try {
  if ($isLocal) {
    $resolved = (Resolve-Path -LiteralPath $ArchivePath).Path
    Copy-Item -LiteralPath $resolved -Destination $zipPath -Force
    $localSums = Join-Path (Split-Path -Parent $resolved) "SHA256SUMS"
    if (-not (Test-Path -LiteralPath $localSums)) { Die "SHA256SUMS not found beside $resolved" }
    Copy-Item -LiteralPath $localSums -Destination $sumsPath -Force
  } else {
    $base = if ($Version) { "https://github.com/$Repo/releases/download/v$Version" } else { "https://github.com/$Repo/releases/latest/download" }
    Say "Downloading $assetName ..."
    Invoke-WebRequest -UseBasicParsing -Uri "$base/$assetName" -OutFile $zipPath -Headers @{ "User-Agent" = "FaSlide-installer" }
    Invoke-WebRequest -UseBasicParsing -Uri "$base/SHA256SUMS" -OutFile $sumsPath -Headers @{ "User-Agent" = "FaSlide-installer" }
  }
  $expected = $null
  foreach ($line in Get-Content -LiteralPath $sumsPath) {
    if ($line -match '^([0-9a-fA-F]{64})\s+\*?(.+)$') {
      $hash = $Matches[1].ToLowerInvariant(); $name = $Matches[2].Trim()
      if ($name -eq $assetName) { $expected = $hash; break }
    }
  }
  if (-not $expected) { Die "SHA256 entry for $assetName not found in SHA256SUMS" }
  $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $zipPath).Hash.ToLowerInvariant()
  if ($actual -ne $expected) { Die "SHA256 mismatch for $assetName" }
  Say "SHA256 verified: $actual"

  $stage = Join-Path $tmp "stage"
  New-Item -ItemType Directory -Force -Path $stage | Out-Null
  Expand-Archive -LiteralPath $zipPath -DestinationPath $stage -Force
  $manifestPath = Join-Path $stage "VERSION.json"
  if (-not (Test-Path -LiteralPath $manifestPath)) { Die "Malformed runtime archive: VERSION.json missing" }
  if (-not (Test-Path -LiteralPath (Join-Path $stage "bin\faslide.mjs"))) { Die "Malformed runtime archive: bin\faslide.mjs missing" }
  $info = Get-Content -Raw -LiteralPath $manifestPath | ConvertFrom-Json
  $runtimeVersion = [string]$info.version
  if (-not $runtimeVersion) { Die "Malformed runtime archive: version missing" }
  if ($Version -and $runtimeVersion -ne $Version) { Die "Version mismatch: requested $Version, archive is $runtimeVersion" }
  $Version = $runtimeVersion

  New-Item -ItemType Directory -Force -Path $versionsDir, $binDir | Out-Null
  $target = Join-Path $versionsDir $Version
  if ((Test-Path -LiteralPath $target) -and $Force) { Remove-Item -LiteralPath $target -Recurse -Force }
  if (-not (Test-Path -LiteralPath $target)) { Move-Item -LiteralPath $stage -Destination $target }

  [IO.File]::WriteAllText((Join-Path $HomeDir "current.txt"), "$Version`n", [Text.Encoding]::ASCII)
  $launcher = @(
    '@echo off'
    'setlocal'
    'set "SF_CLI_HOME=%~dp0.."'
    'set /p SF_VERSION=<"%SF_CLI_HOME%\current.txt"'
    'node "%SF_CLI_HOME%\versions\%SF_VERSION%\bin\faslide.mjs" %*'
  ) -join "`r`n"
  [IO.File]::WriteAllText((Join-Path $binDir "faslide.cmd"), $launcher + "`r`n", [Text.Encoding]::ASCII)
  $posixLauncher = @(
    '#!/bin/sh'
    'SF_CLI_HOME="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"'
    'SF_VERSION="$(tr -d "\r\n" < "$SF_CLI_HOME/current.txt")"'
    'exec node "$SF_CLI_HOME/versions/$SF_VERSION/bin/faslide.mjs" "$@"'
  ) -join "`n"
  [IO.File]::WriteAllText((Join-Path $binDir "faslide"), $posixLauncher + "`n", [Text.Encoding]::ASCII)
  if (-not $NoPath) {
    $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
    $parts = @($userPath -split ';' | Where-Object { $_ })
    if ($parts -notcontains $binDir) {
      [Environment]::SetEnvironmentVariable("Path", (($parts + $binDir) -join ';'), "User")
      Say "Added to user PATH: $binDir"
    }
  }
  $env:Path = "$binDir;$env:Path"
  & node (Join-Path $target "bin\faslide.mjs") --help | Select-Object -First 3 | Out-Host
  Say "FaSlide CLI $Version installed."
  Say "  runtime : $target"
  Say "  launcher: $binDir\faslide.cmd"
  Say "  git bash: $binDir\faslide"
  if (-not $NoPath) { Say "Open a new terminal, then run: faslide skill install" } else { Say "Run a launcher directly: $binDir\faslide.cmd (Windows) or $binDir\faslide (Git Bash)" }
  Say "Later, check updates with: faslide update check"
  Say "Uninstall with uninstall.ps1; downloaded fonts are preserved by default."
} finally {
  if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
