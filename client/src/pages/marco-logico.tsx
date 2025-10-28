import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useActiveProject } from "@/contexts/ActiveProjectContext";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Save, Edit3, CheckCircle, Plus, Calendar, BarChart3, KanbanSquare, Clock, User, Target, Loader2 } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "react-beautiful-dnd";
import { format, addDays, differenceInDays } from "date-fns";
import { es } from "date-fns/locale";
import type { Project } from "@/../../shared/schema";

// Interfaces para Kanban
interface KanbanTask {
  id: string;
  title: string;
  description: string;
  assignee: string;
  priority: 'alta' | 'media' | 'baja';
  dueDate: string;
  category: 'fin' | 'proposito' | 'componentes' | 'actividades';
  status: 'todo' | 'progress' | 'review' | 'done';
  estimatedHours: number;
  completedHours: number;
  dependencies: string[];
}

interface KanbanColumn {
  id: string;
  title: string;
  tasks: KanbanTask[];
}

// Interfaces para Gantt
interface GanttTask {
  id: string;
  name: string;
  start: Date;
  end: Date;
  progress: number;
  type: 'task' | 'milestone' | 'project';
  dependencies?: string[];
  assignee: string;
  category: 'fin' | 'proposito' | 'componentes' | 'actividades';
}

interface MarcoLogicoData {
  id?: number;
  projectId: number;
  fin: string;
  proposito: string;
  componentes: string;
  actividades: string;
  indicadoresFin: string;
  indicadoresProposito: string;
  indicadoresComponentes: string;
  indicadoresActividades: string;
  mediosVerificacionFin: string;
  mediosVerificacionProposito: string;
  mediosVerificacionComponentes: string;
  mediosVerificacionActividades: string;
  supuestosFin: string;
  supuestosProposito: string;
  supuestosComponentes: string;
  supuestosActividades: string;
  kanbanTasks: KanbanTask[];
  ganttTasks: GanttTask[];
  updatedAt?: string;
}

const emptyMarcoLogico: Omit<MarcoLogicoData, 'projectId'> = {
  fin: "",
  proposito: "",
  componentes: "",
  actividades: "",
  indicadoresFin: "",
  indicadoresProposito: "",
  indicadoresComponentes: "",
  indicadoresActividades: "",
  mediosVerificacionFin: "",
  mediosVerificacionProposito: "",
  mediosVerificacionComponentes: "",
  mediosVerificacionActividades: "",
  supuestosFin: "",
  supuestosProposito: "",
  supuestosComponentes: "",
  supuestosActividades: "",
  kanbanTasks: [],
  ganttTasks: []
};

// Datos demo para Kanban
const demoKanbanData: KanbanColumn[] = [
  {
    id: 'todo',
    title: 'Por Hacer',
    tasks: [
      {
        id: 'task-1',
        title: 'Definir objetivos de desarrollo sostenible',
        description: 'Establecer metas claras para el proyecto de agua potable',
        assignee: 'María González',
        priority: 'alta',
        dueDate: '2025-02-15',
        category: 'fin',
        status: 'todo',
        estimatedHours: 16,
        completedHours: 0,
        dependencies: []
      },
      {
        id: 'task-2',
        title: 'Análisis de cobertura actual',
        description: 'Evaluar el estado actual del sistema de agua',
        assignee: 'Carlos Rodríguez',
        priority: 'alta',
        dueDate: '2025-02-20',
        category: 'proposito',
        status: 'todo',
        estimatedHours: 24,
        completedHours: 0,
        dependencies: []
      }
    ]
  },
  {
    id: 'progress',
    title: 'En Progreso',
    tasks: [
      {
        id: 'task-3',
        title: 'Instalación de sistemas de medición',
        description: 'Implementar medidores inteligentes en zona piloto',
        assignee: 'Ana Martínez',
        priority: 'media',
        dueDate: '2025-03-01',
        category: 'componentes',
        status: 'progress',
        estimatedHours: 40,
        completedHours: 15,
        dependencies: ['task-2']
      }
    ]
  },
  {
    id: 'review',
    title: 'En Revisión',
    tasks: [
      {
        id: 'task-4',
        title: 'Capacitación de personal técnico',
        description: 'Formar al equipo en nuevas tecnologías',
        assignee: 'Luis Fernández',
        priority: 'media',
        dueDate: '2025-02-28',
        category: 'actividades',
        status: 'review',
        estimatedHours: 32,
        completedHours: 32,
        dependencies: []
      }
    ]
  },
  {
    id: 'done',
    title: 'Completado',
    tasks: [
      {
        id: 'task-5',
        title: 'Estudio de factibilidad',
        description: 'Análisis técnico y financiero completado',
        assignee: 'Pedro Jiménez',
        priority: 'alta',
        dueDate: '2025-01-30',
        category: 'proposito',
        status: 'done',
        estimatedHours: 48,
        completedHours: 48,
        dependencies: []
      }
    ]
  }
];

