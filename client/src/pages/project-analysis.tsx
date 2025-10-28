import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import Header from "@/components/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import ChartContainer from "@/components/chart-container";
import MapChart from "@/components/map-chart";
import { 
  ArrowLeft, 
  BarChart3, 
  DollarSign, 
  Target, 
  Users, 
  MapPin, 
  FileText,
  Calendar,
  TrendingUp,
  Droplets,
  CheckCircle,
  Clock,
  Image as ImageIcon,
  ListTodo,
  Circle,
  CircleDot,
  CircleCheck
} from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { useActiveProject } from "@/contexts/ActiveProjectContext";

// Helper function to format numbers without unnecessary decimals
function formatNumber(value: number | string, maxDecimals: number = 0): string {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '0';
  
  // Check if the number is effectively an integer (no significant decimal part)
  if (Math.floor(num) === num) {
    return Math.floor(num).toString();
  }
  
  // For numbers with decimals, format with maxDecimals
  return num.toFixed(maxDecimals);
}

export default function ProjectAnalysis() {
  const [location, setLocation] = useLocation();
  const [projectId, setProjectId] = useState<number | null>(null);
  const { activeProjectId, setActiveProject } = useActiveProject();

  // Get project ID from URL and immediately sync ID with context (without name yet)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    if (id) {
      const newId = parseInt(id);
      setProjectId(newId);
      
      // Immediately update context with just the ID to prevent navigation loops
      // Name will be updated when project data loads
      if (activeProjectId !== newId) {
        setActiveProject(newId, null);
      }
    }
  }, [location, activeProjectId, setActiveProject]);

  // Fetch project data
  const { data: project, isLoading: projectLoading } = useQuery({
    queryKey: ["/api/water-projects", projectId],
    queryFn: async () => {
      if (!projectId) return null;
      const response = await fetch(`/api/water-projects/${projectId}`, { credentials: 'include' });
      return response.json();
    },
    enabled: !!projectId
  });

  // When project loads, update the name in context
  useEffect(() => {
    if (project && projectId) {
      setActiveProject(projectId, project.name);
    }
  }, [project, projectId, setActiveProject]);

  // When active project changes from dropdown (not from this page), navigate
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlId = params.get('id');
    const urlIdNum = urlId ? parseInt(urlId) : null;
    
    // Only navigate if activeProjectId changed AND it's different from current URL
    if (activeProjectId && urlIdNum && activeProjectId !== urlIdNum) {
      setLocation(`/project-analysis?id=${activeProjectId}`);
    }
  }, [activeProjectId, setLocation]);

  // Fetch indicators
  const { data: indicators = [] } = useQuery({
    queryKey: ["/api/water-projects", projectId, "indicators"],
    queryFn: async () => {
      if (!projectId) return [];
      const response = await fetch(`/api/water-projects/${projectId}/indicators`, { credentials: 'include' });
      return response.json();
    },
    enabled: !!projectId
  });

  // Fetch expenses
  const { data: expenses = [] } = useQuery({
    queryKey: ["/api/water-projects", projectId, "expenses"],
    queryFn: async () => {
      if (!projectId) return [];
      const response = await fetch(`/api/water-projects/${projectId}/expenses`, { credentials: 'include' });
      return response.json();
    },
    enabled: !!projectId
  });

  // Fetch team members
  const { data: teamMembers = [] } = useQuery({
    queryKey: ["/api/water-projects", projectId, "team"],
    queryFn: async () => {
      if (!projectId) return [];
      const response = await fetch(`/api/water-projects/${projectId}/team`, { credentials: 'include' });
      return response.json();
    },
    enabled: !!projectId
  });

  // Fetch forms related to this project
  const { data: forms = [] } = useQuery({
    queryKey: ["/api/forms", projectId],
    queryFn: async () => {
      const response = await fetch(`/api/forms?waterProjectId=${projectId}`, { credentials: 'include' });
      return response.json();
    },
    enabled: !!projectId
  });

  // Fetch data imports/dashboards related to this project
  const { data: dashboards = [] } = useQuery({
    queryKey: ["/api/data-imports", projectId],
    queryFn: async () => {
      const response = await fetch(`/api/data-imports?waterProjectId=${projectId}`, { credentials: 'include' });
      return response.json();
    },
    enabled: !!projectId
  });

  // Fetch GeoJSON layers (maps)
  const { data: mapLayers = [] } = useQuery({
    queryKey: ["/api/geojson-layers", projectId],
    queryFn: async () => {
      const response = await fetch(`/api/geojson-layers?activeProjectId=${projectId}`, { credentials: 'include' });
      return response.json();
    },
    enabled: !!projectId
  });

  // Fetch project tasks (timeline tasks from Tareas del Proyecto)
  const { data: projectTasks = [] } = useQuery({
    queryKey: ["/api/water-projects", projectId, "timeline-tasks"],
    queryFn: async () => {
      if (!projectId) return [];
      const response = await fetch(`/api/water-projects/${projectId}/timeline-tasks`, { credentials: 'include' });
      return response.json();
    },
    enabled: !!projectId
  });

  if (projectLoading || !project) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title="Cargando..." />
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Cargando análisis del proyecto...</p>
          </div>
        </div>
      </div>
    );
  }

  const calculateProgress = () => {
    if (!project.startDate || !project.endDate) return 0;
    const start = new Date(project.startDate).getTime();
    const end = new Date(project.endDate).getTime();
    const now = Date.now();
    const total = end - start;
    const elapsed = now - start;
    return Math.min(Math.max(Math.round((elapsed / total) * 100), 0), 100);
  };

  const totalExpenses = Array.isArray(expenses) 
    ? expenses.reduce((sum: number, exp: any) => sum + parseFloat(exp.amount || 0), 0)
    : 0;
  const budgetRemaining = parseFloat(project.initialBudget || 0) - totalExpenses;
  const budgetExecutionPercent = project.initialBudget > 0 
    ? Math.round((totalExpenses / parseFloat(project.initialBudget)) * 100) 
    : 0;

  return (
    <div className="min-h-screen bg-gray-50">
      <Header title={`Análisis: ${project.name}`} />
      
      {/* Header Section */}
      <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white">
        <div className="w-full px-4 py-6">
          <Button
            variant="ghost"
            className="text-white hover:bg-white/20 mb-4"
            onClick={() => setLocation('/water-projects')}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver a Proyectos
          </Button>
          
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <Droplets className="h-8 w-8" />
                <h1 className="text-3xl font-bold">{project.name}</h1>
              </div>
              <p className="text-lg text-white/90 mb-4">{project.description}</p>
              
              <div className="flex flex-wrap gap-2">
                <Badge className="bg-white/20 text-white border-white/30">
                  {project.status === 'active' ? 'Activo' : 
                   project.status === 'planning' ? 'Planificación' :
                   project.status === 'completed' ? 'Completado' : 'Suspendido'}
                </Badge>
                <Badge className="bg-white/20 text-white border-white/30">
                  {project.priority === 'critical' ? 'Crítica' :
                   project.priority === 'high' ? 'Alta' :
                   project.priority === 'medium' ? 'Media' : 'Baja'}
                </Badge>
                <Badge className="bg-white/20 text-white border-white/30">
                  {project.programType === 'results-based' ? 'Por Resultados' :
                   project.programType === 'ipf' ? 'IPF' : 'Intermedios'}
                </Badge>
              </div>
            </div>
            
            <div className="text-right">
              <p className="text-sm text-white/80 mb-1">Progreso General</p>
              <div className="text-4xl font-bold">{calculateProgress()}%</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="w-full px-4 py-8">
        {/* Key Metrics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card className="border-green-200 bg-green-50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2 text-green-900">
                <DollarSign className="h-4 w-4" />
                Presupuesto Total
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-green-700">
                RD${parseFloat(project.initialBudget || 0).toLocaleString('es-ES')}
              </p>
              <p className="text-xs text-green-600 mt-1">
                Ejecutado: {budgetExecutionPercent}%
              </p>
            </CardContent>
          </Card>

          <Card className="border-blue-200 bg-blue-50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2 text-blue-900">
                <Clock className="h-4 w-4" />
                Duración
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-blue-700">
                {project.estimatedDuration || 0} días
              </p>
              <p className="text-xs text-blue-600 mt-1">
                Progreso: {calculateProgress()}%
              </p>
            </CardContent>
          </Card>

          <Card className="border-purple-200 bg-purple-50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2 text-purple-900">
                <Target className="h-4 w-4" />
                Indicadores
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-purple-700">{indicators.length}</p>
              <p className="text-xs text-purple-600 mt-1">
                Activos en seguimiento
              </p>
            </CardContent>
          </Card>

          <Card className="border-orange-200 bg-orange-50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2 text-orange-900">
                <Users className="h-4 w-4" />
                Equipo
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-orange-700">{teamMembers.length}</p>
              <p className="text-xs text-orange-600 mt-1">
                Miembros asignados
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Project Photo and Location Map */}
        {(project.pictureUrl || (project.locations && project.locations.length > 0)) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            {/* Project Photo */}
            {project.pictureUrl && (
              <Card className="border-gray-200 bg-white overflow-hidden">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2 text-gray-900">
                    <ImageIcon className="h-4 w-4" />
                    Foto del Proyecto
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="aspect-video relative overflow-hidden">
                    <img 
                      src={project.pictureUrl} 
                      alt={project.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Location Map */}
            {project.locations && project.locations.length > 0 && project.locations[0].lat && project.locations[0].lng && (
              <Card className="border-gray-200 bg-white overflow-hidden">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2 text-gray-900">
                    <MapPin className="h-4 w-4" />
                    Ubicación del Proyecto
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="aspect-video relative overflow-hidden">
                    <iframe
                      width="100%"
                      height="100%"
                      frameBorder="0"
                      style={{ border: 0 }}
                      src={`https://www.openstreetmap.org/export/embed.html?bbox=${project.locations[0].lng - 0.01},${project.locations[0].lat - 0.01},${project.locations[0].lng + 0.01},${project.locations[0].lat + 0.01}&layer=mapnik&marker=${project.locations[0].lat},${project.locations[0].lng}`}
                      allowFullScreen
                      title="Mapa de ubicación del proyecto"
                    ></iframe>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Timeline Progress */}
        {project.startDate && project.endDate && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Periodo de Ejecución
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Timeline Progress */}
                <div className="space-y-4">
                  <div className="flex justify-between text-sm">
                    <div>
                      <p className="text-gray-500">Inicio</p>
                      <p className="font-semibold">{new Date(project.startDate).toLocaleDateString('es-ES')}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-gray-500">Progreso</p>
                      <p className="font-bold text-2xl text-blue-600">{calculateProgress()}%</p>
                    </div>
                    <div className="text-right">
                      <p className="text-gray-500">Fin</p>
                      <p className="font-semibold">{new Date(project.endDate).toLocaleDateString('es-ES')}</p>
                    </div>
                  </div>
                  <Progress value={calculateProgress()} className="h-4" />
                </div>

                {/* Budget Execution Progress */}
                <div className="space-y-4 pt-4 border-t">
                  <div className="flex justify-between text-sm">
                    <div>
                      <p className="text-gray-500">Presupuesto Inicial</p>
                      <p className="font-semibold">RD${parseFloat(project.initialBudget || 0).toLocaleString('es-ES')}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-gray-500">Ejecución Presupuestaria</p>
                      <p className="font-bold text-2xl text-green-600">{budgetExecutionPercent}%</p>
                    </div>
                    <div className="text-right">
                      <p className="text-gray-500">Total Ejecutado</p>
                      <p className="font-semibold">RD${totalExpenses.toLocaleString('es-ES')}</p>
                    </div>
                  </div>
                  <Progress value={budgetExecutionPercent} className="h-4 [&>div]:bg-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Detailed Tabs */}
        <Tabs defaultValue="indicators" className="space-y-4">
          <TabsList className="grid w-full grid-cols-2 lg:grid-cols-7">
            <TabsTrigger value="indicators">Indicadores</TabsTrigger>
            <TabsTrigger value="budget">Presupuesto</TabsTrigger>
            <TabsTrigger value="team">Equipo</TabsTrigger>
            <TabsTrigger value="tasks">Tareas</TabsTrigger>
            <TabsTrigger value="forms">Formularios</TabsTrigger>
            <TabsTrigger value="dashboards">Dashboards</TabsTrigger>
            <TabsTrigger value="maps">Mapas</TabsTrigger>
          </TabsList>

          {/* Indicators Tab */}
          <TabsContent value="indicators">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5 text-purple-600" />
                  Indicadores del Proyecto ({indicators.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {indicators.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No hay indicadores registrados para este proyecto</p>
                ) : (
                  <div className="space-y-4">
                    {Array.isArray(indicators) && indicators.map((indicator: any) => {
                      const progress = indicator.targetValue 
                        ? Math.round((parseFloat(indicator.currentValue || '0') / parseFloat(indicator.targetValue || '1')) * 100)
                        : 0;
                      
                      return (
                        <div key={indicator.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <h4 className="font-semibold text-gray-900">{indicator.name}</h4>
                              <p className="text-sm text-gray-600 mt-1">{indicator.description}</p>
                            </div>
                            <Badge className={`ml-4 ${
                              progress >= 100 ? 'bg-green-100 text-green-700' :
                              progress >= 75 ? 'bg-blue-100 text-blue-700' :
                              progress >= 50 ? 'bg-yellow-100 text-yellow-700' :
                              'bg-orange-100 text-orange-700'
                            }`}>
                              {progress}%
                            </Badge>
                          </div>
                          <div className="grid grid-cols-3 gap-4 text-sm">
                            <div>
                              <p className="text-gray-500">Valor Actual</p>
                              <p className="font-semibold">{formatNumber(indicator.currentValue || '0')} {indicator.unit}</p>
                            </div>
                            <div>
                              <p className="text-gray-500">Meta</p>
                              <p className="font-semibold">{formatNumber(indicator.targetValue || '0')} {indicator.unit}</p>
                            </div>
                            <div>
                              <p className="text-gray-500">Frecuencia</p>
                              <p className="font-semibold">{indicator.frequency || 'N/A'}</p>
                            </div>
                          </div>
                          <Progress value={progress} className="mt-3 h-2" />
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Budget Tab */}
          <TabsContent value="budget">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
              <Card className="border-green-200">
                <CardHeader>
                  <CardTitle className="text-base">Resumen Presupuestario</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Presupuesto Inicial</span>
                    <span className="font-bold text-green-700">
                      RD${parseFloat(project.initialBudget || 0).toLocaleString('es-ES')}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Total Ejecutado</span>
                    <span className="font-bold text-blue-700">
                      RD${totalExpenses.toLocaleString('es-ES')}
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-3 border-t">
                    <span className="text-gray-600 font-semibold">Saldo Disponible</span>
                    <span className={`font-bold text-lg ${budgetRemaining >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                      RD${budgetRemaining.toLocaleString('es-ES')}
                    </span>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span>Ejecución Presupuestaria</span>
                      <span className="font-semibold">{budgetExecutionPercent}%</span>
                    </div>
                    <Progress value={budgetExecutionPercent} className="h-3" />
                  </div>
                </CardContent>
              </Card>

              <Card className="border-blue-200">
                <CardHeader>
                  <CardTitle className="text-base">Estadísticas de Gastos</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Total de Gastos</span>
                    <span className="font-semibold">{expenses.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Gasto Promedio</span>
                    <span className="font-semibold">
                      RD${expenses.length > 0 ? (totalExpenses / expenses.length).toLocaleString('es-ES', { maximumFractionDigits: 0 }) : '0'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Estado</span>
                    <Badge className={budgetRemaining >= 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}>
                      {budgetRemaining >= 0 ? 'Dentro del presupuesto' : 'Sobre presupuesto'}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-green-600" />
                  Historial de Gastos ({expenses.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {expenses.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No hay gastos registrados para este proyecto</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Fecha</TableHead>
                          <TableHead>Descripción</TableHead>
                          <TableHead>Categoría</TableHead>
                          <TableHead>Estado</TableHead>
                          <TableHead>Registrado por</TableHead>
                          <TableHead className="text-right">Monto</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {Array.isArray(expenses) && expenses.map((expense: any) => (
                          <TableRow key={expense.id} data-testid={`expense-row-${expense.id}`}>
                            <TableCell data-testid={`expense-date-${expense.id}`}>
                              {expense.expenseDate ? new Date(expense.expenseDate).toLocaleDateString('es-ES') : 'No especificada'}
                            </TableCell>
                            <TableCell data-testid={`expense-description-${expense.id}`}>{expense.description}</TableCell>
                            <TableCell>
                              <Badge variant="outline">{expense.category}</Badge>
                            </TableCell>
                            <TableCell data-testid={`expense-status-${expense.id}`}>
                              <Badge 
                                variant={expense.status === 'approved' ? 'default' : 'secondary'}
                                className={expense.status === 'approved' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}
                              >
                                {expense.status === 'approved' ? 'Aprobado' : 'Pendiente'}
                              </Badge>
                            </TableCell>
                            <TableCell data-testid={`expense-requester-${expense.id}`}>
                              {expense.requestedByName || 'No especificado'}
                            </TableCell>
                            <TableCell className="text-right font-semibold">
                              RD${parseFloat(expense.amount).toLocaleString('es-ES')}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Team Tab */}
          <TabsContent value="team">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-orange-600" />
                  Equipo del Proyecto ({teamMembers.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {teamMembers.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No hay miembros asignados a este proyecto</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {Array.isArray(teamMembers) && teamMembers.map((member: any) => (
                      <div key={member.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                        <div className="flex items-start gap-3">
                          <div className="bg-orange-100 rounded-full p-3">
                            <Users className="h-5 w-5 text-orange-600" />
                          </div>
                          <div className="flex-1">
                            <h4 className="font-semibold text-gray-900">{member.name}</h4>
                            <p className="text-sm text-gray-600">{member.email}</p>
                            <div className="mt-2 space-y-1">
                              <Badge variant="outline" className="text-xs">{member.role}</Badge>
                              {member.department && (
                                <p className="text-xs text-gray-500">{member.department}</p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tasks Tab */}
          <TabsContent value="tasks">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ListTodo className="h-5 w-5 text-indigo-600" />
                  Tareas del Proyecto ({projectTasks.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {projectTasks.length === 0 ? (
                  <div className="text-center py-12">
                    <ListTodo className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No hay tareas registradas para este proyecto</p>
                    <p className="text-sm text-gray-400 mt-2">Las tareas del cronograma aparecerán aquí</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {Array.isArray(projectTasks) && projectTasks.map((task: any) => {
                      const taskProgress = task.progress || 0;
                      const getStatusIcon = () => {
                        switch (task.status) {
                          case 'completed':
                            return <CircleCheck className="h-5 w-5 text-green-600" />;
                          case 'in_progress':
                            return <CircleDot className="h-5 w-5 text-blue-600" />;
                          case 'blocked':
                            return <Circle className="h-5 w-5 text-red-600" />;
                          default:
                            return <Circle className="h-5 w-5 text-gray-400" />;
                        }
                      };

                      const getStatusBadge = () => {
                        switch (task.status) {
                          case 'completed':
                            return 'bg-green-100 text-green-700 border-green-200';
                          case 'in_progress':
                            return 'bg-blue-100 text-blue-700 border-blue-200';
                          case 'blocked':
                            return 'bg-red-100 text-red-700 border-red-200';
                          default:
                            return 'bg-gray-100 text-gray-700 border-gray-200';
                        }
                      };

                      const statusLabel = {
                        'completed': 'Completada',
                        'in_progress': 'En Progreso',
                        'blocked': 'Bloqueada',
                        'not_started': 'No Iniciada'
                      }[task.status as 'completed' | 'in_progress' | 'blocked' | 'not_started'] || task.status;

                      return (
                        <div key={task.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-start gap-3 flex-1">
                              {getStatusIcon()}
                              <div className="flex-1">
                                <h4 className="font-semibold text-gray-900">{task.name}</h4>
                                {task.description && (
                                  <p className="text-sm text-gray-600 mt-1">{task.description}</p>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-2">
                              <Badge className={getStatusBadge()}>
                                {statusLabel}
                              </Badge>
                              {task.category && (
                                <Badge variant="outline" className="text-xs">
                                  {task.category}
                                </Badge>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-4 text-sm">
                            <div>
                              <p className="text-gray-500 flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                Inicio
                              </p>
                              <p className="font-semibold">{new Date(task.startDate).toLocaleDateString('es-ES')}</p>
                            </div>
                            <div>
                              <p className="text-gray-500 flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                Fin
                              </p>
                              <p className="font-semibold">{new Date(task.endDate).toLocaleDateString('es-ES')}</p>
                            </div>
                            {task.responsibleName && (
                              <div>
                                <p className="text-gray-500 flex items-center gap-1">
                                  <Users className="h-3 w-3" />
                                  Responsable
                                </p>
                                <p className="font-semibold">{task.responsibleName}</p>
                              </div>
                            )}
                            {task.priority && (
                              <div>
                                <p className="text-gray-500">Prioridad</p>
                                <Badge className={
                                  task.priority === 'high' ? 'bg-red-100 text-red-700' :
                                  task.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                                  'bg-gray-100 text-gray-700'
                                }>
                                  {task.priority === 'high' ? 'Alta' : task.priority === 'medium' ? 'Media' : 'Baja'}
                                </Badge>
                              </div>
                            )}
                          </div>

                          {/* Progress Bar */}
                          <div className="mt-4">
                            <div className="flex justify-between text-sm mb-2">
                              <span className="text-gray-600">Progreso</span>
                              <span className="font-semibold text-indigo-600">{taskProgress}%</span>
                            </div>
                            <Progress value={taskProgress} className="h-2" />
                          </div>

                          {/* Time Tracking */}
                          {(task.estimatedHours || task.actualHours) && (
                            <div className="mt-3 pt-3 border-t grid grid-cols-2 gap-4 text-sm">
                              {task.estimatedHours && (
                                <div>
                                  <p className="text-gray-500 flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    Horas Estimadas
                                  </p>
                                  <p className="font-semibold">{task.estimatedHours}h</p>
                                </div>
                              )}
                              {task.actualHours && (
                                <div>
                                  <p className="text-gray-500 flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    Horas Reales
                                  </p>
                                  <p className="font-semibold">{task.actualHours}h</p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Forms Tab */}
          <TabsContent value="forms">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-blue-600" />
                  Formularios Asociados ({forms.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {forms.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No hay formularios asociados a este proyecto</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {Array.isArray(forms) && forms.map((form: any) => (
                      <div key={form.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                        <div className="flex items-start gap-3">
                          <div className="bg-blue-100 rounded-full p-2">
                            <FileText className="h-4 w-4 text-blue-600" />
                          </div>
                          <div className="flex-1">
                            <h4 className="font-semibold text-gray-900">{form.name}</h4>
                            <p className="text-sm text-gray-600 mt-1">{form.description || 'Sin descripción'}</p>
                            <div className="mt-3 flex items-center gap-2">
                              <Badge variant="outline" className="text-xs">
                                {form.fields?.length || 0} campos
                              </Badge>
                              <Button size="sm" variant="outline" onClick={() => setLocation(`/forms/${form.id}`)}>
                                Ver Formulario
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Dashboards Tab */}
          <TabsContent value="dashboards">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-purple-600" />
                  Dashboards y Datos Importados ({dashboards.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {dashboards.length === 0 ? (
                  <div className="text-center py-12">
                    <BarChart3 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No hay dashboards disponibles</p>
                    <p className="text-sm text-gray-400 mt-2">Los dashboards importados aparecerán aquí</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-6">
                    {Array.isArray(dashboards) && dashboards.map((dashboard: any) => {
                      try {
                        let importedData = typeof dashboard.data === 'string' ? JSON.parse(dashboard.data) : dashboard.data;
                        if (!Array.isArray(importedData) || importedData.length === 0) return null;

                        const firstRow = importedData[0];
                        const keys = Object.keys(firstRow);
                        const labelKey = keys[0];
                        const valueKey = keys.find(key => key !== labelKey && 
                          importedData.some((row: any) => !isNaN(Number(row[key])))) || keys[1];

                        if (!labelKey || !valueKey) return null;

                        const labels = importedData.map((row: any) => row[labelKey]).slice(0, 10);
                        const values = importedData.map((row: any) => Number(row[valueKey]) || 0).slice(0, 10);

                        const chartData = {
                          labels,
                          datasets: [{
                            label: valueKey,
                            data: values,
                            backgroundColor: 'rgba(99, 102, 241, 0.8)',
                            borderColor: 'rgb(99, 102, 241)',
                            borderWidth: 2
                          }]
                        };

                        return (
                          <div key={dashboard.id} className="border rounded-lg p-4">
                            <div className="mb-4">
                              <h4 className="font-semibold text-lg">{dashboard.fileName}</h4>
                              <p className="text-sm text-gray-500">
                                Importado: {new Date(dashboard.importedAt).toLocaleDateString('es-ES')}
                              </p>
                            </div>
                            <ChartContainer
                              title=""
                              subtitle=""
                              chartType="bar"
                              data={chartData}
                              height="h-64"
                              allowTypeChange={false}
                              onExport={() => {}}
                            />
                          </div>
                        );
                      } catch (error) {
                        return null;
                      }
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Maps Tab */}
          <TabsContent value="maps">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-red-600" />
                  Capas de Mapas Disponibles ({mapLayers.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {mapLayers.length === 0 ? (
                  <div className="text-center py-12">
                    <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No hay capas de mapas disponibles</p>
                    <p className="text-sm text-gray-400 mt-2">Las capas GeoJSON importadas aparecerán aquí</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {Array.isArray(mapLayers) && mapLayers.map((layer: any) => (
                      <div key={layer.id} className="border rounded-lg p-4">
                        <h4 className="font-semibold text-lg mb-2">{layer.name}</h4>
                        <p className="text-sm text-gray-600 mb-4">{layer.description || 'Sin descripción'}</p>
                        <div className="h-[600px] rounded-lg overflow-hidden border">
                          <MapChart
                            title=""
                            subtitle=""
                            data={layer.geojsonData}
                            height="h-[600px]"
                            mapType="cluster"
                            onExport={() => {}}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
