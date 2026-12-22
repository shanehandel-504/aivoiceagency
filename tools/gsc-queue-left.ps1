# gsc-queue-left.ps1 - Left PC helper for the daily Search Console "Request Indexing" quota.
# Opens each URL from tools/gsc-priority-queue-<date>.json in the signed-in Chrome, one at a time.
# Uses today's list. Pass -Date 2026-12-23 for another day.
# You click "Request Indexing" on each page, then press Enter here for the next one.
# Stop when Google says "Quota exceeded" and carry the rest to the next day.
# Usage:  powershell -ExecutionPolicy Bypass -File gsc-queue-left.ps1 [-Date yyyy-MM-dd] [-Start 1] [-Dry]
param([int]$Start = 1, [switch]$Dry, [string]$Date = (Get-Date -Format 'yyyy-MM-dd'))
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$qf = Join-Path $here "gsc-priority-queue-$Date.json"
if (-not (Test-Path $qf)) { Write-Host "No list for $Date in $here"; exit 1 }
$q = Get-Content $qf -Raw -Encoding UTF8 | ConvertFrom-Json
$n = 0
foreach ($g in $q.queue) {
  foreach ($u in $g.urls) {
    $n++
    if ($n -lt $Start) { continue }
    $link = 'https://search.google.com/search-console/inspect?resource_id=' + [uri]::EscapeDataString($g.property) + '&id=' + [uri]::EscapeDataString($u)
    Write-Host ("{0,2}. {1}" -f $n, $u)
    if ($Dry) { Write-Host "    $link"; continue }
    Start-Process 'chrome.exe' $link
    $a = Read-Host '    Click Request Indexing, then press Enter (q to stop)'
    if ($a -eq 'q') { Write-Host "Stopped at $n. Next time run with -Start $n"; exit }
  }
}
Write-Host "Done: $n URLs."
