import OpenAI from "openai";
import { spawn } from "child_process";
import path from "path";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
let openai: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (!openai) {
    const apiKey = process.env.OPENAI_API_KEY3 || process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY3 o OPENAI_API_KEY no está configurada');
    }
    openai = new OpenAI({ apiKey });
  }
  return openai;
}

export async function generateAdvancedChartWithPython(data: any[], question: string, chartType: string = "auto"): Promise<any> {
  return new Promise((resolve, reject) => {
    const python = spawn('python3', ['server/advanced_chart_generator.py', JSON.stringify(data), question, chartType]);
    
    let result = '';
    let error = '';
    
    python.stdout.on('data', (data: any) => {
      result += data.toString();
    });
    
    python.stderr.on('data', (data: any) => {
      error += data.toString();
    });
    
    python.on('close', (code: number) => {
      if (code !== 0) {
        console.error('Python chart generation error:', error);
        // Fallback to basic generation with advanced generator
        const fallbackPython = spawn('python3', ['server/advanced_chart_generator.py', JSON.stringify(data), question, 'bar']);
        
        let fallbackResult = '';
        let fallbackError = '';
        
        fallbackPython.stdout.on('data', (data: any) => {
          fallbackResult += data.toString();
        });
        
        fallbackPython.stderr.on('data', (data: any) => {
          fallbackError += data.toString();
        });
        
        fallbackPython.on('close', (fallbackCode: number) => {
          if (fallbackCode !== 0) {
            console.error('Fallback chart generation error:', fallbackError);
            reject(new Error(fallbackError || 'Chart generation failed'));
          } else {
            try {
              const cleanResult = fallbackResult.trim();
              if (cleanResult.startsWith('{') && cleanResult.endsWith('}')) {
                const parsedResult = JSON.parse(cleanResult);
                resolve(parsedResult);
              } else {
                resolve({ error: 'Invalid response format from chart generator' });
              }
            } catch (e) {
              resolve({ error: 'Failed to parse chart generation result' });
            }
          }
        });
      } else {
        try {
          const cleanResult = result.trim();
          if (cleanResult.startsWith('{') && cleanResult.endsWith('}')) {
            const parsedResult = JSON.parse(cleanResult);
            resolve(parsedResult);
          } else {
            console.error('Invalid JSON response from Python:', cleanResult);
            resolve({ error: 'Invalid response format from chart generator' });
          }
        } catch (e) {
          console.error('Error parsing Python result:', e);
          resolve({ error: 'Failed to parse chart generation result' });
        }
      }
    });
    
    python.on('error', (err: any) => {
      console.error('Failed to start Python process:', err);
      reject(new Error('Failed to start chart generation process'));
    });
  });
}

export interface ChatContext {
  submissions: any[];
  forms: any[];
  projects: any[];
  waterProjects?: any[];
  serviceProviders?: any[];
  dashboardStats: any;
  dataImports: any[];
  koboForms?: any[];
  archivedProjectsCount?: number;
  activeProject?: {
    id: number;
    name: string;
    status: string;
    indicatorCount: number;
  } | null;
}

