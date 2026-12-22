param([ValidateRange(1024,65535)][int]$Port=8767)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $python)) { throw 'Virtualno okruzenje nedostaje. Pokreni setup.ps1 -Part backend.' }
if (-not (Test-Path -LiteralPath '.\frontend\dist\index.html')) { throw 'Frontend nije izgradjen. Pokreni npm.cmd --prefix frontend run build.' }
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback,$Port)
try { $listener.Start() } catch { throw "Port $Port je zauzet ili nedostupan. Zaustavi svoj prethodni GraphLab terminal sa Ctrl+C ili koristi -Port 8768." } finally { $listener.Stop() }
Write-Host "GraphLab 2.0: http://127.0.0.1:$Port"
Write-Host 'Otvori URL u browseru. Terminal zadrzi otvoren; Ctrl+C za zaustavljanje.'
& $python -m uvicorn backend.main:app --host 127.0.0.1 --port $Port
if ($LASTEXITCODE -ne 0) { throw 'FastAPI se nije mogao pokrenuti.' }
