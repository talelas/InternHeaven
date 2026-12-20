# CV Pipeline - single-process web mode.
# Builds the frontend, then serves dist/ + API from FastAPI on http://127.0.0.1:8000
# Usage:  powershell -ExecutionPolicy Bypass -File .\start.ps1 [-SkipBuild]

param([switch]$SkipBuild)

$ErrorActionPreference = 'Stop'
$env:PYTHONIOENCODING = 'utf-8'
$root = $PSScriptRoot
$frontend = Join-Path $root 'src\frontend'
$pythonDir = Join-Path $root 'python'
$py = 'C:\Python313\python.exe'
if (-not (Test-Path -LiteralPath $py)) { $py = 'python' }

if (-not $SkipBuild) {
    Write-Host 'Building frontend...'
    Push-Location -LiteralPath $frontend
    try { & npm run build; if ($LASTEXITCODE -ne 0) { throw "npm run build failed ($LASTEXITCODE)" } }
    finally { Pop-Location }
}

Write-Host ''
Write-Host 'CV Pipeline (web mode):  http://127.0.0.1:8000'
Write-Host 'Press Ctrl+C to stop.'
Push-Location -LiteralPath $pythonDir
try { & $py server.py }
finally { Pop-Location }
