# 🌊 Plataforma Digital de Monitoreo y Seguimiento de Proyectos de Agua - MEPYD

## 📋 Descripción General

Esta es una **Plataforma SaaS integral** para el **Monitoreo y Seguimiento Digital de Proyectos de Agua** desarrollada para el **Ministerio de Economía, Planificación y Desarrollo (MEPYD)** de la República Dominicana. La plataforma permite a múltiples prestadoras de servicios de agua (CORAASAN, INAPA, CORAAVEGA, COAAROM, INDHRI) gestionar proyectos de infraestructura hídrica con capacidades avanzadas de seguimiento, análisis geoespacial, inteligencia artificial y gestión institucional multi-entidad.

## 🎯 Objetivos del Proyecto

- **Monitoreo en Tiempo Real**: Seguimiento continuo del progreso de proyectos de agua
- **Gestión de Presupuesto**: Control de ejecución financiera con seguimiento automático de gastos
- **Indicadores de Rendimiento**: Sistema configurable de IVD (Indicadores Vinculados a Desembolsos) y RVD (Resultados Vinculados a Desembolsos)
- **Análisis Geoespacial**: Mapas interactivos con capas de datos de proyectos
- **Cronogramas Avanzados**: Diagramas de Gantt y gestión de tareas con Microsoft Planner integrado
- **Inteligencia Artificial**: Análisis predictivo y recomendaciones estratégicas con GPT-4
- **Multi-Entidad**: Soporte para múltiples prestadoras de servicios con autenticación institucional

## 🏢 Prestadoras de Servicios Incluidas

### 🚰 Corporaciones de Acueductos y Alcantarillados
- **CORAASAN** - Corporación del Acueducto y Alcantarillado de Santiago
- **CORAAVEGA** - Corporación del Acueducto y Alcantarillado de La Vega  
- **COAAROM** - Corporación del Acueducto y Alcantarillado de La Romana

### 🏛️ Instituciones Nacionales
- **INAPA** - Instituto Nacional de Aguas Potables y Alcantarillados
- **INDHRI** - Instituto Nacional de Recursos Hidráulicos

## 🛠️ Arquitectura Técnica

### Frontend
- **React 18** con TypeScript para interfaces modernas
- **Shadcn/ui** + **Radix UI** para componentes de diseño avanzado
- **Tailwind CSS** para estilos responsivos
- **Wouter** para enrutamiento del lado del cliente
- **TanStack Query** para gestión de estado del servidor
- **Chart.js** para visualizaciones de datos

### Backend
- **Node.js** con **Express.js** y TypeScript (ES modules)
- **Drizzle ORM** para modelado de datos type-safe
- **PostgreSQL** (configurado para Neon serverless)
- **Express Sessions** con almacenamiento PostgreSQL

### Servicios Externos
- **OpenAI GPT-4o** - Para chatbot IA y análisis de datos
- **Nominatim (OpenStreetMap)** - Servicios geográficos y búsqueda de ubicaciones
- **Leaflet** - Mapas interactivos

## 🚀 Características Principales

### 💧 Gestión de Proyectos de Agua
- **Registro de Proyectos**: Creación completa con presupuesto, cronograma y objetivos
- **Tipos de Programa**: Soporte para Programas por Resultados (PpR) y Financiamiento de Inversión (IPF)
- **Estados de Proyecto**: Planificación, Activo, Completado, Suspendido
- **Niveles de Prioridad**: Crítica, Alta, Media, Baja

### 📊 Sistema de Indicadores Avanzado
- **IVD (Indicadores Vinculados a Desembolsos)**: Métricas de performance para liberación de fondos
- **RVD (Resultados Vinculados a Desembolsos)**: Indicadores de impacto y resultados
- **Indicadores Multi-nivel**: Resultado, impacto e intermedios
- **Evidencia de Cumplimiento**: Carga de documentos PDF/Word/Excel

### 💰 Control Financiero Integral
- **Presupuesto Inicial**: Registro con moneda configurable (DOP/USD)
- **Seguimiento de Gastos**: Registro automático con deducción del presupuesto
- **Reportes de Ejecución**: Dashboards financieros en tiempo real
- **Vinculación Presupuesto-Indicadores**: Conexión directa entre gastos y cumplimiento

### 📅 Gestión de Cronogramas
- **Diagramas de Gantt**: Visualización temporal de tareas y hitos
- **Gestión de Tareas**: Inspirado en Microsoft Planner
- **Fechas y Duraciones**: Cálculo automático de progreso temporal
- **Dependencias**: Relaciones entre tareas del proyecto

### 🗂️ Marco Lógico Digital
- **POA (Planes Operativos Anuales)**: Planificación estructurada
- **Matrices Presupuestarias**: Vinculación financiera con objetivos
- **Documentos de Referencia**: Gestión de PDF, Word y Excel
- **Validación de Evidencias**: Flujos de aprobación multi-nivel

### 👥 Sistema de Roles y Permisos
1. **Super Administrador**: Control total del sistema
2. **Administrador de Organización**: Gestión completa de la prestadora
3. **Administrador de Proyecto**: Gestión específica de proyectos asignados
4. **Editor**: Modificación de datos y formularios
5. **Colaborador**: Envío de datos y formularios
6. **Visualizador**: Acceso a dashboards y reportes
7. **Solo Lectura**: Consulta limitada de información

### 🤖 Inteligencia Artificial Integrada
- **Análisis Predictivo**: Tendencias de indicadores y proyecciones
- **Recomendaciones Estratégicas**: Sugerencias basadas en datos históricos
- **Chatbot Especializado**: Consultas en lenguaje natural sobre proyectos
- **Detección de Anomalías**: Alertas automáticas de desviaciones