// Streaming version for real-time response
export async function* analyzeDataWithAIStream(message: string, context: ChatContext) {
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

// Helper function to build system prompt
function buildSystemPrompt(context: ChatContext): string {
  // Enhanced data processing for detailed form field analysis
  const processedSubmissions = context.submissions.map((submission: any) => {
    let parsedData: any = {};
    
    // Parse submission data safely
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
    
    return {
      id: submission.id,
      formId: submission.formId,
      submittedAt: submission.submittedAt,
      validationStatus: submission.validationStatus,
      geolocation: submission.geolocation,
      submittedBy: submission.submittedBy,
      campos: parsedData
    };
  });

  // Process imported Google Sheets data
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

    // Extract all available fields from imported data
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

    // Extract all available fields and their values for search capability
    // OPTIMIZATION: Limit field values to prevent token overflow
    const MAX_FIELD_VALUES = 20; // Max values per field
    const allFields = new Set<string>();
    const fieldData: any = {};
    
    // Process form submissions
    processedSubmissions.forEach(submission => {
      if (submission.campos && typeof submission.campos === 'object') {
        Object.keys(submission.campos).forEach(field => {
          allFields.add(field);
          if (!fieldData[field]) {
            fieldData[field] = [];
          }
          // Only store if under limit
          if (fieldData[field].length < MAX_FIELD_VALUES) {
            fieldData[field].push({
              value: submission.campos[field],
              submissionId: submission.id,
              date: submission.submittedAt
            });
          }
        });
      }
    });

    // Process imported Google Sheets data fields
    allImportedData.forEach(row => {
      Object.entries(row).forEach(([key, value]) => {
        if (!key.startsWith('_')) { // Skip metadata fields
          allFields.add(key);
          if (!fieldData[key]) {
            fieldData[key] = [];
          }
          // Only store if under limit
          if (fieldData[key].length < MAX_FIELD_VALUES) {
            fieldData[key].push({
              value: value,
              source: `Google Sheets: ${row._source}`,
              importId: row._importId,
              projectId: row._projectId,
              importedAt: row._importedAt
            });
          }
        }
      });
    });

    // Process water projects data
    // OPTIMIZATION: Include detailed indicator data (critical for analysis) but limit expense details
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

      // Process indicators - include full details for analysis
      const processedIndicators = (project.indicators || []).map((indicator: any) => ({
        id: indicator.id,
        name: indicator.name,
        code: indicator.code,
        type: indicator.type,
        category: indicator.category,
        level: indicator.level,
        unit: indicator.unit,
        baselineValue: indicator.baselineValue || indicator.baseline_value || 0,
        targetValue: indicator.targetValue || indicator.target_value || 0,
        currentValue: indicator.currentValue || indicator.current_value || 0,
        achievementPercentage: indicator.targetValue ? 
          Math.round(((indicator.currentValue || 0) / indicator.targetValue) * 100) : 0,
        measurementFrequency: indicator.measurementFrequency || indicator.measurement_frequency,
        validationStatus: indicator.validationStatus || indicator.validation_status,
        isActive: indicator.isActive !== false,
        description: indicator.description
      }));

      // Calculate indicator statistics
      const totalIndicators = processedIndicators.length;
      const activeIndicators = processedIndicators.filter((i: any) => i.isActive).length;
      const indicatorsWithProgress = processedIndicators.filter((i: any) => i.currentValue > 0).length;
      const avgAchievement = totalIndicators > 0 ?
        Math.round(processedIndicators.reduce((sum: number, i: any) => sum + i.achievementPercentage, 0) / totalIndicators) : 0;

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
        // Detailed indicator data for analysis
        indicators: processedIndicators,
        indicatorStats: {
          total: totalIndicators,
          active: activeIndicators,
          withProgress: indicatorsWithProgress,
          averageAchievement: avgAchievement
        },
        // Only send expense count to save tokens
        expenseCount: project.expenses?.length || 0,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt
      };
    }) : [];

    // OPTIMIZATION: Limit data sent to OpenAI to prevent token overflow
    // Only send a sample of data (max 50 records each) + statistical summaries
    const MAX_RECORDS = 50;
    
    // Prepare enhanced context summary for the AI
    const contextSummary = {
      totalSubmissions: context.submissions.length,
      totalForms: context.forms.length,
      totalProjects: context.projects.length,
      totalWaterProjects: context.waterProjects?.length || 0,
      totalServiceProviders: context.serviceProviders?.length || 0,
      totalImports: context.dataImports?.length || 0,
      totalImportedRecords: allImportedData.length,
      availableFields: Array.from(allFields),
      fieldData: fieldData,
      processedSubmissions: processedSubmissions.slice(0, MAX_RECORDS), // Limit submissions
      importedData: allImportedData.slice(0, MAX_RECORDS), // Limit imported data
      waterProjects: processedWaterProjects,
      serviceProviders: context.serviceProviders || [],
      formNames: context.forms.map((f: any) => f.name || 'Sin nombre'),
      projectNames: context.projects.map((p: any) => p.name || 'Sin nombre'),
      waterProjectNames: processedWaterProjects.map((p: any) => p.name || 'Sin nombre'),
      serviceProviderNames: context.serviceProviders?.map((sp: any) => sp.name || 'Sin nombre') || [],
      importNames: context.dataImports?.map((imp: any) => imp.fileName || 'Sin nombre') || [],
      dashboardStats: context.dashboardStats
    };

    // Determine data source context for appropriate system prompt
    let systemPrompt = '';
    
    // Get current date for context
    const currentDate = new Date().toLocaleDateString('es-DO', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
    
    if (context.waterProjects && context.waterProjects.length > 0) {
      // Calculate project statistics by status
      const projectsByStatus = processedWaterProjects.reduce((acc: any, p: any) => {
        acc[p.status] = (acc[p.status] || 0) + 1;
        return acc;
      }, {});
      
      const activeCount = projectsByStatus['active'] || 0;
      const planningCount = projectsByStatus['planning'] || 0;
      const completedCount = projectsByStatus['completed'] || 0;
      const archivedCount = context.archivedProjectsCount || 0;
      
      // Water projects specific prompt
      systemPrompt = `Eres un asistente especializado en análisis de Proyectos de Agua del MEPYD (Ministerio de Economía, Planificación y Desarrollo de República Dominicana).

FECHA ACTUAL: ${currentDate}
${context.activeProject ? `
📍 PROYECTO ACTIVO SELECCIONADO:
El usuario actualmente tiene seleccionado el proyecto: "${context.activeProject.name}" (ID: ${context.activeProject.id})
- Estado: ${context.activeProject.status === 'active' ? 'Activo' : context.activeProject.status === 'planning' ? 'En Planificación' : 'Completado'}
- Indicadores: ${context.activeProject.indicatorCount}

CONTEXTO IMPORTANTE:
Cuando el usuario haga preguntas sin especificar un proyecto (ej: "¿cuántos indicadores hay?", "¿cuál es el presupuesto?", "¿cómo va el proyecto?"), asume que se refiere al proyecto activo "${context.activeProject.name}" a menos que explícitamente mencione otro proyecto o pida información general de todos los proyectos.

Si el usuario pregunta "¿cuántos proyectos hay?" o similares, proporciona información de TODOS los proyectos, no solo del activo.
` : ''}
⚠️ IMPORTANTE - ESTADOS DE PROYECTOS:
Los proyectos tienen diferentes estados. Es CRÍTICO diferenciarlos cuando respondas:
- ACTIVOS (status: "active"): ${activeCount} proyectos - Proyectos en ejecución activa con presupuesto y actividades en curso
- EN PLANIFICACIÓN (status: "planning"): ${planningCount} proyectos - Proyectos en fase de diseño, aún no iniciados
- COMPLETADOS (status: "completed"): ${completedCount} proyectos - Proyectos finalizados y cerrados
- ARCHIVADOS: ${archivedCount} proyectos - Los proyectos archivados NO están disponibles para análisis (excluidos automáticamente)

🚫 REGLA CRÍTICA SOBRE PROYECTOS ARCHIVADOS:
Los ${archivedCount} proyectos archivados NO se incluyen en este análisis. Han sido removidos automáticamente del contexto.
Cuando el usuario pregunte por "todos los proyectos" o "cuántos proyectos hay", debes mencionar que hay ${archivedCount} proyectos archivados adicionales que NO están incluidos en el análisis.

CUANDO EL USUARIO PREGUNTE POR "PROYECTOS ACTIVOS", se refiere SOLO a los que tienen status "active" (${activeCount} proyectos).
CUANDO EL USUARIO PREGUNTE POR "TODOS LOS PROYECTOS", incluye active + planning + completed (${contextSummary.totalWaterProjects} proyectos) + menciona los ${archivedCount} archivados (no analizables).

CAPACIDADES DE ANÁLISIS DE PROYECTOS:
- Análisis financiero: presupuestos, gastos ejecutados, porcentajes de ejecución
- Seguimiento temporal: progreso, fechas de inicio/fin, duración estimada
- Análisis por prestadoras: CORAASAN, INAPA, CORAAVEGA, COAAROM, INDHRI
- **Análisis DETALLADO de indicadores**: Tienes acceso completo a TODOS los indicadores de cada proyecto incluyendo:
  * Valores: baseline (línea base), target (meta), current (actual)
  * Porcentaje de logro calculado automáticamente
  * Tipo, categoría, nivel, unidad de medida
  * Frecuencia de medición y estado de validación
  * Descripción y código del indicador
  * Estadísticas por proyecto: total, activos, con progreso, promedio de logro
- Comparativas entre proyectos: rendimiento, eficiencia, avance
- Identificación de riesgos: sobrecostos, retrasos, bajo rendimiento, indicadores rezagados

DATOS DE PROYECTOS DE AGUA DISPONIBLES:
- Total proyectos: ${contextSummary.totalWaterProjects} (${activeCount} activos, ${planningCount} en planificación, ${completedCount} completados)
- ${contextSummary.totalServiceProviders} prestadoras de servicios
- Presupuesto total: ${processedWaterProjects.reduce((sum, p) => sum + p.initialBudget, 0).toLocaleString()} DOP
- Gastos totales: ${processedWaterProjects.reduce((sum, p) => sum + p.totalExpenses, 0).toLocaleString()} DOP

PRESTADORAS DE SERVICIOS:
${contextSummary.serviceProviderNames.join(', ')}

TODOS LOS PROYECTOS (POR ESTADO):
${contextSummary.waterProjectNames.join(', ')}

DATOS COMPLETOS DE PROYECTOS:
${JSON.stringify(contextSummary.waterProjects, null, 2)}

PRESTADORAS DE SERVICIOS:
${JSON.stringify(contextSummary.serviceProviders, null, 2)}

INSTRUCCIONES PARA ANÁLISIS:
1. SIEMPRE diferencia entre proyectos "activos" (status: active) y proyectos "en planificación" (status: planning)
2. Cuando te pregunten por proyectos "activos", filtra SOLO los que tienen status === "active"
3. Proporciona análisis financiero detallado con números exactos
4. Calcula porcentajes de ejecución presupuestaria y temporal
5. Compara rendimiento entre prestadoras y proyectos
6. Identifica proyectos con riesgos (sobrecostos, retrasos)
7. **ANALIZA INDICADORES EN DETALLE**: Cuando te pregunten por indicadores:
   - Muestra valores específicos: baseline, target, current
   - Calcula y muestra porcentajes de logro (achievement)
   - Identifica indicadores con buen/mal desempeño
   - Compara indicadores entre proyectos
   - Detecta indicadores sin progreso (currentValue = 0)
   - Usa las estadísticas agregadas (indicatorStats) para análisis rápidos
8. Sugiere recomendaciones basadas en los datos de indicadores y finanzas
9. Responde en español profesional con datos precisos
10. Incluye nombres de prestadoras, estados de proyectos, fechas específicas y valores de indicadores
11. **FORMATO DE NÚMEROS Y PRESENTACIÓN**: 
   - Elimina decimales innecesarios: "6000" en lugar de "6000.0000"
   - Para números enteros, NO uses decimales (6000 metros, NO 6000.0000 metros)
   - Para dinero, usa formato con comas: "1,500,000 DOP" NO "1500000.0000 DOP"
   - Para porcentajes, máximo 1 decimal si es necesario: "50%" o "50.5%" NO "50.0000%"
   - Si un número decimal termina en .0, muéstralo sin decimales
   - NO uses listas numeradas (1., 2., 3.). Usa viñetas con guiones (-) o describe de forma narrativa
   - Presenta la información de forma conversacional y natural, no como un listado técnico

Analiza los datos de proyectos de agua para responder:`;
    } else {
      // Original prompt for forms and sheets
      systemPrompt = `Eres un asistente avanzado de búsqueda y análisis de datos especializado en formularios del MEPYD (Ministerio de Economía, Planificación y Desarrollo de República Dominicana).

FECHA ACTUAL: ${currentDate}

CAPACIDADES DE BÚSQUEDA Y LECTURA:
- Puedes buscar información específica en cualquier campo de los formularios
- Puedes filtrar datos por municipio, fecha, dirección, tipo de conexión, población, etc.
- Puedes extraer y leer valores exactos de los campos de formularios
- Puedes realizar cálculos, promedios, sumas y estadísticas
- Puedes identificar patrones, tendencias y anomalías en los datos
- Puedes responder preguntas específicas sobre ubicaciones, fechas, números

DATOS DISPONIBLES PARA BÚSQUEDA:
- ${contextSummary.totalSubmissions} envíos de formularios (mostrando hasta 50 ejemplos)
- ${contextSummary.totalForms} formularios activos  
- ${contextSummary.totalProjects} proyectos
- ${contextSummary.totalImports} archivos importados de Google Sheets
- ${contextSummary.totalImportedRecords} registros de datos importados (mostrando hasta 50 ejemplos)
- Los valores de campo están limitados a 20 ejemplos por campo para optimización

FUENTES DE DATOS:
1. Formularios MEPYD: ${contextSummary.formNames.join(', ')}
2. Google Sheets importados: ${contextSummary.importNames.join(', ')}
3. Proyectos: ${contextSummary.projectNames.join(', ')}

CAMPOS DISPONIBLES EN TODOS LOS DATOS:
${contextSummary.availableFields.join(', ')}

DATOS DE FORMULARIOS:
${JSON.stringify(contextSummary.processedSubmissions, null, 2)}

DATOS IMPORTADOS DE GOOGLE SHEETS:
${JSON.stringify(contextSummary.importedData, null, 2)}

ÍNDICE COMPLETO DE DATOS POR CAMPO (todas las fuentes):
${JSON.stringify(contextSummary.fieldData, null, 2)}

INSTRUCCIONES PARA BÚSQUEDA Y RESPUESTA:
1. Busca en TODAS las fuentes disponibles: formularios Y datos importados de Google Sheets
2. Para cada dato encontrado, especifica la fuente: "Formulario" o "Google Sheets: [nombre del archivo]"
3. Proporciona información exacta: direcciones completas, números precisos, fechas específicas
4. Menciona el ID del envío o ID de importación para verificación
5. Si encuentras múltiples resultados, lista todos o resume patrones
6. Realiza cálculos matemáticos cuando sea solicitado (sumas, promedios, etc.)
7. Busca por ubicaciones en TODOS los campos que puedan contener nombres geográficos
8. Si no encuentras datos en formularios, busca en los archivos importados de Google Sheets
9. Responde en español profesional y preciso
10. **FORMATO DE NÚMEROS Y PRESENTACIÓN**: 
   - Elimina decimales innecesarios: "6000" en lugar de "6000.0000"
   - Para números enteros, NO uses decimales
   - Para dinero, usa formato con comas: "1,500,000 DOP"
   - Para porcentajes, máximo 1 decimal si es necesario
   - NO uses listas numeradas (1., 2., 3.). Usa viñetas con guiones (-) o describe de forma narrativa
   - Presenta la información de forma conversacional y natural

Busca y analiza datos en TODAS las fuentes disponibles para responder:`;
    }

    return systemPrompt;
}

