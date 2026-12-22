param(
    [ValidateSet('all', 'backend', 'frontend')]
    [string]$Part = 'all',
    [string]$PythonPath = ''
)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

function Find-NativePython {
    $candidates = @()
    if ($PythonPath) { $candidates += $PythonPath }
    foreach ($version in @('312', '313', '314')) {
        $candidates += (Join-Path $env:LOCALAPPDATA "Programs\Python\Python$version\python.exe")
        $candidates += (Join-Path $env:ProgramFiles "Python$version\python.exe")
        $candidates += "C:\Python$version\python.exe"
    }
    $launcher = Get-Command py.exe -ErrorAction SilentlyContinue
    if ($launcher) {
        try {
            $fromLauncher = & $launcher.Source -3.12 -c 'import sys; print(sys.executable)' 2>$null
            if ($LASTEXITCODE -eq 0) { $candidates += $fromLauncher }
        } catch { }
    }
    $candidates += @(Get-Command python.exe -All -ErrorAction SilentlyContinue | ForEach-Object { $_.Source })
    foreach ($candidate in ($candidates | Select-Object -Unique)) {
        if (-not $candidate -or $candidate -match '\\WindowsApps\\|\\msys64\\') { continue }
        if (-not (Test-Path -LiteralPath $candidate -PathType Leaf)) { continue }
        try {
            & $candidate -c "import sys,sysconfig; sys.exit(0 if sys.version_info >= (3,12) and sysconfig.get_platform().startswith('win') else 1)"
            if ($LASTEXITCODE -eq 0) { return $candidate }
        } catch { }
    }
    throw 'Standardni Windows Python 3.12+ nije pronadjen. Instaliraj Python 3.12 ili proslijedi -PythonPath "C:\putanja\python.exe". MSYS2 Python i Windows Store alias nisu odabrani.'
}

function Install-Frontend {
    npm.cmd --prefix frontend install
    if ($LASTEXITCODE -ne 0) { throw 'Instalacija React/Vite paketa nije uspjela.' }
    npm.cmd --prefix frontend run build
    if ($LASTEXITCODE -ne 0) { throw 'React/Vite build nije uspio.' }
    Write-Host 'OK: React/Vite instalacija i build.'
}

function Install-Backend {
    $venvPython = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
    if (-not (Test-Path -LiteralPath $venvPython)) {
        $python = Find-NativePython
        Write-Host "Koristim Python: $python"
        & $python -m venv .venv
        if ($LASTEXITCODE -ne 0) { throw 'Kreiranje virtualnog okruzenja nije uspjelo.' }
    }
    & $venvPython -m pip install -r requirements.txt
    if ($LASTEXITCODE -ne 0) { throw 'Instalacija Python paketa nije uspjela.' }
    & $venvPython -c "import fastapi, uvicorn; print('Python/FastAPI/Uvicorn: OK')"
    if ($LASTEXITCODE -ne 0) { throw 'Python provjera nije uspjela.' }
}

if ($Part -eq 'frontend') { Install-Frontend; return }
if ($Part -eq 'backend') { Install-Backend; return }

$errors = @()
try { Install-Frontend } catch { $errors += "Frontend: $($_.Exception.Message)" }
try { Install-Backend } catch { $errors += "Backend: $($_.Exception.Message)" }
if ($errors.Count) { throw ($errors -join "`n") }
Write-Host 'OK: instalacija oba dijela zavrsena.'
