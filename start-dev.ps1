# CV Pipeline - dev mode (two processes).
#   Terminal A: FastAPI backend  http://127.0.0.1:8000  (API only)
#   Terminal B: Vite dev server  http://localhost:5173  (hot reload, /api proxied to :8000)
# Open http://localhost:5173 in your browser.

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$frontend = Join-Path $root 'src\frontend'
$pythonDir = Join-Path $root 'python'
$py = 'C:\Python313\python.exe'
if (-not (Test-Path -LiteralPath $py)) { $py = 'python' }

Write-Host 'Starting backend (uvicorn :8000)...'
Start-Process powershell -ArgumentList @(
    '-NoProfile', '-Command',
    "`$env:PYTHONIOENCODING='utf-8'; Set-Location -LiteralPath '$pythonDir'; & '$py' server.py"
)

Write-Host 'Starting frontend (Vite :5173)...'
Start-Process powershell -ArgumentList @(
    '-NoProfile', '-Command',
    "`$env:PYTHONIOENCODING='utf-8'; Set-Location -LiteralPath '$frontend'; npm run dev"
)

Write-Host ''
Write-Host 'Both started in separate windows. Open: http://localhost:5173'
Write-Host 'Close those windows (or Ctrl+C in each) to stop.'