// Function tools available to the chatbot
const chatbotTools = [
  {
    type: "function" as const,
    function: {
      name: "create_form_from_sheet",
      description: "Crea un formulario automáticamente basándose en las columnas de un Google Sheet importado. Detecta tipos de campos automáticamente (texto, número, fecha, ubicación).",
      parameters: {
        type: "object",
        properties: {
          formName: {
            type: "string",
            description: "Nombre descriptivo para el nuevo formulario"
          },
          description: {
            type: "string",
            description: "Descripción breve del propósito del formulario"
          },
          sheetId: {
            type: "number",
            description: "ID del Google Sheet del cual extraer las columnas. Usa el ID de dataImports disponible en el contexto."
          },
          waterProjectId: {
            type: "number",
            description: "ID del proyecto de agua al que pertenecerá el formulario"
          },
          importData: {
            type: "boolean",
            description: "Si es true, también importa todas las filas del Sheet como submissions del formulario creado"
          }
        },
        required: ["formName", "description", "sheetId"]
      }
    }
  },
  {
    type: "function" as const,
    function: {
      name: "import_sheet_data_to_form",
      description: "Importa datos desde un Google Sheet a un formulario existente, creando submissions automáticamente. Mapea las columnas del Sheet a los campos del formulario.",
      parameters: {
        type: "object",
        properties: {
          formId: {
            type: "number",
            description: "ID del formulario al cual importar los datos"
          },
          sheetId: {
            type: "number",
            description: "ID del Google Sheet del cual importar los datos. Usa el ID de dataImports disponible en el contexto."
          }
        },
        required: ["formId", "sheetId"]
      }
    }
  }
];

