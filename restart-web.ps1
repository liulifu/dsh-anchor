#restart-web.ps1
# Deploy helper: restart the `dsh web` server(s) so the web profile is served
# fresh on port 3080 with the current plugin composition.
# - stops EVERY running `node ... lib\bin.js web` instance (the 3080 listener
#   and any stray instances left on other ports),
# - starts one fresh server on 3080 (hidden, logged),
# - waits until the boot manifest contains the "anchor" plugin.
# Usage:  pwsh -File restart-web.ps1
$ErrorActionPreference = "Stop"

$delaySeconds = 20
$port = 3080
$dshHome = Join-Path $env:USERPROFILE ".dsh"
$dshDir = Join-Path $env:APPDATA "npm\node_modules\@deepseek-ai\dsh"
$nodeExe = "C:\Program Files\nodejs\node.exe"
$stdoutLog = "$dshHome\anchor-web-restart.out.log"
$stderrLog = "$dshHome\anchor-web-restart.err.log"

Write-Host "[anchor] waiting $delaySeconds s, then restarting all dsh web instances on port $port..."
Start-Sleep -Seconds $delaySeconds

# --- 1) stop every running `dsh web` (node ... bin.js web) ---
$targets = Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
    Where-Object { $_.CommandLine -match "bin\.js" -and $_.CommandLine -match "\bweb\b" }
foreach ($t in $targets) {
    Write-Host "[anchor] stopping dsh web pid $($t.ProcessId)"
    Stop-Process -Id $t.ProcessId -Force -ErrorAction SilentlyContinue
}
# also force-free the port if anything still listens on it
for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 500
    $listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $listener) { break }
    Stop-Process -Id $listener.OwningProcess -Force -ErrorAction SilentlyContinue
}

# --- 2) start one fresh server on the port ---
$env:DSH_HOME = $dshHome
Set-Location $dshDir
Write-Host "[anchor] starting node bin.js web (logs: $stdoutLog / $stderrLog)"
$proc = Start-Process -FilePath $nodeExe `
    -ArgumentList "lib\bin.js", "web" `
    -WorkingDirectory $dshDir `
    -RedirectStandardOutput $stdoutLog `
    -RedirectStandardError $stderrLog `
    -WindowStyle Hidden -PassThru
Write-Host "[anchor] started new server pid $($proc.Id)"

# --- 3) wait for the boot manifest to include anchor ---
for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Milliseconds 500
    try {
        $html = (Invoke-WebRequest -Uri "http://127.0.0.1:$port/" -UseBasicParsing -TimeoutSec 2).Content
        if ($html -match 'anchor') {
            Write-Host "[anchor] OK: boot manifest includes 'anchor' at http://127.0.0.1:$port/ (pid $($proc.Id))"
            exit 0
        }
        if ($html -match 'DeepSeek Harness') { Write-Host "[anchor] server up; waiting for anchor entry..." }
    } catch {
        # server still starting
    }
}
Write-Host "[anchor] WARN: server is up but 'anchor' was not found in the boot manifest; check $stderrLog"
exit 1
