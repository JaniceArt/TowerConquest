@echo off
cd /d "%~dp0"
echo Food Clash Game:         http://localhost:8080/index.html
echo Food Clash Level Editor: http://localhost:8080/level-editor.html
start "" http://localhost:8080/level-editor.html
python server.py
