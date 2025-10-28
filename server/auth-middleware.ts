import { Request, Response, NextFunction } from 'express';
import { db } from './db';
import { eq } from 'drizzle-orm';
import * as schema from '@shared/schema';

// Middleware to ensure user is authenticated
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ message: 'Unauthorized - Please login' });
  }
  next();
}

// Middleware to ensure user has access to a specific resource
export function checkResourceAccess(
  resourceType: 'project' | 'waterProject' | 'form' | 'formSubmission' | 'indicator' | 'report' | 'dataImport' | 'geojsonLayer',
  resourceIdParam: string = 'id'
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Admin can access everything
    if (req.session.isAdmin) {
      return next();
    }

    // Get resource ID from params
    const resourceId = parseInt(req.params[resourceIdParam]);
    if (isNaN(resourceId)) {
      return res.status(400).json({ message: 'Invalid resource ID' });
    }

    // Check if user has access to this resource based on serviceProviderId
    const userServiceProviderId = req.session.serviceProviderId;
    if (!userServiceProviderId) {
      return res.status(403).json({ message: 'Forbidden - No service provider' });
    }

    try {
      let resource;
      
      switch (resourceType) {
        case 'project':
          [resource] = await db.select().from(schema.projects).where(eq(schema.projects.id, resourceId));
          break;
        case 'waterProject':
          [resource] = await db.select().from(schema.waterProjects).where(eq(schema.waterProjects.id, resourceId));
          break;
        case 'form':
          [resource] = await db.select().from(schema.forms).where(eq(schema.forms.id, resourceId));
          break;
        case 'formSubmission':
          // For form submissions, check the related form's service provider
          const submissionResult = await db.select().from(schema.formSubmissions).where(eq(schema.formSubmissions.id, resourceId));
          if (!submissionResult.length) {
            return res.status(404).json({ message: 'Submission not found' });
          }
          const submission = submissionResult[0];
          const formResult = await db.select().from(schema.forms).where(eq(schema.forms.id, Number(submission.formId)));
          resource = formResult[0];
          break;
        case 'indicator':
          [resource] = await db.select().from(schema.indicators).where(eq(schema.indicators.id, resourceId));
          break;
        case 'report':
          [resource] = await db.select().from(schema.reports).where(eq(schema.reports.id, resourceId));
          break;
        case 'dataImport':
          [resource] = await db.select().from(schema.dataImports).where(eq(schema.dataImports.id, resourceId));
          break;
        case 'geojsonLayer':
          [resource] = await db.select().from(schema.geojsonLayers).where(eq(schema.geojsonLayers.id, resourceId));
          break;
      }

      if (!resource) {
        return res.status(404).json({ message: 'Resource not found' });
      }

      // Check if resource belongs to user's service provider
      if (resource.serviceProviderId !== userServiceProviderId) {
        return res.status(403).json({ message: 'Forbidden - Access denied to this resource' });
      }

      next();
    } catch (error) {
      console.error('Error checking resource access:', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  };
}