### 🗺️ Análisis Geoespacial
- **Mapas Interactivos**: Visualización de ubicaciones de proyectos
- **Capas de Datos**: Información sociodemográfica y geográfica
- **Búsqueda Geográfica**: Integración con servicios de OpenStreetMap
- **Análisis Espacial**: Cobertura y acceso a servicios de agua

## 📱 Interfaces de Usuario

### 🏠 Dashboard Principal
- **Estadísticas en Tiempo Real**: Proyectos activos, presupuestos, progreso
- **Gráficos Interactivos**: Visualización de KPIs y tendencias
- **Alertas y Notificaciones**: Seguimiento de fechas críticas
- **Acceso Rápido**: Enlaces directos a funciones principales

### 📋 Constructor de Formularios
- **Editor Visual**: Creación de formularios sin código
- **Tipos de Campo**: Texto, números, fechas, geolocalización, archivos
- **Validaciones**: Reglas de negocio personalizables
- **Vista Previa**: Prueba antes de publicación

### 📈 Reportes Automáticos
- **Generación PDF**: Reportes consolidados automáticos
- **Plantillas Personalizables**: Formatos institucionales
- **Programación**: Envío automático por email
- **Niveles de Reporte**: Proyecto, Organización, Nacional

### 🔐 Gestión de Usuarios
- **Registro Multi-entidad**: Asignación a prestadoras específicas
- **Autenticación Institucional**: Branding personalizado por entidad
- **Gestión de Permisos**: Control granular de acceso
- **Auditoría**: Registro completo de actividades

## 📊 Cumplimiento y Estándares

### 🌍 Programas Internacionales
- **Banco Mundial (APS)**: Conformidad con estándares de monitoreo
- **Financiamiento de Inversión (IPF)**: Seguimiento de proyectos de infraestructura
- **Programas por Resultados (PpR)**: Medición de impacto y outcomes

### ♿ Accesibilidad
- **WCAG 2.1**: Cumplimiento con estándares de accesibilidad web
- **Diseño Responsivo**: Optimización para dispositivos móviles
- **Exportación Múltiple**: Formatos Excel, PDF, CSV

## 🚀 Instalación y Configuración

### Prerrequisitos
- Node.js 18+ con npm
- Base de datos PostgreSQL
- Variables de entorno configuradas

### Variables de Entorno Requeridas
```env
# Base de datos
DATABASE_URL=postgresql://usuario:contraseña@host:puerto/base_datos

# Servicios opcionales (para funcionalidad completa)
OPENAI_API_KEY=tu_clave_openai_para_ia
VITE_MAPBOX_ACCESS_TOKEN=tu_token_mapbox_para_mapas_avanzados
```

### Instalación Rápida
```bash
# 1. Clonar el repositorio
git clone [url-del-repositorio]
cd plataforma-agua-mepyd

# 2. Instalar dependencias
npm install

# 3. Configurar base de datos
npm run db:push

# 4. Poblar datos iniciales
npm run seed

# 5. Iniciar desarrollo
npm run dev
```

### Datos de Prueba
Después de ejecutar `npm run seed`, el sistema incluye:
- **5 prestadoras de servicios** con información real
- **5 usuarios administradores** (uno por prestadora)
- **4 proyectos de agua** de ejemplo
- **Credenciales de acceso**: usuario: `admin_[prestadora]`, contraseña: `admin123`

## 📚 Uso del Sistema

### 1. Selección de Prestadora
- Seleccionar la prestadora de servicios correspondiente
- Autenticación con credenciales institucionales

### 2. Gestión de Proyectos
- Crear nuevos proyectos con información completa
- Configurar presupuestos y cronogramas
- Asignar equipos de trabajo

### 3. Seguimiento de Indicadores
- Definir IVD y RVD específicos
- Cargar evidencias de cumplimiento
- Monitorear progreso en tiempo real

### 4. Análisis y Reportes
- Consultar dashboards interactivos
- Generar reportes automáticos
- Usar asistente IA para análisis predictivo

## 🔧 Desarrollo y Personalización

### Estructura del Proyecto
```
├── client/src/          # Frontend React
│   ├── pages/           # Páginas de la aplicación
│   ├── components/      # Componentes reutilizables
│   └── contexts/        # Contextos de estado global
├── server/              # Backend Express
│   ├── routes.ts        # Definición de APIs
│   └── storage.ts       # Lógica de base de datos
├── shared/              # Esquemas y tipos compartidos
│   └── schema.ts        # Modelos de Drizzle ORM
└── README.md            # Esta documentación
```

### Personalización por Prestadora
- **Branding**: Colores y logos institucionales en `/client/src/assets/`
- **Configuraciones**: Parámetros específicos en variables de entorno
- **Flujos de Trabajo**: Adaptación de procesos en `/server/routes.ts`

## 🤝 Soporte y Contribuciones

### Prestadoras de Servicios Participantes
Este proyecto es desarrollado en colaboración con:
- MEPYD (Ministerio de Economía, Planificación y Desarrollo)
- Prestadoras de servicios de agua de República Dominicana
- Banco Mundial (financiamiento APS)

### Licencia y Uso
- Desarrollado específicamente para instituciones públicas dominicanas
- Cumple con regulaciones de transparencia y acceso a la información
- Código adaptable para otras instituciones del sector agua

## 📞 Información de Contacto

**Ministerio de Economía, Planificación y Desarrollo (MEPYD)**
- Sitio web: https://mepyd.gob.do
- Dirección: Av. México esquina Dr. Delgado, Gazcue, Santo Domingo
- Sistema desarrollado para mejorar la gestión de proyectos de agua en República Dominicana

---

*Esta plataforma representa un avance significativo en la digitalización y modernización de la gestión de proyectos de infraestructura hídrica en República Dominicana, contribuyendo al acceso universal al agua potable y saneamiento.*