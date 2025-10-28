# Sistema de Monitoreo de Proyectos de Agua - MEPYD

## 📋 Descripción

Plataforma digital para el monitoreo y seguimiento de proyectos de agua en República Dominicana, desarrollada para el Ministerio de Economía, Planificación y Desarrollo (MEPYD).

## 🏢 Prestadoras de Servicio

- **CORAASAN** - Corporación del Acueducto y Alcantarillado de Santiago
- **INAPA** - Instituto Nacional de Aguas Potables y Alcantarillados
- **INDHRI** - Instituto Nacional de Recursos Hidráulicos
- **CORAAVEGA** - Corporación del Acueducto y Alcantarillado de La Vega
- **COAAROM** - Corporación del Acueducto y Alcantarillado de Moca

## 🚀 Tecnologías

### Backend
- Node.js + Express + TypeScript
- PostgreSQL (Neon Serverless)
- Drizzle ORM
- Passport.js (Autenticación)

### Frontend
- React + TypeScript
- Vite
- TanStack Query
- Tailwind CSS + Shadcn/ui
- Wouter (Routing)

## 📦 Instalación Local

### Requisitos Previos
- Node.js 18+
- PostgreSQL (o cuenta en Neon)
- Git

### Pasos de Instalación

1. **Clonar el repositorio**
```bash
git clone https://github.com/joelGuerraArias/agua.git
cd agua
```

2. **Instalar dependencias**
```bash
npm install
```

3. **Configurar variables de entorno**

Crea un archivo `.env` en la raíz del proyecto:

```env
NODE_ENV=development
PORT=5000
SESSION_SECRET=tu-secreto-aqui
DATABASE_URL=postgresql://user:password@host/database?sslmode=require
```

4. **Inicializar la base de datos**
```bash
npm run db:push
```

5. **Iniciar el servidor de desarrollo**
```bash
npm run dev
```

6. **Abrir en el navegador**
```
http://localhost:5000
```

## 👤 Credenciales de Acceso

### Usuarios de Prueba

Para cada prestadora, usa:
- **Usuario:** `admin`
- **Contraseña:** `mepyd`

## 🔧 Scripts Disponibles

- `npm run dev` - Inicia el servidor de desarrollo
- `npm run build` - Construye para producción
- `npm run start` - Inicia en modo producción
- `npm run check` - Verifica tipos de TypeScript
- `npm run db:push` - Sincroniza el schema con la base de datos

## 📁 Estructura del Proyecto

```
├── client/              # Frontend React
│   ├── src/
│   │   ├── components/  # Componentes reutilizables
│   │   ├── pages/       # Páginas de la aplicación
│   │   ├── contexts/    # Contextos de React
│   │   └── lib/         # Utilidades
├── server/              # Backend Express
│   ├── routes.ts        # Definición de rutas
│   ├── storage.ts       # Capa de acceso a datos
│   ├── auth.ts          # Autenticación
│   └── index.ts         # Punto de entrada
├── shared/              # Código compartido
│   └── schema.ts        # Schema de base de datos
└── .env                 # Variables de entorno
```

## ✨ Funcionalidades Principales

### Gestión de Proyectos
- ✅ Crear, editar y eliminar proyectos de agua
- ✅ Asignación a prestadoras de servicio
- ✅ Control presupuestario
- ✅ Cronogramas tipo Gantt
- ✅ Geolocalización de proyectos

### Indicadores de Resultado
- ✅ Indicadores de Validación Directa (IVD)
- ✅ Indicadores de Resultado de Validación Directa (RVD)
- ✅ Carga de evidencias (fotos, documentos)
- ✅ Validación por administradores

### Formularios Personalizables
- ✅ Constructor de formularios drag & drop
- ✅ Recolección de datos en campo
- ✅ Captura de coordenadas GPS
- ✅ Integración con KoboToolbox

### Reportes y Análisis
- ✅ Dashboards interactivos
- ✅ Gráficos de progreso
- ✅ Mapas de calor
- ✅ Exportación a PDF/Excel

## 🔒 Seguridad

- Autenticación por sesión
- Multi-tenancy por prestadora
- Control de acceso basado en roles
- Validación de datos en frontend y backend
- Protección contra CSRF

## 📱 Responsivo

La aplicación es completamente responsive y funciona en:
- 💻 Desktop
- 📱 Tablets
- 📱 Móviles

## 🌐 Deployment

### Producción (Replit)
- URL: https://mepyd.replit.app
- Auto-deploy desde GitHub

### Otros Servicios Compatibles
- Railway
- Render
- Vercel + Neon
- DigitalOcean

## 📝 Changelog

### [1.0.0] - 2025-10-28

#### Corregido
- ✅ Edición de formularios (eliminación de campo `projectId` legacy)
- ✅ Eliminación completa de proyectos con todas sus dependencias
- ✅ Audit log en creación y eliminación de proyectos
- ✅ Botones innecesarios de activar/pausar formularios

#### Agregado
- ✅ Botón de eliminación de proyectos con confirmación
- ✅ Validación mejorada en actualizaciones
- ✅ Logging detallado para debugging

## 🤝 Contribuir

1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add: AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

## 📄 Licencia

MIT License - Ver archivo `LICENSE` para más detalles.

## 👥 Autores

- **Joel Guerra** - [GitHub](https://github.com/joelGuerraArias)

## 📞 Contacto

Para soporte o consultas sobre el proyecto, contacta al equipo de desarrollo.

---

**Desarrollado con ❤️ para MEPYD - República Dominicana**

