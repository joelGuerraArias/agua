import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useActiveProject } from "@/contexts/ActiveProjectContext";
import Header from "@/components/header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import ReactFlow, {
  Node,
  Edge,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  NodeTypes,
  EdgeTypes,
  Handle,
  Position,
  EdgeLabelRenderer,
  BaseEdge,
  EdgeProps,
  getBezierPath,
  ConnectionMode,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { 
  Network, 
  PlusCircle, 
  Edit, 
  Trash2, 
  Target,
  TrendingUp,
  CheckCircle,
  Package,
  Activity as ActivityIcon,
  Download,
  FileCheck,
  Save,
  X,
  StickyNote,
  Smile,
  Heart,
  Star,
  AlertCircle,
  CheckCircle2,
  Info,
  Bot,
  Sparkles,
  Loader2,
} from "lucide-react";

interface Indicator {
  id: number;
  name: string;
  description?: string;
  clasificacion?: string;
  codigo?: string;
  unidadMedida?: string;
  frecuenciaReporte?: string;
  responsable?: string;
  desembolsoVinculado?: string;
  parentId?: number;
  ordenJerarquia?: number;
  targetValue?: string;
  currentValue?: string;
  waterProjectId?: number;
  positionX?: string;
  positionY?: string;
  treeStatus?: string;
}

interface ValidationIndicator {
  id: number;
  projectId: number;
  code: string;
  name: string;
  description?: string;
  type?: string;
  dataType?: string;
}

interface ValidationStatement {
  id: number;
  indicatorId: number;
  statementNumber: number;
  statement: string;
  isCompleted?: boolean;
}

const clasificacionIcons: Record<string, any> = {
  'Objetivos': Target,
  'Impacto': TrendingUp,
  'Resultados': CheckCircle,
  'Productos': Package,
  'Actividades': ActivityIcon,
  'Validación': FileCheck,
};

const clasificacionColors: Record<string, string> = {
  'Objetivos': 'bg-purple-100 text-purple-800 border-purple-300',
  'Impacto': 'bg-blue-100 text-blue-800 border-blue-300',
  'Resultados': 'bg-green-100 text-green-800 border-green-300',
  'Productos': 'bg-orange-100 text-orange-800 border-orange-300',
  'Actividades': 'bg-gray-100 text-gray-800 border-gray-300',
  'Validación': 'bg-cyan-100 text-cyan-800 border-cyan-300',
};

// Custom node component for indicators
function IndicatorNode({ data }: { data: any }) {
  const Icon = clasificacionIcons[data.clasificacion] || ActivityIcon;
  const colorClass = clasificacionColors[data.clasificacion] || 'bg-gray-100 text-gray-800 border-gray-300';

  const statusColors: Record<string, string> = {
    'en_progreso': 'bg-blue-50 border-blue-300',
    'retrasado': 'bg-orange-50 border-orange-300',
    'completado': 'bg-green-50 border-green-300',
    'no_logrado': 'bg-red-50 border-red-300',
  };

  const currentStatusColor = data.treeStatus ? statusColors[data.treeStatus] : '';

  return (
    <div className="relative">
      {/* Top handles */}
      <Handle type="target" position={Position.Top} id="top-target" className="w-3 h-3" />
      <Handle type="source" position={Position.Top} id="top-source" className="w-3 h-3" />
      
      {/* Bottom handles */}
      <Handle type="target" position={Position.Bottom} id="bottom-target" className="w-3 h-3" />
      <Handle type="source" position={Position.Bottom} id="bottom-source" className="w-3 h-3" />
      
      {/* Left handles */}
      <Handle type="target" position={Position.Left} id="left-target" className="w-3 h-3" />
      <Handle type="source" position={Position.Left} id="left-source" className="w-3 h-3" />
      
      {/* Right handles */}
      <Handle type="target" position={Position.Right} id="right-target" className="w-3 h-3" />
      <Handle type="source" position={Position.Right} id="right-source" className="w-3 h-3" />
      
      <Card className={`min-w-[200px] max-w-[300px] border-2 ${currentStatusColor || colorClass} cursor-move`}>
        <CardContent className="p-3">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 flex-1">
              <Icon className="w-4 h-4 flex-shrink-0" />
              <h3 className="font-semibold text-sm line-clamp-2">{data.name}</h3>
            </div>
            <div className="flex gap-1 flex-shrink-0">
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0"
                onClick={() => data.onEdit(data.indicator)}
                data-testid={`button-edit-indicator-${data.indicator.id}`}
              >
                <Edit className="w-3 h-3" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 hover:bg-red-100"
                onClick={() => data.onDelete(data.indicator.id)}
                data-testid={`button-delete-indicator-${data.indicator.id}`}
              >
                <Trash2 className="w-3 h-3 text-red-600" />
              </Button>
            </div>
          </div>
          {data.codigo && (
            <Badge variant="outline" className="text-xs mb-2">
              {data.codigo}
            </Badge>
          )}
          {data.description && (
            <p className="text-xs text-gray-600 line-clamp-2 mb-2">{data.description}</p>
          )}
          <Select 
            value={data.treeStatus || ""} 
            onValueChange={(value) => data.onStatusChange(data.indicator.id, value)}
          >
            <SelectTrigger className="h-7 text-xs" data-testid={`select-status-${data.indicator.id}`}>
              <SelectValue placeholder="Estado..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en_progreso">En progreso</SelectItem>
              <SelectItem value="retrasado">Retrasado</SelectItem>
              <SelectItem value="completado">Completado</SelectItem>
              <SelectItem value="no_logrado">No logrado</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>
    </div>
  );
}

