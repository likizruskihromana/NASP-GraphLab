$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Potreban je Node.js 20 ili noviji."
}
Write-Host "NASP GraphLab: http://127.0.0.1:8765"
node backend/server.mjs
