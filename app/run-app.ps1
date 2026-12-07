# やさいカードゲーム 本番版を起動する: ビルドしてから 0.0.0.0:5181 で公開し、ブラウザを開く。
$ErrorActionPreference = "Stop"
$Port = 5181
$Root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $Root

try {
  $npm = (Get-Command npm.cmd -ErrorAction Stop).Source

  if (-not (Test-Path -LiteralPath (Join-Path $Root "node_modules"))) {
    Write-Host "初回の準備（npm install）をしています..." -ForegroundColor Yellow
    & $npm install
    if ($LASTEXITCODE -ne 0) { throw "npm install に失敗しました" }
  }

  Write-Host "ゲームをビルドしています..." -ForegroundColor Yellow
  & $npm run build:app
  if ($LASTEXITCODE -ne 0) { throw "ビルドに失敗しました" }

  $lan = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" -and $_.PrefixOrigin -ne "WellKnown" } |
    Select-Object -ExpandProperty IPAddress
  Write-Host ""
  Write-Host "やさいカードゲームを起動しました。この窓を閉じると終了します。" -ForegroundColor Green
  Write-Host "  このPC:      http://localhost:$Port/"
  foreach ($ip in $lan) { Write-Host "  スマホ(同じWi-Fi): http://${ip}:$Port/" }
  Write-Host ""

  Start-Process "http://localhost:$Port/"
  & $npm run preview:app
} catch {
  Write-Host ""
  Write-Host "起動できませんでした: $($_.Exception.Message)" -ForegroundColor Red
  Read-Host "Enterキーで閉じます"
}
