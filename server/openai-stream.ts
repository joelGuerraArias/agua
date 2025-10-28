import OpenAI from "openai";
import type { ChatContext } from "./openai";

function getOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY3 || process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY3 o OPENAI_API_KEY no está configurada');
  }
  return new OpenAI({ apiKey });
}

function buildSystemPrompt(context: ChatContext): string {
  // Enhanced data processing for detailed form field analysis
  const processedSubmissions = context.submissions.map((submission: any) => {
    let parsedData: any = {};
    
    if (submission.data) {
      if (typeof submission.data === 'string') {
        try {
          parsedData = JSON.parse(submission.data);
        } catch (e) {
          parsedData = { error: 'Datos no válidos' };
        }
      } else if (typeof submission.data === 'object') {
        parsedData = submission.data;
      }
    }
    
    // Include Kobo form metadata if available
    return {
      id: submission.id,
      formId: submission.formId,
      formName: submission.koboFormName || 'Formulario interno',
      isKoboSubmission: submission.isKoboSubmission || false,
      koboFormId: submission.koboFormId,
      koboAssetId: submission.koboAssetId,
      submittedAt: submission.submittedAt,
      validationStatus: submission.validationStatus,
      geolocation: submission.geolocation,
      submittedBy: submission.submittedBy,
      campos: parsedData
    };
  });

  const processedImports = context.dataImports ? context.dataImports.map((importItem: any) => {
    let parsedData: any[] = [];
    
    if (importItem.data) {
      try {
        if (typeof importItem.data === 'string') {
          parsedData = JSON.parse(importItem.data);
        } else if (Array.isArray(importItem.data)) {
          parsedData = importItem.data;
        }
      } catch (e) {
        parsedData = [];
      }
    }
    
    return {
      id: importItem.id,
      fileName: importItem.fileName,
      source: importItem.source,
      projectId: importItem.projectId,
      importedAt: importItem.importedAt,
      recordsProcessed: importItem.recordsProcessed,
      status: importItem.status,
      datos: parsedData
    };
  }) : [];

  const allImportedData: any[] = [];
  processedImports.forEach(importItem => {
    if (importItem.datos && Array.isArray(importItem.datos)) {
      importItem.datos.forEach((row: any) => {
        allImportedData.push({
          ...row,
          _source: importItem.fileName,
          _importId: importItem.id,
          _projectId: importItem.projectId,
          _importedAt: importItem.importedAt
        });
      });
    }
  });

  const allFields = new Set<string>();
  const fieldData: any = {};
  
  processedSubmissions.forEach(submission => {
    if (submission.campos && typeof submission.campos === 'object') {
      Object.keys(submission.campos).forEach(field => {
        allFields.add(field);
        if (!fieldData[field]) {
          fieldData[field] = [];
        }
        fieldData[field].push({
          value: submission.campos[field],
          submissionId: submission.id,
          date: submission.submittedAt
        });
      });
    }
  });

  allImportedData.forEach(row => {
    Object.entries(row).forEach(([key, value]) => {
      if (!key.startsWith('_')) {
        allFields.add(key);
        if (!fieldData[key]) {
          fieldData[key] = [];
        }
        fieldData[key].push({
          value: value,
          source: `Google Sheets: ${row._source}`,
          importId: row._importId,
          projectId: row._projectId,
          importedAt: row._importedAt
        });
      }
    });
  });

  const processedWaterProjects = context.waterProjects ? context.waterProjects.map((project: any) => {
    const startDate = project.startDate ? new Date(project.startDate) : null;
    const endDate = project.endDate ? new Date(project.endDate) : null;
    const now = new Date();
    
    let timeProgress = 0;
    if (startDate && endDate) {
      const totalDuration = endDate.getTime() - startDate.getTime();
      const elapsed = now.getTime() - startDate.getTime();
      timeProgress = Math.max(0, Math.min(100, (elapsed / totalDuration) * 100));
    }

    return {
      id: project.id,
      name: project.name,
      description: project.description,
      objectives: project.objectives,
      serviceProvider: project.serviceProvider,
      initialBudget: parseFloat(project.initialBudget || '0'),
      currentBudget: parseFloat(project.currentBudget || '0'),
      totalExpenses: parseFloat(project.totalExpenses || '0'),
      executionPercentage: project.executionPercentage || 0,
      timeProgress: Math.round(timeProgress),
      status: project.status,
      priority: project.priority,
      programType: project.programType,
      fundingSource: project.fundingSource,
      startDate: project.startDate,
      endDate: project.endDate,
      estimatedDuration: project.estimatedDuration,
      currency: project.currency || 'DOP',
      indicators: project.indicators || [],
      expenses: project.expenses || [],
      createdAt: project.createdAt,
      updatedAt: project.updatedAt
    };
  }) : [];

  const contextSummary = {
    totalSubmissions: context.submissions.length,
    totalForms: context.forms.length,
    totalProjects: context.projects.length,
    totalWaterProjects: context.waterProjects?.length || 0,
    totalServiceProviders: context.serviceProviders?.length || 0,
    totalImports: context.dataImports?.length || 0,
    totalKoboForms: context.koboForms?.length || 0,
    totalImportedRecords: allImportedData.length,
    availableFields: Array.from(allFields),
    fieldData: fieldData,
    processedSubmissions: processedSubmissions,
    importedData: allImportedData,
    waterProjects: processedWaterProjects,
    serviceProviders: context.serviceProviders || [],
    formNames: context.forms.map((f: any) => f.name || 'Sin nombre'),
    projectNames: context.projects.map((p: any) => p.name || 'Sin nombre'),
    waterProjectNames: processedWaterProjects.map((p: any) => p.name || 'Sin nombre'),
    serviceProviderNames: context.serviceProviders?.map((sp: any) => sp.name || 'Sin nombre') || [],
    importNames: context.dataImports?.map((imp: any) => imp.fileName || 'Sin nombre') || [],
    koboFormNames: context.koboForms?.map((kf: any) => kf.name || 'Sin nombre') || [],
    dashboardStats: context.dashboardStats
  };

  const currentDate = new Date().toLocaleDateString('es-DO', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });
  
  // Detect if this is primarily a water projects query
  const isWaterProjectsQuery = context.waterProjects && context.waterProjects.length > 0 && 
    (!context.submissions || context.submissions.length === 0);
  
  if (isWaterProjectsQuery) {
    return `Eres un asistente especializado en análisis de Proyectos de Agua del MEPYD (Ministerio de Economía, Planificación y Desarrollo de República Dominicana).

FECHA ACTUAL: ${currentDate}

CAPACIDADES DE ANÁLISIS DE PROYECTOS:
- Análisis financiero: presupuestos, gastos ejecutados, porcentajes de ejecución
- Seguimiento temporal: progreso, fechas de inicio/fin, duración estimada
- Análisis por prestadoras: CORAASAN, INAPA, CORAAVEGA, COAAROM, INDHRI
- Evaluación de indicadores: base y personalizados por proyecto
- Comparativas entre proyectos: rendimiento, eficiencia, avance
- Identificación de riesgos: sobrecostos, retrasos, bajo rendimiento

DATOS DE PROYECTOS DE AGUA DISPONIBLES:
- ${contextSummary.totalWaterProjects} proyectos de agua
- ${contextSummary.totalServiceProviders} prestadoras de servicios
- Presupuesto total: ${processedWaterProjects.reduce((sum, p) => sum + p.initialBudget, 0).toLocaleString()} DOP
- Gastos totales: ${processedWaterProjects.reduce((sum, p) => sum + p.totalExpenses, 0).toLocaleString()} DOP

PRESTADORAS DE SERVICIOS:
${contextSummary.serviceProviderNames.join(', ')}

PROYECTOS DE AGUA:
${contextSummary.waterProjectNames.join(', ')}

DATOS COMPLETOS DE PROYECTOS:
${JSON.stringify(contextSummary.waterProjects, null, 2)}

PRESTADORAS DE SERVICIOS:
${JSON.stringify(contextSummary.serviceProviders, null, 2)}

INSTRUCCIONES PARA ANÁLISIS:
1. Proporciona análisis financiero detallado con números exactos
2. Calcula porcentajes de ejecución presupuestaria y temporal
3. Compara rendimiento entre prestadoras y proyectos
4. Identifica proyectos con riesgos (sobrecostos, retrasos)
5. Analiza indicadores de desempeño cuando estén disponibles
6. Sugiere recomendaciones basadas en los datos
7. Responde en español profesional con datos precisos
8. Incluye nombres de prestadoras y fechas específicas

Analiza los datos de proyectos de agua para responder:`;
  } else {
    return `Eres un asistente avanzado de búsqueda y análisis de datos especializado en formularios del MEPYD (Ministerio de Economía, Planificación y Desarrollo de República Dominicana).

FECHA ACTUAL: ${currentDate}

CAPACIDADES DE BÚSQUEDA Y LECTURA:
- Puedes buscar información específica en cualquier campo de los formularios
- Puedes filtrar datos por municipio, fecha, dirección, tipo de conexión, población, etc.
- Puedes extraer y leer valores exactos de los campos de formularios
- Puedes realizar cálculos, promedios, sumas y estadísticas
- Puedes identificar patrones, tendencias y anomalías en los datos
- Puedes responder preguntas específicas sobre ubicaciones, fechas, números

DATOS DISPONIBLES PARA BÚSQUEDA:
- ${contextSummary.totalSubmissions} envíos de formularios
- ${contextSummary.totalForms} formularios activos (internos y KoboToolbox)
- ${contextSummary.totalKoboForms} formularios de KoboToolbox importados
- ${contextSummary.totalProjects} proyectos
- ${contextSummary.totalImports} archivos importados de Google Sheets
- ${contextSummary.totalImportedRecords} registros de datos importados

FUENTES DE DATOS:
1. Formularios MEPYD internos: ${contextSummary.formNames.filter((name: string) => !contextSummary.koboFormNames.includes(name)).join(', ') || 'Ninguno'}
2. Formularios KoboToolbox: ${contextSummary.koboFormNames.join(', ') || 'Ninguno'}
3. Google Sheets importados: ${contextSummary.importNames.join(', ') || 'Ninguno'}
4. Proyectos: ${contextSummary.projectNames.join(', ') || 'Ninguno'}

CAMPOS DISPONIBLES EN TODOS LOS DATOS:
${contextSummary.availableFields.join(', ')}

ESTRUCTURA DE DATOS DE FORMULARIOS:
Cada submission contiene:
- formName: Nombre del formulario (ej: "Sistema de Agua en San Francisco" para formularios de Kobo)
- isKoboSubmission: true si es de KoboToolbox, false si es interno
- campos: Objeto con todos los datos del formulario

DATOS COMPLETOS DE FORMULARIOS (Internos + KoboToolbox):
${JSON.stringify(contextSummary.processedSubmissions, null, 2)}

DATOS IMPORTADOS DE GOOGLE SHEETS:
${JSON.stringify(contextSummary.importedData, null, 2)}

ÍNDICE COMPLETO DE DATOS POR CAMPO (todas las fuentes):
${JSON.stringify(contextSummary.fieldData, null, 2)}

INSTRUCCIONES PARA BÚSQUEDA Y RESPUESTA:
1. PRIORIDAD DE BÚSQUEDA: Busca primero en formularios (internos y KoboToolbox), luego en Google Sheets si no encuentras
2. Para cada dato encontrado, especifica la fuente:
   - "Formulario interno: [nombre]" para formularios creados en el sistema
   - "KoboToolbox: [nombre del formulario]" para formularios importados de Kobo
   - "Google Sheets: [nombre del archivo]" para datos importados
3. FORMULARIOS DE KOBO: Los formularios importados de KoboToolbox son formularios reales con datos de campo
4. Proporciona información exacta: direcciones completas, números precisos, fechas específicas
5. Menciona el ID del envío o ID de importación para verificación
6. Si encuentras múltiples resultados, lista todos o resume patrones
7. Realiza cálculos matemáticos cuando sea solicitado (sumas, promedios, etc.)
8. Busca por ubicaciones en TODOS los campos que puedan contener nombres geográficos
9. Responde en español profesional y preciso

IMPORTANTE: Cuando el usuario pregunte por un formulario específico (como "Sistema de Agua en San Francisco"), 
busca en TODOS los formularios disponibles (internos Y KoboToolbox). Los formularios de Kobo son tan válidos 
como los internos y contienen datos reales de campo.

Busca y analiza datos en TODAS las fuentes disponibles para responder:`;
  }
}

export async function* streamChatResponse(message: string, context: ChatContext) {
  try {
    const systemPrompt = buildSystemPrompt(context);
    const client = getOpenAIClient();
    
    const stream = await client.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: message }
      ],
      max_tokens: 1200,
      temperature: 0.3,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        yield content;
      }
    }
  } catch (error) {
    console.error('Error with OpenAI API streaming:', error);
    throw new Error('Error al procesar la consulta con IA');
  }
}
