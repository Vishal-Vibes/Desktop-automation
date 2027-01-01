$stateDir = Join-Path $env:LOCALAPPDATA 'Sarvy\state'
$pidFiles = @('frontend.pid', 'backend.pid')

foreach ($file in $pidFiles) {
    $path = Join-Path $stateDir $file
    if (-not (Test-Path $path)) { continue }

    $processIdValue = 0
    $raw = Get-Content $path -ErrorAction SilentlyContinue | Select-Object -First 1
    if ([int]::TryParse([string]$raw, [ref]$processIdValue)) {
        $process = Get-Process -Id $processIdValue -ErrorAction SilentlyContinue
        if ($process) {
            & taskkill.exe /PID $processIdValue /T /F | Out-Null
            Write-Host "Stopped Sarvy process $processIdValue."
        }
    }
    Remove-Item $path -Force -ErrorAction SilentlyContinue
}
Write-Host 'Sarvy local services stopped.'
