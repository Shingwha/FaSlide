param(
  [Parameter(Mandatory = $true)][string]$Src,
  [Parameter(Mandatory = $true)][string]$Out,
  [int]$Width = 1440,
  [int]$Height = 810
)

# Acceptance evidence helper: opens a real .pptx in desktop PowerPoint, reports the slide count
# and the Office font records, and exports one PNG per slide. This is an external verification
# tool only — it is not a runtime dependency of FaSlide and never a preview backend.
$ErrorActionPreference = 'Stop'
$Src = [System.IO.Path]::GetFullPath($Src)
$Out = [System.IO.Path]::GetFullPath($Out)
if (-not (Test-Path -LiteralPath $Src)) { throw "PPTX not found: $Src" }
if (Get-Process -Name POWERPNT -ErrorAction SilentlyContinue) {
  throw 'A POWERPNT process is already running. Close it before running this acceptance helper so it never attaches to or quits your session.'
}
New-Item -ItemType Directory -Force -Path $Out | Out-Null
Get-ChildItem -LiteralPath $Out -Filter 'slide-*.png' -ErrorAction SilentlyContinue | Remove-Item -Force
$ppt = $null
$pres = $null
try {
  $ppt = New-Object -ComObject PowerPoint.Application
  $pres = $ppt.Presentations.Open($Src, $true, $false, $false)
  $fonts = @()
  for ($i = 1; $i -le $pres.Fonts.Count; $i++) {
    $f = $pres.Fonts.Item($i)
    $embedded = $null
    try { $embedded = $f.Embedded } catch {}
    $fonts += [ordered]@{ name = $f.Name; embedded = $embedded }
  }
  foreach ($slide in $pres.Slides) {
    $name = 'slide-{0:D2}.png' -f $slide.SlideIndex
    $slide.Export((Join-Path $Out $name), 'PNG', $Width, $Height)
  }
  $result = [ordered]@{
    ok = $true
    source = $Src
    outDir = $Out
    slideCount = $pres.Slides.Count
    fonts = $fonts
    rendered = @($pres.Slides | ForEach-Object { 'slide-{0:D2}.png' -f $_.SlideIndex })
  }
  $json = $result | ConvertTo-Json -Depth 6
  [System.IO.File]::WriteAllText((Join-Path $Out 'result.json'), $json, [System.Text.UTF8Encoding]::new($false))
  Write-Output $json
} finally {
  if ($pres) {
    try { $pres.Close() } catch {}
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($pres) | Out-Null
  }
  if ($ppt) {
    try { $ppt.Quit() } catch {}
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($ppt) | Out-Null
  }
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
}