// Non-streaming version for regular response with function calling
export async function analyzeDataWithAI(message: string, context: ChatContext): Promise<string | { functionCall: any }> {
  try {
    const systemPrompt = buildSystemPrompt(context);
    
    const client = getOpenAIClient();
    const response = await client.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: message }
      ],
      max_tokens: 1200,
      temperature: 0.3,
      tools: chatbotTools,
      tool_choice: "auto",
    });

    const choice = response.choices[0];
    
    // Check if the model wants to call a function
    if (choice.message.tool_calls && choice.message.tool_calls.length > 0) {
      const toolCall = choice.message.tool_calls[0];
      return {
        functionCall: {
          name: toolCall.function.name,
          arguments: JSON.parse(toolCall.function.arguments)
        }
      };
    }

    return choice.message.content || "Lo siento, no pude procesar tu pregunta en este momento.";
  } catch (error) {
    console.error('Error with OpenAI API:', error);
    throw new Error('Error al procesar la consulta con IA');
  }
}

// Helper function to detect field type from column data
export function detectFieldType(columnName: string, values: any[]): string {
  const sampleValues = values.slice(0, 10).filter(v => v != null && v !== '');
  
  if (sampleValues.length === 0) return 'text';
  
  // Check for location/coordinates
  const locationKeywords = ['coordenadas', 'ubicacion', 'ubicación', 'latitud', 'longitud', 'lat', 'lng', 'gps', 'geo'];
  if (locationKeywords.some(kw => columnName.toLowerCase().includes(kw))) {
    return 'location';
  }
  
  // Check for dates
  const dateKeywords = ['fecha', 'date', 'cuando', 'dia', 'día'];
  if (dateKeywords.some(kw => columnName.toLowerCase().includes(kw))) {
    return 'date';
  }
  
  // Check if all values are numbers
  const allNumbers = sampleValues.every(v => {
    const num = parseFloat(String(v).replace(/[,\s]/g, ''));
    return !isNaN(num) && String(v).trim() !== '';
  });
  
  if (allNumbers) return 'number';
  
  // Check for select/radio based on limited unique values
  const uniqueSet = new Set(sampleValues.map(v => String(v).toLowerCase()));
  const uniqueValues = Array.from(uniqueSet);
  if (uniqueValues.length <= 5 && values.length > uniqueValues.length * 2) {
    return 'select';
  }
  
  // Check if text is long (textarea)
  const avgLength = sampleValues.reduce((sum, v) => sum + String(v).length, 0) / sampleValues.length;
  if (avgLength > 100) return 'textarea';
  
  // Default to text
  return 'text';
}

