import {
  users,
  projectUsers,
  projects,
  forms,
  formSubmissions,
  indicators,
  reports,
  dataImports,
  auditLog,
  adminUsers,
  serviceProviderUsers,
  serviceProviders,
  waterProjects,
  waterProjectUsers,
  waterProjectIndicators,
  projectExpenses,
  projectTimelineTasks,
  projectEvidence,
  indicatorValidationStatements,
  indicatorQuantitativeValues,
  maps,
  geojsonLayers,
  indicatorTreeViews,
  indicatorTreeLayouts,
  koboForms,
  koboFormMappings,
  koboSubmissions,
  koboIntegrations,
  projectMessages,
  projectMessageMentions,
  type ProjectMessage,
  type InsertProjectMessage,
  type Map,
  type InsertMap,
  type IndicatorTreeView,
  type InsertIndicatorTreeView,
  type User,
  type UpsertUser,
  type ProjectUser,
  type InsertProjectUser,
  type Project,
  type InsertProject,
  type Form,
  type InsertForm,
  type FormSubmission,
  type InsertFormSubmission,
  type Indicator,
  type InsertIndicator,
  type Report,
  type InsertReport,
  type DataImport,
  type InsertDataImport,
  type AuditLog,
  type InsertAuditLog,
  type AdminUser,
  type InsertAdminUser,
  type ServiceProviderUser,
  type InsertServiceProviderUser,
  type ServiceProvider,
  type InsertServiceProvider,
  type WaterProject,
  type InsertWaterProject,
  type WaterProjectUser,
  type InsertWaterProjectUser,
  type WaterProjectIndicator,
  type InsertWaterProjectIndicator,
  type ProjectExpense,
  type InsertProjectExpense,
  type ProjectTimelineTask,
  type InsertProjectTimelineTask,
  type ProjectEvidence,
  type InsertProjectEvidence,
  type IndicatorValidationStatement,
  type InsertIndicatorValidationStatement,
  type IndicatorQuantitativeValue,
  type InsertIndicatorQuantitativeValue,
  type GeojsonLayer,
  type InsertGeojsonLayer,
  marcoLogico,
  type MarcoLogico,
  type InsertMarcoLogico,
  projectTasks,
  type ProjectTask,
  type InsertProjectTask,
  userServiceProviders,
  type UserServiceProvider,
  type InsertUserServiceProvider,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, or, count, sql } from "drizzle-orm";
import bcrypt from "bcrypt";

export interface IStorage {
  // User operations (required for auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;
  updateUser(id: string, user: Partial<UpsertUser>): Promise<User>;
  deleteUser(id: string): Promise<void>;
  
  // Project-User relationship operations
  getProjectUsers(projectId: number): Promise<ProjectUser[]>;
  addUserToProject(assignment: InsertProjectUser): Promise<ProjectUser>;
  removeUserFromProject(projectId: number, userId: string): Promise<void>;
  updateUserProjectRole(projectId: number, userId: string, role: string): Promise<ProjectUser>;
  getUserProjects(userId: string): Promise<Project[]>;
  
