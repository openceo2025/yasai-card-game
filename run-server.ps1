# 野菜カードゲーム LAN サーバー起動スクリプト
# dist/ をホストし、LAN内から http://<IP>:5175 でアクセス可能にする
# このスクリプトは Windows タスクスケジューラからも直接実行可能

$Port = 5175
$HostBind = "0.0.0.0"
$GameDir = "c:\Users\satof\sato\野菜カードゲーム"
$NodeExe = "C:\Users\satof\anaconda3\envs\mind-atlas\node.exe"

Set-Location $GameDir

# ログ出力先
$LogFile = Join-Path $GameDir "server.log"

$timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
Write-Output "$timestamp 野菜カードゲームサーバー起動中..." | Out-File -Append -Encoding utf8 $LogFile

# 絶対パスで vite preview を起動。--host 0.0.0.0 でLAN全体に公開
& $NodeExe "$GameDir\node_modules\vite\bin\vite.js" preview --configLoader runner --host $HostBind --port $Port *>> $LogFile 2>&1