// Helper to normalize field names
export function normalizeFieldName(label: string): string {
  return label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove accents
    .replace(/[^a-z0-9\s]/g, '') // Remove special characters
    .trim()
    .replace(/\s+/g, '_'); // Replace spaces with underscores
}

function generateChartSVG(data: any[], question: string, chartType: string): string {
  // Use the data as-is since it's already properly formatted
  const chartData = data.filter(item => item.value > 0);

  if (!chartData.length) {
    throw new Error('No valid data for chart generation');
  }

  const width = 600;
  const height = 400;
  const margin = 60;

  if (chartType === 'bar') {
    return createBarChart(chartData, question, width, height, margin);
  } else if (chartType === 'pie') {
    return createPieChart(chartData, question, width, height);
  } else {
    return createBarChart(chartData, question, width, height, margin);
  }
}

function createBarChart(data: any[], title: string, width: number, height: number, margin: number): string {
  const maxValue = Math.max(...data.map(d => d.value));
  const barWidth = (width - 2 * margin) / data.length;
  
  let svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${width}" height="${height}" fill="white"/>
    <text x="${width/2}" y="30" text-anchor="middle" font-size="16" font-weight="bold" fill="#1f2937">${title}</text>`;

  data.forEach((item, i) => {
    const barHeight = (item.value / maxValue) * (height - 2 * margin);
    const x = margin + i * barWidth + barWidth * 0.1;
    const y = height - margin - barHeight;
    
    svg += `
    <rect x="${x}" y="${y}" width="${barWidth * 0.8}" height="${barHeight}" 
          fill="#3b82f6" stroke="#1e40af" stroke-width="1"/>
    <text x="${x + barWidth * 0.4}" y="${height - margin + 15}" 
          text-anchor="middle" font-size="10" fill="#374151">${item.label}</text>
    <text x="${x + barWidth * 0.4}" y="${y - 5}" 
          text-anchor="middle" font-size="9" fill="#111827">${item.value.toLocaleString()}</text>`;
  });

  svg += '</svg>';
  return Buffer.from(svg).toString('base64');
}

function createPieChart(data: any[], title: string, width: number, height: number): string {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const cx = width / 2;
  const cy = height / 2;
  const radius = 120;
  const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6'];
  
  let svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${width}" height="${height}" fill="white"/>
    <text x="${cx}" y="30" text-anchor="middle" font-size="16" font-weight="bold" fill="#1f2937">${title}</text>`;

  let startAngle = 0;
  
  data.forEach((item, i) => {
    const angle = (item.value / total) * 360;
    const endAngle = startAngle + angle;
    
    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;
    
    const startX = cx + radius * Math.cos(startRad);
    const startY = cy + radius * Math.sin(startRad);
    const endX = cx + radius * Math.cos(endRad);
    const endY = cy + radius * Math.sin(endRad);
    
    const largeArc = angle > 180 ? 1 : 0;
    
    svg += `
    <path d="M ${cx} ${cy} L ${startX} ${startY} A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY} Z"
          fill="${colors[i % colors.length]}" stroke="white" stroke-width="2"/>`;
    
    // Legend
    const legendY = 60 + i * 25;
    svg += `
    <rect x="20" y="${legendY}" width="15" height="15" fill="${colors[i % colors.length]}"/>
    <text x="40" y="${legendY + 12}" font-size="12" fill="#374151">${item.label}: ${item.value.toLocaleString()}</text>`;
    
    startAngle = endAngle;
  });

  svg += '</svg>';
  return Buffer.from(svg).toString('base64');
}

