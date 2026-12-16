param([Parameter(Mandatory = $true)][string]$JobPath)

# ASCII-only PowerPoint COM driver used by verify-powerpoint.mts.
# Reads a UTF-8 JSON job, writes a UTF-8 JSON result. It never opens user documents:
# every path comes from the caller's TEMP verification directory.
$ErrorActionPreference = 'Stop'
$job = Get-Content -Raw -LiteralPath $JobPath -Encoding UTF8 | ConvertFrom-Json
$result = [ordered]@{ ok = $false; action = [string]$job.action }
$app = $null
$pres = $null

function Export-Slides($presentation, $pngPaths) {
    $count = [int]$presentation.Slides.Count
    $paths = @($pngPaths)
    if ($paths.Count -ne $count) { throw "pngPaths count $($paths.Count) != slide count $count" }
    for ($i = 1; $i -le $count; $i++) {
        $slide = $presentation.Slides.Item($i)
        $slide.Export([string]$paths[$i - 1], 'PNG', 1600, 900)
    }
    return $count
}

try {
    $result.existingPowerPointIds = @(Get-Process POWERPNT -ErrorAction SilentlyContinue | ForEach-Object { [int]$_.Id })
    if ($job.checkInstalled) {
        Add-Type -AssemblyName System.Drawing
        $installed = @((New-Object System.Drawing.Text.InstalledFontCollection).Families | ForEach-Object { [string]$_.Name })
        $wanted = @($job.targetFamilies)
        $result.installedTargets = @($wanted | Where-Object { $installed -contains $_ })
        $result.installedFontFamilyCount = $installed.Count
    }
    $app = New-Object -ComObject PowerPoint.Application
    $app.DisplayAlerts = 1
    $result.version = [string]$app.Version
    $result.build = [string]$app.Build
    if ($job.action -eq 'create') {
        $pres = $app.Presentations.Add(-1)
        $pres.PageSetup.SlideWidth = 960
        $pres.PageSetup.SlideHeight = 540
        $slideIndex = 0
        foreach ($slideSpec in @($job.slides)) {
            $slideIndex++
            $slide = $pres.Slides.Add($slideIndex, 12)
            foreach ($box in @($slideSpec.boxes)) {
                $shape = $slide.Shapes.AddTextbox(1, [single]$box.left, [single]$box.top, [single]$box.width, [single]$box.height)
                $shape.TextFrame.WordWrap = 0
                $tr = $shape.TextFrame.TextRange
                $tr.Text = [string]$box.text
                $family = [string]$box.family
                $tr.Font.Name = $family
                $tr.Font.NameFarEast = $family
                $tr.Font.NameAscii = $family
                $tr.Font.Size = [single]$box.size
                if ($box.bold -eq $true) { $tr.Font.Bold = -1 } else { $tr.Font.Bold = 0 }
                if ($null -ne $box.rgb) { $tr.Font.Color.RGB = [int]$box.rgb }
            }
        }
        $pres.SaveAs([string]$job.pptxPath, 24)
        $result.slideCount = Export-Slides $pres @($job.pngPaths)
        $result.pptxBytes = [int64](Get-Item -LiteralPath ([string]$job.pptxPath)).Length
        $result.ok = $true
    } elseif ($job.action -eq 'inspect') {
        $pres = $app.Presentations.Open([string]$job.pptxPath, -1, 0, -1)
        $result.slideCount = [int]$pres.Slides.Count
        $fonts = @()
        foreach ($f in $pres.Fonts) {
            $fonts += [ordered]@{ name = [string]$f.Name; embedded = [int]$f.Embedded; bold = [int]$f.Bold; italic = [int]$f.Italic }
        }
        $result.fonts = $fonts
        if ($job.pngPaths) { $result.slideCount = Export-Slides $pres @($job.pngPaths) }
        if ($job.resavePath) {
            $pres.SaveAs([string]$job.resavePath, 24)
            $result.resavedBytes = [int64](Get-Item -LiteralPath ([string]$job.resavePath)).Length
        }
        $result.ok = $true
    } else {
        throw "unknown action: $($job.action)"
    }
} catch {
    $result.error = $_.Exception.ToString()
} finally {
    if ($pres) {
        try { $pres.Close() } catch {}
        try { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($pres) } catch {}
        $pres = $null
    }
    if ($app) {
        try { $app.Quit() } catch {}
        try { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($app) } catch {}
        $app = $null
    }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
    [GC]::Collect()
    # COM wrappers held by PowerShell variables are released when this process exits; the Node
    # caller waits for POWERPNT.EXE after spawnSync returns rather than blocking here.
    $result.powerPointIdsAtScriptExit = @(Get-Process POWERPNT -ErrorAction SilentlyContinue | ForEach-Object { [int]$_.Id })
    $json = $result | ConvertTo-Json -Depth 8
    [IO.File]::WriteAllText([string]$job.resultPath, $json, (New-Object Text.UTF8Encoding($false)))
}
