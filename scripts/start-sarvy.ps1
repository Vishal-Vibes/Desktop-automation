$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$backendDir = Join-Path $repoRoot 'backend'
$venvPython = Join-Path $backendDir '.venv\Scripts\python.exe'
$envFile = Join-Path $backendDir '.env'
$logsDir = Join-Path $env:LOCALAPPDATA 'Sarvy\logs'
$stateDir = Join-Path $env:LOCALAPPDATA 'Sarvy\state'
$backendPidFile = Join-Path $stateDir 'backend.pid'
$frontendPidFile = Join-Path $stateDir 'frontend.pid'
$backendUrl = 'http://127.0.0.1:8000'
$frontendUrl = 'http://127.0.0.1:8443'

New-Item -ItemType Directory -Force -Path $logsDir, $stateDir | Out-Null

function Test-Backend {
    try {
        $health = Invoke-RestMethod -Uri "$backendUrl/api/v1/health" -TimeoutSec 2
        return ($health.success -eq $true -and $health.data.status -eq 'ok')
    }
    catch {
        return $false
    }
}

function Test-Frontend {
    try {
        $response = Invoke-WebRequest -UseBasicParsing -Uri $frontendUrl -TimeoutSec 2
        return ($response.StatusCode -eq 200)
    }
    catch {
        return $false
    }
}

if (-not (Get-Command py -ErrorAction SilentlyContinue)) {
    throw 'Python launcher (py) was not found. Install Python 3.11 or later and retry.'
}
if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    throw 'pnpm was not found. Install Node.js and pnpm, then retry.'
}

if (-not (Test-Path $venvPython)) {
    Write-Host 'Creating the local Python environment…'
    Push-Location $backendDir
    try {
        & py -3 -m venv .venv
        if ($LASTEXITCODE -ne 0) { throw 'Could not create the Python virtual environment.' }
    }
    finally { Pop-Location }
}

if (-not (Test-Path (Join-Path $backendDir '.venv\Scripts\uvicorn.exe'))) {
    Write-Host 'Installing backend dependencies (first run)…'
    Push-Location $backendDir
    try {
        & $venvPython -m pip install --upgrade pip
        if ($LASTEXITCODE -ne 0) { throw 'Could not upgrade pip.' }
        & $venvPython -m pip install -r requirements.txt
        if ($LASTEXITCODE -ne 0) { throw 'Backend dependency installation failed.' }
    }
    finally { Pop-Location }
}

if (-not (Test-Path $envFile)) {
    Copy-Item (Join-Path $backendDir '.env.example') $envFile
    Write-Host 'Created backend\.env from the example. Add your AI key there to enable AI features.'
}

if (-not (Test-Path (Join-Path $repoRoot 'node_modules\.bin\vite.cmd'))) {
    Write-Host 'Installing frontend dependencies (first run)…'
    Push-Location $repoRoot
    try {
        & pnpm install
        if ($LASTEXITCODE -ne 0) { throw 'Frontend dependency installation failed.' }
    }
    finally { Pop-Location }
}

if (-not (Test-Backend)) {
    Write-Host 'Starting the local API…'
    $backendProcess = Start-Process -FilePath $venvPython -ArgumentList @('-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', '8000') -WorkingDirectory $backendDir -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logsDir 'backend.log') -RedirectStandardError (Join-Path $logsDir 'backend-error.log')
    Set-Content -Path $backendPidFile -Value $backendProcess.Id

    $ready = $false
    for ($attempt = 0; $attempt -lt 45; $attempt++) {
        Start-Sleep -Seconds 1
        if (Test-Backend) { $ready = $true; break }
        $backendProcess.Refresh()
        if ($backendProcess.HasExited) { break }
    }
    if (-not $ready) {
        if (-not $backendProcess.HasExited) { Stop-Process -Id $backendProcess.Id -Force -ErrorAction SilentlyContinue }
        $tail = if (Test-Path (Join-Path $logsDir 'backend-error.log')) { Get-Content (Join-Path $logsDir 'backend-error.log') -Tail 20 } else { @() }
        throw ("The API did not start. Check " + (Join-Path $logsDir 'backend-error.log') + ". " + ($tail -join ' '))
    }
}
else {
    Write-Host 'Local API is already running.'
}

if (-not (Test-Frontend)) {
    Write-Host 'Starting the local frontend…'
    $frontendProcess = Start-Process -FilePath $env:ComSpec -ArgumentList @('/c', 'pnpm dev --host 127.0.0.1 --port 8443 --strictPort') -WorkingDirectory $repoRoot -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logsDir 'frontend.log') -RedirectStandardError (Join-Path $logsDir 'frontend-error.log')
    Set-Content -Path $frontendPidFile -Value $frontendProcess.Id

    $ready = $false
    for ($attempt = 0; $attempt -lt 45; $attempt++) {
        Start-Sleep -Seconds 1
        if (Test-Frontend) { $ready = $true; break }
        $frontendProcess.Refresh()
        if ($frontendProcess.HasExited) { break }
    }
    if (-not $ready) {
        if (-not $frontendProcess.HasExited) { & taskkill.exe /PID $frontendProcess.Id /T /F | Out-Null }
        throw ("The frontend did not start. Check " + (Join-Path $logsDir 'frontend-error.log'))
    }
}
else {
    Write-Host 'Local frontend is already running.'
}

Write-Host ''
Write-Host 'Sarvy Faculty Assistant is ready at:'
Write-Host "  $frontendUrl"
Write-Host ''
Write-Host 'First launch: create the local owner password in the browser.'
if (-not (Test-Path (Join-Path $backendDir 'credentials.json'))) {
    Write-Warning 'Google OAuth is not configured. Add backend\credentials.json before connecting Gmail or Calendar.'
}
Start-Process $frontendUrl
