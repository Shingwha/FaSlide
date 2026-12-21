<#
.SYNOPSIS
  Uninstall the FaSlide CLI while preserving downloaded fonts by default.

.DESCRIPTION
  Removes the FaSlide CLI home and its user PATH entry. Downloaded fonts under
  ~/.faslide/assets/fonts are preserved unless -PurgeFontCache is specified.

.Usage
  powershell -ExecutionPolicy Bypass -File uninstall.ps1 -DryRun
  powershell -ExecutionPolicy Bypass -File uninstall.ps1 -Yes
  powershell -ExecutionPolicy Bypass -File uninstall.ps1 -Yes -PurgeFontCache
#>
[CmdletBinding()]
param(
  [string]$InstallHome = "",
  [switch]$DryRun,
  [switch]$Yes,
  [switch]$PurgeFontCache
)

$ErrorActionPreference = "Stop"
$HomeDir = if ($InstallHome) { $InstallHome } elseif ($env:FASLIDE_CLI_HOME) { $env:FASLIDE_CLI_HOME } else { Join-Path $env:USERPROFILE ".faslide\cli" }
$HomeDir = [IO.Path]::GetFullPath($HomeDir)
$BinDir = Join-Path $HomeDir "bin"
$FontHome = if ($env:FASLIDE_HOME) { $env:FASLIDE_HOME } else { Join-Path $env:USERPROFILE ".faslide" }
$FontCache = Join-Path $FontHome "assets\fonts"

$actions = @(
  "remove CLI home: $HomeDir",
  "remove user PATH entry: $BinDir"
)
if ($PurgeFontCache) { $actions += "remove font cache: $FontCache" }
else { $actions += "preserve font cache: $FontCache" }

if ($DryRun -or -not $Yes) {
  Write-Host "FaSlide CLI uninstall preview:"
  $actions | ForEach-Object { Write-Host "  - $_" }
  if (-not $DryRun) { Write-Host "Re-run with -Yes to confirm." }
  exit 0
}

if (Test-Path -LiteralPath $HomeDir) {
  Remove-Item -LiteralPath $HomeDir -Recurse -Force
}
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ($userPath) {
  $parts = @($userPath -split ';' | Where-Object { $_ -and $_.TrimEnd('\') -ine $BinDir.TrimEnd('\') })
  [Environment]::SetEnvironmentVariable("Path", ($parts -join ';'), "User")
}
if ($PurgeFontCache -and (Test-Path -LiteralPath $FontCache)) {
  Remove-Item -LiteralPath $FontCache -Recurse -Force
}
Write-Host "FaSlide CLI uninstalled."
Write-Host "  removed: $HomeDir"
if ($PurgeFontCache) { Write-Host "  removed font cache: $FontCache" }
else { Write-Host "  preserved font cache: $FontCache" }
