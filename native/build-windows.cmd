@echo off
python "%~dp0..\tools\package-native.py" --target windows %*
exit /b %errorlevel%