// Sticky Note Node Component
function StickyNoteNode({ data }: { data: any }) {
  const [isEditing, setIsEditing] = useState(false);
  const [text, setText] = useState(data.text || "");
  
  const handleBlur = () => {
    setIsEditing(false);
    if (data.onTextChange) {
      data.onTextChange(data.id, text);
    }
  };
  
  return (
    <div className="relative">
      <Card className="w-64 bg-yellow-100 border-yellow-300 shadow-md">
        <CardContent className="p-3">
          <div className="flex items-center justify-between mb-2">
            <StickyNote className="w-4 h-4 text-yellow-700" />
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0 hover:bg-red-100"
              onClick={() => data.onDelete(data.id)}
              data-testid={`button-delete-note-${data.id}`}
            >
              <Trash2 className="w-3 h-3 text-red-600" />
            </Button>
          </div>
          {isEditing ? (
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onBlur={handleBlur}
              autoFocus
              className="min-h-[80px] bg-yellow-50 border-yellow-300 text-sm"
              placeholder="Escribe una nota..."
              data-testid={`textarea-note-${data.id}`}
            />
          ) : (
            <div
              onClick={() => setIsEditing(true)}
              className="min-h-[80px] text-sm text-gray-700 cursor-text whitespace-pre-wrap"
              data-testid={`text-note-${data.id}`}
            >
              {text || "Haz clic para editar..."}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// Sticker Node Component
function StickerNode({ data }: { data: any }) {
  const stickerIcons = {
    smile: Smile,
    heart: Heart,
    star: Star,
    alert: AlertCircle,
    check: CheckCircle2,
    info: Info,
  };
  
  const Icon = stickerIcons[data.icon as keyof typeof stickerIcons] || Smile;
  const colors = {
    smile: "text-yellow-500",
    heart: "text-red-500",
    star: "text-amber-500",
    alert: "text-orange-500",
    check: "text-green-500",
    info: "text-blue-500",
  };
  const color = colors[data.icon as keyof typeof colors] || "text-gray-500";
  
  return (
    <div className="relative group">
      <div className="bg-white rounded-full p-2 shadow-lg border-2 border-gray-200">
        <Icon className={`w-8 h-8 ${color}`} />
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="absolute -top-2 -right-2 h-5 w-5 p-0 rounded-full bg-red-500 text-white opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={() => data.onDelete(data.id)}
        data-testid={`button-delete-sticker-${data.id}`}
      >
        <X className="w-3 h-3" />
      </Button>
    </div>
  );
}

// Custom Edge with Delete Button
function DeletableEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  data,
}: EdgeProps) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    console.log('Edge delete clicked:', id);
    if (data?.onDelete) {
      data.onDelete(id);
    } else {
      console.error('No onDelete handler found for edge:', id);
    }
  };

  return (
    <>
      <BaseEdge path={edgePath} markerEnd={markerEnd} style={style} />
      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            fontSize: 12,
            pointerEvents: 'all',
          }}
          className="nodrag nopan"
        >
          <Button
            variant="destructive"
            size="sm"
            className="h-4 w-4 p-0 rounded-full shadow-lg hover:shadow-xl"
            onClick={handleDelete}
            data-testid={`button-delete-edge-${id}`}
          >
            <X className="w-2.5 h-2.5" />
          </Button>
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