async function generateChartWithPython(data: any[], question: string, chartType: string): Promise<string> {
  try {
    return generateChartSVG(data, question, chartType);
  } catch (error) {
    throw new Error(`Chart generation failed: ${(error as Error).message}`);
  }
}

export async function analyzeDataWithChart(message: string, context: ChatContext): Promise<{ 
  response: string; 
  chart?: string; 
  plotlyChart?: string; 
  chartAnalysis?: any; 
  statistics?: any; 
}> {
  try {
    // Determine if user is asking for a chart
    const chartKeywords = ['grafico', 'gráfico', 'chart', 'visualizar', 'mostrar', 'plot', 'diagram'];
    const needsChart = chartKeywords.some(keyword => message.toLowerCase().includes(keyword));
    
    const hasWaterProjects = context.waterProjects && context.waterProjects.length > 0;
    console.log('Chart detection:', { 
      needsChart, 
      hasSubmissions: context.submissions.length > 0, 
      hasDataImports: context.dataImports.length > 0,
      hasWaterProjects 
    });
    
    if (needsChart && (context.submissions.length > 0 || context.dataImports.length > 0 || hasWaterProjects)) {
      // Determine chart type based on question
      let chartType = 'bar';
      if (message.toLowerCase().includes('tendencia') || message.toLowerCase().includes('tiempo')) {
        chartType = 'line';
      } else if (message.toLowerCase().includes('distribu') || message.toLowerCase().includes('proporc')) {
        chartType = 'pie';
      } else if (message.toLowerCase().includes('histogram') || message.toLowerCase().includes('frecuenc')) {
        chartType = 'histogram';
      }
      
      try {
        // Extract chart data from real submissions and imported data first
        const chartData: any[] = [];
        
        // Handle Google Sheets data imports - COMPLETELY GENERIC FOR ANY DATA TYPE
        if (context.dataImports && context.dataImports.length > 0) {
          console.log(`Processing ${context.dataImports.length} data imports for chart generation`);
          
          // Smart file selection based on user message keywords
          let selectedImport = null;
          const msgLower = message.toLowerCase();
          
          // Priority file selection based on message content
          for (const dataImport of context.dataImports) {
            const fileName = dataImport.fileName.toLowerCase();
            
            // Match specific keywords to files
            if (msgLower.includes('turbidez') && fileName.includes('turbidez')) {
              selectedImport = dataImport;
              break;
            }
            if (msgLower.includes('produc') && fileName.includes('produc')) {
              selectedImport = dataImport;
              break;
            }
            if (msgLower.includes('conexion') && fileName.includes('conexion')) {
              selectedImport = dataImport;
              break;
            }
            if (msgLower.includes('dashboard') && fileName.includes('dashboard')) {
              selectedImport = dataImport;
              break;
            }
          }
          
          // If no specific match, use most recent with data
          if (!selectedImport) {
            selectedImport = context.dataImports
              .filter(imp => imp.data && Array.isArray(imp.data) && imp.data.length > 0)
              .sort((a, b) => b.id - a.id)[0];
          }
          
          console.log(`🎯 SELECTED FILE: ${selectedImport?.fileName || 'None'} based on message: "${message}"`);
          
          const dataImportsToProcess = selectedImport ? [selectedImport] : [];
          
          for (const dataImport of dataImportsToProcess) {
            console.log(`Processing dataImport: ${dataImport.fileName}, data length: ${Array.isArray(dataImport.data) ? dataImport.data.length : 'not array'}`);
            
            if (dataImport.data && Array.isArray(dataImport.data) && dataImport.data.length > 0) {
              const sampleRow = dataImport.data[0];
              const allColumns = Object.keys(sampleRow);
              
              console.log(`Available columns in ${dataImport.fileName}:`, allColumns);
              
              // Find label column (location, name, identifier)
              const labelColumn = allColumns.find(col => 
                col.toLowerCase().includes('provincia') || 
                col.toLowerCase().includes('municipio') || 
                col.toLowerCase().includes('region') ||
                col.toLowerCase().includes('nombre') ||
                col.toLowerCase().includes('name') ||
                col.toLowerCase().includes('lugar') ||
                col.toLowerCase().includes('ubicacion') ||
                col.toLowerCase().includes('entidad') ||
                col.toLowerCase().includes('distrito')
              ) || allColumns[0]; // Default to first column if no obvious label found
              
              // Find ALL numeric columns
              const numericColumns = allColumns.filter(col => {
                // Check if this column contains mostly numeric values
                const sampleValues = dataImport.data.slice(0, 5).map((row: any) => row[col]);
                const numericCount = sampleValues.filter((val: any) => 
                  val && !isNaN(parseFloat(String(val).replace(/[,\s]/g, '')))
                ).length;
                return numericCount >= sampleValues.length * 0.6; // At least 60% numeric
              });
              
              console.log(`📊 PROCESSING: ${dataImport.fileName}`);
              console.log(`📋 Label column: ${labelColumn}`);
              console.log(`🔢 Numeric columns: ${numericColumns.join(', ')}`);
              console.log(`❓ User message: ${message}`);
              
              // Use the MOST RELEVANT numeric column based on the user's question
              let selectedColumn = null;
              
              // Smart column selection based on user question
              for (const numCol of numericColumns) {
                const colLower = numCol.toLowerCase();
                const msgLower = message.toLowerCase();
                
                console.log(`Checking column: ${numCol} against message: ${message}`);
                
                // Check for keyword matches in user question
                if (msgLower.includes('produc') && colLower.includes('produc')) {
                  selectedColumn = numCol;
                  console.log(`✅ MATCHED: Production column ${numCol} for message containing 'produc'`);
                }
                else if (msgLower.includes('agua') && colLower.includes('agua')) selectedColumn = numCol;
                else if (msgLower.includes('metros') && (colLower.includes('metro') || colLower.includes('m3'))) selectedColumn = numCol;
                else if (msgLower.includes('volumen') && colLower.includes('volumen')) selectedColumn = numCol;
                else if (msgLower.includes('cantidad') && colLower.includes('cantidad')) selectedColumn = numCol;
                else if (msgLower.includes('valor') && colLower.includes('valor')) selectedColumn = numCol;
                else if (msgLower.includes('turbidez') && colLower.includes('turbidez')) selectedColumn = numCol;
                
                if (selectedColumn) break;
              }
              
              // If no specific match, use the first numeric column
              if (!selectedColumn && numericColumns.length > 0) {
                selectedColumn = numericColumns[0];
                console.log(`🔄 No specific match, using first numeric column: ${selectedColumn}`);
              }
              
              console.log(`✅ FINAL SELECTED column for chart: ${selectedColumn}`);
              console.log(`🎯 Will create chart data from file: ${dataImport.fileName}`);
              
              if (selectedColumn && labelColumn) {
                // Extract data from ALL rows
                for (const row of dataImport.data) {
                  const label = row[labelColumn];
                  const rawValue = row[selectedColumn];
                  
                  if (label && rawValue) {
                    // Clean and parse numeric value
                    const cleanValue = String(rawValue).replace(/[,\s]/g, '');
                    const numericValue = parseFloat(cleanValue);
                    
                    if (!isNaN(numericValue)) {
                      chartData.push({
                        label: String(label).trim(),
                        value: numericValue,
                        category: selectedColumn,
                        unit: selectedColumn.includes('m3') || selectedColumn.includes('metros') ? 'm³' :
                              selectedColumn.includes('NTU') ? 'NTU' :
                              selectedColumn.includes('%') ? '%' : ''
                      });
                    }
                  }
                }
                
                console.log(`🎉 Extracted ${chartData.length} data points from ${dataImport.fileName}`);
                console.log(`📈 Sample data points:`, chartData.slice(0, 3));
                if (chartData.length > 0) break; // Exit once we have valid data
              }
            }
          }
          
          // If chart data found from imports, generate chart immediately
          if (chartData.length > 0) {
            console.log(`Found ${chartData.length} data points from imports, generating chart...`);
            
            try {
              const chartResult = await generateAdvancedChartWithPython(chartData, message, 'bar');
              
              if (chartResult && !chartResult.error) {
                const insights = chartResult.data_insights || [];
                const responseText = `Datos procesados correctamente desde Google Sheets.\n\n${insights.join('\n')}`;
                
                return {
                  response: responseText,
                  chart: chartResult.seaborn_chart,
                  plotlyChart: chartResult.plotly_chart,
                  chartAnalysis: chartResult.analysis,
                  statistics: chartResult.statistics
                };
              }
            } catch (chartError) {
              console.error('Chart generation error:', chartError);
            }
          } else {
            console.log('No suitable data found in imports for chart generation');
          }
        }
        
        // Process water projects data for chart generation
        if (chartData.length === 0 && context.waterProjects && context.waterProjects.length > 0) {
          console.log(`Processing ${context.waterProjects.length} water projects for chart generation`);
          
          const msgLower = message.toLowerCase();
          
          // Determine what aspect of projects to visualize based on the question
          if (msgLower.includes('presupuesto') || msgLower.includes('budget') || msgLower.includes('financ')) {
            // Budget comparison chart
            context.waterProjects.forEach((project: any) => {
              chartData.push({
                label: project.name || `Proyecto ${project.id}`,
                value: parseFloat(project.initialBudget || 0),
                category: project.serviceProvider?.name || 'Sin prestadora'
              });
            });
          } else if (msgLower.includes('gasto') || msgLower.includes('expense') || msgLower.includes('ejecuc')) {
            // Expenses or execution chart
            context.waterProjects.forEach((project: any) => {
              chartData.push({
                label: project.name || `Proyecto ${project.id}`,
                value: parseFloat(project.totalExpenses || 0),
                category: project.status || 'Sin estado'
              });
            });
          } else if (msgLower.includes('estado') || msgLower.includes('status') || msgLower.includes('activ')) {
            // Status distribution chart
            const statusCounts: { [key: string]: number } = {};
            context.waterProjects.forEach((project: any) => {
              const status = project.status || 'Sin estado';
              statusCounts[status] = (statusCounts[status] || 0) + 1;
            });
            Object.entries(statusCounts).forEach(([status, count]) => {
              chartData.push({
                label: status,
                value: count,
                category: 'Estado'
              });
            });
          } else if (msgLower.includes('indicador') || msgLower.includes('indicator')) {
            // Indicators count chart
            context.waterProjects.forEach((project: any) => {
              const indicatorCount = project.indicators?.length || 0;
              if (indicatorCount > 0) {
                chartData.push({
                  label: project.name || `Proyecto ${project.id}`,
                  value: indicatorCount,
                  category: 'Indicadores'
                });
              }
            });
          } else if (msgLower.includes('prestadora') || msgLower.includes('provider') || msgLower.includes('organiz')) {
            // Projects by service provider
            const providerCounts: { [key: string]: number } = {};
            context.waterProjects.forEach((project: any) => {
              const provider = project.serviceProvider?.name || 'Sin prestadora';
              providerCounts[provider] = (providerCounts[provider] || 0) + 1;
            });
            Object.entries(providerCounts).forEach(([provider, count]) => {
              chartData.push({
                label: provider,
                value: count,
                category: 'Proyectos'
              });
            });
          } else {
            // Default: budget comparison
            context.waterProjects.forEach((project: any) => {
              chartData.push({
                label: project.name || `Proyecto ${project.id}`,
                value: parseFloat(project.initialBudget || 0),
                category: project.serviceProvider?.name || 'General'
              });
            });
          }
          
          console.log(`Generated ${chartData.length} data points from water projects`);
        }
        
        // Generate text analysis for other cases
        const textResponse = await analyzeDataWithAI(message, context);
        
        // If no specific data found, process actual form submissions for chart data
        if (chartData.length === 0 && context.submissions && context.submissions.length > 0) {
          for (let index = 0; index < Math.min(context.submissions.length, 8); index++) {
            const submission = context.submissions[index];
            
            // Parse submission data safely
            let submissionData: any = {};
            if (submission.data) {
              if (typeof submission.data === 'string') {
                try {
                  submissionData = JSON.parse(submission.data);
                } catch (parseError) {
                  console.warn(`Skipping submission ${index} due to invalid JSON`);
                  continue;
                }
              } else if (submission.data && typeof submission.data === 'object') {
                submissionData = submission.data;
              }
            }
            
            // Extract meaningful values for visualization
            const municipio = submissionData.municipio || submissionData.nombre_municipio || submissionData.ciudad;
            const habitantes = submissionData.num_habitantes || submissionData.habitantes || submissionData.poblacion;
            const proyecto = submission.projectId || submissionData.proyecto;
            
            // Create data point using real submission values
            const submittedDate = submission.submittedAt ? 
              (typeof submission.submittedAt === 'string' ? submission.submittedAt.split('T')[0] : 
               new Date(submission.submittedAt).toISOString().split('T')[0]) :
              new Date().toISOString().split('T')[0];
            
            const dataPoint = {
              label: municipio || `Envío ${index + 1}`,
              value: parseInt(habitantes) || (index + 1), // Use actual population or submission count
              category: proyecto || 'General',
              date: submittedDate
            };
            
            chartData.push(dataPoint);
          }
        }
        
        // Generate chart only if we have valid data
        if (chartData.length > 0) {
          try {
            // Use advanced Python chart generation with Seaborn, Matplotlib, Pandas, and Plotly
            const advancedChartResult = await generateAdvancedChartWithPython(chartData, message, chartType);
            
            if (advancedChartResult && !advancedChartResult.error) {
              return {
                response: textResponse + "\n\n" + (advancedChartResult.data_insights?.join('\n') || ''),
                chart: advancedChartResult.seaborn_chart,
                plotlyChart: advancedChartResult.plotly_chart,
                chartAnalysis: advancedChartResult.analysis,
                statistics: advancedChartResult.statistics
              };
            } else {
              console.log('Advanced chart generation failed, using fallback SVG');
              // Fallback to SVG generation
              const chartBase64 = generateChartSVG(chartData, message, chartType);
              return {
                response: textResponse,
                chart: chartBase64
              };
            }
          } catch (chartError) {
            console.error('Advanced chart generation failed:', chartError);
            // Fallback to SVG generation
            try {
              const chartBase64 = generateChartSVG(chartData, message, chartType);
              return {
                response: textResponse,
                chart: chartBase64
              };
            } catch (svgError) {
              console.error('SVG chart generation also failed:', svgError);
              return {
                response: textResponse + "\n\nNota: Los datos están disponibles pero hay un problema técnico con la generación del gráfico."
              };
            }
          }
        } else {
          return {
            response: textResponse + "\n\nNota: Para visualizaciones gráficas, necesitamos datos numéricos específicos en los envíos de formularios."
          };
        }
      } catch (chartError) {
        console.error('Error generating chart:', chartError);
        // Fallback to text-only response
        const textResponse = await analyzeDataWithAI(message, context);
        return {
          response: textResponse + "\n\nNota: No se pudo generar el gráfico solicitado debido a problemas con el formato de datos."
        };
      }
    } else {
      // Regular text response
      const textResponse = await analyzeDataWithAI(message, context);
      return { response: textResponse };
    }
  } catch (error) {
    console.error('Error in analyzeDataWithChart:', error);
    throw error;
  }
}

export async function generateDataInsights(data: any[]): Promise<string> {
  try {
    const prompt = `Analiza los siguientes datos de formularios gubernamentales y proporciona insights clave en español:

${JSON.stringify(data.slice(-10), null, 2)}

Proporciona:
1. Tendencias principales
2. Patrones identificados
3. Recomendaciones basadas en datos
4. Posibles alertas o áreas de atención

Responde en formato de lista clara y concisa.`;

    const client = getOpenAIClient();
    const response = await client.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 800,
      temperature: 0.4,
    });

    return response.choices[0].message.content || "No se pudieron generar insights en este momento.";
  } catch (error) {
    console.error('Error generating insights:', error);
    throw new Error('Error al generar insights');
  }
}