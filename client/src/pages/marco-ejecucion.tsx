import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { useActiveProject } from "@/contexts/ActiveProjectContext";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { CheckCircle, Circle, Clock, Target, Activity, TrendingUp, AlertTriangle, Play, Pause, Check } from "lucide-react";
import type { Project, ProjectTask } from "@/../../shared/schema";

interface ProjectProgressData {
  formsCompleted: number;
  totalForms: number;
  submissionsCollected: number;
  targetSubmissions: number;
  dataValidated: number;
  totalDataPoints: number;
  reportsGenerated: number;
  targetReports: number;
  marcoLogicoCompleted: boolean;
  overallProgress: number;
}

interface ProgressIndicator {
  id: string;
  name: string;
  description: string;
  current: number;
  target: number;
  percentage: number;
  status: 'completed' | 'in-progress' | 'pending' | 'at-risk';
  icon: React.ReactNode;
  color: string;
  priority: 'high' | 'medium' | 'low';
}

export default function MarcoEjecucion() {
  const { activeProjectId } = useActiveProject();
  // For demo purposes, always use project 20 as master template
  const [selectedProjectId, setSelectedProjectId] = useState("20");
  const { toast } = useToast();

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Demo mode: Task-based progress always from project 20 (for the checklist section)
  const { data: taskProgress = { completed: 0, inProgress: 0, pending: 0, totalTasks: 0, progressPercentage: 0 } } = useQuery({
    queryKey: ["/api/project-progress-tasks", "20"],
    queryFn: async () => {
      const response = await fetch(`/api/project-progress?projectId=20`);
      return response.json();
    },
    refetchInterval: 2000, // Refrescar cada 2 segundos
  });

  // Original project progress (for the indicators section)
  const { data: progressData, isLoading } = useQuery<ProjectProgressData>({
    queryKey: ["/api/project-progress", selectedProjectId],
    queryFn: async () => {
      const response = await fetch(`/api/project-progress/${selectedProjectId}`);
      return response.json();
    },
    enabled: !!selectedProjectId,
  });

  // Demo mode: Use common tasks for all projects (project 20 as master template)
  const { data: tasks = [], refetch: refetchTasks, isLoading: tasksLoading } = useQuery<ProjectTask[]>({
    queryKey: ["/api/project-tasks", "20"], // Always use project 20 for demo
    queryFn: async () => {
      const response = await fetch(`/api/project-tasks/20`);
      return response.json();
    },
    refetchInterval: 5000, // Refrescar cada 5 segundos
  });

  const initializeTasksMutation = useMutation({
    mutationFn: async () => {
      // Demo mode: Always initialize for project 20 (master template)
      const response = await apiRequest("POST", `/api/project-tasks/20/initialize`, {});
      return response.json();
    },
    onSuccess: () => {
      refetchTasks();
      toast({
        title: "Tareas inicializadas",
        description: "Se han creado las tareas comunes para demostración.",
      });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const response = await apiRequest("PUT", `/api/project-tasks/${id}`, { status });
      return response.json();
    },
    onSuccess: () => {
      refetchTasks();
      queryClient.invalidateQueries({ queryKey: ["/api/project-progress-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/project-tasks"] });
    },
  });

  const getProgressIndicators = (data: ProjectProgressData | undefined): ProgressIndicator[] => {
    if (!data) return [];

    return [
      {
        id: 'forms',
        name: 'Formularios Creados',
        description: 'Diseño y configuración de formularios de recolección de datos',
        current: data.formsCompleted,
        target: data.totalForms || 5,
        percentage: Math.round((data.formsCompleted / (data.totalForms || 5)) * 100),
        status: data.formsCompleted >= (data.totalForms || 5) ? 'completed' : 
                data.formsCompleted > 0 ? 'in-progress' : 'pending',
        icon: <Circle className="h-5 w-5" />,
        color: 'blue',
        priority: 'high'
      },
      {
        id: 'submissions',
        name: 'Datos Recolectados',
        description: 'Envíos de formularios recibidos del trabajo de campo',
        current: data.submissionsCollected,
        target: data.targetSubmissions || 100,
        percentage: Math.round((data.submissionsCollected / (data.targetSubmissions || 100)) * 100),
        status: data.submissionsCollected >= (data.targetSubmissions || 100) ? 'completed' : 
                data.submissionsCollected > (data.targetSubmissions || 100) * 0.75 ? 'in-progress' :
                data.submissionsCollected > 0 ? 'in-progress' : 'pending',
        icon: <Activity className="h-5 w-5" />,
        color: 'green',
        priority: 'high'
      },
      {
        id: 'validation',
        name: 'Validación de Datos',
        description: 'Revisión y aprobación de datos recolectados',
        current: data.dataValidated,
        target: data.totalDataPoints || 50,
        percentage: Math.round((data.dataValidated / (data.totalDataPoints || 50)) * 100),
        status: data.dataValidated >= (data.totalDataPoints || 50) ? 'completed' : 
                data.dataValidated > (data.totalDataPoints || 50) * 0.5 ? 'in-progress' :
                data.submissionsCollected > 10 && data.dataValidated === 0 ? 'at-risk' : 'pending',
        icon: <CheckCircle className="h-5 w-5" />,
        color: 'orange',
        priority: 'medium'
      },
      {
        id: 'reports',
        name: 'Reportes Generados',
        description: 'Informes y análisis producidos para stakeholders',
        current: data.reportsGenerated,
        target: data.targetReports || 3,
        percentage: Math.round((data.reportsGenerated / (data.targetReports || 3)) * 100),
        status: data.reportsGenerated >= (data.targetReports || 3) ? 'completed' : 
                data.reportsGenerated > 0 ? 'in-progress' : 'pending',
        icon: <TrendingUp className="h-5 w-5" />,
        color: 'purple',
        priority: 'medium'
      },
      {
        id: 'marco-logico',
        name: 'Marco Lógico',
        description: 'Matriz de planificación estratégica del proyecto',
        current: data.marcoLogicoCompleted ? 1 : 0,
        target: 1,
        percentage: data.marcoLogicoCompleted ? 100 : 0,
        status: data.marcoLogicoCompleted ? 'completed' : 'pending',
        icon: <Target className="h-5 w-5" />,
        color: 'indigo',
        priority: 'low'
      }
    ];
  };

  const indicators = getProgressIndicators(progressData);
  const overallProgress = progressData?.overallProgress || 0;
  const currentProject = projects.find(p => p.id.toString() === selectedProjectId);
  const filteredProjects = projects.filter(p => 
    !p.name.toLowerCase().includes('dashboard google sheets') && 
    !p.name.toLowerCase().includes('subido')
  );

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'in-progress': return <Clock className="h-5 w-5 text-blue-600" />;
      case 'at-risk': return <AlertTriangle className="h-5 w-5 text-red-600" />;
      case 'pending': return <Circle className="h-5 w-5 text-gray-400" />;
      default: return <Circle className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed': return <Badge className="bg-green-100 text-green-800">Completado</Badge>;
      case 'in-progress': return <Badge className="bg-blue-100 text-blue-800">En Progreso</Badge>;
      case 'at-risk': return <Badge className="bg-red-100 text-red-800">En Riesgo</Badge>;
      case 'pending': return <Badge className="bg-gray-100 text-gray-600">Pendiente</Badge>;
      default: return <Badge className="bg-gray-100 text-gray-600">Pendiente</Badge>;
    }
  };

  const getOverallStatus = (progress: number) => {
    if (progress >= 100) return { label: "Completado", color: "bg-green-100 text-green-800" };
    if (progress >= 75) return { label: "Avanzado", color: "bg-blue-100 text-blue-800" };
    if (progress >= 50) return { label: "En Progreso", color: "bg-yellow-100 text-yellow-800" };
    if (progress >= 25) return { label: "Iniciando", color: "bg-orange-100 text-orange-800" };
    return { label: "Sin Iniciar", color: "bg-gray-100 text-gray-600" };
  };

  const overallStatus = getOverallStatus(overallProgress);

  const handleTaskStatusChange = (taskId: number, newStatus: string) => {
    updateTaskMutation.mutate({ id: taskId, status: newStatus });
  };

  const getTasksByCategory = (category: string) => {
    return tasks.filter(task => task.category === category);
  };

  const categoryNames = {
    'forms': 'Formularios',
    'submissions': 'Recolección de Datos',
    'validation': 'Validación de Datos',
    'reports': 'Reportes',
    'marco-logico': 'Marco Lógico'
  };

  const getStatusButton = (task: ProjectTask) => {
    const statusConfig = {
      'pending': { label: 'Pendiente', icon: Circle, color: 'bg-gray-100 text-gray-600 hover:bg-gray-200' },
      'in-progress': { label: 'En Progreso', icon: Play, color: 'bg-blue-100 text-blue-600 hover:bg-blue-200' },
      'completed': { label: 'Completada', icon: Check, color: 'bg-green-100 text-green-600 hover:bg-green-200' }
    };

    const config = statusConfig[task.status as keyof typeof statusConfig] || statusConfig.pending;
    const Icon = config.icon;

    return (
      <Button
        variant="ghost"
        size="sm"
        className={`${config.color} transition-colors`}
        onClick={() => {
          const nextStatus = 
            task.status === 'pending' ? 'in-progress' :
            task.status === 'in-progress' ? 'completed' : 'pending';
          handleTaskStatusChange(task.id, nextStatus);
        }}
      >
        <Icon className="h-4 w-4 mr-2" />
        {config.label}
      </Button>
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Marco de Ejecución</h1>
        <p className="text-gray-600">Seguimiento de logros e indicadores de progreso del proyecto</p>
      </div>

      {/* Project Selector */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">Proyecto a Evaluar</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
              <SelectTrigger className="w-96">
                <SelectValue placeholder="Seleccionar proyecto" />
              </SelectTrigger>
              <SelectContent>
                {filteredProjects.map((project) => (
                  <SelectItem key={project.id} value={project.id.toString()}>
                    {project.name} {project.id === 20 && "✓ (Con tareas)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {currentProject && (
              <div className="flex gap-2">
                <Badge variant="outline" className="px-3 py-1">
                  {currentProject.entity || "Sin entidad"}
                </Badge>
                <Badge className={overallStatus.color}>
                  {overallStatus.label}
                </Badge>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Overall Progress */}
      {selectedProjectId && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              Progreso General del Proyecto
              <Badge variant="outline" className="text-lg px-4 py-2">
                {taskProgress.progressPercentage}%
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Progress value={taskProgress.progressPercentage} className="h-4" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                <div className="p-4 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">
                    {taskProgress.completed}
                  </div>
                  <div className="text-sm text-green-600">Completados</div>
                </div>
                <div className="p-4 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">
                    {taskProgress.inProgress}
                  </div>
                  <div className="text-sm text-blue-600">En Progreso</div>
                </div>
                <div className="p-4 bg-gray-50 rounded-lg">
                  <div className="text-2xl font-bold text-gray-600">
                    {taskProgress.pending}
                  </div>
                  <div className="text-sm text-gray-600">Pendientes</div>
                </div>
              </div>
              <div className="text-xs text-gray-500 text-center">
                Basado en {taskProgress.totalTasks} tareas del Marco de Ejecución
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tasks Checklist */}
      {selectedProjectId && (
        <>
          <Card className="mb-6 bg-blue-50 border-blue-200">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <CheckCircle className="h-5 w-5 text-blue-600" />
                <div>
                  <h3 className="font-semibold text-blue-900">Checklist de Tareas del Proyecto</h3>
                  <p className="text-sm text-blue-700">
                    Haz clic en los botones de estado para marcar tareas como completadas
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList className="grid w-full grid-cols-6 sticky top-0 bg-white z-10">
            <TabsTrigger value="overview">Resumen</TabsTrigger>
            <TabsTrigger value="forms">Formularios ({getTasksByCategory('forms').length})</TabsTrigger>
            <TabsTrigger value="submissions">Recolección ({getTasksByCategory('submissions').length})</TabsTrigger>
            <TabsTrigger value="validation">Validación ({getTasksByCategory('validation').length})</TabsTrigger>
            <TabsTrigger value="reports">Reportes ({getTasksByCategory('reports').length})</TabsTrigger>
            <TabsTrigger value="marco-logico">Marco Lógico ({getTasksByCategory('marco-logico').length})</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <Card>
              <CardContent className="text-center py-12">
                <Target className="h-16 w-16 text-gray-400 mx-auto mb-6" />
                <h3 className="text-xl font-semibold text-gray-600 mb-4">
                  Marco de Ejecución - Sistema Demo
                </h3>
                <p className="text-gray-500 mb-6 max-w-md mx-auto">
                  Inicializa las 15 tareas específicas del sector agua para comenzar el seguimiento del proyecto
                </p>
                <Button 
                  onClick={() => initializeTasksMutation.mutate()}
                  disabled={initializeTasksMutation.isPending}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 text-lg"
                >
                  {initializeTasksMutation.isPending ? 'Creando Tareas...' : 'Crear Tareas del Proyecto'}
                </Button>
                <div className="mt-4 text-sm text-gray-400">
                  Sistema Demo - Tareas compartidas para todos los proyectos
                </div>
                <div className="mt-2 text-xs text-blue-600">
                  Tareas actuales: {tasks.length} | Estado carga: {tasksLoading ? 'Cargando...' : 'Listo'}
                </div>
              </CardContent>
            </Card>
            {tasks.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6 mt-6">
                {indicators.map((indicator) => (
                <Card key={indicator.id} className="border-l-4 border-l-blue-500">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        {getStatusIcon(indicator.status)}
                        <div>
                          <CardTitle className="text-lg">{indicator.name}</CardTitle>
                          <p className="text-sm text-gray-600 mt-1">{indicator.description}</p>
                        </div>
                      </div>
                      <Badge 
                        className={`text-xs ${
                          indicator.priority === 'high' ? 'bg-red-100 text-red-800' :
                          indicator.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {indicator.priority === 'high' ? 'Alta' : 
                         indicator.priority === 'medium' ? 'Media' : 'Baja'} Prioridad
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-2xl font-bold">
                        {indicator.current}/{indicator.target}
                      </span>
                      <span className="text-lg font-semibold text-gray-600">
                        {indicator.percentage}%
                      </span>
                    </div>
                    
                    <Progress 
                      value={Math.min(indicator.percentage, 100)} 
                      className="h-3"
                    />
                    
                    <div className="flex justify-between items-center">
                      {getStatusBadge(indicator.status)}
                      <span className="text-xs text-gray-500">
                        Meta: {indicator.target}
                      </span>
                    </div>
                  </CardContent>
                </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Task tabs for each category */}
          {(['forms', 'submissions', 'validation', 'reports', 'marco-logico'] as const).map((category) => (
            <TabsContent key={category} value={category}>
              <Card>
                <CardHeader>
                  <div className="flex justify-between items-center">
                    <CardTitle className="flex items-center gap-2">
                      {categoryNames[category]}
                      <Badge variant="outline">
                        {getTasksByCategory(category).length} tareas
                      </Badge>
                    </CardTitle>
                    <div className="flex gap-2">
                      {getTasksByCategory(category).length > 0 && (
                        <Badge className="bg-green-100 text-green-700">
                          {getTasksByCategory(category).filter(t => t.status === 'completed').length} completadas
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {tasksLoading ? (
                    <div className="text-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                      <p className="text-gray-500">Cargando tareas...</p>
                    </div>
                  ) : getTasksByCategory(category).length === 0 ? (
                    <div className="text-center py-8">
                      <Target className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold text-gray-600 mb-2">
                        No hay tareas en esta categoría
                      </h3>
                      <p className="text-gray-500">
                        Ve a la pestaña "Resumen" para crear las tareas del proyecto
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {getTasksByCategory(category).map((task) => (
                        <div key={task.id} className={`flex items-center justify-between p-6 border-2 rounded-lg transition-all duration-200 ${
                          task.status === 'completed' ? 'bg-green-50 border-green-200' :
                          task.status === 'in-progress' ? 'bg-blue-50 border-blue-200' :
                          'bg-gray-50 border-gray-200 hover:border-gray-300 hover:bg-gray-100'
                        }`}>
                        <div className="flex-1">
                          <div className="flex items-center gap-3">
                            <div className={`w-3 h-3 rounded-full ${
                              task.priority === 'high' ? 'bg-red-500' :
                              task.priority === 'medium' ? 'bg-yellow-500' : 'bg-gray-400'
                            }`} />
                            <h4 className="font-medium text-lg">{task.taskName}</h4>
                            <Badge className={`text-xs font-medium ${
                              task.priority === 'high' ? 'bg-red-100 text-red-700' :
                              task.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                              'bg-gray-100 text-gray-600'
                            }`}>
                              Prioridad {task.priority === 'high' ? 'Alta' : 
                               task.priority === 'medium' ? 'Media' : 'Baja'}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600 mt-1 ml-5">{task.description}</p>
                          {task.completedAt && (
                            <p className="text-xs text-green-600 mt-1 ml-5">
                              Completada: {new Date(task.completedAt).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          {getStatusButton(task)}
                          {task.status === 'completed' && (
                            <Badge className="bg-green-100 text-green-700 text-xs">
                              ✓ Completada
                            </Badge>
                          )}
                        </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          ))}
          </Tabs>
        </>
      )}

      {!selectedProjectId && (
        <Card>
          <CardContent className="p-12 text-center">
            <Target className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">
              Selecciona un Proyecto
            </h3>
            <p className="text-gray-500">
              Elige un proyecto para ver su marco de ejecución y seguimiento de logros
            </p>
          </CardContent>
        </Card>
      )}

      {/* Debug Info */}
      {selectedProjectId && (
        <Card className="mt-4 border-dashed">
          <CardContent className="p-4">
            <p className="text-xs text-gray-500">
              Debug: Proyecto {selectedProjectId} - {tasks.length} tareas cargadas
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}