// Datos demo para Gantt
const demoGanttTasks: GanttTask[] = [
  {
    id: 'gantt-1',
    name: 'Fase 1: Planificación',
    start: new Date('2025-01-15'),
    end: new Date('2025-02-15'),
    progress: 75,
    type: 'project',
    assignee: 'Equipo de Planificación',
    category: 'fin'
  },
  {
    id: 'gantt-2',
    name: 'Análisis de Stakeholders',
    start: new Date('2025-01-20'),
    end: new Date('2025-02-05'),
    progress: 100,
    type: 'task',
    assignee: 'María González',
    category: 'proposito'
  },
  {
    id: 'gantt-3',
    name: 'Diseño del Sistema',
    start: new Date('2025-02-10'),
    end: new Date('2025-03-10'),
    progress: 30,
    type: 'task',
    dependencies: ['gantt-2'],
    assignee: 'Carlos Rodríguez',
    category: 'componentes'
  },
  {
    id: 'gantt-4',
    name: 'Implementación Piloto',
    start: new Date('2025-03-15'),
    end: new Date('2025-04-30'),
    progress: 0,
    type: 'task',
    dependencies: ['gantt-3'],
    assignee: 'Ana Martínez',
    category: 'actividades'
  }
];

export default function MarcoLogico() {
  const { activeProjectId } = useActiveProject();
  const [selectedProjectId, setSelectedProjectId] = useState(activeProjectId);
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [marcoLogicoData, setMarcoLogicoData] = useState<MarcoLogicoData | null>(null);
  const [activeTab, setActiveTab] = useState('matriz');
  const [kanbanData, setKanbanData] = useState<KanbanColumn[]>(demoKanbanData);
  const [ganttTasks, setGanttTasks] = useState<GanttTask[]>(demoGanttTasks);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [newTask, setNewTask] = useState<Partial<KanbanTask>>({});
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const initialLoadRef = useRef(true);
  const { toast } = useToast();

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: marcoLogico, refetch } = useQuery<MarcoLogicoData>({
    queryKey: ["/api/marco-logico", selectedProjectId],
    enabled: !!selectedProjectId,
  });

  const saveMarcoLogicoMutation = useMutation({
    mutationFn: async (data: MarcoLogicoData) => {
      const method = data.id ? "PUT" : "POST";
      const url = data.id ? `/api/marco-logico/${data.id}` : "/api/marco-logico";
      const response = await apiRequest(method, url, data);
      return response.json();
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/marco-logico", selectedProjectId] });
      await refetch();
      setSaveStatus('saved');
      // Reset saved status after 2 seconds
      setTimeout(() => setSaveStatus('idle'), 2000);
    },
    onError: (error) => {
      setSaveStatus('idle');
      toast({
        title: "Error al guardar",
        description: `No se pudo guardar: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (marcoLogico) {
      setMarcoLogicoData(marcoLogico);
    } else if (selectedProjectId) {
      setMarcoLogicoData({ ...emptyMarcoLogico, projectId: parseInt(selectedProjectId) });
    }
    // Only set initial load to true when project changes
    initialLoadRef.current = true;
  }, [marcoLogico, selectedProjectId]);

  useEffect(() => {
    setSelectedProjectId(activeProjectId);
  }, [activeProjectId]);

  // Auto-save effect with debounce
  useEffect(() => {
    // Skip auto-save on initial load or when no data
    if (initialLoadRef.current || !marcoLogicoData || !marcoLogicoData.projectId) {
      if (initialLoadRef.current) {
        initialLoadRef.current = false;
      }
      return;
    }

    // Clear any existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Set status to saving
    setSaveStatus('saving');

    // Set new timeout for auto-save (2 seconds after user stops typing)
    saveTimeoutRef.current = setTimeout(() => {
      if (marcoLogicoData) {
        saveMarcoLogicoMutation.mutate(marcoLogicoData);
      }
    }, 2000);

    // Cleanup function
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marcoLogicoData]);

  const handleSave = () => {
    if (marcoLogicoData) {
      saveMarcoLogicoMutation.mutate(marcoLogicoData);
    }
  };

  const handleFieldChange = (field: keyof MarcoLogicoData, value: string) => {
    if (marcoLogicoData) {
      setMarcoLogicoData(prev => prev ? { ...prev, [field]: value } : null);
    }
  };

  const currentProject = projects.find(p => p.id.toString() === selectedProjectId);
  const filteredProjects = projects.filter(p => 
    !p.name.toLowerCase().includes('dashboard google sheets') && 
    !p.name.toLowerCase().includes('subido')
  );

  const renderEditableField = (
    fieldKey: keyof MarcoLogicoData,
    label: string,
    isTextarea = true,
    placeholder = ""
  ) => {
    const isEditing = editingSection === fieldKey;
    const value = marcoLogicoData?.[fieldKey] as string || "";

    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-medium text-gray-700">{label}</Label>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setEditingSection(isEditing ? null : fieldKey)}
            className="h-8 w-8 p-0"
          >
            <Edit3 className="h-4 w-4" />
          </Button>
        </div>
        
        {isEditing ? (
          <div className="space-y-2">
            {isTextarea ? (
              <Textarea
                value={value}
                onChange={(e) => handleFieldChange(fieldKey, e.target.value)}
                placeholder={placeholder}
                rows={4}
                className="resize-none"
                autoFocus
              />
            ) : (
              <Input
                value={value}
                onChange={(e) => handleFieldChange(fieldKey, e.target.value)}
                placeholder={placeholder}
                autoFocus
              />
            )}
          </div>
        ) : (
          <div 
            className="min-h-[40px] p-3 border rounded-md bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors"
            onClick={() => setEditingSection(fieldKey)}
          >
            {value || (
              <span className="text-gray-400 italic">
                Haz clic para agregar {label.toLowerCase()}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Marco Lógico</h1>
            <p className="text-gray-600">Matriz de planificación y seguimiento de proyectos</p>
          </div>
          <div className="flex items-center gap-2">
            {saveStatus === 'saving' && (
              <Badge variant="outline" className="flex items-center gap-2">
                <Loader2 className="h-3 w-3 animate-spin" />
                Guardando...
              </Badge>
            )}
            {saveStatus === 'saved' && (
              <Badge variant="default" className="flex items-center gap-2 bg-green-600">
                <CheckCircle className="h-3 w-3" />
                Guardado
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* Project Selector */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">Seleccionar Proyecto</CardTitle>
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
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {currentProject && (
              <Badge variant="outline" className="px-3 py-1">
                {currentProject.entity || "Sin entidad"}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {selectedProjectId && marcoLogicoData && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          
          {/* Columna 1: Resumen Narrativo */}
          <Card>
            <CardHeader>
              <CardTitle className="text-center bg-blue-600 text-white p-2 rounded">
                Resumen Narrativo
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {renderEditableField(
                "fin",
                "FIN",
                true,
                "Describe el objetivo de desarrollo al que contribuye el proyecto..."
              )}
              
              {renderEditableField(
                "proposito",
                "PROPÓSITO",
                true,
                "Resultado directo que se espera lograr con el proyecto..."
              )}
              
              {renderEditableField(
                "componentes",
                "COMPONENTES",
                true,
                "Productos o servicios que debe entregar el proyecto..."
              )}
              
              {renderEditableField(
                "actividades",
                "ACTIVIDADES",
                true,
                "Acciones necesarias para producir los componentes..."
              )}
            </CardContent>
          </Card>

          {/* Columna 2: Indicadores */}
          <Card>
            <CardHeader>
              <CardTitle className="text-center bg-green-600 text-white p-2 rounded">
                Indicadores
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {renderEditableField(
                "indicadoresFin",
                "Indicadores de Fin",
                true,
                "Medidas del logro del objetivo de desarrollo..."
              )}
              
              {renderEditableField(
                "indicadoresProposito",
                "Indicadores de Propósito",
                true,
                "Medidas del logro del propósito del proyecto..."
              )}
              
              {renderEditableField(
                "indicadoresComponentes",
                "Indicadores de Componentes",
                true,
                "Medidas de los productos entregados..."
              )}
              
              {renderEditableField(
                "indicadoresActividades",
                "Indicadores de Actividades",
                true,
                "Medidas del progreso en la ejecución..."
              )}
            </CardContent>
          </Card>

          {/* Columna 3: Medios de Verificación */}
          <Card>
            <CardHeader>
              <CardTitle className="text-center bg-orange-600 text-white p-2 rounded">
                Medios de Verificación
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {renderEditableField(
                "mediosVerificacionFin",
                "Fuentes para Fin",
                true,
                "Fuentes de información para verificar los indicadores del fin..."
              )}
              
              {renderEditableField(
                "mediosVerificacionProposito",
                "Fuentes para Propósito",
                true,
                "Fuentes de información para verificar el propósito..."
              )}
              
              {renderEditableField(
                "mediosVerificacionComponentes",
                "Fuentes para Componentes",
                true,
                "Fuentes de información para verificar los componentes..."
              )}
              
              {renderEditableField(
                "mediosVerificacionActividades",
                "Fuentes para Actividades",
                true,
                "Fuentes de información para verificar las actividades..."
              )}
            </CardContent>
          </Card>

          {/* Columna 4: Supuestos */}
          <Card>
            <CardHeader>
              <CardTitle className="text-center bg-red-600 text-white p-2 rounded">
                Supuestos
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {renderEditableField(
                "supuestosFin",
                "Supuestos para Fin",
                true,
                "Condiciones externas necesarias para sostener el fin..."
              )}
              
              {renderEditableField(
                "supuestosProposito",
                "Supuestos para Propósito",
                true,
                "Condiciones externas para lograr el fin..."
              )}
              
              {renderEditableField(
                "supuestosComponentes",
                "Supuestos para Componentes",
                true,
                "Condiciones externas para lograr el propósito..."
              )}
              
              {renderEditableField(
                "supuestosActividades",
                "Supuestos para Actividades",
                true,
                "Condiciones externas para completar las actividades..."
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {marcoLogicoData?.updatedAt && (
        <div className="mt-6 text-center text-sm text-gray-500">
          <CheckCircle className="inline h-4 w-4 mr-1" />
          Última actualización: {new Date(marcoLogicoData.updatedAt).toLocaleDateString()}
        </div>
      )}
    </div>
  );
}