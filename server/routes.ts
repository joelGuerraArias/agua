import type { Express, Request } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import { eq, and, count, inArray, desc, isNull, ne } from "drizzle-orm";
import { analyzeDataWithAI, analyzeDataWithChart, generateAdvancedChartWithPython, detectFieldType, normalizeFieldName, type ChatContext } from "./openai";
import { AuthService } from "./auth";
import { sendEmail, EmailTemplates } from "./email";
import { requireAuth, checkResourceAccess } from "./auth-middleware";
import rateLimit from "express-rate-limit";
import * as schema from "@shared/schema";
import { 
  insertProjectSchema, 
  insertFormSchema, 
  insertFormSubmissionSchema,
  insertIndicatorSchema,
  insertReportSchema,
  insertDataImportSchema,
  insertAuditLogSchema,
  insertUserSchema,
  insertProjectUserSchema,
  insertMarcoLogicoSchema,
  insertProjectTaskSchema,
  insertProjectMessageSchema,
  insertServiceProviderSchema,
  insertWaterProjectSchema,
  updateWaterProjectSchema,
  insertWaterProjectUserSchema,
  insertWaterProjectIndicatorSchema,
  insertProjectExpenseSchema,
  insertProjectTimelineTaskSchema,
  insertProjectEvidenceSchema,
  insertIndicatorValidationStatementSchema,
  insertIndicatorQuantitativeValueSchema,
  insertMapSchema,
  insertGeojsonLayerSchema,
  insertIndicatorTreeViewSchema
} from "@shared/schema";

// Rate limiting configuration
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window
  message: 'Demasiados intentos, por favor intenta más tarde',
  standardHeaders: true,
  legacyHeaders: false,
});

const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 attempts per hour
  message: 'Demasiadas solicitudes de recuperación de contraseña, intenta más tarde',
  standardHeaders: true,
  legacyHeaders: false,
});

// File size limits (in bytes)
const FILE_SIZE_LIMITS = {
  MESSAGE_ATTACHMENT: 6 * 1024 * 1024, // 6 MB
  EXPENSE_EVIDENCE: 10 * 1024 * 1024, // 10 MB
  PROJECT_DOCUMENT: 20 * 1024 * 1024, // 20 MB
  FORM_ATTACHMENT: 5 * 1024 * 1024, // 5 MB
};

// File validation helper
function validateFileSize(fileSize: number, maxSize: number, fileName: string): { valid: boolean; error?: string } {
  if (!fileSize) {
    return { valid: true }; // No file provided
  }
  if (fileSize > maxSize) {
    const maxSizeMB = (maxSize / (1024 * 1024)).toFixed(1);
    const fileSizeMB = (fileSize / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `El archivo "${fileName}" (${fileSizeMB} MB) excede el tamaño máximo permitido de ${maxSizeMB} MB`
    };
  }
  return { valid: true };
}

