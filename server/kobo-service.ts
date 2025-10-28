import type { InsertKoboForm, InsertKoboSubmission } from "@shared/schema";

const KOBO_API_URL = 'https://kf.kobotoolbox.org';
const KOBO_API_TOKEN = process.env.KOBOTOOLBOX_API_TOKEN;

interface KoboAsset {
  uid: string;
  name: string;
  asset_type: string;
  date_created: string;
  date_modified: string;
  deployment__active: boolean;
  deployment__submission_count: number;
  has_deployment: boolean;
  url: string;
  summary?: {
    labels?: string[];
    columns?: string[];
    lock_all?: boolean;
    lock_any?: boolean;
    languages?: string[];
  };
  content?: {
    survey?: Array<{
      type: string;
      name: string;
      label?: string | { [key: string]: string };
      required?: boolean;
      appearance?: string;
      choices?: string;
    }>;
    choices?: {
      [key: string]: Array<{
        name: string;
        label: string | { [key: string]: string };
      }>;
    };
    settings?: {
      title?: string | { [key: string]: string };
      description?: string;
      version?: string;
    };
  };
  version_id?: string;
}

interface KoboSubmission {
  _id: number;
  formhub_uuid: string;
  start?: string;
  end?: string;
  _submission_time: string;
  _submitted_by: string;
  [key: string]: any; // Dynamic form fields
}

interface KoboListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: KoboAsset[];
}

export class KoboToolboxService {
  private static getHeaders(): HeadersInit {
    if (!KOBO_API_TOKEN) {
      throw new Error('KOBOTOOLBOX_API_TOKEN not configured');
    }
    
    return {
      'Authorization': `Token ${KOBO_API_TOKEN}`,
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    };
  }

  static async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      const response = await fetch(`${KOBO_API_URL}/api/v2/assets.json`, {
        headers: this.getHeaders(),
      });

      if (!response.ok) {
        return {
          success: false,
          message: `Error de conexión: ${response.status} ${response.statusText}`,
        };
      }

      return {
        success: true,
        message: 'Conexión exitosa con KoboToolbox',
      };
    } catch (error) {
      return {
        success: false,
        message: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  static async listForms(): Promise<KoboAsset[]> {
    try {
      const response = await fetch(`${KOBO_API_URL}/api/v2/assets.json?q=asset_type:survey`, {
        headers: this.getHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch forms: ${response.statusText}`);
      }

      const data: KoboListResponse = await response.json();
      return data.results.filter(asset => asset.asset_type === 'survey');
    } catch (error) {
      console.error('Error listing Kobo forms:', error);
      throw error;
    }
  }

  static async getFormDetails(assetId: string): Promise<KoboAsset> {
    try {
      const response = await fetch(`${KOBO_API_URL}/api/v2/assets/${assetId}/`, {
        headers: this.getHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch form details: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting Kobo form details:', error);
      throw error;
    }
  }

  static async getFormSubmissions(assetId: string, limit = 1000): Promise<KoboSubmission[]> {
    try {
      const response = await fetch(
        `${KOBO_API_URL}/api/v2/assets/${assetId}/data/?limit=${limit}`,
        {
          headers: this.getHeaders(),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch submissions: ${response.statusText}`);
      }

      const data = await response.json();
      return data.results || [];
    } catch (error) {
      console.error('Error getting Kobo submissions:', error);
      throw error;
    }
  }

  static convertKoboAssetToForm(
    asset: KoboAsset,
    serviceProviderId: number,
    createdBy?: number
  ): Omit<InsertKoboForm, 'id' | 'createdAt' | 'updatedAt'> {
    const content = asset.content || {};
    const settings = content.settings || {};
    const survey = content.survey || [];
    
    return {
      koboAssetId: asset.uid,
      name: asset.name,
      description: typeof settings.title === 'string' ? settings.title : asset.name,
      koboUrl: `${KOBO_API_URL}/#/forms/${asset.uid}`,
      version: asset.version_id,
      serviceProviderId,
      lastSyncedAt: new Date(),
      isActive: asset.deployment__active || false,
      metadata: {
        deploymentActive: asset.deployment__active,
        submissionCount: asset.deployment__submission_count || 0,
        dateCreated: asset.date_created,
        dateModified: asset.date_modified,
        languages: asset.summary?.languages || [],
        fieldCount: survey.length,
      },
      createdBy,
    };
  }

  static convertKoboFieldsToSystemFields(asset: KoboAsset): any[] {
    const survey = asset.content?.survey || [];
    const choices = asset.content?.choices || {};
    
    return survey.map((field, index) => {
      const fieldType = this.mapKoboTypeToSystemType(field.type);
      const label = typeof field.label === 'string' ? field.label : 
                   (typeof field.label === 'object' ? Object.values(field.label)[0] : field.name);
      
      const systemField: any = {
        id: `field_${index}`,
        type: fieldType,
        label: label || field.name,
        name: field.name,
        required: field.required || false,
      };

      if (fieldType === 'select' && field.choices) {
        const choiceList = choices[field.choices] || [];
        systemField.options = choiceList.map(choice => ({
          label: typeof choice.label === 'string' ? choice.label : 
                (typeof choice.label === 'object' ? Object.values(choice.label)[0] : choice.name),
          value: choice.name,
        }));
      }

      return systemField;
    });
  }

  private static mapKoboTypeToSystemType(koboType: string): string {
    const typeMap: { [key: string]: string } = {
      'text': 'text',
      'integer': 'number',
      'decimal': 'number',
      'select_one': 'select',
      'select_multiple': 'checkbox',
      'date': 'date',
      'time': 'time',
      'datetime': 'datetime',
      'geopoint': 'text',
      'image': 'file',
      'audio': 'file',
      'video': 'file',
      'file': 'file',
      'note': 'text',
      'calculate': 'text',
      'acknowledge': 'checkbox',
    };

    return typeMap[koboType] || 'text';
  }

  static convertKoboSubmissionToFormData(submission: KoboSubmission): any {
    const formData: any = {};
    
    Object.keys(submission).forEach(key => {
      // Exclude only system fields (double underscore or meta), but keep user fields that start with single underscore
      const isSystemField = key.startsWith('__') || 
                           key.startsWith('meta/') || 
                           key === '_id' ||
                           key === '_uuid' ||
                           key === '_submission_time' ||
                           key === '_status' ||
                           key === '_tags' ||
                           key === '_notes' ||
                           key === '_attachments' ||
                           key === '_geolocation' ||
                           key === '_submitted_by' ||
                           key === '_validation_status' ||
                           key === '_xform_id_string' ||
                           key === '_version' ||
                           key === 'formhub/uuid';
      
      if (!isSystemField) {
        formData[key] = submission[key];
      }
    });

    return formData;
  }
}
