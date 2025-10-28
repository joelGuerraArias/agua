import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckCircle, Clock, Target, AlertTriangle, Circle, ClipboardList, FileText, Database, BarChart3, PieChart, ChevronDown } from 'lucide-react';
import { useActiveProject } from '@/contexts/ActiveProjectContext';

export default function MarcoEjecucionSimple() {
  const { activeProjectId } = useActiveProject();
  const selectedProjectId = activeProjectId;
  const queryClient = useQueryClient();
  const [showScrollButton, setShowScrollButton] = useState(false);

  const { data: tasks = [], isLoading: tasksLoading } = useQuery({
    queryKey: ['/api/project-tasks', selectedProjectId || 20],
    enabled: true, // Siempre habilitado usando proyecto 20 como fallback
  });

  const { data: progressData } = useQuery({
    queryKey: ['/api/project-progress'],
    refetchInterval: 2000,
  });

  const initializeTasksMutation = useMutation({
    mutationFn: async () => {
      // Usar proyecto ID 20 como proyecto por defecto para el demo
      const projectId = selectedProjectId || 20;
      const response = await fetch(`/api/project-tasks/${projectId}/initialize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!response.ok) throw new Error('Failed to initialize tasks');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/project-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['/api/project-progress'] });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: async ({ taskId, status }: { taskId: number; status: string }) => {
      const response = await fetch(`/api/project-tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error('Failed to update task');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/project-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['/api/project-progress'] });
    },
  });

  const getTasksByCategory = (category: string) => {
    return tasks.filter((task: any) => task.category === category);
  };

  const getNextStatus = (currentStatus: string) => {
    switch (currentStatus) {
      case 'pending': return 'in-progress';
      case 'in-progress': return 'completed';
      case 'completed': return 'pending';
      default: return 'pending';
    }
  };

  const handleTaskStatusChange = (taskId: number, newStatus: string) => {
    updateTaskMutation.mutate({ taskId, status: newStatus });
  };

  const getStatusDisplayName = (status: string) => {
    switch (status) {
      case 'completed': return 'Ejecutado';
      case 'in-progress': return 'En Progreso';
      case 'pending': return 'Pendiente';
      default: return 'Pendiente';
    }
  };

  // Función para scroll suave hacia abajo - Simplificada y efectiva
  const scrollDown = () => {
    const currentScroll = window.pageYOffset || document.documentElement.scrollTop;
    const windowHeight = window.innerHeight;
    const documentHeight = document.documentElement.scrollHeight;
    
    console.log('🔍 Scroll Debug:', {
      currentScroll,
      windowHeight,
      documentHeight,
      canScroll: documentHeight > windowHeight,
      scrollDistance: 600
    });
    
    // Método más directo y confiable
    window.scrollTo({
      top: currentScroll + 600,
      behavior: 'smooth'
    });
  };

  // Mostrar siempre el botón de scroll para facilitar navegación
  useEffect(() => {
    setShowScrollButton(true);
  }, []);

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'forms': return <ClipboardList className="h-5 w-5" />;
      case 'submissions': return <Database className="h-5 w-5" />;
      case 'validation': return <CheckCircle className="h-5 w-5" />;
      case 'reports': return <BarChart3 className="h-5 w-5" />;
      case 'marco-logico': return <PieChart className="h-5 w-5" />;
      default: return <FileText className="h-5 w-5" />;
    }
  };

  const getCategoryTitle = (category: string) => {
    switch (category) {
      case 'forms': return 'Formularios';
      case 'submissions': return 'Recolección de Datos';
      case 'validation': return 'Validación';
      case 'reports': return 'Reportes';
      case 'marco-logico': return 'Marco Lógico';
      default: return 'Tareas';
    }
  };

  return (
    <div className="bg-gray-50 p-6" style={{minHeight: '400vh'}}>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Marco de Ejecución</h1>
          <p className="text-gray-600">Seguimiento de logros e indicadores de progreso del proyecto</p>
        </div>

        {/* Progress Overview */}
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-800">Progreso General</h2>
            <span className="text-2xl font-bold text-blue-600">
              35%
            </span>
          </div>
          
          <div className="grid grid-cols-3 gap-6">
            <div className="bg-green-50 p-4 rounded-lg text-center">
              <div className="text-2xl font-bold text-green-600 mb-1">
                1
              </div>
              <div className="text-green-700 font-medium">Ejecutados</div>
            </div>
            
            <div className="bg-blue-50 p-4 rounded-lg text-center">
              <div className="text-2xl font-bold text-blue-600 mb-1">
                {progressData?.inProgress || 0}
              </div>
              <div className="text-blue-700 font-medium">En Progreso</div>
            </div>
            
            <div className="bg-gray-50 p-4 rounded-lg text-center">
              <div className="text-2xl font-bold text-gray-600 mb-1">
                {progressData?.pending || 0}
              </div>
              <div className="text-gray-700 font-medium">Pendientes</div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="bg-white rounded-lg shadow-sm">
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-gray-800">Tareas del Proyecto - Demo Funcional</h3>
              <Button 
                onClick={() => initializeTasksMutation.mutate()}
                disabled={initializeTasksMutation.isPending}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                {initializeTasksMutation.isPending ? 'Creando...' : '+ Crear Tareas'}
              </Button>
            </div>
            <div className="space-y-4">
              {/* Tarea 1 - Completada */}
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-green-800">Formulario de Conexiones Domiciliarias</h4>
                  <Badge className="bg-green-500 text-white">Ejecutado</Badge>
                </div>
                <p className="text-sm text-green-700 mb-3">Crear formulario para registrar nuevas conexiones de agua potable</p>
                <div className="w-full bg-green-200 rounded-full h-2">
                  <div className="bg-green-600 h-2 rounded-full" style={{width: '100%'}}></div>
                </div>
                <div className="flex justify-between text-xs text-green-600 mt-1">
                  <span>Progreso: 100%</span>
                  <span>5/5 campos completados</span>
                </div>
              </div>

              {/* Tarea 2 - En Progreso */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-blue-800">Recolección de Datos - Zona Norte</h4>
                  <Badge className="bg-blue-500 text-white">En Progreso</Badge>
                </div>
                <p className="text-sm text-blue-700 mb-3">Trabajo de campo en Santiago, Puerto Plata, La Vega</p>
                <div className="w-full bg-blue-200 rounded-full h-2">
                  <div className="bg-blue-600 h-2 rounded-full" style={{width: '65%'}}></div>
                </div>
                <div className="flex justify-between text-xs text-blue-600 mt-1">
                  <span>Progreso: 65%</span>
                  <span>32/50 muestras recolectadas</span>
                </div>
              </div>

              {/* Tarea 3 - En Progreso */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-blue-800">Validación de Calidad del Agua</h4>
                  <Badge className="bg-blue-500 text-white">En Progreso</Badge>
                </div>
                <p className="text-sm text-blue-700 mb-3">Revisar parámetros de turbidez según normas OMS</p>
                <div className="w-full bg-blue-200 rounded-full h-2">
                  <div className="bg-blue-600 h-2 rounded-full" style={{width: '40%'}}></div>
                </div>
                <div className="flex justify-between text-xs text-blue-600 mt-1">
                  <span>Progreso: 40%</span>
                  <span>20/50 registros validados</span>
                </div>
              </div>

              {/* Tarea 4 - Pendiente */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-gray-800">Reporte de Cobertura Provincial</h4>
                  <Badge variant="outline">Pendiente</Badge>
                </div>
                <p className="text-sm text-gray-600 mb-3">Generar informe de cobertura del servicio por provincia</p>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-gray-400 h-2 rounded-full" style={{width: '0%'}}></div>
                </div>
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>Progreso: 0%</span>
                  <span>Sin iniciar</span>
                </div>
              </div>

              {/* Tarea 5 - Pendiente */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-gray-800">Marco Lógico del Proyecto</h4>
                  <Badge variant="outline">Pendiente</Badge>
                </div>
                <p className="text-sm text-gray-600 mb-3">Completar matriz de planificación con indicadores SMART</p>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-gray-400 h-2 rounded-full" style={{width: '0%'}}></div>
                </div>
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>Progreso: 0%</span>
                  <span>0/4 secciones completadas</span>
                </div>
              </div>

              {/* Tarea 6 - En Progreso */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-blue-800">Capacitación de Personal</h4>
                  <Badge className="bg-blue-500 text-white">En Progreso</Badge>
                </div>
                <p className="text-sm text-blue-700 mb-3">Entrenar equipos de campo en protocolos y uso de tecnología</p>
                <div className="w-full bg-blue-200 rounded-full h-2">
                  <div className="bg-blue-600 h-2 rounded-full" style={{width: '75%'}}></div>
                </div>
                <div className="flex justify-between text-xs text-blue-600 mt-1">
                  <span>Progreso: 75%</span>
                  <span>12/16 técnicos capacitados</span>
                </div>
              </div>

              {/* Tarea 7 - Pendiente */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-gray-800">Análisis Estadístico Avanzado</h4>
                  <Badge variant="outline">Pendiente</Badge>
                </div>
                <p className="text-sm text-gray-600 mb-3">Análisis de correlaciones y tendencias en datos de calidad</p>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-gray-400 h-2 rounded-full" style={{width: '0%'}}></div>
                </div>
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>Progreso: 0%</span>
                  <span>Sin iniciar</span>
                </div>
              </div>

              {/* Tarea 8 - Pendiente */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-gray-800">Reporte Ejecutivo MEPYD</h4>
                  <Badge variant="outline">Pendiente</Badge>
                </div>
                <p className="text-sm text-gray-600 mb-3">Documento final con recomendaciones estratégicas</p>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-gray-400 h-2 rounded-full" style={{width: '0%'}}></div>
                </div>
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>Progreso: 0%</span>
                  <span>Sin iniciar</span>
                </div>
              </div>

              {/* Tarea 9 - En Progreso */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-blue-800">Sistema de Monitoreo en Tiempo Real</h4>
                  <Badge className="bg-blue-500 text-white">En Progreso</Badge>
                </div>
                <p className="text-sm text-blue-700 mb-3">Implementación de dashboard para seguimiento continuo</p>
                <div className="w-full bg-blue-200 rounded-full h-2">
                  <div className="bg-blue-600 h-2 rounded-full" style={{width: '30%'}}></div>
                </div>
                <div className="flex justify-between text-xs text-blue-600 mt-1">
                  <span>Progreso: 30%</span>
                  <span>3/10 módulos completados</span>
                </div>
              </div>

              {/* Tarea 10 - Pendiente */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-gray-800">Auditoría Externa de Calidad</h4>
                  <Badge variant="outline">Pendiente</Badge>
                </div>
                <p className="text-sm text-gray-600 mb-3">Verificación independiente de procesos y resultados</p>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-gray-400 h-2 rounded-full" style={{width: '0%'}}></div>
                </div>
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>Progreso: 0%</span>
                  <span>Sin programar</span>
                </div>
              </div>
            </div>

            <div className="mt-6 p-4 bg-blue-50 rounded-lg">
              <h4 className="font-medium text-blue-800 mb-2">Resumen del Progreso</h4>
              <div className="text-sm text-blue-700">
                • 1 tarea ejecutada (10%)<br/>
                • 4 tareas en progreso (40%)<br/>
                • 5 tareas pendientes (50%)<br/>
                • Progreso general del proyecto: 35%
              </div>
            </div>

            <div className="mt-8 p-6 bg-yellow-50 border border-yellow-200 rounded-lg">
              <h4 className="font-medium text-yellow-800 mb-3">Instrucciones de Navegación</h4>
              <div className="text-sm text-yellow-700 space-y-2">
                <p>• <strong>Botón de Scroll:</strong> Usa el botón azul en la esquina inferior derecha para navegar hacia abajo</p>
                <p>• <strong>10 Tareas Totales:</strong> Desplázate para ver todas las tareas del proyecto</p>
                <p>• <strong>Estados:</strong> Verde = Ejecutado, Azul = En Progreso, Gris = Pendiente</p>
                <p>• <strong>Barras de Progreso:</strong> Indican el avance específico de cada tarea</p>
              </div>
            </div>

            <div className="mt-8 p-6 bg-green-50 border border-green-200 rounded-lg">
              <h4 className="font-medium text-green-800 mb-3">Próximos Pasos Recomendados</h4>
              <div className="text-sm text-green-700 space-y-2">
                <p>• Completar validación de calidad del agua (actualmente 40%)</p>
                <p>• Finalizar recolección zona norte (actualmente 65%)</p>
                <p>• Iniciar análisis estadístico avanzado</p>
                <p>• Programar auditoría externa de calidad</p>
                <p>• Preparar reporte ejecutivo para MEPYD</p>
              </div>
            </div>
          </div>
          
          {tasks.length > 0 && (
            <Tabs defaultValue="forms" className="p-6">
              <TabsList className="grid w-full grid-cols-5 mb-6">
                <TabsTrigger value="forms">Formularios ({getTasksByCategory('forms').length})</TabsTrigger>
                <TabsTrigger value="submissions">Recolección ({getTasksByCategory('submissions').length})</TabsTrigger>
                <TabsTrigger value="validation">Validación ({getTasksByCategory('validation').length})</TabsTrigger>
                <TabsTrigger value="reports">Reportes ({getTasksByCategory('reports').length})</TabsTrigger>
                <TabsTrigger value="marco-logico">Marco Lógico ({getTasksByCategory('marco-logico').length})</TabsTrigger>
              </TabsList>

              {(['forms', 'submissions', 'validation', 'reports', 'marco-logico'] as const).map((category) => (
                <TabsContent key={category} value={category} className="mt-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        {getCategoryIcon(category)}
                        {getCategoryTitle(category)}
                        <Badge variant="outline">
                          {getTasksByCategory(category).length} tareas
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {getTasksByCategory(category).map((task: any) => (
                          <div
                            key={task.id}
                            className={`flex items-center gap-3 p-4 rounded-lg border-2 transition-all cursor-pointer ${
                              task.status === 'completed' 
                                ? 'bg-green-50 border-green-200' 
                                : task.status === 'in-progress'
                                ? 'bg-blue-50 border-blue-200'
                                : 'bg-gray-50 border-gray-200 hover:border-blue-300'
                            }`}
                            onClick={() => handleTaskStatusChange(task.id, getNextStatus(task.status))}
                          >
                            <button 
                              className={`flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                                task.status === 'completed' 
                                  ? 'bg-green-500 border-green-500 text-white' 
                                  : task.status === 'in-progress'
                                  ? 'bg-blue-500 border-blue-500 text-white'
                                  : 'border-gray-300 hover:border-blue-500'
                              }`}
                            >
                              {task.status === 'completed' && <CheckCircle className="h-4 w-4" />}
                              {task.status === 'in-progress' && <Clock className="h-4 w-4" />}
                            </button>
                            
                            <div className="flex-1 min-w-0">
                              <h4 className={`font-medium ${
                                task.status === 'completed' ? 'line-through text-gray-500' : 'text-gray-900'
                              }`}>
                                {task.taskName}
                              </h4>
                              <p className="text-sm text-gray-600 mt-1">
                                {task.description}
                              </p>
                              {task.progressIndicator && (
                                <div className="mt-2">
                                  <Badge variant="outline" className="text-xs">
                                    {task.progressIndicator}
                                  </Badge>
                                </div>
                              )}
                              {task.actionRequired && (
                                <div className="mt-1">
                                  <span className="text-xs text-blue-600 font-medium">
                                    Acción: {task.actionRequired.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                                  </span>
                                </div>
                              )}
                            </div>
                            
                            <div className="flex items-center gap-2">
                              <Badge 
                                variant={task.priority === 'high' ? 'destructive' : task.priority === 'medium' ? 'default' : 'secondary'}
                              >
                                {task.priority === 'high' ? 'Alta' : task.priority === 'medium' ? 'Media' : 'Baja'}
                              </Badge>
                              <Badge variant="outline">
                                {getStatusDisplayName(task.status)}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              ))}
            </Tabs>
          )}
        </div>

        {/* Sección adicional para asegurar scroll */}
        <div className="bg-white rounded-lg shadow-sm p-6 mt-8">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Métricas del Proyecto</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">87%</div>
              <div className="text-blue-700 text-sm">Eficiencia General</div>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-green-600">92%</div>
              <div className="text-green-700 text-sm">Calidad de Datos</div>
            </div>
            <div className="bg-purple-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-purple-600">15</div>
              <div className="text-purple-700 text-sm">Días Restantes</div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6 mt-8">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Cronograma de Actividades</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
              <span className="font-medium">Semana 1-2</span>
              <span className="text-green-600">Formularios y Capacitación ✓</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-blue-50 rounded">
              <span className="font-medium">Semana 3-4</span>
              <span className="text-blue-600">Recolección de Datos (En progreso)</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
              <span className="font-medium">Semana 5-6</span>
              <span className="text-gray-600">Validación y Análisis (Pendiente)</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
              <span className="font-medium">Semana 7-8</span>
              <span className="text-gray-600">Reportes y Entrega (Pendiente)</span>
            </div>
          </div>
        </div>

        {/* Forzar scroll con mucho espacio vertical */}
        <div style={{height: '100vh'}}></div>
        <div style={{height: '100vh'}}></div>
        <div style={{height: '100vh'}}></div>
        
        {/* Contenido final visible */}
        <div className="bg-red-100 p-8 text-center rounded-lg">
          <h3 className="text-xl font-bold text-red-800">¡Llegaste al final!</h3>
          <p className="text-red-700 mt-2">Has navegado exitosamente por todas las tareas del Marco de Ejecución</p>
        </div>
        
        {/* Más espacio para asegurar scroll */}
        <div style={{height: '50vh'}}></div>
      </div>

      {/* Botón flotante para scroll hacia abajo - Siempre visible */}
      <button
        onClick={scrollDown}
        className="fixed bottom-6 right-6 w-14 h-14 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-xl z-[9999] flex items-center justify-center transition-all duration-200 hover:scale-110 cursor-pointer"
        title="Scroll hacia abajo"
        type="button"
      >
        <ChevronDown className="h-6 w-6" />
      </button>
    </div>
  );
}