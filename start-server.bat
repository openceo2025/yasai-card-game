@echo off
cd /d "c:\Users\satof\sato\野菜カードゲーム"
set NODE="C:\Users\satof\anaconda3\envs\mind-atlas\node.exe"
echo %date% %time% Starting veggie card game server... >> server.log
start /b "" %NODE% node_modules\vite\bin\vite.js preview --configLoader runner --host 0.0.0.0 --port 5175 >> server.log 2>&1
