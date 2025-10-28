# replit.md

## Overview

This project is a comprehensive SaaS Platform for Digital Monitoring and Tracking of Water Projects in the Dominican Republic, designed for the Ministry of Economy, Planning and Development (MEPYD). It supports multiple water service providers (CORAASAN, INAPA, CORAAVEGA, COAAROM, INDHRI) with advanced project management, including budget tracking, indicator management, timeline control, and financial execution monitoring. The platform features multi-level user roles, real-time dashboards, Gantt charts, and comprehensive reporting at project, organization, and national program levels (APS/World Bank). Its purpose is to enhance transparency, efficiency, and accountability in water infrastructure development within the region, with ambitions to scale and support national strategic development goals.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend
- **Framework**: React 18 with TypeScript
- **UI**: Shadcn/ui components, Radix UI primitives, Tailwind CSS
- **Routing**: Wouter
- **State Management**: TanStack Query
- **Charts**: Chart.js
- **Build**: Vite

### Backend
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript (ES modules)
- **Database ORM**: Drizzle ORM
- **Database**: PostgreSQL (configured for Neon serverless)
- **Session Management**: Express sessions with PostgreSQL storage

### Key Features & Design Patterns
- **Multi-Entity Project Management**: Designed for multiple service providers, each managing dedicated water projects with their own administrators, budgets, and user assignments.
- **Advanced Role System**: A 7-tier permission structure with granular access control, from Super Administrator to Read-Only users.
- **Real-time Dashboards**: Provides user-specific project views, global admin panels, and live monitoring of project execution, including indicators, progress, expenses, and team responsibilities.
- **Configurable Indicators**: Supports Performance-Linked Disbursements (IVD), Results-Linked Disbursements (RVD), and multi-level result indicators with evidence validation workflows.
- **Timekeeper & Gantt Charts**: Visualizes project timelines with start/end dates, duration tracking, and task management.
- **Budget & Financial Execution**: Features initial budget registration, automatic expense tracking and deduction, financial execution reports, and budget-indicator linkage.
- **Document Management**: Allows for PDF/Word/Excel reference documents, integrated with logical frameworks, Annual Operating Plans (POA), and budget matrices.
- **Multi-Level Reporting**: Generates consolidated reports at project, organization, and national program levels, including specialized sections for Results-Based Programs and Investment Project Financing.
- **Authentication**: Session-based multi-entity authentication with institutional branding and role-based access control.
- **AI Integration**: Utilizes GPT-4o for project insights, indicator trends, and strategic recommendations with comprehensive access to all project data.
  - **Archived Project Exclusion**: AI agent automatically ignores archived projects - they are treated as if they don't exist in all analysis and queries.
  - **Active Project Context**: AI chatbot automatically receives the currently selected active project and defaults to answering questions about it when not specified by user. The bot understands context like "¿cuántos indicadores hay?" refers to the active project unless explicitly asking about all projects.
  - **Complete Project Context**: AI has full access to ALL project data including:
    - **Indicators**: baseline, target, current values, achievement percentages, type, category, validation status, and aggregated statistics
    - **Team Members**: usernames, emails, names, and roles for comprehensive project analysis
    - **Tasks**: project timeline tasks with status, assignees, dates, priorities, and progress
    - **Expenses**: financial transactions, amounts, categories, approval status, and evidence
    - **Evidence**: uploaded documents, photos, reports, validation status, and metadata
    - **Forms**: associated forms and submissions for data collection
    - **GeoJSON Layers**: geographical data layers for map visualization
    - **Messages**: project communications and system notifications (last 50 messages)
  - **Number Formatting**: AI responses present numbers cleanly without unnecessary decimals (6000 instead of 6000.0000), use comma formatting for currency, and avoid numbered lists in favor of conversational narrative presentation.
