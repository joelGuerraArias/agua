import { FormField, FormFieldType, FORM_FIELD_TYPES } from './constants';

export function generateFieldId(): string {
  return `field_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Generate a consistent field name from label
export function generateFieldName(label: string): string {
  return label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove accents
    .replace(/[^a-z0-9\s]/g, '') // Remove special characters
    .trim()
    .replace(/\s+/g, '_'); // Replace spaces with underscores
}

export function createFormField(type: FormFieldType, label: string): FormField {
  const baseField: FormField = {
    id: generateFieldId(),
    name: generateFieldName(label), // Add semantic name
    type,
    label,
    required: false,
  };

  switch (type) {
    case FORM_FIELD_TYPES.TEXT:
      return {
        ...baseField,
        placeholder: 'Ingrese el texto aquí',
      };
    
    case FORM_FIELD_TYPES.NUMBER:
      return {
        ...baseField,
        placeholder: '0',
        validation: {
          min: 0,
        },
      };
    
    case FORM_FIELD_TYPES.DATE:
      return {
        ...baseField,
        placeholder: 'dd/mm/aaaa',
      };
    
    case FORM_FIELD_TYPES.SELECT:
      return {
        ...baseField,
        options: ['Opción 1', 'Opción 2', 'Opción 3'],
      };
    
    case FORM_FIELD_TYPES.RADIO:
      return {
        ...baseField,
        options: ['Opción 1', 'Opción 2', 'Opción 3'],
      };
    
    case FORM_FIELD_TYPES.CHECKBOX:
      return {
        ...baseField,
        options: ['Opción 1', 'Opción 2', 'Opción 3'],
      };
    
    case FORM_FIELD_TYPES.TEXTAREA:
      return {
        ...baseField,
        placeholder: 'Ingrese el texto aquí',
      };
    
    case FORM_FIELD_TYPES.LOCATION:
      return {
        ...baseField,
        placeholder: 'Coordenadas GPS se capturarán automáticamente',
      };
    
    case FORM_FIELD_TYPES.FILE:
      return {
        ...baseField,
        placeholder: 'Seleccione un archivo',
      };
    
    default:
      return baseField;
  }
}

export function validateFormField(field: FormField, value: any): string | null {
  if (field.required && (!value || value === '')) {
    return 'Este campo es obligatorio';
  }

  if (field.type === FORM_FIELD_TYPES.NUMBER && value !== undefined && value !== '') {
    const numValue = Number(value);
    if (isNaN(numValue)) {
      return 'Debe ser un número válido';
    }
    if (field.validation?.min !== undefined && numValue < field.validation.min) {
      return `El valor mínimo es ${field.validation.min}`;
    }
    if (field.validation?.max !== undefined && numValue > field.validation.max) {
      return `El valor máximo es ${field.validation.max}`;
    }
  }

  if (field.type === FORM_FIELD_TYPES.TEXT && field.validation?.pattern && value) {
    const regex = new RegExp(field.validation.pattern);
    if (!regex.test(value)) {
      return 'El formato del texto no es válido';
    }
  }

  return null;
}

export function validateForm(fields: FormField[], formData: Record<string, any>): Record<string, string> {
  const errors: Record<string, string> = {};

  fields.forEach(field => {
    const error = validateFormField(field, formData[field.id]);
    if (error) {
      errors[field.id] = error;
    }
  });

  return errors;
}
