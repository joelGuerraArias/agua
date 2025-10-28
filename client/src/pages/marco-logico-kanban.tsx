import { useState, useEffect } from "react";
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
import { Save, Edit3, CheckCircle, Plus, Calendar, BarChart3, KanbanSquare, Clock, User, Target, AlertCircle, Trash2, Pencil } from "lucide-react";
import { DragDropContext, Droppable, Draggable } from "react-beautiful-dnd";
import { format, addDays, differenceInDays } from "date-fns";
import { es } from "date-fns/locale";
import type { WaterProject } from "@/../../shared/schema";

// Interfaces para Kanban (status matches DB 1:1)
interface KanbanTask {
  id: string;
  projectId: string; // ID del proyecto al que pertenece la tarea
  title: string;
  description: string;
  assignee: string;
  assigneeEmail?: string; // Email del responsable para notificaciones
  priority: 'alta' | 'media' | 'baja';
  dueDate: string; // Fecha de inicio
  endDate: string; // Fecha de caducidad/finalización
  category: 'fin' | 'proposito' | 'componentes' | 'actividades';
  status: 'todo' | 'progress' | 'done' | 'blocked';
  estimatedHours: number;
  actualHours: number;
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

// Database task interface (from timeline-tasks endpoint)
interface DBTask {
  id: number;
  projectId: number;
  name: string;
  description?: string;
  status: 'not_started' | 'in_progress' | 'completed' | 'blocked';
  progress: number;
  priority: 'high' | 'medium' | 'low';
  category?: string;
  startDate: string;
  endDate: string;
  responsibleName?: string;
  responsibleEmail?: string;
  estimatedHours?: number;
  actualHours?: number;
}

// Status mapping utilities (1:1 mapping now - no "review" column)
const statusUIToDB = (uiStatus: 'todo' | 'progress' | 'done' | 'blocked'): 'not_started' | 'in_progress' | 'completed' | 'blocked' => {
  const mapping = {
    'todo': 'not_started',
    'progress': 'in_progress',
    'done': 'completed',
    'blocked': 'blocked'
  } as const;
  return mapping[uiStatus];
};

const statusDBToUI = (dbStatus: 'not_started' | 'in_progress' | 'completed' | 'blocked'): 'todo' | 'progress' | 'done' | 'blocked' => {
  const mapping = {
    'not_started': 'todo',
    'in_progress': 'progress',
    'completed': 'done',
    'blocked': 'blocked'
  } as const;
  return mapping[dbStatus];
};

const priorityUIToDB = (uiPriority: 'alta' | 'media' | 'baja'): 'high' | 'medium' | 'low' => {
  const mapping = {
    'alta': 'high',
    'media': 'medium',
    'baja': 'low'
  } as const;
  return mapping[uiPriority];
};

const priorityDBToUI = (dbPriority: 'high' | 'medium' | 'low'): 'alta' | 'media' | 'baja' => {
  const mapping = {
    'high': 'alta',
    'medium': 'media',
    'low': 'baja'
  } as const;
  return mapping[dbPriority];
};

// Convert DB task to Kanban task
const dbTaskToKanban = (dbTask: DBTask): KanbanTask => {
  return {
    id: `task-${dbTask.id}`,
    projectId: dbTask.projectId.toString(),
    title: dbTask.name,
    description: dbTask.description || '',
    assignee: dbTask.responsibleName || '',
    assigneeEmail: dbTask.responsibleEmail,
    priority: priorityDBToUI(dbTask.priority),
    dueDate: dbTask.startDate.split('T')[0],
    endDate: dbTask.endDate.split('T')[0],
    category: (dbTask.category || 'actividades') as any,
    status: statusDBToUI(dbTask.status),
    estimatedHours: dbTask.estimatedHours || 0,
    actualHours: dbTask.actualHours || 0,
    dependencies: []
  };
};

// Datos demo eliminados - Las tareas ahora se guardan en localStorage y se filtran por proyecto
const demoKanbanDataUnused: KanbanColumn[] = [
  {
    id: 'todo',
    title: 'Por Hacer',
    tasks: [
      {
        id: 'task-1',
        projectId: '0',
        title: 'Definir objetivos de desarrollo sostenible',
        description: 'Establecer metas claras para el proyecto de agua potable',
        assignee: 'María González',
        priority: 'alta',
        dueDate: '2025-02-15',
        endDate: '2025-02-28',
        category: 'fin',
        status: 'todo',
        estimatedHours: 16,
        actualHours: 0,
        dependencies: []
      },
      {
        id: 'task-2',
        projectId: '0',
        title: 'Análisis de cobertura actual',
        description: 'Evaluar el estado actual del sistema de agua',
        assignee: 'Carlos Rodríguez',
        priority: 'alta',
        dueDate: '2025-02-19',
        endDate: '2025-02-28',
        category: 'proposito',
        status: 'todo',
        estimatedHours: 24,
        actualHours: 0,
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
        projectId: '0',
        title: 'Instalación de sistemas de medición',
        description: 'Implementar medidores inteligentes en zona piloto',
        assignee: 'Ana Martínez',
        priority: 'media',
        dueDate: '2025-02-28',
        endDate: '2025-03-15',
        category: 'componentes',
        status: 'progress',
        estimatedHours: 40,
        actualHours: 15,
        dependencies: ['task-2']
      }
    ]
  },
  {
    id: 'blocked',
    title: 'Bloqueado',
    tasks: [
      {
        id: 'task-4',
        projectId: '0',
        title: 'Capacitación de personal técnico',
        description: 'Formar al equipo en nuevas tecnologías',
        assignee: 'Luis Fernández',
        priority: 'media',
        dueDate: '2025-02-20',
        endDate: '2025-02-28',
        category: 'actividades',
        status: 'blocked',
        estimatedHours: 32,
        actualHours: 32,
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
        projectId: '0',
        title: 'Estudio de factibilidad',
        description: 'Análisis técnico y financiero completado',
        assignee: 'Pedro Jiménez',
        priority: 'alta',
        dueDate: '2025-01-15',
        endDate: '2025-01-30',
        category: 'proposito',
        status: 'done',
        estimatedHours: 48,
        actualHours: 48,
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

export default function MarcoLogicoKanban() {
  const { activeProjectId, activeProjectName } = useActiveProject();
  const [selectedProjectId, setSelectedProjectId] = useState<string>(activeProjectId?.toString() || "");
  const [activeTab, setActiveTab] = useState('kanban');
  const [kanbanData, setKanbanData] = useState<KanbanColumn[]>([
    { id: 'todo', title: 'Por Hacer', tasks: [] },
    { id: 'progress', title: 'En Progreso', tasks: [] },
    { id: 'done', title: 'Completado', tasks: [] },
    { id: 'blocked', title: 'Bloqueado', tasks: [] }
  ]);
  const [ganttTasks, setGanttTasks] = useState<GanttTask[]>([]);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [newTask, setNewTask] = useState<Partial<KanbanTask>>({});
  const [isEditingTask, setIsEditingTask] = useState(false);
  const [editingTask, setEditingTask] = useState<KanbanTask | null>(null);
  const { toast } = useToast();

  const { data: waterProjects = [] } = useQuery<WaterProject[]>({
    queryKey: ["/api/water-projects"],
  });

  // Obtener TODOS los usuarios de la prestadora (no solo el equipo del proyecto)
  const { data: allProviderUsers = [] } = useQuery<any[]>({
    queryKey: ["/api/service-provider-users"],
  });

  // Cargar tareas desde la base de datos (usar ID numérico para consistencia con project-analysis)
  const { data: dbTasks = [], isLoading: tasksLoading } = useQuery<DBTask[]>({
    queryKey: ["/api/water-projects", parseInt(selectedProjectId || "0"), "timeline-tasks"],
    queryFn: async () => {
      if (!selectedProjectId) return [];
      const response = await fetch(`/api/water-projects/${selectedProjectId}/timeline-tasks`, { 
        credentials: 'include' 
      });
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!selectedProjectId
  });

  // Convertir tareas de BD a formato Kanban
  const allTasks = dbTasks.map(dbTaskToKanban);

  // Mutation para actualizar el estado de una tarea (drag & drop)
  const updateTaskStatusMutation = useMutation({
    mutationFn: async ({ taskId, status }: { taskId: string, status: 'todo' | 'progress' | 'done' | 'blocked' }) => {
      const numericId = parseInt(taskId.replace('task-', ''));
      const dbStatus = statusUIToDB(status);
      
      return apiRequest('PUT', `/api/project-tasks/${numericId}`, { status: dbStatus });
    },
    onSuccess: () => {
      const projectIdNum = parseInt(selectedProjectId || "0");
      queryClient.invalidateQueries({ queryKey: ["/api/water-projects", projectIdNum, "timeline-tasks"] });
    }
  });

  // Mutation para actualizar una tarea completa (editar)
  const updateTaskMutation = useMutation({
    mutationFn: async (task: KanbanTask) => {
      const numericId = parseInt(task.id.replace('task-', ''));
      
      return apiRequest('PUT', `/api/project-tasks/${numericId}`, {
        name: task.title,
        description: task.description,
        responsibleName: task.assignee,
        responsibleEmail: task.assigneeEmail,
        priority: priorityUIToDB(task.priority),
        category: task.category,
        estimatedHours: task.estimatedHours,
        actualHours: task.actualHours,
        startDate: new Date(task.dueDate),
        endDate: new Date(task.endDate),
        status: statusUIToDB(task.status)
      });
    },
    onSuccess: () => {
      const projectIdNum = parseInt(selectedProjectId || "0");
      queryClient.invalidateQueries({ queryKey: ["/api/water-projects", projectIdNum, "timeline-tasks"] });
    }
  });

  // Mutation para eliminar una tarea
  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const numericId = parseInt(taskId.replace('task-', ''));
      
      return apiRequest('DELETE', `/api/project-tasks/${numericId}`);
    },
    onSuccess: () => {
      const projectIdNum = parseInt(selectedProjectId || "0");
      queryClient.invalidateQueries({ queryKey: ["/api/water-projects", projectIdNum, "timeline-tasks"] });
    }
  });

  // Usar directamente los proyectos de agua sin filtrar
  const filteredProjects = waterProjects;

  const currentProject = waterProjects.find(p => p.id.toString() === selectedProjectId);

  // Sync with active project from navbar
  useEffect(() => {
    if (activeProjectId) {
      setSelectedProjectId(activeProjectId.toString());
    } else if (!selectedProjectId && filteredProjects.length > 0) {
      // Auto-select the first project if none is selected
      setSelectedProjectId(filteredProjects[0].id.toString());
    }
  }, [activeProjectId, filteredProjects, selectedProjectId]);

  // Organizar tareas por columnas (4 columnas que coinciden 1:1 con BD)
  // El servidor ya filtró por proyecto, así que allTasks solo contiene tareas del proyecto seleccionado
  useEffect(() => {
    if (!selectedProjectId || !allTasks) return;
    
    const newKanbanData = [
      { id: 'todo', title: 'Por Hacer', tasks: allTasks.filter(t => t.status === 'todo') },
      { id: 'progress', title: 'En Progreso', tasks: allTasks.filter(t => t.status === 'progress') },
      { id: 'done', title: 'Completado', tasks: allTasks.filter(t => t.status === 'done') },
      { id: 'blocked', title: 'Bloqueado', tasks: allTasks.filter(t => t.status === 'blocked') }
    ];

    setKanbanData(newKanbanData);
  }, [allTasks, selectedProjectId]);

  // Convertir tareas de Kanban a Gantt cuando cambien los datos
  useEffect(() => {
    convertKanbanToGantt();
  }, [kanbanData]);

  // Funciones para Kanban
  const handleDragEnd = (result: any) => {
    if (!result.destination) return;

    const { source, destination } = result;
    
    if (source.droppableId !== destination.droppableId) {
      const sourceColumn = kanbanData.find(col => col.id === source.droppableId);
      const destColumn = kanbanData.find(col => col.id === destination.droppableId);
      
      if (sourceColumn && destColumn) {
        const movedTask = sourceColumn.tasks[source.index];
        const newStatus = destination.droppableId as 'todo' | 'progress' | 'done' | 'blocked';

        // Actualizar en la BD
        updateTaskStatusMutation.mutate({ 
          taskId: movedTask.id, 
          status: newStatus 
        }, {
          onSuccess: () => {
            toast({
              title: "Tarea movida",
              description: `"${movedTask.title}" se movió a ${destColumn.title}`,
            });
          }
        });
      }
    }
  };

  const addNewTask = async () => {
    if (newTask.title && newTask.assignee && selectedProjectId) {
      const startDate = newTask.dueDate || format(addDays(new Date(), 7), 'yyyy-MM-dd');
      const endDate = newTask.endDate || format(addDays(new Date(startDate), 14), 'yyyy-MM-dd');
      
      try {
        // Crear la tarea en el backend (también envía el email)
        const response = await fetch(`/api/water-projects/${selectedProjectId}/timeline-tasks`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: newTask.title,
            description: newTask.description || '',
            responsibleName: newTask.assignee,
            responsibleEmail: newTask.assigneeEmail,
            priority: newTask.priority || 'medium',
            category: newTask.category || 'actividades',
            estimatedHours: newTask.estimatedHours || 8,
            startDate: new Date(startDate),
            endDate: new Date(endDate),
            status: 'not_started'
          }),
        });

        if (!response.ok) {
          throw new Error('Error al crear la tarea');
        }

        // Invalidar queries para recargar las tareas desde la BD
        const projectIdNum = parseInt(selectedProjectId || "0");
        queryClient.invalidateQueries({ queryKey: ["/api/water-projects", projectIdNum, "timeline-tasks"] });

        setNewTask({});
        setIsAddingTask(false);
        
        toast({
          title: "Tarea creada exitosamente",
          description: newTask.assigneeEmail 
            ? `La tarea se creó y se envió una notificación a ${newTask.assigneeEmail}`
            : `La tarea se agregó al proyecto ${currentProject?.name}`,
        });
      } catch (error) {
        console.error('Error al crear la tarea:', error);
        toast({
          title: "Error al crear la tarea",
          description: "Hubo un problema al crear la tarea. Por favor, intenta nuevamente.",
          variant: "destructive"
        });
      }
    }
  };

