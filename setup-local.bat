@echo off
echo ========================================
echo   MEPYD - Configuracion Local
echo ========================================
echo.

REM Verificar Node.js
echo [1/6] Verificando Node.js...
node --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js no esta instalado
    echo Descarga desde: https://nodejs.org
    pause
    exit /b 1
)
node --version
echo.

REM Instalar dependencias
echo [2/6] Instalando dependencias (puede tardar 2-3 minutos)...
call npm install
if errorlevel 1 (
    echo ERROR: Fallo la instalacion de dependencias
    pause
    exit /b 1
)
echo.

REM Verificar archivo .env
echo [3/6] Verificando archivo .env...
if not exist .env (
    echo ADVERTENCIA: No existe archivo .env
    echo.
    echo Creando .env minimo...
    (
        echo # CONFIGURACION MINIMA LOCAL
        echo NODE_ENV=development
        echo PORT=5000
        echo SESSION_SECRET=dev-secret-for-local-testing-only-change-in-production
        echo.
        echo # DATABASE_URL - Necesitas configurar esto
        echo # Opcion 1: Crear DB gratuita en https://neon.tech
        echo # Opcion 2: PostgreSQL local
        echo DATABASE_URL=postgresql://localhost:5432/mepyd_dev
    ) > .env
    echo.
    echo ========================================
    echo   IMPORTANTE: CONFIGURAR BASE DE DATOS
    echo ========================================
    echo.
    echo El archivo .env ha sido creado.
    echo.
    echo DEBES CONFIGURAR DATABASE_URL:
    echo.
    echo Opcion 1 ^(RECOMENDADO - sin instalar nada^):
    echo   1. Ir a https://neon.tech
    echo   2. Crear cuenta gratis
    echo   3. Crear proyecto "mepyd-dev"
    echo   4. Copiar connection string
    echo   5. Editar .env y pegar en DATABASE_URL
    echo.
    echo Opcion 2 ^(si tienes PostgreSQL local^):
    echo   1. Crear DB: createdb mepyd_dev
    echo   2. Ya esta configurado en .env
    echo.
    echo Despues de configurar, ejecuta este script de nuevo.
    echo.
    pause
    exit /b 0
)
echo Archivo .env encontrado
echo.

REM Verificar DATABASE_URL
echo [4/6] Verificando configuracion de base de datos...
findstr /C:"DATABASE_URL" .env >nul
if errorlevel 1 (
    echo ERROR: DATABASE_URL no esta configurado en .env
    echo Por favor edita .env y agrega DATABASE_URL
    pause
    exit /b 1
)
echo DATABASE_URL configurado
echo.

REM Ejecutar migraciones
echo [5/6] Ejecutando migraciones de base de datos...
echo Esto puede tardar 30-60 segundos...
call npm run db:push
if errorlevel 1 (
    echo.
    echo ERROR: Fallo la migracion de base de datos
    echo.
    echo Posibles causas:
    echo   1. DATABASE_URL incorrecto en .env
    echo   2. Base de datos no accesible
    echo   3. PostgreSQL no esta corriendo ^(si es local^)
    echo.
    echo Solucion recomendada: Usa Neon ^(gratis^)
    echo   1. https://neon.tech
    echo   2. Crear proyecto
    echo   3. Copiar connection string a .env
    echo.
    pause
    exit /b 1
)
echo Migraciones completadas
echo.

REM Todo listo
echo [6/6] Configuracion completada!
echo.
echo ========================================
echo   LISTO PARA INICIAR
echo ========================================
echo.
echo Para iniciar la aplicacion:
echo   npm run dev
echo.
echo Luego abre en tu navegador:
echo   http://localhost:5000
echo.
echo ========================================
echo.
pause

