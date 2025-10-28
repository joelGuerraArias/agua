import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import Header from "@/components/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useActiveProject } from "@/contexts/ActiveProjectContext";

interface ReportSuggestion {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  dataSource: string;
  estimatedTime: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  suggestions?: ReportSuggestion[];
}

export default function AutoReports() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [selectedSuggestion, setSelectedSuggestion] = useState<ReportSuggestion | null>(null);
  const [reportTitle, setReportTitle] = useState("");
  const [reportDescription, setReportDescription] = useState("");
  const { toast } = useToast();
  const { activeProjectId } = useActiveProject();

  // Fetch project-specific data for context
  const { data: waterProject } = useQuery({
    queryKey: ["/api/water-projects", activeProjectId],
    queryFn: async () => {
      if (!activeProjectId) return null;
      const response = await fetch(`/api/water-projects/${activeProjectId}`, {
        credentials: "include",
      });
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!activeProjectId,
  });

  const { data: submissions = [] } = useQuery({
    queryKey: ["/api/form-submissions", activeProjectId],
    queryFn: async () => {
      if (!activeProjectId) return [];
      const response = await fetch(`/api/form-submissions?waterProjectId=${activeProjectId}`, {
        credentials: "include",
      });
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!activeProjectId,
  });

  const { data: indicators = [] } = useQuery({
    queryKey: ["/api/water-projects", activeProjectId, "indicators"],
    queryFn: async () => {
      if (!activeProjectId) return [];
      const response = await fetch(`/api/water-projects/${activeProjectId}/indicators`, {
        credentials: "include",
      });
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!activeProjectId,
  });

  const { data: expenses = [] } = useQuery({
    queryKey: ["/api/water-projects", activeProjectId, "expenses"],
    queryFn: async () => {
      if (!activeProjectId) return [];
      const response = await fetch(`/api/water-projects/${activeProjectId}/expenses`, {
        credentials: "include",
      });
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!activeProjectId,
  });

  const { data: team = [] } = useQuery({
    queryKey: ["/api/water-projects", activeProjectId, "team"],
    queryFn: async () => {
      if (!activeProjectId) return [];
      const response = await fetch(`/api/water-projects/${activeProjectId}/team`, {
        credentials: "include",
      });
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!activeProjectId,
  });

  const { data: forms = [] } = useQuery({
    queryKey: ["/api/forms"],
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["/api/projects"],
  });

  // Generate intelligent report suggestions based on REAL project data
  const generateReportSuggestions = (): ReportSuggestion[] => {
    if (!activeProjectId || !waterProject) {
      return [{
        id: "no-project",
        title: "Selecciona un Proyecto",
        description: "Primero debes seleccionar un proyecto activo en el navbar para ver sugerencias personalizadas",
        icon: "⚠️",
        category: "Sistema",
        dataSource: "Sin proyecto activo",
        estimatedTime: "N/A"
      }];
    }

    const suggestions: ReportSuggestion[] = [];
    const projectName = waterProject.name || "Este proyecto";
    const submissionCount = Array.isArray(submissions) ? submissions.length : 0;
    const indicatorCount = Array.isArray(indicators) ? indicators.length : 0;
    const expenseCount = Array.isArray(expenses) ? expenses.length : 0;
    const teamCount = Array.isArray(team) ? team.length : 0;
    
    const pendingExpenses = expenses.filter((e: any) => e.status === 'pending').length;
    const approvedExpenses = expenses.filter((e: any) => e.status === 'approved').length;
    const totalExpended = expenses
      .filter((e: any) => e.status === 'approved')
      .reduce((sum: number, e: any) => sum + parseFloat(e.amount || 0), 0);

    const budget = waterProject.initialBudget ? parseFloat(waterProject.initialBudget) : 0;
    const budgetUsedPercent = budget > 0 ? ((totalExpended / budget) * 100).toFixed(1) : 0;

    // Suggestion 1: Budget & Financial Execution (always relevant)
    suggestions.push({
      id: "budget-execution",
      title: `Ejecución Presupuestaria - ${projectName}`,
      description: `Análisis de presupuesto: ${budgetUsedPercent}% ejecutado de ${budget.toLocaleString()} ${waterProject.currency || 'DOP'}`,
      icon: "💰",
      category: "Financiero",
      dataSource: `${expenseCount} gastos registrados (${approvedExpenses} aprobados, ${pendingExpenses} pendientes)`,
      estimatedTime: "2 min"
    });

    // Suggestion 2: Indicators & Results (if indicators exist)
    if (indicatorCount > 0) {
      const completedIndicators = indicators.filter((i: any) => 
        i.currentValue && parseFloat(i.currentValue) >= parseFloat(i.targetValue || 0)
      ).length;
      
      suggestions.push({
        id: "indicators-progress",
        title: `Avance de Indicadores - ${projectName}`,
        description: `Progreso de resultados: ${completedIndicators} de ${indicatorCount} indicadores cumplidos`,
        icon: "📊",
        category: "Resultados",
        dataSource: `${indicatorCount} indicadores configurados en el proyecto`,
        estimatedTime: "3 min"
      });
    }

    // Suggestion 3: Form Submissions Analysis (if forms exist)
    if (submissionCount > 0) {
      suggestions.push({
        id: "form-submissions",
        title: `Análisis de Formularios - ${projectName}`,
        description: `Datos de campo recopilados en ${submissionCount} envíos de formularios`,
        icon: "📝",
        category: "Datos de Campo",
        dataSource: `${submissionCount} formularios completados en terreno`,
        estimatedTime: "2 min"
      });
    }

    // Suggestion 4: Team & Assignments
    if (teamCount > 0) {
      suggestions.push({
        id: "team-report",
        title: `Equipo del Proyecto - ${projectName}`,
        description: `Reporte de ${teamCount} miembros del equipo y asignaciones de responsabilidades`,
        icon: "👥",
        category: "Equipo",
        dataSource: `${teamCount} miembros asignados al proyecto`,
        estimatedTime: "2 min"
      });
    }

    // Suggestion 5: Timeline & Execution Status
    const startDate = waterProject.startDate ? new Date(waterProject.startDate).toLocaleDateString() : 'No definida';
    const endDate = waterProject.endDate ? new Date(waterProject.endDate).toLocaleDateString() : 'No definida';
    const status = waterProject.status || 'sin estado';
    
    suggestions.push({
      id: "timeline-status",
      title: `Estado y Cronograma - ${projectName}`,
      description: `Proyecto ${status}: ${startDate} - ${endDate}. Duración: ${waterProject.estimatedDuration || 'N/A'} meses`,
      icon: "📅",
      category: "Cronograma",
      dataSource: `Estado actual: ${status}`,
      estimatedTime: "2 min"
    });

    // Suggestion 6: Geographic Coverage (if locations exist)
    if (waterProject.locations) {
      const locations = Array.isArray(waterProject.locations) ? waterProject.locations : [];
      if (locations.length > 0) {
        suggestions.push({
          id: "geographic-coverage",
          title: `Cobertura Geográfica - ${projectName}`,
          description: `Análisis territorial en ${locations.length} ubicaciones del proyecto`,
          icon: "🗺️",
          category: "Territorial",
          dataSource: `${locations.length} ubicaciones registradas`,
          estimatedTime: "3 min"
        });
      }
    }

    return suggestions;
  };

  // Chat mutation for assistant interaction
  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      const response = await apiRequest('POST', '/api/auto-reports/suggestions', {
        message
      });
      return response.json();
    },
    onSuccess: (data: any) => {
      const assistantMessage: ChatMessage = {
        id: Date.now().toString() + '_assistant',
        role: 'assistant',
        content: data.response,
        timestamp: new Date(),
        suggestions: data.suggestions || []
      };
      setMessages(prev => [...prev, assistantMessage]);
    },
  });

  // Initialize conversation and update when project changes
  useEffect(() => {
    const projectContext = activeProjectId && waterProject 
      ? `para el proyecto "${waterProject.name}"`
      : "del MEPYD";
      
    const welcomeMessage: ChatMessage = {
      id: 'welcome',
      role: 'assistant',
      content: `¡Hola! Soy tu asistente para crear reportes automáticos ${projectContext}. Te ayudo a generar reportes personalizados basados en los datos de formularios, proyectos y análisis territoriales. ¿Qué tipo de reporte te interesa crear hoy?`,
      timestamp: new Date(),
      suggestions: generateReportSuggestions()
    };
    setMessages([welcomeMessage]);
  }, [activeProjectId]);

  const handleSendMessage = () => {
    if (!inputMessage.trim()) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString() + '_user',
      role: 'user',
      content: inputMessage,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    chatMutation.mutate(inputMessage);
    setInputMessage('');
  };

  const handleSuggestionClick = (suggestion: ReportSuggestion) => {
    setSelectedSuggestion(suggestion);
    setReportTitle(suggestion.title);
    setReportDescription(suggestion.description);
    
    const message = `Quiero crear un reporte: ${suggestion.title}. ${suggestion.description}`;
    const userMessage: ChatMessage = {
      id: Date.now().toString() + '_suggestion',
      role: 'user',
      content: message,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    chatMutation.mutate(message);
  };

  const createReportMutation = useMutation({
    mutationFn: async (reportData: any) => {
      const response = await apiRequest('POST', '/api/auto-reports/generate', {
        suggestion: reportData.suggestion,
        title: reportData.title,
        description: reportData.description
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Reporte Creado",
        description: `Reporte generado con datos reales: ${data.analysis}`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
      setSelectedSuggestion(null);
      setReportTitle("");
      setReportDescription("");
      
      // Show analysis results in chat
      const analysisMessage: ChatMessage = {
        id: Date.now().toString() + '_analysis',
        role: 'assistant',
        content: `✅ Reporte "${data.report.name}" creado exitosamente:\n\n${data.analysis}\n\nPuedes encontrar el reporte completo en la sección de Tableros Interactivos.`,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, analysisMessage]);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: "No se pudo generar el reporte automático. Inténtalo de nuevo.",
        variant: "destructive"
      });
    },
  });

  const handleCreateReport = () => {
    if (!reportTitle.trim() || !reportDescription.trim()) {
      toast({
        title: "Error",
        description: "Por favor completa el título y descripción del reporte",
        variant: "destructive"
      });
      return;
    }

    if (!selectedSuggestion) {
      toast({
        title: "Error",
        description: "Por favor selecciona una sugerencia de reporte",
        variant: "destructive"
      });
      return;
    }

    createReportMutation.mutate({
      suggestion: selectedSuggestion,
      title: reportTitle,
      description: reportDescription
    });
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="space-y-6 p-6 h-full overflow-auto">
      <Header
        title="Reportes Automáticos"
        subtitle="Asistente inteligente para crear reportes personalizados del MEPYD"
      />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-full">
        {/* Chat Assistant Panel */}
        <div className="lg:col-span-3 space-y-4">
          <Card className="h-[600px] flex flex-col">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                🤖 Asistente de Reportes
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden flex flex-col">
              {/* Messages */}
              <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-4">
                {messages.map((message) => (
                  <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-sm lg:max-w-2xl px-4 py-2 rounded-lg ${
                      message.role === 'user' 
                        ? 'bg-blue-500 text-white' 
                        : 'bg-gray-100 text-gray-900'
                    }`}>
                      <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                      <span className="text-xs opacity-70">
                        {message.timestamp.toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                ))}
                
                {/* Suggestion Bubbles */}
                {messages[messages.length - 1]?.suggestions && (
                  <div className="mt-4">
                    <p className="text-sm text-gray-600 mb-3">Sugerencias de reportes basadas en tus datos:</p>
                    <div className="flex flex-wrap gap-2">
                      {(messages[messages.length - 1]?.suggestions || []).map((suggestion) => (
                        <Button
                          key={suggestion.id}
                          variant="outline"
                          size="sm"
                          onClick={() => handleSuggestionClick(suggestion)}
                          className="text-left h-auto p-3 hover:bg-blue-50"
                        >
                          <div className="flex items-start gap-2">
                            <span className="text-lg">{suggestion.icon}</span>
                            <div>
                              <div className="font-medium text-sm">{suggestion.title}</div>
                              <div className="text-xs text-gray-500">{suggestion.dataSource}</div>
                              <Badge variant="secondary" className="text-xs mt-1">
                                {suggestion.estimatedTime}
                              </Badge>
                            </div>
                          </div>
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Input */}
              <div className="flex gap-2">
                <Input
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Pregunta sobre qué reporte necesitas..."
                  className="flex-1"
                />
                <Button 
                  onClick={handleSendMessage}
                  disabled={chatMutation.isPending || !inputMessage.trim()}
                >
                  Enviar
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Report Creation Panel */}
        <div className="lg:col-span-1 space-y-4 h-[600px] overflow-y-auto custom-scrollbar">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Crear Reporte</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {selectedSuggestion && (
                <div className="p-3 bg-blue-50 rounded-lg border">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xl">{selectedSuggestion.icon}</span>
                    <Badge variant="secondary">{selectedSuggestion.category}</Badge>
                  </div>
                  <h4 className="font-medium text-sm">{selectedSuggestion.title}</h4>
                  <p className="text-xs text-gray-600 mt-1">{selectedSuggestion.description}</p>
                </div>
              )}

              <div>
                <label className="text-sm font-medium">Título del Reporte</label>
                <Input
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  placeholder="Nombre del reporte..."
                />
              </div>

              <div>
                <label className="text-sm font-medium">Descripción</label>
                <Textarea
                  value={reportDescription}
                  onChange={(e) => setReportDescription(e.target.value)}
                  placeholder="Describe qué debe incluir este reporte..."
                  rows={3}
                />
              </div>

              <Button 
                onClick={handleCreateReport}
                disabled={createReportMutation.isPending || !reportTitle.trim()}
                className="w-full"
              >
                {createReportMutation.isPending ? 'Creando...' : 'Crear Reporte Automático'}
              </Button>
            </CardContent>
          </Card>

          {/* Data Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Datos Disponibles</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {activeProjectId && waterProject ? (
                <>
                  <div className="mb-3 p-2 bg-blue-50 rounded text-xs">
                    <strong>Proyecto:</strong> {waterProject.name}
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Envíos de Formularios</span>
                    <Badge variant="secondary">{(submissions as any[]).length}</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Indicadores</span>
                    <Badge variant="secondary">{(indicators as any[]).length}</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Gastos Registrados</span>
                    <Badge variant="secondary">{(expenses as any[]).length}</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Miembros del Equipo</span>
                    <Badge variant="secondary">{(team as any[]).length}</Badge>
                  </div>
                  {waterProject.initialBudget && (
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Presupuesto Inicial</span>
                      <Badge variant="outline">
                        {parseFloat(waterProject.initialBudget).toLocaleString()} {waterProject.currency || 'DOP'}
                      </Badge>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center p-4 text-sm text-gray-500">
                  <p className="mb-2">⚠️ Sin proyecto activo</p>
                  <p className="text-xs">Selecciona un proyecto en el navbar para ver datos específicos</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}