import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Header from "@/components/header";
import ChartContainer from "@/components/chart-container";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { REPORT_TYPES } from "@/lib/constants";
import { useState } from "react";

export default function Reports() {
  const [activeTab, setActiveTab] = useState("dashboards");
  const [isCreateReportModalOpen, setIsCreateReportModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState("4");
  const [selectedWaterProject, setSelectedWaterProject] = useState<number | null>(null);
  const [reportName, setReportName] = useState("");
  const [reportType, setReportType] = useState("pdf");
  const [reportDescription, setReportDescription] = useState("");
  const [chartFilter, setChartFilter] = useState("all");
  const [chartView, setChartView] = useState<"bars" | "line">("bars");

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: reports = [], isLoading: isLoadingReports } = useQuery({
    queryKey: ["/api/reports"],
  });

  const { data: indicators = [] } = useQuery({
    queryKey: ["/api/indicators"],
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["/api/projects"],
  });

  const { data: waterProjects = [], isLoading: isLoadingWaterProjects } = useQuery({
    queryKey: ["/api/water-projects"],
  });

  const { data: projectIndicators = [] } = useQuery({
    queryKey: [`/api/water-projects/${selectedWaterProject}/indicators`],
    enabled: !!selectedWaterProject,
  });

  const { data: dashboardStats } = useQuery({
    queryKey: ["/api/dashboard/stats"],
  });

  // Filter indicators based on selected filter
  const filteredIndicators = projectIndicators.filter((ind: any) => {
    if (chartFilter === 'all') return true;
    if (chartFilter === 'quantitative') return ind.dataType === 'quantitative';
    if (chartFilter === 'validation') return ind.dataType === 'validation';
    if (chartFilter === 'ivd') return ind.type === 'ivd';
    if (chartFilter === 'rvd') return ind.type === 'rvd';
    return false;
  });

  // Prepare chart data for line graph
  const lineChartData = {
    labels: filteredIndicators.map((ind: any) => ind.name.length > 20 ? ind.name.substring(0, 20) + '...' : ind.name),
    datasets: [
      {
        label: 'META',
        data: filteredIndicators.map((ind: any) => parseFloat(ind.targetValue || 0)),
        borderColor: '#0066CC',
        backgroundColor: 'rgba(0, 102, 204, 0.1)',
        tension: 0.4,
        fill: true
      },
      {
        label: 'EJECUCIÓN',
        data: filteredIndicators.map((ind: any) => parseFloat(ind.currentValue || 0)),
        borderColor: '#28A745',
        backgroundColor: 'rgba(40, 167, 69, 0.1)',
        tension: 0.4,
        fill: true
      }
    ]
  };

  const createReportMutation = useMutation({
    mutationFn: async (reportData: {
      name: string;
      type: string;
      projectId: number;
      config: any;
    }) => {
      return await apiRequest("POST", "/api/reports", reportData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
      toast({
        title: "Reporte creado",
        description: "El reporte se ha creado exitosamente.",
      });
      setIsCreateReportModalOpen(false);
      setReportName("");
      setReportDescription("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo crear el reporte. Inténtalo de nuevo.",
        variant: "destructive",
      });
    },
  });

  const handleCreateReport = () => {
    if (!reportName.trim()) {
      toast({
        title: "Error",
        description: "El nombre del reporte es obligatorio.",
        variant: "destructive",
      });
      return;
    }

    createReportMutation.mutate({
      name: reportName,
      type: reportType,
      projectId: parseInt(selectedProject),
      config: {
        description: reportDescription,
        includeCharts: true,
        includeData: true,
        format: reportType,
      },
    });
  };

  const handleGenerateReport = (reportId: number) => {
    toast({
      title: "Generando reporte",
      description: "El reporte se está generando. Te notificaremos cuando esté listo.",
    });
    // In a real implementation, this would trigger report generation
  };

  const handleExportDashboard = () => {
    toast({
      title: "Exportando tablero",
      description: "El tablero se está exportando como PDF.",
    });
  };

  const kpiData = [
    {
      title: "Reportes Generados",
      value: reports.length,
      icon: "fas fa-file-alt text-blue-600",
      iconColor: "bg-blue-100"
    },
    {
      title: "Indicadores Activos",
      value: indicators.length,
      icon: "fas fa-chart-line text-green-600",
      iconColor: "bg-green-100"
    },
    {
      title: "Proyectos Monitoreados",
      value: projects.length,
      icon: "fas fa-project-diagram text-purple-600",
      iconColor: "bg-purple-100"
    },
    {
      title: "Tableros Configurados",
      value: "3",
      icon: "fas fa-tachometer-alt text-orange-600",
      iconColor: "bg-orange-100"
    }
  ];

  const sampleIndicators = [
    { name: "Conexiones Nuevas", current: 2847, target: 3000, unit: "conexiones", progress: 94.9 },
    { name: "Cobertura de Agua", current: 87.3, target: 90, unit: "%", progress: 97.0 },
    { name: "Calidad del Servicio", current: 92.1, target: 95, unit: "%", progress: 97.0 },
    { name: "Satisfacción Usuario", current: 4.2, target: 4.5, unit: "/5", progress: 93.3 },
  ];

  const logicalFramework = [
    {
      level: "Objetivo de Desarrollo",
      description: "Mejorar el acceso y calidad de servicios de agua y saneamiento",
      indicators: ["Porcentaje de población con acceso a agua potable", "Índice de calidad del servicio"],
      status: "En progreso"
    },
    {
      level: "Resultados Esperados",
      description: "Incremento en conexiones y mejora en infraestructura",
      indicators: ["Número de nuevas conexiones", "Kilómetros de red instalada"],
      status: "En progreso"
    },
    {
      level: "Productos",
      description: "Infraestructura construida y sistemas implementados",
      indicators: ["Plantas de tratamiento construidas", "Sistemas de monitoreo instalados"],
      status: "Completado"
    },
    {
      level: "Actividades",
      description: "Construcción, instalación y capacitación",
      indicators: ["Obras ejecutadas", "Personal capacitado"],
      status: "En progreso"
    }
  ];

  if (isLoadingReports) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-spinner fa-spin text-4xl text-primary mb-4"></i>
          <p className="text-lg text-secondary-color">Cargando reportes y tableros...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Header
        title="Análisis y Reportes"
        subtitle="Tableros interactivos, reportes automáticos y marco lógico"
        action={{
          label: "Nuevo Reporte",
          icon: "fas fa-plus",
          onClick: () => setIsCreateReportModalOpen(true)
        }}
      />

      <main className="flex-1 overflow-y-auto p-6">
        {/* KPI Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {kpiData.map((kpi, index) => (
            <Card key={index} className="bg-surface shadow-sm border border-gray-200">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-secondary-color">{kpi.title}</p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">{kpi.value}</p>
                  </div>
                  <div className={`h-12 w-12 ${kpi.iconColor} rounded-lg flex items-center justify-center`}>
                    <i className={`${kpi.icon} text-xl`}></i>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Main Content Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="dashboards">Tableros Interactivos</TabsTrigger>
            <TabsTrigger value="reports">Reportes Automáticos</TabsTrigger>
            <TabsTrigger value="framework">Marco Lógico</TabsTrigger>
          </TabsList>

          {/* Interactive Dashboards */}
          <TabsContent value="dashboards" className="space-y-6">
            {/* Project Selector */}
            <Card className="bg-surface shadow-sm border border-gray-200">
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <Label htmlFor="water-project-select" className="text-sm font-medium whitespace-nowrap">
                    Seleccionar Proyecto:
                  </Label>
                  <Select 
                    value={selectedWaterProject?.toString() || ""} 
                    onValueChange={(value) => setSelectedWaterProject(Number(value))}
                  >
                    <SelectTrigger id="water-project-select" className="flex-1 max-w-md" data-testid="select-water-project">
                      <SelectValue placeholder="Seleccione un proyecto de agua..." />
                    </SelectTrigger>
                    <SelectContent>
                      {waterProjects.map((project: any) => (
                        <SelectItem key={project.id} value={project.id.toString()}>
                          {project.name} - {project.serviceProvider?.toUpperCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {selectedWaterProject ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Chart */}
                <div className="lg:col-span-2">
                  <Card className="bg-surface shadow-sm border border-gray-200">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-lg font-semibold text-gray-900">Avance de Indicadores Clave</h3>
                          <p className="text-sm text-secondary-color">META vs EJECUCIÓN del proyecto seleccionado</p>
                        </div>
                        <div className="flex gap-2">
                          <div className="flex border border-gray-200 rounded-md overflow-hidden">
                            <Button
                              variant={chartView === "bars" ? "default" : "ghost"}
                              size="sm"
                              onClick={() => setChartView("bars")}
                              className="rounded-none"
                              data-testid="button-view-bars"
                            >
                              <i className="fas fa-chart-bar mr-1"></i>
                              Barras
                            </Button>
                            <Button
                              variant={chartView === "line" ? "default" : "ghost"}
                              size="sm"
                              onClick={() => setChartView("line")}
                              className="rounded-none"
                              data-testid="button-view-line"
                            >
                              <i className="fas fa-chart-line mr-1"></i>
                              Líneas
                            </Button>
                          </div>
                          <Select value={chartFilter} onValueChange={setChartFilter}>
                            <SelectTrigger className="w-48" data-testid="select-indicator-filter">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">Todos los indicadores</SelectItem>
                              <SelectItem value="ivd">IVD</SelectItem>
                              <SelectItem value="rvd">RVD</SelectItem>
                              <SelectItem value="quantitative">Cuantitativos</SelectItem>
                              <SelectItem value="validation">Validación</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button variant="outline" size="sm" onClick={handleExportDashboard}>
                            <i className="fas fa-download"></i>
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="h-80">
                        {filteredIndicators.length === 0 ? (
                          <div className="flex flex-col items-center justify-center h-full text-secondary-color">
                            <i className="fas fa-filter text-3xl mb-3"></i>
                            {projectIndicators.length === 0 ? (
                              <p className="text-center">No hay indicadores registrados para este proyecto</p>
                            ) : (
                              <p className="text-center">No hay indicadores que coincidan con el filtro seleccionado</p>
                            )}
                          </div>
                        ) : chartView === "line" ? (
                          <div className="h-full">
                            <ChartContainer
                              title=""
                              subtitle=""
                              data={lineChartData}
                              chartType="line"
                              height="h-full"
                            />
                          </div>
                        ) : (
                          <div className="h-full overflow-y-auto">
                            {filteredIndicators.map((indicator: any) => {
                                const target = parseFloat(indicator.targetValue || 0);
                                const current = parseFloat(indicator.currentValue || 0);
                                const maxValue = Math.max(target, current);
                                
                                return (
                                  <div key={indicator.id} className="mb-6 pb-6 border-b last:border-0" data-testid={`chart-indicator-${indicator.id}`}>
                                    <div className="flex items-center justify-between mb-3">
                                      <div className="flex-1">
                                        <h4 className="font-medium text-gray-900">{indicator.name}</h4>
                                        <p className="text-xs text-secondary-color">{indicator.description || 'Sin descripción'}</p>
                                      </div>
                                      <div className="flex gap-2">
                                        <Badge variant="secondary" className="text-xs">
                                          {indicator.type?.toUpperCase()}
                                        </Badge>
                                      </div>
                                    </div>
                                    
                                    <div className="space-y-2">
                                      {/* META Bar */}
                                      <div>
                                        <div className="flex items-center justify-between mb-1">
                                          <span className="text-sm font-medium text-blue-600">META</span>
                                          <span className="text-sm font-semibold text-blue-600">
                                            {target.toFixed(2)} {indicator.unit}
                                          </span>
                                        </div>
                                        <div className="h-6 bg-gray-100 rounded-full overflow-hidden">
                                          <div 
                                            className="h-full bg-blue-500 transition-all duration-500"
                                            style={{ width: `${maxValue > 0 ? (target / maxValue) * 100 : 0}%` }}
                                          />
                                        </div>
                                      </div>
                                      
                                      {/* EJECUCIÓN Bar */}
                                      <div>
                                        <div className="flex items-center justify-between mb-1">
                                          <span className="text-sm font-medium text-green-600">EJECUCIÓN</span>
                                          <span className="text-sm font-semibold text-green-600">
                                            {current.toFixed(2)} {indicator.unit}
                                          </span>
                                        </div>
                                        <div className="h-6 bg-gray-100 rounded-full overflow-hidden">
                                          <div 
                                            className="h-full bg-green-500 transition-all duration-500"
                                            style={{ width: `${maxValue > 0 ? (current / maxValue) * 100 : 0}%` }}
                                          />
                                        </div>
                                      </div>
                                      
                                      {/* Progress Percentage */}
                                      <div className="flex items-center justify-between pt-2">
                                        <span className="text-xs text-secondary-color">Progreso:</span>
                                        <span className={`text-xs font-semibold ${
                                          current >= target ? 'text-green-600' : 'text-orange-600'
                                        }`}>
                                          {target > 0 ? ((current / target) * 100).toFixed(1) : 0}% completado
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Progress Indicators */}
                <Card className="bg-surface shadow-sm border border-gray-200">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-gray-900">Progreso de Indicadores</h3>
                      <Button variant="ghost" size="sm">
                        <i className="fas fa-external-link-alt"></i>
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {filteredIndicators.length === 0 ? (
                      <div className="text-center py-8 text-secondary-color">
                        <i className="fas fa-filter text-3xl mb-3"></i>
                        {projectIndicators.length === 0 ? (
                          <p className="text-sm">No hay indicadores registrados para este proyecto</p>
                        ) : (
                          <p className="text-sm">No hay indicadores que coincidan con el filtro seleccionado</p>
                        )}
                      </div>
                    ) : (
                      filteredIndicators.map((indicator: any, index: number) => {
                          const target = parseFloat(indicator.targetValue || 0);
                          const current = parseFloat(indicator.currentValue || 0);
                          const progress = target > 0 ? (current / target) * 100 : 0;
                          
                          return (
                            <div key={indicator.id} className="space-y-2" data-testid={`indicator-${indicator.id}`}>
                              <div className="flex items-center justify-between">
                                <div className="flex-1">
                                  <span className="text-sm font-medium text-gray-900">{indicator.name}</span>
                                  <div className="flex gap-2 mt-1">
                                    <Badge variant="secondary" className="text-xs">
                                      {indicator.type?.toUpperCase()}
                                    </Badge>
                                    {indicator.dataType === 'quantitative' && (
                                      <Badge variant="outline" className="text-xs">Cuantitativo</Badge>
                                    )}
                                  </div>
                                </div>
                                <span className="text-xs text-secondary-color">
                                  {current.toFixed(2)} / {target.toFixed(2)} {indicator.unit}
                                </span>
                              </div>
                              <Progress value={Math.min(progress, 100)} className="h-2" />
                              <div className="flex justify-between text-xs text-secondary-color">
                                <span>{progress.toFixed(1)}% completado</span>
                                <span>Meta: {target.toFixed(2)}</span>
                              </div>
                            </div>
                          );
                        })
                    )}
                  </CardContent>
                </Card>
              </div>
            ) : (
              <Card className="bg-surface shadow-sm border border-gray-200">
                <CardContent className="py-12 text-center">
                  <i className="fas fa-chart-line text-4xl text-gray-400 mb-4"></i>
                  <p className="text-lg font-medium text-gray-600 mb-2">Seleccione un proyecto</p>
                  <p className="text-sm text-secondary-color">
                    Elija un proyecto de agua para ver sus indicadores y gráficos
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Quick Dashboard Actions */}
            <Card className="bg-surface shadow-sm border border-gray-200">
              <CardHeader>
                <h3 className="text-lg font-semibold text-gray-900">Acciones del Tablero</h3>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <Button variant="outline" onClick={handleExportDashboard}>
                    <i className="fas fa-download mr-2"></i>
                    Exportar PDF
                  </Button>
                  <Button variant="outline">
                    <i className="fas fa-share-alt mr-2"></i>
                    Compartir Tablero
                  </Button>
                  <Button variant="outline">
                    <i className="fas fa-cog mr-2"></i>
                    Configurar Vista
                  </Button>
                  <Button variant="outline">
                    <i className="fas fa-calendar mr-2"></i>
                    Programar Envío
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Automated Reports */}
          <TabsContent value="reports" className="space-y-6">
            {/* Reports List */}
            <Card className="bg-surface shadow-sm border border-gray-200">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-900">Reportes Generados</h3>
                  <div className="flex gap-2">
                    <Button variant="outline">
                      <i className="fas fa-filter mr-2"></i>
                      Filtrar
                    </Button>
                    <Button onClick={() => setIsCreateReportModalOpen(true)} className="bg-primary hover:bg-primary-dark">
                      <i className="fas fa-plus mr-2"></i>
                      Nuevo Reporte
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {reports.length === 0 ? (
                  <div className="text-center py-12 text-secondary-color">
                    <i className="fas fa-file-alt text-4xl mb-4"></i>
                    <p className="text-lg font-medium mb-2">No hay reportes generados</p>
                    <p className="text-sm">Crea tu primer reporte para comenzar el análisis automatizado</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nombre</TableHead>
                          <TableHead>Tipo</TableHead>
                          <TableHead>Proyecto</TableHead>
                          <TableHead>Fecha Creación</TableHead>
                          <TableHead>Estado</TableHead>
                          <TableHead>Acciones</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {reports.map((report: any) => {
                          const project = projects.find((p: any) => p.id === report.projectId);
                          return (
                            <TableRow key={report.id}>
                              <TableCell className="font-medium">{report.name}</TableCell>
                              <TableCell>
                                <Badge variant="secondary">
                                  {report.type === 'pdf' ? 'PDF' : 
                                   report.type === 'excel' ? 'Excel' : 'Tablero'}
                                </Badge>
                              </TableCell>
                              <TableCell>{project?.name || 'N/A'}</TableCell>
                              <TableCell>
                                {new Date(report.createdAt).toLocaleDateString('es-ES')}
                              </TableCell>
                              <TableCell>
                                <Badge className="bg-green-100 text-green-800">
                                  Completado
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <Button variant="ghost" size="sm">
                                    <i className="fas fa-eye text-blue-600"></i>
                                  </Button>
                                  <Button variant="ghost" size="sm">
                                    <i className="fas fa-download text-green-600"></i>
                                  </Button>
                                  <Button 
                                    variant="ghost" 
                                    size="sm"
                                    onClick={() => handleGenerateReport(report.id)}
                                  >
                                    <i className="fas fa-sync text-orange-600"></i>
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Report Templates */}
            <Card className="bg-surface shadow-sm border border-gray-200">
              <CardHeader>
                <h3 className="text-lg font-semibold text-gray-900">Plantillas de Reportes</h3>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="border border-gray-200 rounded-lg p-4 hover:border-primary transition-colors cursor-pointer">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                        <i className="fas fa-chart-bar text-blue-600"></i>
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">Reporte Mensual</h4>
                        <p className="text-xs text-secondary-color">Indicadores y métricas</p>
                      </div>
                    </div>
                    <p className="text-sm text-secondary-color mb-3">
                      Reporte completo de avance mensual con gráficos y análisis.
                    </p>
                    <Button variant="outline" size="sm" className="w-full">
                      Usar Plantilla
                    </Button>
                  </div>

                  <div className="border border-gray-200 rounded-lg p-4 hover:border-primary transition-colors cursor-pointer">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                        <i className="fas fa-tasks text-green-600"></i>
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">Reporte de Proyecto</h4>
                        <p className="text-xs text-secondary-color">Estado y progreso</p>
                      </div>
                    </div>
                    <p className="text-sm text-secondary-color mb-3">
                      Estado detallado del proyecto con cronograma y entregables.
                    </p>
                    <Button variant="outline" size="sm" className="w-full">
                      Usar Plantilla
                    </Button>
                  </div>

                  <div className="border border-gray-200 rounded-lg p-4 hover:border-primary transition-colors cursor-pointer">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                        <i className="fas fa-balance-scale text-purple-600"></i>
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">Marco Lógico</h4>
                        <p className="text-xs text-secondary-color">Evaluación completa</p>
                      </div>
                    </div>
                    <p className="text-sm text-secondary-color mb-3">
                      Reporte de evaluación basado en el marco lógico del proyecto.
                    </p>
                    <Button variant="outline" size="sm" className="w-full">
                      Usar Plantilla
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Logical Framework */}
          <TabsContent value="framework" className="space-y-6">
            <Card className="bg-surface shadow-sm border border-gray-200">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Marco Lógico del Proyecto</h3>
                    <p className="text-sm text-secondary-color">Estructura jerárquica de objetivos, resultados y actividades</p>
                  </div>
                  <Button variant="outline">
                    <i className="fas fa-edit mr-2"></i>
                    Editar Marco
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {logicalFramework.map((level, index) => (
                    <div key={index} className="border border-gray-200 rounded-lg p-6">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-semibold ${
                            index === 0 ? 'bg-blue-500' :
                            index === 1 ? 'bg-green-500' :
                            index === 2 ? 'bg-orange-500' : 'bg-purple-500'
                          }`}>
                            {index + 1}
                          </div>
                          <div>
                            <h4 className="font-semibold text-gray-900">{level.level}</h4>
                            <Badge className={
                              level.status === 'Completado' ? 'bg-green-100 text-green-800' :
                              level.status === 'En progreso' ? 'bg-blue-100 text-blue-800' :
                              'bg-yellow-100 text-yellow-800'
                            }>
                              {level.status}
                            </Badge>
                          </div>
                        </div>
                        <Button variant="ghost" size="sm">
                          <i className="fas fa-chevron-down"></i>
                        </Button>
                      </div>
                      
                      <p className="text-sm text-gray-700 mb-4">{level.description}</p>
                      
                      <div>
                        <h5 className="text-sm font-medium text-gray-900 mb-2">Indicadores:</h5>
                        <ul className="space-y-1">
                          {level.indicators.map((indicator, idx) => (
                            <li key={idx} className="text-sm text-secondary-color flex items-center gap-2">
                              <i className="fas fa-chart-line text-xs"></i>
                              {indicator}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Theory of Change */}
            <Card className="bg-surface shadow-sm border border-gray-200">
              <CardHeader>
                <h3 className="text-lg font-semibold text-gray-900">Teoría del Cambio</h3>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-secondary-color">
                  <i className="fas fa-project-diagram text-4xl mb-4"></i>
                  <p className="text-lg font-medium mb-2">Diagrama de Teoría del Cambio</p>
                  <p className="text-sm mb-4">Visualización de la cadena de resultados y impactos esperados</p>
                  <Button className="bg-primary hover:bg-primary-dark">
                    <i className="fas fa-plus mr-2"></i>
                    Crear Diagrama
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Create Report Modal */}
      <Dialog open={isCreateReportModalOpen} onOpenChange={setIsCreateReportModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Crear Nuevo Reporte</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="reportName">Nombre del Reporte</Label>
              <Input
                id="reportName"
                value={reportName}
                onChange={(e) => setReportName(e.target.value)}
                placeholder="Ej: Reporte Mensual Enero 2025"
              />
            </div>
            <div>
              <Label htmlFor="reportType">Tipo de Reporte</Label>
              <Select value={reportType} onValueChange={setReportType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pdf">Reporte PDF</SelectItem>
                  <SelectItem value="excel">Archivo Excel</SelectItem>
                  <SelectItem value="dashboard">Tablero Interactivo</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="reportProject">Proyecto</Label>
              <Select value={selectedProject} onValueChange={setSelectedProject}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project: any) => (
                    <SelectItem key={project.id} value={project.id.toString()}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="reportDescription">Descripción (Opcional)</Label>
              <Textarea
                id="reportDescription"
                value={reportDescription}
                onChange={(e) => setReportDescription(e.target.value)}
                placeholder="Describe el contenido del reporte..."
                rows={3}
              />
            </div>
            <div className="flex justify-end space-x-3 pt-4">
              <Button
                variant="outline"
                onClick={() => setIsCreateReportModalOpen(false)}
                disabled={createReportMutation.isPending}
              >
                Cancelar
              </Button>
              <Button
                onClick={handleCreateReport}
                disabled={createReportMutation.isPending}
                className="bg-primary hover:bg-primary-dark"
              >
                {createReportMutation.isPending ? (
                  <>
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                    Creando...
                  </>
                ) : (
                  "Crear Reporte"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
