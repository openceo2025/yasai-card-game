Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "c:\Users\satof\sato\野菜カードゲーム"
WshShell.Run """C:\Users\satof\anaconda3\envs\mind-atlas\node.exe"" node_modules\vite\bin\vite.js preview --configLoader runner --host 0.0.0.0 --port 5175", 0, False
Set WshShell = Nothing