  const deleteTask = (taskId: string) => {
    deleteTaskMutation.mutate(taskId, {
      onSuccess: () => {
        toast({
          title: "Tarea eliminada",
          description: "La tarea se eliminó exitosamente del tablero Kanban",
        });
      },
      onError: () => {
        toast({
          title: "Error al eliminar",
          description: "No se pudo eliminar la tarea. Intenta nuevamente.",
          variant: "destructive"
        });
      }
    });
  };

  const openEditTask = (task: KanbanTask) => {
    setEditingTask(task);
    setIsEditingTask(true);
  };

  const saveEditTask = () => {
    if (editingTask) {
      updateTaskMutation.mutate(editingTask, {
        onSuccess: () => {
          setEditingTask(null);
          setIsEditingTask(false);
          toast({
            title: "Tarea actualizada",
            description: "Los cambios se guardaron exitosamente",
          });
        },
        onError: () => {
          toast({
            title: "Error al actualizar",
            description: "No se pudieron guardar los cambios. Intenta nuevamente.",
            variant: "destructive"
          });
        }
      });
    }
  };

  // Convertir tareas de Kanban a tareas de Gantt
  const convertKanbanToGantt = () => {
    const ganttFromKanban: GanttTask[] = [];
    kanbanData.forEach(column => {
      column.tasks.forEach(task => {
        ganttFromKanban.push({
          id: task.id,
          name: task.title,
          start: new Date(task.dueDate),
          end: new Date(task.endDate),
          progress: task.actualHours > 0 ? Math.round((task.actualHours / task.estimatedHours) * 100) : 0,
          type: 'task',
          assignee: task.assignee,
          category: task.category,
          dependencies: task.dependencies
        });
      });
    });
    setGanttTasks(ganttFromKanban);
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'alta': return 'bg-red-100 text-red-800 border-red-200';
      case 'media': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'baja': return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'fin': return 'bg-purple-100 text-purple-800';
      case 'proposito': return 'bg-blue-100 text-blue-800';
      case 'componentes': return 'bg-green-100 text-green-800';
      case 'actividades': return 'bg-orange-100 text-orange-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const renderKanbanBoard = () => (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="flex gap-6 overflow-x-auto pb-4">
        {kanbanData.map((column) => (
          <div key={column.id} className="flex-shrink-0 w-80">
            <div className="bg-gray-100 rounded-lg p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-800">{column.title}</h3>
                <Badge variant="secondary">{column.tasks.length}</Badge>
              </div>
              
              <Droppable droppableId={column.id}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`space-y-3 min-h-[400px] ${
                      snapshot.isDraggingOver ? 'bg-blue-50' : ''
                    }`}
                  >
                    {column.tasks.map((task, index) => (
                      <Draggable key={task.id} draggableId={task.id} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            className={`bg-white rounded-lg p-4 shadow-sm border ${
                              snapshot.isDragging ? 'shadow-lg' : ''
                            }`}
                          >
                            <div className="space-y-3">
                              <div className="flex items-start justify-between">
                                <h4 className="font-medium text-gray-900 text-sm leading-tight">
                                  {task.title}
                                </h4>
                                <Badge className={`${getPriorityColor(task.priority)} text-xs`}>
                                  {task.priority}
                                </Badge>
                              </div>
                              
                              <p className="text-xs text-gray-600 line-clamp-2">
                                {task.description}
                              </p>
                              
                              <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-1 text-gray-500">
                                  <User className="h-3 w-3" />
                                  {task.assignee}
                                </div>
                                <div className="flex items-center gap-1 text-gray-500">
                                  <Calendar className="h-3 w-3" />
                                  {format(new Date(task.dueDate), 'dd/MM', { locale: es })}
                                </div>
                              </div>
                              
                              <div className="space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="text-gray-500">Progreso</span>
                                  <span className="font-medium">
                                    {Math.round((task.actualHours / task.estimatedHours) * 100)}%
                                  </span>
                                </div>
                                <div className="w-full bg-gray-200 rounded-full h-2">
                                  <div
                                    className="bg-blue-600 h-2 rounded-full"
                                    style={{
                                      width: `${(task.actualHours / task.estimatedHours) * 100}%`
                                    }}
                                  ></div>
                                </div>
                              </div>
                              
                              <div className="flex items-center justify-between">
                                <Badge className={`${getCategoryColor(task.category)} text-xs`}>
                                  {task.category.toUpperCase()}
                                </Badge>
                                
                                <div className="flex gap-1">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 w-7 p-0 hover:bg-blue-100"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openEditTask(task);
                                    }}
                                    data-testid={`button-edit-task-${task.id}`}
                                  >
                                    <Pencil className="h-3.5 w-3.5 text-blue-600" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 w-7 p-0 hover:bg-red-100"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (confirm('¿Estás seguro de eliminar esta tarea?')) {
                                        deleteTask(task.id);
                                      }
                                    }}
                                    data-testid={`button-delete-task-${task.id}`}
                                  >
                                    <Trash2 className="h-3.5 w-3.5 text-red-600" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </div>
          </div>
        ))}
      </div>
    </DragDropContext>
  );

  const renderGanttChart = () => {
    const today = new Date();
    const projectStart = new Date('2025-01-15');
    const projectEnd = new Date('2025-04-30');
    const totalDays = differenceInDays(projectEnd, projectStart);

    return (
      <div className="bg-white rounded-lg p-6">
        <div className="mb-6">
          <h3 className="text-xl font-semibold mb-2">Cronograma del Proyecto</h3>
          <div className="text-sm text-gray-600">
            Duración total: {totalDays} días | Inicio: {format(projectStart, 'dd/MM/yyyy', { locale: es })} | 
            Fin: {format(projectEnd, 'dd/MM/yyyy', { locale: es })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-full">
            {/* Encabezado del calendario */}
            <div className="grid grid-cols-12 gap-1 mb-4 text-xs text-gray-600">
              {Array.from({ length: 12 }, (_, i) => (
                <div key={i} className="text-center p-2 bg-gray-50 rounded font-medium">
                  {format(addDays(projectStart, (totalDays / 12) * i), 'MMM yyyy', { locale: es })}
                </div>
              ))}
            </div>

            {/* Tareas del Gantt */}
            <div className="space-y-3">
              {ganttTasks.map((task) => {
                const taskStart = differenceInDays(task.start, projectStart);
                const taskDuration = differenceInDays(task.end, task.start);
                const startPosition = (taskStart / totalDays) * 100;
                const width = (taskDuration / totalDays) * 100;

                return (
                  <div key={task.id} className="flex items-center gap-4">
                    <div className="w-64 text-sm font-medium truncate">
                      <div className="flex items-center gap-2">
                        {task.type === 'project' && <Target className="h-4 w-4 text-purple-600" />}
                        {task.type === 'milestone' && <AlertCircle className="h-4 w-4 text-orange-600" />}
                        {task.type === 'task' && <Clock className="h-4 w-4 text-blue-600" />}
                        {task.name}
                      </div>
                    </div>
                    <div className="flex-1 relative h-10 bg-gray-100 rounded">
                      <div
                        className={`absolute h-full rounded shadow-sm ${
                          task.progress === 100 ? 'bg-green-500' : 
                          task.progress > 50 ? 'bg-blue-500' : 'bg-yellow-500'
                        }`}
                        style={{
                          left: `${startPosition}%`,
                          width: `${width}%`,
                        }}
                      >
                        <div className="h-full bg-gray-800 bg-opacity-20 rounded" 
                             style={{ width: `${task.progress}%` }}>
                        </div>
                        <div className="absolute inset-0 flex items-center justify-center text-xs text-white font-medium">
                          {task.progress}%
                        </div>
                      </div>
                    </div>
                    <div className="w-28 text-xs text-gray-600">
                      {task.assignee}
                    </div>
                    <Badge className={`${getCategoryColor(task.category)} text-xs`}>
                      {task.category}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Tareas del Proyecto</h1>
          <p className="text-gray-600 mt-1">Gestión de tareas con Kanban y Gantt</p>
        </div>
        
        <div className="flex items-center gap-4">
          <Select value={selectedProjectId || ""} onValueChange={setSelectedProjectId}>
            <SelectTrigger className="w-80">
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
            <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
              {currentProject.name}
            </Badge>
          )}
        </div>
      </div>

      {!selectedProjectId ? (
        <Card className="p-12 text-center">
          <div className="text-gray-400 mb-4">
            <CheckCircle className="mx-auto h-16 w-16" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Selecciona un proyecto
          </h3>
          <p className="text-gray-600">
            Elige un proyecto para gestionar con Kanban y Gantt
          </p>
        </Card>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="kanban" className="flex items-center gap-2">
              <KanbanSquare className="h-4 w-4" />
              Tablero Kanban
            </TabsTrigger>
            <TabsTrigger value="gantt" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Diagrama Gantt
            </TabsTrigger>
          </TabsList>

          <TabsContent value="kanban" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Tablero Kanban</h2>
              <Dialog open={isAddingTask} onOpenChange={setIsAddingTask}>
                <DialogTrigger asChild>
                  <Button className="flex items-center gap-2">
                    <Plus className="h-4 w-4" />
                    Agregar Tarea
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Agregar Nueva Tarea</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="title">Título</Label>
                      <Input
                        id="title"
                        value={newTask.title || ''}
                        onChange={(e) => setNewTask(prev => ({ ...prev, title: e.target.value }))}
                        placeholder="Título de la tarea"
                      />
                    </div>
                    <div>
                      <Label htmlFor="description">Descripción</Label>
                      <Textarea
                        id="description"
                        value={newTask.description || ''}
                        onChange={(e) => setNewTask(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="Descripción detallada"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="assignee">Responsable *</Label>
                        <Select 
                          value={newTask.assignee || ''} 
                          onValueChange={(value) => {
                            const selectedUser = allProviderUsers.find((user: any) => user.username === value);
                            setNewTask(prev => ({ 
                              ...prev, 
                              assignee: value,
                              assigneeEmail: selectedUser?.email || ''
                            }));
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Seleccionar responsable" />
                          </SelectTrigger>
                          <SelectContent>
                            {allProviderUsers.length === 0 ? (
                              <SelectItem value="sin-usuarios" disabled>
                                No hay usuarios en la prestadora
                              </SelectItem>
                            ) : (
                              allProviderUsers.map((user: any) => (
                                <SelectItem key={user.id} value={user.username}>
                                  {user.firstName && user.lastName 
                                    ? `${user.firstName} ${user.lastName} (${user.username})`
                                    : user.username
                                  }
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="assigneeEmail">Email del Responsable</Label>
                        <Input
                          id="assigneeEmail"
                          type="email"
                          value={newTask.assigneeEmail || ''}
                          placeholder="Se autocompleta al seleccionar"
                          readOnly
                          className="bg-gray-50"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-4">
                      <div>
                        <Label htmlFor="priority">Prioridad</Label>
                        <Select value={newTask.priority || 'media'} onValueChange={(value) => setNewTask(prev => ({ ...prev, priority: value as any }))}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="alta">Alta</SelectItem>
                            <SelectItem value="media">Media</SelectItem>
                            <SelectItem value="baja">Baja</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="category">Categoría</Label>
                        <Select value={newTask.category || 'actividades'} onValueChange={(value) => setNewTask(prev => ({ ...prev, category: value as any }))}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="fin">Fin</SelectItem>
                            <SelectItem value="proposito">Propósito</SelectItem>
                            <SelectItem value="componentes">Componentes</SelectItem>
                            <SelectItem value="actividades">Actividades</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="estimatedHours">Horas Estimadas</Label>
                        <Input
                          id="estimatedHours"
                          type="number"
                          value={newTask.estimatedHours || 8}
                          onChange={(e) => setNewTask(prev => ({ ...prev, estimatedHours: parseInt(e.target.value) }))}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="dueDate">Fecha de Inicio</Label>
                        <Input
                          id="dueDate"
                          type="date"
                          value={newTask.dueDate || format(addDays(new Date(), 7), 'yyyy-MM-dd')}
                          onChange={(e) => setNewTask(prev => ({ ...prev, dueDate: e.target.value }))}
                        />
                      </div>
                      <div>
                        <Label htmlFor="endDate">Fecha de Caducidad</Label>
                        <Input
                          id="endDate"
                          type="date"
                          value={newTask.endDate || format(addDays(new Date(), 14), 'yyyy-MM-dd')}
                          onChange={(e) => setNewTask(prev => ({ ...prev, endDate: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={addNewTask} className="flex-1">
                        Agregar Tarea
                      </Button>
                      <Button variant="outline" onClick={() => setIsAddingTask(false)}>
                        Cancelar
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            {renderKanbanBoard()}
          </TabsContent>

          <TabsContent value="gantt" className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold mb-4">Diagrama de Gantt</h2>
              <p className="text-sm text-gray-600 mb-4">
                Las tareas del Kanban se muestran automáticamente en el diagrama Gantt
              </p>
              {renderGanttChart()}
            </div>
          </TabsContent>
        </Tabs>
      )}

      {/* Modal para editar tarea */}
      <Dialog open={isEditingTask} onOpenChange={setIsEditingTask}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Editar Tarea</DialogTitle>
          </DialogHeader>
          {editingTask && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="edit-title">Título</Label>
                <Input
                  id="edit-title"
                  value={editingTask.title}
                  onChange={(e) => setEditingTask(prev => prev ? ({ ...prev, title: e.target.value }) : null)}
                  placeholder="Título de la tarea"
                />
              </div>
              <div>
                <Label htmlFor="edit-description">Descripción</Label>
                <Textarea
                  id="edit-description"
                  value={editingTask.description}
                  onChange={(e) => setEditingTask(prev => prev ? ({ ...prev, description: e.target.value }) : null)}
                  placeholder="Descripción detallada"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-assignee">Responsable</Label>
                  <Input
                    id="edit-assignee"
                    value={editingTask.assignee}
                    onChange={(e) => setEditingTask(prev => prev ? ({ ...prev, assignee: e.target.value }) : null)}
                    placeholder="Nombre del responsable"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-priority">Prioridad</Label>
                  <Select value={editingTask.priority} onValueChange={(value) => setEditingTask(prev => prev ? ({ ...prev, priority: value as any }) : null)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="alta">Alta</SelectItem>
                      <SelectItem value="media">Media</SelectItem>
                      <SelectItem value="baja">Baja</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-category">Categoría</Label>
                  <Select value={editingTask.category} onValueChange={(value) => setEditingTask(prev => prev ? ({ ...prev, category: value as any }) : null)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fin">Fin</SelectItem>
                      <SelectItem value="proposito">Propósito</SelectItem>
                      <SelectItem value="componentes">Componentes</SelectItem>
                      <SelectItem value="actividades">Actividades</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="edit-estimatedHours">Horas Estimadas</Label>
                  <Input
                    id="edit-estimatedHours"
                    type="number"
                    value={editingTask.estimatedHours}
                    onChange={(e) => setEditingTask(prev => prev ? ({ ...prev, estimatedHours: parseInt(e.target.value) }) : null)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-actualHours">Horas Completadas</Label>
                  <Input
                    id="edit-actualHours"
                    type="number"
                    value={editingTask.actualHours}
                    onChange={(e) => setEditingTask(prev => prev ? ({ ...prev, actualHours: parseInt(e.target.value) }) : null)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-dueDate">Fecha de Inicio</Label>
                  <Input
                    id="edit-dueDate"
                    type="date"
                    value={editingTask.dueDate}
                    onChange={(e) => setEditingTask(prev => prev ? ({ ...prev, dueDate: e.target.value }) : null)}
                  />
                </div>
                <div>
                  <Label htmlFor="edit-endDate">Fecha de Caducidad</Label>
                  <Input
                    id="edit-endDate"
                    type="date"
                    value={editingTask.endDate}
                    onChange={(e) => setEditingTask(prev => prev ? ({ ...prev, endDate: e.target.value }) : null)}
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button onClick={saveEditTask} className="flex-1">
                  Guardar Cambios
                </Button>
                <Button variant="outline" onClick={() => setIsEditingTask(false)}>
                  Cancelar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}