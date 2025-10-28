@echo off
echo ========================================
echo   MEPYD - Iniciando Servidor Local
echo ========================================
echo.
echo Servidor iniciando en puerto 5000...
echo.
echo Cuando veas "Server running on port 5000"
echo Abre tu navegador en:
echo   http://localhost:5000
echo.
echo Presiona Ctrl+C para detener el servidor
echo.
echo ========================================
echo.

cd /d "%~dp0"
call npm run dev

