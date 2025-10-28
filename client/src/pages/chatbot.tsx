import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import Header from "@/components/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { apiRequest, queryClient } from "@/lib/queryClient";
import Plot from 'react-plotly.js';
import { Download, BarChart3, Database, FileSpreadsheet, Droplets } from "lucide-react";
import { useActiveProject } from "@/contexts/ActiveProjectContext";

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  chart?: string; // Base64 encoded chart image
  plotlyChart?: any; // Plotly chart data
  chartAnalysis?: any; // Chart analysis metadata
  statistics?: any; // Statistical insights
}

// Function to render markdown-like text without showing asterisks and with colored numbers
function renderFormattedText(text: string) {
  // Split text by lines
  const lines = text.split('\n');
  
  return lines.map((line, index) => {
    // Remove markdown formatting characters but keep the text
    const cleanLine = line
      .replace(/\*\*(.+?)\*\*/g, '$1')  // Remove bold asterisks
      .replace(/\*(.+?)\*/g, '$1');     // Remove italic asterisks
    
    // Split line by words and numbers to detect proper nouns and numbers
    const words = cleanLine.split(/(\s+|[\d{1,3}(?:,\d{3})*(?:\.\d+)?%?|\d+(?:\.\d+)?%?|DOP])/g);
    
    const formattedLine = words.map((word, partIndex) => {
      // Check if part is a number, percentage, or currency
      if (/^\d{1,3}(?:,\d{3})*(?:\.\d+)?%?$/.test(word) || 
          /^\d+(?:\.\d+)?%?$/.test(word) || 
          word === 'DOP') {
        return (
          <span key={partIndex} className="font-bold text-blue-600">
            {word}
          </span>
        );
      }
      
      // Check if word is a proper noun (starts with capital letter and is not first word after period/start)
      // Common proper nouns: CORAASAN, INAPA, Villa, Mella, etc.
      const isProperNoun = /^[A-Z][a-zá-úÁ-Ú]*/.test(word) && 
                          word.length > 1 && 
                          !['El', 'La', 'Los', 'Las', 'Un', 'Una', 'De', 'Del', 'Al', 'En', 'Por', 'Para'].includes(word);
      
      if (isProperNoun) {
        return (
          <span key={partIndex} className="font-bold">
            {word}
          </span>
        );
      }
      
      return word;
    });
    
    // Check if line starts with dash (list item)
    if (cleanLine.trim().startsWith('-')) {
      return (
        <div key={index} className="ml-4">
          {formattedLine}
        </div>
      );
    }
    
    return <div key={index}>{formattedLine.length > 0 ? formattedLine : '\u00A0'}</div>;
  });
}

