# 🚀 GUÍA RÁPIDA: EJECUTAR LA APP LOCALMENTE

## ⚡ INICIO RÁPIDO (5 minutos)

### Paso 1: Instalar dependencias
```bash
npm install
```

### Paso 2: Configurar base de datos

**OPCIÓN A: Usar Neon (RECOMENDADO - sin instalación)**
1. Ir a https://neon.tech
2. Sign up gratis
3. Crear proyecto "mepyd-dev"
4. Copiar connection string
5. Pegar en `.env` → `DATABASE_URL`

**OPCIÓN B: PostgreSQL local (si ya tienes instalado)**
```bash
# Crear base de datos
createdb mepyd_dev

# Actualizar .env
DATABASE_URL=postgresql://localhost:5432/mepyd_dev
```

**OPCIÓN C: Usar la DB temporal que ya está en .env**
- Ya está configurada, solo continúa al paso 3

### Paso 3: Ejecutar migraciones
```bash
npm run db:push
```

### Paso 4: Iniciar el servidor
```bash
npm run dev
```

### Paso 5: Abrir en el navegador
```
http://localhost:5000
```

## ✅ ¿QUÉ FUNCIONA SIN CLAVES OPCIONALES?

### ✅ FUNCIONA:
- ✅ Login y autenticación
- ✅ Dashboard y estadísticas
- ✅ Crear y gestionar proyectos
- ✅ Indicadores (IVD/RVD)
- ✅ Gastos y presupuestos
- ✅ Cronogramas (Gantt)
- ✅ Formularios dinámicos
- ✅ Mensajería interna
- ✅ Mapas básicos (OpenStreetMap)
- ✅ Reportes y análisis
- ✅ Marco lógico

### ⚠️ NO FUNCIONA (necesita claves):
- ❌ Chatbot IA (necesita OPENAI_API_KEY)
- ❌ Mapas Mapbox avanzados (usa OpenStreetMap en su lugar)
- ❌ Envío de emails (necesita RESEND_API_KEY)

## 🔧 SOLUCIÓN DE PROBLEMAS

### Error: "DATABASE_URL is not defined"
```bash
# Asegúrate que existe el archivo .env
ls -la .env

# Si no existe, créalo:
cp .env.example .env
# Y edita DATABASE_URL
```

### Error: "Cannot connect to database"
```bash
# Verifica que la URL es correcta
echo $DATABASE_URL

# O usa Neon gratuito:
# 1. https://neon.tech
# 2. Copia connection string
# 3. Pégalo en .env
```

### Error: Puerto 5000 en uso
```bash
# Cambia el puerto en .env
PORT=3000

# O mata el proceso:
# Windows:
netstat -ano | findstr :5000
taskkill /PID <PID> /F

# Mac/Linux:
lsof -ti:5000 | xargs kill -9
```

### La app se inicia pero está en blanco
```bash
# Limpia caché y reinstala:
rm -rf node_modules dist
npm install
npm run dev
```

## 📝 CREDENCIALES DE PRUEBA

Después de ejecutar las migraciones, puedes crear usuarios de prueba manualmente o usar el seed:

### Crear usuario admin de prueba:
```bash
# Opción 1: Usar la interfaz de registro
# 1. Ir a http://localhost:5000
# 2. Seleccionar prestadora
# 3. Registrar nuevo usuario

# Opción 2: Insertar directo en DB (después de db:push)
# El sistema creará usuarios automáticamente en primera ejecución
```

### Usuarios por defecto (si existen):
```
Prestadora: CORAASAN
Usuario: admin_coraasan
Contraseña: (definir en registro)

Prestadora: INAPA
Usuario: admin_inapa
Contraseña: (definir en registro)
```

## 🎯 PRÓXIMOS PASOS

1. ✅ Explora la interfaz
2. ✅ Crea un proyecto de prueba
3. ✅ Agrega indicadores
4. ✅ Registra gastos
5. ✅ Prueba la mensajería

## 📞 AYUDA

Si algo no funciona:
1. Revisa los logs en la terminal
2. Abre DevTools del navegador (F12) → Console
3. Busca errores rojos

## 🔑 PARA ACTIVAR FUNCIONES OPCIONALES

### Chatbot IA:
```bash
# 1. Obtén API key de OpenAI
# 2. Agrega a .env:
OPENAI_API_KEY=sk-proj-tu-clave-aqui
# 3. Reinicia: npm run dev
```

### Emails:
```bash
# 1. Crea cuenta en https://resend.com
# 2. Agrega a .env:
RESEND_API_KEY=re_tu-clave-aqui
EMAIL_FROM=dev@tudominio.com
# 3. Reinicia: npm run dev
```

### Mapbox:
```bash
# 1. Crea cuenta en https://mapbox.com
# 2. Agrega a .env:
MAPBOX_ACCESS_TOKEN=pk.tu-token-aqui
VITE_MAPBOX_ACCESS_TOKEN=pk.tu-token-aqui
# 3. Reinicia: npm run dev
```

