export const FORM_FIELD_TYPES = {
  TEXT: 'text',
  NUMBER: 'number',
  DATE: 'date',
  SELECT: 'select',
  RADIO: 'radio',
  CHECKBOX: 'checkbox',
  TEXTAREA: 'textarea',
  LOCATION: 'location',
  FILE: 'file',
} as const;

export type FormFieldType = typeof FORM_FIELD_TYPES[keyof typeof FORM_FIELD_TYPES];

export interface FormField {
  id: string;
  name?: string; // Semantic name for consistent data access (e.g., "nombre_del_punto")
  type: FormFieldType;
  label: string;
  placeholder?: string;
  required?: boolean;
  options?: string[];
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
  };
}

export const DEFAULT_FORM_FIELDS: { type: FormFieldType; label: string; icon: string }[] = [
  { type: FORM_FIELD_TYPES.TEXT, label: 'Campo de Texto', icon: 'fas fa-font' },
  { type: FORM_FIELD_TYPES.NUMBER, label: 'Número', icon: 'fas fa-hashtag' },
  { type: FORM_FIELD_TYPES.DATE, label: 'Fecha', icon: 'fas fa-calendar' },
  { type: FORM_FIELD_TYPES.SELECT, label: 'Lista Desplegable', icon: 'fas fa-list' },
  { type: FORM_FIELD_TYPES.RADIO, label: 'Opción Múltiple', icon: 'fas fa-dot-circle' },
  { type: FORM_FIELD_TYPES.CHECKBOX, label: 'Casilla de Verificación', icon: 'fas fa-check-square' },
  { type: FORM_FIELD_TYPES.TEXTAREA, label: 'Área de Texto', icon: 'fas fa-align-left' },
  { type: FORM_FIELD_TYPES.LOCATION, label: 'Geolocalización', icon: 'fas fa-map-marker-alt' },
  { type: FORM_FIELD_TYPES.FILE, label: 'Archivo', icon: 'fas fa-paperclip' },
];

export const PROJECT_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  COMPLETED: 'completed',
} as const;

export const FORM_STATUS = {
  DRAFT: 'draft',
  ACTIVE: 'active',
  ARCHIVED: 'archived',
} as const;

export const VALIDATION_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
} as const;

export const USER_ROLES = {
  ADMIN: 'admin',
  EDITOR: 'editor',
  VIEWER: 'viewer',
} as const;

export const REPORT_TYPES = {
  PDF: 'pdf',
  EXCEL: 'excel',
  DASHBOARD: 'dashboard',
} as const;

export const DEFAULT_PROJECTS = [
  { id: 1, name: 'IPF MEPYD - Agua y Saneamiento' },
  { id: 2, name: 'IPF INDRHI - Infraestructura Hídrica' },
  { id: 3, name: 'Programa Nacional de Conectividad' },
];