export default function Chatbot() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      role: 'assistant',
      content: '¡Hola! Soy tu asistente de análisis de datos. Primero selecciona tu fuente de datos preferida y luego puedo ayudarte a responder preguntas y crear visualizaciones. ¿Qué te gustaría analizar?',
      timestamp: new Date()
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [dataSource, setDataSource] = useState<'forms' | 'sheets' | 'proyectos' | 'kobo'>('forms');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const { activeProjectId } = useActiveProject();
  
  // Obtener estadísticas para contexto
  const { data: submissions = [] } = useQuery({
    queryKey: ["/api/form-submissions", activeProjectId],
    queryFn: async () => {
      if (!activeProjectId) return [];
      const response = await fetch(`/api/form-submissions?waterProjectId=${activeProjectId}`, { 
        credentials: 'include' 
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

  const { data: dashboardStats } = useQuery({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: dataImports = [] } = useQuery({
    queryKey: ["/api/data-imports"],
  });

  const { data: koboForms = [] } = useQuery({
    queryKey: ["/api/kobo/imported-forms", activeProjectId],
    queryFn: async () => {
      if (!activeProjectId) return [];
      const response = await fetch(`/api/kobo/imported-forms?waterProjectId=${activeProjectId}`, { 
        credentials: 'include' 
      });
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!activeProjectId,
  });

  // Chatbot mutation con soporte de gráficos
  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      // Get service provider info from localStorage
      const serviceProviderId = localStorage.getItem('mepyd_service_provider_id');
      const isAdmin = localStorage.getItem('mepyd_is_admin') === 'true';

      const response = await fetch('/api/chatbot/ask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message,
          dataSource,
          serviceProviderId,
          isAdmin,
          activeProjectId,  // Include active project context
          context: {
            submissions: dataSource === 'forms' ? (submissions as any[]).slice(-20) : [],
            forms: dataSource === 'forms' ? forms : [],
            projects,
            dashboardStats,
            dataImports: dataSource === 'sheets' ? dataImports : [],
            koboForms: koboForms
          }
        })
      });

      if (!response.ok) {
        throw new Error('Error al procesar la consulta');
      }

      return response.json();
    },
    onSuccess: (data) => {
      const assistantMessage: ChatMessage = {
        id: Date.now().toString() + '_assistant',
        role: 'assistant',
        content: data.response,
        timestamp: new Date(),
        plotlyChart: data.plotlyChart
      };
      setMessages(prev => [...prev, assistantMessage]);
    },
    onError: (error) => {
      console.error('Error en chatbot:', error);
      const errorMessage: ChatMessage = {
        id: Date.now().toString() + '_assistant',
        role: 'assistant',
        content: 'Lo siento, hubo un error al procesar tu mensaje.',
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    }
  });

  const handleSendMessage = () => {
    if (!inputMessage.trim() || chatMutation.isPending) return;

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

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Auto-scroll to bottom when new messages are added
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  return (
    <div className="space-y-6">
      <Header
        title="Asistente de Análisis"
        subtitle="Chatbot con IA para consultar datos de formularios"
      />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Panel de información */}
        <div className="lg:col-span-1 space-y-4">
          {/* Data Source Selector */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Fuente de Datos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-col space-y-2">
                <button
                  onClick={() => setDataSource('forms')}
                  className={`flex items-center space-x-3 p-3 rounded-lg border transition-colors ${
                    dataSource === 'forms'
                      ? 'bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-900/20 dark:border-blue-700 dark:text-blue-200'
                      : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-700'
                  }`}
                >
                  <Database className="w-5 h-5" />
                  <div className="text-left">
                    <div className="font-medium">Formularios</div>
                    <div className="text-xs opacity-75">Internos y KoboToolbox</div>
                  </div>
                </button>
                <button
                  onClick={() => setDataSource('sheets')}
                  className={`flex items-center space-x-3 p-3 rounded-lg border transition-colors ${
                    dataSource === 'sheets'
                      ? 'bg-green-50 border-green-200 text-green-800 dark:bg-green-900/20 dark:border-green-700 dark:text-green-200'
                      : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-700'
                  }`}
                >
                  <FileSpreadsheet className="w-5 h-5" />
                  <div className="text-left">
                    <div className="font-medium">Google Sheets</div>
                    <div className="text-xs opacity-75">Datos importados</div>
                  </div>
                </button>
                <button
                  onClick={() => setDataSource('proyectos')}
                  className={`flex items-center space-x-3 p-3 rounded-lg border transition-colors ${
                    dataSource === 'proyectos'
                      ? 'bg-purple-50 border-purple-200 text-purple-800 dark:bg-purple-900/20 dark:border-purple-700 dark:text-purple-200'
                      : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-700'
                  }`}
                >
                  <Droplets className="w-5 h-5" />
                  <div className="text-left">
                    <div className="font-medium">Proyectos</div>
                    <div className="text-xs opacity-75">Proyectos de agua</div>
                  </div>
                </button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Datos Disponibles</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {dataSource === 'forms' ? (
                <>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Formularios Internos</span>
                    <Badge variant="secondary">{(forms as any[]).length}</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Formularios KoboToolbox</span>
                    <Badge variant="secondary">{(koboForms as any[]).length}</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Total Envíos</span>
                    <Badge variant="secondary">{(submissions as any[]).length}</Badge>
                  </div>
                </>
              ) : dataSource === 'sheets' ? (
                <>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Archivos Importados</span>
                    <Badge variant="secondary">{(dataImports as any[]).length}</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Registros de Datos</span>
                    <Badge variant="secondary">
                      {(dataImports as any[]).reduce((total: number, imp: any) => 
                        total + (Array.isArray(imp.data) ? imp.data.length : 0), 0
                      )}
                    </Badge>
                  </div>
                </>
              ) : dataSource === 'proyectos' ? (
                <>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Proyectos de Agua</span>
                    <Badge variant="secondary">{(projects as any[]).length}</Badge>
                  </div>
                </>
              ) : null}
              <div className="flex justify-between items-center">
                <span className="text-sm">Fuente Activa</span>
                <Badge variant="default">
                  {dataSource === 'forms' ? 'Formularios' : 
                   dataSource === 'sheets' ? 'Google Sheets' : 
                   dataSource === 'proyectos' ? 'Proyectos de Agua' : 'Formularios'}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Chat principal */}
        <div className="lg:col-span-3">
          <Card className="h-[700px] flex flex-col">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <i className="fas fa-robot text-blue-600"></i>
                Chat con Asistente IA
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col overflow-hidden">
              {/* Área de mensajes */}
              <div className="flex-1 overflow-hidden mb-4">
                <ScrollArea className="h-full pr-4" ref={scrollAreaRef}>
                  <div className="space-y-4">
                    {messages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-lg p-3 ${
                            message.role === 'user'
                              ? 'bg-blue-600 text-white'
                              : 'bg-gray-100 text-gray-900 border'
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            {message.role === 'assistant' && (
                              <i className="fas fa-robot text-blue-600 mt-1 flex-shrink-0"></i>
                            )}
                            <div className="flex-1">
                              <div className="text-sm font-light">
                                {renderFormattedText(message.content)}
                              </div>
                              
                              {/* Display interactive Plotly chart if available */}
                              {message.plotlyChart && (
                                <div className="mt-3 space-y-3">
                                  <div className="border rounded-lg bg-white p-4 shadow-sm">
                                    <div className="flex justify-between items-center mb-3">
                                      <h4 className="font-semibold text-sm text-gray-700 flex items-center gap-2">
                                        <BarChart3 className="w-4 h-4 text-blue-600" />
                                        Gráfico Interactivo
                                      </h4>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                          const plotData = JSON.parse(message.plotlyChart);
                                          // Download chart as HTML
                                          const html = `
                                            <!DOCTYPE html>
                                            <html>
                                            <head>
                                              <title>Gráfico Interactivo - MEPYD</title>
                                              <script src="https://cdn.plot.ly/plotly-latest.min.js"></script>
                                            </head>
                                            <body>
                                              <div id="chart" style="width:100%;height:600px;"></div>
                                              <script>
                                                Plotly.newPlot('chart', ${message.plotlyChart});
                                              </script>
                                            </body>
                                            </html>
                                          `;
                                          const blob = new Blob([html], { type: 'text/html' });
                                          const url = URL.createObjectURL(blob);
                                          const a = document.createElement('a');
                                          a.href = url;
                                          a.download = 'grafico_interactivo.html';
                                          document.body.appendChild(a);
                                          a.click();
                                          document.body.removeChild(a);
                                          URL.revokeObjectURL(url);
                                        }}
                                      >
                                        <Download className="w-4 h-4 mr-2" />
                                        Descargar
                                      </Button>
                                    </div>
                                    <div className="chart-container">
                                      <Plot
                                        data={typeof message.plotlyChart === 'string' ? JSON.parse(message.plotlyChart).data : message.plotlyChart.data}
                                        layout={{
                                          ...(typeof message.plotlyChart === 'string' ? JSON.parse(message.plotlyChart).layout : message.plotlyChart.layout),
                                          autosize: true,
                                          width: 900,
                                          height: 600,
                                          margin: { l: 60, r: 40, t: 60, b: 80 },
                                          font: { size: 14 }
                                        }}
                                        config={{
                                          displayModeBar: true,
                                          displaylogo: false,
                                          modeBarButtonsToRemove: ['pan2d', 'lasso2d'],
                                          toImageButtonOptions: {
                                            format: 'png',
                                            filename: 'grafico_mepyd',
                                            height: 600,
                                            width: 900,
                                            scale: 2
                                          }
                                        }}
                                        style={{ width: '100%', height: '600px', minHeight: '500px' }}
                                        useResizeHandler={true}
                                      />
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* Fallback to static chart if interactive not available */}
                              {!message.plotlyChart && message.chart && (
                                <div className="mt-3 space-y-3">
                                  <div className="border rounded-lg bg-white p-4 shadow-sm">
                                    <h4 className="font-semibold text-sm mb-2 text-gray-700">
                                      Visualización Avanzada (Seaborn/Matplotlib)
                                    </h4>
                                    <img 
                                      src={`data:image/png;base64,${message.chart}`}
                                      alt="Advanced Chart"
                                      className="max-w-full h-auto rounded border"
                                    />
                                  </div>
                                  
                                  {/* Chart Analysis Metadata */}
                                  {message.chartAnalysis && (
                                    <div className="border rounded-lg bg-gray-50 p-3">
                                      <h5 className="font-medium text-xs mb-2 text-gray-600">
                                        Análisis de Datos
                                      </h5>
                                      <div className="grid grid-cols-2 gap-2 text-xs">
                                        <div>
                                          <span className="font-medium">Tipo:</span> {message.chartAnalysis.chart_type}
                                        </div>
                                        <div>
                                          <span className="font-medium">Registros:</span> {message.chartAnalysis.data_shape?.[0]}
                                        </div>
                                        {message.chartAnalysis.x_col && (
                                          <div>
                                            <span className="font-medium">Eje X:</span> {message.chartAnalysis.x_col}
                                          </div>
                                        )}
                                        {message.chartAnalysis.y_col && (
                                          <div>
                                            <span className="font-medium">Eje Y:</span> {message.chartAnalysis.y_col}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                  
                                  {/* Statistical Summary */}
                                  {message.statistics?.summary && (
                                    <div className="border rounded-lg bg-blue-50 p-3">
                                      <h5 className="font-medium text-xs mb-2 text-blue-700">
                                        Estadísticas Descriptivas
                                      </h5>
                                      <div className="text-xs space-y-1">
                                        {Object.entries(message.statistics.summary).slice(0, 3).map(([key, stats]: [string, any]) => (
                                          <div key={key} className="flex justify-between">
                                            <span className="font-medium">{key}:</span>
                                            <span>μ={stats.mean?.toFixed(2)} σ={stats.std?.toFixed(2)}</span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                              
                              {/* Fallback for basic SVG charts */}
                              {!message.chart && message.chart && (
                                <div className="mt-3">
                                  <div 
                                    dangerouslySetInnerHTML={{
                                      __html: atob(message.chart)
                                    }}
                                    className="chart-container max-w-full rounded-lg border shadow-sm bg-white p-2"
                                  />
                                </div>
                              )}
                              <p className={`text-xs mt-1 ${
                                message.role === 'user' ? 'text-blue-200' : 'text-gray-500'
                              }`}>
                                {message.timestamp.toLocaleTimeString('es-ES', { 
                                  hour: '2-digit', 
                                  minute: '2-digit' 
                                })}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}

                    {/* Indicador de carga */}
                    {chatMutation.isPending && (
                      <div className="flex justify-start">
                        <div className="bg-gray-100 text-gray-900 border rounded-lg p-3 max-w-[80%]">
                          <div className="flex items-center gap-2">
                            <i className="fas fa-robot text-blue-600"></i>
                            <div className="flex gap-1">
                              <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce"></div>
                              <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                              <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                            </div>
                            <span className="text-sm text-gray-600">Generando respuesta...</span>
                          </div>
                        </div>
                      </div>
                    )}
                    {/* Elemento invisible para auto-scroll */}
                    <div ref={messagesEndRef} />
                  </div>
                </ScrollArea>
              </div>

              {/* Input de mensaje - área fija */}
              <div className="border-t pt-4 bg-white">
                <div className="flex gap-2">
                  <Input
                    placeholder="Pregunta sobre tus datos de formularios..."
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    disabled={chatMutation.isPending}
                    className="flex-1"
                  />
                  <Button
                    onClick={handleSendMessage}
                    disabled={!inputMessage.trim() || chatMutation.isPending}
                    className="px-6"
                  >
                    {chatMutation.isPending ? (
                      <i className="fas fa-spinner animate-spin"></i>
                    ) : (
                      <i className="fas fa-paper-plane"></i>
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}