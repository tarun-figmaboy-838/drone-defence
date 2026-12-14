@echo off
rem Drone Defense launcher (Windows): double-click to play.
rem Serves this folder on this PC only (127.0.0.1) and opens the mission in your browser.
rem Nothing is downloaded: the whole game is in this folder.
cd /d "%~dp0.."
start "" http://127.0.0.1:8130
python tools\serve.py 8130
if errorlevel 1 py tools\serve.py 8130