- **Accessibility Compliance**: Adheres to WCAG 2.1 standards with responsive design and comprehensive export capabilities (Excel/PDF).
- **Multi-Tenancy System**: Ensures complete data isolation at the API level, with automatic filtering based on `serviceProviderId` for non-admin users and full access for administrators.
- **Active Project Context**: Allows users to select an active project, with all subsequent actions and data filtering automatically scoped to that project.
- **Comprehensive Notification System**:
  - **Automatic System Messages**: ALL activities post automatic messages to project message boards as "Sistema" user (senderId=0)
  - **Email Notifications**: Automated emails sent dynamically to project team members for all critical events
  - **Events Covered**:
    - Project creation (regular and water projects)
    - User assignments to projects
    - Form creation and submission
    - Indicator creation and updates (including current value changes)
    - Indicator validation statement completions
    - Indicator quantitative value verifications
    - Expense creation/approval/rejection
    - Project status and budget updates
    - New user registration (welcome emails)
    - Task creation/updates/deletion in Tareas del Proyecto/Kanban (system message + email to assignee)
    - Task status changes with status-specific emojis (⏱️ Not Started, 🔄 In Progress, ✅ Completed, 🚫 Blocked)
    - Task field modifications (name, description, dates, hours, priority, category, etc.)
  - **Architecture**: Water projects receive both system messages and emails; regular projects receive email notifications only
  - **Dynamic Recipients**: All emails sent to actual project team members (no hardcoded addresses)
  - **Complete Activity Tracking**: Every mutation (create/update/delete) across all entities generates a timestamped system message ensuring full audit trail
- **Marco de Resultados (Results Framework)**:
  - Interactive node-based visualization at /indicadores-tree route with ReactFlow
  - Drag-and-drop indicator nodes with real-time position persistence
  - Node state management with dropdown status selection (completado, en_progreso, retrasado, no_logrado, pendiente)
  - Auto-save functionality with 2-second debounce using React refs to capture latest state values
  - Prevents React closure issues by maintaining synchronized refs (nodesRef, edgesRef) with current state
  - Custom node types: indicator nodes, sticky notes, and sticker annotations
  - Deletable edges with visual delete buttons
  - Multiple saved views support for different organizational perspectives
  - AI-powered analysis integration using DeepSeek for indicator dependency mapping and status reporting
- **Tareas del Proyecto (Task Management)**:
  - Kanban board with drag-and-drop task management at /marco-logico route
  - Task assignment with dropdown selection showing ALL users from the service provider (not just project team)
  - Users displayed with full names when available (e.g., "Meny Media (menym)")
  - Automatic email and system notifications to assigned team members
  - Email auto-completion when selecting responsible person from dropdown
  - Task details include: title, description, priority, category, estimated hours, start/end dates
  - Tasks filtered by active project with localStorage persistence
  - Tasks also displayed in individual project view under "Tareas" tab in project-analysis page
  - Uses `/api/water-projects/:projectId/timeline-tasks` endpoint for CRUD operations
- **Internal Messaging System**:
  - Project-scoped messaging with complete isolation (messages only visible to assigned team members)
  - Public messages visible to all project members
  - Private direct messages between users
  - Document/video attachments up to 6MB with server-side validation
  - Real-time unread message counter in navbar
  - Multi-layer security: project membership validation, service provider verification, and ownership checks
  - Automatic message filtering by waterProjectId and user assignments
- **KoboToolbox Integration**: 
  - Complete form import from KoboToolbox with automatic field mapping
  - Bi-directional submission synchronization with deduplication
  - Integrated data visualization with table view and filtering
  - CSV export functionality for offline analysis
  - Full AI chatbot integration: accesses both internal forms and KoboToolbox submissions for unified data analysis
  - Multi-tenancy support for isolated Kobo data per service provider
  - Advanced chart generation using Python/Plotly for interactive data visualizations
- **Security & File Management**:
  - Comprehensive file size validation: 6MB for message attachments, 10MB for expense evidence, 20MB for project documents, 5MB for form attachments
  - Multi-tenant isolation enforced at all mutation endpoints (PUT/DELETE operations validate resource ownership)
  - Authentication middleware (requireAuth) applied to all critical endpoints including forms, indicators, expenses, evidence, and audit logs
  - Tenant ownership validation prevents cross-service provider data manipulation
  - Service provider ID forced from session (not request body) to prevent tenant spoofing

## External Dependencies

- **@radix-ui/***: UI primitives
- **@tanstack/react-query**: Server state management
- **chart.js**: Data visualization
- **wouter**: Client-side routing
- **tailwindcss**: Utility-first CSS framework
- **@neondatabase/serverless**: Serverless PostgreSQL driver
- **drizzle-orm**: Type-safe ORM
- **express**: Web application framework
- **connect-pg-simple**: PostgreSQL session store
- **OpenAI GPT-4o**: For AI chatbot and data analysis features
- **Nominatim (OpenStreetMap)**: For geographical search and location services
- **Leaflet**: Interactive mapping library
- **Resend**: Transactional email service for notifications (via Replit Connectors)
- **ElevenLabs**: Conversational AI integration (`agent_5501k6zp7872ebza5s3fqjn8sqhb`)
- **Datawrapper**: For creating and managing interactive maps
- **KoboToolbox**: Field data collection platform integration for form import and submission synchronization