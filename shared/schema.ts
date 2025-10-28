import {
  pgTable,
  text,
  varchar,
  timestamp,
  jsonb,
  index,
  serial,
  integer,
  boolean,
  decimal,
  uuid,
  unique
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// Session storage table for authentication
export const sessions = pgTable(
  "user_sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// Admin Users table - for system administrators
export const adminUsers = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  username: varchar("username").unique().notNull(),
  password: varchar("password").notNull(), // hashed password
  email: varchar("email").unique().notNull(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  role: varchar("role").notNull().default("system_admin"),
  isActive: boolean("is_active").notNull().default(true),
  resetToken: varchar("reset_token"),
  resetTokenExpiry: timestamp("reset_token_expiry"),
  lastLogin: timestamp("last_login"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Service Provider Users table - users belonging to each prestadora
export const serviceProviderUsers = pgTable("service_provider_users", {
  id: serial("id").primaryKey(),
  serviceProvider: varchar("service_provider").notNull(), // coraasan, inapa, indhri
  username: varchar("username").notNull(),
  password: varchar("password").notNull(), // hashed password
  email: varchar("email").notNull(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  role: varchar("role").notNull().default("viewer"), // project_admin, editor, viewer
  permissions: jsonb("permissions"), // specific permissions for the user
  isActive: boolean("is_active").notNull().default(true),
  resetToken: varchar("reset_token"),
  resetTokenExpiry: timestamp("reset_token_expiry"),
  createdBy: integer("created_by").references(() => adminUsers.id),
  lastLogin: timestamp("last_login"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  uniqueUserPerProvider: unique().on(table.serviceProvider, table.username),
}));

// Users table - legacy support
export const users = pgTable("users", {
  id: varchar("id").primaryKey().notNull(),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: varchar("role").notNull().default("viewer"), // system_admin, project_admin, editor, viewer
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Project Users relationship table
export const projectUsers = pgTable("project_users", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  role: varchar("role").notNull().default("viewer"), // project_admin, editor, viewer
  assignedBy: varchar("assigned_by").references(() => users.id),
  assignedAt: timestamp("assigned_at").defaultNow(),
});

// Projects table - now segregated by service provider
export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  budget: decimal("budget", { precision: 15, scale: 2 }).default("0.00"),
  serviceProviderId: integer("service_provider_id"),
  serviceProvider: varchar("service_provider").notNull().default("admin"), // coraasan, inapa, indhri, admin (legacy)
  entity: varchar("entity"), // CAASD, INDRHI, INAPA, CORAASAN
  status: varchar("status").notNull().default("active"), // active, inactive, completed
  type: varchar("type").notNull().default("manual"), // manual, import
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Forms table
export const forms = pgTable("forms", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  projectId: integer("project_id").references(() => projects.id),
  waterProjectId: integer("water_project_id").references(() => waterProjects.id, { onDelete: 'set null' }),
  serviceProviderId: integer("service_provider_id"),
  fields: jsonb("fields").notNull(), // Form field configuration
  status: varchar("status").notNull().default("draft"), // draft, active, archived
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Form submissions table
export const formSubmissions = pgTable("form_submissions", {
  id: serial("id").primaryKey(),
  formId: integer("form_id").references(() => forms.id, { onDelete: 'cascade' }),
  data: jsonb("data").notNull(), // Submitted form data
  geolocation: jsonb("geolocation"), // GPS coordinates if captured
  submittedBy: varchar("submitted_by").references(() => users.id),
  submittedAt: timestamp("submitted_at").defaultNow(),
  validationStatus: varchar("validation_status").default("pending"), // pending, approved, rejected
  validatedBy: varchar("validated_by").references(() => users.id),
  validatedAt: timestamp("validated_at"),
});

// Indicators table for monitoring
export const indicators = pgTable("indicators", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  projectId: integer("project_id").references(() => projects.id),
  waterProjectId: integer("water_project_id").references(() => waterProjects.id),
  serviceProviderId: integer("service_provider_id"),
  // Basic fields
  unit: varchar("unit"), // e.g., "connections", "percentage", "count"
  targetValue: decimal("target_value"),
  currentValue: decimal("current_value"),
  formula: text("formula"), // Calculation formula
  // New fields for Results Framework
  clasificacion: varchar("clasificacion"), // Objetivos, Impacto, Resultados, Productos, Actividades
  codigo: varchar("codigo"), // Código alfanumérico identificador
  unidadMedida: varchar("unidad_medida"), // Unidad de medida
  frecuenciaReporte: varchar("frecuencia_reporte"), // Mensual, Trimestral, Semestral, Anual
  responsable: varchar("responsable").references(() => users.id), // Usuario responsable
  desembolsoVinculado: decimal("desembolso_vinculado"), // Desembolso vinculado (numérico)
  criteriosValidacion: jsonb("criterios_validacion"), // Criterios de validación (array)
  // Hierarchy fields
  parentId: integer("parent_id").references((): any => indicators.id), // Parent indicator for hierarchy
  ordenJerarquia: integer("orden_jerarquia").default(0), // Order in hierarchy
  // ReactFlow position fields for tree view
  positionX: decimal("position_x"),
  positionY: decimal("position_y"),
  treeStatus: varchar("tree_status"), // en_progreso, retrasado, completado, no_logrado
  treeConnections: jsonb("tree_connections"), // Array of edge connections for ReactFlow
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Reports table
export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  type: varchar("type").notNull(), // pdf, excel, dashboard
  projectId: integer("project_id").references(() => projects.id),
  serviceProviderId: integer("service_provider_id"),
  config: jsonb("config").notNull(), // Report configuration
  filePath: varchar("file_path"), // For generated files
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// Data imports table
export const dataImports = pgTable("data_imports", {
  id: serial("id").primaryKey(),
  fileName: varchar("file_name").notNull(),
  fileType: varchar("file_type").notNull(), // csv, xlsx
  source: text("source"), // URL or file path
  data: text("data"), // JSON string of imported data
  projectId: integer("project_id").references(() => projects.id),
  waterProjectId: integer("water_project_id").references(() => waterProjects.id, { onDelete: 'set null' }),
  serviceProviderId: integer("service_provider_id"),
  recordsProcessed: integer("records_processed").default(0),
  recordsSuccess: integer("records_success").default(0),
  recordsError: integer("records_error").default(0),
  errorLog: jsonb("error_log"),
  status: varchar("status").default("processing"), // processing, completed, failed
  importedBy: varchar("imported_by").references(() => users.id),
  importedAt: timestamp("imported_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Audit log table
export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  action: varchar("action").notNull(), // create, update, delete, view
  entityType: varchar("entity_type").notNull(), // form, submission, project, etc.
  entityId: varchar("entity_id").notNull(),
  userId: varchar("user_id").references(() => users.id),
  serviceProviderId: integer("service_provider_id"),
  changes: jsonb("changes"), // What was changed
  details: text("details"), // Additional details
  ipAddress: varchar("ip_address"),
  userAgent: text("user_agent"),
  timestamp: timestamp("timestamp").defaultNow(),
});

// Marco Lógico table
export const marcoLogico = pgTable("marco_logico", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  fin: text("fin"),
  proposito: text("proposito"),
  componentes: text("componentes"),
  actividades: text("actividades"),
  indicadoresFin: text("indicadores_fin"),
  indicadoresProposito: text("indicadores_proposito"),
  indicadoresComponentes: text("indicadores_componentes"),
  indicadoresActividades: text("indicadores_actividades"),
  mediosVerificacionFin: text("medios_verificacion_fin"),
  mediosVerificacionProposito: text("medios_verificacion_proposito"),
  mediosVerificacionComponentes: text("medios_verificacion_componentes"),
  mediosVerificacionActividades: text("medios_verificacion_actividades"),
  supuestosFin: text("supuestos_fin"),
  supuestosProposito: text("supuestos_proposito"),
  supuestosComponentes: text("supuestos_componentes"),
  supuestosActividades: text("supuestos_actividades"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Project tasks/checklist table
export const projectTasks = pgTable("project_tasks", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  category: varchar("category").notNull(), // forms, submissions, validation, reports, marco-logico
  taskName: varchar("task_name").notNull(),
  description: text("description"),
  status: varchar("status").default("pending"), // pending, in-progress, completed
  priority: varchar("priority").default("medium"), // low, medium, high
  assignedTo: varchar("assigned_to").references(() => users.id),
  dueDate: timestamp("due_date"),
  completedAt: timestamp("completed_at"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User to service provider assignments table
export const userServiceProviders = pgTable("user_service_providers", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  serviceProvider: varchar("service_provider").notNull(), // coraasan, inapa, indhri
  assignedBy: varchar("assigned_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  uniqueUserProvider: unique().on(table.userId, table.serviceProvider),
}));

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  createdProjects: many(projects),
  projectAssignments: many(projectUsers),
  auditLogs: many(auditLog),
}));

export const projectUsersRelations = relations(projectUsers, ({ one }) => ({
  project: one(projects, {
    fields: [projectUsers.projectId],
    references: [projects.id],
  }),
  user: one(users, {
    fields: [projectUsers.userId],
    references: [users.id],
  }),
  assignedByUser: one(users, {
    fields: [projectUsers.assignedBy],
    references: [users.id],
  }),
}));

export const projectsRelations = relations(projects, ({ many, one }) => ({
  forms: many(forms),
  indicators: many(indicators),
  reports: many(reports),
  dataImports: many(dataImports),
  userAssignments: many(projectUsers),
  createdByUser: one(users, {
    fields: [projects.createdBy],
    references: [users.id],
  }),
}));

export const formsRelations = relations(forms, ({ one, many }) => ({
  project: one(projects, {
    fields: [forms.projectId],
    references: [projects.id],
  }),
  waterProject: one(waterProjects, {
    fields: [forms.waterProjectId],
    references: [waterProjects.id],
  }),
  submissions: many(formSubmissions),
  createdByUser: one(users, {
    fields: [forms.createdBy],
    references: [users.id],
  }),
}));

export const formSubmissionsRelations = relations(formSubmissions, ({ one }) => ({
  form: one(forms, {
    fields: [formSubmissions.formId],
    references: [forms.id],
  }),
  submittedByUser: one(users, {
    fields: [formSubmissions.submittedBy],
    references: [users.id],
  }),
  validatedByUser: one(users, {
    fields: [formSubmissions.validatedBy],
    references: [users.id],
  }),
}));

export const indicatorsRelations = relations(indicators, ({ one }) => ({
  project: one(projects, {
    fields: [indicators.projectId],
    references: [projects.id],
  }),
  waterProject: one(waterProjects, {
    fields: [indicators.waterProjectId],
    references: [waterProjects.id],
  }),
  responsableUser: one(users, {
    fields: [indicators.responsable],
    references: [users.id],
  }),
  parentIndicator: one(indicators, {
    fields: [indicators.parentId],
    references: [indicators.id],
  }),
}));

export const reportsRelations = relations(reports, ({ one }) => ({
  project: one(projects, {
    fields: [reports.projectId],
    references: [projects.id],
  }),
  createdByUser: one(users, {
    fields: [reports.createdBy],
    references: [users.id],
  }),
}));

export const dataImportsRelations = relations(dataImports, ({ one }) => ({
  project: one(projects, {
    fields: [dataImports.projectId],
    references: [projects.id],
  }),
  importedByUser: one(users, {
    fields: [dataImports.importedBy],
    references: [users.id],
  }),
}));

export const auditLogRelations = relations(auditLog, ({ one }) => ({
  user: one(users, {
    fields: [auditLog.userId],
    references: [users.id],
  }),
}));

export const marcoLogicoRelations = relations(marcoLogico, ({ one }) => ({
  project: one(projects, {
    fields: [marcoLogico.projectId],
    references: [projects.id],
  }),
  createdByUser: one(users, {
    fields: [marcoLogico.createdBy],
    references: [users.id],
  }),
}));

export const projectTasksRelations = relations(projectTasks, ({ one }) => ({
  project: one(projects, {
    fields: [projectTasks.projectId],
    references: [projects.id],
  }),
  assignedToUser: one(users, {
    fields: [projectTasks.assignedTo],
    references: [users.id],
  }),
  createdByUser: one(users, {
    fields: [projectTasks.createdBy],
    references: [users.id],
  }),
}));

// Type exports
export type AdminUser = typeof adminUsers.$inferSelect;
export type InsertAdminUser = typeof adminUsers.$inferInsert;
export type ServiceProviderUser = typeof serviceProviderUsers.$inferSelect;
export type InsertServiceProviderUser = typeof serviceProviderUsers.$inferInsert;
export type User = typeof users.$inferSelect;
export type UpsertUser = typeof users.$inferInsert;
export type ProjectUser = typeof projectUsers.$inferSelect;
export type InsertProjectUser = typeof projectUsers.$inferInsert;
export type Project = typeof projects.$inferSelect;
export type InsertProject = typeof projects.$inferInsert;
export type Form = typeof forms.$inferSelect;
export type InsertForm = typeof forms.$inferInsert;
export type FormSubmission = typeof formSubmissions.$inferSelect;
export type InsertFormSubmission = typeof formSubmissions.$inferInsert;
export type Indicator = typeof indicators.$inferSelect;
export type InsertIndicator = typeof indicators.$inferInsert;
export type Report = typeof reports.$inferSelect;
export type InsertReport = typeof reports.$inferInsert;
export type DataImport = typeof dataImports.$inferSelect;
export type InsertDataImport = typeof dataImports.$inferInsert;
export type AuditLog = typeof auditLog.$inferSelect;
export type InsertAuditLog = typeof auditLog.$inferInsert;
export type MarcoLogico = typeof marcoLogico.$inferSelect;
export type InsertMarcoLogico = typeof marcoLogico.$inferInsert;
export type ProjectTask = typeof projectTasks.$inferSelect;
export type InsertProjectTask = typeof projectTasks.$inferInsert;
export type UserServiceProvider = typeof userServiceProviders.$inferSelect;
export type InsertUserServiceProvider = typeof userServiceProviders.$inferInsert;

// Zod schemas
export const insertAdminUserSchema = createInsertSchema(adminUsers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertServiceProviderUserSchema = createInsertSchema(serviceProviderUsers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertUserSchema = createInsertSchema(users).omit({
  createdAt: true,
  updatedAt: true,
});

export const insertProjectUserSchema = createInsertSchema(projectUsers).omit({
  id: true,
  assignedAt: true,
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertFormSchema = createInsertSchema(forms).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  projectId: true, // Omit legacy projectId field
});

export const insertFormSubmissionSchema = createInsertSchema(formSubmissions).omit({
  id: true,
  submittedAt: true,
  validatedAt: true,
});

export const insertIndicatorSchema = createInsertSchema(indicators).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertReportSchema = createInsertSchema(reports).omit({
  id: true,
  createdAt: true,
});

export const insertDataImportSchema = createInsertSchema(dataImports).omit({
  id: true,
  importedAt: true,
});

export const insertAuditLogSchema = createInsertSchema(auditLog).omit({
  id: true,
  timestamp: true,
});

export const insertMarcoLogicoSchema = createInsertSchema(marcoLogico).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertProjectTaskSchema = createInsertSchema(projectTasks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
});

// Additional tables for Water Projects Platform

// Service Providers/Organizations Table
export const serviceProviders = pgTable("service_providers", {
  id: serial("id").primaryKey(),
  code: varchar("code").unique().notNull(), // coraasan, inapa, coraavega
  name: varchar("name").notNull(),
  fullName: varchar("full_name").notNull(),
  description: text("description"),
  logo: varchar("logo_url"),
  contactInfo: jsonb("contact_info"), // email, phone, address
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Water Projects with enhanced structure
export const waterProjects = pgTable("water_projects", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  objectives: text("objectives"),
  serviceProviderId: integer("service_provider_id").references(() => serviceProviders.id).notNull(),
  createdBy: integer("created_by").references(() => serviceProviderUsers.id).notNull(),
  administratorId: integer("administrator_id").references(() => serviceProviderUsers.id),
  
  // Budget and Financial
  initialBudget: decimal("initial_budget", { precision: 15, scale: 2 }),
  currentBudget: decimal("current_budget", { precision: 15, scale: 2 }),
  totalExpenses: decimal("total_expenses", { precision: 15, scale: 2 }).default("0"),
  currency: varchar("currency").default("DOP"),
  
  // Timeline and Timekeeper
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  estimatedDuration: integer("estimated_duration_days"),
  actualDuration: integer("actual_duration_days"),
  
  // Status and Configuration
  status: varchar("status").notNull().default("planning"), // planning, active, completed, suspended
  priority: varchar("priority").default("medium"), // low, medium, high, critical
  programType: varchar("program_type"), // results-based, ipf, intermediate
  fundingSource: varchar("funding_source"), // world-bank, government, mixed
  
  // Document management
  documents: jsonb("documents"), // reference documents, POA, budgets
  pictureUrl: varchar("picture_url"), // project picture/photo
  locations: jsonb("locations"), // array of project locations with address, lat, lng
  
  // Archive management
  archived: boolean("archived").notNull().default(false),
  archivedAt: timestamp("archived_at"),
  archivedBy: integer("archived_by").references(() => serviceProviderUsers.id),
  
  // Metadata
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Project Users/Team Members
export const waterProjectUsers = pgTable("water_project_users", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => waterProjects.id).notNull(),
  userId: integer("user_id").references(() => serviceProviderUsers.id).notNull(),
  role: varchar("role").notNull(), // administrator, validator, editor, collaborator, viewer
  permissions: jsonb("permissions"),
  assignedBy: integer("assigned_by").references(() => serviceProviderUsers.id),
  assignedAt: timestamp("assigned_at").defaultNow(),
  isActive: boolean("is_active").notNull().default(true),
}, (table) => ({
  uniqueUserProject: unique().on(table.projectId, table.userId),
}));

// Enhanced Indicators for Water Projects
export const waterProjectIndicators = pgTable("water_project_indicators", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => waterProjects.id).notNull(),
  code: varchar("code").notNull(),
  name: varchar("name").notNull(),
  description: text("description"),
  
  // Indicator Types - EXPANDED for validation and quantitative
  type: varchar("type").notNull(), // ivd, rvd, result, product, activity
  dataType: varchar("data_type").notNull().default("quantitative"), // quantitative, validation
  category: varchar("category"), // performance, quality, coverage, financial
  level: varchar("level"), // project, component, outcome, output
  
  // Measurement
  unit: varchar("unit"),
  targetValue: decimal("target_value", { precision: 15, scale: 4 }),
  currentValue: decimal("current_value", { precision: 15, scale: 4 }).default("0"),
  baselineValue: decimal("baseline_value", { precision: 15, scale: 4 }),
  
  // Timeline
  measurementFrequency: varchar("measurement_frequency"), // monthly, quarterly, annual
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  
  // Validation and Evidence
  requiresEvidence: boolean("requires_evidence").default(true),
  evidenceTypes: jsonb("evidence_types"), // photos, documents, reports
  validationStatus: varchar("validation_status").default("pending"), // pending, approved, rejected
  validatedBy: integer("validated_by").references(() => serviceProviderUsers.id),
  validatedAt: timestamp("validated_at"),
  
  // Metadata
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Validation Statements for Validation-type Indicators
export const indicatorValidationStatements = pgTable("indicator_validation_statements", {
  id: serial("id").primaryKey(),
  indicatorId: integer("indicator_id").references(() => waterProjectIndicators.id).notNull(),
  statementNumber: integer("statement_number").notNull(), // 1, 2, 3, 4, 5
  statement: text("statement").notNull(),
  isCompleted: boolean("is_completed").default(false),
  completedBy: integer("completed_by").references(() => serviceProviderUsers.id),
  completedAt: timestamp("completed_at"),
  evidenceRequired: boolean("evidence_required").default(false),
  evidenceFiles: jsonb("evidence_files"), // file paths/URLs
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  uniqueIndicatorStatement: unique().on(table.indicatorId, table.statementNumber),
}));

// Quantitative Values for Quantitative-type Indicators
export const indicatorQuantitativeValues = pgTable("indicator_quantitative_values", {
  id: serial("id").primaryKey(),
  indicatorId: integer("indicator_id").references(() => waterProjectIndicators.id).notNull(),
  entryNumber: serial("entry_number"), // Auto-increment for each entry
  value: decimal("value", { precision: 15, scale: 4 }).notNull(),
  unit: varchar("unit"),
  description: text("description"),
  measurementDate: timestamp("measurement_date").notNull(),
  enteredBy: integer("entered_by").references(() => serviceProviderUsers.id).notNull(),
  verifiedBy: integer("verified_by").references(() => serviceProviderUsers.id),
  verifiedAt: timestamp("verified_at"),
  evidenceFiles: jsonb("evidence_files"),
  notes: text("notes"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Project Expenses/Budget Execution
export const projectExpenses = pgTable("project_expenses", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => waterProjects.id).notNull(),
  indicatorId: integer("indicator_id").references(() => waterProjectIndicators.id),
  
  // Expense Details
  description: text("description").notNull(),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  currency: varchar("currency").default("DOP"),
  category: varchar("category"), // personnel, equipment, services, supplies
  subcategory: varchar("subcategory"),
  
  // Financial Classification
  budgetLine: varchar("budget_line"),
  costCenter: varchar("cost_center"),
  accountingCode: varchar("accounting_code"),
  
  // Documentation
  receiptNumber: varchar("receipt_number"),
  supplierName: varchar("supplier_name"),
  approvalDocument: varchar("approval_document"),
  supportingDocument: varchar("supporting_document"), // Optional: documento justificativo del gasto
  
  // Workflow
  status: varchar("status").default("pending"), // pending, approved, paid, rejected
  requestedBy: integer("requested_by").references(() => serviceProviderUsers.id).notNull(),
  approvedBy: integer("approved_by").references(() => serviceProviderUsers.id),
  paidBy: integer("paid_by").references(() => serviceProviderUsers.id),
  
  // Dates
  expenseDate: timestamp("expense_date").notNull(),
  approvedAt: timestamp("approved_at"),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Project Timeline/Gantt Tasks
export const projectTimelineTasks = pgTable("project_timeline_tasks", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => waterProjects.id).notNull(),
  indicatorId: integer("indicator_id").references(() => waterProjectIndicators.id),
  
  // Task Details
  name: varchar("name").notNull(),
  description: text("description"),
  category: varchar("category"), // milestone, activity, deliverable
  priority: varchar("priority").default("medium"),
  
  // Timeline
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  estimatedHours: integer("estimated_hours"),
  actualHours: integer("actual_hours"),
  
  // Dependencies - using integer for self-reference to avoid circular dependency
  parentTaskId: integer("parent_task_id"),
  dependencies: jsonb("dependencies"), // array of task IDs
  
  // Progress and Status
  progress: integer("progress").default(0), // 0-100
  status: varchar("status").default("not_started"), // not_started, in_progress, completed, blocked
  
  // Assignment
  assignedTo: integer("assigned_to").references(() => serviceProviderUsers.id),
  responsibleName: varchar("responsible_name"), // Nombre del responsable
  responsibleEmail: varchar("responsible_email"), // Email del responsable para notificaciones
  reviewedBy: integer("reviewed_by").references(() => serviceProviderUsers.id),
  
  // Metadata
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Evidence and Document Management
export const projectEvidence = pgTable("project_evidence", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => waterProjects.id).notNull(),
  indicatorId: integer("indicator_id").references(() => waterProjectIndicators.id),
  taskId: integer("task_id").references(() => projectTimelineTasks.id),
  
  // Evidence Details
  title: varchar("title").notNull(),
  description: text("description"),
  type: varchar("type").notNull(), // photo, document, report, measurement
  fileUrl: varchar("file_url"),
  fileName: varchar("file_name"),
  fileSize: integer("file_size"),
  fileType: varchar("file_type"),
  
  // Geolocation
  latitude: decimal("latitude", { precision: 10, scale: 8 }),
  longitude: decimal("longitude", { precision: 11, scale: 8 }),
  location: varchar("location"),
  
  // Validation Workflow
  validationStatus: varchar("validation_status").default("pending"),
  validatedBy: integer("validated_by").references(() => serviceProviderUsers.id),
  validationComments: text("validation_comments"),
  validatedAt: timestamp("validated_at"),
  
  // Upload Information
  uploadedBy: integer("uploaded_by").references(() => serviceProviderUsers.id).notNull(),
  uploadedAt: timestamp("uploaded_at").defaultNow(),
  
  // Metadata
  tags: jsonb("tags"),
  isPublic: boolean("is_public").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Multi-level Reporting Structure
export const reportTemplates = pgTable("report_templates", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  level: varchar("level").notNull(), // project, organization, national
  type: varchar("type").notNull(), // financial, progress, consolidated
  programType: varchar("program_type"), // results-based, ipf, intermediate
  
  // Template Configuration
  sections: jsonb("sections"), // report sections and structure
  indicators: jsonb("indicators"), // which indicators to include
  charts: jsonb("charts"), // chart configurations
  
  // Access Control
  serviceProviderIds: jsonb("service_provider_ids"), // which providers can use
  isPublic: boolean("is_public").default(false),
  
  // Metadata
  createdBy: integer("created_by").references(() => adminUsers.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Generated Reports
export const generatedReports = pgTable("generated_reports", {
  id: serial("id").primaryKey(),
  templateId: integer("template_id").references(() => reportTemplates.id),
  projectId: integer("project_id").references(() => waterProjects.id),
  serviceProviderId: integer("service_provider_id").references(() => serviceProviders.id),
  
  // Report Details
  title: varchar("title").notNull(),
  description: text("description"),
  reportPeriod: varchar("report_period"), // Q1-2024, January-2024, etc
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  
  // Generated Content
  content: jsonb("content"), // report data and content
  fileUrl: varchar("file_url"), // PDF URL
  fileSize: integer("file_size"),
  
  // Generation Info
  generatedBy: integer("generated_by").references(() => serviceProviderUsers.id).notNull(),
  generatedAt: timestamp("generated_at").defaultNow(),
  
  // Status
  status: varchar("status").default("completed"), // generating, completed, failed
  isPublic: boolean("is_public").default(false),
  
  createdAt: timestamp("created_at").defaultNow(),
});

// Maps - Container for multiple layers
export const maps = pgTable("maps", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  description: text("description"),
  
  // Map Configuration
  centerLat: decimal("center_lat", { precision: 10, scale: 7 }).default("18.7357"),
  centerLng: decimal("center_lng", { precision: 10, scale: 7 }).default("-70.1627"),
  zoom: integer("zoom").default(8),
  
  // Map Style
  style: varchar("style").default("mapbox://styles/mapbox/streets-v12"), // Mapbox style URL
  
  // Access Control
  serviceProviderId: integer("service_provider_id").references(() => serviceProviders.id),
  waterProjectId: integer("water_project_id").references(() => waterProjects.id),
  isPublic: boolean("is_public").default(true),
  
  // Metadata
  createdBy: integer("created_by").references(() => serviceProviderUsers.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Indicator Tree Layouts - stores tree connections/edges for each water project
export const indicatorTreeLayouts = pgTable("indicator_tree_layouts", {
  id: serial("id").primaryKey(),
  waterProjectId: integer("water_project_id").references(() => waterProjects.id).notNull().unique(),
  edges: jsonb("edges").notNull(), // Array of ReactFlow edges (connections between nodes)
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Indicator Tree Views - stores multiple named views for indicators tree per water project
export const indicatorTreeViews = pgTable("indicator_tree_views", {
  id: serial("id").primaryKey(),
  waterProjectId: integer("water_project_id").references(() => waterProjects.id, { onDelete: "cascade" }).notNull(),
  name: varchar("name").notNull(),
  description: text("description"),
  nodes: jsonb("nodes").notNull(), // Array of {indicatorId, positionX, positionY, treeStatus}
  edges: jsonb("edges").notNull(), // Array of ReactFlow edges (connections between nodes)
  isDefault: boolean("is_default").default(false),
  createdBy: integer("created_by").references(() => serviceProviderUsers.id),
  updatedBy: integer("updated_by").references(() => serviceProviderUsers.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  uniqueNamePerProject: unique().on(table.waterProjectId, table.name),
}));

// GeoJSON Layers for Mapbox Maps
export const geojsonLayers = pgTable("geojson_layers", {
  id: serial("id").primaryKey(),
  mapId: integer("map_id").references(() => maps.id), // Optional - layer can belong to a specific map
  name: varchar("name").notNull(),
  description: text("description"),
  
  // Layer Configuration
  type: varchar("type").notNull().default("feature"), // feature, province, municipality, infrastructure, project
  category: varchar("category"), // administrative, water-system, project-location, custom
  
  // GeoJSON Data
  geojsonData: jsonb("geojson_data").notNull(), // Full GeoJSON object
  
  // Display Settings
  isVisible: boolean("is_visible").default(true),
  color: varchar("color").default("#3b82f6"), // Layer color for styling
  opacity: decimal("opacity", { precision: 3, scale: 2 }).default("0.7"),
  fillOpacity: decimal("fill_opacity", { precision: 3, scale: 2 }).default("0.4"),
  
  // Bounds for quick map fitting
  bounds: jsonb("bounds"), // [[minLng, minLat], [maxLng, maxLat]]
  
  // Access Control
  serviceProviderId: integer("service_provider_id").references(() => serviceProviders.id),
  waterProjectId: integer("water_project_id").references(() => waterProjects.id),
  isPublic: boolean("is_public").default(true),
  
  // Metadata
  createdBy: integer("created_by").references(() => serviceProviderUsers.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas for new tables
export const insertServiceProviderSchema = createInsertSchema(serviceProviders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertWaterProjectSchema = createInsertSchema(waterProjects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  startDate: z.union([z.string(), z.date(), z.null()]).transform(val => {
    if (val === null || val === undefined) return null;
    if (typeof val === 'string') return new Date(val);
    return val;
  }).optional(),
  endDate: z.union([z.string(), z.date(), z.null()]).transform(val => {
    if (val === null || val === undefined) return null;
    if (typeof val === 'string') return new Date(val);
    return val;
  }).optional(),
  initialBudget: z.union([z.string(), z.number()]).transform(val => typeof val === 'string' ? parseFloat(val) : val),
  currentBudget: z.union([z.string(), z.number()]).transform(val => typeof val === 'string' ? parseFloat(val) : val).optional(),
  estimatedDuration: z.union([z.string(), z.number()]).transform(val => typeof val === 'string' ? parseInt(val) : val).optional().nullable(),
  createdBy: z.number().optional(),
});

export const updateWaterProjectSchema = insertWaterProjectSchema.partial();

export const insertWaterProjectUserSchema = createInsertSchema(waterProjectUsers).omit({
  id: true,
  assignedAt: true,
});

export const insertWaterProjectIndicatorSchema = createInsertSchema(waterProjectIndicators).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  validatedAt: true,
});

export const insertProjectExpenseSchema = createInsertSchema(projectExpenses).omit({
  id: true,
  createdAt: true,
  approvedAt: true,
  paidAt: true,
}).extend({
  expenseDate: z.union([z.date(), z.string()]).transform(val => typeof val === 'string' ? new Date(val) : val),
});

export const insertProjectTimelineTaskSchema = createInsertSchema(projectTimelineTasks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
}).extend({
  startDate: z.union([z.date(), z.string()]).transform(val => typeof val === 'string' ? new Date(val) : val).optional(),
  endDate: z.union([z.date(), z.string()]).transform(val => typeof val === 'string' ? new Date(val) : val).optional(),
});

export const insertIndicatorValidationStatementSchema = createInsertSchema(indicatorValidationStatements).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
});

export const insertIndicatorQuantitativeValueSchema = createInsertSchema(indicatorQuantitativeValues).omit({
  id: true,
  entryNumber: true,
  createdAt: true,
  verifiedAt: true,
});

export const insertProjectEvidenceSchema = createInsertSchema(projectEvidence).omit({
  id: true,
  uploadedAt: true,
  validatedAt: true,
  createdAt: true,
});

export const insertReportTemplateSchema = createInsertSchema(reportTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertGeneratedReportSchema = createInsertSchema(generatedReports).omit({
  id: true,
  generatedAt: true,
  createdAt: true,
});

export const insertMapSchema = createInsertSchema(maps).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertGeojsonLayerSchema = createInsertSchema(geojsonLayers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertIndicatorTreeViewSchema = createInsertSchema(indicatorTreeViews).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Relations for the new tables
export const serviceProvidersRelations = relations(serviceProviders, ({ many }) => ({
  waterProjects: many(waterProjects),
  users: many(serviceProviderUsers),
  reports: many(generatedReports),
}));

export const waterProjectsRelations = relations(waterProjects, ({ one, many }) => ({
  serviceProvider: one(serviceProviders, {
    fields: [waterProjects.serviceProviderId],
    references: [serviceProviders.id],
  }),
  creator: one(serviceProviderUsers, {
    fields: [waterProjects.createdBy],
    references: [serviceProviderUsers.id],
  }),
  administrator: one(serviceProviderUsers, {
    fields: [waterProjects.administratorId],
    references: [serviceProviderUsers.id],
  }),
  projectUsers: many(waterProjectUsers),
  indicators: many(waterProjectIndicators),
  expenses: many(projectExpenses),
  timelineTasks: many(projectTimelineTasks),
  evidence: many(projectEvidence),
  reports: many(generatedReports),
}));

export const waterProjectUsersRelations = relations(waterProjectUsers, ({ one }) => ({
  project: one(waterProjects, {
    fields: [waterProjectUsers.projectId],
    references: [waterProjects.id],
  }),
  user: one(serviceProviderUsers, {
    fields: [waterProjectUsers.userId],
    references: [serviceProviderUsers.id],
  }),
  assignedBy: one(serviceProviderUsers, {
    fields: [waterProjectUsers.assignedBy],
    references: [serviceProviderUsers.id],
  }),
}));

export const waterProjectIndicatorsRelations = relations(waterProjectIndicators, ({ one, many }) => ({
  project: one(waterProjects, {
    fields: [waterProjectIndicators.projectId],
    references: [waterProjects.id],
  }),
  validator: one(serviceProviderUsers, {
    fields: [waterProjectIndicators.validatedBy],
    references: [serviceProviderUsers.id],
  }),
  expenses: many(projectExpenses),
  evidence: many(projectEvidence),
  validationStatements: many(indicatorValidationStatements),
  quantitativeValues: many(indicatorQuantitativeValues),
}));

export const indicatorValidationStatementsRelations = relations(indicatorValidationStatements, ({ one }) => ({
  indicator: one(waterProjectIndicators, {
    fields: [indicatorValidationStatements.indicatorId],
    references: [waterProjectIndicators.id],
  }),
  completedBy: one(serviceProviderUsers, {
    fields: [indicatorValidationStatements.completedBy],
    references: [serviceProviderUsers.id],
  }),
}));

export const indicatorQuantitativeValuesRelations = relations(indicatorQuantitativeValues, ({ one }) => ({
  indicator: one(waterProjectIndicators, {
    fields: [indicatorQuantitativeValues.indicatorId],
    references: [waterProjectIndicators.id],
  }),
  enteredBy: one(serviceProviderUsers, {
    fields: [indicatorQuantitativeValues.enteredBy],
    references: [serviceProviderUsers.id],
  }),
  verifiedBy: one(serviceProviderUsers, {
    fields: [indicatorQuantitativeValues.verifiedBy],
    references: [serviceProviderUsers.id],
  }),
}));

export const projectExpensesRelations = relations(projectExpenses, ({ one }) => ({
  project: one(waterProjects, {
    fields: [projectExpenses.projectId],
    references: [waterProjects.id],
  }),
  indicator: one(waterProjectIndicators, {
    fields: [projectExpenses.indicatorId],
    references: [waterProjectIndicators.id],
  }),
  requestedBy: one(serviceProviderUsers, {
    fields: [projectExpenses.requestedBy],
    references: [serviceProviderUsers.id],
  }),
  approvedBy: one(serviceProviderUsers, {
    fields: [projectExpenses.approvedBy],
    references: [serviceProviderUsers.id],
  }),
}));

export const projectTimelineTasksRelations = relations(projectTimelineTasks, ({ one, many }) => ({
  project: one(waterProjects, {
    fields: [projectTimelineTasks.projectId],
    references: [waterProjects.id],
  }),
  indicator: one(waterProjectIndicators, {
    fields: [projectTimelineTasks.indicatorId],
    references: [waterProjectIndicators.id],
  }),
  assignedTo: one(serviceProviderUsers, {
    fields: [projectTimelineTasks.assignedTo],
    references: [serviceProviderUsers.id],
  }),
  evidence: many(projectEvidence),
}));

export const projectEvidenceRelations = relations(projectEvidence, ({ one }) => ({
  project: one(waterProjects, {
    fields: [projectEvidence.projectId],
    references: [waterProjects.id],
  }),
  indicator: one(waterProjectIndicators, {
    fields: [projectEvidence.indicatorId],
    references: [waterProjectIndicators.id],
  }),
  task: one(projectTimelineTasks, {
    fields: [projectEvidence.taskId],
    references: [projectTimelineTasks.id],
  }),
  uploadedBy: one(serviceProviderUsers, {
    fields: [projectEvidence.uploadedBy],
    references: [serviceProviderUsers.id],
  }),
  validatedBy: one(serviceProviderUsers, {
    fields: [projectEvidence.validatedBy],
    references: [serviceProviderUsers.id],
  }),
}));

// KoboToolbox Integration Tables
export const koboForms = pgTable("kobo_forms", {
  id: serial("id").primaryKey(),
  koboAssetId: varchar("kobo_asset_id").notNull().unique(), // UID from KoboToolbox
  name: varchar("name").notNull(),
  description: text("description"),
  koboUrl: varchar("kobo_url").notNull(), // Full URL to the form in Kobo
  version: varchar("version"), // XLSForm version
  serviceProviderId: integer("service_provider_id").references(() => serviceProviders.id).notNull(),
  lastSyncedAt: timestamp("last_synced_at"),
  isActive: boolean("is_active").notNull().default(true),
  metadata: jsonb("metadata"), // Store additional Kobo metadata
  createdBy: integer("created_by").references(() => serviceProviderUsers.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertKoboFormSchema = createInsertSchema(koboForms).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const koboFormMappings = pgTable("kobo_form_mappings", {
  id: serial("id").primaryKey(),
  koboFormId: integer("kobo_form_id").references(() => koboForms.id, { onDelete: 'cascade' }).notNull(),
  systemFormId: integer("system_form_id").references(() => forms.id, { onDelete: 'cascade' }).notNull(),
  waterProjectId: integer("water_project_id").references(() => waterProjects.id),
  fieldMappings: jsonb("field_mappings"), // Map Kobo fields to system fields
  autoSync: boolean("auto_sync").notNull().default(false), // Auto-sync submissions
  syncInterval: integer("sync_interval"), // Minutes between syncs
  lastSyncedAt: timestamp("last_synced_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertKoboFormMappingSchema = createInsertSchema(koboFormMappings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const koboSubmissions = pgTable("kobo_submissions", {
  id: serial("id").primaryKey(),
  koboFormId: integer("kobo_form_id").references(() => koboForms.id, { onDelete: 'cascade' }).notNull(),
  koboSubmissionId: varchar("kobo_submission_id").notNull(), // _id from Kobo
  systemSubmissionId: integer("system_submission_id").references(() => formSubmissions.id, { onDelete: 'cascade' }),
  submissionData: jsonb("submission_data").notNull(), // Raw Kobo submission data
  syncedAt: timestamp("synced_at").defaultNow(),
  syncStatus: varchar("sync_status").notNull().default("pending"), // pending, synced, failed
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  uniqueKoboSubmission: unique().on(table.koboFormId, table.koboSubmissionId),
}));

export const insertKoboSubmissionSchema = createInsertSchema(koboSubmissions).omit({
  id: true,
  createdAt: true,
});

// Messages table - for internal messaging within water projects
export const projectMessages = pgTable("project_messages", {
  id: serial("id").primaryKey(),
  waterProjectId: integer("water_project_id").references(() => waterProjects.id, { onDelete: 'cascade' }).notNull(),
  senderId: integer("sender_id").notNull(),
  senderName: varchar("sender_name").notNull(),
  recipientId: integer("recipient_id"), // null for public messages
  recipientName: varchar("recipient_name"),
  content: text("content").notNull(),
  attachments: jsonb("attachments"), // [{fileName, fileUrl, fileSize, fileType}]
  isPublic: boolean("is_public").notNull().default(true),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertProjectMessageSchema = createInsertSchema(projectMessages).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Message Mentions table - track user mentions in messages
export const messageMentions = pgTable("message_mentions", {
  id: serial("id").primaryKey(),
  messageId: integer("message_id").references(() => projectMessages.id, { onDelete: 'cascade' }).notNull(),
  waterProjectId: integer("water_project_id").references(() => waterProjects.id, { onDelete: 'cascade' }).notNull(),
  mentionedUserId: integer("mentioned_user_id").notNull(),
  mentionedUserName: varchar("mentioned_user_name").notNull(),
  mentionedBy: integer("mentioned_by").notNull(),
  mentionedByName: varchar("mentioned_by_name").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  notificationSent: boolean("notification_sent").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMessageMentionSchema = createInsertSchema(messageMentions).omit({
  id: true,
  createdAt: true,
});

// Type definitions
export type ServiceProvider = typeof serviceProviders.$inferSelect;
export type InsertServiceProvider = z.infer<typeof insertServiceProviderSchema>;

export type WaterProject = typeof waterProjects.$inferSelect;
export type InsertWaterProject = z.infer<typeof insertWaterProjectSchema>;

export type WaterProjectUser = typeof waterProjectUsers.$inferSelect;
export type InsertWaterProjectUser = z.infer<typeof insertWaterProjectUserSchema>;

export type WaterProjectIndicator = typeof waterProjectIndicators.$inferSelect;
export type InsertWaterProjectIndicator = z.infer<typeof insertWaterProjectIndicatorSchema>;

export type ProjectExpense = typeof projectExpenses.$inferSelect;
export type InsertProjectExpense = z.infer<typeof insertProjectExpenseSchema>;

export type ProjectTimelineTask = typeof projectTimelineTasks.$inferSelect;
export type InsertProjectTimelineTask = z.infer<typeof insertProjectTimelineTaskSchema>;

export type ProjectEvidence = typeof projectEvidence.$inferSelect;
export type InsertProjectEvidence = z.infer<typeof insertProjectEvidenceSchema>;

export type ReportTemplate = typeof reportTemplates.$inferSelect;
export type InsertReportTemplate = z.infer<typeof insertReportTemplateSchema>;

export type GeneratedReport = typeof generatedReports.$inferSelect;
export type InsertGeneratedReport = z.infer<typeof insertGeneratedReportSchema>;

export type IndicatorValidationStatement = typeof indicatorValidationStatements.$inferSelect;
export type InsertIndicatorValidationStatement = z.infer<typeof insertIndicatorValidationStatementSchema>;

export type IndicatorQuantitativeValue = typeof indicatorQuantitativeValues.$inferSelect;
export type InsertIndicatorQuantitativeValue = z.infer<typeof insertIndicatorQuantitativeValueSchema>;

export type Map = typeof maps.$inferSelect;
export type InsertMap = z.infer<typeof insertMapSchema>;

export type GeojsonLayer = typeof geojsonLayers.$inferSelect;
export type InsertGeojsonLayer = z.infer<typeof insertGeojsonLayerSchema>;

export type IndicatorTreeLayout = typeof indicatorTreeLayouts.$inferSelect;
export type InsertIndicatorTreeLayout = typeof indicatorTreeLayouts.$inferInsert;

export type IndicatorTreeView = typeof indicatorTreeViews.$inferSelect;
export type InsertIndicatorTreeView = z.infer<typeof insertIndicatorTreeViewSchema>;

export type KoboForm = typeof koboForms.$inferSelect;
export type InsertKoboForm = z.infer<typeof insertKoboFormSchema>;

export type KoboFormMapping = typeof koboFormMappings.$inferSelect;
export type InsertKoboFormMapping = z.infer<typeof insertKoboFormMappingSchema>;

export type KoboSubmission = typeof koboSubmissions.$inferSelect;
export type InsertKoboSubmission = z.infer<typeof insertKoboSubmissionSchema>;

export type ProjectMessage = typeof projectMessages.$inferSelect;
export type InsertProjectMessage = z.infer<typeof insertProjectMessageSchema>;

export type MessageMention = typeof messageMentions.$inferSelect;
export type InsertMessageMention = z.infer<typeof insertMessageMentionSchema>;
