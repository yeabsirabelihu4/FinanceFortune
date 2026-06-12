# FinanceFortune Run Script for Windows PowerShell
# This script initializes the backend virtual environment, installs packages, runs database migrations, and boots both FastAPI and React Vite dev servers.

$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $scriptPath

Write-Host "=============================================" -ForegroundColor Cyan
Write-Host "          Starting FinanceFortune            " -ForegroundColor Cyan
Write-Host "=============================================" -ForegroundColor Cyan

# 1. Backend Setup & Startup
Write-Host "[1/3] Preparing Python Backend..." -ForegroundColor Yellow
Set-Location "$scriptPath\backend"

if (-not (Test-Path ".\venv")) {
    Write-Host "Python virtual environment not found. Creating..." -ForegroundColor DarkYellow
    python -m venv venv
}

Write-Host "Activating virtual environment..." -ForegroundColor DarkYellow
. .\venv\Scripts\activate

Write-Host "Checking and installing backend dependencies..." -ForegroundColor DarkYellow
pip install -r requirements.txt

Write-Host "Initializing PostgreSQL database and tables..." -ForegroundColor DarkYellow
python init_db.py

# Start Backend in background process
Write-Host "Booting FastAPI API Gateway on http://127.0.0.1:8000..." -ForegroundColor Green
$backendProcess = Start-Process uvicorn -ArgumentList "app.main:app", "--reload", "--host", "127.0.0.1", "--port", "8000" -PassThru -NoNewWindow

# 2. Frontend Setup & Startup
Write-Host "[2/3] Preparing React Frontend..." -ForegroundColor Yellow
Set-Location "$scriptPath\frontend"

# We pass D: temp directory to bypass disk constraints
$env:TEMP="d:\temp"
$env:TMP="d:\temp"

Write-Host "Booting Vite dev server on http://localhost:5173..." -ForegroundColor Green
$frontendProcess = Start-Process npm -ArgumentList "run", "dev" -PassThru -NoNewWindow

# 3. Main Loop
Write-Host "[3/3] FinanceFortune is running!" -ForegroundColor Cyan
Write-Host "API Swagger documentation: http://127.0.0.1:8000/docs" -ForegroundColor Cyan
Write-Host "Press CTRL+C in this window to stop both servers." -ForegroundColor Yellow

try {
    # Keep script open to manage child processes
    while ($true) {
        Start-Sleep -Seconds 1
    }
}
finally {
    Write-Host "`nStopping servers..." -ForegroundColor Red
    if ($backendProcess) { Stop-Process -Id $backendProcess.Id -Force }
    if ($frontendProcess) { Stop-Process -Id $frontendProcess.Id -Force }
    Write-Host "Stopped." -ForegroundColor Red
}
