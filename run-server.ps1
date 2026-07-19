# Yasai Card Game LAN server
# Rebuild dist and publish it to the local network on port 5175.

$ErrorActionPreference = "Stop"
$Port = 5175
$HostBind = "0.0.0.0"
$GameDir = $PSScriptRoot
$LogFile = Join-Path $GameDir "server.log"

Set-Location -LiteralPath $GameDir

function Write-ServerLog([string]$Message) {
  $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  "$timestamp $Message" | Out-File -LiteralPath $LogFile -Append -Encoding utf8
}

try {
  $nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
  $nodeExe = if ($nodeCommand) { $nodeCommand.Source } else { "C:\Users\satof\anaconda3\envs\mind-atlas\node.exe" }
  if (-not (Test-Path -LiteralPath $nodeExe)) { throw "node.exe was not found: $nodeExe" }

  $npmExe = Join-Path (Split-Path -Parent $nodeExe) "npm.cmd"
  if (-not (Test-Path -LiteralPath $npmExe)) {
    $npmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
    if (-not $npmCommand) { throw "npm.cmd was not found" }
    $npmExe = $npmCommand.Source
  }

  Write-ServerLog "Building the commercial alpha."
  & $npmExe run build *>> $LogFile
  if ($LASTEXITCODE -ne 0) { throw "Build failed with exit code $LASTEXITCODE" }

  $viteEntry = Join-Path $GameDir "node_modules\vite\bin\vite.js"
  if (-not (Test-Path -LiteralPath $viteEntry)) { throw "Vite was not found. Run npm install first." }

  Write-ServerLog "Starting the LAN server on ${HostBind}:$Port."
  & $nodeExe $viteEntry preview --configLoader runner --host $HostBind --port $Port *>> $LogFile
} catch {
  Write-ServerLog "Startup failed: $($_.Exception.Message)"
  throw
}