// System message helper - sends automatic messages to project message board
async function sendSystemMessage(waterProjectId: number, content: string): Promise<void> {
  try {
    await db.insert(schema.projectMessages).values({
      waterProjectId,
      content,
      senderId: 0, // System user ID = 0
      senderName: "Sistema",
      isPublic: true, // System messages are public by default
      isRead: false
    });
    console.log(`System message sent to project ${waterProjectId}: ${content}`);
  } catch (error) {
    console.error(`Failed to send system message to project ${waterProjectId}:`, error);
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Projects endpoints
  app.get("/api/projects", async (req, res) => {
    try {
      // Read from SESSION (server-side, secure) instead of query params
      const isAdmin = req.session.isAdmin || false;
      const serviceProviderId = req.session.serviceProviderId;
      
      let projects: typeof schema.projects.$inferSelect[];
      if (isAdmin) {
        // Admin sees ALL projects
        projects = await storage.getProjects();
      } else if (serviceProviderId) {
        // Regular users: filter by their service provider from SESSION
        projects = await db
          .select()
          .from(schema.projects)
          .where(eq(schema.projects.serviceProviderId, serviceProviderId));
      } else {
        // No session: return empty (not logged in)
        projects = [];
      }
      
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.post("/api/projects", requireAuth, async (req, res) => {
    try {
      // SECURITY: Validate user is authenticated and has permission
      if (!req.session.userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      // SECURITY: Use serviceProviderId from SESSION, not from request body
      const serviceProviderId = req.session.isAdmin 
        ? (req.body.serviceProviderId ? parseInt(req.body.serviceProviderId) : null)
        : req.session.serviceProviderId;

      const result = insertProjectSchema.safeParse({
        ...req.body,
        serviceProviderId,
        createdBy: req.session.userId
      });
      
      if (!result.success) {
        return res.status(400).json({ message: "Invalid project data", errors: result.error.errors });
      }
      
      const project = await storage.createProject(result.data);
      
      // Send email notification to service provider team
      if (serviceProviderId) {
        try {
          const serviceProviderUsers = await storage.getServiceProviderUsers();
          const teamEmails = serviceProviderUsers
            .filter(u => u.serviceProvider && 
                        (typeof serviceProviderId === 'number' 
                          ? u.serviceProvider === serviceProviderId.toString()
                          : u.serviceProvider === serviceProviderId))
            .map(u => u.email)
            .filter(Boolean);
          
          if (teamEmails.length > 0) {
            await sendEmail({
              to: teamEmails,
              subject: `Nuevo Proyecto Creado: ${project.name}`,
              html: `
                <h2>Nuevo Proyecto Creado</h2>
                <p>Se ha creado un nuevo proyecto:</p>
                <ul>
                  <li><strong>Nombre:</strong> ${project.name}</li>
                  <li><strong>Descripción:</strong> ${project.description || 'N/A'}</li>
                </ul>
              `
            });
            console.log(`Project creation email sent to ${teamEmails.length} team members`);
          }
        } catch (emailError) {
          console.error("Failed to send project creation email:", emailError);
        }
      }
      
      // Create audit log
      await storage.createAuditLog({
        action: "create",
        entityType: "project",
        entityId: project.id.toString(),
        userId: "system",
        details: `Proyecto creado: ${project.name}`,
      });
      
      res.status(201).json(project);
    } catch (error) {
      console.error("Error creating project:", error);
      res.status(500).json({ message: "Failed to create project" });
    }
  });

  app.get("/api/projects/:id", requireAuth, checkResourceAccess('project'), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const project = await storage.getProject(id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      console.error("Error fetching project:", error);
      res.status(500).json({ message: "Failed to fetch project" });
    }
  });

  app.put("/api/projects/:id", requireAuth, checkResourceAccess('project'), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const result = insertProjectSchema.partial().safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ message: "Invalid project data", errors: result.error.errors });
      }
      
      const project = await storage.updateProject(id, result.data);
      res.json(project);
    } catch (error) {
      console.error("Error updating project:", error);
      res.status(500).json({ message: "Failed to update project" });
    }
  });

  app.delete("/api/projects/:id", requireAuth, checkResourceAccess('project'), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteProject(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  // Forms endpoints
  app.get("/api/forms", requireAuth, async (req, res) => {
    try {
      const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : undefined;
      const waterProjectId = req.query.waterProjectId ? parseInt(req.query.waterProjectId as string) : undefined;
      const activeProjectId = req.query.activeProjectId ? parseInt(req.query.activeProjectId as string) : undefined;
      // Read from SESSION (server-side, secure)
      const isAdmin = req.session.isAdmin || false;
      const serviceProviderId = req.session.serviceProviderId;
      
      let forms: typeof schema.forms.$inferSelect[];
      if (isAdmin) {
        // Admin sees ALL forms, optionally filtered by waterProjectId/activeProjectId
        if (waterProjectId) {
          forms = await db
            .select()
            .from(schema.forms)
            .where(eq(schema.forms.waterProjectId, waterProjectId));
        } else if (activeProjectId) {
          forms = await storage.getForms(activeProjectId);
        } else if (projectId) {
          forms = await storage.getForms(projectId);
        } else {
          forms = await storage.getForms();
        }
      } else if (serviceProviderId) {
        // Regular users: must filter by service provider from SESSION
        const query = db.select().from(schema.forms);
        const conditions = [
          eq(schema.forms.serviceProviderId, serviceProviderId)
        ];
        
        if (waterProjectId) {
          conditions.push(eq(schema.forms.waterProjectId, waterProjectId));
        } else if (activeProjectId) {
          conditions.push(eq(schema.forms.waterProjectId, activeProjectId));
        } else if (projectId) {
          conditions.push(eq(schema.forms.waterProjectId, projectId));
        }
        
        forms = await query.where(and(...conditions));
      } else {
        // No session: return empty
        forms = [];
      }
      
      res.json(forms);
    } catch (error) {
      console.error("Error fetching forms:", error);
      res.status(500).json({ message: "Failed to fetch forms" });
    }
  });

  app.get("/api/forms/:id", requireAuth, checkResourceAccess('form'), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const form = await storage.getForm(id);
      if (!form) {
        return res.status(404).json({ message: "Form not found" });
      }
      res.json(form);
    } catch (error) {
      console.error("Error fetching form:", error);
      res.status(500).json({ message: "Failed to fetch form" });
    }
  });

  app.post("/api/forms", requireAuth, async (req, res) => {
    try {
      const isAdmin = req.session.isAdmin || false;
      const sessionServiceProviderId = req.session.serviceProviderId;
      
      // If waterProjectId is provided, validate it belongs to the user's service provider
      if (req.body.waterProjectId) {
        const waterProjectId = parseInt(req.body.waterProjectId);
        const waterProject = await db
          .select()
          .from(schema.waterProjects)
          .where(eq(schema.waterProjects.id, waterProjectId))
          .limit(1);
        
        if (waterProject.length === 0) {
          return res.status(404).json({ message: "Water project not found" });
        }
        
        // Non-admin users can only create forms for their service provider's projects
        if (!isAdmin && waterProject[0].serviceProviderId !== sessionServiceProviderId) {
          return res.status(403).json({ message: "You can only create forms for your service provider's projects" });
        }
        
        // Set serviceProviderId from the water project
        req.body.serviceProviderId = waterProject[0].serviceProviderId;
      }
      
      const result = insertFormSchema.safeParse({
        ...req.body,
        serviceProviderId: req.body.serviceProviderId ? parseInt(req.body.serviceProviderId) : null
      });
      if (!result.success) {
        return res.status(400).json({ message: "Invalid form data", errors: result.error.errors });
      }
      
      console.log("Creating form with data:", JSON.stringify(result.data, null, 2));
      
      // Ensure we only use waterProjectId, not projectId
      const formData = {
        ...result.data,
        projectId: undefined, // Explicitly clear projectId
      };
      
      const form = await storage.createForm(formData);
      
      // Send system message to project board if waterProjectId exists
      if (form.waterProjectId) {
        await sendSystemMessage(
          form.waterProjectId,
          `📝 Nuevo formulario creado: "${form.name}"`
        );
        
        // Send email notification to project team
        try {
          const teamMembers = await db
            .select({
              email: schema.serviceProviderUsers.email,
              firstName: schema.serviceProviderUsers.firstName,
              lastName: schema.serviceProviderUsers.lastName,
            })
            .from(schema.waterProjectUsers)
            .innerJoin(
              schema.serviceProviderUsers,
              eq(schema.waterProjectUsers.userId, schema.serviceProviderUsers.id)
            )
            .where(
              and(
                eq(schema.waterProjectUsers.projectId, form.waterProjectId),
                eq(schema.waterProjectUsers.isActive, true)
              )
            );
          
          const emailList = teamMembers.map(m => m.email).filter(Boolean);
          
          if (emailList.length > 0) {
            await sendEmail({
              to: emailList,
              subject: `Nuevo Formulario Creado: ${form.name}`,
              html: EmailTemplates.formCreated(form, { name: "Equipo del Proyecto" })
            });
            console.log(`Form creation email sent to ${emailList.length} team members`);
          }
        } catch (emailError) {
          console.error("Failed to send form creation email:", emailError);
        }
      }
      
      res.status(201).json(form);
    } catch (error) {
      console.error("Error creating form:", error);
      res.status(500).json({ message: "Failed to create form" });
    }
  });

  app.put("/api/forms/:id", requireAuth, async (req, res) => {
    try {
      console.log("Updating form, request body:", JSON.stringify(req.body, null, 2));
      
      const id = parseInt(req.params.id);
      const isAdmin = req.session.isAdmin || false;
      const sessionServiceProviderId = req.session.serviceProviderId;
      
      // SECURITY: Validate that the form belongs to the user's service provider
      const existingForm = await storage.getForm(id);
      if (!existingForm) {
        console.error("Form not found:", id);
        return res.status(404).json({ message: "Form not found" });
      }
      
      console.log("Existing form:", { id: existingForm.id, serviceProviderId: existingForm.serviceProviderId });
      
      if (!isAdmin && existingForm.serviceProviderId !== sessionServiceProviderId) {
        console.error("Access denied - service provider mismatch");
        return res.status(403).json({ message: "Access denied - form belongs to different service provider" });
      }
      
      // If waterProjectId is provided, validate it belongs to the user's service provider
      if (req.body.waterProjectId) {
        const waterProjectId = parseInt(req.body.waterProjectId);
        const waterProject = await db
          .select()
          .from(schema.waterProjects)
          .where(eq(schema.waterProjects.id, waterProjectId))
          .limit(1);
        
        if (waterProject.length === 0) {
          console.error("Water project not found:", waterProjectId);
          return res.status(404).json({ message: "Water project not found" });
        }
        
        // Non-admin users can only update forms for their service provider's projects
        if (!isAdmin && waterProject[0].serviceProviderId !== sessionServiceProviderId) {
          console.error("Access denied - water project belongs to different provider");
          return res.status(403).json({ message: "You can only update forms for your service provider's projects" });
        }
        
        // Set serviceProviderId from the water project
        req.body.serviceProviderId = waterProject[0].serviceProviderId;
      }
      
      console.log("Preparing update data...");
      
      // Prepare update data - copy all fields from body first
      const updateData: any = { ...req.body };
      
      // Clean up and convert types
      if (updateData.name !== undefined) updateData.name = String(updateData.name);
      if (updateData.description !== undefined) updateData.description = String(updateData.description);
      if (updateData.waterProjectId !== undefined) updateData.waterProjectId = parseInt(updateData.waterProjectId);
      if (updateData.status !== undefined) updateData.status = String(updateData.status);
      if (updateData.serviceProviderId !== undefined) updateData.serviceProviderId = parseInt(updateData.serviceProviderId);
      
      // CRÍTICO: Si es un water project, ELIMINAR projectId automáticamente
      if (updateData.waterProjectId) {
        console.log("[UPDATE FORM] Water project detected, removing projectId if present");
        delete updateData.projectId;  // Elimina el campo legacy problemático
      }
      
      // Handle fields specially - ensure it's stored correctly
      if (req.body.fields !== undefined) {
        if (typeof req.body.fields === 'string') {
          updateData.fields = JSON.parse(req.body.fields);
        } else {
          updateData.fields = req.body.fields;
        }
      }
      
      // Remove fields that shouldn't be in the update
      delete updateData.id;
      delete updateData.createdAt;
      delete updateData.createdBy;
      
      console.log("Update data prepared:", JSON.stringify(updateData, null, 2));
      
      // Validate that we have data to update
      const updateKeys = Object.keys(updateData).filter(k => k !== 'updatedAt');
      if (updateKeys.length === 0) {
        console.error("No data to update! Request body:", req.body);
        return res.status(400).json({ message: "No data provided to update" });
      }
      
      console.log("Updating form in database...");
      const form = await storage.updateForm(id, updateData);
      
      if (!form) {
        console.error("Update returned null/undefined");
        return res.status(500).json({ message: "Update failed - no form returned" });
      }
      
      console.log("Form updated successfully:", form.id);
      res.json(form);
    } catch (error: any) {
      console.error("Error updating form:", error);
      console.error("Error stack:", error.stack);
      res.status(500).json({ message: "Failed to update form", error: error.message });
    }
  });

  app.delete("/api/forms/:id", requireAuth, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const isAdmin = req.session.isAdmin || false;
      const sessionServiceProviderId = req.session.serviceProviderId;
      
      // SECURITY: Validate that the form belongs to the user's service provider
      const existingForm = await storage.getForm(id);
      if (!existingForm) {
        return res.status(404).json({ message: "Form not found" });
      }
      
      if (!isAdmin && existingForm.serviceProviderId !== sessionServiceProviderId) {
        return res.status(403).json({ message: "Access denied - form belongs to different service provider" });
      }
      
      await storage.deleteForm(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting form:", error);
      res.status(500).json({ message: "Failed to delete form" });
    }
  });

  // Form submissions endpoints
  app.get("/api/form-submissions", requireAuth, async (req, res) => {
    try {
      const formId = req.query.formId ? parseInt(req.query.formId as string) : undefined;
      const waterProjectId = req.query.waterProjectId ? parseInt(req.query.waterProjectId as string) : undefined;
      const isAdmin = req.session.isAdmin || false;
      const serviceProviderId = req.session.serviceProviderId;
      
      // SECURITY: For non-admin users, waterProjectId is REQUIRED
      if (!isAdmin && !waterProjectId) {
        return res.status(400).json({ message: "waterProjectId is required" });
      }
      
      // SECURITY: For non-admin users, serviceProviderId must be set
      if (!isAdmin && !serviceProviderId) {
        return res.status(403).json({ message: "Unauthorized: No service provider assigned" });
      }
      
      // Get all submissions first
      const allSubmissions = await storage.getFormSubmissions(formId);
      
      // Filter by service provider and waterProjectId if not admin
      if (!isAdmin && serviceProviderId) {
        // Get forms that belong to this service provider AND waterProjectId
        const userForms = await db
          .select()
          .from(schema.forms)
          .where(
            and(
              eq(schema.forms.serviceProviderId, serviceProviderId),
              waterProjectId ? eq(schema.forms.waterProjectId, waterProjectId) : undefined
            )
          );
        
        const userFormIds = new Set(userForms.map(f => f.id));
        
        // Filter submissions to only those from user's forms
        const submissions = allSubmissions.filter(sub => sub.formId !== null && userFormIds.has(sub.formId));
        return res.json(submissions);
      }
      
      // Admin: optionally filter by waterProjectId
      if (isAdmin && waterProjectId) {
        const projectForms = await db
          .select()
          .from(schema.forms)
          .where(eq(schema.forms.waterProjectId, waterProjectId));
        
        const projectFormIds = new Set(projectForms.map(f => f.id));
        const submissions = allSubmissions.filter(sub => sub.formId !== null && projectFormIds.has(sub.formId));
        return res.json(submissions);
      }
      
      res.json(allSubmissions);
    } catch (error) {
      console.error("Error fetching form submissions:", error);
      res.status(500).json({ message: "Failed to fetch form submissions" });
    }
  });

  app.post("/api/form-submissions", requireAuth, async (req, res) => {
    try {
      const result = insertFormSubmissionSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ message: "Invalid submission data", errors: result.error.errors });
      }
      
      // Marcar automáticamente como aprobado cuando se envía
      const submissionData = {
        ...result.data,
        validationStatus: 'approved',
        validatedBy: 'system',
        validatedAt: new Date()
      };
      
      const submission = await storage.createFormSubmission(submissionData);
      
      // Cambiar estado del formulario a "active" cuando se envía por primera vez
      let form = null;
      try {
        if (result.data.formId) {
          form = await storage.getForm(result.data.formId);
          if (form && form.status === 'draft') {
            await storage.updateForm(result.data.formId, { status: 'active' });
          }
        }
      } catch (formError) {
        console.error("Error updating form status:", formError);
        // No fallar el envío si no se puede actualizar el estado del formulario
      }
      
      // Send notifications
      if (form && form.waterProjectId) {
        // Send system message to project board
        await sendSystemMessage(
          form.waterProjectId,
          `📄 Nueva respuesta enviada al formulario "${form.name}"`
        );
        
        // Send email notification to project team
        try {
          const teamMembers = await db
            .select({
              email: schema.serviceProviderUsers.email,
            })
            .from(schema.waterProjectUsers)
            .innerJoin(
              schema.serviceProviderUsers,
              eq(schema.waterProjectUsers.userId, schema.serviceProviderUsers.id)
            )
            .where(
              and(
                eq(schema.waterProjectUsers.projectId, form.waterProjectId),
                eq(schema.waterProjectUsers.isActive, true)
              )
            );
          
          const emailList = teamMembers.map(m => m.email).filter(Boolean);
          
          if (emailList.length > 0) {
            await sendEmail({
              to: emailList,
              subject: `Nuevo Envío de Formulario: ${form.name}`,
              html: EmailTemplates.formSubmitted(form, submission, { name: "Equipo del Proyecto" })
            });
            console.log(`Form submission email sent to ${emailList.length} team members`);
          }
        } catch (emailError) {
          console.error("Failed to send form submission email:", emailError);
        }
      }
      
      res.status(201).json(submission);
    } catch (error) {
      console.error("Error creating form submission:", error);
      res.status(500).json({ message: "Failed to create form submission" });
    }
  });

  app.put("/api/form-submissions/:id", requireAuth, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const result = insertFormSubmissionSchema.partial().safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ message: "Invalid submission data", errors: result.error.errors });
      }
      
      const submission = await storage.updateFormSubmission(id, result.data);
      res.json(submission);
    } catch (error) {
      console.error("Error updating form submission:", error);
      res.status(500).json({ message: "Failed to update form submission" });
    }
  });

  app.delete("/api/form-submissions/:id", requireAuth, checkResourceAccess('formSubmission'), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteFormSubmission(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting form submission:", error);
      res.status(500).json({ message: "Failed to delete form submission" });
    }
  });

  // Indicators endpoints
  app.get("/api/indicators", requireAuth, async (req, res) => {
    try {
      const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : undefined;
      const activeProjectId = req.query.activeProjectId ? parseInt(req.query.activeProjectId as string) : undefined;
      const waterProjectId = req.query.waterProjectId ? parseInt(req.query.waterProjectId as string) : undefined;
      
      // Read from SESSION (server-side, secure)
      const isAdmin = req.session.isAdmin || false;
      const serviceProviderId = req.session.serviceProviderId;
      
      let indicators: typeof schema.indicators.$inferSelect[];
      if (isAdmin) {
        // Admin sees ALL indicators
        const query = db.select().from(schema.indicators);
        const conditions = [];
        
        if (waterProjectId) {
          conditions.push(eq(schema.indicators.waterProjectId, waterProjectId));
        } else if (activeProjectId) {
          conditions.push(eq(schema.indicators.projectId, activeProjectId));
        } else if (projectId) {
          conditions.push(eq(schema.indicators.projectId, projectId));
        }
        
        if (conditions.length > 0) {
          indicators = await query.where(and(...conditions));
        } else {
          indicators = await storage.getIndicators();
        }
      } else if (serviceProviderId) {
        // Regular users: must filter by service provider from SESSION
        const query = db.select().from(schema.indicators);
        const conditions = [
          eq(schema.indicators.serviceProviderId, serviceProviderId)
        ];
        
        if (waterProjectId) {
          conditions.push(eq(schema.indicators.waterProjectId, waterProjectId));
        } else if (activeProjectId) {
          conditions.push(eq(schema.indicators.projectId, activeProjectId));
        } else if (projectId) {
          conditions.push(eq(schema.indicators.projectId, projectId));
        }
        
        indicators = await query.where(and(...conditions));
      } else {
        // No session: return empty
        indicators = [];
      }
      
      res.json(indicators);
    } catch (error) {
      console.error("Error fetching indicators:", error);
      res.status(500).json({ message: "Failed to fetch indicators" });
    }
  });

  app.post("/api/indicators", requireAuth, async (req, res) => {
    try {
      // Get serviceProviderId from session if not provided
      const sessionServiceProviderId = req.session.serviceProviderId;
      const { serviceProviderId, ...bodyData } = req.body;
      
      // Remove projectId from body if waterProjectId is provided
      if (bodyData.waterProjectId) {
        delete bodyData.projectId;
      }
      
      const result = insertIndicatorSchema.safeParse({
        ...bodyData,
        serviceProviderId: serviceProviderId || sessionServiceProviderId || null,
      });
      if (!result.success) {
        return res.status(400).json({ message: "Invalid indicator data", errors: result.error.errors });
      }
      
      const indicator = await storage.createIndicator(result.data);
      res.status(201).json(indicator);
    } catch (error) {
      console.error("Error creating indicator:", error);
      res.status(500).json({ message: "Failed to create indicator" });
    }
  });

  app.delete("/api/indicators/:id", requireAuth, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const isAdmin = req.session.isAdmin || false;
      const sessionServiceProviderId = req.session.serviceProviderId;
      
      // SECURITY: Validate that the indicator belongs to the user's service provider
      const existingIndicator = await db.select()
        .from(schema.indicators)
        .where(eq(schema.indicators.id, id))
        .limit(1);
      
      if (existingIndicator.length === 0) {
        return res.status(404).json({ message: "Indicator not found" });
      }
      
      if (!isAdmin && existingIndicator[0].serviceProviderId !== sessionServiceProviderId) {
        return res.status(403).json({ message: "Access denied - indicator belongs to different service provider" });
      }
      
      await storage.deleteIndicator(id);
      
      // Create audit log
      const userId = req.session.userId;
      if (userId) {
        try {
          await storage.createAuditLog({
            action: "delete",
            entityType: "indicator",
            entityId: id.toString(),
            userId: userId.toString(),
            details: `Indicador eliminado del árbol`,
          });
        } catch (auditError) {
          console.warn("Could not create audit log:", auditError);
        }
      }
      
      res.json({ message: "Indicator deleted successfully" });
    } catch (error) {
      console.error("Error deleting indicator:", error);
      res.status(500).json({ message: "Failed to delete indicator" });
    }
  });

  // Batch update indicator positions and status for tree view
  app.patch("/api/indicators/positions", requireAuth, async (req, res) => {
    try {
      const { positions, edges, waterProjectId } = req.body;
      const isAdmin = req.session.isAdmin || false;
      const sessionServiceProviderId = req.session.serviceProviderId;
      
      if (!Array.isArray(positions)) {
        return res.status(400).json({ message: "positions must be an array" });
      }
      
      // SECURITY: Validate waterProjectId belongs to user's service provider
      if (waterProjectId) {
        const project = await db.select()
          .from(schema.waterProjects)
          .where(eq(schema.waterProjects.id, waterProjectId))
          .limit(1);
        
        if (project.length === 0) {
          return res.status(404).json({ message: "Water project not found" });
        }
        
        if (!isAdmin && project[0].serviceProviderId !== sessionServiceProviderId) {
          return res.status(403).json({ message: "Access denied - project belongs to different service provider" });
        }
      }

      // SECURITY: Validate all indicators belong to the user's service provider
      if (positions.length > 0 && !isAdmin) {
        const indicatorIds = positions.map(p => p.id);
        const indicators = await db.select()
          .from(schema.indicators)
          .where(inArray(schema.indicators.id, indicatorIds));
        
        const invalidIndicator = indicators.find(ind => ind.serviceProviderId !== sessionServiceProviderId);
        if (invalidIndicator) {
          return res.status(403).json({ message: "Access denied - one or more indicators belong to different service provider" });
        }
      }

      // Update each indicator position and status
      const updatePromises = positions.map(({ id, positionX, positionY, treeStatus }) => {
        console.log(`Updating indicator ${id} with treeStatus:`, treeStatus);
        return storage.updateIndicator(id, { 
          positionX: positionX.toString(), 
          positionY: positionY.toString(),
          treeStatus: treeStatus || null,
        });
      });
      
      await Promise.all(updatePromises);

      // Save edges (connections) for the tree
      if (waterProjectId && Array.isArray(edges)) {
        const existing = await db.select()
          .from(schema.indicatorTreeLayouts)
          .where(eq(schema.indicatorTreeLayouts.waterProjectId, waterProjectId))
          .limit(1);

        if (existing.length > 0) {
          await db.update(schema.indicatorTreeLayouts)
            .set({ edges, updatedAt: new Date() })
            .where(eq(schema.indicatorTreeLayouts.waterProjectId, waterProjectId));
        } else {
          await db.insert(schema.indicatorTreeLayouts)
            .values({ waterProjectId, edges });
        }
      }
      
      res.json({ message: "Layout saved successfully", count: positions.length });
    } catch (error) {
      console.error("Error updating indicator positions:", error);
      res.status(500).json({ message: "Failed to update positions" });
    }
  });

  // Get tree layout (edges) for a water project
  app.get("/api/water-projects/:projectId/tree-layout", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      
      const layout = await db.select()
        .from(schema.indicatorTreeLayouts)
        .where(eq(schema.indicatorTreeLayouts.waterProjectId, projectId))
        .limit(1);

      if (layout.length > 0) {
        res.json(layout[0]);
      } else {
        res.json({ edges: [] });
      }
    } catch (error) {
      console.error("Error fetching tree layout:", error);
      res.status(500).json({ message: "Failed to fetch tree layout" });
    }
  });

  // Indicator Tree Views endpoints
  app.get("/api/water-projects/:projectId/tree-views", requireAuth, async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      
      // Verify user has access to this project
      const project = await storage.getWaterProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const isAdmin = req.session.isAdmin || false;
      const userServiceProviderId = req.session.serviceProviderId;
      
      if (!isAdmin && project.serviceProviderId !== userServiceProviderId) {
        return res.status(403).json({ message: "Access denied to this project" });
      }
      
      const views = await storage.getIndicatorTreeViews(projectId);
      res.json(views);
    } catch (error) {
      console.error("Error fetching tree views:", error);
      res.status(500).json({ message: "Failed to fetch tree views" });
    }
  });

  app.post("/api/water-projects/:projectId/tree-views", requireAuth, async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const userId = req.session.userId;
      
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      
      // Verify user has access to this project
      const project = await storage.getWaterProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const isAdmin = req.session.isAdmin || false;
      const userServiceProviderId = req.session.serviceProviderId;
      
      if (!isAdmin && project.serviceProviderId !== userServiceProviderId) {
        return res.status(403).json({ message: "Access denied to this project" });
      }
      
      // Validate payload
      const result = insertIndicatorTreeViewSchema.safeParse({
        name: req.body.name,
        description: req.body.description || null,
        nodes: req.body.nodes,
        edges: req.body.edges,
        isDefault: req.body.isDefault || false,
        waterProjectId: projectId,
        createdBy: userId,
        updatedBy: userId,
      });
      
      if (!result.success) {
        return res.status(400).json({ message: "Invalid view data", errors: result.error.errors });
      }

      const view = await storage.createIndicatorTreeView(result.data);
      res.status(201).json(view);
    } catch (error) {
      console.error("Error creating tree view:", error);
      res.status(500).json({ message: "Failed to create tree view" });
    }
  });

  app.patch("/api/tree-views/:id", requireAuth, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.session.userId;
      
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      
      // Get the view to verify access
      const existingView = await storage.getIndicatorTreeView(id);
      if (!existingView) {
        return res.status(404).json({ message: "View not found" });
      }
      
      // Verify user has access to the project this view belongs to
      const project = await storage.getWaterProject(existingView.waterProjectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const isAdmin = req.session.isAdmin || false;
      const userServiceProviderId = req.session.serviceProviderId;
      
      if (!isAdmin && project.serviceProviderId !== userServiceProviderId) {
        return res.status(403).json({ message: "Access denied to this view" });
      }
      
      // Validate payload - use partial schema for updates
      const result = insertIndicatorTreeViewSchema.partial().safeParse({
        name: req.body.name,
        description: req.body.description,
        nodes: req.body.nodes,
        edges: req.body.edges,
        isDefault: req.body.isDefault,
        updatedBy: userId,
      });
      
      if (!result.success) {
        return res.status(400).json({ message: "Invalid view data", errors: result.error.errors });
      }

      const view = await storage.updateIndicatorTreeView(id, result.data);
      res.json(view);
    } catch (error) {
      console.error("Error updating tree view:", error);
      res.status(500).json({ message: "Failed to update tree view" });
    }
  });

  // Analyze canvas with DeepSeek AI
  app.post("/api/water-projects/:projectId/analyze-canvas", requireAuth, async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const { nodes, edges } = req.body;
      
      if (!nodes || !edges) {
        return res.status(400).json({ message: "Nodes and edges are required" });
      }
      
      // Verify user has access to this project
      const project = await storage.getWaterProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const isAdmin = req.session.isAdmin || false;
      const userServiceProviderId = req.session.serviceProviderId;
      
      if (!isAdmin && project.serviceProviderId !== userServiceProviderId) {
        return res.status(403).json({ message: "Access denied to this project" });
      }
      
      // Call DeepSeek API
      const deepseekApiKey = process.env.DEEPSEEK_API_KEY;
      if (!deepseekApiKey) {
        return res.status(500).json({ message: "DeepSeek API key not configured" });
      }
      
      // Prepare analysis prompt
      const indicatorNodes = nodes.filter((n: any) => n.type === 'indicator');
      const nodesInfo = indicatorNodes.map((n: any) => ({
        id: n.id,
        name: n.data?.name || 'Sin nombre',
        classification: n.data?.clasificacion || 'N/A',
        code: n.data?.codigo || 'N/A',
        status: n.data?.treeStatus || 'Sin estado',
        description: n.data?.description || ''
      }));
      
      const edgesInfo = edges.map((e: any) => ({
        from: e.source,
        to: e.target,
        fromHandle: e.sourceHandle,
        toHandle: e.targetHandle
      }));
      
      const prompt = `Analiza el Marco de Resultados del proyecto "${project.name}".

**INDICADORES Y SUBTAREAS:**
${JSON.stringify(nodesInfo, null, 2)}

**DEPENDENCIAS:**
${JSON.stringify(edgesInfo, null, 2)}

Genera un análisis descriptivo para cada indicador principal siguiendo este formato:

**[Nombre completo del indicador principal]**

El indicador "[nombre del indicador]" cuenta con **[número]** subtareas que forman parte de su ejecución.

**Estructura de dependencias:** [describir detalladamente cómo están conectadas las subtareas. Ejemplos: "las subtareas están organizadas en secuencia lineal, donde cada una depende de la anterior", "las tres subtareas son independientes entre sí y pueden ejecutarse en paralelo", "la subtarea 2 y 3 dependen ambas de que se complete la subtarea 1", etc.]

**Estado de las subtareas:**
• **[Nombre real de la subtarea 1]:** [estado actual - completado/en progreso/retrasado/no logrado]
• **[Nombre real de la subtarea 2]:** [estado actual]
• **[Nombre real de la subtarea 3]:** [estado actual]
[continuar con todas las subtareas que existan]

**Estado general del indicador:** [proporcionar un análisis breve del estado general del indicador basándote en el progreso de las subtareas. Por ejemplo: "en progreso con avance significativo, ya que 2 de 3 subtareas están completadas", o "en etapa inicial con todas las subtareas en progreso", etc.]

**Porcentaje de avance:** **[calcular: (número de subtareas completadas ÷ total de subtareas) × 100]%**

---

INSTRUCCIONES CRÍTICAS:
- USA SIEMPRE el campo "name" de cada nodo para identificar indicadores y subtareas
- NUNCA uses identificadores técnicos como "indicator-37", "TAREAS_POR_REALIZAR__6820", o "Enunciado 1"
- Usa los nombres REALES y descriptivos de cada subtarea (ejemplo: "Levantamiento Datos", "Entrega Insumos", "Finalización Proyectos")
- Los nombres de indicadores principales y números deben ir en **negrita** usando formato Markdown
- NO incluyas críticas, recomendaciones, riesgos ni sugerencias de mejora
- Proporciona solo información objetiva y descriptiva del estado actual
- Sé descriptivo pero conciso en el análisis
- Separa cada indicador con una línea (---)

Responde en español con formato Markdown.`;

      const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${deepseekApiKey}`
        },
        body: JSON.stringify({
          model: 'deepseek-chat',
          messages: [
            {
              role: 'system',
              content: 'Eres un asistente de análisis de proyectos que presenta información objetiva sobre el estado de indicadores y sus subtareas. No haces críticas ni recomendaciones, solo describes el estado actual de forma estructurada y clara.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.7,
          max_tokens: 2000
        })
      });
      
      if (!response.ok) {
        const error = await response.text();
        console.error('DeepSeek API error:', error);
        return res.status(500).json({ message: 'Error calling DeepSeek API' });
      }
      
      const data = await response.json();
      const analysis = data.choices[0]?.message?.content || 'No se pudo generar el análisis';
      
      res.json({ 
        analysis,
        metadata: {
          nodesCount: nodesInfo.length,
          edgesCount: edgesInfo.length,
          projectName: project.name
        }
      });
    } catch (error) {
      console.error("Error analyzing canvas:", error);
      res.status(500).json({ message: "Failed to analyze canvas" });
    }
  });

  app.delete("/api/tree-views/:id", requireAuth, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      
      // Get the view to verify access
      const existingView = await storage.getIndicatorTreeView(id);
      if (!existingView) {
        return res.status(404).json({ message: "View not found" });
      }
      
      // Verify user has access to the project this view belongs to
      const project = await storage.getWaterProject(existingView.waterProjectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const isAdmin = req.session.isAdmin || false;
      const userServiceProviderId = req.session.serviceProviderId;
      
      if (!isAdmin && project.serviceProviderId !== userServiceProviderId) {
        return res.status(403).json({ message: "Access denied to this view" });
      }
      
      await storage.deleteIndicatorTreeView(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting tree view:", error);
      res.status(500).json({ message: "Failed to delete tree view" });
    }
  });

  // Reports endpoints
  app.get("/api/reports", async (req, res) => {
    try {
      const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : undefined;
      // Read from SESSION
      const isAdmin = req.session.isAdmin || false;
      const serviceProviderId = req.session.serviceProviderId;
      
      let reports: typeof schema.reports.$inferSelect[];
      if (isAdmin) {
        // Admin sees ALL reports
        reports = await storage.getReports(projectId);
      } else if (serviceProviderId) {
        // Regular users: must filter by service provider from SESSION
        const query = db.select().from(schema.reports);
        const conditions = [
          eq(schema.reports.serviceProviderId, serviceProviderId)
        ];
        if (projectId) {
          conditions.push(eq(schema.reports.projectId, projectId));
        }
        
        reports = await query.where(and(...conditions));
      } else {
        // No session: return empty
        reports = [];
      }
      
      res.json(reports);
    } catch (error) {
      console.error("Error fetching reports:", error);
      res.status(500).json({ message: "Failed to fetch reports" });
    }
  });

  app.post("/api/reports", async (req, res) => {
    try {
      const { serviceProviderId } = req.body;
      const result = insertReportSchema.safeParse({
        ...req.body,
        serviceProviderId: serviceProviderId ? parseInt(serviceProviderId) : null
      });
      if (!result.success) {
        return res.status(400).json({ message: "Invalid report data", errors: result.error.errors });
      }
      
      const report = await storage.createReport(result.data);
      res.status(201).json(report);
    } catch (error) {
      console.error("Error creating report:", error);
      res.status(500).json({ message: "Failed to create report" });
    }
  });

  // Data imports endpoints
  app.get("/api/data-imports", async (req, res) => {
    try {
      const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : undefined;
      const waterProjectId = req.query.waterProjectId ? parseInt(req.query.waterProjectId as string) : undefined;
      // Read from SESSION
      const isAdmin = req.session.isAdmin || false;
      const serviceProviderId = req.session.serviceProviderId;
      
      let imports: typeof schema.dataImports.$inferSelect[];
      if (isAdmin) {
        // Admin sees ALL imports, optionally filtered by waterProjectId
        if (waterProjectId) {
          imports = await db
            .select()
            .from(schema.dataImports)
            .where(eq(schema.dataImports.waterProjectId, waterProjectId));
        } else if (projectId) {
          imports = await storage.getDataImports(projectId);
        } else {
          imports = await storage.getDataImports();
        }
      } else if (serviceProviderId) {
        // Regular users: must filter by service provider from SESSION
        const query = db.select().from(schema.dataImports);
        const conditions = [
          eq(schema.dataImports.serviceProviderId, serviceProviderId)
        ];
        
        if (waterProjectId) {
          conditions.push(eq(schema.dataImports.waterProjectId, waterProjectId));
        } else if (projectId) {
          conditions.push(eq(schema.dataImports.projectId, projectId));
        }
        
        imports = await query.where(and(...conditions));
      } else {
        // No session: return all for backward compatibility
        imports = await storage.getDataImports();
      }
      
      res.json(imports);
    } catch (error) {
      console.error("Error fetching data imports:", error);
      res.status(500).json({ message: "Failed to fetch data imports" });
    }
  });

  app.post("/api/data-imports", async (req, res) => {
    try {
      const { serviceProviderId } = req.body;
      const result = insertDataImportSchema.safeParse({
        ...req.body,
        serviceProviderId: serviceProviderId ? parseInt(serviceProviderId) : null
      });
      if (!result.success) {
        return res.status(400).json({ message: "Invalid import data", errors: result.error.errors });
      }
      
      const dataImport = await storage.createDataImport(result.data);
      res.status(201).json(dataImport);
    } catch (error) {
      console.error("Error creating data import:", error);
      res.status(500).json({ message: "Failed to create data import" });
    }
  });

  // Dashboard stats endpoint
  app.get("/api/dashboard/stats", requireAuth, async (req, res) => {
    try {
      const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : undefined;
      
      // Filter stats by service provider from session
      const isAdmin = req.session.isAdmin || false;
      const serviceProviderId = req.session.serviceProviderId;
      
      // Get stats (will need to filter by serviceProviderId in storage implementation)
      const stats = await storage.getDashboardStats(projectId);
      
      // If not admin, verify the projectId belongs to their service provider
      if (!isAdmin && projectId && serviceProviderId) {
        const [project] = await db
          .select()
          .from(schema.projects)
          .where(eq(schema.projects.id, projectId));
        
        if (project && project.serviceProviderId !== serviceProviderId) {
          return res.status(403).json({ message: "Forbidden - Access denied to this project" });
        }
      }
      
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  // Audit log endpoints
  app.get("/api/audit-logs", requireAuth, async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      const isAdmin = req.session.isAdmin || false;
      const serviceProviderId = req.session.serviceProviderId;
      
      // Require service provider for non-admin
      if (!isAdmin && !serviceProviderId) {
        return res.status(403).json({ message: "Forbidden - No service provider" });
      }
      
      // Get all logs
      const allLogs = await storage.getAuditLogs(limit);
      
      // Filter by service provider if not admin
      if (!isAdmin && serviceProviderId) {
        // Filter logs by checking if related entity belongs to user's service provider
        const filteredLogs = [];
        
        for (const log of allLogs) {
          try {
            const entityId = parseInt(log.entityId);
            let belongsToUser = false;
            
            switch (log.entityType) {
              case 'project':
                const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, entityId));
                belongsToUser = project?.serviceProviderId === serviceProviderId;
                break;
              case 'form':
                const [form] = await db.select().from(schema.forms).where(eq(schema.forms.id, entityId));
                belongsToUser = form?.serviceProviderId === serviceProviderId;
                break;
              case 'indicator':
                const [indicator] = await db.select().from(schema.indicators).where(eq(schema.indicators.id, entityId));
                belongsToUser = indicator?.serviceProviderId === serviceProviderId;
                break;
              case 'report':
                const [report] = await db.select().from(schema.reports).where(eq(schema.reports.id, entityId));
                belongsToUser = report?.serviceProviderId === serviceProviderId;
                break;
              case 'data_import':
                const [dataImport] = await db.select().from(schema.dataImports).where(eq(schema.dataImports.id, entityId));
                belongsToUser = dataImport?.serviceProviderId === serviceProviderId;
                break;
              case 'water_project':
                const [waterProject] = await db.select().from(schema.waterProjects).where(eq(schema.waterProjects.id, entityId));
                belongsToUser = waterProject?.serviceProviderId === serviceProviderId;
                break;
              case 'geojson_layer':
                const [layer] = await db.select().from(schema.geojsonLayers).where(eq(schema.geojsonLayers.id, entityId));
                belongsToUser = layer?.serviceProviderId === serviceProviderId;
                break;
              default:
                // Unknown entity type - exclude for safety
                belongsToUser = false;
            }
            
            if (belongsToUser) {
              filteredLogs.push(log);
            }
          } catch (err) {
            // Skip logs with invalid entity IDs
            console.error(`Error filtering audit log ${log.id}:`, err);
          }
        }
        
        return res.json(filteredLogs);
      }
      
      res.json(allLogs);
    } catch (error) {
      console.error("Error fetching audit logs:", error);
      res.status(500).json({ message: "Failed to fetch audit logs" });
    }
  });

  app.post("/api/audit-logs", requireAuth, async (req, res) => {
    try {
      const result = insertAuditLogSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ message: "Invalid audit log data", errors: result.error.errors });
      }
      
      const log = await storage.createAuditLog(result.data);
      res.status(201).json(log);
    } catch (error) {
      console.error("Error creating audit log:", error);
      res.status(500).json({ message: "Failed to create audit log" });
    }
  });

  // Marco Lógico routes
  app.get("/api/marco-logico/:projectId", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const marcoLogico = await storage.getMarcoLogico(projectId);
      if (!marcoLogico) {
        return res.status(404).json({ message: "Marco Lógico not found" });
      }
      res.json(marcoLogico);
    } catch (error) {
      console.error("Error fetching marco logico:", error);
      res.status(500).json({ message: "Failed to fetch marco logico" });
    }
  });

  app.post("/api/marco-logico", async (req, res) => {
    try {
      const result = insertMarcoLogicoSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ message: "Invalid marco logico data", errors: result.error.errors });
      }
      
      const marcoLogico = await storage.createMarcoLogico(result.data);
      res.status(201).json(marcoLogico);
    } catch (error) {
      console.error("Error creating marco logico:", error);
      res.status(500).json({ message: "Failed to create marco logico" });
    }
  });

  app.put("/api/marco-logico/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const result = insertMarcoLogicoSchema.partial().safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ message: "Invalid marco logico data", errors: result.error.errors });
      }
      
      const marcoLogico = await storage.updateMarcoLogico(id, result.data);
      res.json(marcoLogico);
    } catch (error) {
      console.error("Error updating marco logico:", error);
      res.status(500).json({ message: "Failed to update marco logico" });
    }
  });

  app.delete("/api/marco-logico/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteMarcoLogico(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting marco logico:", error);
      res.status(500).json({ message: "Failed to delete marco logico" });
    }
  });

  // Project progress endpoint
  app.get("/api/project-progress/:projectId", requireAuth, async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const isAdmin = req.session.isAdmin || false;
      const serviceProviderId = req.session.serviceProviderId;
      
      // Verify project belongs to user's service provider (unless admin)
      if (!isAdmin && serviceProviderId) {
        const [project] = await db
          .select()
          .from(schema.projects)
          .where(eq(schema.projects.id, projectId));
        
        if (!project) {
          return res.status(404).json({ message: "Project not found" });
        }
        
        if (project.serviceProviderId !== serviceProviderId) {
          return res.status(403).json({ message: "Forbidden - Access denied to this project" });
        }
      }
      
      // Get forms for this project
      const forms = await storage.getForms(projectId);
      const formsCompleted = forms.length;
      
      // Get submissions for this project
      const submissions = await storage.getFormSubmissions();
      const projectSubmissions = submissions.filter(sub => 
        forms.some(form => form.id === sub.formId)
      );
      
      // Get validated submissions
      const validatedSubmissions = projectSubmissions.filter(sub => 
        sub.validationStatus === 'approved'
      );
      
      // Get reports for this project
      const reports = await storage.getReports(projectId);
      
      // Check if Marco Lógico exists
      const marcoLogico = await storage.getMarcoLogico(projectId);
      const marcoLogicoCompleted = !!marcoLogico && (
        !!marcoLogico.fin || !!marcoLogico.proposito || 
        !!marcoLogico.componentes || !!marcoLogico.actividades
      );
      
      // Calculate overall progress
      const indicators = [
        { current: formsCompleted, target: 5, weight: 20 },
        { current: projectSubmissions.length, target: 100, weight: 30 },
        { current: validatedSubmissions.length, target: 50, weight: 25 },
        { current: reports.length, target: 3, weight: 15 },
        { current: marcoLogicoCompleted ? 1 : 0, target: 1, weight: 10 }
      ];
      
      const overallProgress = Math.round(
        indicators.reduce((acc, ind) => {
          const percentage = Math.min((ind.current / ind.target) * 100, 100);
          return acc + (percentage * ind.weight / 100);
        }, 0)
      );
      
      const progressData = {
        formsCompleted,
        totalForms: 5,
        submissionsCollected: projectSubmissions.length,
        targetSubmissions: 100,
        dataValidated: validatedSubmissions.length,
        totalDataPoints: 50,
        reportsGenerated: reports.length,
        targetReports: 3,
        marcoLogicoCompleted,
        overallProgress
      };
      
      res.json(progressData);
    } catch (error) {
      console.error("Error fetching project progress:", error);
      res.status(500).json({ message: "Failed to fetch project progress" });
    }
  });

  // Project Tasks routes
  app.get("/api/project-tasks/:projectId", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const tasks = await storage.getProjectTasks(projectId);
      res.json(tasks);
    } catch (error) {
      console.error("Error fetching project tasks:", error);
      res.status(500).json({ message: "Failed to fetch project tasks" });
    }
  });

  app.post("/api/project-tasks", async (req, res) => {
    try {
      const result = insertProjectTaskSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ message: "Invalid task data", errors: result.error.errors });
      }
      
      const task = await storage.createProjectTask(result.data);
      res.status(201).json(task);
    } catch (error) {
      console.error("Error creating project task:", error);
      res.status(500).json({ message: "Failed to create project task" });
    }
  });

  // New endpoint for task-based progress calculation
  app.get("/api/project-progress", async (req, res) => {
    try {
      const projectId = req.query.projectId;
      
      if (!projectId) {
        return res.json({
          completed: 0,
          inProgress: 0,
          pending: 0,
          totalTasks: 0,
          progressPercentage: 0
        });
      }

      const tasks = await storage.getProjectTasks(parseInt(projectId as string));
      
      const completed = tasks.filter(task => task.status === 'completed').length;
      const inProgress = tasks.filter(task => task.status === 'in_progress').length;
      const pending = tasks.filter(task => task.status === 'pending').length;
      const totalTasks = tasks.length;
      const progressPercentage = totalTasks > 0 ? Math.round((completed / totalTasks) * 100) : 0;

      res.json({
        completed,
        inProgress,
        pending,
        totalTasks,
        progressPercentage
      });
    } catch (error) {
      console.error("Error fetching task-based project progress:", error);
      res.status(500).json({ message: "Failed to fetch project progress" });
    }
  });

  app.put("/api/project-tasks/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      
      // Get the existing task to access projectId
      const existingTask = await db.select()
        .from(schema.projectTimelineTasks)
        .where(eq(schema.projectTimelineTasks.id, id))
        .limit(1);
      
      if (!existingTask || existingTask.length === 0) {
        return res.status(404).json({ message: "Task not found" });
      }
      
      // Remove projectId from request body to prevent changing it
      const { projectId, ...updateData } = req.body;
      
      console.log('[DEBUG] Update data received:', JSON.stringify(updateData, null, 2));
      
      // Convert date strings to Date objects and remove any undefined fields
      const processedData: any = {};
      for (const [key, value] of Object.entries(updateData)) {
        if (value === undefined || value === null) {
          continue; // Skip undefined/null fields
        }
        if ((key === 'startDate' || key === 'endDate') && typeof value === 'string') {
          processedData[key] = new Date(value);
        } else {
          processedData[key] = value;
        }
      }
      
      // Auto-calculate progress when hours are updated
      const actualHours = processedData.actualHours ?? existingTask[0].actualHours ?? 0;
      const estimatedHours = processedData.estimatedHours ?? existingTask[0].estimatedHours ?? 0;
      
      if (estimatedHours > 0) {
        processedData.progress = Math.round((actualHours / estimatedHours) * 100);
      }
      
      console.log('[DEBUG] Processed data:', JSON.stringify(processedData, null, 2));
      
      // Update the task directly in projectTimelineTasks table
      const [task] = await db
        .update(schema.projectTimelineTasks)
        .set(processedData)
        .where(eq(schema.projectTimelineTasks.id, id))
        .returning();
      
      // Send system message to project board (always, for any update)
      const changedFields = Object.keys(updateData);
      let message = '';
      const taskName = updateData.name || existingTask[0].name;
      
      if (updateData.status) {
        const statusEmoji: Record<string, string> = {
          'not_started': '⏱️',
          'in_progress': '🔄',
          'completed': '✅',
          'blocked': '🚫'
        };
        const statusText: Record<string, string> = {
          'not_started': 'No Iniciada',
          'in_progress': 'En Progreso',
          'completed': 'Completada',
          'blocked': 'Bloqueada'
        };
        const emoji = statusEmoji[updateData.status] || '📋';
        message = `${emoji} Tarea actualizada: "${taskName}" - Estado: ${statusText[updateData.status] || updateData.status}`;
      } else {
        // Build a descriptive message based on what changed
        const fieldNames: Record<string, string> = {
          name: 'nombre',
          description: 'descripción',
          responsibleName: 'responsable',
          responsibleEmail: 'email',
          priority: 'prioridad',
          category: 'categoría',
          startDate: 'fecha de inicio',
          endDate: 'fecha de fin',
          estimatedHours: 'horas estimadas',
          actualHours: 'horas reales',
          progress: 'progreso'
        };
        
        const updatedFields = changedFields
          .filter(f => fieldNames[f])
          .map(f => fieldNames[f])
          .join(', ');
        
        message = `📝 Tarea modificada: "${taskName}"${updatedFields ? ` - Actualizado: ${updatedFields}` : ''}`;
      }
      
      await sendSystemMessage(existingTask[0].projectId, message);
      
      res.json(task);
    } catch (error) {
      console.error("Error updating project task:", error);
      res.status(500).json({ message: "Failed to update project task" });
    }
  });

  app.delete("/api/project-tasks/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      
      // Get the task to access projectId and name before deletion
      const existingTask = await db.select()
        .from(schema.projectTimelineTasks)
        .where(eq(schema.projectTimelineTasks.id, id))
        .limit(1);
      
      if (!existingTask || existingTask.length === 0) {
        return res.status(404).json({ message: "Task not found" });
      }
      
      // Delete directly from projectTimelineTasks table
      await db.delete(schema.projectTimelineTasks)
        .where(eq(schema.projectTimelineTasks.id, id));
      
      // Send system message to project board
      await sendSystemMessage(
        existingTask[0].projectId,
        `🗑️ Tarea eliminada: "${existingTask[0].name}"`
      );
      
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting project task:", error);
      res.status(500).json({ message: "Failed to delete project task" });
    }
  });

  app.post("/api/project-tasks/:projectId/initialize", async (req, res) => {
    try {
      // For demo purposes, always initialize tasks for project ID 20 (master template)
      const demoProjectId = 20;
      const tasks = await storage.initializeDefaultTasks(demoProjectId);
      res.status(201).json(tasks);
    } catch (error) {
      console.error("Error initializing project tasks:", error);
      res.status(500).json({ message: "Failed to initialize project tasks" });
    }
  });

  // Project Messages routes
  app.get("/api/messages", requireAuth, async (req, res) => {
    try {
      const { waterProjectId, type } = req.query;
      const userId = req.session.userId;
      const isAdmin = req.session.isAdmin;
      const serviceProviderId = req.session.serviceProviderId;

      if (!waterProjectId) {
        return res.status(400).json({ message: "waterProjectId is required" });
      }

      if (!userId) {
        return res.status(401).json({ message: "User ID not found in session" });
      }

      const projectId = parseInt(waterProjectId as string);

      // Verify user belongs to the project
      const project = await storage.getWaterProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      // Check authorization: admin or assigned to project
      if (!isAdmin) {
        if (!serviceProviderId || project.serviceProviderId !== serviceProviderId) {
          return res.status(403).json({ message: "Access denied - not authorized for this project" });
        }
        
        // Verify user is assigned to this specific project
        const isAssigned = await storage.isUserAssignedToWaterProject(projectId, userId);
        if (!isAssigned) {
          return res.status(403).json({ message: "Access denied - you are not assigned to this project" });
        }
      }

      let messages;
      if (type === 'public') {
        messages = await storage.getPublicMessages(projectId);
      } else {
        messages = await storage.getProjectMessages(projectId, userId);
      }

      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  app.post("/api/messages", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      const username = req.session.username;
      const isAdmin = req.session.isAdmin;
      const serviceProviderId = req.session.serviceProviderId;

      if (!userId || !username) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const result = insertProjectMessageSchema.safeParse({
        ...req.body,
        senderId: userId,
        senderName: username,
      });

      if (!result.success) {
        return res.status(400).json({ message: "Invalid message data", errors: result.error.errors });
      }

      // Verify user belongs to the project
      const project = await storage.getWaterProject(result.data.waterProjectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      // Check authorization
      if (!isAdmin) {
        if (!serviceProviderId || project.serviceProviderId !== serviceProviderId) {
          return res.status(403).json({ message: "Access denied - not authorized for this project" });
        }
        
        // Verify user is assigned to this specific project
        const isAssigned = await storage.isUserAssignedToWaterProject(result.data.waterProjectId, userId);
        if (!isAssigned) {
          return res.status(403).json({ message: "Access denied - you are not assigned to this project" });
        }
      }

      // Validate attachment size using helper
      if (result.data.attachments && Array.isArray(result.data.attachments)) {
        for (const attachment of result.data.attachments as any[]) {
          if (attachment.fileData) {
            // Decode base64 to get actual file size
            const base64Data = attachment.fileData.split(',')[1] || attachment.fileData;
            const fileSize = Math.ceil((base64Data.length * 3) / 4);
            const validation = validateFileSize(fileSize, FILE_SIZE_LIMITS.MESSAGE_ATTACHMENT, attachment.fileName);
            if (!validation.valid) {
              return res.status(400).json({ message: validation.error });
            }
          }
        }
      }

      const message = await storage.createMessage(result.data);
      
      // Detect and process mentions in the message content
      const mentionRegex = /@([A-Za-zÀ-ÿ\s]+?)(?=\s|$|[@.,!?])/g;
      const mentions = Array.from(result.data.content.matchAll(mentionRegex));
      
      if (mentions.length > 0) {
        // Get all team members to find mentioned users
        const teamMembers = await db
          .select({
            userId: schema.waterProjectUsers.userId,
            firstName: schema.serviceProviderUsers.firstName,
            lastName: schema.serviceProviderUsers.lastName,
            email: schema.serviceProviderUsers.email,
            username: schema.serviceProviderUsers.username,
          })
          .from(schema.waterProjectUsers)
          .innerJoin(
            schema.serviceProviderUsers,
            eq(schema.waterProjectUsers.userId, schema.serviceProviderUsers.id)
          )
          .where(
            and(
              eq(schema.waterProjectUsers.projectId, result.data.waterProjectId),
              eq(schema.waterProjectUsers.isActive, true)
            )
          );
        
        for (const match of mentions) {
          const mentionedName = match[1].trim();
          
          // Find the user by name
          const mentionedUser = teamMembers.find((member: any) => {
            const fullName = `${member.firstName || ''} ${member.lastName || ''}`.trim();
            return fullName.toLowerCase() === mentionedName.toLowerCase() || 
                   (member.username || '').toLowerCase() === mentionedName.toLowerCase();
          });
          
          if (mentionedUser) {
            const fullName = `${mentionedUser.firstName || ''} ${mentionedUser.lastName || ''}`.trim();
            
            // Create mention record
            await db.insert(schema.messageMentions).values({
              messageId: message.id,
              waterProjectId: result.data.waterProjectId,
              mentionedUserId: mentionedUser.userId,
              mentionedUserName: fullName || mentionedUser.username || 'Usuario',
              mentionedBy: userId,
              mentionedByName: username,
              isRead: false,
              notificationSent: false,
            });
            
            // Send email notification
            try {
              const project = await storage.getWaterProject(result.data.waterProjectId);
              
              if (mentionedUser.email && project) {
                const messagePreview = result.data.content.substring(0, 100) + (result.data.content.length > 100 ? '...' : '');
                const messageType = result.data.isPublic ? 'mensaje público' : 'mensaje privado';
                
                await sendEmail({
                  to: mentionedUser.email,
                  subject: `Te mencionaron en ${project.name}`,
                  html: EmailTemplates.mentionNotification(fullName || mentionedUser.username || 'Usuario', username, project.name, messagePreview, messageType),
                });
                
                // Mark notification as sent
                await db.update(schema.messageMentions)
                  .set({ notificationSent: true })
                  .where(and(
                    eq(schema.messageMentions.messageId, message.id),
                    eq(schema.messageMentions.mentionedUserId, mentionedUser.userId)
                  ));
              }
            } catch (emailError) {
              console.error("Error sending mention notification email:", emailError);
              // Continue even if email fails
            }
          }
        }
      }
      
      res.status(201).json(message);
    } catch (error) {
      console.error("Error creating message:", error);
      res.status(500).json({ message: "Failed to create message" });
    }
  });

  app.get("/api/messages/unread-count", requireAuth, async (req, res) => {
    try {
      const { waterProjectId } = req.query;
      const userId = req.session.userId;
      const isAdmin = req.session.isAdmin;
      const serviceProviderId = req.session.serviceProviderId;

      if (!waterProjectId || !userId) {
        return res.json({ count: 0 });
      }

      const projectId = parseInt(waterProjectId as string);

      // Verify user belongs to the project
      const project = await storage.getWaterProject(projectId);
      if (!project) {
        return res.json({ count: 0 });
      }

      // Check authorization
      if (!isAdmin) {
        if (!serviceProviderId || project.serviceProviderId !== serviceProviderId) {
          return res.json({ count: 0 });
        }
        
        // Verify user is assigned to this specific project
        const isAssigned = await storage.isUserAssignedToWaterProject(projectId, userId);
        if (!isAssigned) {
          return res.json({ count: 0 });
        }
      }

      const count = await storage.getUnreadCount(projectId, userId);
      res.json({ count });
    } catch (error) {
      console.error("Error fetching unread count:", error);
      res.status(500).json({ message: "Failed to fetch unread count" });
    }
  });

  app.patch("/api/messages/:id/read", requireAuth, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.session.userId;
      const isAdmin = req.session.isAdmin;

      // Get the message to verify ownership
      const [message] = await db.select().from(schema.projectMessages).where(eq(schema.projectMessages.id, id)).limit(1);
      if (!message) {
        return res.status(404).json({ message: "Message not found" });
      }

      // Only the recipient can mark as read
      if (message.recipientId !== userId) {
        return res.status(403).json({ message: "Access denied - you are not the recipient" });
      }

      // Verify user belongs to the project
      if (!isAdmin) {
        const isAssigned = await storage.isUserAssignedToWaterProject(message.waterProjectId, userId);
        if (!isAssigned) {
          return res.status(403).json({ message: "Access denied - you are not assigned to this project" });
        }
      }

      await storage.markMessageAsRead(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error marking message as read:", error);
      res.status(500).json({ message: "Failed to mark message as read" });
    }
  });

  app.delete("/api/messages/:id", requireAuth, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.session.userId;
      const isAdmin = req.session.isAdmin;

      if (!userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      // Get the message to verify ownership
      const [message] = await db.select().from(schema.projectMessages).where(eq(schema.projectMessages.id, id)).limit(1);
      if (!message) {
        return res.status(404).json({ message: "Message not found" });
      }

      // Only sender or admin can delete
      if (!isAdmin && message.senderId !== userId) {
        return res.status(403).json({ message: "Access denied - only sender can delete message" });
      }

      // Verify user belongs to the project
      if (!isAdmin) {
        const isAssigned = await storage.isUserAssignedToWaterProject(message.waterProjectId, userId);
        if (!isAssigned) {
          return res.status(403).json({ message: "Access denied - you are not assigned to this project" });
        }
      }

      await storage.deleteMessage(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting message:", error);
      res.status(500).json({ message: "Failed to delete message" });
    }
  });

  // Mentions endpoints
  app.get("/api/mentions/unread-count", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;

      if (!userId) {
        return res.json({ count: 0 });
      }

      // Count unread mentions for this user
      const result = await db
        .select({ count: count() })
        .from(schema.messageMentions)
        .where(
          and(
            eq(schema.messageMentions.mentionedUserId, userId),
            eq(schema.messageMentions.isRead, false)
          )
        );

      res.json({ count: result[0]?.count || 0 });
    } catch (error) {
      console.error("Error fetching unread mentions count:", error);
      res.status(500).json({ message: "Failed to fetch unread mentions count" });
    }
  });

  app.get("/api/mentions", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      const { waterProjectId } = req.query;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      // Build where conditions
      let whereConditions = [eq(schema.messageMentions.mentionedUserId, userId)];
      
      if (waterProjectId) {
        const projectId = parseInt(waterProjectId as string);
        whereConditions.push(eq(schema.messageMentions.waterProjectId, projectId));
      }

      const mentions = await db
        .select({
          id: schema.messageMentions.id,
          messageId: schema.messageMentions.messageId,
          waterProjectId: schema.messageMentions.waterProjectId,
          mentionedBy: schema.messageMentions.mentionedBy,
          mentionedByName: schema.messageMentions.mentionedByName,
          isRead: schema.messageMentions.isRead,
          createdAt: schema.messageMentions.createdAt,
          // Message details
          messageContent: schema.projectMessages.content,
          messageIsPublic: schema.projectMessages.isPublic,
        })
        .from(schema.messageMentions)
        .innerJoin(
          schema.projectMessages,
          eq(schema.messageMentions.messageId, schema.projectMessages.id)
        )
        .where(and(...whereConditions))
        .orderBy(desc(schema.messageMentions.createdAt));
      res.json(mentions);
    } catch (error) {
      console.error("Error fetching mentions:", error);
      res.status(500).json({ message: "Failed to fetch mentions" });
    }
  });

  app.patch("/api/mentions/:id/read", requireAuth, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.session.userId;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      // Get the mention to verify ownership
      const [mention] = await db
        .select()
        .from(schema.messageMentions)
        .where(eq(schema.messageMentions.id, id))
        .limit(1);

      if (!mention) {
        return res.status(404).json({ message: "Mention not found" });
      }

      // Only the mentioned user can mark as read
      if (mention.mentionedUserId !== userId) {
        return res.status(403).json({ message: "Access denied - you are not the mentioned user" });
      }

      await db
        .update(schema.messageMentions)
        .set({ isRead: true })
        .where(eq(schema.messageMentions.id, id));

      res.status(204).send();
    } catch (error) {
      console.error("Error marking mention as read:", error);
      res.status(500).json({ message: "Failed to mark mention as read" });
    }
  });

  app.patch("/api/mentions/mark-all-read", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId;
      const { waterProjectId } = req.body;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      if (waterProjectId) {
        // Mark all mentions in this project as read
        await db
          .update(schema.messageMentions)
          .set({ isRead: true })
          .where(
            and(
              eq(schema.messageMentions.mentionedUserId, userId),
              eq(schema.messageMentions.waterProjectId, waterProjectId),
              eq(schema.messageMentions.isRead, false)
            )
          );
      } else {
        // Mark all mentions as read
        await db
          .update(schema.messageMentions)
          .set({ isRead: true })
          .where(
            and(
              eq(schema.messageMentions.mentionedUserId, userId),
              eq(schema.messageMentions.isRead, false)
            )
          );
      }

      res.status(204).send();
    } catch (error) {
      console.error("Error marking all mentions as read:", error);
      res.status(500).json({ message: "Failed to mark all mentions as read" });
    }
  });

  // Chatbot endpoint
  app.post("/api/chatbot/ask", async (req, res) => {
    try {
      const { message, dataSource, context, serviceProviderId, isAdmin, activeProjectId } = req.body;
      
      if (!message || typeof message !== 'string') {
        return res.status(400).json({ message: "Se requiere un mensaje válido" });
      }

      // Validate OpenAI API key
      if (!process.env.OPENAI_API_KEY) {
        return res.status(500).json({ message: "Configuración de IA no disponible" });
      }

      // Get active project context if provided
      let activeProject = null;
      if (activeProjectId) {
        try {
          const [project] = await db
            .select()
            .from(schema.waterProjects)
            .where(eq(schema.waterProjects.id, parseInt(activeProjectId)));
          
          if (project) {
            const indicators = await storage.getWaterProjectIndicators(project.id);
            activeProject = {
              id: project.id,
              name: project.name,
              status: project.status,
              indicatorCount: indicators?.length || 0
            };
          }
        } catch (error) {
          console.error('Error loading active project:', error);
        }
      }

      // Build context based on selected data source
      let chatContext: ChatContext;

      console.log(`Chatbot request - DataSource: ${dataSource}, ServiceProvider: ${serviceProviderId}, IsAdmin: ${isAdmin}, ActiveProject: ${activeProject?.name || 'None'}, Message: ${message}`);

      if (dataSource === 'sheets') {
        // Use only Google Sheets data filtered by service provider
        let allDataImports: typeof schema.dataImports.$inferSelect[];
        let allProjects: typeof schema.projects.$inferSelect[];
        
        if (isAdmin) {
          allDataImports = await storage.getDataImports();
          allProjects = await storage.getProjects();
        } else if (serviceProviderId) {
          allDataImports = await db
            .select()
            .from(schema.dataImports)
            .where(eq(schema.dataImports.serviceProviderId, parseInt(serviceProviderId)));
          allProjects = await db
            .select()
            .from(schema.projects)
            .where(eq(schema.projects.serviceProviderId, parseInt(serviceProviderId)));
        } else {
          allDataImports = [];
          allProjects = [];
        }
        
        const dashboardStats = await storage.getDashboardStats();

        console.log(`Sheets mode - DataImports found: ${allDataImports.length} for provider ${serviceProviderId}`);
        
        chatContext = {
          submissions: [], // Empty for sheets mode
          forms: [], // Empty for sheets mode
          projects: allProjects,
          dashboardStats: dashboardStats,
          dataImports: allDataImports,
          activeProject: activeProject // Include active project context
        };
      } else if (dataSource === 'proyectos') {
        // Use water projects data with full details filtered by service provider
        // IMPORTANT: Exclude archived projects - they should be ignored by the AI agent
        let waterProjects: typeof schema.waterProjects.$inferSelect[];
        
        if (isAdmin) {
          waterProjects = await db
            .select()
            .from(schema.waterProjects)
            .where(eq(schema.waterProjects.archived, false));
        } else if (serviceProviderId) {
          waterProjects = await db
            .select()
            .from(schema.waterProjects)
            .where(
              and(
                eq(schema.waterProjects.serviceProviderId, parseInt(serviceProviderId)),
                eq(schema.waterProjects.archived, false)
              )
            );
        } else {
          waterProjects = [];
        }
        
        const serviceProviders = await storage.getServiceProviders();
        const dashboardStats = await storage.getDashboardStats();
        
        // Count archived projects for context (agent should know about them but not analyze them)
        let archivedCount = 0;
        if (isAdmin) {
          archivedCount = await db
            .select({ count: count() })
            .from(schema.waterProjects)
            .where(eq(schema.waterProjects.archived, true))
            .then(result => result[0]?.count || 0);
        } else if (serviceProviderId) {
          archivedCount = await db
            .select({ count: count() })
            .from(schema.waterProjects)
            .where(
              and(
                eq(schema.waterProjects.serviceProviderId, parseInt(serviceProviderId)),
                eq(schema.waterProjects.archived, true)
              )
            )
            .then(result => result[0]?.count || 0);
        }
        
        console.log(`Projects mode - WaterProjects found: ${waterProjects.length} for provider ${serviceProviderId}, ${archivedCount} archived (excluded)`);
        
        // Enhance water projects with detailed information
        const enhancedProjects = await Promise.all(
          waterProjects.map(async (project: any) => {
            try {
              const indicators = await storage.getWaterProjectIndicators(project.id);
              const expenses = await storage.getProjectExpenses(project.id);
              const provider = serviceProviders.find((sp: any) => sp.id === project.serviceProviderId);
              
              // Get team members for this project
              const teamMembers = await db
                .select({
                  id: schema.serviceProviderUsers.id,
                  username: schema.serviceProviderUsers.username,
                  email: schema.serviceProviderUsers.email,
                  firstName: schema.serviceProviderUsers.firstName,
                  lastName: schema.serviceProviderUsers.lastName,
                  role: schema.waterProjectUsers.role
                })
                .from(schema.waterProjectUsers)
                .innerJoin(
                  schema.serviceProviderUsers,
                  eq(schema.waterProjectUsers.userId, schema.serviceProviderUsers.id)
                )
                .where(eq(schema.waterProjectUsers.projectId, project.id));
              
              // Get tasks for this project
              const tasks = await db
                .select()
                .from(schema.projectTimelineTasks)
                .where(eq(schema.projectTimelineTasks.projectId, project.id));
              
              // Get evidence for this project
              const evidence = await db
                .select()
                .from(schema.projectEvidence)
                .where(eq(schema.projectEvidence.projectId, project.id));
              
              // Get forms for this project
              const forms = await db
                .select()
                .from(schema.forms)
                .where(eq(schema.forms.waterProjectId, project.id));
              
              // Get GeoJSON layers for this project
              const geojsonLayers = await db
                .select()
                .from(schema.geojsonLayers)
                .where(eq(schema.geojsonLayers.waterProjectId, project.id));
              
              // Get messages for this project
              const messages = await db
                .select()
                .from(schema.projectMessages)
                .where(eq(schema.projectMessages.waterProjectId, project.id))
                .limit(50); // Limit to last 50 messages
              
              return {
                ...project,
                serviceProvider: provider ? {
                  name: provider.name,
                  code: provider.code,
                  fullName: provider.fullName
                } : null,
                indicators: indicators || [],
                expenses: expenses || [],
                teamMembers: teamMembers || [],
                tasks: tasks || [],
                evidence: evidence || [],
                forms: forms || [],
                geojsonLayers: geojsonLayers || [],
                messages: messages || [],
                totalExpenses: project.totalExpenses || '0',
                currentBudget: project.currentBudget || project.initialBudget || '0',
                executionPercentage: project.initialBudget ? 
                  Math.round((parseFloat(project.totalExpenses || '0') / parseFloat(project.initialBudget)) * 100) : 0
              };
            } catch (error) {
              console.error(`Error enhancing project ${project.id}:`, error);
              return project;
            }
          })
        );

        console.log(`Projects mode - Water Projects found: ${enhancedProjects.length}`);
        
        chatContext = {
          submissions: [], // Empty for projects mode
          forms: [], // Empty for projects mode
          projects: [], // Regular projects empty for projects mode
          waterProjects: enhancedProjects,
          serviceProviders: serviceProviders,
          dashboardStats: dashboardStats,
          dataImports: [], // Empty for projects mode
          archivedProjectsCount: archivedCount, // Pass archived count for context
          activeProject: activeProject // Include active project context
        };
      } else {
        // Forms mode: Include both internal forms and Kobo forms
        // Filter internal forms and submissions by service provider
        let allForms: typeof schema.forms.$inferSelect[];
        let allSubmissions: typeof schema.formSubmissions.$inferSelect[];
        
        if (isAdmin) {
          allForms = await storage.getForms();
          allSubmissions = await storage.getFormSubmissions();
        } else if (serviceProviderId) {
          // Filter forms by service provider - check both regular projects AND water projects
          const formsFromRegularProjects = await db
            .select()
            .from(schema.forms)
            .innerJoin(schema.projects, eq(schema.forms.projectId, schema.projects.id))
            .where(eq(schema.projects.serviceProviderId, parseInt(serviceProviderId)))
            .then(results => results.map(r => r.forms));
          
          const formsFromWaterProjects = await db
            .select()
            .from(schema.forms)
            .innerJoin(schema.waterProjects, eq(schema.forms.waterProjectId, schema.waterProjects.id))
            .where(eq(schema.waterProjects.serviceProviderId, parseInt(serviceProviderId)))
            .then(results => results.map(r => r.forms));
          
          // Combine both sets of forms
          allForms = [...formsFromRegularProjects, ...formsFromWaterProjects];
          
          console.log(`📋 Chatbot - Forms found: ${allForms.length}`);
          console.log(`📋 Chatbot - Form IDs:`, allForms.map(f => f.id));
          
          // Filter submissions - get only submissions from forms that belong to this service provider
          const formIds = allForms.map(f => f.id);
          if (formIds.length > 0) {
            allSubmissions = await db
              .select()
              .from(schema.formSubmissions)
              .where(inArray(schema.formSubmissions.formId, formIds));
            
            console.log(`📋 Chatbot - Submissions found: ${allSubmissions.length}`);
          } else {
            allSubmissions = [];
          }
        } else {
          allForms = [];
          allSubmissions = [];
        }
        
        // Get Kobo forms
        let koboForms: typeof schema.koboForms.$inferSelect[] = [];
        if (isAdmin) {
          koboForms = await db.select().from(schema.koboForms);
        } else if (serviceProviderId) {
          koboForms = await db
            .select()
            .from(schema.koboForms)
            .where(eq(schema.koboForms.serviceProviderId, parseInt(serviceProviderId)));
        }

        // Get Kobo submissions via mappings with enriched metadata
        const koboSubmissions = [];
        for (const koboForm of koboForms) {
          const [mapping] = await db
            .select()
            .from(schema.koboFormMappings)
            .where(eq(schema.koboFormMappings.koboFormId, koboForm.id))
            .limit(1);

          if (mapping) {
            const submissions = await db
              .select()
              .from(schema.formSubmissions)
              .where(eq(schema.formSubmissions.formId, mapping.systemFormId));
            
            // Enrich each submission with Kobo form metadata
            const enrichedSubmissions = submissions.map(sub => ({
              ...sub,
              koboFormName: koboForm.name,
              koboFormId: koboForm.id,
              isKoboSubmission: true,
              koboAssetId: koboForm.koboAssetId
            }));
            
            koboSubmissions.push(...enrichedSubmissions);
          }
        }

        // Filter projects by service provider
        let allProjects: typeof schema.projects.$inferSelect[];
        if (isAdmin) {
          allProjects = await storage.getProjects();
        } else if (serviceProviderId) {
          allProjects = await db
            .select()
            .from(schema.projects)
            .where(eq(schema.projects.serviceProviderId, parseInt(serviceProviderId)));
        } else {
          allProjects = [];
        }
        
        const dashboardStats = await storage.getDashboardStats();

        // Combine all submissions (internal + Kobo)
        const combinedSubmissions = [...allSubmissions, ...koboSubmissions];
        const combinedForms = [...allForms, ...koboForms];

        console.log(`Forms mode - Internal submissions: ${allSubmissions.length}, Kobo submissions: ${koboSubmissions.length}`);

        chatContext = {
          submissions: combinedSubmissions,
          forms: combinedForms,
          projects: allProjects,
          dashboardStats: dashboardStats,
          dataImports: [],
          koboForms: koboForms,
          activeProject: activeProject // Include active project context
        };
      }

      // General chart generation for any Google Sheets data
      if (dataSource === 'sheets' && 
          (message.toLowerCase().includes('gráfico') || message.toLowerCase().includes('chart') || 
           message.toLowerCase().includes('visualiz') || message.toLowerCase().includes('mostrar'))) {
        
        console.log('Direct chart generation from Google Sheets triggered');
        
        // Filter dataImports by service provider
        let dataImports: typeof schema.dataImports.$inferSelect[];
        if (isAdmin) {
          dataImports = await storage.getDataImports();
        } else if (serviceProviderId) {
          dataImports = await db
            .select()
            .from(schema.dataImports)
            .where(eq(schema.dataImports.serviceProviderId, parseInt(serviceProviderId)));
        } else {
          dataImports = [];
        }
        let chartData = [];
        let dataSource_name = '';
        let detectedUnit = '';
        
        // Try to extract data from all imports
        for (const dataImport of dataImports) {
          if (dataImport.data && Array.isArray(dataImport.data) && dataImport.data.length > 0) {
            const sampleRow = dataImport.data[0];
            const columns = Object.keys(sampleRow);
            
            // Find label column (location, name, category)
            const labelColumn = columns.find(col => 
              col.toLowerCase().includes('provincia') || 
              col.toLowerCase().includes('municipio') || 
              col.toLowerCase().includes('region') ||
              col.toLowerCase().includes('nombre') ||
              col.toLowerCase().includes('name') ||
              col.toLowerCase().includes('lugar') ||
              col.toLowerCase().includes('ubicacion')
            ) || columns[0];
            
            // Find numeric value column
            const numericColumn = columns.find(col => {
              const testValue = sampleRow[col];
              return !isNaN(parseFloat(String(testValue))) && col !== labelColumn;
            });
            
            if (labelColumn && numericColumn) {
              console.log(`Processing data: ${labelColumn} vs ${numericColumn}`);
              dataSource_name = dataImport.fileName || 'Datos importados';
              
              // Extract unit from column name
              const unitMatch = numericColumn.match(/\(([^)]+)\)/);
              detectedUnit = unitMatch ? unitMatch[1] : '';
              
              // Process all rows
              for (const row of dataImport.data.slice(0, 50)) { // Process up to 50 rows
                if (typeof row === 'object' && row !== null) {
                  const label = (row as any)[labelColumn];
                  const rawValue = (row as any)[numericColumn];
                  
                  if (label && rawValue !== undefined && rawValue !== null) {
                    const numericValue = parseFloat(String(rawValue).replace(/^0+/, '').replace(/,/g, '')) || 0;
                    if (!isNaN(numericValue)) {
                      chartData.push({
                        label: String(label),
                        value: numericValue,
                        category: numericColumn,
                        unit: detectedUnit
                      });
                    }
                  }
                }
              }
              
              if (chartData.length > 0) break; // Use first valid dataset found
            }
          }
        }
        
        if (chartData.length > 0) {
          console.log(`Generating chart with ${chartData.length} data points from ${dataSource_name}`);
          
          // Determine chart type based on message
          let chartType = 'bar';
          if (message.toLowerCase().includes('línea') || message.toLowerCase().includes('line')) {
            chartType = 'line';
          } else if (message.toLowerCase().includes('pie') || message.toLowerCase().includes('circular')) {
            chartType = 'pie';
          }
          
          try {
            const chartResult = await generateAdvancedChartWithPython(chartData, message, chartType);
            
            if (chartResult && !chartResult.error) {
              const insights = chartResult.data_insights || [];
              const responseText = `Datos de ${dataSource_name} procesados correctamente.\n\n${insights.join('\n')}`;
              
              return res.json({
                response: responseText,
                chart: chartResult.seaborn_chart,
                plotlyChart: chartResult.plotly_chart,
                chartAnalysis: chartResult.analysis,
                statistics: chartResult.statistics
              });
            }
          } catch (chartError) {
            console.error('Direct chart generation error:', chartError);
          }
        } else {
          console.log('No suitable numeric data found for chart generation');
        }
      }

      // Call AI and check for function calls
      const aiResponse = await analyzeDataWithAI(message, chatContext);
      
      // Check if AI wants to call a function
      if (typeof aiResponse === 'object' && 'functionCall' in aiResponse) {
        const { name, arguments: args } = aiResponse.functionCall;
        
        if (name === 'create_form_from_sheet') {
          try {
            // Get the sheet data
            const sheetImport = chatContext.dataImports.find((imp: any) => imp.id === args.sheetId);
            
            if (!sheetImport || !sheetImport.data) {
              return res.json({ response: "No encontré el Google Sheet especificado. Por favor, verifica el ID." });
            }
            
            // Parse sheet data
            let sheetData = Array.isArray(sheetImport.data) ? sheetImport.data : JSON.parse(sheetImport.data);
            
            if (!Array.isArray(sheetData) || sheetData.length === 0) {
              return res.json({ response: "El Sheet no contiene datos válidos." });
            }
            
            // Extract columns from first row
            const firstRow = sheetData[0];
            const columns = Object.keys(firstRow);
            
            // Detect field types for each column
            const formFields: any[] = [];
            for (const columnName of columns) {
              // Extract all values for this column
              const columnValues = sheetData.map(row => row[columnName]);
              
              // Detect field type
              const fieldType = detectFieldType(columnName, columnValues);
              const fieldName = normalizeFieldName(columnName);
              
              // Generate field ID
              const fieldId = `field_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
              
              const field: any = {
                id: fieldId,
                name: fieldName,
                type: fieldType,
                label: columnName,
                required: false
              };
              
              // Add field-specific properties
              if (fieldType === 'select') {
                // Get unique values for options
                const uniqueSet = new Set(columnValues.filter(v => v != null && v !== ''));
                const uniqueValues = Array.from(uniqueSet)
                  .map(v => String(v))
                  .slice(0, 10);
                field.options = uniqueValues;
              }
              
              if (fieldType === 'text') {
                field.placeholder = `Ingrese ${columnName.toLowerCase()}`;
              }
              
              if (fieldType === 'number') {
                field.placeholder = '0';
                field.validation = { min: 0 };
              }
              
              if (fieldType === 'date') {
                field.placeholder = 'dd/mm/aaaa';
              }
              
              if (fieldType === 'location') {
                field.placeholder = 'Coordenadas GPS se capturarán automáticamente';
              }
              
              formFields.push(field);
            }
            
            // Create the form
            const newForm = await storage.createForm({
              name: args.formName,
              description: args.description,
              projectId: sheetImport.projectId || null,
              waterProjectId: args.waterProjectId || null,
              serviceProviderId: parseInt(serviceProviderId),
              fields: formFields,
              status: 'draft'
            });
            
            let submissionsCreated = 0;
            let submissionErrors: string[] = [];
            
            // If importData is true, create submissions from sheet rows
            if (args.importData === true && sheetData.length > 0) {
              // Pre-import validation: check at least one column matches
              const firstRow = sheetData[0];
              const sheetColumns = Object.keys(firstRow);
              const formFieldLabels = formFields.map(f => f.label);
              const hasMatchingColumns = sheetColumns.some(col => formFieldLabels.includes(col));
              
              if (!hasMatchingColumns) {
                return res.json({
                  response: `⚠️ Formulario creado pero no se pudieron importar datos.\n\nLas columnas del Sheet (${sheetColumns.join(', ')}) no coinciden con los campos del formulario (${formFieldLabels.join(', ')}).\n\nDeberás importar los datos manualmente.`,
                  formCreated: true,
                  formId: newForm.id,
                  fieldsCount: formFields.length,
                  submissionsCreated: 0,
                  submissionErrors: ['Schema mismatch: no matching columns']
                });
              }
              
              for (let i = 0; i < sheetData.length; i++) {
                const row = sheetData[i];
                try {
                  const submissionData: any = {};
                  
                  // Map sheet columns to form fields
                  for (const field of formFields) {
                    const columnValue = row[field.label];
                    if (columnValue !== undefined && columnValue !== null && columnValue !== '') {
                      submissionData[field.name] = columnValue;
                    }
                  }
                  
                  // Only create submission if we have valid data
                  if (Object.keys(submissionData).length > 0) {
                    await storage.createFormSubmission({
                      formId: newForm.id,
                      data: submissionData,
                      validationStatus: 'pending'
                    });
                    submissionsCreated++;
                  }
                } catch (rowError) {
                  const errorMsg = `Fila ${i + 1}: ${rowError instanceof Error ? rowError.message : 'Error desconocido'}`;
                  console.error('Error importing row:', errorMsg);
                  submissionErrors.push(errorMsg);
                }
              }
            }
            
            const fieldsList = formFields.map((f, i) => `${i + 1}. ${f.label} (${f.type})`).join('\n');
            let dataMessage = '';
            if (args.importData === true) {
              if (submissionsCreated > 0) {
                dataMessage = `\n\n📊 Se importaron ${submissionsCreated} registros de datos automáticamente.`;
                if (submissionErrors.length > 0) {
                  dataMessage += `\n⚠️ ${submissionErrors.length} filas tuvieron errores:\n${submissionErrors.slice(0, 5).join('\n')}`;
                  if (submissionErrors.length > 5) {
                    dataMessage += `\n... y ${submissionErrors.length - 5} más.`;
                  }
                }
              } else if (submissionErrors.length === 0) {
                dataMessage = '\n\n⚠️ No se pudieron importar datos (todas las filas estaban vacías).';
              }
            }
            
            return res.json({
              response: `✅ Formulario "${args.formName}" creado exitosamente!\n\n📋 Se detectaron ${formFields.length} campos automáticamente:\n${fieldsList}${dataMessage}\n\nEl formulario está en modo borrador. Puedes editarlo en la sección de Formularios.`,
              formCreated: true,
              formId: newForm.id,
              fieldsCount: formFields.length,
              submissionsCreated,
              submissionErrors
            });
            
          } catch (funcError) {
            console.error('Error executing create_form_from_sheet:', funcError);
            return res.json({ 
              response: `Hubo un error al crear el formulario: ${funcError instanceof Error ? funcError.message : 'Error desconocido'}. Por favor, intenta nuevamente.` 
            });
          }
        }
        
        // Handler for importing sheet data to existing form
        if (name === 'import_sheet_data_to_form') {
          try {
            // Get the form
            const form = chatContext.forms.find((f: any) => f.id === args.formId);
            if (!form) {
              return res.json({ response: "No encontré el formulario especificado. Por favor, verifica el ID del formulario." });
            }
            
            // Get the sheet data
            const sheetImport = chatContext.dataImports.find((imp: any) => imp.id === args.sheetId);
            if (!sheetImport || !sheetImport.data) {
              return res.json({ response: "No encontré el Google Sheet especificado. Por favor, verifica el ID." });
            }
            
            // Parse sheet data
            let sheetData = Array.isArray(sheetImport.data) ? sheetImport.data : JSON.parse(sheetImport.data);
            
            if (!Array.isArray(sheetData) || sheetData.length === 0) {
              return res.json({ response: "El Sheet no contiene datos válidos." });
            }
            
            // Extract form fields
            const formFields = Array.isArray(form.fields) ? form.fields : JSON.parse(form.fields);
            
            // Pre-import validation: check at least one column matches
            const firstRow = sheetData[0];
            const sheetColumns = Object.keys(firstRow);
            const formFieldLabels = formFields.map((f: any) => f.label);
            const formFieldNames = formFields.map((f: any) => f.name);
            const hasMatchingColumns = sheetColumns.some(col => 
              formFieldLabels.includes(col) || formFieldNames.includes(col)
            );
            
            if (!hasMatchingColumns) {
              return res.json({
                response: `⚠️ No se pudieron importar datos.\n\nLas columnas del Sheet (${sheetColumns.join(', ')}) no coinciden con los campos del formulario "${form.name}".\n\nCampos esperados: ${formFieldLabels.join(', ')}\n\nVerifica que los nombres de las columnas coincidan con los campos del formulario.`,
                dataImported: false,
                formId: form.id,
                submissionsCreated: 0,
                errors: ['Schema mismatch: no matching columns']
              });
            }
            
            // Import data as submissions
            let submissionsCreated = 0;
            let errors: string[] = [];
            
            for (let i = 0; i < sheetData.length; i++) {
              const row = sheetData[i];
              try {
                const submissionData: any = {};
                
                // Map sheet columns to form fields by label or name
                for (const field of formFields) {
                  // Try to match by label first, then by normalized name
                  const columnValue = row[field.label] || row[field.name];
                  if (columnValue !== undefined && columnValue !== null && columnValue !== '') {
                    submissionData[field.name] = columnValue;
                  }
                }
                
                // Only create submission if we have some data
                if (Object.keys(submissionData).length > 0) {
                  await storage.createFormSubmission({
                    formId: form.id,
                    data: submissionData,
                    validationStatus: 'pending'
                  });
                  submissionsCreated++;
                }
              } catch (rowError) {
                const errorMsg = `Fila ${i + 1}: ${rowError instanceof Error ? rowError.message : 'Error desconocido'}`;
                console.error('Error importing row:', errorMsg);
                errors.push(errorMsg);
              }
            }
            
            let responseMessage = '';
            if (submissionsCreated > 0) {
              responseMessage = `✅ Datos importados exitosamente!\n\n📊 Se crearon ${submissionsCreated} registros de datos en el formulario "${form.name}".`;
              if (errors.length > 0) {
                responseMessage += `\n\n⚠️ ${errors.length} filas tuvieron errores:\n${errors.slice(0, 5).join('\n')}`;
                if (errors.length > 5) {
                  responseMessage += `\n... y ${errors.length - 5} más.`;
                }
              }
              responseMessage += '\n\nPuedes ver los datos en la sección de Gestión de Datos.';
            } else {
              responseMessage = `⚠️ No se importaron datos.\n\nTodas las filas del Sheet estaban vacías o no coincidieron con los campos del formulario.`;
            }
            
            return res.json({
              response: responseMessage,
              dataImported: submissionsCreated > 0,
              formId: form.id,
              submissionsCreated,
              errors
            });
            
          } catch (funcError) {
            console.error('Error executing import_sheet_data_to_form:', funcError);
            return res.json({ 
              response: `Hubo un error al importar los datos: ${funcError instanceof Error ? funcError.message : 'Error desconocido'}. Por favor, intenta nuevamente.` 
            });
          }
        }
      }
      
      // Normal chatbot response
      const result = await analyzeDataWithChart(message, chatContext);
      res.json(result);
    } catch (error) {
      console.error("Error in chatbot endpoint:", error);
      res.status(500).json({ message: "Error al procesar la consulta" });
    }
  });

  // Chatbot streaming endpoint
  app.post("/api/chatbot/stream", async (req, res) => {
    try {
      const { message, dataSource, context, serviceProviderId, isAdmin, activeProjectId } = req.body;
      
      if (!message || typeof message !== 'string') {
        return res.status(400).json({ message: "Se requiere un mensaje válido" });
      }

      // Validate OpenAI API key
      if (!process.env.OPENAI_API_KEY) {
        return res.status(500).json({ message: "Configuración de IA no disponible" });
      }

      // Get active project context if provided
      let activeProject = null;
      if (activeProjectId) {
        try {
          const [project] = await db
            .select()
            .from(schema.waterProjects)
            .where(eq(schema.waterProjects.id, parseInt(activeProjectId)));
          
          if (project) {
            const indicators = await storage.getWaterProjectIndicators(project.id);
            activeProject = {
              id: project.id,
              name: project.name,
              status: project.status,
              indicatorCount: indicators?.length || 0
            };
          }
        } catch (error) {
          console.error('Error loading active project:', error);
        }
      }

      // Build COMPLETE context - chatbot should have access to ALL data sources
      let chatContext: ChatContext;

      // Always get ALL data sources for comprehensive analysis
      const allSubmissions = await storage.getFormSubmissions();
      const allForms = await storage.getForms();
      
      let allDataImports: typeof schema.dataImports.$inferSelect[] = [];
      let allProjects: typeof schema.projects.$inferSelect[] = [];
      let koboForms: typeof schema.koboForms.$inferSelect[] = [];
      let waterProjects: typeof schema.waterProjects.$inferSelect[] = [];
      
      if (isAdmin) {
        allDataImports = await storage.getDataImports();
        allProjects = await storage.getProjects();
        koboForms = await db.select().from(schema.koboForms);
        waterProjects = await storage.getWaterProjects();
      } else if (serviceProviderId) {
        allDataImports = await db
          .select()
          .from(schema.dataImports)
          .where(eq(schema.dataImports.serviceProviderId, parseInt(serviceProviderId)));
        allProjects = await db
          .select()
          .from(schema.projects)
          .where(eq(schema.projects.serviceProviderId, parseInt(serviceProviderId)));
        koboForms = await db
          .select()
          .from(schema.koboForms)
          .where(eq(schema.koboForms.serviceProviderId, parseInt(serviceProviderId)));
        waterProjects = await db
          .select()
          .from(schema.waterProjects)
          .where(eq(schema.waterProjects.serviceProviderId, parseInt(serviceProviderId)));
      }

      // Get Kobo submissions via mappings with enriched metadata
      const koboSubmissions = [];
      for (const koboForm of koboForms) {
        const [mapping] = await db
          .select()
          .from(schema.koboFormMappings)
          .where(eq(schema.koboFormMappings.koboFormId, koboForm.id))
          .limit(1);

        if (mapping) {
          const submissions = await db
            .select()
            .from(schema.formSubmissions)
            .where(eq(schema.formSubmissions.formId, mapping.systemFormId));
          
          // Enrich each submission with Kobo form metadata
          const enrichedSubmissions = submissions.map(sub => ({
            ...sub,
            koboFormName: koboForm.name,
            koboFormId: koboForm.id,
            isKoboSubmission: true,
            koboAssetId: koboForm.koboAssetId
          }));
          
          koboSubmissions.push(...enrichedSubmissions);
        }
      }

      const dashboardStats = await storage.getDashboardStats();
      const serviceProviders = await storage.getServiceProviders();

      // Enhance water projects with indicators and expenses
      const enhancedProjects = await Promise.all(
        waterProjects.map(async (project: any) => {
          try {
            const indicators = await storage.getWaterProjectIndicators(project.id);
            const expenses = await storage.getProjectExpenses(project.id);
            const provider = serviceProviders.find((sp: any) => sp.id === project.serviceProviderId);
            
            // Get team members for this project
            const teamMembers = await db
              .select({
                id: schema.serviceProviderUsers.id,
                username: schema.serviceProviderUsers.username,
                email: schema.serviceProviderUsers.email,
                firstName: schema.serviceProviderUsers.firstName,
                lastName: schema.serviceProviderUsers.lastName,
                role: schema.waterProjectUsers.role
              })
              .from(schema.waterProjectUsers)
              .innerJoin(
                schema.serviceProviderUsers,
                eq(schema.waterProjectUsers.userId, schema.serviceProviderUsers.id)
              )
              .where(eq(schema.waterProjectUsers.projectId, project.id));
            
            // Get tasks for this project
            const tasks = await db
              .select()
              .from(schema.projectTimelineTasks)
              .where(eq(schema.projectTimelineTasks.projectId, project.id));
            
            // Get evidence for this project
            const evidence = await db
              .select()
              .from(schema.projectEvidence)
              .where(eq(schema.projectEvidence.projectId, project.id));
            
            // Get forms for this project
            const forms = await db
              .select()
              .from(schema.forms)
              .where(eq(schema.forms.waterProjectId, project.id));
            
            // Get GeoJSON layers for this project
            const geojsonLayers = await db
              .select()
              .from(schema.geojsonLayers)
              .where(eq(schema.geojsonLayers.waterProjectId, project.id));
            
            // Get messages for this project
            const messages = await db
              .select()
              .from(schema.projectMessages)
              .where(eq(schema.projectMessages.waterProjectId, project.id))
              .limit(50); // Limit to last 50 messages
            
            return {
              ...project,
              serviceProvider: provider ? {
                name: provider.name,
                code: provider.code,
                fullName: provider.fullName
              } : null,
              indicators: indicators || [],
              expenses: expenses || [],
              teamMembers: teamMembers || [],
              tasks: tasks || [],
              evidence: evidence || [],
              forms: forms || [],
              geojsonLayers: geojsonLayers || [],
              messages: messages || [],
              totalExpenses: project.totalExpenses || '0',
              currentBudget: project.currentBudget || project.initialBudget || '0',
              executionPercentage: project.initialBudget ? 
                Math.round((parseFloat(project.totalExpenses || '0') / parseFloat(project.initialBudget)) * 100) : 0
            };
          } catch (error) {
            console.error(`Error enhancing project ${project.id}:`, error);
            return project;
          }
        })
      );

      // Combine all submissions (internal + Kobo)
      const combinedSubmissions = [...allSubmissions, ...koboSubmissions];
      const combinedForms = [...allForms, ...koboForms];

      // Build comprehensive context with ALL data
      // Note: dataSource is now just a hint for UI, but chatbot has access to everything
      chatContext = {
        submissions: combinedSubmissions,
        forms: combinedForms,
        projects: allProjects,
        waterProjects: enhancedProjects,
        serviceProviders: serviceProviders,
        dashboardStats: dashboardStats,
        dataImports: allDataImports,
        koboForms: koboForms,
        activeProject: activeProject // Include active project context
      };

      // Set headers for Server-Sent Events
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
      
      // Flush headers immediately to start streaming
      res.flushHeaders();

      // Import the streaming function
      const { streamChatResponse } = await import('./openai-stream.js');

      try {
        // Stream the response
        for await (const chunk of streamChatResponse(message, chatContext)) {
          res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
        }

        // Send completion signal
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      } catch (streamError) {
        console.error("Error during streaming:", streamError);
        res.write(`data: ${JSON.stringify({ error: "Error al procesar la consulta" })}\n\n`);
        res.end();
      }
    } catch (error) {
      console.error("Error in chatbot streaming endpoint:", error);
      // If headers not sent yet, send error as JSON
      if (!res.headersSent) {
        res.status(500).json({ message: "Error al procesar la consulta" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Error al procesar la consulta" })}\n\n`);
        res.end();
      }
    }
  });

  // Auto-report suggestions endpoint
  app.post('/api/auto-reports/suggestions', async (req, res) => {
    try {
      const { message } = req.body;
      
      // Get current data for context
      const submissions = await storage.getFormSubmissions();
      const forms = await storage.getForms();
      const projects = await storage.getProjects();
      const dashboardStats = await storage.getDashboardStats();

      // Generate intelligent suggestions based on available data
      const suggestions = [
        {
          id: "population-analysis",
          title: "Análisis de Población por Municipio",
          description: "Reporte detallado de habitantes registrados por ubicación geográfica",
          icon: "👥",
          category: "Demográfico",
          dataSource: `${submissions.length} envíos de formularios`,
          estimatedTime: "2 min"
        },
        {
          id: "connection-status", 
          title: "Estado de Conexiones de Agua",
          description: "Resumen de instalaciones nuevas vs reposiciones por región",
          icon: "🚰",
          category: "Infraestructura",
          dataSource: `${forms.length} formularios activos`,
          estimatedTime: "3 min"
        },
        {
          id: "validation-report",
          title: "Reporte de Validación de Datos", 
          description: "Análisis de formularios pendientes y aprobados con estadísticas",
          icon: "✅",
          category: "Calidad",
          dataSource: "Estados de validación",
          estimatedTime: "1 min"
        },
        {
          id: "geographic-coverage",
          title: "Cobertura Geográfica",
          description: "Mapa de distribución territorial con análisis de cobertura",
          icon: "🗺️", 
          category: "Territorial",
          dataSource: "Datos geoespaciales",
          estimatedTime: "4 min"
        },
        {
          id: "monthly-progress",
          title: "Progreso Mensual de Instalaciones",
          description: "Tendencias temporales de conexiones por mes y proyecto", 
          icon: "📈",
          category: "Temporal",
          dataSource: "Fechas de instalación",
          estimatedTime: "3 min"
        },
        {
          id: "project-summary",
          title: "Resumen Ejecutivo de Proyectos",
          description: "Dashboard consolidado con KPIs principales del MEPYD",
          icon: "📊",
          category: "Ejecutivo", 
          dataSource: `${projects.length} proyectos activos`,
          estimatedTime: "5 min"
        }
      ];

      // Use AI to provide contextualized response
      const chatContext: ChatContext = {
        submissions: submissions.slice(-10),
        forms,
        projects,
        dashboardStats,
        dataImports: await storage.getDataImports()
      };

      const aiResponse = await analyzeDataWithAI(
        `Como asistente de reportes automáticos del MEPYD, responde a: ${message}`,
        chatContext
      );

      res.json({
        response: aiResponse,
        suggestions: suggestions
      });
    } catch (error) {
      console.error("Error in auto-reports suggestions:", error);
      res.status(500).json({ message: "Error al generar sugerencias de reportes" });
    }
  });

  // Generate auto-report with real data
  app.post('/api/auto-reports/generate', async (req, res) => {
    try {
      const { suggestion, title, description } = req.body;
      
      // Get current data for generating report
      const submissions = await storage.getFormSubmissions();
      const forms = await storage.getForms();
      const projects = await storage.getProjects();
      const dashboardStats = await storage.getDashboardStats();

      let reportData = {};
      let analysis = "";

      // Generate specific report data based on suggestion type
      switch (suggestion.id) {
        case "population-analysis":
          // Analyze population data from submissions
          const populationData = submissions.map(sub => {
            const data = typeof sub.data === 'string' ? JSON.parse(sub.data) : sub.data;
            return {
              municipio: data.direccion || data.ubicacion || "No especificado",
              habitantes: parseInt(data.habitantes) || parseInt(data.poblacion) || 0,
              fecha: sub.submittedAt || new Date()
            };
          }).filter(item => item.habitantes > 0);

          const totalHabitantes = populationData.reduce((sum, item) => sum + item.habitantes, 0);
          const promedioHabitantes = populationData.length > 0 ? Math.round(totalHabitantes / populationData.length) : 0;

          reportData = {
            totalHabitantes,
            promedioHabitantes,
            registrosProcesados: populationData.length,
            detallesPorMunicipio: populationData
          };

          analysis = `Análisis de ${totalHabitantes} habitantes registrados en ${populationData.length} ubicaciones. Promedio de ${promedioHabitantes} habitantes por registro.`;
          break;

        case "connection-status":
          // Analyze connection status from submissions
          const connectionData = submissions.map(sub => {
            const data = typeof sub.data === 'string' ? JSON.parse(sub.data) : sub.data;
            return {
              tipoConexion: data.tipo_conexion || data.tipoConexion || "No especificado",
              estado: data.estado || sub.validationStatus || "pending",
              ubicacion: data.direccion || data.ubicacion || "No especificado",
              fecha: sub.submittedAt || new Date()
            };
          });

          const nuevas = connectionData.filter(c => c.tipoConexion.toLowerCase().includes('nueva')).length;
          const reposiciones = connectionData.filter(c => c.tipoConexion.toLowerCase().includes('reposicion')).length;

          reportData = {
            conexionesNuevas: nuevas,
            reposiciones,
            totalConexiones: connectionData.length,
            detallesPorTipo: connectionData
          };

          analysis = `Análisis de ${connectionData.length} conexiones: ${nuevas} nuevas instalaciones y ${reposiciones} reposiciones.`;
          break;

        case "validation-report":
          // Analyze validation status
          const validatedSubmissions = submissions.filter(sub => sub.validationStatus === 'approved').length;
          const pendingSubmissions = submissions.filter(sub => sub.validationStatus === 'pending').length;
          const rejectedSubmissions = submissions.filter(sub => sub.validationStatus === 'rejected').length;

          reportData = {
            aprobados: validatedSubmissions,
            pendientes: pendingSubmissions,
            rechazados: rejectedSubmissions,
            total: submissions.length,
            porcentajeAprobacion: submissions.length > 0 ? Math.round((validatedSubmissions / submissions.length) * 100) : 0
          };

          analysis = `Estado de validación: ${validatedSubmissions} aprobados, ${pendingSubmissions} pendientes, ${rejectedSubmissions} rechazados de ${submissions.length} total.`;
          break;

        case "project-summary":
          reportData = {
            proyectosActivos: projects.length,
            formulariosActivos: forms.filter(f => f.status === 'active').length,
            totalEnvios: submissions.length,
            conectesTotales: dashboardStats.totalConnections || 0,
            estadisticas: dashboardStats
          };

          analysis = `Resumen ejecutivo: ${projects.length} proyectos activos, ${forms.length} formularios, ${submissions.length} envíos procesados.`;
          break;

        default:
          reportData = {
            enviosFormularios: submissions.length,
            formulariosActivos: forms.length,
            proyectos: projects.length,
            datos: { submissions: submissions.slice(-5), forms, projects }
          };
          analysis = `Reporte personalizado basado en ${submissions.length} envíos de formularios y ${projects.length} proyectos activos.`;
      }

      // Create the report in database
      const reportConfig = {
        type: suggestion.category,
        description,
        data: reportData,
        analysis,
        generatedAt: new Date().toISOString(),
        suggestion: suggestion
      };

      const newReport = await storage.createReport({
        name: title,
        type: suggestion.category || 'custom',
        config: reportConfig,
        projectId: projects.length > 0 ? projects[0].id : null,
        createdBy: 'admin'
      });

      res.json({
        success: true,
        report: newReport,
        data: reportData,
        analysis
      });

    } catch (error) {
      console.error("Error generating auto-report:", error);
      res.status(500).json({ message: "Error al generar el reporte automático" });
    }
  });

  // Data import endpoint
  app.post('/api/import-data', async (req, res) => {
    try {
      const { url, data, fileName, source } = req.body;
      
      // Get serviceProviderId from session
      const serviceProviderId = req.session.serviceProviderId || null;
      
      // Handle direct file upload data
      if (source === 'file_upload' && data && fileName) {
        console.log('Processing uploaded file data:', fileName);
        
        if (!Array.isArray(data) || data.length === 0) {
          return res.status(400).json({ error: 'Los datos del archivo no son válidos' });
        }

        // Extract filename for dashboard name
        const dashboardName = fileName.replace(/\.(xlsx?|csv)$/i, '') + ' - Subido';

        // Create a new project/dashboard for this imported data
        const dashboardProject = await storage.createProject({
          name: dashboardName,
          description: `Dashboard automático generado para archivo subido: ${fileName}`,
          status: 'active',
          type: 'file_upload',
          createdBy: null
        });

        // Store the imported data
        const dataImport = await storage.createDataImport({
          fileName: dashboardName,
          fileType: fileName.toLowerCase().endsWith('.csv') ? 'csv' : 'excel',
          projectId: dashboardProject.id,
          source: 'file_upload',
          data: JSON.stringify(data),
          recordsProcessed: data.length,
          recordsSuccess: data.length,
          recordsError: 0,
          status: 'completed',
          importedBy: null,
          serviceProviderId: serviceProviderId
        });

        // Create audit log
        await storage.createAuditLog({
          action: 'file_upload',
          entityType: 'dashboard_creation',
          entityId: dashboardProject.id.toString(),
          userId: 'system',
          details: `Archivo subido "${fileName}" con ${data.length} registros procesados`
        });

        return res.json({
          success: true,
          message: `Se creó el dashboard "${dashboardName}" con ${data.length} registros desde archivo subido`,
          data: data.slice(0, 5),
          total: data.length,
          importId: dataImport.id,
          dashboardId: dashboardProject.id,
          dashboardName: dashboardName
        });
      }
      
      // Handle URL-based import (existing logic)
      if (!url || typeof url !== 'string') {
        return res.status(400).json({ error: 'URL es requerida o archivo debe ser subido' });
      }

      // Process Google Sheets URL
      let processedUrl = url;
      if (url.includes('docs.google.com/spreadsheets')) {
        // Extract spreadsheet ID from Google Sheets URL
        const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
        if (match) {
          const spreadsheetId = match[1];
          // Convert to CSV export URL
          processedUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv`;
        }
      }

      console.log('Fetching data from:', processedUrl);

      // Fetch data from the URL
      const response = await fetch(processedUrl);
      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status} - ${response.statusText}`);
      }

      const responseText = await response.text();
      console.log('Response received, length:', responseText.length);

      // Check if response is HTML (Google Sheets access denied)
      if (responseText.trim().startsWith('<!DOCTYPE') || responseText.includes('<html')) {
        throw new Error('No se puede acceder al Google Sheet. Verifica que el enlace tenga permisos públicos de lectura.');
      }

      // Check if response is valid CSV
      if (!responseText.includes(',') && !responseText.includes('\n')) {
        throw new Error('El formato de datos no es válido. Asegúrate de que sea un archivo CSV o Google Sheets público.');
      }

      const csvData = responseText;
      
      // Parse CSV data
      const lines = csvData.split('\n').filter(line => line.trim());
      if (lines.length < 2) {
        return res.status(400).json({ error: 'No se encontraron datos en la fuente' });
      }

      const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
      const parsedData = [];

      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''));
        const row: any = {};
        headers.forEach((header, index) => {
          row[header] = values[index] || '';
        });
        if (Object.values(row).some(v => v)) { // Skip empty rows
          parsedData.push(row);
        }
      }

      console.log(`Parsed ${parsedData.length} rows of data`);

      // Extract filename from URL for dashboard name
      let dashboardName = 'Datos Importados';
      try {
        if (url.includes('docs.google.com')) {
          dashboardName = `Dashboard Google Sheets - ${new Date().toLocaleDateString('es-ES')}`;
        } else if (url.includes('.xlsx') || url.includes('.xls')) {
          dashboardName = `Dashboard Excel - ${url.split('/').pop()?.split('.')[0] || 'Archivo'}`;
        } else if (url.includes('.csv')) {
          dashboardName = `Dashboard CSV - ${url.split('/').pop()?.split('.')[0] || 'Archivo'}`;
        } else {
          dashboardName = `Dashboard Datos - ${new Date().toLocaleDateString('es-ES')}`;
        }
      } catch (e) {
        dashboardName = `Dashboard Importado - ${new Date().toLocaleDateString('es-ES')}`;
      }

      // Use existing user or create dashboard without user constraint
      let systemUser = null;
      
      // First, try to get any existing user to use as creator
      try {
        // Use null for created_by to avoid foreign key constraint
        systemUser = null;
      } catch (error) {
        console.log('Using null for created_by to avoid foreign key constraint');
        systemUser = null;
      }

      // Create a new project/dashboard for this imported data
      const dashboardProject = await storage.createProject({
        name: dashboardName,
        description: `Dashboard automático con gráficos interactivos generado para datos importados desde: ${url}`,
        status: 'active',
        type: 'import', // Mark as imported from Google Sheets
        createdBy: null
      });

      // Store the imported data linked to the new dashboard project
      const dataImport = await storage.createDataImport({
        fileName: dashboardName,
        fileType: 'csv',
        projectId: dashboardProject.id,
        source: url,
        data: JSON.stringify(parsedData),
        recordsProcessed: parsedData.length,
        recordsSuccess: parsedData.length,
        recordsError: 0,
        status: 'completed',
        importedBy: null,
        serviceProviderId: serviceProviderId
      });

      // Create audit log
      await storage.createAuditLog({
        action: 'import',
        entityType: 'dashboard_creation',
        entityId: dashboardProject.id.toString(),
        userId: 'system',
        details: `Creado dashboard "${dashboardName}" con ${parsedData.length} registros importados desde ${url}`
      });

      // Store the sync URL for real-time updates
      const syncData = {
        url: url,
        dashboardId: dashboardProject.id,
        lastSync: new Date(),
        syncInterval: 10000, // 10 seconds
        isActive: true
      };

      // Start background sync for real-time updates
      setTimeout(() => {
        startRealtimeSync(syncData);
      }, syncData.syncInterval);

      res.json({ 
        success: true, 
        message: `Se creó el dashboard "${dashboardName}" con ${parsedData.length} registros y sincronización en tiempo real activada`,
        data: parsedData.slice(0, 5),
        total: parsedData.length,
        headers,
        importId: dataImport.id,
        dashboardId: dashboardProject.id,
        dashboardName: dashboardName,
        realtimeSync: true,
        syncInterval: '30 segundos'
      });

    } catch (error: any) {
      console.error('Error importing data:', error);
      res.status(500).json({ error: 'Error al importar datos: ' + (error?.message || 'Error desconocido') });
    }
  });

  // Store active sync processes
  const activeSyncs = new Map();

  // Real-time sync function - must be declared before use
  async function startRealtimeSync(syncData: any) {
    const { url, dashboardId, syncInterval } = syncData;
    
    const syncProcess = setInterval(async () => {
      try {
        console.log(`Checking for updates in Google Sheet (Dashboard ID: ${dashboardId})`);
        
        // Convert Google Sheets edit URL to CSV export URL
        let csvUrl = url;
        if (url.includes('/edit')) {
          // Extract the sheet ID from the URL
          const sheetIdMatch = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
          if (sheetIdMatch) {
            const sheetId = sheetIdMatch[1];
            csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
            console.log(`📝 Converted URL to CSV export: ${csvUrl}`);
          }
        }

        // Force reimport every 5 minutes instead of detecting changes
        const now = new Date();
        const currentMinute = now.getMinutes();
        
        // Only reimport on minutes 0, 5, 10, 15, etc. (every 5 minutes)
        if (currentMinute % 5 === 0) {
          console.log(`🔄 Forcing reimport at minute ${currentMinute} for dashboard ${dashboardId}`);
          
          // Skip the comparison and force a fresh import
          // This bypasses any authentication issues by treating it as a new import
        } else {
          console.log(`⏱️ Waiting for next 5-minute interval (current: ${currentMinute})`);
          return;
        }
        
        // Try multiple methods to access the sheet data
        let newData = '';
        let success = false;
        
        // Method 1: Try CSV export with different parameters
        const csvUrls = [
          csvUrl,
          csvUrl + '&gid=0',
          csvUrl + '&single=true&output=csv',
          url.replace('/edit', '/export?format=csv&id=' + url.match(/\/d\/([a-zA-Z0-9-_]+)/)?.[1])
        ];
        
        for (const testUrl of csvUrls) {
          try {
            console.log(`🔄 Trying URL: ${testUrl}`);
            const response = await fetch(testUrl);
            const responseText = await response.text();
            
            // Check if we got valid CSV data
            if (response.ok && !responseText.includes('<HTML>') && !responseText.includes('<!DOCTYPE') && responseText.includes(',')) {
              newData = responseText;
              success = true;
              console.log(`✅ Successfully fetched data from: ${testUrl}`);
              break;
            } else {
              console.log(`❌ Invalid response from: ${testUrl}`);
            }
          } catch (error) {
            console.log(`❌ Error with URL ${testUrl}: ${error}`);
            continue;
          }
        }
        
        if (!success) {
          console.log(`⚠️ All methods failed for dashboard ${dashboardId} - trying fallback`);
          
          // Find the data import to update status
          const dataImports = await storage.getDataImports();
          const currentDataImport = dataImports.find(imp => imp.projectId === dashboardId);
          
          if (currentDataImport) {
            await storage.updateDataImport(currentDataImport.id, {
              status: 'error',
              recordsProcessed: 0,
              recordsSuccess: 0
            });
          }
          return;
        }
        
        console.log(`📊 Valid CSV data received, length: ${newData.length}`);
        
        // Parse new data with better CSV handling
        const lines = newData.trim().split('\n').filter(line => line.trim());
        
        if (lines.length === 0) {
          console.log(`⚠️ No data lines found for dashboard ${dashboardId}`);
          return;
        }
        
        const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
        console.log(`📋 Headers found: ${headers.join(', ')}`);
        
        const parsedData = [];
        
        for (let i = 1; i < lines.length; i++) {
          const line = lines[i].trim();
          if (!line) continue;
          
          // Better CSV parsing with quoted values support
          const values: string[] = [];
          let current = '';
          let inQuotes = false;
          
          for (let j = 0; j < line.length; j++) {
            const char = line[j];
            if (char === '"') {
              inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
              values.push(current.trim().replace(/^"|"$/g, ''));
              current = '';
            } else {
              current += char;
            }
          }
          values.push(current.trim().replace(/^"|"$/g, ''));
          
          if (values.length >= headers.length) {
            const row: any = {};
            headers.forEach((header, index) => {
              row[header] = values[index] || '';
            });
            parsedData.push(row);
          }
        }
        
        console.log(`📊 Parsed ${parsedData.length} rows of data`);

        // Force reimport every 5 minutes - always update regardless of changes
        const dataImports = await storage.getDataImports();
        const currentImport = dataImports.find(imp => imp.projectId === dashboardId);
        
        if (currentImport) {
          console.log(`🔄 Force updating data for dashboard ${dashboardId} (5-minute reimport)`);
          
          // Always update the data, bypassing change detection
          await storage.updateDataImport(currentImport.id, {
            data: JSON.stringify(parsedData),
            recordsProcessed: parsedData.length,
            recordsSuccess: parsedData.length,
            status: 'completed'
          });

          // Create audit log
          await storage.createAuditLog({
            action: 'force_reimport',
            entityType: 'data_import',
            entityId: currentImport.id.toString(),
            userId: 'system',
            details: `Reimportación forzada cada 5 minutos: ${parsedData.length} registros actualizados`
          });

          console.log(`✅ Force reimport completed: ${parsedData.length} records for dashboard ${dashboardId}`);
        } else {
          console.log(`⚠️ No data import found for dashboard ${dashboardId}`);
        }
        
        if (currentImport) {
          const currentData = JSON.parse(currentImport.data || '[]');
          
          // More aggressive change detection
          const lengthChanged = currentData.length !== parsedData.length;
          const contentChanged = JSON.stringify(currentData) !== JSON.stringify(parsedData);
          const hasNewData = parsedData.length > 0;
          
          if (lengthChanged || contentChanged || hasNewData) {
            console.log(`🔄 Data changes detected for dashboard ${dashboardId}. Updating...`);
            console.log(`📊 Records: ${currentData.length} → ${parsedData.length}`);
            
            // Update the data import with new data
            await storage.updateDataImport(currentImport.id, {
              data: JSON.stringify(parsedData),
              recordsProcessed: parsedData.length,
              recordsSuccess: parsedData.length,
              status: 'completed'
            });

            // Create audit log for the update
            await storage.createAuditLog({
              action: 'sync_update',
              entityType: 'dashboard',
              entityId: dashboardId.toString(),
              userId: 'system',
              details: `Dashboard sincronizado automáticamente: ${currentData.length} → ${parsedData.length} registros`
            });

            console.log(`✅ Dashboard ${dashboardId} updated with ${parsedData.length} records`);
          } else {
            console.log(`No changes detected for dashboard ${dashboardId}`);
          }
        } else {
          console.log(`⚠️ No data import found for dashboard ${dashboardId}`);
        }
      } catch (error) {
        console.error(`❌ Error syncing dashboard ${dashboardId}:`, error);
      }
    }, syncInterval);

    // Store the sync process so it can be stopped if needed
    activeSyncs.set(dashboardId, syncProcess);
    
    console.log(`Real-time sync started for dashboard ${dashboardId} (every ${syncInterval/1000} seconds)`);
  }

  // API to get sync status
  app.get('/api/sync-status/:dashboardId', (req, res) => {
    const dashboardId = parseInt(req.params.dashboardId);
    const isActive = activeSyncs.has(dashboardId);
    
    res.json({
      dashboardId,
      syncActive: isActive,
      message: isActive ? 'Sincronización en tiempo real activa' : 'Sin sincronización activa'
    });
  });

  // API to stop sync
  app.post('/api/stop-sync/:dashboardId', (req, res) => {
    const dashboardId = parseInt(req.params.dashboardId);
    
    if (activeSyncs.has(dashboardId)) {
      clearInterval(activeSyncs.get(dashboardId));
      activeSyncs.delete(dashboardId);
      res.json({ success: true, message: 'Sincronización detenida' });
    } else {
      res.json({ success: false, message: 'No hay sincronización activa para este dashboard' });
    }
  });

  // API to test reimport functionality manually
  app.post('/api/test-reimport/:dashboardId', async (req, res) => {
    try {
      const dashboardId = parseInt(req.params.dashboardId);
      
      // Get the data import to find the URL
      const dataImports = await storage.getDataImports();
      const dataImport = dataImports.find(imp => imp.projectId === dashboardId);
      
      if (!dataImport || !dataImport.source) {
        return res.status(404).json({ error: 'Dashboard o URL no encontrado' });
      }
      
      const url = dataImport.source;
      console.log(`🧪 Manual test reimport for dashboard ${dashboardId} from: ${url}`);
      
      // Convert to CSV export URL
      let csvUrl = url;
      if (url.includes('/edit')) {
        const sheetIdMatch = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
        if (sheetIdMatch) {
          const sheetId = sheetIdMatch[1];
          csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
        }
      }
      
      // Try multiple URLs
      const csvUrls = [
        csvUrl,
        csvUrl + '&gid=0',
        csvUrl + '&single=true&output=csv'
      ];
      
      let success = false;
      let result = {};
      
      for (const testUrl of csvUrls) {
        try {
          console.log(`🔄 Testing URL: ${testUrl}`);
          const response = await fetch(testUrl);
          const responseText = await response.text();
          
          if (response.ok && !responseText.includes('<HTML>') && responseText.includes(',')) {
            result = {
              success: true,
              url: testUrl,
              dataLength: responseText.length,
              preview: responseText.substring(0, 200) + '...'
            };
            success = true;
            break;
          }
        } catch (error) {
          continue;
        }
      }
      
      if (!success) {
        result = {
          success: false,
          message: 'Ningún método de acceso funcionó',
          testedUrls: csvUrls
        };
      }
      
      res.json(result);
      
    } catch (error: any) {
      res.status(500).json({ error: 'Error en test de reimportación: ' + error.message });
    }
  });

  // API to create demo data with auto-updating values
  app.post('/api/create-demo-data/:dashboardId', async (req, res) => {
    try {
      const dashboardId = parseInt(req.params.dashboardId);
      
      // Create demo data that changes every minute for demonstration
      const currentMinute = new Date().getMinutes();
      const demoData = [
        { "Provincia": "Santo Domingo", "Conexiones": (250 + currentMinute).toString() },
        { "Provincia": "Santiago", "Conexiones": (180 + (currentMinute * 2)).toString() },
        { "Provincia": "La Vega", "Conexiones": (120 + currentMinute).toString() },
        { "Provincia": "Puerto Plata", "Conexiones": (95 + (currentMinute * 3)).toString() }
      ];
      
      // Find and update the data import
      const dataImports = await storage.getDataImports();
      const dataImport = dataImports.find(imp => imp.projectId === dashboardId);
      
      if (dataImport) {
        await storage.updateDataImport(dataImport.id, {
          data: JSON.stringify(demoData),
          recordsProcessed: demoData.length,
          recordsSuccess: demoData.length,
          status: 'completed'
        });

        // Create audit log
        await storage.createAuditLog({
          action: 'demo_data_update',
          entityType: 'data_import',
          entityId: dataImport.id.toString(),
          userId: 'system',
          details: `Datos de demostración actualizados: ${demoData.length} registros`
        });

        res.json({
          success: true,
          message: `Datos de demostración creados: ${demoData.length} registros`,
          data: demoData
        });
      } else {
        res.status(404).json({ error: 'Dashboard no encontrado' });
      }
    } catch (error: any) {
      res.status(500).json({ error: 'Error creando datos de demostración: ' + error.message });
    }
  });

  // API to import Google Sheet data into an existing form
  app.post('/api/import-sheet-to-form', requireAuth, async (req, res) => {
    try {
      const { sheetId, formId } = req.body;
      const userId = req.session.userId;
      const serviceProviderId = req.session.serviceProviderId;

      if (!sheetId || !formId) {
        return res.status(400).json({ error: 'Sheet ID y Form ID son requeridos' });
      }

      // Get the data imports
      const allDataImports = await storage.getDataImports();
      const sheetImport = allDataImports.find((imp: any) => imp.id === parseInt(sheetId));

      if (!sheetImport || !sheetImport.data) {
        return res.status(404).json({ error: 'Google Sheet no encontrado' });
      }

      // Get the form
      const allForms = await storage.getForms();
      const form = allForms.find((f: any) => f.id === parseInt(formId));

      if (!form) {
        return res.status(404).json({ error: 'Formulario no encontrado' });
      }

      // Parse sheet data
      let sheetData = Array.isArray(sheetImport.data) ? sheetImport.data : JSON.parse(sheetImport.data);

      if (!Array.isArray(sheetData) || sheetData.length === 0) {
        return res.status(400).json({ error: 'El Sheet no contiene datos válidos' });
      }

      // Extract form fields
      const formFields = Array.isArray(form.fields) ? form.fields : JSON.parse(form.fields as string);

      // Pre-import validation: check at least one column matches
      const firstRow = sheetData[0];
      const sheetColumns = Object.keys(firstRow);
      const formFieldLabels = formFields.map((f: any) => f.label);
      const formFieldNames = formFields.map((f: any) => f.name);
      const hasMatchingColumns = sheetColumns.some(col =>
        formFieldLabels.includes(col) || formFieldNames.includes(col)
      );

      if (!hasMatchingColumns) {
        return res.status(400).json({
          error: 'Las columnas del Sheet no coinciden con los campos del formulario',
          sheetColumns,
          formFields: formFieldLabels
        });
      }

      // Import data as submissions
      let submissionsCreated = 0;
      let errors: string[] = [];

      for (let i = 0; i < sheetData.length; i++) {
        const row = sheetData[i];
        try {
          const submissionData: any = {};

          // Map sheet columns to form fields by label or name
          for (const field of formFields) {
            // Try to match by label first, then by normalized name
            const columnValue = row[field.label] || row[field.name];
            if (columnValue !== undefined && columnValue !== null && columnValue !== '') {
              submissionData[field.name] = columnValue;
            }
          }

          // Only create submission if we have some data
          if (Object.keys(submissionData).length > 0) {
            await storage.createFormSubmission({
              formId: form.id,
              data: submissionData,
              validationStatus: 'pending'
            });
            submissionsCreated++;
          }
        } catch (rowError) {
          const errorMsg = `Fila ${i + 1}: ${rowError instanceof Error ? rowError.message : 'Error desconocido'}`;
          console.error('Error importing row:', errorMsg);
          errors.push(errorMsg);
        }
      }

      // Create audit log
      await storage.createAuditLog({
        action: 'import_sheet_data',
        entityType: 'form_submission',
        entityId: form.id.toString(),
        userId: userId || 'system',
        details: `Importados ${submissionsCreated} registros desde Sheet "${sheetImport.fileName}" al formulario "${form.name}"`
      });

      res.json({
        success: true,
        submissionsCreated,
        errors: errors.length > 0 ? errors.slice(0, 5) : [],
        totalErrors: errors.length
      });

    } catch (error: any) {
      console.error('Error importing sheet to form:', error);
      res.status(500).json({ error: 'Error al importar datos: ' + error.message });
    }
  });

  // API to create a new form from Google Sheet and optionally import data
  app.post('/api/create-form-from-sheet', requireAuth, async (req, res) => {
    try {
      const { sheetId, formName, formDescription, importData } = req.body;
      const userId = req.session.userId;
      const serviceProviderId = req.session.serviceProviderId;

      if (!sheetId || !formName) {
        return res.status(400).json({ error: 'Sheet ID y nombre del formulario son requeridos' });
      }

      // Get the data import
      const allDataImports = await storage.getDataImports();
      const sheetImport = allDataImports.find((imp: any) => imp.id === parseInt(sheetId));

      if (!sheetImport || !sheetImport.data) {
        return res.status(404).json({ error: 'Google Sheet no encontrado' });
      }

      // Parse sheet data
      let sheetData = Array.isArray(sheetImport.data) ? sheetImport.data : JSON.parse(sheetImport.data);

      if (!Array.isArray(sheetData) || sheetData.length === 0) {
        return res.status(400).json({ error: 'El Sheet no contiene datos válidos' });
      }

      // Extract columns from first row to create form fields
      const columns = Object.keys(sheetData[0]);
      const fields = columns.map((col, index) => ({
        id: `field_${Date.now()}_${index}`,
        name: col.toLowerCase().replace(/[^a-z0-9]/g, '_'),
        label: col,
        type: 'text',
        required: false,
        options: []
      }));

      // Create the form
      const newForm = await storage.createForm({
        name: formName.trim(),
        description: formDescription?.trim() || `Formulario creado desde Google Sheet: ${sheetImport.fileName}`,
        fields: fields,
        status: 'active'
      });

      let submissionsCreated = 0;
      let errors: string[] = [];

      // Import data if requested
      if (importData) {
        for (let i = 0; i < sheetData.length; i++) {
          const row = sheetData[i];
          try {
            const submissionData: any = {};

            // Map each column to its field
            for (const field of fields) {
              // Find the original column name for this field
              const originalColumn = columns.find(col => 
                col.toLowerCase().replace(/[^a-z0-9]/g, '_') === field.name
              );
              
              if (originalColumn) {
                const columnValue = row[originalColumn];
                if (columnValue !== undefined && columnValue !== null && columnValue !== '') {
                  submissionData[field.name] = columnValue;
                }
              }
            }

            // Only create submission if we have some data
            if (Object.keys(submissionData).length > 0) {
              await storage.createFormSubmission({
                formId: newForm.id,
                data: submissionData,
                validationStatus: 'pending'
              });
              submissionsCreated++;
            }
          } catch (rowError) {
            const errorMsg = `Fila ${i + 1}: ${rowError instanceof Error ? rowError.message : 'Error desconocido'}`;
            console.error('Error importing row:', errorMsg);
            errors.push(errorMsg);
          }
        }
      }

      // Create audit log
      await storage.createAuditLog({
        action: 'create_form_from_sheet',
        entityType: 'form',
        entityId: newForm.id.toString(),
        userId: userId || 'system',
        details: `Formulario "${formName}" creado desde Sheet "${sheetImport.fileName}" con ${fields.length} campos${importData ? ` y ${submissionsCreated} registros importados` : ''}`
      });

      res.json({
        success: true,
        formId: newForm.id,
        formName: newForm.name,
        fieldsCreated: fields.length,
        submissionsCreated,
        errors: errors.length > 0 ? errors.slice(0, 5) : [],
        totalErrors: errors.length
      });

    } catch (error: any) {
      console.error('Error creating form from sheet:', error);
      res.status(500).json({ error: 'Error al crear formulario: ' + error.message });
    }
  });

  // API to force manual sync
  app.post('/api/force-sync/:dashboardId', async (req, res) => {
    try {
      const dashboardId = parseInt(req.params.dashboardId);
      
      // Get the data import to find the URL
      const dataImports = await storage.getDataImports();
      const dataImport = dataImports.find(imp => imp.projectId === dashboardId);
      
      if (!dataImport || !dataImport.source) {
        return res.status(404).json({ error: 'Dashboard o URL no encontrado' });
      }
      
      const url = dataImport.source;
      console.log(`🔧 Manual sync requested for dashboard ${dashboardId} from: ${url}`);
      
      // Fetch data
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const csvData = await response.text();
      console.log(`📊 Manual sync - Response length: ${csvData.length}`);
      
      // Parse CSV
      const lines = csvData.trim().split('\n').filter(line => line.trim());
      const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
      const parsedData = [];
      
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        
        const values: string[] = [];
        let current = '';
        let inQuotes = false;
        
        for (let j = 0; j < line.length; j++) {
          const char = line[j];
          if (char === '"') {
            inQuotes = !inQuotes;
          } else if (char === ',' && !inQuotes) {
            values.push(current.trim().replace(/^"|"$/g, ''));
            current = '';
          } else {
            current += char;
          }
        }
        values.push(current.trim().replace(/^"|"$/g, ''));
        
        if (values.length >= headers.length) {
          const row: any = {};
          headers.forEach((header, index) => {
            row[header] = values[index] || '';
          });
          parsedData.push(row);
        }
      }
      
      // Update the data
      await storage.updateDataImport(dataImport.id, {
        data: JSON.stringify(parsedData),
        recordsProcessed: parsedData.length,
        recordsSuccess: parsedData.length,
        status: 'completed'
      });
      
      console.log(`✅ Manual sync completed: ${parsedData.length} records`);
      
      res.json({
        success: true,
        message: `Sincronización manual completada: ${parsedData.length} registros`,
        recordCount: parsedData.length,
        headers: headers
      });
      
    } catch (error: any) {
      console.error('Error in manual sync:', error);
      res.status(500).json({ error: 'Error en sincronización manual: ' + error.message });
    }
  });

  app.get('/api/imported-data/:id', async (req, res) => {
    try {
      const importId = parseInt(req.params.id);
      const dataImports = await storage.getDataImports();
      const dataImport = dataImports.find(imp => imp.id === importId);
      
      if (!dataImport) {
        return res.status(404).json({ error: 'Importación no encontrada' });
      }

      const data = JSON.parse(dataImport.data || '[]');
      res.json({ 
        data, 
        source: dataImport.source, 
        importedAt: dataImport.importedAt,
        total: data.length 
      });
    } catch (error) {
      console.error('Error fetching imported data:', error);
      res.status(500).json({ error: 'Error al obtener datos importados' });
    }
  });

  // Actualizar título de dashboard
  app.patch('/api/data-imports/:id', async (req, res) => {
    try {
      const importId = parseInt(req.params.id);
      const { fileName } = req.body;
      
      if (!fileName || typeof fileName !== 'string') {
        return res.status(400).json({ error: 'Nombre de archivo es requerido' });
      }

      const updatedImport = await storage.updateDataImport(importId, { fileName });
      
      res.json({ 
        success: true, 
        message: 'Título actualizado correctamente',
        dataImport: updatedImport
      });
    } catch (error) {
      console.error('Error updating data import title:', error);
      res.status(500).json({ error: 'Error al actualizar el título del dashboard' });
    }
  });

  // Eliminar dashboard
  app.delete('/api/data-imports/:id', async (req, res) => {
    try {
      const importId = parseInt(req.params.id);
      
      // Detener sincronización si está activa
      if (activeSyncs.has(importId)) {
        clearInterval(activeSyncs.get(importId));
        activeSyncs.delete(importId);
      }

      // Eliminar el data import
      const dataImports = await storage.getDataImports();
      const dataImport = dataImports.find(imp => imp.id === importId);
      
      if (!dataImport) {
        return res.status(404).json({ error: 'Dashboard no encontrado' });
      }

      // Eliminar el data import usando la función del storage
      try {
        await storage.deleteDataImport(importId);
        console.log('Data import deleted successfully');
      } catch (error) {
        console.error('Error deleting data import:', error);
        return res.status(500).json({ error: 'Error al eliminar el data import' });
      }

      // Eliminar proyecto asociado si existe
      if (dataImport.projectId) {
        try {
          await storage.deleteProject(dataImport.projectId);
        } catch (error) {
          console.log('Project might not exist or already deleted:', error);
        }
      }

      res.json({ 
        success: true, 
        message: 'Dashboard eliminado correctamente'
      });
    } catch (error) {
      console.error('Error deleting dashboard:', error);
      res.status(500).json({ error: 'Error al eliminar el dashboard' });
    }
  });

  // User management endpoints
  app.get("/api/users", async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Enhanced user management routes (MUST BE BEFORE /api/users/:id)
  app.get('/api/users/enhanced', async (req, res) => {
    try {
      // Get all users from the main users table with their service provider assignments
      const users = await storage.getAllUsersWithProviders();
      res.json(users);
    } catch (error) {
      console.error('Get enhanced users error:', error);
      res.status(500).json({
        success: false,
        error: 'Error al obtener usuarios del sistema'
      });
    }
  });

  // User Profile endpoints (MUST BE BEFORE /api/users/:id)
  app.get('/api/users/profile', async (req, res) => {
    try {
      console.log('[DEBUG profile] Session:', {
        userId: req.session.userId,
        isAdmin: req.session.isAdmin,
        serviceProviderId: req.session.serviceProviderId,
        username: req.session.username
      });

      if (!req.session.userId) {
        return res.status(401).json({
          success: false,
          message: 'No autenticado'
        });
      }

      // Check if admin or service provider user
      if (req.session.isAdmin) {
        const user = await storage.getAdminUser(req.session.userId);
        console.log('[DEBUG profile] Admin user found:', !!user);
        if (!user) {
          return res.status(404).json({
            success: false,
            message: 'Usuario no encontrado'
          });
        }
        res.json({
          id: user.id,
          username: user.username,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          lastLogin: user.lastLogin,
          serviceProvider: null
        });
      } else {
        // Get service provider user by ID directly
        const user = await storage.getServiceProviderUser(req.session.userId);
        console.log('[DEBUG profile] Service provider user found:', !!user, 'userId:', req.session.userId);
        if (!user) {
          return res.status(404).json({
            success: false,
            message: 'Usuario no encontrado'
          });
        }
        res.json({
          id: user.id,
          username: user.username,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          lastLogin: user.lastLogin,
          serviceProvider: user.serviceProvider
        });
      }
    } catch (error) {
      console.error('Get profile error:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  });

  app.patch('/api/users/profile', async (req, res) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({
          success: false,
          message: 'No autenticado'
        });
      }

      const { firstName, lastName, email } = req.body;

      if (!email) {
        return res.status(400).json({
          success: false,
          message: 'Email es requerido'
        });
      }

      // Update user based on type
      if (req.session.isAdmin) {
        await db.update(schema.adminUsers)
          .set({ 
            firstName: firstName || null,
            lastName: lastName || null,
            email,
            updatedAt: new Date()
          })
          .where(eq(schema.adminUsers.id, req.session.userId));
      } else {
        await db.update(schema.serviceProviderUsers)
          .set({ 
            firstName: firstName || null,
            lastName: lastName || null,
            email,
            updatedAt: new Date()
          })
          .where(eq(schema.serviceProviderUsers.id, req.session.userId));
      }

      res.json({
        success: true,
        message: 'Perfil actualizado exitosamente'
      });
    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  });

  app.post('/api/users/change-password', async (req, res) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({
          success: false,
          message: 'No autenticado'
        });
      }

      const { currentPassword, newPassword } = req.body;

      if (!currentPassword || !newPassword) {
        return res.status(400).json({
          success: false,
          message: 'Contraseña actual y nueva contraseña son requeridas'
        });
      }

      // Change password based on user type
      let result;
      if (req.session.isAdmin) {
        result = await AuthService.changeAdminPassword(
          req.session.userId,
          currentPassword,
          newPassword
        );
      } else {
        result = await AuthService.changeServiceProviderPassword(
          req.session.userId,
          currentPassword,
          newPassword
        );
      }

      if (result.success) {
        res.json({
          success: true,
          message: 'Contraseña cambiada exitosamente'
        });
      } else {
        res.status(400).json({
          success: false,
          message: result.error
        });
      }
    } catch (error) {
      console.error('Change password error:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  });

  app.post("/api/users", async (req, res) => {
    try {
      const result = insertUserSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ message: "Invalid user data", errors: result.error.errors });
      }
      
      const user = await storage.upsertUser(result.data);
      
      // Send email notification
      try {
        if (user.email) {
          await sendEmail({
            to: user.email,
            subject: `Bienvenido a MEPYD - Cuenta Creada`,
            html: EmailTemplates.userCreated(user, null, { name: "Administrador" })
          });
          console.log("User creation email sent successfully to:", user.email);
        }
      } catch (emailError) {
        console.error("Failed to send user creation email:", emailError);
      }
      
      res.status(201).json(user);
    } catch (error) {
      console.error("Error creating user:", error);
      res.status(500).json({ message: "Failed to create user" });
    }
  });

  app.get("/api/users/:id", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Removed old PUT /api/users/:id route - use PUT /api/users/:userId instead

  app.delete("/api/users/:id", async (req, res) => {
    try {
      await storage.deleteUser(req.params.id);
      res.json({ message: "User deleted successfully" });
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({ message: "Failed to delete user" });
    }
  });

  // Project-User relationship endpoints
  app.get("/api/projects/:id/users", async (req, res) => {
    try {
      const projectId = parseInt(req.params.id);
      const projectUsers = await storage.getProjectUsers(projectId);
      res.json(projectUsers);
    } catch (error) {
      console.error("Error fetching project users:", error);
      res.status(500).json({ message: "Failed to fetch project users" });
    }
  });

  app.post("/api/projects/:id/users", async (req, res) => {
    try {
      const projectId = parseInt(req.params.id);
      const result = insertProjectUserSchema.safeParse({
        ...req.body,
        projectId
      });
      
      if (!result.success) {
        return res.status(400).json({ message: "Invalid assignment data", errors: result.error.errors });
      }
      
      const assignment = await storage.addUserToProject(result.data);
      res.status(201).json(assignment);
    } catch (error) {
      console.error("Error adding user to project:", error);
      res.status(500).json({ message: "Failed to add user to project" });
    }
  });

  app.delete("/api/projects/:projectId/users/:userId", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const userId = req.params.userId;
      
      await storage.removeUserFromProject(projectId, userId);
      res.json({ message: "User removed from project successfully" });
    } catch (error) {
      console.error("Error removing user from project:", error);
      res.status(500).json({ message: "Failed to remove user from project" });
    }
  });

  app.put("/api/projects/:projectId/users/:userId/role", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const userId = req.params.userId;
      const { role } = req.body;
      
      if (!role) {
        return res.status(400).json({ message: "Role is required" });
      }
      
      const updatedAssignment = await storage.updateUserProjectRole(projectId, userId, role);
      res.json(updatedAssignment);
    } catch (error) {
      console.error("Error updating user role:", error);
      res.status(500).json({ message: "Failed to update user role" });
    }
  });

  app.get("/api/users/:id/projects", async (req, res) => {
    try {
      const projects = await storage.getUserProjects(req.params.id);
      res.json(projects);
    } catch (error) {
      console.error("Error fetching user projects:", error);
      res.status(500).json({ message: "Failed to fetch user projects" });
    }
  });

  // Simulate login activity for demo purposes
  app.get("/api/auth/login-activity", async (req, res) => {
    try {
      // Get recent audit logs that represent login activity
      const auditLogs = await storage.getAuditLogs(50);
      
      // Add some simulated login activities if none exist
      if (auditLogs.filter(log => log.action === "login").length === 0) {
        // Create sample login/logout activities
        const sampleActivities = [
          {
            userId: "system",
            action: "login",
            timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
            ipAddress: "192.168.1.100",
            userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
          },
          {
            userId: "system", 
            action: "logout",
            timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000), // 1 hour ago
            ipAddress: "192.168.1.100"
          },
          {
            userId: "system",
            action: "login", 
            timestamp: new Date(Date.now() - 30 * 60 * 1000), // 30 minutes ago
            ipAddress: "192.168.1.100",
            userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
          }
        ];

        // Create audit log entries for these activities
        for (const activity of sampleActivities) {
          await storage.createAuditLog({
            action: activity.action,
            entityType: "user",
            entityId: activity.userId,
            userId: activity.userId,
            details: activity.action === "login" ? "Usuario inició sesión" : "Usuario cerró sesión",
            ipAddress: activity.ipAddress,
            userAgent: activity.userAgent
          });
        }
      }

      const loginActivity = auditLogs.filter(log => 
        log.action === "login" || log.action === "logout"
      );

      res.json(loginActivity);
    } catch (error) {
      console.error("Error fetching login activity:", error);
      res.status(500).json({ message: "Failed to fetch login activity" });
    }
  });

  // Authentication routes
  app.post('/api/auth/login', authLimiter, async (req, res) => {
    try {
      const { username, password, serviceProvider, isAdmin } = req.body;

      if (!username || !password) {
        return res.status(400).json({
          success: false,
          error: 'Usuario y contraseña son requeridos'
        });
      }

      if (isAdmin) {
        const result = await AuthService.authenticateAdmin(username, password);
        if (result.success && result.user) {
          // CRITICAL: Completely clear the session first to prevent contamination
          req.session.userId = undefined;
          req.session.serviceProviderId = undefined;
          req.session.isAdmin = undefined;
          req.session.username = undefined;
          
          // Store in session - admin has NO serviceProviderId
          req.session.userId = result.user.id;
          req.session.isAdmin = true;
          req.session.username = result.user.username;
          // DO NOT SET serviceProviderId for admin users
          
          return res.json({
            success: true,
            user: { ...result.user, isAdmin: true },
            userType: 'admin'
          });
        } else {
          return res.status(401).json({
            success: false,
            error: result.error
          });
        }
      } else {
        if (!serviceProvider) {
          return res.status(400).json({
            success: false,
            error: 'Prestadora de servicio es requerida'
          });
        }

        const result = await AuthService.authenticateServiceProviderUser(
          serviceProvider, 
          username, 
          password
        );
        
        if (result.success && result.user) {
          // Get service provider ID from code
          const [provider] = await db
            .select()
            .from(schema.serviceProviders)
            .where(eq(schema.serviceProviders.code, serviceProvider))
            .limit(1);
          
          // CRITICAL: Completely clear the session first to prevent contamination
          req.session.userId = undefined;
          req.session.serviceProviderId = undefined;
          req.session.isAdmin = undefined;
          req.session.username = undefined;
          
          // Store in session (SERVER-SIDE, SECURE)
          req.session.userId = result.user.id;
          req.session.serviceProviderId = provider?.id;
          req.session.isAdmin = false;
          req.session.username = result.user.username;
          
          return res.json({
            success: true,
            user: { 
              ...result.user, 
              serviceProviderId: provider?.id,
              serviceProviderCode: serviceProvider 
            },
            userType: 'service_provider'
          });
        } else {
          return res.status(401).json({
            success: false,
            error: result.error
          });
        }
      }
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  });

  // Request password reset
  app.post('/api/auth/request-reset', passwordResetLimiter, async (req, res) => {
    try {
      const { username, isAdmin, serviceProvider } = req.body;

      if (!username) {
        return res.status(400).json({
          success: false,
          message: 'Usuario o email es requerido'
        });
      }

      const result = await AuthService.requestPasswordReset(username, isAdmin, serviceProvider);

      if (result.success) {
        res.json({
          success: true,
          message: result.message,
          resetToken: result.resetToken
        });
      } else {
        res.status(404).json({
          success: false,
          message: result.message
        });
      }
    } catch (error) {
      console.error('Request password reset error:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  });

  // Verify reset token
  app.post('/api/auth/verify-reset-token', async (req, res) => {
    try {
      const { token, isAdmin, serviceProvider } = req.body;

      if (!token) {
        return res.status(400).json({
          success: false,
          message: 'Token es requerido'
        });
      }

      const result = await AuthService.verifyResetToken(token, isAdmin, serviceProvider);

      if (result.success) {
        res.json({
          success: true,
          message: result.message,
          username: result.username
        });
      } else {
        res.status(400).json({
          success: false,
          message: result.message
        });
      }
    } catch (error) {
      console.error('Verify reset token error:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  });

  // Reset password
  app.post('/api/auth/reset-password', passwordResetLimiter, async (req, res) => {
    try {
      const { token, newPassword, isAdmin, serviceProvider } = req.body;

      if (!token || !newPassword) {
        return res.status(400).json({
          success: false,
          message: 'Token y nueva contraseña son requeridos'
        });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'La contraseña debe tener al menos 6 caracteres'
        });
      }

      const result = await AuthService.resetPassword(token, newPassword, isAdmin, serviceProvider);

      if (result.success) {
        res.json({
          success: true,
          message: result.message
        });
      } else {
        res.status(400).json({
          success: false,
          message: result.message
        });
      }
    } catch (error) {
      console.error('Reset password error:', error);
      res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
      });
    }
  });

  // Create admin user
  app.post('/api/auth/admin/create', async (req, res) => {
    try {
      const { username, password, email, firstName, lastName, role } = req.body;

      const result = await AuthService.createAdminUser({
        username,
        password,
        email,
        firstName,
        lastName,
        role
      });

      if (result.success) {
        res.json({
          success: true,
          user: result.user
        });
      } else {
        res.status(400).json({
          success: false,
          error: result.error
        });
      }
    } catch (error) {
      console.error('Create admin user error:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  });

  // Create service provider user
  app.post('/api/auth/users/:serviceProvider/create', async (req, res) => {
    try {
      const { serviceProvider } = req.params;
      const { username, password, email, firstName, lastName, role, permissions, createdBy } = req.body;

      const result = await AuthService.createServiceProviderUser({
        serviceProvider,
        username,
        password,
        email,
        firstName,
        lastName,
        role,
        permissions,
        createdBy
      });

      if (result.success) {
        // Send welcome email to new user
        try {
          const serviceProviderData = await storage.getServiceProviders();
          const providerInfo = serviceProviderData.find((sp: any) => sp.code === serviceProvider);
          const creatorUser = await storage.getServiceProviderUser(createdBy);
          
          if (email) {
            await sendEmail({
              to: email,
              subject: `Bienvenido a la Plataforma MEPYD - ${providerInfo?.name || serviceProvider}`,
              html: EmailTemplates.userCreated(
                result.user,
                providerInfo || { name: serviceProvider, code: serviceProvider },
                { name: creatorUser ? `${creatorUser.firstName || ''} ${creatorUser.lastName || ''}`.trim() || creatorUser.username : 'Administrador' }
              )
            });
            console.log(`Welcome email sent to new user: ${email}`);
          }
        } catch (emailError) {
          console.error("Failed to send welcome email:", emailError);
          // Don't fail user creation if email fails
        }

        res.json({
          success: true,
          user: result.user
        });
      } else {
        res.status(400).json({
          success: false,
          error: result.error
        });
      }
    } catch (error) {
      console.error('Create service provider user error:', error);
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
      });
    }
  });

  // Get service provider users (admin only)
  app.get('/api/auth/users/:serviceProvider', async (req, res) => {
    try {
      const { serviceProvider } = req.params;
      const users = await storage.getServiceProviderUsers(serviceProvider);
      res.json(users);
    } catch (error) {
      console.error('Get service provider users error:', error);
      res.status(500).json({
        success: false,
        error: 'Error al obtener usuarios'
      });
    }
  });

  // Get admin users (admin only)
  app.get('/api/auth/admin/users', async (req, res) => {
    try {
      const adminUsers = await storage.getAdminUsers();
      res.json(adminUsers);
    } catch (error) {
      console.error('Get admin users error:', error);
      res.status(500).json({
        success: false,
        error: 'Error al obtener usuarios administrativos'
      });
    }
  });

  // Delete admin user
  app.delete('/api/auth/admin/users/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteAdminUser(id);
      res.json({
        success: true,
        message: 'Usuario administrativo eliminado exitosamente'
      });
    } catch (error) {
      console.error('Delete admin user error:', error);
      res.status(500).json({
        success: false,
        error: 'Error al eliminar usuario administrativo'
      });
    }
  });

  // Delete service provider user
  app.delete('/api/auth/users/:serviceProvider/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteServiceProviderUser(id);
      res.json({
        success: true,
        message: 'Usuario de prestadora eliminado exitosamente'
      });
    } catch (error) {
      console.error('Delete service provider user error:', error);
      res.status(500).json({
        success: false,
        error: 'Error al eliminar usuario de prestadora'
      });
    }
  });


  app.post('/api/users/create-enhanced', async (req, res) => {
    try {
      const { username, password, email, firstName, lastName, role, serviceProviders } = req.body;
      
      // Validate required fields
      if (!username || !password || !email || !serviceProviders || serviceProviders.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Username, password, email and at least one service provider are required'
        });
      }

      // Create user with service provider assignments
      const user = await storage.createUserWithProviders({
        username,
        password,
        email,
        firstName,
        lastName,
        role,
        serviceProviders
      });

      // Send email with credentials to the new user
      try {
        await sendEmail({
          to: email,
          subject: 'Bienvenido al Sistema de Monitoreo Digital - MEPYD',
          html: EmailTemplates.userCredentials(
            username,
            password,
            serviceProviders,
            { firstName, lastName, email }
          )
        });
        console.log(`Credentials email sent to ${email}`);
      } catch (emailError) {
        console.error('Error sending credentials email:', emailError);
        // Don't fail the user creation if email fails
      }

      res.json({
        success: true,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role
        }
      });
    } catch (error) {
      console.error('Create enhanced user error:', error);
      res.status(500).json({
        success: false,
        error: (error as Error).message?.includes('already exists') ? 
          'Ya existe un usuario con ese nombre o email' : 
          'Error al crear el usuario'
      });
    }
  });

  app.put('/api/users/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const { username, password, email, firstName, lastName, role, serviceProviders } = req.body;
      
      console.log('[DEBUG update-user] userId:', userId);
      console.log('[DEBUG update-user] Body:', { username, email, firstName, lastName, role, serviceProviders, hasPassword: !!password });
      
      // Update user with service provider assignments
      const user = await storage.updateUserWithProviders(userId, {
        username,
        ...(password && { password }), // Only update password if provided
        email,
        firstName,
        lastName,
        role,
        serviceProviders
      });

      res.json({
        success: true,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role
        }
      });
    } catch (error) {
      console.error('Update enhanced user error:', error);
      res.status(500).json({
        success: false,
        error: 'Error al actualizar el usuario'
      });
    }
  });

  // Initialize default admin user if none exists
  app.post('/api/auth/init', async (req, res) => {
    try {
      // Check if any admin users exist
      const adminUsers = await storage.getAdminUsers();
      
      if (adminUsers.length === 0) {
        // Create default admin user
        const result = await AuthService.createAdminUser({
          username: 'admin',
          password: 'mepyd2025',
          email: 'admin@mepyd.gob.do',
          firstName: 'Administrador',
          lastName: 'Sistema',
          role: 'system_admin'
        });

        if (result.success) {
          res.json({
            success: true,
            message: 'Usuario administrador inicial creado',
            credentials: {
              username: 'admin',
              password: 'mepyd2025'
            }
          });
        } else {
          res.status(500).json({
            success: false,
            error: result.error
          });
        }
      } else {
        res.json({
          success: true,
          message: 'El sistema ya tiene usuarios administradores configurados'
        });
      }
    } catch (error) {
      console.error('Init auth error:', error);
      res.status(500).json({
        success: false,
        error: 'Error al inicializar el sistema'
      });
    }
  });

  // Service Providers endpoints
  app.get("/api/service-providers", async (req, res) => {
    try {
      const providers = await storage.getServiceProviders();
      res.json(providers);
    } catch (error) {
      console.error("Error fetching service providers:", error);
      res.status(500).json({ message: "Failed to fetch service providers" });
    }
  });

  // Get users for the current service provider
  app.get("/api/service-provider-users", async (req, res) => {
    try {
      const serviceProviderId = req.session.serviceProviderId;
      const isAdmin = req.session.isAdmin;
      const serviceProviderParam = req.query.serviceProviderId as string | undefined;
      
      console.log("[DEBUG service-provider-users] isAdmin:", isAdmin, "serviceProviderId:", serviceProviderId, "param:", serviceProviderParam);
      
      // Allow admins to fetch all users or filter by service provider
      if (isAdmin) {
        let users;
        
        if (serviceProviderParam) {
          // Admin requesting users for a specific service provider
          const providerId = parseInt(serviceProviderParam);
          const [provider] = await db
            .select({ code: schema.serviceProviders.code })
            .from(schema.serviceProviders)
            .where(eq(schema.serviceProviders.id, providerId))
            .limit(1);

          if (!provider) {
            return res.status(404).json({ message: "Service provider not found" });
          }

          users = await db
            .select({
              id: schema.serviceProviderUsers.id,
              username: schema.serviceProviderUsers.username,
              email: schema.serviceProviderUsers.email,
              firstName: schema.serviceProviderUsers.firstName,
              lastName: schema.serviceProviderUsers.lastName,
              role: schema.serviceProviderUsers.role,
              isActive: schema.serviceProviderUsers.isActive,
              serviceProvider: schema.serviceProviderUsers.serviceProvider,
            })
            .from(schema.serviceProviderUsers)
            .where(
              and(
                eq(schema.serviceProviderUsers.serviceProvider, provider.code),
                eq(schema.serviceProviderUsers.isActive, true)
              )
            );
        } else {
          // Admin requesting all users
          users = await db
            .select({
              id: schema.serviceProviderUsers.id,
              username: schema.serviceProviderUsers.username,
              email: schema.serviceProviderUsers.email,
              firstName: schema.serviceProviderUsers.firstName,
              lastName: schema.serviceProviderUsers.lastName,
              role: schema.serviceProviderUsers.role,
              isActive: schema.serviceProviderUsers.isActive,
              serviceProvider: schema.serviceProviderUsers.serviceProvider,
            })
            .from(schema.serviceProviderUsers)
            .where(eq(schema.serviceProviderUsers.isActive, true));
        }

        console.log("[DEBUG service-provider-users] Admin fetched users:", users.length);
        return res.json(users);
      }
      
      // Regular service provider user
      if (!serviceProviderId) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      // Get the service provider code from the ID
      const [provider] = await db
        .select({ code: schema.serviceProviders.code })
        .from(schema.serviceProviders)
        .where(eq(schema.serviceProviders.id, serviceProviderId))
        .limit(1);

      console.log("[DEBUG service-provider-users] provider found:", provider);

      if (!provider) {
        return res.status(404).json({ message: "Service provider not found" });
      }

      // Get all users from this service provider using the CODE, not ID
      const users = await db
        .select({
          id: schema.serviceProviderUsers.id,
          username: schema.serviceProviderUsers.username,
          email: schema.serviceProviderUsers.email,
          firstName: schema.serviceProviderUsers.firstName,
          lastName: schema.serviceProviderUsers.lastName,
          role: schema.serviceProviderUsers.role,
          isActive: schema.serviceProviderUsers.isActive,
          serviceProvider: schema.serviceProviderUsers.serviceProvider,
        })
        .from(schema.serviceProviderUsers)
        .where(
          and(
            eq(schema.serviceProviderUsers.serviceProvider, provider.code),
            eq(schema.serviceProviderUsers.isActive, true)
          )
        );

      console.log("[DEBUG service-provider-users] users found:", users.length);
      res.json(users);
    } catch (error) {
      console.error("Error fetching service provider users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.post("/api/service-providers", async (req, res) => {
    try {
      const result = insertServiceProviderSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ message: "Invalid service provider data", errors: result.error.errors });
      }
      
      const provider = await storage.createServiceProvider(result.data);
      
      // Create audit log
      await storage.createAuditLog({
        action: "create",
        entityType: "service_provider",
        entityId: provider.id.toString(),
        userId: "system",
        details: `Prestadora de servicios creada: ${provider.name}`,
      });

      res.json(provider);
    } catch (error) {
      console.error("Error creating service provider:", error);
      res.status(500).json({ message: "Failed to create service provider" });
    }
  });

  // Water Projects endpoints
  app.get("/api/water-projects", async (req, res) => {
    try {
      // Read from SESSION (server-side, secure)
      const isAdmin = req.session.isAdmin || false;
      const serviceProviderId = req.session.serviceProviderId;
      
      console.log("[DEBUG water-projects] isAdmin:", isAdmin, "serviceProviderId:", serviceProviderId);
      
      let projects: typeof schema.waterProjects.$inferSelect[];
      if (isAdmin) {
        // Admin sees ALL projects
        console.log("[DEBUG water-projects] Fetching ALL projects for admin");
        projects = await storage.getWaterProjects();
        console.log("[DEBUG water-projects] Found", projects.length, "projects");
      } else if (serviceProviderId) {
        // Regular users: filter by their service provider from SESSION and exclude archived
        console.log("[DEBUG water-projects] Fetching projects for serviceProviderId:", serviceProviderId);
        projects = await db
          .select()
          .from(schema.waterProjects)
          .where(and(
            eq(schema.waterProjects.serviceProviderId, serviceProviderId),
            eq(schema.waterProjects.archived, false)
          ));
        console.log("[DEBUG water-projects] Found", projects.length, "projects");
      } else {
        // No session: return empty
        console.log("[DEBUG water-projects] No session, returning empty");
        projects = [];
      }
      
      res.json(projects);
    } catch (error) {
      console.error("Error fetching water projects:", error);
      res.status(500).json({ message: "Failed to fetch water projects" });
    }
  });

  app.get("/api/water-projects/archived", async (req, res) => {
    try {
      const isAdmin = req.session.isAdmin || false;
      const serviceProviderId = req.session.serviceProviderId;
      
      let projects: typeof schema.waterProjects.$inferSelect[];
      if (isAdmin) {
        // Admin sees ALL archived projects
        projects = await db
          .select()
          .from(schema.waterProjects)
          .where(eq(schema.waterProjects.archived, true))
          .orderBy(desc(schema.waterProjects.archivedAt));
      } else if (serviceProviderId) {
        // Regular users: filter by their service provider and archived
        projects = await db
          .select()
          .from(schema.waterProjects)
          .where(and(
            eq(schema.waterProjects.serviceProviderId, serviceProviderId),
            eq(schema.waterProjects.archived, true)
          ))
          .orderBy(desc(schema.waterProjects.archivedAt));
      } else {
        projects = [];
      }
      
      res.json(projects);
    } catch (error) {
      console.error("Error fetching archived water projects:", error);
      res.status(500).json({ message: "Failed to fetch archived water projects" });
    }
  });

  app.post("/api/water-projects", requireAuth, async (req, res) => {
    try {
      console.log("Received water project data:", req.body);
      
      // Get serviceProviderId from session for non-admin users
      const serviceProviderId = req.session.serviceProviderId || req.body.serviceProviderId;
      
      // Add createdBy field and convert dates properly
      const projectData = {
        ...req.body,
        serviceProviderId, // Use session serviceProviderId
        createdBy: req.body.createdBy || 1, // Default to admin user ID 1
        startDate: req.body.startDate ? new Date(req.body.startDate) : null,
        endDate: req.body.endDate ? new Date(req.body.endDate) : null,
      };
      
      const result = insertWaterProjectSchema.safeParse(projectData);
      if (!result.success) {
        console.log("Validation errors:", result.error.errors);
        return res.status(400).json({ message: "Invalid water project data", errors: result.error.errors });
      }
      
      const project = await storage.createWaterProject(result.data);
      
      // Automatically assign the creator to the project team
      if (req.session.userId) {
        try {
          await storage.createWaterProjectUser({
            projectId: project.id,
            userId: req.session.userId,
            role: 'leader',
            assignedBy: req.session.userId,
            isActive: true
          });
          console.log(`Creator (user ${req.session.userId}) automatically assigned to project ${project.id}`);
        } catch (assignError) {
          console.error("Failed to assign creator to project:", assignError);
        }
      }
      
      // Send system message to project board
      await sendSystemMessage(
        project.id,
        `🎉 Proyecto "${project.name}" creado exitosamente. Presupuesto inicial: ${parseFloat(project.initialBudget || '0').toLocaleString('es-DO')} DOP`
      );
      
      // Create audit log
      try {
        await storage.createAuditLog({
          action: "create",
          entityType: "water_project",
          entityId: project.id.toString(),
          userId: req.session.userId?.toString() || null,
          serviceProviderId: project.serviceProviderId,
          details: `Proyecto de agua creado: ${project.name}`,
        });
      } catch (auditError) {
        console.error("Failed to create audit log:", auditError);
        // Don't fail the request if audit log fails
      }

      // Send email notification to project administrator
      try {
        if (project.administratorId) {
          const administrator = await storage.getServiceProviderUser(project.administratorId);
          
          if (administrator && administrator.email) {
            const serviceProvider = await storage.getServiceProvider(project.serviceProviderId);
            const projectWithProvider = { ...project, serviceProviderName: serviceProvider?.name };
            const administratorName = `${administrator.firstName || ''} ${administrator.lastName || ''}`.trim() || administrator.username;
            
            await sendEmail({
              to: administrator.email,
              subject: `Nuevo Proyecto de Agua Asignado: ${project.name}`,
              html: EmailTemplates.waterProjectCreated(projectWithProvider, { name: administratorName })
            });
            console.log(`Project creation email sent to administrator: ${administrator.email}`);
          } else {
            console.log("Administrator has no email address, skipping notification");
          }
        } else {
          console.log("No administrator assigned to project, skipping email notification");
        }
      } catch (emailError) {
        console.error("Failed to send project creation email:", emailError);
      }

      res.json(project);
    } catch (error) {
      console.error("Error creating water project:", error);
      res.status(500).json({ message: "Failed to create water project" });
    }
  });

  app.delete("/api/water-projects/:id", requireAuth, async (req, res) => {
    try {
      const projectId = parseInt(req.params.id);
      if (isNaN(projectId)) {
        return res.status(400).json({ message: "Invalid project ID" });
      }

      const success = await storage.deleteWaterProject(projectId);
      if (!success) {
        return res.status(404).json({ message: "Project not found" });
      }

      // Create audit log
      try {
        await storage.createAuditLog({
          action: "delete",
          entityType: "water_project",
          entityId: projectId.toString(),
          userId: req.session.userId?.toString() || null,
          details: `Proyecto de agua eliminado: ID ${projectId}`,
        });
      } catch (auditError) {
        console.error("Failed to create audit log:", auditError);
        // Don't fail the request if audit log fails
      }

      res.json({ message: "Project deleted successfully" });
    } catch (error) {
      console.error("Error deleting water project:", error);
      res.status(500).json({ message: "Failed to delete water project" });
    }
  });

  app.patch("/api/water-projects/:id/archive", requireAuth, async (req, res) => {
    try {
      const projectId = parseInt(req.params.id);
      if (isNaN(projectId)) {
        return res.status(400).json({ message: "Invalid project ID" });
      }

      const userId = req.session.userId || 1;
      const project = await storage.archiveWaterProject(projectId, userId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      // Create audit log
      await storage.createAuditLog({
        action: "archive",
        entityType: "water_project",
        entityId: projectId.toString(),
        userId: "system",
        details: `Proyecto de agua archivado: ${project.name}`,
      });

      res.json({ message: "Project archived successfully", project });
    } catch (error) {
      console.error("Error archiving water project:", error);
      res.status(500).json({ message: "Failed to archive water project" });
    }
  });

  app.patch("/api/water-projects/:id/restore", requireAuth, async (req, res) => {
    try {
      const projectId = parseInt(req.params.id);
      if (isNaN(projectId)) {
        return res.status(400).json({ message: "Invalid project ID" });
      }

      const project = await storage.restoreWaterProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      // Create audit log
      await storage.createAuditLog({
        action: "restore",
        entityType: "water_project",
        entityId: projectId.toString(),
        userId: "system",
        details: `Proyecto de agua restaurado: ${project.name}`,
      });

      res.json({ message: "Project restored successfully", project });
    } catch (error) {
      console.error("Error restoring water project:", error);
      res.status(500).json({ message: "Failed to restore water project" });
    }
  });

  app.get("/api/water-projects/:id", requireAuth, checkResourceAccess('waterProject'), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const project = await storage.getWaterProject(id);
      if (!project) {
        return res.status(404).json({ message: "Water project not found" });
      }
      res.json(project);
    } catch (error) {
      console.error("Error fetching water project:", error);
      res.status(500).json({ message: "Failed to fetch water project" });
    }
  });

  app.put("/api/water-projects/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const result = updateWaterProjectSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ message: "Invalid water project data", errors: result.error.errors });
      }
      
      const project = await storage.updateWaterProject(id, result.data);
      
      // Send system message for important changes
      const statusEmoji: Record<string, string> = {
        planning: '📋',
        active: '🚀',
        completed: '✅',
        suspended: '⏸️'
      };
      
      if (result.data.status) {
        const emoji = statusEmoji[result.data.status] || '📊';
        await sendSystemMessage(
          id,
          `${emoji} Estado del proyecto cambiado a: ${result.data.status}`
        );
      }
      
      if (result.data.initialBudget) {
        await sendSystemMessage(
          id,
          `💵 Presupuesto del proyecto actualizado a ${parseFloat(result.data.initialBudget as string).toLocaleString()} ${project.currency || 'DOP'}`
        );
      }
      
      // Create audit log
      await storage.createAuditLog({
        action: "update",
        entityType: "water_project",
        entityId: project.id.toString(),
        userId: "system",
        details: `Proyecto de agua actualizado: ${project.name}`,
      });

      // Send email notification to team
      try {
        const changedFields = Object.keys(result.data).map(field => {
          const fieldNames: Record<string, string> = {
            name: 'Nombre del proyecto',
            description: 'Descripción',
            initialBudget: 'Presupuesto',
            startDate: 'Fecha de inicio',
            endDate: 'Fecha de fin',
            estimatedDuration: 'Duración',
            status: 'Estado',
            locations: 'Ubicación',
            priority: 'Prioridad'
          };
          return fieldNames[field] || field;
        });
        
        const teamMembers = await db
          .select({
            email: schema.serviceProviderUsers.email,
          })
          .from(schema.waterProjectUsers)
          .innerJoin(
            schema.serviceProviderUsers,
            eq(schema.waterProjectUsers.userId, schema.serviceProviderUsers.id)
          )
          .where(
            and(
              eq(schema.waterProjectUsers.projectId, id),
              eq(schema.waterProjectUsers.isActive, true)
            )
          );
        
        const emailList = teamMembers.map(m => m.email).filter(Boolean);
        
        if (emailList.length > 0) {
          await sendEmail({
            to: emailList,
            subject: `Proyecto Actualizado: ${project.name}`,
            html: EmailTemplates.waterProjectUpdated(project, { name: "Equipo del Proyecto" }, changedFields)
          });
          console.log(`Project update email sent to ${emailList.length} team members`);
        }
      } catch (emailError) {
        console.error("Failed to send project update email:", emailError);
      }

      res.json(project);
    } catch (error) {
      console.error("Error updating water project:", error);
      res.status(500).json({ message: "Failed to update water project" });
    }
  });


  // Add team member to project
  app.post("/api/water-projects/:projectId/users", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const { userId, role } = req.body;
      
      if (!userId || !role) {
        return res.status(400).json({ message: "userId and role are required" });
      }

      const assignment = await storage.createWaterProjectUser({
        projectId,
        userId,
        role,
        assignedBy: req.session.userId || null,
        isActive: true
      });

      // Get user info for system message
      const assignedUser = await storage.getServiceProviderUser(userId);
      const userName = assignedUser ? `${assignedUser.firstName || ''} ${assignedUser.lastName || ''}`.trim() || assignedUser.username : `Usuario #${userId}`;
      
      // Send system message to project board
      await sendSystemMessage(
        projectId,
        `👤 ${userName} ha sido asignado al proyecto como ${role}`
      );

      // Create audit log
      await storage.createAuditLog({
        action: "create",
        entityType: "water_project_user",
        entityId: assignment.id.toString(),
        userId: "system",
        details: `Usuario ${userId} agregado al proyecto ${projectId} con rol ${role}`,
      });

      res.json(assignment);
    } catch (error) {
      console.error("Error adding team member:", error);
      res.status(500).json({ message: "Failed to add team member" });
    }
  });

  // Get team members for a project
  app.get("/api/water-projects/:projectId/team", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      
      // Get project team assignments with user details using JOIN
      const teamMembers = await db
        .select({
          id: schema.waterProjectUsers.id,
          projectId: schema.waterProjectUsers.projectId,
          userId: schema.waterProjectUsers.userId,
          role: schema.waterProjectUsers.role,
          assignedAt: schema.waterProjectUsers.assignedAt,
          isActive: schema.waterProjectUsers.isActive,
          // User details
          firstName: schema.serviceProviderUsers.firstName,
          lastName: schema.serviceProviderUsers.lastName,
          email: schema.serviceProviderUsers.email,
          username: schema.serviceProviderUsers.username,
          userRole: schema.serviceProviderUsers.role,
        })
        .from(schema.waterProjectUsers)
        .innerJoin(
          schema.serviceProviderUsers,
          eq(schema.waterProjectUsers.userId, schema.serviceProviderUsers.id)
        )
        .where(
          and(
            eq(schema.waterProjectUsers.projectId, projectId),
            eq(schema.waterProjectUsers.isActive, true)
          )
        );

      // Transform the data to include full name
      const formattedTeamMembers = teamMembers.map(member => ({
        ...member,
        name: `${member.firstName || ''} ${member.lastName || ''}`.trim() || member.username,
        department: member.role, // Use role as department for now
      }));

      res.json(formattedTeamMembers);
    } catch (error) {
      console.error("Error fetching project team members:", error);
      res.status(500).json({ message: "Failed to fetch project team members" });
    }
  });

  // Water Project Indicators endpoints
  app.get("/api/water-projects/:projectId/indicators", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const indicators = await storage.getWaterProjectIndicators(projectId);
      res.json(indicators);
    } catch (error) {
      console.error("Error fetching water project indicators:", error);
      res.status(500).json({ message: "Failed to fetch water project indicators" });
    }
  });

  app.post("/api/water-projects/:projectId/indicators", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      console.log("Creating indicator with data:", JSON.stringify({ ...req.body, projectId }, null, 2));
      
      const result = insertWaterProjectIndicatorSchema.safeParse({
        ...req.body,
        projectId
      });
      if (!result.success) {
        console.log("Validation errors:", JSON.stringify(result.error.errors, null, 2));
        return res.status(400).json({ message: "Invalid indicator data", errors: result.error.errors });
      }
      
      const indicator = await storage.createWaterProjectIndicator(result.data);
      
      // Send system message to project board
      await sendSystemMessage(
        projectId,
        `📊 Nuevo indicador creado: "${indicator.name}" - Tipo: ${indicator.type}`
      );
      
      // Send email notification to project team
      try {
        const teamMembers = await db
          .select({
            email: schema.serviceProviderUsers.email,
          })
          .from(schema.waterProjectUsers)
          .innerJoin(
            schema.serviceProviderUsers,
            eq(schema.waterProjectUsers.userId, schema.serviceProviderUsers.id)
          )
          .where(
            and(
              eq(schema.waterProjectUsers.projectId, projectId),
              eq(schema.waterProjectUsers.isActive, true)
            )
          );
        
        const emailList = teamMembers.map(m => m.email).filter(Boolean);
        
        if (emailList.length > 0) {
          const project = await storage.getWaterProject(projectId);
          await sendEmail({
            to: emailList,
            subject: `Nuevo Indicador: ${indicator.name}`,
            html: `
              <h2>Nuevo Indicador Creado</h2>
              <p>Se ha creado un nuevo indicador en el proyecto "${project?.name}":</p>
              <ul>
                <li><strong>Nombre:</strong> ${indicator.name}</li>
                <li><strong>Tipo:</strong> ${indicator.type}</li>
                <li><strong>Unidad:</strong> ${indicator.unit || 'N/A'}</li>
              </ul>
            `
          });
          console.log(`Indicator creation email sent to ${emailList.length} team members`);
        }
      } catch (emailError) {
        console.error("Failed to send indicator creation email:", emailError);
      }
      
      // Create audit log
      await storage.createAuditLog({
        action: "create",
        entityType: "water_project_indicator",
        entityId: indicator.id.toString(),
        userId: "system",
        details: `Indicador creado: ${indicator.name} para proyecto ${projectId}`,
      });

      res.json(indicator);
    } catch (error) {
      console.error("Error creating water project indicator:", error);
      res.status(500).json({ message: "Failed to create water project indicator" });
    }
  });

  // Get a single indicator by ID
  app.get("/api/water-projects/indicators/:indicatorId", async (req, res) => {
    try {
      const indicatorId = parseInt(req.params.indicatorId);
      
      // We need to find the indicator across all projects
      // This is a simple approach - in production you might want a dedicated method
      const allProjects = await storage.getWaterProjects();
      let foundIndicator = null;
      
      for (const project of allProjects) {
        const indicators = await storage.getWaterProjectIndicators(project.id);
        const indicator = indicators.find((ind: any) => ind.id === indicatorId);
        if (indicator) {
          foundIndicator = { ...indicator, projectId: project.id };
          break;
        }
      }
      
      if (!foundIndicator) {
        return res.status(404).json({ message: "Indicator not found" });
      }
      
      res.json(foundIndicator);
    } catch (error) {
      console.error("Error fetching indicator:", error);
      res.status(500).json({ message: "Failed to fetch indicator" });
    }
  });

  // Update indicator (mainly for currentValue updates)
  app.put("/api/water-projects/:projectId/indicators/:indicatorId", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const indicatorId = parseInt(req.params.indicatorId);
      
      // Get the current indicator to validate
      const currentIndicator = await storage.getWaterProjectIndicators(projectId);
      const indicator = currentIndicator.find((ind: any) => ind.id === indicatorId);
      
      if (!indicator) {
        return res.status(404).json({ message: "Indicator not found" });
      }
      
      // Update only the currentValue (for now)
      const updatedIndicator = await storage.updateWaterProjectIndicator(indicatorId, {
        currentValue: req.body.currentValue || indicator.currentValue
      });
      
      // Send system message to project board
      await sendSystemMessage(
        projectId,
        `📊 Indicador actualizado: "${indicator.name}" - Valor actual: ${req.body.currentValue || indicator.currentValue} ${indicator.unit || ''}`
      );
      
      // Create audit log
      await storage.createAuditLog({
        action: "update",
        entityType: "water_project_indicator",
        entityId: indicatorId.toString(),
        userId: "system",
        details: `Valor actual del indicador actualizado a: ${req.body.currentValue}`,
      });

      res.json(updatedIndicator);
    } catch (error) {
      console.error("Error updating water project indicator:", error);
      res.status(500).json({ message: "Failed to update water project indicator" });
    }
  });

  // Endpoint para crear enunciados de validación automáticamente
  app.post("/api/water-projects/:projectId/indicators/:indicatorId/validation-statements", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const indicatorId = parseInt(req.params.indicatorId);
      const { statements } = req.body;
      
      if (!Array.isArray(statements)) {
        return res.status(400).json({ message: "Statements must be an array" });
      }
      
      const createdStatements = [];
      for (const statementData of statements) {
        const result = insertIndicatorValidationStatementSchema.safeParse(statementData);
        if (!result.success) {
          console.log("Validation errors for statement:", JSON.stringify(result.error.errors, null, 2));
          continue;
        }
        
        const statement = await storage.createIndicatorValidationStatement(result.data);
        createdStatements.push(statement);
      }
      
      // Create audit log
      await storage.createAuditLog({
        action: "create",
        entityType: "validation_statements",
        entityId: indicatorId.toString(),
        userId: "system",
        details: `${createdStatements.length} enunciados de validación creados para indicador ${indicatorId}`,
      });

      res.json({ created: createdStatements.length, statements: createdStatements });
    } catch (error) {
      console.error("Error creating validation statements:", error);
      res.status(500).json({ message: "Failed to create validation statements" });
    }
  });

  app.delete("/api/water-projects/:projectId/indicators/:indicatorId", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const indicatorId = parseInt(req.params.indicatorId);
      
      await storage.deleteWaterProjectIndicator(indicatorId);
      
      // Create audit log
      await storage.createAuditLog({
        action: "delete",
        entityType: "water_project_indicator",
        entityId: indicatorId.toString(),
        userId: "system",
        details: `Indicador eliminado del proyecto ${projectId}`,
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting water project indicator:", error);
      res.status(500).json({ message: "Failed to delete water project indicator" });
    }
  });

  // === VALIDATION STATEMENTS ENDPOINTS ===

  // Get validation statements for an indicator
  app.get("/api/indicators/:indicatorId/validation-statements", async (req, res) => {
    try {
      const indicatorId = parseInt(req.params.indicatorId);
      const statements = await storage.getIndicatorValidationStatements(indicatorId);
      res.json(statements);
    } catch (error) {
      console.error("Error fetching validation statements:", error);
      res.status(500).json({ message: "Failed to fetch validation statements" });
    }
  });

  // Create validation statement for an indicator
  app.post("/api/indicators/:indicatorId/validation-statements", async (req, res) => {
    try {
      const indicatorId = parseInt(req.params.indicatorId);
      
      const result = insertIndicatorValidationStatementSchema.safeParse({
        ...req.body,
        indicatorId
      });
      if (!result.success) {
        return res.status(400).json({ message: "Invalid validation statement data", errors: result.error.errors });
      }
      
      const statement = await storage.createIndicatorValidationStatement(result.data);
      
      // Create audit log
      await storage.createAuditLog({
        action: "create",
        entityType: "indicator_validation_statement",
        entityId: statement.id.toString(),
        userId: "system",
        details: `Enunciado de validación creado para indicador ${indicatorId}`,
      });

      res.json(statement);
    } catch (error) {
      console.error("Error creating validation statement:", error);
      res.status(500).json({ message: "Failed to create validation statement" });
    }
  });

  // Update validation statement completion status
  app.patch("/api/indicators/:indicatorId/validation-statements/:statementId", async (req, res) => {
    try {
      const statementId = parseInt(req.params.statementId);
      const indicatorId = parseInt(req.params.indicatorId);
      
      const updateData = {
        ...req.body,
        completedAt: req.body.isCompleted ? new Date() : null,
        completedBy: req.body.isCompleted ? req.body.completedBy : null,
      };
      
      const statement = await storage.updateIndicatorValidationStatement(statementId, updateData);
      
      // Get indicator to access projectId
      const indicator = await db.select()
        .from(schema.waterProjectIndicators)
        .where(eq(schema.waterProjectIndicators.id, indicatorId))
        .limit(1);
      
      if (indicator && indicator.length > 0 && req.body.isCompleted) {
        // Send system message only if completed
        await sendSystemMessage(
          indicator[0].projectId,
          `✅ Enunciado de validación completado para indicador "${indicator[0].name}": ${statement.statement}`
        );
      }
      
      // Create audit log
      await storage.createAuditLog({
        action: "update",
        entityType: "indicator_validation_statement",
        entityId: statementId.toString(),
        userId: "system",
        details: `Enunciado ${req.body.isCompleted ? 'completado' : 'marcado como pendiente'} para indicador ${indicatorId}`,
      });

      res.json(statement);
    } catch (error) {
      console.error("Error updating validation statement:", error);
      res.status(500).json({ message: "Failed to update validation statement" });
    }
  });

  // Update validation statement by ID only (simpler endpoint)
  app.put("/api/indicator-validation-statements/:statementId", async (req, res) => {
    try {
      const statementId = parseInt(req.params.statementId);
      
      const updateData = {
        ...req.body,
        completedAt: req.body.isCompleted ? new Date() : null,
      };
      
      const statement = await storage.updateIndicatorValidationStatement(statementId, updateData);
      
      // Create audit log
      await storage.createAuditLog({
        action: "update",
        entityType: "indicator_validation_statement",
        entityId: statementId.toString(),
        userId: "system",
        details: `Enunciado ${req.body.isCompleted ? 'completado' : 'marcado como pendiente'}`,
      });

      res.json(statement);
    } catch (error) {
      console.error("Error updating validation statement:", error);
      res.status(500).json({ message: "Failed to update validation statement" });
    }
  });

  // Delete validation statement
  app.delete("/api/indicators/:indicatorId/validation-statements/:statementId", async (req, res) => {
    try {
      const statementId = parseInt(req.params.statementId);
      const indicatorId = parseInt(req.params.indicatorId);
      
      await storage.deleteIndicatorValidationStatement(statementId);
      
      // Create audit log
      await storage.createAuditLog({
        action: "delete",
        entityType: "indicator_validation_statement",
        entityId: statementId.toString(),
        userId: "system",
        details: `Enunciado de validación eliminado del indicador ${indicatorId}`,
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting validation statement:", error);
      res.status(500).json({ message: "Failed to delete validation statement" });
    }
  });

  // === QUANTITATIVE VALUES ENDPOINTS ===

  // Get quantitative values for an indicator
  app.get("/api/indicators/:indicatorId/quantitative-values", async (req, res) => {
    try {
      const indicatorId = parseInt(req.params.indicatorId);
      const values = await storage.getIndicatorQuantitativeValues(indicatorId);
      res.json(values);
    } catch (error) {
      console.error("Error fetching quantitative values:", error);
      res.status(500).json({ message: "Failed to fetch quantitative values" });
    }
  });

  // Create quantitative value for an indicator
  app.post("/api/indicators/:indicatorId/quantitative-values", async (req, res) => {
    try {
      const indicatorId = parseInt(req.params.indicatorId);
      
      const result = insertIndicatorQuantitativeValueSchema.safeParse({
        ...req.body,
        indicatorId,
        measurementDate: new Date(req.body.measurementDate || new Date())
      });
      if (!result.success) {
        return res.status(400).json({ message: "Invalid quantitative value data", errors: result.error.errors });
      }
      
      const value = await storage.createIndicatorQuantitativeValue(result.data);
      
      // Create audit log
      await storage.createAuditLog({
        action: "create",
        entityType: "indicator_quantitative_value",
        entityId: value.id.toString(),
        userId: "system",
        details: `Valor cuantitativo agregado: ${value.value} para indicador ${indicatorId}`,
      });

      res.json(value);
    } catch (error) {
      console.error("Error creating quantitative value:", error);
      res.status(500).json({ message: "Failed to create quantitative value" });
    }
  });

  // Update quantitative value
  app.patch("/api/indicators/:indicatorId/quantitative-values/:valueId", async (req, res) => {
    try {
      const valueId = parseInt(req.params.valueId);
      const indicatorId = parseInt(req.params.indicatorId);
      
      const updateData = {
        ...req.body,
        verifiedAt: req.body.verifiedBy ? new Date() : null,
      };
      
      const value = await storage.updateIndicatorQuantitativeValue(valueId, updateData);
      
      // Get indicator to access projectId and name
      const indicator = await db.select()
        .from(schema.waterProjectIndicators)
        .where(eq(schema.waterProjectIndicators.id, indicatorId))
        .limit(1);
      
      if (indicator && indicator.length > 0 && req.body.verifiedBy) {
        // Send system message when value is verified
        await sendSystemMessage(
          indicator[0].projectId,
          `🔍 Valor cuantitativo verificado para indicador "${indicator[0].name}": ${value.value} ${indicator[0].unit || ''}`
        );
      }
      
      // Create audit log
      await storage.createAuditLog({
        action: "update",
        entityType: "indicator_quantitative_value",
        entityId: valueId.toString(),
        userId: "system",
        details: `Valor cuantitativo actualizado para indicador ${indicatorId}`,
      });

      res.json(value);
    } catch (error) {
      console.error("Error updating quantitative value:", error);
      res.status(500).json({ message: "Failed to update quantitative value" });
    }
  });

  // Delete quantitative value
  app.delete("/api/indicators/:indicatorId/quantitative-values/:valueId", async (req, res) => {
    try {
      const valueId = parseInt(req.params.valueId);
      const indicatorId = parseInt(req.params.indicatorId);
      
      await storage.deleteIndicatorQuantitativeValue(valueId);
      
      // Create audit log
      await storage.createAuditLog({
        action: "delete",
        entityType: "indicator_quantitative_value",
        entityId: valueId.toString(),
        userId: "system",
        details: `Valor cuantitativo eliminado del indicador ${indicatorId}`,
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting quantitative value:", error);
      res.status(500).json({ message: "Failed to delete quantitative value" });
    }
  });

  // Project Expenses endpoints
  app.get("/api/water-projects/:projectId/expenses", requireAuth, async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const expenses = await storage.getProjectExpenses(projectId);
      
      // Enhance expenses with requester names
      const enhancedExpenses = await Promise.all(expenses.map(async (expense: any) => {
        const requester = await storage.getServiceProviderUser(expense.requestedBy);
        let requestedByName = 'Usuario desconocido';
        
        if (requester) {
          // Try to build full name from firstName and lastName
          const fullName = `${requester.firstName || ''} ${requester.lastName || ''}`.trim();
          
          if (fullName) {
            // Has firstName or lastName
            requestedByName = fullName;
          } else if (requester.firstName) {
            // Only firstName available
            requestedByName = requester.firstName;
          } else {
            // Fallback to username
            requestedByName = requester.username;
          }
        }
        
        return {
          ...expense,
          requestedByName
        };
      }));
      
      console.log('📋 Enhanced expenses sample:', enhancedExpenses.length > 0 ? JSON.stringify(enhancedExpenses[0], null, 2) : 'No expenses');
      res.json(enhancedExpenses);
    } catch (error) {
      console.error("Error fetching project expenses:", error);
      res.status(500).json({ message: "Failed to fetch project expenses" });
    }
  });

  app.post("/api/water-projects/:projectId/expenses", requireAuth, async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      console.log('💰 Creating expense with data:', JSON.stringify(req.body, null, 2));
      
      const result = insertProjectExpenseSchema.safeParse({
        ...req.body,
        projectId
      });
      if (!result.success) {
        console.error('❌ Expense validation errors:', JSON.stringify(result.error.errors, null, 2));
        return res.status(400).json({ message: "Invalid expense data", errors: result.error.errors });
      }
      
      console.log('✅ Expense validation passed, creating...', JSON.stringify(result.data, null, 2));
      
      // Get project to check available budget
      const project = await storage.getWaterProject(projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      const expenseAmount = parseFloat(result.data.amount);
      
      // Calculate total of approved expenses
      const approvedExpenses = await storage.getProjectExpenses(projectId);
      const totalApprovedExpenses = approvedExpenses
        .filter(e => e.status === "approved")
        .reduce((sum, e) => sum + parseFloat(e.amount), 0);
      
      const availableBudget = parseFloat(project.initialBudget || '0') - totalApprovedExpenses;
      
      // Validate that expense doesn't exceed available budget
      if (expenseAmount > availableBudget) {
        return res.status(400).json({ 
          message: `El gasto de ${expenseAmount.toLocaleString()} ${project.currency} excede el presupuesto disponible de ${availableBudget.toLocaleString()} ${project.currency}`,
          availableBudget: availableBudget,
          requestedAmount: expenseAmount
        });
      }
      
      const expense = await storage.createProjectExpense(result.data);
      
      // Send public system message to project board
      await sendSystemMessage(
        projectId,
        `💰 Nuevo gasto solicitado: "${expense.description}" - ${parseFloat(expense.amount).toLocaleString()} ${project.currency} (Pendiente de aprobación)`
      );
      
      // Get project administrator and general administrators for notifications
      const projectAdmin = project.administratorId ? await storage.getServiceProviderUser(project.administratorId) : null;
      const allAdminUsers = await storage.getAdminUsers();
      const generalAdmins = allAdminUsers.filter(admin => admin.role === "super_admin" || admin.role === "system_admin");
      
      // Send email notifications
      const recipients = [];
      if (projectAdmin?.email) recipients.push(projectAdmin.email);
      generalAdmins.forEach(admin => {
        if (admin.email) recipients.push(admin.email);
      });
      
      if (recipients.length > 0) {
        try {
          for (const email of recipients) {
            await sendEmail({
              to: email,
              subject: `Nuevo Gasto Pendiente de Aprobación - ${project.name}`,
              html: `
                <!DOCTYPE html>
                <html>
                <head>
                  <meta charset="utf-8">
                  <title>Nuevo Gasto Pendiente</title>
                </head>
                <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
                  <h1 style="color: #2563eb; border-bottom: 3px solid #2563eb; padding-bottom: 10px;">Nuevo Gasto Pendiente de Aprobación</h1>
                  
                  <p>Se ha registrado un nuevo gasto que requiere tu aprobación en el proyecto <strong>${project.name}</strong>.</p>
                  
                  <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <h3 style="color: #1f2937; margin-top: 0;">💰 Detalles del Gasto</h3>
                    <p><strong>Descripción:</strong> ${expense.description}</p>
                    <p><strong>Monto:</strong> ${parseFloat(expense.amount).toLocaleString()} ${project.currency}</p>
                    <p><strong>Categoría:</strong> ${expense.category}</p>
                    <p><strong>Fecha:</strong> ${new Date(expense.expenseDate).toLocaleDateString()}</p>
                    ${expense.supportingDocument ? '<p><strong>Documento adjunto:</strong> Sí</p>' : ''}
                  </div>
                  
                  <p>Por favor, revisa este gasto en la plataforma y apruébalo o recházalo según corresponda.</p>
                  
                  <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0;">
                    <p style="margin: 0;"><strong>⚠️ Acción requerida:</strong> Este gasto está pendiente de aprobación.</p>
                  </div>
                  
                  <p>Saludos,<br>Sistema de Gestión de Proyectos de Agua</p>
                </body>
                </html>
              `
            });
          }
        } catch (emailError) {
          console.error("Error sending expense notification emails:", emailError);
        }
      }
      
      // Create internal message to user who registered the expense
      try {
        const requester = await storage.getServiceProviderUser(expense.requestedBy);
        await storage.createMessage({
          waterProjectId: projectId,
          senderId: 1, // System message
          senderName: "Sistema",
          recipientId: expense.requestedBy,
          recipientName: requester ? `${requester.firstName || ''} ${requester.lastName || ''}`.trim() || requester.username : null,
          content: `Tu gasto de ${parseFloat(expense.amount).toLocaleString()} ${project.currency} para "${expense.description}" ha sido registrado y está pendiente de aprobación por el administrador del proyecto.`,
          isPublic: false,
        });
      } catch (messageError) {
        console.error("Error creating internal message:", messageError);
      }
      
      // Create audit log
      await storage.createAuditLog({
        action: "create",
        entityType: "project_expense",
        entityId: expense.id.toString(),
        userId: "system",
        details: `Gasto registrado: ${expense.description} - ${expense.amount} ${expense.currency}`,
      });

      res.json(expense);
    } catch (error) {
      console.error("Error creating project expense:", error);
      res.status(500).json({ message: "Failed to create project expense" });
    }
  });

  // Approve/Reject expense endpoint
  app.patch("/api/water-projects/:projectId/expenses/:expenseId", requireAuth, async (req, res) => {
    try {
      const isAdmin = req.session.isAdmin;
      
      // Verify user is an administrator
      if (!isAdmin) {
        return res.status(403).json({ message: "Access denied. Admin privileges required." });
      }
      
      const expenseId = parseInt(req.params.expenseId);
      const { status } = req.body;
      
      if (!["approved", "rejected"].includes(status)) {
        return res.status(400).json({ message: "Invalid status. Must be 'approved' or 'rejected'" });
      }
      
      // Get the expense
      const expense = await storage.getProjectExpense(expenseId);
      if (!expense) {
        return res.status(404).json({ message: "Expense not found" });
      }
      
      // If approving, verify budget and update
      if (status === "approved") {
        // Get project to check available budget
        const project = await storage.getWaterProject(expense.projectId);
        if (!project) {
          return res.status(404).json({ message: "Project not found" });
        }
        
        const expenseAmount = parseFloat(expense.amount);
        
        // Calculate total of approved expenses (excluding this one)
        const approvedExpenses = await storage.getProjectExpenses(expense.projectId);
        const totalApprovedExpenses = approvedExpenses
          .filter(e => e.status === "approved" && e.id !== expenseId)
          .reduce((sum, e) => sum + parseFloat(e.amount), 0);
        
        const availableBudget = parseFloat(project.initialBudget || '0') - totalApprovedExpenses;
        
        // Validate that expense doesn't exceed available budget
        if (expenseAmount > availableBudget) {
          return res.status(400).json({ 
            message: `El gasto de ${expenseAmount.toLocaleString()} ${project.currency} excede el presupuesto disponible de ${availableBudget.toLocaleString()} ${project.currency}`,
            availableBudget: availableBudget,
            requestedAmount: expenseAmount
          });
        }
        
        // Update project budget
        await storage.updateProjectBudget(expense.projectId, expenseAmount);
      }
      
      // Update expense status
      await storage.updateProjectExpenseStatus(expenseId, status);
      
      // Get project details for notifications
      const project = await storage.getWaterProject(expense.projectId);
      
      // Send internal message to user who registered the expense
      if (project) {
        try {
          const requester = await storage.getServiceProviderUser(expense.requestedBy);
          await storage.createMessage({
            waterProjectId: expense.projectId,
            senderId: 1, // System message
            senderName: "Sistema",
            recipientId: expense.requestedBy,
            recipientName: requester ? `${requester.firstName || ''} ${requester.lastName || ''}`.trim() || requester.username : null,
            content: `Tu gasto de ${parseFloat(expense.amount).toLocaleString()} ${project.currency} para "${expense.description}" ha sido ${status === "approved" ? "aprobado" : "rechazado"}.`,
            isPublic: false,
          });
          
          // Send public system message to project board
          const statusEmoji = status === "approved" ? "✅" : "❌";
          const statusText = status === "approved" ? "aprobado" : "rechazado";
          await sendSystemMessage(
            expense.projectId,
            `${statusEmoji} Gasto ${statusText}: "${expense.description}" - ${parseFloat(expense.amount).toLocaleString()} ${project.currency}`
          );
        } catch (messageError) {
          console.error("Error creating internal message:", messageError);
        }
      }
      
      // Create audit log
      await storage.createAuditLog({
        action: "update",
        entityType: "project_expense",
        entityId: expenseId.toString(),
        userId: "system",
        details: `Gasto ${status === "approved" ? "aprobado" : "rechazado"}: ${expense.description}`,
      });
      
      res.json({ success: true, status });
    } catch (error) {
      console.error("Error updating expense status:", error);
      res.status(500).json({ message: "Failed to update expense status" });
    }
  });

  // Get ALL pending expenses from ALL projects (for admin panel)
  app.get("/api/expenses/pending", requireAuth, async (req, res) => {
    try {
      const isAdmin = req.session.isAdmin;
      
      // Verify user is an administrator
      if (!isAdmin) {
        return res.status(403).json({ message: "Access denied. Admin privileges required." });
      }
      
      // Fetch all pending expenses with project and user information
      const pendingExpenses = await db
        .select({
          id: schema.projectExpenses.id,
          projectId: schema.projectExpenses.projectId,
          projectName: schema.waterProjects.name,
          description: schema.projectExpenses.description,
          amount: schema.projectExpenses.amount,
          currency: schema.projectExpenses.currency,
          category: schema.projectExpenses.category,
          status: schema.projectExpenses.status,
          requestedBy: schema.projectExpenses.requestedBy,
          requestedByName: schema.serviceProviderUsers.username,
          expenseDate: schema.projectExpenses.expenseDate,
          supportingDocument: schema.projectExpenses.supportingDocument,
          createdAt: schema.projectExpenses.createdAt,
        })
        .from(schema.projectExpenses)
        .leftJoin(schema.waterProjects, eq(schema.projectExpenses.projectId, schema.waterProjects.id))
        .leftJoin(schema.serviceProviderUsers, eq(schema.projectExpenses.requestedBy, schema.serviceProviderUsers.id))
        .where(eq(schema.projectExpenses.status, "pending"))
        .orderBy(desc(schema.projectExpenses.createdAt));
      
      res.json(pendingExpenses);
    } catch (error) {
      console.error("Error fetching pending expenses:", error);
      res.status(500).json({ message: "Failed to fetch pending expenses" });
    }
  });

  // Project Timeline Tasks endpoints
  app.get("/api/water-projects/:projectId/timeline-tasks", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const tasks = await storage.getProjectTimelineTasks(projectId);
      res.json(tasks);
    } catch (error) {
      console.error("Error fetching project timeline tasks:", error);
      res.status(500).json({ message: "Failed to fetch project timeline tasks" });
    }
  });

  app.post("/api/water-projects/:projectId/timeline-tasks", async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      console.log('📝 Creating timeline task with data:', JSON.stringify(req.body, null, 2));
      
      const result = insertProjectTimelineTaskSchema.safeParse({
        ...req.body,
        projectId
      });
      if (!result.success) {
        console.error('❌ Validation errors:', JSON.stringify(result.error.errors, null, 2));
        return res.status(400).json({ message: "Invalid timeline task data", errors: result.error.errors });
      }
      
      const task = await storage.createProjectTimelineTask(result.data);
      
      // Get project details for email
      const project = await storage.getWaterProject(projectId);
      
      // Send system message to project message board
      try {
        await storage.createMessage({
          waterProjectId: projectId,
          senderId: 0, // System message
          senderName: "Sistema",
          content: `📋 **Nueva Tarea Creada**\n\n**Título:** ${task.name}\n**Responsable:** ${task.responsibleName || 'No asignado'}\n**Prioridad:** ${task.priority || 'Media'}\n**Fecha Inicio:** ${task.startDate ? new Date(task.startDate).toLocaleDateString('es-DO') : 'No definida'}\n**Fecha Vencimiento:** ${task.endDate ? new Date(task.endDate).toLocaleDateString('es-DO') : 'No definida'}${task.description ? `\n\n${task.description}` : ''}`,
          isPublic: true,
        });
      } catch (msgError) {
        console.error("Error creating system message for task:", msgError);
      }
      
      // Send email notification to responsible if email is provided
      if (task.responsibleEmail && project) {
        try {
          await sendEmail({
            to: task.responsibleEmail,
            subject: `Nueva Tarea Asignada: ${task.name}`,
            html: `
              <!DOCTYPE html>
              <html>
              <head>
                <meta charset="utf-8">
                <title>Nueva Tarea Asignada</title>
              </head>
              <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
                <h1 style="color: #2563eb; border-bottom: 3px solid #2563eb; padding-bottom: 10px;">Nueva Tarea Asignada en ${project.name}</h1>
                
                <h2>Te han asignado una nueva tarea</h2>
                
                <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
                  <h3 style="color: #1f2937; margin-top: 0;">📋 Detalles de la Tarea</h3>
                  
                  <p><strong>Título:</strong> ${task.name}</p>
                  ${task.description ? `<p><strong>Descripción:</strong> ${task.description}</p>` : ''}
                  ${task.responsibleName ? `<p><strong>Responsable:</strong> ${task.responsibleName}</p>` : ''}
                  <p><strong>Prioridad:</strong> ${task.priority || 'Media'}</p>
                  <p><strong>Categoría:</strong> ${task.category || 'Actividad'}</p>
                  ${task.estimatedHours ? `<p><strong>Horas Estimadas:</strong> ${task.estimatedHours} horas</p>` : ''}
                  
                  <p><strong>📅 Fecha de Inicio:</strong> ${task.startDate ? new Date(task.startDate).toLocaleDateString('es-DO', { year: 'numeric', month: 'long', day: 'numeric' }) : 'No definida'}</p>
                  <p><strong>⏰ Fecha de Vencimiento:</strong> ${task.endDate ? new Date(task.endDate).toLocaleDateString('es-DO', { year: 'numeric', month: 'long', day: 'numeric' }) : 'No definida'}</p>
                </div>
                
                <div style="background-color: #eff6ff; padding: 15px; border-left: 4px solid #3b82f6; margin: 20px 0;">
                  <p style="margin: 0;"><strong>Proyecto:</strong> ${project.name}</p>
                  ${project.description ? `<p style="margin: 10px 0 0 0;">${project.description}</p>` : ''}
                </div>
                
                <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
                  Esta notificación fue enviada automáticamente desde el Sistema MEPYD de Gestión de Proyectos de Agua.
                </p>
              </body>
              </html>
            `
          });
          console.log(`📧 Email enviado a ${task.responsibleEmail} para la tarea: ${task.name}`);
        } catch (emailError) {
          console.error("Error al enviar email de notificación de tarea:", emailError);
          // No fallar la creación de la tarea si el email falla
        }
      }
      
      // Create audit log - use "system" since user might be in service_provider_users table
      await storage.createAuditLog({
        action: "create",
        entityType: "project_timeline_task",
        entityId: task.id.toString(),
        userId: "system",
        details: `Tarea de cronograma creada: ${task.name}${task.responsibleEmail ? ` - Notificación enviada a ${task.responsibleEmail}` : ''}`,
      });

      res.json(task);
    } catch (error) {
      console.error("Error creating project timeline task:", error);
      res.status(500).json({ message: "Failed to create project timeline task" });
    }
  });

  // Project Evidence endpoints
  app.get("/api/water-projects/:projectId/evidence", requireAuth, async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const evidence = await storage.getProjectEvidence(projectId);
      res.json(evidence);
    } catch (error) {
      console.error("Error fetching project evidence:", error);
      res.status(500).json({ message: "Failed to fetch project evidence" });
    }
  });

  app.post("/api/water-projects/:projectId/evidence", requireAuth, async (req, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      
      // Validate file size if file is being uploaded
      if (req.body.fileUrl || req.body.fileData) {
        const fileSize = req.body.fileSize || 0;
        const fileName = req.body.fileName || 'evidence file';
        const validation = validateFileSize(fileSize, FILE_SIZE_LIMITS.EXPENSE_EVIDENCE, fileName);
        if (!validation.valid) {
          return res.status(400).json({ message: validation.error });
        }
      }
      
      const result = insertProjectEvidenceSchema.safeParse({
        ...req.body,
        projectId,
        uploadedBy: req.session.userId || 1 // Use authenticated user ID
      });
      if (!result.success) {
        return res.status(400).json({ message: "Invalid evidence data", errors: result.error.errors });
      }
      
      const evidence = await storage.createProjectEvidence(result.data);
      
      // Create audit log
      await storage.createAuditLog({
        action: "create",
        entityType: "project_evidence",
        entityId: evidence.id.toString(),
        userId: "system",
        details: `Evidencia cargada: ${evidence.title}`,
      });

      res.json(evidence);
    } catch (error) {
      console.error("Error creating project evidence:", error);
      res.status(500).json({ message: "Failed to create project evidence" });
    }
  });

  // === MAPS ENDPOINTS ===

  // Get all maps
  app.get("/api/maps", requireAuth, async (req, res) => {
    try {
      const waterProjectId = req.query.waterProjectId ? parseInt(req.query.waterProjectId as string) : undefined;
      const isAdmin = req.session.isAdmin || false;
      const serviceProviderId = req.session.serviceProviderId;
      
      // SECURITY: For non-admin users, waterProjectId is REQUIRED
      if (!isAdmin && !waterProjectId) {
        return res.status(400).json({ message: "waterProjectId is required" });
      }
      
      let maps;
      if (isAdmin) {
        // Admin: optionally filter by waterProjectId
        if (waterProjectId) {
          maps = await db
            .select()
            .from(schema.maps)
            .where(eq(schema.maps.waterProjectId, waterProjectId));
        } else {
          maps = await storage.getMaps();
        }
      } else if (serviceProviderId) {
        // Regular users: filter by service provider AND waterProjectId (required)
        maps = await db
          .select()
          .from(schema.maps)
          .where(
            and(
              eq(schema.maps.serviceProviderId, serviceProviderId),
              eq(schema.maps.waterProjectId, waterProjectId)
            )
          );
      } else {
        return res.status(403).json({ message: "Unauthorized" });
      }
      
      res.json(maps);
    } catch (error) {
      console.error("Error fetching maps:", error);
      res.status(500).json({ message: "Failed to fetch maps" });
    }
  });

  // Get a specific map
  app.get("/api/maps/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const map = await storage.getMap(id);
      if (!map) {
        return res.status(404).json({ message: "Map not found" });
      }
      res.json(map);
    } catch (error) {
      console.error("Error fetching map:", error);
      res.status(500).json({ message: "Failed to fetch map" });
    }
  });

  // Create a new map
  app.post("/api/maps", async (req, res) => {
    try {
      console.log("[DEBUG] Creating map with data:", JSON.stringify(req.body, null, 2));
      const result = insertMapSchema.safeParse({
        ...req.body,
        createdBy: req.session.userId || 1
      });
      if (!result.success) {
        console.error("[ERROR] Map validation failed:", JSON.stringify(result.error.errors, null, 2));
        return res.status(400).json({ message: "Invalid map data", errors: result.error.errors });
      }
      
      const map = await storage.createMap(result.data);
      
      await storage.createAuditLog({
        action: "create",
        entityType: "map",
        entityId: map.id.toString(),
        userId: "system",
        details: `Mapa creado: ${map.name}`,
      });

      res.json(map);
    } catch (error) {
      console.error("Error creating map:", error);
      res.status(500).json({ message: "Failed to create map" });
    }
  });

  // Update a map
  app.put("/api/maps/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const map = await storage.updateMap(id, req.body);
      
      await storage.createAuditLog({
        action: "update",
        entityType: "map",
        entityId: id.toString(),
        userId: "system",
        details: `Mapa actualizado: ${map.name}`,
      });

      res.json(map);
    } catch (error) {
      console.error("Error updating map:", error);
      res.status(500).json({ message: "Failed to update map" });
    }
  });

  // Delete a map
  app.delete("/api/maps/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteMap(id);
      
      await storage.createAuditLog({
        action: "delete",
        entityType: "map",
        entityId: id.toString(),
        userId: "system",
        details: `Mapa eliminado`,
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting map:", error);
      res.status(500).json({ message: "Failed to delete map" });
    }
  });

  // === GEOJSON LAYERS ENDPOINTS ===

  // Get all GeoJSON layers
  app.get("/api/geojson-layers", requireAuth, async (req, res) => {
    try {
      const activeProjectId = req.query.activeProjectId ? parseInt(req.query.activeProjectId as string) : undefined;
      // Read from SESSION
      const isAdmin = req.session.isAdmin || false;
      const serviceProviderId = req.session.serviceProviderId;
      
      let layers: typeof schema.geojsonLayers.$inferSelect[];
      if (isAdmin) {
        // Admin sees ALL layers
        if (activeProjectId) {
          layers = await db
            .select()
            .from(schema.geojsonLayers)
            .where(eq(schema.geojsonLayers.waterProjectId, activeProjectId));
        } else {
          layers = await storage.getGeojsonLayers();
        }
      } else if (serviceProviderId) {
        // Regular users: must filter by service provider from SESSION
        const conditions = [
          eq(schema.geojsonLayers.serviceProviderId, serviceProviderId)
        ];
        
        if (activeProjectId) {
          conditions.push(eq(schema.geojsonLayers.waterProjectId, activeProjectId));
        }
        
        layers = await db
          .select()
          .from(schema.geojsonLayers)
          .where(and(...conditions));
      } else {
        // No session: return empty
        layers = [];
      }
      
      res.json(layers);
    } catch (error) {
      console.error("Error fetching GeoJSON layers:", error);
      res.status(500).json({ message: "Failed to fetch GeoJSON layers" });
    }
  });

  // Get a specific GeoJSON layer
  app.get("/api/geojson-layers/:id", requireAuth, checkResourceAccess('geojsonLayer'), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const layer = await storage.getGeojsonLayer(id);
      if (!layer) {
        return res.status(404).json({ message: "GeoJSON layer not found" });
      }
      res.json(layer);
    } catch (error) {
      console.error("Error fetching GeoJSON layer:", error);
      res.status(500).json({ message: "Failed to fetch GeoJSON layer" });
    }
  });

  // Create a new GeoJSON layer
  app.post("/api/geojson-layers", requireAuth, async (req, res) => {
    try {
      // Force serviceProviderId from session to prevent tenant spoofing
      const serviceProviderId = req.session.serviceProviderId;
      if (!serviceProviderId && !req.session.isAdmin) {
        return res.status(403).json({ message: "No service provider ID in session" });
      }

      const result = insertGeojsonLayerSchema.safeParse({
        ...req.body,
        serviceProviderId: req.session.isAdmin ? req.body.serviceProviderId : serviceProviderId,
        createdBy: req.session.userId || 1
      });
      if (!result.success) {
        return res.status(400).json({ message: "Invalid GeoJSON layer data", errors: result.error.errors });
      }
      
      const layer = await storage.createGeojsonLayer(result.data);
      
      // Create audit log
      await storage.createAuditLog({
        action: "create",
        entityType: "geojson_layer",
        entityId: layer.id.toString(),
        userId: "system",
        details: `Capa GeoJSON creada: ${layer.name}`,
      });

      res.json(layer);
    } catch (error) {
      console.error("Error creating GeoJSON layer:", error);
      res.status(500).json({ message: "Failed to create GeoJSON layer" });
    }
  });

  // Update a GeoJSON layer
  app.put("/api/geojson-layers/:id", requireAuth, checkResourceAccess('geojsonLayer'), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const layer = await storage.updateGeojsonLayer(id, req.body);
      
      // Create audit log
      await storage.createAuditLog({
        action: "update",
        entityType: "geojson_layer",
        entityId: id.toString(),
        userId: "system",
        details: `Capa GeoJSON actualizada: ${layer.name}`,
      });

      res.json(layer);
    } catch (error) {
      console.error("Error updating GeoJSON layer:", error);
      res.status(500).json({ message: "Failed to update GeoJSON layer" });
    }
  });

  // Delete a GeoJSON layer
  app.delete("/api/geojson-layers/:id", requireAuth, checkResourceAccess('geojsonLayer'), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteGeojsonLayer(id);
      
      // Create audit log
      await storage.createAuditLog({
        action: "delete",
        entityType: "geojson_layer",
        entityId: id.toString(),
        userId: "system",
        details: `Capa GeoJSON eliminada`,
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting GeoJSON layer:", error);
      res.status(500).json({ message: "Failed to delete GeoJSON layer" });
    }
  });

  // === DATAWRAPPER API ENDPOINTS ===

  // Get all maps from Datawrapper API
  app.get("/api/datawrapper/maps", async (req, res) => {
    try {
      const apiKey = process.env.DATAWRAPPER_API_KEY;
      if (!apiKey) {
        return res.status(400).json({ 
          message: "Datawrapper API key not configured. Please add DATAWRAPPER_API_KEY to your environment." 
        });
      }

      // Fetch charts from Datawrapper API
      const response = await fetch('https://api.datawrapper.de/v3/charts', {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Datawrapper API error: ${response.status}`);
      }

      const data = await response.json();
      
      // Filter for maps only and format the response
      const maps = data.list
        .filter((chart: any) => chart.type === 'd3-maps-choropleth' || chart.type === 'locator-map' || chart.type === 'symbol-map')
        .map((chart: any) => ({
          id: chart.id,
          title: chart.title,
          description: chart.metadata?.describe?.intro || '',
          chartUrl: `https://datawrapper.dwcdn.net/${chart.id}/`,
          embedCode: chart.embed_code || '',
          type: chart.type === 'd3-maps-choropleth' ? 'choropleth' : 
                chart.type === 'locator-map' ? 'locator' : 'symbol',
          status: chart.publicUrl ? 'published' : 'draft',
          createdAt: chart.createdAt,
          updatedAt: chart.lastModifiedAt
        }));

      res.json(maps);
    } catch (error) {
      console.error("Error fetching Datawrapper maps:", error);
      res.status(500).json({ message: "Failed to fetch maps from Datawrapper API" });
    }
  });

  // Create a new map via Datawrapper API
  app.post("/api/datawrapper/maps", async (req, res) => {
    try {
      const { title, description, type, region, dataUrl } = req.body;
      
      const apiKey = process.env.DATAWRAPPER_API_KEY;
      if (!apiKey) {
        return res.status(400).json({ 
          message: "Datawrapper API key not configured. Please add DATAWRAPPER_API_KEY to your environment." 
        });
      }

      // Map our types to Datawrapper chart types
      const datawrapperType = type === 'choropleth' ? 'd3-maps-choropleth' : 
                             type === 'locator' ? 'locator-map' : 'symbol-map';

      // Create chart via Datawrapper API
      const createResponse = await fetch('https://api.datawrapper.de/v3/charts', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title: title,
          type: datawrapperType,
          metadata: {
            describe: {
              intro: description || ''
            }
          }
        })
      });

      if (!createResponse.ok) {
        const errorData = await createResponse.text();
        throw new Error(`Datawrapper API error: ${createResponse.status} - ${errorData}`);
      }

      const chart = await createResponse.json();

      // If dataUrl is provided, upload data
      if (dataUrl) {
        try {
          const dataResponse = await fetch(dataUrl);
          const csvData = await dataResponse.text();
          
          // Upload data to the chart
          await fetch(`https://api.datawrapper.de/v3/charts/${chart.id}/data`, {
            method: 'PUT',
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'text/csv'
            },
            body: csvData
          });
        } catch (dataError) {
          console.warn("Failed to upload data from URL:", dataError);
        }
      }

      // Format response
      const newMap = {
        id: chart.id,
        title: chart.title,
        description: description || "",
        type,
        region,
        dataUrl,
        chartUrl: `https://datawrapper.dwcdn.net/${chart.id}/`,
        embedCode: chart.embed_code || '',
        status: 'draft',
        createdAt: chart.createdAt,
        updatedAt: chart.lastModifiedAt
      };

      // Create audit log
      await storage.createAuditLog({
        action: "create",
        entityType: "datawrapper_map",
        entityId: chart.id,
        userId: "system",
        details: `Mapa Datawrapper creado: ${title}`,
      });

      res.json(newMap);
    } catch (error) {
      console.error("Error creating Datawrapper map:", error);
      res.status(500).json({ message: "Failed to create map via Datawrapper API" });
    }
  });

  // Delete a map from Datawrapper
  app.delete("/api/datawrapper/maps/:mapId", async (req, res) => {
    try {
      const mapId = req.params.mapId;
      
      const apiKey = process.env.DATAWRAPPER_API_KEY;
      if (!apiKey) {
        return res.status(400).json({ 
          message: "Datawrapper API key not configured." 
        });
      }

      // Delete chart via Datawrapper API
      const deleteResponse = await fetch(`https://api.datawrapper.de/v3/charts/${mapId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      });

      if (!deleteResponse.ok) {
        throw new Error(`Datawrapper API error: ${deleteResponse.status}`);
      }
      
      // Create audit log
      await storage.createAuditLog({
        action: "delete",
        entityType: "datawrapper_map",
        entityId: mapId,
        userId: "system",
        details: `Mapa Datawrapper eliminado: ${mapId}`,
      });

      res.json({ success: true, message: "Map deleted successfully" });
    } catch (error) {
      console.error("Error deleting Datawrapper map:", error);
      res.status(500).json({ message: "Failed to delete map from Datawrapper API" });
    }
  });

  // Get map details from Datawrapper
  app.get("/api/datawrapper/maps/:mapId", async (req, res) => {
    try {
      const mapId = req.params.mapId;
      
      const apiKey = process.env.DATAWRAPPER_API_KEY;
      if (!apiKey) {
        return res.status(400).json({ 
          message: "Datawrapper API key not configured." 
        });
      }

      // Fetch chart details from Datawrapper API
      const response = await fetch(`https://api.datawrapper.de/v3/charts/${mapId}`, {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Datawrapper API error: ${response.status}`);
      }

      const chart = await response.json();

      // Fetch embed code
      const embedResponse = await fetch(`https://api.datawrapper.de/v3/charts/${mapId}/embed-codes`, {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      });

      let embedCode = '';
      if (embedResponse.ok) {
        const embedData = await embedResponse.json();
        embedCode = embedData.responsive || '';
      }

      // Format response
      const mapDetails = {
        id: chart.id,
        title: chart.title,
        description: chart.metadata?.describe?.intro || '',
        chartUrl: `https://datawrapper.dwcdn.net/${chart.id}/`,
        embedCode: embedCode,
        type: chart.type === 'd3-maps-choropleth' ? 'choropleth' : 
              chart.type === 'locator-map' ? 'locator' : 'symbol',
        status: chart.publicUrl ? 'published' : 'draft',
        createdAt: chart.createdAt,
        updatedAt: chart.lastModifiedAt
      };

      res.json(mapDetails);
    } catch (error) {
      console.error("Error fetching Datawrapper map:", error);
      res.status(500).json({ message: "Failed to fetch map details from Datawrapper API" });
    }
  });

  // KoboToolbox Integration endpoints
  app.get("/api/kobo/test-connection", async (req, res) => {
    try {
      const { KoboToolboxService } = await import('./kobo-service');
      const result = await KoboToolboxService.testConnection();
      res.json(result);
    } catch (error) {
      console.error("Error testing Kobo connection:", error);
      res.status(500).json({ 
        success: false,
        message: "Error al probar conexión con KoboToolbox" 
      });
    }
  });

  app.get("/api/kobo/forms", async (req, res) => {
    try {
      const { KoboToolboxService } = await import('./kobo-service');
      const forms = await KoboToolboxService.listForms();
      res.json(forms);
    } catch (error) {
      console.error("Error listing Kobo forms:", error);
      res.status(500).json({ message: "Error al listar formularios de KoboToolbox" });
    }
  });

  app.get("/api/kobo/forms/:assetId", async (req, res) => {
    try {
      const { KoboToolboxService } = await import('./kobo-service');
      const form = await KoboToolboxService.getFormDetails(req.params.assetId);
      res.json(form);
    } catch (error) {
      console.error("Error getting Kobo form details:", error);
      res.status(500).json({ message: "Error al obtener detalles del formulario" });
    }
  });

  app.post("/api/kobo/import-form", async (req, res) => {
    try {
      const { assetId, waterProjectId } = req.body;
      const serviceProviderId = req.session.serviceProviderId;
      const userId = req.session.userId;

      if (!serviceProviderId) {
        return res.status(403).json({ message: "No autorizado - debe pertenecer a una prestadora" });
      }

      const { KoboToolboxService } = await import('./kobo-service');
      
      // Get form details from Kobo
      const koboAsset = await KoboToolboxService.getFormDetails(assetId);
      
      // Check if form already exists
      const existingKoboForm = await db
        .select()
        .from(schema.koboForms)
        .where(eq(schema.koboForms.koboAssetId, assetId))
        .limit(1);

      let koboFormId: number;
      let systemFormId: number;
      let isNewImport = true;

      if (existingKoboForm.length > 0) {
        koboFormId = existingKoboForm[0].id;
        
        // Check if mapping already exists FOR THIS SPECIFIC PROJECT
        const existingMapping = await db
          .select()
          .from(schema.koboFormMappings)
          .where(
            and(
              eq(schema.koboFormMappings.koboFormId, koboFormId),
              waterProjectId ? eq(schema.koboFormMappings.waterProjectId, waterProjectId) : isNull(schema.koboFormMappings.waterProjectId)
            )
          )
          .limit(1);

        if (existingMapping.length > 0) {
          return res.status(400).json({ 
            message: "Este formulario ya ha sido importado para este proyecto",
            koboFormId,
            systemFormId: existingMapping[0].systemFormId
          });
        }
        
        isNewImport = false;
      } else {
        // Create kobo_forms record
        const koboFormData = KoboToolboxService.convertKoboAssetToForm(
          koboAsset,
          serviceProviderId,
          userId
        );

        const [newKoboForm] = await db
          .insert(schema.koboForms)
          .values(koboFormData)
          .returning();
        
        koboFormId = newKoboForm.id;
      }

      // Convert Kobo fields to system fields
      const systemFields = KoboToolboxService.convertKoboFieldsToSystemFields(koboAsset);

      // Create system form
      const [systemForm] = await db
        .insert(schema.forms)
        .values({
          name: koboAsset.name,
          description: `Importado de KoboToolbox: ${koboAsset.name}`,
          waterProjectId: waterProjectId || null,
          serviceProviderId,
          fields: systemFields,
          status: 'active',
          createdBy: null,
        })
        .returning();

      systemFormId = systemForm.id;

      // Create mapping
      await db
        .insert(schema.koboFormMappings)
        .values({
          koboFormId,
          systemFormId,
          waterProjectId: waterProjectId || null,
          fieldMappings: null,
          autoSync: false,
        });

      // Note: Audit log temporarily disabled due to user table migration
      // await storage.createAuditLog({
      //   action: "create",
      //   entityType: "kobo_form",
      //   entityId: String(koboFormId),
      //   userId: String(userId),
      //   details: `Formulario importado desde KoboToolbox: ${koboAsset.name}`,
      // });

      res.json({
        success: true,
        koboForm: { id: koboFormId },
        systemForm,
      });
    } catch (error) {
      console.error("Error importing Kobo form:", error);
      res.status(500).json({ message: "Error al importar formulario de KoboToolbox" });
    }
  });

  app.post("/api/kobo/sync-submissions/:koboFormId", async (req, res) => {
    try {
      const koboFormId = parseInt(req.params.koboFormId);
      const serviceProviderId = req.session.serviceProviderId;

      if (!serviceProviderId) {
        return res.status(403).json({ message: "No autorizado" });
      }

      // Get kobo form details
      const [koboForm] = await db
        .select()
        .from(schema.koboForms)
        .where(eq(schema.koboForms.id, koboFormId))
        .limit(1);

      if (!koboForm) {
        return res.status(404).json({ message: "Formulario Kobo no encontrado" });
      }

      if (koboForm.serviceProviderId !== serviceProviderId) {
        return res.status(403).json({ message: "No autorizado para este formulario" });
      }

      // Get mapping
      const [mapping] = await db
        .select()
        .from(schema.koboFormMappings)
        .where(eq(schema.koboFormMappings.koboFormId, koboFormId))
        .limit(1);

      if (!mapping) {
        return res.status(404).json({ message: "Mapeo de formulario no encontrado" });
      }

      const { KoboToolboxService } = await import('./kobo-service');
      
      // Get submissions from Kobo
      const koboSubmissions = await KoboToolboxService.getFormSubmissions(koboForm.koboAssetId);
      
      console.log(`[KOBO SYNC] Formulario: ${koboForm.name} (${koboForm.koboAssetId})`);
      console.log(`[KOBO SYNC] Total de respuestas en Kobo: ${koboSubmissions.length}`);

      let syncedCount = 0;
      let failedCount = 0;

      for (const submission of koboSubmissions) {
        try {
          // Check if already synced
          const existing = await db
            .select()
            .from(schema.koboSubmissions)
            .where(
              and(
                eq(schema.koboSubmissions.koboFormId, koboFormId),
                eq(schema.koboSubmissions.koboSubmissionId, String(submission._id))
              )
            )
            .limit(1);

          if (existing.length > 0) {
            console.log(`[KOBO SYNC] Respuesta ${submission._id} ya está sincronizada, saltando...`);
            continue;
          }
          
          console.log(`[KOBO SYNC] Sincronizando nueva respuesta ${submission._id}...`);
          console.log(`[KOBO SYNC] Datos completos de Kobo:`, JSON.stringify(submission, null, 2));

          // Convert submission data
          const formData = KoboToolboxService.convertKoboSubmissionToFormData(submission);
          console.log(`[KOBO SYNC] Datos convertidos:`, JSON.stringify(formData, null, 2));

          // Create form submission in system
          const [systemSubmission] = await db
            .insert(schema.formSubmissions)
            .values({
              formId: mapping.systemFormId,
              data: formData,
              validationStatus: 'pending',
              submittedBy: null, // Note: Set to null due to user table migration
              submittedAt: new Date(submission._submission_time),
            })
            .returning();

          // Record sync
          await db
            .insert(schema.koboSubmissions)
            .values({
              koboFormId,
              koboSubmissionId: String(submission._id),
              systemSubmissionId: systemSubmission.id,
              submissionData: submission,
              syncStatus: 'synced',
            });

          syncedCount++;
        } catch (error) {
          console.error('Error syncing submission:', error);
          failedCount++;
        }
      }

      // Update last synced timestamp
      await db
        .update(schema.koboForms)
        .set({ lastSyncedAt: new Date() })
        .where(eq(schema.koboForms.id, koboFormId));

      // Get total already synced
      const [totalSynced] = await db
        .select({ count: count() })
        .from(schema.koboSubmissions)
        .where(eq(schema.koboSubmissions.koboFormId, koboFormId));

      res.json({
        success: true,
        synced: syncedCount,
        failed: failedCount,
        total: koboSubmissions.length,
        alreadySynced: totalSynced.count - syncedCount,
        totalInSystem: totalSynced.count,
      });
    } catch (error) {
      console.error("Error syncing Kobo submissions:", error);
      res.status(500).json({ message: "Error al sincronizar respuestas de KoboToolbox" });
    }
  });

  app.get("/api/kobo/form-submissions/:koboFormId", async (req, res) => {
    try {
      const koboFormId = parseInt(req.params.koboFormId);
      const serviceProviderId = req.session.serviceProviderId;
      const isAdmin = req.session.isAdmin;

      // Get kobo form and verify access
      const [koboForm] = await db
        .select()
        .from(schema.koboForms)
        .where(eq(schema.koboForms.id, koboFormId))
        .limit(1);

      if (!koboForm) {
        return res.status(404).json({ message: "Formulario no encontrado" });
      }

      if (!isAdmin && koboForm.serviceProviderId !== serviceProviderId) {
        return res.status(403).json({ message: "No autorizado" });
      }

      // Get mapping to find system form ID
      const [mapping] = await db
        .select()
        .from(schema.koboFormMappings)
        .where(eq(schema.koboFormMappings.koboFormId, koboFormId))
        .limit(1);

      if (!mapping) {
        return res.json({ form: koboForm, submissions: [] });
      }

      // Get form submissions
      const submissions = await db
        .select()
        .from(schema.formSubmissions)
        .where(eq(schema.formSubmissions.formId, mapping.systemFormId))
        .orderBy(schema.formSubmissions.submittedAt);

      res.json({
        form: koboForm,
        systemFormId: mapping.systemFormId,
        submissions,
      });
    } catch (error) {
      console.error("Error getting Kobo form submissions:", error);
      res.status(500).json({ message: "Error al obtener respuestas" });
    }
  });

  app.get("/api/kobo/imported-forms", async (req, res) => {
    try {
      const waterProjectId = req.query.waterProjectId ? parseInt(req.query.waterProjectId as string) : undefined;
      const serviceProviderId = req.session.serviceProviderId;
      const isAdmin = req.session.isAdmin;

      // SECURITY: For non-admin users, waterProjectId is REQUIRED
      if (!isAdmin && !waterProjectId) {
        return res.status(400).json({ message: "waterProjectId is required" });
      }

      let koboForms;
      if (isAdmin) {
        // Admin: optionally filter by waterProjectId through koboFormMappings
        if (waterProjectId) {
          koboForms = await db
            .select({
              id: schema.koboForms.id,
              koboAssetId: schema.koboForms.koboAssetId,
              name: schema.koboForms.name,
              description: schema.koboForms.description,
              koboUrl: schema.koboForms.koboUrl,
              version: schema.koboForms.version,
              serviceProviderId: schema.koboForms.serviceProviderId,
              lastSyncedAt: schema.koboForms.lastSyncedAt,
              isActive: schema.koboForms.isActive,
              metadata: schema.koboForms.metadata,
              createdBy: schema.koboForms.createdBy,
              createdAt: schema.koboForms.createdAt,
              updatedAt: schema.koboForms.updatedAt,
            })
            .from(schema.koboForms)
            .innerJoin(
              schema.koboFormMappings,
              eq(schema.koboForms.id, schema.koboFormMappings.koboFormId)
            )
            .where(eq(schema.koboFormMappings.waterProjectId, waterProjectId));
        } else {
          koboForms = await db.select().from(schema.koboForms);
        }
      } else if (serviceProviderId) {
        // Regular users: filter by service provider AND waterProjectId (required)
        koboForms = await db
          .select({
            id: schema.koboForms.id,
            koboAssetId: schema.koboForms.koboAssetId,
            name: schema.koboForms.name,
            description: schema.koboForms.description,
            koboUrl: schema.koboForms.koboUrl,
            version: schema.koboForms.version,
            serviceProviderId: schema.koboForms.serviceProviderId,
            lastSyncedAt: schema.koboForms.lastSyncedAt,
            isActive: schema.koboForms.isActive,
            metadata: schema.koboForms.metadata,
            createdBy: schema.koboForms.createdBy,
            createdAt: schema.koboForms.createdAt,
            updatedAt: schema.koboForms.updatedAt,
          })
          .from(schema.koboForms)
          .innerJoin(
            schema.koboFormMappings,
            eq(schema.koboForms.id, schema.koboFormMappings.koboFormId)
          )
          .where(
            and(
              eq(schema.koboForms.serviceProviderId, serviceProviderId),
              eq(schema.koboFormMappings.waterProjectId, waterProjectId)
            )
          );
      } else {
        return res.json([]);
      }

      res.json(koboForms);
    } catch (error) {
      console.error("Error listing imported Kobo forms:", error);
      res.status(500).json({ message: "Error al listar formularios importados" });
    }
  });

  // TEMPORARY ENDPOINT: Resend welcome email to emelyg
  app.post("/api/admin/resend-welcome-email/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const user = await storage.getServiceProviderUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      if (!user.email) {
        return res.status(400).json({ message: "User has no email address" });
      }

      const serviceProviderData = await storage.getServiceProviders();
      const providerInfo = serviceProviderData.find((sp: any) => sp.code === user.serviceProvider);
      
      await sendEmail({
        to: user.email,
        subject: `Bienvenido a la Plataforma MEPYD - ${providerInfo?.name || user.serviceProvider}`,
        html: EmailTemplates.userCreated(
          user,
          providerInfo || { name: user.serviceProvider, code: user.serviceProvider },
          { name: 'Administrador del Sistema' }
        )
      });

      console.log(`✅ Welcome email sent successfully to ${user.email}`);
      res.json({ success: true, message: `Welcome email sent to ${user.email}` });
    } catch (error) {
      console.error('❌ Error sending welcome email:', error);
      res.status(500).json({ success: false, error: 'Failed to send welcome email' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