  // Project operations
  getProjects(): Promise<Project[]>;
  getProject(id: number): Promise<Project | undefined>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: number, project: Partial<InsertProject>): Promise<Project>;
  deleteProject(id: number): Promise<void>;
  
  // Form operations
  getForms(projectId?: number): Promise<Form[]>;
  getForm(id: number): Promise<Form | undefined>;
  createForm(form: InsertForm): Promise<Form>;
  updateForm(id: number, form: Partial<InsertForm>): Promise<Form>;
  deleteForm(id: number): Promise<void>;
  
  // Form submission operations
  getFormSubmissions(formId?: number): Promise<FormSubmission[]>;
  getFormSubmission(id: number): Promise<FormSubmission | undefined>;
  createFormSubmission(submission: InsertFormSubmission): Promise<FormSubmission>;
  updateFormSubmission(id: number, submission: Partial<InsertFormSubmission>): Promise<FormSubmission>;
  deleteFormSubmission(id: number): Promise<void>;
  
  // Indicator operations
  getIndicators(projectId?: number): Promise<Indicator[]>;
  getIndicator(id: number): Promise<Indicator | undefined>;
  createIndicator(indicator: InsertIndicator): Promise<Indicator>;
  updateIndicator(id: number, indicator: Partial<InsertIndicator>): Promise<Indicator>;
  deleteIndicator(id: number): Promise<void>;
  
  // Report operations
  getReports(projectId?: number): Promise<Report[]>;
  getReport(id: number): Promise<Report | undefined>;
  createReport(report: InsertReport): Promise<Report>;
  deleteReport(id: number): Promise<void>;
  
  // Data import operations
  getDataImports(projectId?: number): Promise<DataImport[]>;
  createDataImport(dataImport: InsertDataImport): Promise<DataImport>;
  updateDataImport(id: number, dataImport: Partial<InsertDataImport>): Promise<DataImport>;
  deleteDataImport(id: number): Promise<void>;
  
  // Audit log operations
  createAuditLog(log: InsertAuditLog): Promise<AuditLog>;
  getAuditLogs(limit?: number): Promise<AuditLog[]>;
  
  // Dashboard statistics
  getDashboardStats(projectId?: number): Promise<{
    totalConnections: number;
    activeForms: number;
    avgCoverage: number;
    pendingAlerts: number;
    recentActivity: any[];
    koboForms?: number;
    koboSubmissions?: number;
  }>;
  
  // Marco Lógico operations
  getMarcoLogico(projectId: number): Promise<MarcoLogico | undefined>;
  createMarcoLogico(marcoLogico: InsertMarcoLogico): Promise<MarcoLogico>;
  updateMarcoLogico(id: number, marcoLogico: Partial<InsertMarcoLogico>): Promise<MarcoLogico>;
  deleteMarcoLogico(id: number): Promise<void>;
  
  // Project Tasks operations
  getProjectTasks(projectId: number): Promise<ProjectTask[]>;
  createProjectTask(task: InsertProjectTask): Promise<ProjectTask>;
  updateProjectTask(id: number, task: Partial<InsertProjectTask>): Promise<ProjectTask>;
  deleteProjectTask(id: number): Promise<void>;
  initializeDefaultTasks(projectId: number): Promise<ProjectTask[]>;

  // Admin Users operations
  getAdminUsers(): Promise<AdminUser[]>;
  getAdminUser(id: number): Promise<AdminUser | undefined>;
  createAdminUser(user: InsertAdminUser): Promise<AdminUser>;
  updateAdminUser(id: number, user: Partial<InsertAdminUser>): Promise<AdminUser>;
  deleteAdminUser(id: number): Promise<void>;

  // Service Provider Users operations
  getServiceProviderUsers(serviceProvider?: string): Promise<ServiceProviderUser[]>;
  getServiceProviderUser(id: number): Promise<ServiceProviderUser | undefined>;
  createServiceProviderUser(user: InsertServiceProviderUser): Promise<ServiceProviderUser>;
  updateServiceProviderUser(id: number, user: Partial<InsertServiceProviderUser>): Promise<ServiceProviderUser>;
  deleteServiceProviderUser(id: number): Promise<void>;
  
  // Enhanced user management with service provider assignments
  getAllUsersWithProviders(): Promise<any[]>;
  createUserWithProviders(userData: any): Promise<User>;
  updateUserWithProviders(userId: string, userData: any): Promise<User>;

  // Service Provider operations
  getServiceProviders(): Promise<ServiceProvider[]>;
  getServiceProvider(id: number): Promise<ServiceProvider | undefined>;
  createServiceProvider(provider: InsertServiceProvider): Promise<ServiceProvider>;
  updateServiceProvider(id: number, provider: Partial<InsertServiceProvider>): Promise<ServiceProvider>;

  // Water Project operations
  getWaterProjects(): Promise<WaterProject[]>;
  getWaterProjectsByServiceProvider(serviceProvider: string): Promise<WaterProject[]>;
  getWaterProject(id: number): Promise<WaterProject | undefined>;
  createWaterProject(project: InsertWaterProject): Promise<WaterProject>;
  updateWaterProject(id: number, project: Partial<InsertWaterProject>): Promise<WaterProject>;
  updateProjectBudget(projectId: number, expenseAmount: number): Promise<void>;
  archiveWaterProject(id: number, userId: number): Promise<WaterProject | undefined>;
  restoreWaterProject(id: number): Promise<WaterProject | undefined>;

  // Water Project User operations
  getWaterProjectUsers(projectId: number): Promise<WaterProjectUser[]>;
  createWaterProjectUser(assignment: InsertWaterProjectUser): Promise<WaterProjectUser>;
  isUserAssignedToWaterProject(projectId: number, userId: number): Promise<boolean>;

  // Water Project Indicator operations
  getWaterProjectIndicators(projectId: number): Promise<WaterProjectIndicator[]>;
  createWaterProjectIndicator(indicator: InsertWaterProjectIndicator): Promise<WaterProjectIndicator>;
  updateWaterProjectIndicator(indicatorId: number, data: Partial<WaterProjectIndicator>): Promise<WaterProjectIndicator>;
  deleteWaterProjectIndicator(indicatorId: number): Promise<void>;

  // Project Expense operations
  getProjectExpenses(projectId: number): Promise<ProjectExpense[]>;
  getProjectExpense(expenseId: number): Promise<ProjectExpense | undefined>;
  createProjectExpense(expense: InsertProjectExpense): Promise<ProjectExpense>;
  updateProjectExpenseStatus(expenseId: number, status: string): Promise<ProjectExpense>;

  // Project Timeline Task operations
  getProjectTimelineTasks(projectId: number): Promise<ProjectTimelineTask[]>;
  createProjectTimelineTask(task: InsertProjectTimelineTask): Promise<ProjectTimelineTask>;

  // Project Evidence operations
  getProjectEvidence(projectId: number): Promise<ProjectEvidence[]>;
  createProjectEvidence(evidence: InsertProjectEvidence): Promise<ProjectEvidence>;

  // Indicator Validation Statement operations
  getIndicatorValidationStatements(indicatorId: number): Promise<IndicatorValidationStatement[]>;
  createIndicatorValidationStatement(statement: InsertIndicatorValidationStatement): Promise<IndicatorValidationStatement>;
  updateIndicatorValidationStatement(id: number, statement: Partial<InsertIndicatorValidationStatement>): Promise<IndicatorValidationStatement>;
  deleteIndicatorValidationStatement(id: number): Promise<void>;

  // Indicator Quantitative Value operations
  getIndicatorQuantitativeValues(indicatorId: number): Promise<IndicatorQuantitativeValue[]>;
  createIndicatorQuantitativeValue(value: InsertIndicatorQuantitativeValue): Promise<IndicatorQuantitativeValue>;
  updateIndicatorQuantitativeValue(id: number, value: Partial<InsertIndicatorQuantitativeValue>): Promise<IndicatorQuantitativeValue>;
  deleteIndicatorQuantitativeValue(id: number): Promise<void>;

  // Map operations
  getMaps(serviceProviderId?: number): Promise<Map[]>;
  getMap(id: number): Promise<Map | undefined>;
  createMap(map: InsertMap): Promise<Map>;
  updateMap(id: number, map: Partial<InsertMap>): Promise<Map>;
  deleteMap(id: number): Promise<void>;

  // GeoJSON Layer operations
  getGeojsonLayers(mapId?: number): Promise<GeojsonLayer[]>;
  getGeojsonLayer(id: number): Promise<GeojsonLayer | undefined>;
  createGeojsonLayer(layer: InsertGeojsonLayer): Promise<GeojsonLayer>;
  updateGeojsonLayer(id: number, layer: Partial<InsertGeojsonLayer>): Promise<GeojsonLayer>;
  deleteGeojsonLayer(id: number): Promise<void>;

  // Indicator Tree View operations
  getIndicatorTreeViews(waterProjectId: number): Promise<IndicatorTreeView[]>;
  getIndicatorTreeView(id: number): Promise<IndicatorTreeView | undefined>;
  createIndicatorTreeView(view: InsertIndicatorTreeView): Promise<IndicatorTreeView>;
  updateIndicatorTreeView(id: number, view: Partial<InsertIndicatorTreeView>): Promise<IndicatorTreeView>;
  deleteIndicatorTreeView(id: number): Promise<void>;

  // Project Messages operations
  getProjectMessages(waterProjectId: number, userId?: number): Promise<ProjectMessage[]>;
  getPublicMessages(waterProjectId: number): Promise<ProjectMessage[]>;
  getDirectMessages(waterProjectId: number, userId: number, recipientId: number): Promise<ProjectMessage[]>;
  getUnreadCount(waterProjectId: number, userId: number): Promise<number>;
  createMessage(message: InsertProjectMessage): Promise<ProjectMessage>;
  markMessageAsRead(id: number): Promise<void>;
  deleteMessage(id: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(users.createdAt);
  }

  async updateUser(id: string, userData: Partial<UpsertUser>): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ ...userData, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  // Project-User relationship operations
  async getProjectUsers(projectId: number): Promise<ProjectUser[]> {
    return await db
      .select()
      .from(projectUsers)
      .where(eq(projectUsers.projectId, projectId))
      .orderBy(projectUsers.assignedAt);
  }

  async addUserToProject(assignment: InsertProjectUser): Promise<ProjectUser> {
    const [projectUser] = await db
      .insert(projectUsers)
      .values(assignment)
      .returning();
    return projectUser;
  }

  async removeUserFromProject(projectId: number, userId: string): Promise<void> {
    await db
      .delete(projectUsers)
      .where(and(
        eq(projectUsers.projectId, projectId),
        eq(projectUsers.userId, userId)
      ));
  }

  async updateUserProjectRole(projectId: number, userId: string, role: string): Promise<ProjectUser> {
    const [projectUser] = await db
      .update(projectUsers)
      .set({ role })
      .where(and(
        eq(projectUsers.projectId, projectId),
        eq(projectUsers.userId, userId)
      ))
      .returning();
    return projectUser;
  }

  async getUserProjects(userId: string): Promise<Project[]> {
    const userProjectList = await db
      .select({
        project: projects
      })
      .from(projectUsers)
      .innerJoin(projects, eq(projectUsers.projectId, projects.id))
      .where(eq(projectUsers.userId, userId));
    
    return userProjectList.map(up => up.project);
  }

  // Project operations
  async getProjects(): Promise<Project[]> {
    return await db.select().from(projects).orderBy(desc(projects.createdAt));
  }

  async getProject(id: number): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project;
  }

  async createProject(project: InsertProject): Promise<Project> {
    const [newProject] = await db.insert(projects).values(project).returning();
    return newProject;
  }

  async updateProject(id: number, project: Partial<InsertProject>): Promise<Project> {
    const [updatedProject] = await db
      .update(projects)
      .set({ ...project, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return updatedProject;
  }

  async deleteProject(id: number): Promise<void> {
    await db.delete(projects).where(eq(projects.id, id));
  }

  // Form operations
  async getForms(projectId?: number): Promise<Form[]> {
    if (projectId) {
      return await db.select().from(forms).where(eq(forms.projectId, projectId));
    }
    return await db.select().from(forms).orderBy(desc(forms.createdAt));
  }

  async getForm(id: number): Promise<Form | undefined> {
    const [form] = await db.select().from(forms).where(eq(forms.id, id));
    return form;
  }

  async createForm(form: InsertForm): Promise<Form> {
    const [newForm] = await db.insert(forms).values(form).returning();
    return newForm;
  }

  async updateForm(id: number, form: Partial<InsertForm>): Promise<Form> {
    const [updatedForm] = await db
      .update(forms)
      .set({ ...form, updatedAt: new Date() })
      .where(eq(forms.id, id))
      .returning();
    return updatedForm;
  }

  async deleteForm(id: number): Promise<void> {
    // La base de datos ahora elimina automáticamente en cascada:
    // - formSubmissions (via formId)
    // - koboFormMappings (via systemFormId)
    // - koboSubmissions (via systemSubmissionId de formSubmissions)
    await db.delete(forms).where(eq(forms.id, id));
  }

  // Form submission operations
  async getFormSubmissions(formId?: number): Promise<FormSubmission[]> {
    if (formId) {
      return await db.select().from(formSubmissions).where(eq(formSubmissions.formId, formId));
    }
    return await db.select().from(formSubmissions).orderBy(desc(formSubmissions.submittedAt));
  }

  async getFormSubmission(id: number): Promise<FormSubmission | undefined> {
    const [submission] = await db.select().from(formSubmissions).where(eq(formSubmissions.id, id));
    return submission;
  }

  async createFormSubmission(submission: InsertFormSubmission): Promise<FormSubmission> {
    const [newSubmission] = await db.insert(formSubmissions).values(submission).returning();
    return newSubmission;
  }

  async updateFormSubmission(id: number, submission: Partial<InsertFormSubmission>): Promise<FormSubmission> {
    const [updatedSubmission] = await db
      .update(formSubmissions)
      .set(submission)
      .where(eq(formSubmissions.id, id))
      .returning();
    return updatedSubmission;
  }

  async deleteFormSubmission(id: number): Promise<void> {
    // La base de datos elimina automáticamente koboSubmissions en cascada
    await db.delete(formSubmissions).where(eq(formSubmissions.id, id));
  }

  // Indicator operations
  async getIndicators(projectId?: number): Promise<Indicator[]> {
    if (projectId) {
      return await db.select().from(indicators).where(eq(indicators.projectId, projectId));
    }
    return await db.select().from(indicators).orderBy(desc(indicators.createdAt));
  }

  async getIndicator(id: number): Promise<Indicator | undefined> {
    const [indicator] = await db.select().from(indicators).where(eq(indicators.id, id));
    return indicator;
  }

  async createIndicator(indicator: InsertIndicator): Promise<Indicator> {
    const [newIndicator] = await db.insert(indicators).values(indicator).returning();
    return newIndicator;
  }

  async updateIndicator(id: number, indicator: Partial<InsertIndicator>): Promise<Indicator> {
    const [updatedIndicator] = await db
      .update(indicators)
      .set({ ...indicator, updatedAt: new Date() })
      .where(eq(indicators.id, id))
      .returning();
    return updatedIndicator;
  }

  async deleteIndicator(id: number): Promise<void> {
    await db.delete(indicators).where(eq(indicators.id, id));
  }

  // Report operations
  async getReports(projectId?: number): Promise<Report[]> {
    if (projectId) {
      return await db.select().from(reports).where(eq(reports.projectId, projectId));
    }
    return await db.select().from(reports).orderBy(desc(reports.createdAt));
  }

  async getReport(id: number): Promise<Report | undefined> {
    const [report] = await db.select().from(reports).where(eq(reports.id, id));
    return report;
  }

  async createReport(report: InsertReport): Promise<Report> {
    const [newReport] = await db.insert(reports).values(report).returning();
    return newReport;
  }

  async deleteReport(id: number): Promise<void> {
    await db.delete(reports).where(eq(reports.id, id));
  }

  // Data import operations
  async getDataImports(projectId?: number): Promise<DataImport[]> {
    let imports;
    if (projectId) {
      imports = await db.select().from(dataImports).where(eq(dataImports.projectId, projectId));
    } else {
      imports = await db.select().from(dataImports).orderBy(desc(dataImports.importedAt));
    }
    
    // Parse JSON data strings back to arrays
    return imports.map(dataImport => ({
      ...dataImport,
      data: typeof dataImport.data === 'string' ? 
        (() => {
          try {
            return JSON.parse(dataImport.data);
          } catch (e) {
            console.warn(`Failed to parse data for import ${dataImport.id}:`, e);
            return dataImport.data;
          }
        })() : 
        dataImport.data
    }));
  }

  async createDataImport(dataImport: InsertDataImport): Promise<DataImport> {
    const [newDataImport] = await db.insert(dataImports).values(dataImport).returning();
    return newDataImport;
  }

  async updateDataImport(id: number, dataImport: Partial<InsertDataImport>): Promise<DataImport> {
    const [updatedDataImport] = await db
      .update(dataImports)
      .set(dataImport)
      .where(eq(dataImports.id, id))
      .returning();
    return updatedDataImport;
  }

  async deleteDataImport(id: number): Promise<void> {
    await db.delete(dataImports).where(eq(dataImports.id, id));
  }

  // Audit log operations
  async createAuditLog(log: InsertAuditLog): Promise<AuditLog> {
    const [newLog] = await db.insert(auditLog).values(log).returning();
    return newLog;
  }

  async getAuditLogs(limit: number = 10): Promise<AuditLog[]> {
    return await db.select().from(auditLog).orderBy(desc(auditLog.timestamp)).limit(limit);
  }

  // Dashboard statistics
  async createLoginAuditLog(userId: string, ipAddress?: string, userAgent?: string): Promise<void> {
    await this.createAuditLog({
      action: "login",
      entityType: "user",
      entityId: userId,
      userId: userId,
      details: "Usuario inició sesión",
      ipAddress: ipAddress || "127.0.0.1",
      userAgent: userAgent || "Unknown browser",
    });
  }

  async createLogoutAuditLog(userId: string, ipAddress?: string): Promise<void> {
    await this.createAuditLog({
      action: "logout",
      entityType: "user",
      entityId: userId,
      userId: userId,
      details: "Usuario cerró sesión",
      ipAddress: ipAddress || "127.0.0.1",
    });
  }

  async getDashboardStats(projectId?: number): Promise<{
    totalConnections: number;
    activeForms: number;
    avgCoverage: number;
    pendingAlerts: number;
    recentActivity: any[];
    koboForms?: number;
    koboSubmissions?: number;
  }> {
    const recentActivity = await this.getAuditLogs(5);
    
    // Calculate total connections from form submissions
    const submissionsQuery = projectId 
      ? db.select({ count: count() }).from(formSubmissions)
          .innerJoin(forms, eq(formSubmissions.formId, forms.id))
          .where(eq(forms.projectId, projectId))
      : db.select({ count: count() }).from(formSubmissions);
    
    const [submissionsCount] = await submissionsQuery;
    
    // Count active forms
    const activeFormsQuery = projectId
      ? db.select({ count: count() }).from(forms)
          .where(and(eq(forms.status, 'active'), eq(forms.projectId, projectId)))
      : db.select({ count: count() }).from(forms).where(eq(forms.status, 'active'));
    
    // Count Kobo forms
    const koboFormsQuery = db.select({ count: count() }).from(koboForms)
      .where(eq(koboForms.isActive, true));
    const [koboFormsCount] = await koboFormsQuery;
    
    // Count Kobo submissions with optimized query (single join instead of N+1)
    const koboSubmissionsQuery = db
      .select({ count: count() })
      .from(formSubmissions)
      .innerJoin(koboFormMappings, eq(formSubmissions.formId, koboFormMappings.systemFormId));
    const [koboSubmissionsCount] = await koboSubmissionsQuery;
    
    const [activeFormsCount] = await activeFormsQuery;
    
    // Count pending submissions for alerts
    const pendingQuery = projectId
      ? db.select({ count: count() }).from(formSubmissions)
          .innerJoin(forms, eq(formSubmissions.formId, forms.id))
          .where(and(eq(formSubmissions.validationStatus, 'pending'), eq(forms.projectId, projectId)))
      : db.select({ count: count() }).from(formSubmissions)
          .where(eq(formSubmissions.validationStatus, 'pending'));
    
    const [pendingCount] = await pendingQuery;
    
    // Calculate average coverage from indicators
    const coverageQuery = projectId
      ? db.select().from(indicators)
          .where(and(eq(indicators.projectId, projectId), sql`${indicators.unit} = '%'`))
      : db.select().from(indicators).where(sql`${indicators.unit} = '%'`);
    
    const coverageIndicators = await coverageQuery;
    const avgCoverage = coverageIndicators.length > 0 
      ? coverageIndicators.reduce((sum, ind) => sum + (parseFloat(ind.currentValue || '0')), 0) / coverageIndicators.length
      : 0;
    
    return {
      totalConnections: submissionsCount?.count || 0,
      activeForms: activeFormsCount?.count || 0,
      avgCoverage: Math.round(avgCoverage * 10) / 10,
      pendingAlerts: pendingCount?.count || 0,
      recentActivity,
      koboForms: koboFormsCount?.count || 0,
      koboSubmissions: koboSubmissionsCount?.count || 0,
    };
  }

  // Marco Lógico operations
  async getMarcoLogico(projectId: number): Promise<MarcoLogico | undefined> {
    const [marcoLogicoData] = await db
      .select()
      .from(marcoLogico)
      .where(eq(marcoLogico.projectId, projectId));
    return marcoLogicoData;
  }

  async createMarcoLogico(marcoLogicoData: InsertMarcoLogico): Promise<MarcoLogico> {
    const [created] = await db
      .insert(marcoLogico)
      .values(marcoLogicoData)
      .returning();
    return created;
  }

  async updateMarcoLogico(id: number, marcoLogicoData: Partial<InsertMarcoLogico>): Promise<MarcoLogico> {
    const [updated] = await db
      .update(marcoLogico)
      .set({ ...marcoLogicoData, updatedAt: new Date() })
      .where(eq(marcoLogico.id, id))
      .returning();
    return updated;
  }

  async deleteMarcoLogico(id: number): Promise<void> {
    await db.delete(marcoLogico).where(eq(marcoLogico.id, id));
  }

  // Project Tasks operations
  async getProjectTasks(projectId: number): Promise<ProjectTask[]> {
    const tasks = await db
      .select()
      .from(projectTasks)
      .where(eq(projectTasks.projectId, projectId))
      .orderBy(projectTasks.category, projectTasks.createdAt);
    return tasks;
  }

  async createProjectTask(taskData: InsertProjectTask): Promise<ProjectTask> {
    const [created] = await db
      .insert(projectTasks)
      .values(taskData)
      .returning();
    return created;
  }

  async updateProjectTask(id: number, taskData: Partial<InsertProjectTask>): Promise<ProjectTask> {
    const updateData = { 
      ...taskData, 
      updatedAt: new Date(),
      ...(taskData.status === 'completed' ? { completedAt: new Date() } : {})
    };
    
    const [updated] = await db
      .update(projectTasks)
      .set(updateData)
      .where(eq(projectTasks.id, id))
      .returning();
    return updated;
  }

  async deleteProjectTask(id: number): Promise<void> {
    await db.delete(projectTasks).where(eq(projectTasks.id, id));
  }

  async initializeDefaultTasks(projectId: number): Promise<ProjectTask[]> {
    const defaultTasks = [
      // Formularios
      {
        projectId,
        category: 'forms',
        taskName: 'Diseñar formulario de conexiones domiciliarias',
        description: 'Crear formulario para registrar nuevas conexiones de agua potable',
        priority: 'high'
      },
      {
        projectId,
        category: 'forms',
        taskName: 'Crear formulario de calidad del agua',
        description: 'Diseñar formulario para monitoreo de turbidez y parámetros de calidad',
        priority: 'high'
      },
      {
        projectId,
        category: 'forms',
        taskName: 'Configurar formulario de infraestructura',
        description: 'Formulario para registro de tanques, tuberías y equipos',
        priority: 'medium'
      },
      
      // Recolección de Datos
      {
        projectId,
        category: 'submissions',
        taskName: 'Capacitar personal de campo',
        description: 'Entrenar equipos en uso de formularios y recolección de datos',
        priority: 'high'
      },
      {
        projectId,
        category: 'submissions',
        taskName: 'Realizar trabajo de campo - Zona Norte',
        description: 'Recolectar datos en provincias del norte (Santiago, Puerto Plata)',
        priority: 'high'
      },
      {
        projectId,
        category: 'submissions',
        taskName: 'Realizar trabajo de campo - Zona Sur',
        description: 'Recolectar datos en provincias del sur (San Cristóbal, Barahona)',
        priority: 'medium'
      },
      {
        projectId,
        category: 'submissions',
        taskName: 'Completar 100 envíos de formularios',
        description: 'Meta de recolección de datos para análisis estadístico',
        priority: 'high'
      },
      
      // Validación
      {
        projectId,
        category: 'validation',
        taskName: 'Revisar datos de calidad del agua',
        description: 'Validar parámetros de turbidez según normas OMS',
        priority: 'high'
      },
      {
        projectId,
        category: 'validation',
        taskName: 'Verificar coordenadas GPS',
        description: 'Confirmar ubicaciones geográficas de puntos de muestreo',
        priority: 'medium'
      },
      {
        projectId,
        category: 'validation',
        taskName: 'Aprobar datos validados',
        description: 'Aprobar 50 registros para análisis final',
        priority: 'medium'
      },
      
      // Reportes
      {
        projectId,
        category: 'reports',
        taskName: 'Generar reporte de cobertura',
        description: 'Informe sobre cobertura del servicio de agua por provincia',
        priority: 'medium'
      },
      {
        projectId,
        category: 'reports',
        taskName: 'Crear reporte de calidad',
        description: 'Análisis de parámetros de calidad del agua',
        priority: 'high'
      },
      {
        projectId,
        category: 'reports',
        taskName: 'Elaborar reporte ejecutivo',
        description: 'Resumen ejecutivo para autoridades del MEPYD',
        priority: 'high'
      },
      
      // Marco Lógico
      {
        projectId,
        category: 'marco-logico',
        taskName: 'Completar matriz de planificación',
        description: 'Llenar todas las secciones del Marco Lógico del proyecto',
        priority: 'medium'
      },
      {
        projectId,
        category: 'marco-logico',
        taskName: 'Definir indicadores SMART',
        description: 'Establecer indicadores específicos, medibles y alcanzables',
        priority: 'low'
      }
    ];

    const createdTasks = [];
    for (const task of defaultTasks) {
      const created = await this.createProjectTask(task as InsertProjectTask);
      createdTasks.push(created);
    }
    
    return createdTasks;
  }
  // Admin Users operations
  async getAdminUsers(): Promise<AdminUser[]> {
    return await db.select().from(adminUsers).orderBy(adminUsers.createdAt);
  }

  async getAdminUser(id: number): Promise<AdminUser | undefined> {
    const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, id));
    return user;
  }

  async createAdminUser(userData: InsertAdminUser): Promise<AdminUser> {
    const [user] = await db
      .insert(adminUsers)
      .values(userData)
      .returning();
    return user;
  }

  async updateAdminUser(id: number, userData: Partial<InsertAdminUser>): Promise<AdminUser> {
    const [user] = await db
      .update(adminUsers)
      .set({ ...userData, updatedAt: new Date() })
      .where(eq(adminUsers.id, id))
      .returning();
    return user;
  }

  async deleteAdminUser(id: number): Promise<void> {
    await db.delete(adminUsers).where(eq(adminUsers.id, id));
  }

  // Service Provider Users operations
  async getServiceProviderUsers(serviceProvider?: string): Promise<ServiceProviderUser[]> {
    if (serviceProvider) {
      return await db
        .select()
        .from(serviceProviderUsers)
        .where(eq(serviceProviderUsers.serviceProvider, serviceProvider))
        .orderBy(serviceProviderUsers.createdAt);
    }
    return await db.select().from(serviceProviderUsers).orderBy(serviceProviderUsers.createdAt);
  }

  async getServiceProviderUser(id: number): Promise<ServiceProviderUser | undefined> {
    const [user] = await db.select().from(serviceProviderUsers).where(eq(serviceProviderUsers.id, id));
    return user;
  }

  async createServiceProviderUser(userData: InsertServiceProviderUser): Promise<ServiceProviderUser> {
    const [user] = await db
      .insert(serviceProviderUsers)
      .values(userData)
      .returning();
    return user;
  }

  async updateServiceProviderUser(id: number, userData: Partial<InsertServiceProviderUser>): Promise<ServiceProviderUser> {
    const [user] = await db
      .update(serviceProviderUsers)
      .set({ ...userData, updatedAt: new Date() })
      .where(eq(serviceProviderUsers.id, id))
      .returning();
    return user;
  }

  async deleteServiceProviderUser(id: number): Promise<void> {
    // Soft delete: deactivate user instead of deleting to preserve foreign key relationships
    await db
      .update(serviceProviderUsers)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(serviceProviderUsers.id, id));
  }

  // Enhanced user management with service provider assignments
  async getAllUsersWithProviders(): Promise<any[]> {
    // Get all ACTIVE users from service provider users table
    const serviceProviderUsersList = await db
      .select()
      .from(serviceProviderUsers)
      .where(eq(serviceProviderUsers.isActive, true))
      .orderBy(serviceProviderUsers.createdAt);

    // Transform the data to match expected format
    const usersMap = new Map();
    
    serviceProviderUsersList.forEach(user => {
      const userKey = `${user.username}_${user.email}`;
      
      if (!usersMap.has(userKey)) {
        usersMap.set(userKey, {
          id: user.id,
          username: user.username,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role || 'viewer',
          isActive: user.isActive,
          createdAt: user.createdAt,
          lastLogin: user.lastLogin,
          serviceProviders: []
        });
      }
      
      usersMap.get(userKey).serviceProviders.push(user.serviceProvider);
    });

    return Array.from(usersMap.values());
  }

  async createUserWithProviders(userData: any): Promise<any> {
    const { serviceProviders, password, username, email, firstName, lastName, role } = userData;
    
    try {
      // Create users in service provider table for each assigned provider
      const createdUsers = [];
      
      for (const provider of serviceProviders) {
        // Check if user already exists for this provider
        const existingUsers = await db
          .select()
          .from(serviceProviderUsers)
          .where(
            and(
              eq(serviceProviderUsers.serviceProvider, provider),
              eq(serviceProviderUsers.username, username)
            )
          );
        
        if (existingUsers.length > 0) {
          const existingUser = existingUsers[0];
          
          // If user exists but is inactive, reactivate them
          if (!existingUser.isActive) {
            const [reactivatedUser] = await db
              .update(serviceProviderUsers)
              .set({
                password: await bcrypt.hash(password, 10),
                email,
                firstName,
                lastName,
                role: role || 'viewer',
                isActive: true,
                updatedAt: new Date(),
              })
              .where(eq(serviceProviderUsers.id, existingUser.id))
              .returning();
            
            createdUsers.push(reactivatedUser);
          } else {
            // User exists and is active - cannot create duplicate
            throw new Error('Usuario ya existe y está activo en esta prestadora');
          }
        } else {
          // User doesn't exist, create new one
          const [newUser] = await db
            .insert(serviceProviderUsers)
            .values({
              serviceProvider: provider,
              username,
              password: await bcrypt.hash(password, 10),
              email,
              firstName,
              lastName,
              role: role || 'viewer',
              isActive: true,
            })
            .returning();
          
          createdUsers.push(newUser);
        }
      }

      // Return the first created user (for compatibility)
      return createdUsers[0];
    } catch (error: any) {
      if (error.code === '23505') { // Unique constraint violation
        throw new Error('Usuario o email ya existe');
      }
      throw error;
    }
  }

  async updateUserWithProviders(userId: string, userData: any): Promise<User> {
    const { serviceProviders, password, username, email, firstName, lastName, role } = userData;
    
    try {
      // Prepare update data
      const updateData: any = {
        ...(username && { username }),
        ...(email && { email }),
        ...(firstName !== undefined && { firstName }),
        ...(lastName !== undefined && { lastName }),
        ...(role && { role }),
        ...(password && { password: await bcrypt.hash(password, 10) }),
        updatedAt: new Date(),
      };

      // Get the user's current service providers
      const existingUsers = await db
        .select()
        .from(serviceProviderUsers)
        .where(eq(serviceProviderUsers.id, parseInt(userId)));

      if (existingUsers.length === 0) {
        throw new Error('Usuario no encontrado');
      }

      const currentProvider = existingUsers[0].serviceProvider;

      // Update the user in serviceProviderUsers
      const [updatedUser] = await db
        .update(serviceProviderUsers)
        .set(updateData)
        .where(eq(serviceProviderUsers.id, parseInt(userId)))
        .returning();

      // If service providers list changed, handle the reassignment
      if (serviceProviders && serviceProviders.length > 0) {
        const newProviders = serviceProviders.filter((p: string) => p !== currentProvider);
        
        // Create users for new providers
        for (const provider of newProviders) {
          const existingInProvider = await db
            .select()
            .from(serviceProviderUsers)
            .where(
              and(
                eq(serviceProviderUsers.serviceProvider, provider),
                eq(serviceProviderUsers.username, updateData.username || existingUsers[0].username)
              )
            );

          if (existingInProvider.length === 0) {
            await db
              .insert(serviceProviderUsers)
              .values({
                serviceProvider: provider,
                username: updateData.username || existingUsers[0].username,
                password: updateData.password || existingUsers[0].password,
                email: updateData.email || existingUsers[0].email,
                firstName: updateData.firstName !== undefined ? updateData.firstName : existingUsers[0].firstName,
                lastName: updateData.lastName !== undefined ? updateData.lastName : existingUsers[0].lastName,
                role: updateData.role || existingUsers[0].role,
                isActive: true,
              });
          }
        }

        // Deactivate user in removed providers
        const removedProviders = [currentProvider].filter((p: string) => !serviceProviders.includes(p));
        if (removedProviders.length > 0) {
          await db
            .update(serviceProviderUsers)
            .set({ isActive: false, updatedAt: new Date() })
            .where(
              and(
                eq(serviceProviderUsers.username, updateData.username || existingUsers[0].username),
                sql`service_provider IN (${sql.join(removedProviders.map((p: string) => sql`${p}`), sql`, `)})`
              )
            );
        }
      }

      return updatedUser as any;
    } catch (error) {
      if ((error as any).code === '23505') {
        throw new Error('Usuario o email ya existe');
      }
      throw error;
    }
  }

  // Service Provider operations
  async getServiceProviders(): Promise<ServiceProvider[]> {
    return await db.select().from(serviceProviders).orderBy(serviceProviders.name);
  }

  async getServiceProvider(id: number): Promise<ServiceProvider | undefined> {
    const [provider] = await db.select().from(serviceProviders).where(eq(serviceProviders.id, id));
    return provider;
  }

  async createServiceProvider(provider: InsertServiceProvider): Promise<ServiceProvider> {
    const [newProvider] = await db.insert(serviceProviders).values(provider).returning();
    return newProvider;
  }

  async updateServiceProvider(id: number, provider: Partial<InsertServiceProvider>): Promise<ServiceProvider> {
    const [updatedProvider] = await db
      .update(serviceProviders)
      .set({ ...provider, updatedAt: new Date() })
      .where(eq(serviceProviders.id, id))
      .returning();
    return updatedProvider;
  }

  // Water Project operations
  async getWaterProjects(): Promise<WaterProject[]> {
    return await db
      .select()
      .from(waterProjects)
      .where(eq(waterProjects.archived, false))
      .orderBy(desc(waterProjects.createdAt));
  }

  async getWaterProjectsByServiceProvider(serviceProviderCode: string): Promise<WaterProject[]> {
    // First get the service provider ID from the code
    const [provider] = await db
      .select({ id: serviceProviders.id })
      .from(serviceProviders)
      .where(eq(serviceProviders.code, serviceProviderCode));
    
    if (!provider) {
      return [];
    }

    return await db
      .select()
      .from(waterProjects)
      .where(and(
        eq(waterProjects.serviceProviderId, provider.id),
        eq(waterProjects.archived, false)
      ))
      .orderBy(desc(waterProjects.createdAt));
  }

  async getWaterProject(id: number): Promise<WaterProject | undefined> {
    const [project] = await db.select().from(waterProjects).where(eq(waterProjects.id, id));
    return project;
  }

  async createWaterProject(project: InsertWaterProject): Promise<WaterProject> {
    const insertData = {
      ...project,
      totalExpenses: '0.00',
      currentBudget: project.initialBudget?.toString() || '0.00',
    };
    
    // Convert initialBudget to string if it exists
    if (project.initialBudget !== undefined) {
      insertData.initialBudget = project.initialBudget.toString();
    }
    
    const [newProject] = await db.insert(waterProjects).values(insertData).returning();
    return newProject;
  }

  async updateWaterProject(id: number, project: Partial<InsertWaterProject>): Promise<WaterProject> {
    const updateData: any = {
      ...project,
      updatedAt: new Date(),
    };
    
    // Convert number fields to strings if present
    if (project.initialBudget !== undefined) {
      updateData.initialBudget = project.initialBudget.toString();
    }
    if (project.currentBudget !== undefined) {
      updateData.currentBudget = project.currentBudget.toString();
    }
    
    const [updatedProject] = await db
      .update(waterProjects)
      .set(updateData)
      .where(eq(waterProjects.id, id))
      .returning();
    return updatedProject;
  }

  async deleteWaterProject(id: number): Promise<boolean> {
    try {
      // Get all indicators for this project first
      const indicators = await db
        .select()
        .from(waterProjectIndicators)
        .where(eq(waterProjectIndicators.projectId, id));
      
      const indicatorIds = indicators.map(ind => ind.id);
      
      // Delete indicator-related records first (deepest level)
      if (indicatorIds.length > 0) {
        // Delete validation statements for these indicators
        await db.delete(indicatorValidationStatements)
          .where(sql`${indicatorValidationStatements.indicatorId} IN (${sql.join(indicatorIds.map(id => sql`${id}`), sql`, `)})`);
        
        // Delete quantitative values for these indicators
        await db.delete(indicatorQuantitativeValues)
          .where(sql`${indicatorQuantitativeValues.indicatorId} IN (${sql.join(indicatorIds.map(id => sql`${id}`), sql`, `)})`);
      }
      
      // Delete message-related records (must be before projectMessages)
      await db.delete(projectMessageMentions).where(eq(projectMessageMentions.waterProjectId, id));
      
      // Delete project messages
      await db.delete(projectMessages).where(eq(projectMessages.waterProjectId, id));
      
      // Delete indicator tree layouts and views
      await db.delete(indicatorTreeLayouts).where(eq(indicatorTreeLayouts.waterProjectId, id));
      await db.delete(indicatorTreeViews).where(eq(indicatorTreeViews.waterProjectId, id));
      
      // Delete project-level related records
      await db.delete(waterProjectUsers).where(eq(waterProjectUsers.projectId, id));
      await db.delete(waterProjectIndicators).where(eq(waterProjectIndicators.projectId, id));
      await db.delete(projectExpenses).where(eq(projectExpenses.projectId, id));
      await db.delete(projectTimelineTasks).where(eq(projectTimelineTasks.projectId, id));
      await db.delete(projectEvidence).where(eq(projectEvidence.projectId, id));
      
      // Set waterProjectId to null for forms, submissions, imports, and integrations
      await db.update(forms).set({ waterProjectId: null }).where(eq(forms.waterProjectId, id));
      await db.update(formSubmissions).set({ waterProjectId: null }).where(eq(formSubmissions.waterProjectId, id));
      await db.update(dataImports).set({ waterProjectId: null }).where(eq(dataImports.waterProjectId, id));
      await db.update(koboIntegrations).set({ waterProjectId: null }).where(eq(koboIntegrations.waterProjectId, id));
      
      // Finally, delete the project itself
      const result = await db.delete(waterProjects).where(eq(waterProjects.id, id));
      return (result.rowCount || 0) > 0;
    } catch (error) {
      console.error("Error deleting water project:", error);
      return false;
    }
  }

  async updateProjectBudget(projectId: number, expenseAmount: number): Promise<void> {
    const project = await this.getWaterProject(projectId);
    if (project) {
      const currentExpenses = parseFloat(project.totalExpenses || '0');
      const newTotalExpenses = currentExpenses + expenseAmount;
      const currentBudget = parseFloat(project.initialBudget || '0') - newTotalExpenses;
      
      await db
        .update(waterProjects)
        .set({
          totalExpenses: newTotalExpenses.toString(),
          currentBudget: Math.max(0, currentBudget).toString(),
          updatedAt: new Date(),
        })
        .where(eq(waterProjects.id, projectId));
    }
  }

  async archiveWaterProject(id: number, userId: number): Promise<WaterProject | undefined> {
    const [archivedProject] = await db
      .update(waterProjects)
      .set({
        archived: true,
        archivedAt: new Date(),
        archivedBy: userId,
        updatedAt: new Date(),
      })
      .where(eq(waterProjects.id, id))
      .returning();
    return archivedProject;
  }

  async restoreWaterProject(id: number): Promise<WaterProject | undefined> {
    const [restoredProject] = await db
      .update(waterProjects)
      .set({
        archived: false,
        archivedAt: null,
        archivedBy: null,
        updatedAt: new Date(),
      })
      .where(eq(waterProjects.id, id))
      .returning();
    return restoredProject;
  }

  // Project Expenses operations
  async createProjectExpense(expense: InsertProjectExpense): Promise<ProjectExpense> {
    const [newExpense] = await db.insert(projectExpenses).values(expense).returning();
    return newExpense;
  }

  async getProjectExpenses(projectId: number): Promise<ProjectExpense[]> {
    return await db
      .select()
      .from(projectExpenses)
      .where(eq(projectExpenses.projectId, projectId))
      .orderBy(desc(projectExpenses.createdAt));
  }

  async getProjectExpense(expenseId: number): Promise<ProjectExpense | undefined> {
    const [expense] = await db
      .select()
      .from(projectExpenses)
      .where(eq(projectExpenses.id, expenseId))
      .limit(1);
    return expense;
  }

  async updateProjectExpenseStatus(expenseId: number, status: string): Promise<ProjectExpense> {
    const [updatedExpense] = await db
      .update(projectExpenses)
      .set({ status, updatedAt: new Date() })
      .where(eq(projectExpenses.id, expenseId))
      .returning();
    return updatedExpense;
  }

  // Water Project User operations
  async getWaterProjectUsers(projectId: number): Promise<WaterProjectUser[]> {
    return await db.select().from(waterProjectUsers).where(eq(waterProjectUsers.projectId, projectId));
  }

  async createWaterProjectUser(assignment: InsertWaterProjectUser): Promise<WaterProjectUser> {
    const [newAssignment] = await db.insert(waterProjectUsers).values(assignment).returning();
    return newAssignment;
  }

  async isUserAssignedToWaterProject(projectId: number, userId: number): Promise<boolean> {
    const [assignment] = await db
      .select()
      .from(waterProjectUsers)
      .where(
        and(
          eq(waterProjectUsers.projectId, projectId),
          eq(waterProjectUsers.userId, userId),
          eq(waterProjectUsers.isActive, true)
        )
      )
      .limit(1);
    return !!assignment;
  }

  // Water Project Indicator operations
  async getWaterProjectIndicators(projectId: number): Promise<WaterProjectIndicator[]> {
    return await db.select().from(waterProjectIndicators).where(eq(waterProjectIndicators.projectId, projectId));
  }

  async createWaterProjectIndicator(indicator: InsertWaterProjectIndicator): Promise<WaterProjectIndicator> {
    const [newIndicator] = await db.insert(waterProjectIndicators).values(indicator).returning();
    return newIndicator;
  }

  async updateWaterProjectIndicator(indicatorId: number, data: Partial<WaterProjectIndicator>): Promise<WaterProjectIndicator> {
    const [updatedIndicator] = await db
      .update(waterProjectIndicators)
      .set(data)
      .where(eq(waterProjectIndicators.id, indicatorId))
      .returning();
    return updatedIndicator;
  }

  async deleteWaterProjectIndicator(indicatorId: number): Promise<void> {
    // First delete all validation statements associated with this indicator
    await db.delete(indicatorValidationStatements).where(eq(indicatorValidationStatements.indicatorId, indicatorId));
    
    // Then delete the indicator itself
    await db.delete(waterProjectIndicators).where(eq(waterProjectIndicators.id, indicatorId));
  }



  // Project Timeline Task operations
  async getProjectTimelineTasks(projectId: number): Promise<ProjectTimelineTask[]> {
    return await db.select().from(projectTimelineTasks).where(eq(projectTimelineTasks.projectId, projectId)).orderBy(projectTimelineTasks.startDate);
  }

  async createProjectTimelineTask(task: InsertProjectTimelineTask): Promise<ProjectTimelineTask> {
    const [newTask] = await db.insert(projectTimelineTasks).values(task).returning();
    return newTask;
  }

  // Project Evidence operations
  async getProjectEvidence(projectId: number): Promise<ProjectEvidence[]> {
    return await db.select().from(projectEvidence).where(eq(projectEvidence.projectId, projectId)).orderBy(desc(projectEvidence.uploadedAt));
  }

  async createProjectEvidence(evidence: InsertProjectEvidence): Promise<ProjectEvidence> {
    const [newEvidence] = await db.insert(projectEvidence).values(evidence).returning();
    return newEvidence;
  }

  // Indicator Validation Statement operations
  async getIndicatorValidationStatements(indicatorId: number): Promise<IndicatorValidationStatement[]> {
    return await db
      .select()
      .from(indicatorValidationStatements)
      .where(eq(indicatorValidationStatements.indicatorId, indicatorId))
      .orderBy(indicatorValidationStatements.statementNumber);
  }

  async createIndicatorValidationStatement(statement: InsertIndicatorValidationStatement): Promise<IndicatorValidationStatement> {
    const [newStatement] = await db.insert(indicatorValidationStatements).values(statement).returning();
    return newStatement;
  }

  async updateIndicatorValidationStatement(id: number, statement: Partial<InsertIndicatorValidationStatement>): Promise<IndicatorValidationStatement> {
    const [updatedStatement] = await db
      .update(indicatorValidationStatements)
      .set({ ...statement, updatedAt: new Date() })
      .where(eq(indicatorValidationStatements.id, id))
      .returning();
    return updatedStatement;
  }

  async deleteIndicatorValidationStatement(id: number): Promise<void> {
    await db.delete(indicatorValidationStatements).where(eq(indicatorValidationStatements.id, id));
  }

  // Indicator Quantitative Value operations
  async getIndicatorQuantitativeValues(indicatorId: number): Promise<IndicatorQuantitativeValue[]> {
    return await db
      .select()
      .from(indicatorQuantitativeValues)
      .where(and(
        eq(indicatorQuantitativeValues.indicatorId, indicatorId),
        eq(indicatorQuantitativeValues.isActive, true)
      ))
      .orderBy(desc(indicatorQuantitativeValues.measurementDate));
  }

  async createIndicatorQuantitativeValue(value: InsertIndicatorQuantitativeValue): Promise<IndicatorQuantitativeValue> {
    const [newValue] = await db.insert(indicatorQuantitativeValues).values(value).returning();
    return newValue;
  }

  async updateIndicatorQuantitativeValue(id: number, value: Partial<InsertIndicatorQuantitativeValue>): Promise<IndicatorQuantitativeValue> {
    const [updatedValue] = await db
      .update(indicatorQuantitativeValues)
      .set(value)
      .where(eq(indicatorQuantitativeValues.id, id))
      .returning();
    return updatedValue;
  }

  async deleteIndicatorQuantitativeValue(id: number): Promise<void> {
    await db
      .update(indicatorQuantitativeValues)
      .set({ isActive: false })
      .where(eq(indicatorQuantitativeValues.id, id));
  }

  // Map operations
  async getMaps(serviceProviderId?: number): Promise<Map[]> {
    if (serviceProviderId) {
      return await db
        .select()
        .from(maps)
        .where(
          or(
            eq(maps.serviceProviderId, serviceProviderId),
            eq(maps.isPublic, true)
          )
        )
        .orderBy(desc(maps.createdAt));
    }
    return await db
      .select()
      .from(maps)
      .where(eq(maps.isPublic, true))
      .orderBy(desc(maps.createdAt));
  }

  async getMap(id: number): Promise<Map | undefined> {
    const [map] = await db.select().from(maps).where(eq(maps.id, id));
    return map;
  }

  async createMap(map: InsertMap): Promise<Map> {
    const [newMap] = await db.insert(maps).values(map).returning();
    return newMap;
  }

  async updateMap(id: number, map: Partial<InsertMap>): Promise<Map> {
    const [updatedMap] = await db
      .update(maps)
      .set({ ...map, updatedAt: new Date() })
      .where(eq(maps.id, id))
      .returning();
    return updatedMap;
  }

  async deleteMap(id: number): Promise<void> {
    await db.delete(maps).where(eq(maps.id, id));
  }

  // GeoJSON Layer operations
  async getGeojsonLayers(mapId?: number): Promise<GeojsonLayer[]> {
    if (mapId) {
      return await db
        .select()
        .from(geojsonLayers)
        .where(eq(geojsonLayers.mapId, mapId))
        .orderBy(desc(geojsonLayers.createdAt));
    }
    return await db
      .select()
      .from(geojsonLayers)
      .where(eq(geojsonLayers.isPublic, true))
      .orderBy(desc(geojsonLayers.createdAt));
  }

  async getGeojsonLayer(id: number): Promise<GeojsonLayer | undefined> {
    const [layer] = await db.select().from(geojsonLayers).where(eq(geojsonLayers.id, id));
    return layer;
  }

  async createGeojsonLayer(layer: InsertGeojsonLayer): Promise<GeojsonLayer> {
    const [newLayer] = await db.insert(geojsonLayers).values(layer).returning();
    return newLayer;
  }

  async updateGeojsonLayer(id: number, layer: Partial<InsertGeojsonLayer>): Promise<GeojsonLayer> {
    const [updatedLayer] = await db
      .update(geojsonLayers)
      .set({ ...layer, updatedAt: new Date() })
      .where(eq(geojsonLayers.id, id))
      .returning();
    return updatedLayer;
  }

  async deleteGeojsonLayer(id: number): Promise<void> {
    await db.delete(geojsonLayers).where(eq(geojsonLayers.id, id));
  }

  // Indicator Tree View operations
  async getIndicatorTreeViews(waterProjectId: number): Promise<IndicatorTreeView[]> {
    return await db
      .select()
      .from(indicatorTreeViews)
      .where(eq(indicatorTreeViews.waterProjectId, waterProjectId))
      .orderBy(desc(indicatorTreeViews.isDefault), desc(indicatorTreeViews.createdAt));
  }

  async getIndicatorTreeView(id: number): Promise<IndicatorTreeView | undefined> {
    const [view] = await db
      .select()
      .from(indicatorTreeViews)
      .where(eq(indicatorTreeViews.id, id));
    return view;
  }

  async createIndicatorTreeView(viewData: InsertIndicatorTreeView): Promise<IndicatorTreeView> {
    const [view] = await db
      .insert(indicatorTreeViews)
      .values(viewData)
      .returning();
    return view;
  }

  async updateIndicatorTreeView(id: number, viewData: Partial<InsertIndicatorTreeView>): Promise<IndicatorTreeView> {
    const [view] = await db
      .update(indicatorTreeViews)
      .set({ ...viewData, updatedAt: new Date() })
      .where(eq(indicatorTreeViews.id, id))
      .returning();
    return view;
  }

  async deleteIndicatorTreeView(id: number): Promise<void> {
    await db.delete(indicatorTreeViews).where(eq(indicatorTreeViews.id, id));
  }

  // Project Messages operations
  async getProjectMessages(waterProjectId: number, userId?: number): Promise<ProjectMessage[]> {
    if (userId) {
      return await db
        .select()
        .from(projectMessages)
        .where(
          and(
            eq(projectMessages.waterProjectId, waterProjectId),
            or(
              eq(projectMessages.isPublic, true),
              eq(projectMessages.senderId, userId),
              eq(projectMessages.recipientId, userId)
            )
          )
        )
        .orderBy(desc(projectMessages.createdAt));
    }
    
    return await db
      .select()
      .from(projectMessages)
      .where(eq(projectMessages.waterProjectId, waterProjectId))
      .orderBy(desc(projectMessages.createdAt));
  }

  async getPublicMessages(waterProjectId: number): Promise<ProjectMessage[]> {
    return await db
      .select()
      .from(projectMessages)
      .where(
        and(
          eq(projectMessages.waterProjectId, waterProjectId),
          eq(projectMessages.isPublic, true)
        )
      )
      .orderBy(desc(projectMessages.createdAt));
  }

  async getDirectMessages(waterProjectId: number, userId: number, recipientId: number): Promise<ProjectMessage[]> {
    return await db
      .select()
      .from(projectMessages)
      .where(
        and(
          eq(projectMessages.waterProjectId, waterProjectId),
          eq(projectMessages.isPublic, false),
          or(
            and(
              eq(projectMessages.senderId, userId),
              eq(projectMessages.recipientId, recipientId)
            ),
            and(
              eq(projectMessages.senderId, recipientId),
              eq(projectMessages.recipientId, userId)
            )
          )
        )
      )
      .orderBy(desc(projectMessages.createdAt));
  }

  async getUnreadCount(waterProjectId: number, userId: number): Promise<number> {
    const [result] = await db
      .select({ count: count() })
      .from(projectMessages)
      .where(
        and(
          eq(projectMessages.waterProjectId, waterProjectId),
          eq(projectMessages.recipientId, userId),
          eq(projectMessages.isRead, false)
        )
      );
    return result?.count || 0;
  }

  async createMessage(messageData: InsertProjectMessage): Promise<ProjectMessage> {
    const [message] = await db
      .insert(projectMessages)
      .values(messageData)
      .returning();
    return message;
  }

  async markMessageAsRead(id: number): Promise<void> {
    await db
      .update(projectMessages)
      .set({ isRead: true, updatedAt: new Date() })
      .where(eq(projectMessages.id, id));
  }

  async deleteMessage(id: number): Promise<void> {
    await db.delete(projectMessages).where(eq(projectMessages.id, id));
  }
}

export const storage = new DatabaseStorage();