export default function IndicatorsTree() {
  const nodeTypes: NodeTypes = useMemo(() => ({
    indicator: IndicatorNode,
    stickyNote: StickyNoteNode,
    sticker: StickerNode,
  }), []);

  const edgeTypes: EdgeTypes = useMemo(() => ({
    deletable: DeletableEdge,
  }), []);
  const { activeProjectId } = useActiveProject();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [isSaveViewDialogOpen, setIsSaveViewDialogOpen] = useState(false);
  const [isStickerDialogOpen, setIsStickerDialogOpen] = useState(false);
  const [isAnalysisDialogOpen, setIsAnalysisDialogOpen] = useState(false);
  const [editingIndicator, setEditingIndicator] = useState<Indicator | null>(null);
  const [selectedValidationIndicatorId, setSelectedValidationIndicatorId] = useState<number | null>(null);
  const [selectedViewId, setSelectedViewId] = useState<number | null>(null);
  const [viewName, setViewName] = useState("");
  const [selectedStickerIcon, setSelectedStickerIcon] = useState<string>("smile");
  const [nextNodeId, setNextNodeId] = useState(1000); // Start custom nodes from 1000 to avoid conflicts
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    clasificacion: "",
    codigo: "",
    unidadMedida: "",
    frecuenciaReporte: "",
    desembolsoVinculado: "",
    targetValue: "",
    currentValue: "",
    parentId: null as number | null,
  });
  const { toast } = useToast();

  const { data: indicators = [], isLoading } = useQuery<Indicator[]>({
    queryKey: activeProjectId ? [`/api/indicators?waterProjectId=${activeProjectId}`] : ['/api/indicators'],
    enabled: !!activeProjectId,
  });

  const { data: validationIndicators = [] } = useQuery<ValidationIndicator[]>({
    queryKey: activeProjectId ? [`/api/water-projects/${activeProjectId}/indicators`] : [],
    enabled: !!activeProjectId,
  });

  // Load tree layout (edges)
  const { data: treeLayout } = useQuery<{ edges: Edge[] }>({
    queryKey: activeProjectId ? [`/api/water-projects/${activeProjectId}/tree-layout`] : [],
    enabled: !!activeProjectId,
  });

  // Load saved views
  const { data: savedViews = [] } = useQuery<any[]>({
    queryKey: activeProjectId ? [`/api/water-projects/${activeProjectId}/tree-views`] : [],
    enabled: !!activeProjectId,
  });

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  
  // Keep refs in sync with state
  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);
  
  useEffect(() => {
    edgesRef.current = edges;
  }, [edges]);

  // Auto-save function with debounce
  const triggerAutoSave = useCallback(() => {
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }
    
    setSaveStatus('saving');
    
    autoSaveTimeoutRef.current = setTimeout(async () => {
      // Use refs to get the most recent state values
      const currentNodes = nodesRef.current;
      const currentEdges = edgesRef.current;
      
      if (!activeProjectId || currentNodes.length === 0) {
        // Reset status if there's nothing to save
        setSaveStatus('idle');
        return;
      }
      
      try {
        // Only save indicator nodes (filter out sticky notes and stickers)
        const indicatorNodes = currentNodes.filter(node => node.type === 'indicator');
        
        const positions = indicatorNodes.map(node => ({
          id: parseInt(node.id.replace('indicator-', '')),
          positionX: node.position.x,
          positionY: node.position.y,
          treeStatus: node.data.treeStatus,
        }));
        
        if (positions.length > 0) {
          await apiRequest("PATCH", '/api/indicators/positions', { 
            positions,
            edges: currentEdges,
            waterProjectId: activeProjectId,
          });
        }
        
        // Also auto-save the current view if one is selected
        if (selectedViewId) {
          const viewNodes = currentNodes.map(node => {
            if (node.type === 'indicator') {
              return {
                type: 'indicator',
                indicatorId: parseInt(node.id.replace('indicator-', '')),
                positionX: node.position.x,
                positionY: node.position.y,
                treeStatus: node.data.treeStatus,
              };
            } else if (node.type === 'stickyNote') {
              return {
                type: 'stickyNote',
                id: node.id,
                positionX: node.position.x,
                positionY: node.position.y,
                text: node.data.text,
              };
            } else if (node.type === 'sticker') {
              return {
                type: 'sticker',
                id: node.id,
                positionX: node.position.x,
                positionY: node.position.y,
                icon: node.data.icon,
              };
            }
            return null;
          }).filter(n => n !== null);

          await apiRequest("PATCH", `/api/tree-views/${selectedViewId}`, {
            nodes: viewNodes,
            edges: currentEdges,
          });
          console.log('Auto-saved view:', selectedViewId);
        }
        
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus('idle'), 2000);
      } catch (error) {
        console.error('Auto-save failed:', error);
        setSaveStatus('idle');
      }
    }, 2000); // Auto-save after 2 seconds of inactivity
  }, [activeProjectId, selectedViewId]);

  // Handler functions needed before useEffect
  const handleEdit = useCallback((indicator: Indicator) => {
    setEditingIndicator(indicator);
    setFormData({
      name: indicator.name,
      description: indicator.description || "",
      clasificacion: indicator.clasificacion || "",
      codigo: indicator.codigo || "",
      unidadMedida: indicator.unidadMedida || "",
      frecuenciaReporte: indicator.frecuenciaReporte || "",
      desembolsoVinculado: indicator.desembolsoVinculado || "",
      targetValue: indicator.targetValue || "",
      currentValue: indicator.currentValue || "",
      parentId: indicator.parentId || null,
    });
    setIsDialogOpen(true);
  }, []);

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest("DELETE", `/api/indicators/${id}`);
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['/api/indicators'] });
      queryClient.refetchQueries({ queryKey: ['/api/indicators'] });
      toast({
        title: "Indicador eliminado del árbol",
        description: "El indicador original del proyecto no fue afectado",
      });
    },
  });

  const handleDelete = useCallback((id: number) => {
    if (confirm("¿Estás seguro de que deseas eliminar este indicador del árbol?")) {
      deleteMutation.mutate(id);
    }
  }, [deleteMutation]);

  const handleStatusChange = useCallback((indicatorId: number, newStatus: string) => {
    // Update the node data with new status
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id === `indicator-${indicatorId}`) {
          return {
            ...node,
            data: {
              ...node.data,
              treeStatus: newStatus,
            },
          };
        }
        return node;
      })
    );
    
    // Trigger auto-save after status change
    triggerAutoSave();
  }, [setNodes, triggerAutoSave]);

  // Handle edge deletion
  const handleEdgeDelete = useCallback((edgeId: string) => {
    setEdges((eds) => eds.filter((edge) => edge.id !== edgeId));
    triggerAutoSave();
  }, [setEdges, triggerAutoSave]);

  // Handle custom node deletion (sticky notes and stickers)
  const handleCustomNodeDelete = useCallback((nodeId: string) => {
    setNodes((nds) => nds.filter((node) => node.id !== nodeId));
    triggerAutoSave();
  }, [setNodes, triggerAutoSave]);

  // Handle sticky note text change
  const handleNoteTextChange = useCallback((nodeId: string, newText: string) => {
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id === nodeId) {
          return {
            ...node,
            data: {
              ...node.data,
              text: newText,
            },
          };
        }
        return node;
      })
    );
    triggerAutoSave();
  }, [setNodes, triggerAutoSave]);

  // Add sticky note
  const addStickyNote = useCallback(() => {
    const newNode: Node = {
      id: `note-${nextNodeId}`,
      type: 'stickyNote',
      position: { x: 100, y: 100 },
      data: {
        id: `note-${nextNodeId}`,
        text: "",
        onDelete: handleCustomNodeDelete,
        onTextChange: handleNoteTextChange,
      },
    };
    setNodes((nds) => [...nds, newNode]);
    setNextNodeId(nextNodeId + 1);
    triggerAutoSave();
  }, [nextNodeId, setNodes, handleCustomNodeDelete, handleNoteTextChange, triggerAutoSave]);

  // Add sticker
  const addSticker = useCallback((icon: string) => {
    const newNode: Node = {
      id: `sticker-${nextNodeId}`,
      type: 'sticker',
      position: { x: 150, y: 150 },
      data: {
        id: `sticker-${nextNodeId}`,
        icon,
        onDelete: handleCustomNodeDelete,
      },
    };
    setNodes((nds) => [...nds, newNode]);
    setNextNodeId(nextNodeId + 1);
    setIsStickerDialogOpen(false);
    triggerAutoSave();
  }, [nextNodeId, setNodes, handleCustomNodeDelete, triggerAutoSave]);

  // Analyze canvas with AI
  const analyzeCanvas = useCallback(async () => {
    if (!activeProjectId) {
      toast({
        title: "Error",
        description: "No hay proyecto activo",
        variant: "destructive",
      });
      return;
    }

    setIsAnalyzing(true);
    setIsAnalysisDialogOpen(true);
    setAnalysisResult(null);

    try {
      const response = await apiRequest("POST", `/api/water-projects/${activeProjectId}/analyze-canvas`, {
        nodes,
        edges,
      });

      // Parse JSON from Response object
      const data = await response.json();
      console.log('📊 Analysis data:', data);
      console.log('📝 Analysis text:', data?.analysis);
      
      if (data && data.analysis) {
        setAnalysisResult(data.analysis);
        console.log('✅ Analysis result set successfully');
      } else {
        console.error('❌ No analysis in response:', data);
        toast({
          title: "Error",
          description: "No se recibió análisis del servidor",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      console.error('❌ Analysis error:', error);
      toast({
        title: "Error al analizar",
        description: error.message || "No se pudo completar el análisis",
        variant: "destructive",
      });
      setIsAnalysisDialogOpen(false);
    } finally {
      setIsAnalyzing(false);
    }
  }, [activeProjectId, nodes, edges, toast]);

  // Update nodes when indicators change
  useEffect(() => {
    const newNodes: Node[] = indicators.map((indicator, index) => {
      const existingNode = nodes.find(n => n.id === `indicator-${indicator.id}`);
      
      // Use saved position if available, otherwise calculate default position
      const savedX = indicator.positionX ? parseFloat(indicator.positionX as any) : null;
      const savedY = indicator.positionY ? parseFloat(indicator.positionY as any) : null;
      const defaultPosition = { x: (index % 3) * 350, y: Math.floor(index / 3) * 200 };
      
      // Preserve existing treeStatus if node already exists, otherwise use the one from DB
      const treeStatus = existingNode?.data?.treeStatus || indicator.treeStatus;
      
      return {
        id: `indicator-${indicator.id}`,
        type: 'indicator',
        position: existingNode?.position || (savedX !== null && savedY !== null ? { x: savedX, y: savedY } : defaultPosition),
        data: {
          indicator,
          name: indicator.name,
          description: indicator.description,
          clasificacion: indicator.clasificacion || 'Actividades',
          codigo: indicator.codigo,
          treeStatus: treeStatus,
          onEdit: handleEdit,
          onDelete: handleDelete,
          onStatusChange: handleStatusChange,
        },
      };
    });
    setNodes(newNodes);
  }, [indicators]);

  // Load edges ONLY ONCE when tree layout is initially fetched
  const edgesLoadedRef = useRef(false);
  useEffect(() => {
    if (treeLayout && Array.isArray(treeLayout.edges) && !edgesLoadedRef.current) {
      // Add deletable type and onDelete handler to all edges
      const edgesWithHandlers = treeLayout.edges.map((edge: Edge) => ({
        ...edge,
        type: 'deletable',
        data: { onDelete: handleEdgeDelete },
      }));
      setEdges(edgesWithHandlers);
      edgesLoadedRef.current = true; // Mark as loaded to prevent overwriting user changes
    }
  }, [treeLayout, setEdges, handleEdgeDelete]);

  // Load view when selected
  useEffect(() => {
    if (!selectedViewId || savedViews.length === 0) return;
    
    const view = savedViews.find(v => v.id === selectedViewId);
    if (!view || !view.nodes || !Array.isArray(view.nodes)) return;
    
    // Update existing nodes with saved positions and status
    setNodes((currentNodes) => {
      const updatedNodes: Node[] = [];
      
      // Update ALL existing indicator nodes (keep them all, just update positions from view)
      const indicatorViewNodes = view.nodes.filter((vn: any) => vn.type === 'indicator' || vn.indicatorId);
      const indicatorNodes = currentNodes
        .filter(n => n.type === 'indicator')
        .map((node) => {
          const viewNode = indicatorViewNodes.find((vn: any) => vn.indicatorId === parseInt(node.id.replace('indicator-', '')));
          if (viewNode) {
            return {
              ...node,
              position: { x: viewNode.positionX, y: viewNode.positionY },
              data: {
                ...node.data,
                treeStatus: viewNode.treeStatus,
              },
            };
          }
          return node;
        });
      updatedNodes.push(...indicatorNodes);
      
      // Add sticky notes from view
      const stickyNoteViewNodes = view.nodes.filter((vn: any) => vn.type === 'stickyNote');
      const stickyNotes = stickyNoteViewNodes.map((vn: any) => ({
        id: vn.id,
        type: 'stickyNote',
        position: { x: vn.positionX, y: vn.positionY },
        data: {
          id: vn.id,
          text: vn.text || "",
          onDelete: handleCustomNodeDelete,
          onTextChange: handleNoteTextChange,
        },
      }));
      updatedNodes.push(...stickyNotes);
      
      // Add stickers from view
      const stickerViewNodes = view.nodes.filter((vn: any) => vn.type === 'sticker');
      const stickers = stickerViewNodes.map((vn: any) => ({
        id: vn.id,
        type: 'sticker',
        position: { x: vn.positionX, y: vn.positionY },
        data: {
          id: vn.id,
          icon: vn.icon,
          onDelete: handleCustomNodeDelete,
        },
      }));
      updatedNodes.push(...stickers);
      
      // Update nextNodeId to avoid ID collisions
      const customNodeIds = [...stickyNotes, ...stickers]
        .map(node => {
          const match = node.id.match(/-(\d+)$/);
          return match ? parseInt(match[1]) : 0;
        });
      if (customNodeIds.length > 0) {
        const maxId = Math.max(...customNodeIds);
        setNextNodeId(maxId + 1);
      }
      
      return updatedNodes;
    });
    
    // Update edges from view with delete handler
    if (view.edges && Array.isArray(view.edges)) {
      const edgesWithHandlers = view.edges.map((edge: Edge) => ({
        ...edge,
        type: 'deletable',
        data: { onDelete: handleEdgeDelete },
      }));
      setEdges(edgesWithHandlers);
    }
  }, [selectedViewId, savedViews, handleCustomNodeDelete, handleNoteTextChange, handleEdgeDelete, setNodes, setEdges]);

  const onConnect = useCallback((params: Connection) => {
    console.log('🔗 Connection attempt:', params);
    setEdges((eds) => {
      const newEdges = addEdge({ 
        ...params, 
        type: 'deletable',
        data: { onDelete: handleEdgeDelete }
      }, eds);
      console.log('✅ New edges:', newEdges);
      // Trigger auto-save when a connection is made
      setTimeout(() => triggerAutoSave(), 0);
      return newEdges;
    });
  }, [setEdges, triggerAutoSave, handleEdgeDelete]);

  // Save node position when dragged
  const onNodeDragStop = useCallback(async (event: any, node: Node) => {
    const indicatorId = parseInt(node.id.replace('indicator-', ''));
    console.log(`Indicator ${indicatorId} moved to`, node.position);
    // Trigger auto-save after node is dragged
    triggerAutoSave();
  }, [triggerAutoSave]);

  const saveLayoutMutation = useMutation({
    mutationFn: async () => {
      if (!activeProjectId) throw new Error("No hay proyecto activo");

      // Only save indicator nodes (filter out sticky notes and stickers)
      const indicatorNodes = nodes.filter(node => node.type === 'indicator');
      const positions = indicatorNodes.map(node => ({
        id: parseInt(node.id.replace('indicator-', '')),
        positionX: node.position.x,
        positionY: node.position.y,
        treeStatus: node.data.treeStatus,
      }));
      
      return await apiRequest("PATCH", '/api/indicators/positions', { 
        positions,
        edges,
        waterProjectId: activeProjectId,
      });
    },
    onSuccess: () => {
      // Don't invalidate tree-layout to avoid overwriting current edges in memory
      // The edges are already saved and up-to-date in the component state
      
      toast({
        title: "✅ Layout guardado",
        description: "Las posiciones, conexiones y estados se guardaron correctamente",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error al guardar",
        description: error.message || "No se pudo guardar el layout",
        variant: "destructive",
      });
    },
  });

  const saveViewMutation = useMutation({
    mutationFn: async () => {
      if (!activeProjectId) throw new Error("No hay proyecto activo");
      if (!viewName.trim()) throw new Error("Debe ingresar un nombre para la vista");

      const viewNodes = nodes.map(node => {
        if (node.type === 'indicator') {
          return {
            type: 'indicator',
            indicatorId: parseInt(node.id.replace('indicator-', '')),
            positionX: node.position.x,
            positionY: node.position.y,
            treeStatus: node.data.treeStatus,
          };
        } else if (node.type === 'stickyNote') {
          return {
            type: 'stickyNote',
            id: node.id,
            positionX: node.position.x,
            positionY: node.position.y,
            text: node.data.text,
          };
        } else if (node.type === 'sticker') {
          return {
            type: 'sticker',
            id: node.id,
            positionX: node.position.x,
            positionY: node.position.y,
            icon: node.data.icon,
          };
        }
        return null;
      }).filter(n => n !== null);

      return await apiRequest("POST", `/api/water-projects/${activeProjectId}/tree-views`, {
        name: viewName,
        nodes: viewNodes,
        edges: edges,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/water-projects/${activeProjectId}/tree-views`] });
      toast({
        title: "✅ Vista guardada",
        description: "La vista se guardó correctamente",
      });
      setIsSaveViewDialogOpen(false);
      setViewName("");
    },
    onError: (error: any) => {
      toast({
        title: "Error al guardar vista",
        description: error.message || "No se pudo guardar la vista",
        variant: "destructive",
      });
    },
  });

  const importValidationIndicatorMutation = useMutation({
    mutationFn: async (validationIndicatorId: number) => {
      if (!activeProjectId) throw new Error("Debe seleccionar un proyecto primero");
      
      const valIndicator = validationIndicators.find(vi => vi.id === validationIndicatorId);
      if (!valIndicator) throw new Error("Indicador no encontrado");

      console.log(`Obteniendo enunciados para indicador ${validationIndicatorId}...`);
      const statementsResponse = await apiRequest("GET", `/api/indicators/${validationIndicatorId}/validation-statements`);
      const statements = await statementsResponse.json();
      console.log(`Respuesta de statements:`, statements);
      
      const statementsArray = Array.isArray(statements) ? statements : [];
      console.log(`Importando indicador ${valIndicator.code} con ${statementsArray.length} enunciados`);

      const mainIndicatorResponse = await apiRequest("POST", '/api/indicators', {
        name: valIndicator.name,
        description: valIndicator.description || `Indicador de validación: ${valIndicator.code}`,
        clasificacion: "Validación",
        codigo: valIndicator.code,
        waterProjectId: activeProjectId,
        parentId: null,
        ordenJerarquia: 0,
      });
      const mainIndicator = await mainIndicatorResponse.json();
      console.log(`Indicador principal creado en árbol: ${mainIndicator.id}`);

      if (statementsArray.length > 0) {
        for (const statement of statementsArray) {
          console.log(`Creando enunciado ${statement.statementNumber}: ${statement.statement}`);
          await apiRequest("POST", '/api/indicators', {
            name: `Enunciado ${statement.statementNumber}`,
            description: statement.statement,
            clasificacion: "Actividades",
            codigo: `${valIndicator.code}.${statement.statementNumber}`,
            waterProjectId: activeProjectId,
            parentId: null,
            ordenJerarquia: statement.statementNumber,
          });
        }
        console.log(`✅ Importación completa: 1 indicador principal + ${statementsArray.length} enunciados`);
      } else {
        console.log("⚠️ Importación completa: 1 indicador principal (sin enunciados)");
      }

      return mainIndicator;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/indicators'] });
      if (activeProjectId) {
        queryClient.invalidateQueries({ queryKey: [`/api/water-projects/${activeProjectId}/indicators`] });
      }
      toast({
        title: "✅ Indicador importado",
        description: "El indicador y sus enunciados se importaron como cajitas independientes. Muévelas libremente en el canvas.",
      });
      setIsImportDialogOpen(false);
      setSelectedValidationIndicatorId(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error al importar",
        description: error.message || "No se pudo importar el indicador",
        variant: "destructive",
      });
    },
  });

  if (!activeProjectId) {
    return (
      <div className="flex flex-col h-screen bg-gray-50">
        <Header title="Marco de Resultados" />
        <main className="flex-1 flex items-center justify-center">
          <Card className="w-96">
            <CardContent className="p-6 text-center">
              <Network className="w-12 h-12 mx-auto mb-4 text-gray-400" />
              <h2 className="text-xl font-semibold mb-2">Selecciona un Proyecto</h2>
              <p className="text-gray-600">
                Debes seleccionar un proyecto activo para ver y gestionar los indicadores del marco de resultados.
              </p>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      <Header title="Marco de Resultados" />
      
      <main className="flex-1 flex flex-col">
        <div className="bg-white border-b border-gray-200 py-4 w-full">
          <div className="flex items-center justify-between w-full px-6">
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
                  <Network className="w-8 h-8" />
                  Marco de Resultados
                </h1>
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
              <div className="mt-2 max-w-md">
                <Select
                  value={selectedViewId?.toString() || ""}
                  onValueChange={(value) => setSelectedViewId(value ? parseInt(value) : null)}
                >
                  <SelectTrigger data-testid="select-saved-view">
                    <SelectValue placeholder="Seleccionar vista guardada..." />
                  </SelectTrigger>
                  <SelectContent>
                    {savedViews.map((view) => (
                      <SelectItem key={view.id} value={view.id.toString()}>
                        {view.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-2">
              <Button 
                onClick={() => {
                  setNodes([]);
                  setEdges([]);
                  setSelectedViewId(null);
                }}
                variant="outline"
                data-testid="button-create-view"
              >
                <PlusCircle className="w-4 h-4 mr-2" />
                Crear Vista
              </Button>
              <Button 
                onClick={() => setIsSaveViewDialogOpen(true)}
                disabled={nodes.length === 0}
                data-testid="button-save-view"
              >
                <Save className="w-4 h-4 mr-2" />
                Guardar Vista
              </Button>
              <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" data-testid="button-import-validation-indicator">
                    <Download className="w-4 h-4 mr-2" />
                    Importar Indicador de Validación
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Importar Indicador de Validación</DialogTitle>
                    <DialogDescription>
                      Selecciona un indicador de validación para importarlo al árbol de resultados
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>Indicador de Validación</Label>
                      <Select
                        value={selectedValidationIndicatorId?.toString() || ""}
                        onValueChange={(value) => setSelectedValidationIndicatorId(parseInt(value))}
                      >
                        <SelectTrigger data-testid="select-validation-indicator">
                          <SelectValue placeholder="Seleccionar indicador..." />
                        </SelectTrigger>
                        <SelectContent>
                          {validationIndicators
                            .filter(vi => vi.dataType === 'validation')
                            .map((vi) => (
                              <SelectItem key={vi.id} value={vi.id.toString()}>
                                {vi.name} ({vi.code})
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        onClick={() => setIsImportDialogOpen(false)}
                        data-testid="button-cancel-import"
                      >
                        Cancelar
                      </Button>
                      <Button
                        onClick={() => selectedValidationIndicatorId && importValidationIndicatorMutation.mutate(selectedValidationIndicatorId)}
                        disabled={!selectedValidationIndicatorId || importValidationIndicatorMutation.isPending}
                        data-testid="button-confirm-import"
                      >
                        {importValidationIndicatorMutation.isPending ? "Importando..." : "Importar"}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>

        <Dialog open={isSaveViewDialogOpen} onOpenChange={setIsSaveViewDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Guardar Vista</DialogTitle>
              <DialogDescription>
                Guarda la configuración actual de nodos y conexiones como una vista
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="view-name">Nombre de la Vista</Label>
                <Input
                  id="view-name"
                  value={viewName}
                  onChange={(e) => setViewName(e.target.value)}
                  placeholder="Ej: Vista Principal, Estado Actual..."
                  data-testid="input-view-name"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsSaveViewDialogOpen(false);
                    setViewName("");
                  }}
                  data-testid="button-cancel-save-view"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={() => saveViewMutation.mutate()}
                  disabled={!viewName.trim() || saveViewMutation.isPending}
                  data-testid="button-confirm-save-view"
                >
                  {saveViewMutation.isPending ? "Guardando..." : "Guardar"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={isStickerDialogOpen} onOpenChange={setIsStickerDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Seleccionar Sticker</DialogTitle>
              <DialogDescription>
                Elige un sticker para agregar al canvas
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                {[
                  { icon: 'smile', Icon: Smile, label: 'Sonrisa', color: 'text-yellow-500' },
                  { icon: 'heart', Icon: Heart, label: 'Corazón', color: 'text-red-500' },
                  { icon: 'star', Icon: Star, label: 'Estrella', color: 'text-amber-500' },
                  { icon: 'alert', Icon: AlertCircle, label: 'Alerta', color: 'text-orange-500' },
                  { icon: 'check', Icon: CheckCircle2, label: 'Check', color: 'text-green-500' },
                  { icon: 'info', Icon: Info, label: 'Info', color: 'text-blue-500' },
                ].map(({ icon, Icon, label, color }) => (
                  <Button
                    key={icon}
                    variant="outline"
                    className={`h-24 flex flex-col gap-2 ${selectedStickerIcon === icon ? 'border-primary border-2' : ''}`}
                    onClick={() => setSelectedStickerIcon(icon)}
                    data-testid={`button-select-sticker-${icon}`}
                  >
                    <Icon className={`w-10 h-10 ${color}`} />
                    <span className="text-xs">{label}</span>
                  </Button>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setIsStickerDialogOpen(false)}
                  data-testid="button-cancel-sticker"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={() => addSticker(selectedStickerIcon)}
                  data-testid="button-confirm-sticker"
                >
                  Agregar
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <div className="flex-1 relative">
          {isLoading ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-gray-500">Cargando indicadores...</p>
            </div>
          ) : indicators.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <Network className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                <p className="text-gray-600">
                  No hay indicadores en el árbol. Importa indicadores de validación para comenzar.
                </p>
              </div>
            </div>
          ) : (
            <div className="h-full bg-white relative">
                <ReactFlow
                  nodes={nodes}
                  edges={edges}
                  onNodesChange={onNodesChange}
                  onEdgesChange={onEdgesChange}
                  onConnect={onConnect}
                  onNodeDragStop={onNodeDragStop}
                  nodeTypes={nodeTypes}
                  edgeTypes={edgeTypes}
                  connectionMode={ConnectionMode.Loose}
                  fitView
                  className="bg-gray-50"
                >
                  <Background />
                  <Controls />
              </ReactFlow>
              
              {/* Floating buttons - Top right corner (notes & stickers) */}
                <div className="absolute top-6 right-6 flex gap-2 z-10">
                  <Button
                    onClick={addStickyNote}
                    className="shadow-lg"
                    size="icon"
                    variant="outline"
                    title="Agregar Nota"
                    data-testid="button-add-sticky-note"
                  >
                    <StickyNote className="w-4 h-4" />
                  </Button>
                  <Button
                    onClick={() => setIsStickerDialogOpen(true)}
                    className="shadow-lg"
                    size="icon"
                    variant="outline"
                    title="Agregar Sticker"
                    data-testid="button-add-sticker"
                  >
                    <Smile className="w-4 h-4" />
                  </Button>
                </div>
                
                {/* Floating AI Analysis button - Top left corner */}
                <div className="absolute top-6 left-6 z-10">
                  <Button
                    onClick={analyzeCanvas}
                    className="shadow-lg bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white"
                    size="lg"
                    title="Análisis con IA"
                    disabled={isAnalyzing || nodes.filter(n => n.type === 'indicator').length === 0}
                    data-testid="button-ai-analysis"
                  >
                    {isAnalyzing ? (
                      <>
                        <Sparkles className="w-5 h-5 mr-2 animate-spin" />
                        Analizando...
                      </>
                    ) : (
                      <>
                        <Bot className="w-5 h-5 mr-2" />
                        Analizar Canvas
                      </>
                    )}
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* AI Analysis Dialog */}
        <Dialog open={isAnalysisDialogOpen} onOpenChange={setIsAnalysisDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-purple-500" />
                Análisis del Canvas con IA
              </DialogTitle>
              <DialogDescription>
                Análisis inteligente sobre los indicadores y sus dependencias en el marco de resultados
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              {isAnalyzing ? (
                <div className="flex flex-col items-center justify-center py-12 gap-4">
                  <Sparkles className="w-12 h-12 text-purple-500 animate-pulse" />
                  <p className="text-lg text-gray-600">Analizando el canvas...</p>
                  <p className="text-sm text-gray-500">Esto puede tomar unos segundos</p>
                </div>
              ) : analysisResult ? (
                <div className="prose prose-sm max-w-none">
                  <div className="bg-gray-50 p-6 rounded-lg whitespace-pre-wrap font-sans text-sm leading-relaxed">
                    {analysisResult}
                  </div>
                </div>
              ) : (
                <p className="text-gray-500 text-center py-8">No hay análisis disponible</p>
              )}
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <Button
                variant="outline"
                onClick={() => setIsAnalysisDialogOpen(false)}
                data-testid="button-close-analysis"
              >
                Cerrar
              </Button>
              {analysisResult && (
                <Button
                  onClick={() => {
                    navigator.clipboard.writeText(analysisResult);
                    toast({
                      title: "✅ Copiado",
                      description: "El análisis se copió al portapapeles",
                    });
                  }}
                  data-testid="button-copy-analysis"
                >
                  Copiar Análisis
                </Button>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
