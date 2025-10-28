import { useState, useEffect, useRef, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import ChartContainer from "@/components/chart-container";
import MapChart from "@/components/map-chart";
import Header from "@/components/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useServiceProvider } from "@/contexts/ServiceProviderContext";
import { 
  Droplets, 
  Calendar, 
  DollarSign, 
  Users, 
  BarChart3, 
  Eye,
  Edit,
  Archive,
  ArchiveRestore,
  Plus,
  Clock,
  Target,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  CheckCircle2,
  Pause,
  Upload,
  MapPin,
  FileText,
  Trash2,
  X,
  Search,
  Image as ImageIcon,
  PieChart
} from "lucide-react";
import type { WaterProject, ServiceProvider } from "@shared/schema";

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

export default function WaterProjects() {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<WaterProject | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [isIndicatorsModalOpen, setIsIndicatorsModalOpen] = useState(false);
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [newTeamMember, setNewTeamMember] = useState({
    name: '',
    email: '',
    role: '',
    department: ''
  });
  const [editingProject, setEditingProject] = useState<WaterProject | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [deletingProject, setDeletingProject] = useState<WaterProject | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [editFormData, setEditFormData] = useState<any>({});
  const [newExpense, setNewExpense] = useState({
    amount: "",
    date: new Date().toISOString().split('T')[0],
    description: "",
    category: ""
  });
  const [expenseSupportingDoc, setExpenseSupportingDoc] = useState<{fileName: string; fileData: string} | null>(null);
  const [newIndicator, setNewIndicator] = useState({
    name: "",
    description: "",
    unit: "",
    targetValue: "",
    currentValue: "0",
    dataType: "quantitative",
    frequency: "monthly",
    validationItemsCount: "5"
  });
  const [validationStatements, setValidationStatements] = useState<string[]>(["", "", "", "", ""]);
  const [isUpdateIndicatorModalOpen, setIsUpdateIndicatorModalOpen] = useState(false);
  const [updatingIndicator, setUpdatingIndicator] = useState<any>(null);
  const [isEditIndicatorModalOpen, setIsEditIndicatorModalOpen] = useState(false);
  const [editingIndicator, setEditingIndicator] = useState<any>(null);
  const [editIndicatorData, setEditIndicatorData] = useState({
    currentValue: ""
  });
  const [updateType, setUpdateType] = useState<'validation' | 'quantitative' | null>(null);
  const [newQuantitativeValue, setNewQuantitativeValue] = useState({
    value: "",
    unit: "",
    description: "",
    measurementDate: new Date().toISOString().split('T')[0]
  });
  const [validationUpdates, setValidationUpdates] = useState<{[key: number]: boolean}>({});
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    objectives: "",
    initialBudget: "",
    startDate: "",
    endDate: "",
    priority: "medium",
    programType: "results-based",
    fundingSource: "government",
    serviceProviderId: "",
    status: "planning",
    administratorId: "",
    pictureUrl: "",
    locations: [] as Array<{address: string; lat: number; lng: number}>
  });
  
  const [locationSearch, setLocationSearch] = useState("");
  const [isSearchingLocation, setIsSearchingLocation] = useState(false);
  const [tempLocation, setTempLocation] = useState<{address: string; lat: string; lng: string}>({ address: "", lat: "", lng: "" });
  const [pictureFile, setPictureFile] = useState<File | null>(null);
  const [picturePreview, setPicturePreview] = useState("");
  
  // States for edit modal location
  const [editLocationSearch, setEditLocationSearch] = useState("");
  const [isSearchingEditLocation, setIsSearchingEditLocation] = useState(false);
  const [editTempLocation, setEditTempLocation] = useState<{address: string; lat: string; lng: string}>({ address: "", lat: "", lng: "" });
  
  // Map refs for create modal
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  
  // Map refs for edit modal
  const editMapRef = useRef<HTMLDivElement | null>(null);
  const editMapInstanceRef = useRef<any>(null);
  const editMarkerRef = useRef<any>(null);
  
  // States for dashboards
  const [editingTitle, setEditingTitle] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [chartTypes, setChartTypes] = useState<Record<number, 'bar' | 'line' | 'pie' | 'doughnut' | 'map'>>({});
  const [mapTypes, setMapTypes] = useState<Record<number, 'heat' | 'cluster' | 'coverage' | 'density'>>({});
  const [syncSectionExpanded, setSyncSectionExpanded] = useState(true);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [activeColumns, setActiveColumns] = useState<Record<number, Record<string, boolean>>>({});
  const [generatedTables, setGeneratedTables] = useState<Record<number, any[]>>({});
  const [dynamicChartTypes, setDynamicChartTypes] = useState<Record<string, 'bar' | 'line' | 'pie' | 'doughnut'>>({});
  
  const { toast } = useToast();
  const { currentSlot, getProviderName, isAdmin } = useServiceProvider();

  // Calcular automáticamente la duración cuando cambien las fechas en el formulario de edición
  useEffect(() => {
    if (editFormData.startDate && editFormData.endDate) {
      const duration = Math.ceil(
        (new Date(editFormData.endDate).getTime() - new Date(editFormData.startDate).getTime()) / (1000 * 60 * 60 * 24)
      );
      if (duration !== editFormData.estimatedDuration) {
        setEditFormData(prev => ({ ...prev, estimatedDuration: duration }));
      }
    }
  }, [editFormData.startDate, editFormData.endDate]);

  // Initialize map for create modal
  useEffect(() => {
    const initMap = async () => {
      if (!mapRef.current || !isCreateModalOpen) return;
      if (mapInstanceRef.current) return; // Map already initialized

      try {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);

        const L = await import('leaflet');
        
        delete (L.Icon.Default.prototype as any)._getIconUrl;
        L.Icon.Default.mergeOptions({
          iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
          iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
          shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        });

        const defaultLat = 18.7357;
        const defaultLng = -70.1627;

        const map = L.map(mapRef.current).setView([defaultLat, defaultLng], 8);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap contributors'
        }).addTo(map);

        mapInstanceRef.current = map;

        map.on('click', (e: any) => {
          const { lat, lng } = e.latlng;
          setTempLocation({
            address: tempLocation.address || `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
            lat: lat.toFixed(6),
            lng: lng.toFixed(6)
          });
          
          if (markerRef.current) {
            map.removeLayer(markerRef.current);
          }
          markerRef.current = L.marker([lat, lng]).addTo(map);
          
          toast({
            title: "Ubicación seleccionada",
            description: `Lat: ${lat.toFixed(6)}, Long: ${lng.toFixed(6)}`,
          });
        });

      } catch (error) {
        console.error('Error loading map:', error);
      }
    };

    if (isCreateModalOpen) {
      initMap();
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
  }, [isCreateModalOpen]);

  // Update marker when tempLocation changes (create modal)
  useEffect(() => {
    if (mapInstanceRef.current && tempLocation.lat && tempLocation.lng) {
      const lat = parseFloat(tempLocation.lat);
      const lng = parseFloat(tempLocation.lng);
      
      if (!isNaN(lat) && !isNaN(lng)) {
        if (markerRef.current) {
          try {
            mapInstanceRef.current.removeLayer(markerRef.current);
          } catch (e) {
            console.log('Error removing marker:', e);
          }
        }
        
        import('leaflet').then((L) => {
          try {
            markerRef.current = L.marker([lat, lng]).addTo(mapInstanceRef.current);
            mapInstanceRef.current.setView([lat, lng], 12);
          } catch (e) {
            console.log('Error adding marker:', e);
          }
        });
      }
    }
  }, [tempLocation.lat, tempLocation.lng]);

  // Initialize map for edit modal
  useEffect(() => {
    const initEditMap = async () => {
      if (!editMapRef.current || !isEditModalOpen) return;
      if (editMapInstanceRef.current) return; // Map already initialized

      try {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        if (!document.querySelector('link[href*="leaflet"]')) {
          document.head.appendChild(link);
        }

        const L = await import('leaflet');
        
        delete (L.Icon.Default.prototype as any)._getIconUrl;
        L.Icon.Default.mergeOptions({
          iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
          iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
          shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        });

        const defaultLat = 18.7357;
        const defaultLng = -70.1627;

        const map = L.map(editMapRef.current).setView([defaultLat, defaultLng], 8);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap contributors'
        }).addTo(map);

        editMapInstanceRef.current = map;

        map.on('click', (e: any) => {
          const { lat, lng } = e.latlng;
          setEditTempLocation({
            address: editTempLocation.address || `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
            lat: lat.toFixed(6),
            lng: lng.toFixed(6)
          });
          
          if (editMarkerRef.current) {
            map.removeLayer(editMarkerRef.current);
          }
          editMarkerRef.current = L.marker([lat, lng]).addTo(map);
          
          toast({
            title: "Ubicación seleccionada",
            description: `Lat: ${lat.toFixed(6)}, Long: ${lng.toFixed(6)}`,
          });
        });

      } catch (error) {
        console.error('Error loading edit map:', error);
      }
    };

    if (isEditModalOpen) {
      setTimeout(() => initEditMap(), 100);
    }

    return () => {
      if (editMapInstanceRef.current) {
        editMapInstanceRef.current.remove();
        editMapInstanceRef.current = null;
        editMarkerRef.current = null;
      }
    };
  }, [isEditModalOpen]);

  // Update marker when editTempLocation changes (edit modal)
  useEffect(() => {
    if (editMapInstanceRef.current && editTempLocation.lat && editTempLocation.lng) {
      const lat = parseFloat(editTempLocation.lat);
      const lng = parseFloat(editTempLocation.lng);
      
      if (!isNaN(lat) && !isNaN(lng)) {
        if (editMarkerRef.current) {
          try {
            editMapInstanceRef.current.removeLayer(editMarkerRef.current);
          } catch (e) {
            console.log('Error removing edit marker:', e);
          }
        }
        
        import('leaflet').then((L) => {
          try {
            editMarkerRef.current = L.marker([lat, lng]).addTo(editMapInstanceRef.current);
            editMapInstanceRef.current.setView([lat, lng], 12);
          } catch (e) {
            console.log('Error adding edit marker:', e);
          }
        });
      }
    }
  }, [editTempLocation.lat, editTempLocation.lng]);

  // Fetch water projects (show all for admin, filtered by service provider for others)
  const { data: projects = [], isLoading } = useQuery<WaterProject[]>({
    queryKey: ["/api/water-projects", currentSlot, isAdmin],
  });

  // Fetch archived water projects
  const { data: archivedProjects = [], isLoading: isLoadingArchived } = useQuery<WaterProject[]>({
    queryKey: ["/api/water-projects/archived", currentSlot, isAdmin],
  });

  // Fetch service providers
  const { data: serviceProviders = [] } = useQuery<ServiceProvider[]>({
    queryKey: ["/api/service-providers"],
  });

  // Fetch users from current service provider for team leader selection
  const { data: serviceProviderUsers = [] } = useQuery<any[]>({
    queryKey: ["/api/service-provider-users"],
    enabled: isCreateModalOpen || isEditModalOpen,
  });

  // Fetch indicators for the current project (for editing)
  const { data: projectIndicators = [] } = useQuery<any[]>({
    queryKey: ["/api/water-projects", editingProject?.id, "indicators"],
    queryFn: () => fetch(`/api/water-projects/${editingProject?.id}/indicators`, { credentials: 'include' }).then(res => res.json()),
    enabled: !!editingProject?.id,
  });

  // Fetch data imports (dashboards de Google Sheets)
  const { data: dataImports = [] } = useQuery<any[]>({
    queryKey: ["/api/data-imports"],
  });

  // Fetch indicators for the selected project (for viewing)
  const { data: selectedProjectIndicators = [], isLoading: isLoadingIndicators } = useQuery({
    queryKey: ["/api/water-projects", selectedProject?.id, "indicators"],
    queryFn: async () => {
      console.log('Fetching indicators for project:', selectedProject?.id);
      const response = await fetch(`/api/water-projects/${selectedProject?.id}/indicators`, { credentials: 'include' });
      const data = await response.json();
      console.log('Indicators loaded:', data);
      return data;
    },
    enabled: !!selectedProject?.id && isDetailsModalOpen,
  });

  // Fetch expenses for the selected project
  const { data: projectExpenses = [] } = useQuery({
    queryKey: ["/api/water-projects", selectedProject?.id, "expenses"],
    queryFn: () => fetch(`/api/water-projects/${selectedProject?.id}/expenses`, { credentials: 'include' }).then(res => res.json()),
    enabled: !!selectedProject?.id,
  });

  // Fetch team members for the selected project
  const { data: projectTeamMembers = [] } = useQuery({
    queryKey: ["/api/water-projects", selectedProject?.id, "team"],
    queryFn: () => fetch(`/api/water-projects/${selectedProject?.id}/team`, { credentials: 'include' }).then(res => res.json()),
    enabled: !!selectedProject?.id && isTeamModalOpen,
  });

  // Process imported data charts (dashboards de Google Sheets)
  const importedDataCharts = useMemo(() => {
    if (!dataImports.length) return [];
    
    const validImports = dataImports
      .filter((imp: any) => imp.data && imp.status === 'completed')
      .sort((a: any, b: any) => new Date(b.importedAt).getTime() - new Date(a.importedAt).getTime());
    
    return validImports.map((importItem: any, index: number) => {
      try {
        let importedData;
        if (typeof importItem.data === 'string') {
          importedData = JSON.parse(importItem.data);
        } else if (Array.isArray(importItem.data)) {
          importedData = importItem.data;
        } else {
          return null;
        }
        
        if (Array.isArray(importedData) && importedData.length > 0) {
          const firstRow = importedData[0];
          const keys = Object.keys(firstRow);
          
          const labelKey = keys[0];
          const valueKey = keys.find(key => key !== labelKey && 
            importedData.some((row: any) => !isNaN(Number(row[key])))) || keys[1];
          
          if (labelKey && valueKey) {
            const labels = importedData.map((row: any) => row[labelKey]).slice(0, 10);
            const values = importedData.map((row: any) => Number(row[valueKey]) || 0).slice(0, 10);
            
            const colorSets = [
              {
                bg: ['rgba(99, 102, 241, 0.8)', 'rgba(59, 130, 246, 0.8)', 'rgba(16, 185, 129, 0.8)', 'rgba(245, 158, 11, 0.8)', 'rgba(239, 68, 68, 0.8)'],
                border: 'rgb(99, 102, 241)'
              },
              {
                bg: ['rgba(34, 197, 94, 0.8)', 'rgba(20, 184, 166, 0.8)', 'rgba(251, 146, 60, 0.8)', 'rgba(236, 72, 153, 0.8)', 'rgba(139, 92, 246, 0.8)'],
                border: 'rgb(34, 197, 94)'
              },
              {
                bg: ['rgba(245, 158, 11, 0.8)', 'rgba(251, 146, 60, 0.8)', 'rgba(239, 68, 68, 0.8)', 'rgba(236, 72, 153, 0.8)', 'rgba(139, 92, 246, 0.8)'],
                border: 'rgb(245, 158, 11)'
              }
            ];
            
            const colorSet = colorSets[index % colorSets.length];
            
            return {
              id: importItem.id,
              title: importItem.fileName || `Datos Importados ${index + 1}`,
              importedAt: importItem.importedAt,
              rawData: importedData,
              data: {
                labels,
                datasets: [{
                  label: `${valueKey}`,
                  data: values,
                  backgroundColor: colorSet.bg,
                  borderColor: colorSet.border,
                  borderWidth: 2
                }]
              }
            };
          }
        }
      } catch (error) {
        console.error('Error parsing imported data:', error);
        return null;
      }
      return null;
    }).filter(Boolean);
  }, [dataImports]);

  // Create project mutation
  const createProjectMutation = useMutation({
    mutationFn: async (projectData: any) => {
      const response = await fetch("/api/water-projects", {
        method: 'POST',
        body: JSON.stringify(projectData),
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to create project');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/water-projects"] });
      toast({
        title: "Proyecto creado",
        description: "El proyecto de agua se ha creado exitosamente.",
      });
      setIsCreateModalOpen(false);
      resetForm();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo crear el proyecto. Inténtalo de nuevo.",
        variant: "destructive",
      });
    },
  });

  // Delete project mutation
  const deleteProjectMutation = useMutation({
    mutationFn: async (projectId: number) => {
      const response = await fetch(`/api/water-projects/${projectId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to delete project');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/water-projects'] });
      toast({
        title: "Proyecto eliminado",
        description: "El proyecto ha sido eliminado exitosamente.",
      });
      setIsDeleteConfirmOpen(false);
      setDeletingProject(null);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo eliminar el proyecto. Inténtalo de nuevo.",
        variant: "destructive",
      });
    }
  });

  // Archive project mutation
  const archiveProjectMutation = useMutation({
    mutationFn: async (projectId: number) => {
      const response = await fetch(`/api/water-projects/${projectId}/archive`, {
        method: 'PATCH',
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to archive project');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/water-projects'] });
      queryClient.invalidateQueries({ queryKey: ['/api/water-projects/archived'] });
      toast({
        title: "Proyecto archivado",
        description: "El proyecto ha sido archivado exitosamente.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo archivar el proyecto. Inténtalo de nuevo.",
        variant: "destructive",
      });
    }
  });

  // Restore project mutation
  const restoreProjectMutation = useMutation({
    mutationFn: async (projectId: number) => {
      const response = await fetch(`/api/water-projects/${projectId}/restore`, {
        method: 'PATCH',
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to restore project');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/water-projects'] });
      queryClient.invalidateQueries({ queryKey: ['/api/water-projects/archived'] });
      toast({
        title: "Proyecto restaurado",
        description: "El proyecto ha sido restaurado exitosamente.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo restaurar el proyecto. Inténtalo de nuevo.",
        variant: "destructive",
      });
    }
  });

  // Update project mutation
  const updateProjectMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const response = await fetch(`/api/water-projects/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to update project');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/water-projects'] });
      toast({
        title: "Proyecto actualizado",
        description: "Los cambios se han guardado exitosamente.",
      });
      setIsEditModalOpen(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo actualizar el proyecto. Inténtalo de nuevo.",
        variant: "destructive",
      });
    }
  });

  // Create expense mutation  
  const createExpenseMutation = useMutation({
    mutationFn: async ({ projectId, expense }: { projectId: number; expense: any }) => {
      const response = await fetch(`/api/water-projects/${projectId}/expenses`, {
        method: 'POST',
        body: JSON.stringify(expense),
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to create expense');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/water-projects'] });
      toast({
        title: "Gasto registrado",
        description: "El gasto se ha registrado exitosamente.",
      });
      setNewExpense({
        amount: "",
        date: new Date().toISOString().split('T')[0],
        description: "",
        category: ""
      });
      setExpenseSupportingDoc(null);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo registrar el gasto. Inténtalo de nuevo.",
        variant: "destructive",
      });
    }
  });

  // Fetch available users for the current service provider
  const { data: availableUsers = [] } = useQuery<any[]>({
    queryKey: ["/api/service-provider-users"],
    enabled: isTeamModalOpen && !!selectedProject,
  });

  // Add team member mutation
  const addTeamMemberMutation = useMutation({
    mutationFn: async ({ projectId, userId, role }: { projectId: number; userId: number; role: string }) => {
      const response = await fetch(`/api/water-projects/${projectId}/users`, {
        method: 'POST',
        body: JSON.stringify({ userId, role }),
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to add team member');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/water-projects', selectedProject?.id, 'team'] });
      toast({
        title: "Miembro agregado",
        description: "El miembro ha sido agregado al equipo del proyecto.",
      });
      setNewTeamMember({ name: '', email: '', role: '', department: '' });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo agregar el miembro al equipo. Inténtalo de nuevo.",
        variant: "destructive",
      });
    }
  });

  // Create indicator mutation
  const createIndicatorMutation = useMutation({
    mutationFn: async ({ projectId, indicator, statements }: { projectId: number; indicator: any; statements?: string[] }) => {
      const response = await fetch(`/api/water-projects/${projectId}/indicators`, {
        method: 'POST',
        body: JSON.stringify(indicator),
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to create indicator');
      }
      const result = await response.json();
      
      // Si es un indicador de validación, crear los enunciados con los textos personalizados
      if (indicator.dataType === 'validation' && statements) {
        const validationStatements = statements
          .filter(statement => statement.trim() !== "") // Solo enunciados no vacíos
          .map((statement, index) => ({
            indicatorId: result.id,
            statementNumber: index + 1,
            statement: statement.trim(),
            isCompleted: false,
            evidenceRequired: false,
            notes: ""
          }));
        
        // Crear los enunciados de validación
        if (validationStatements.length > 0) {
          await fetch(`/api/water-projects/${projectId}/indicators/${result.id}/validation-statements`, {
            method: 'POST',
            body: JSON.stringify({ statements: validationStatements }),
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include'
          });
        }
      }
      
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/water-projects'] });
      queryClient.invalidateQueries({ queryKey: ["/api/water-projects", editingProject?.id, "indicators"] });
      toast({
        title: "Indicador creado",
        description: "El indicador se ha creado exitosamente.",
      });
      setNewIndicator({
        name: "",
        description: "",
        unit: "",
        targetValue: "",
        currentValue: "0",
        dataType: "quantitative",
        frequency: "monthly",
        validationItemsCount: "5"
      });
      setValidationStatements(["", "", "", "", ""]);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo crear el indicador. Inténtalo de nuevo.",
        variant: "destructive",
      });
    }
  });

  // Update indicator mutation
  const updateIndicatorMutation = useMutation({
    mutationFn: async ({ projectId, indicatorId, data }: { projectId: number; indicatorId: number; data: any }) => {
      const response = await fetch(`/api/water-projects/${projectId}/indicators/${indicatorId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to update indicator');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/water-projects'] });
      queryClient.invalidateQueries({ queryKey: ["/api/water-projects", editingProject?.id, "indicators"] });
      setIsEditIndicatorModalOpen(false);
      setEditingIndicator(null);
      toast({
        title: "Indicador actualizado",
        description: "El valor actual del indicador se ha actualizado correctamente.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo actualizar el indicador. Inténtalo de nuevo.",
        variant: "destructive",
      });
    }
  });

  // Delete indicator mutation
  const deleteIndicatorMutation = useMutation({
    mutationFn: async ({ projectId, indicatorId }: { projectId: number; indicatorId: number }) => {
      const response = await fetch(`/api/water-projects/${projectId}/indicators/${indicatorId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to delete indicator');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/water-projects'] });
      queryClient.invalidateQueries({ queryKey: ["/api/water-projects", editingProject?.id, "indicators"] });
      toast({
        title: "Indicador eliminado",
        description: "El indicador se ha eliminado exitosamente.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo eliminar el indicador. Inténtalo de nuevo.",
        variant: "destructive",
      });
    }
  });

  // Update validation statement mutation
  const updateValidationStatementMutation = useMutation({
    mutationFn: async ({ statementId, isCompleted }: { statementId: number; isCompleted: boolean }) => {
      const response = await fetch(`/api/indicator-validation-statements/${statementId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isCompleted }),
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to update statement');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/water-projects'] });
      queryClient.invalidateQueries({ queryKey: ["/api/water-projects", selectedProject?.id, "indicators"] });
      toast({
        title: "Enunciado actualizado",
        description: "El estado del enunciado se ha actualizado correctamente.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo actualizar el enunciado. Inténtalo de nuevo.",
        variant: "destructive",
      });
    }
  });

  // Mutación para actualizar título de dashboard
  const updateTitleMutation = useMutation({
    mutationFn: async ({ id, title }: { id: number; title: string }) => {
      const response = await fetch(`/api/data-imports/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: title }),
      });
      if (!response.ok) throw new Error('Error al actualizar título');
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Título actualizado",
        description: "El título del dashboard se ha actualizado correctamente.",
      });
      setEditingTitle(null);
      queryClient.invalidateQueries({ queryKey: ["/api/data-imports"] });
    },
    onError: (error: any) => {
      toast({
        title: "Error al actualizar título",
        description: error.message || "No se pudo actualizar el título del dashboard.",
        variant: "destructive",
      });
    }
  });

  // Mutación para eliminar dashboard
  const deleteDashboardMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/data-imports/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error('Error al eliminar dashboard');
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Dashboard eliminado",
        description: "El dashboard se ha eliminado correctamente.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/data-imports"] });
    },
    onError: (error: any) => {
      toast({
        title: "Error al eliminar dashboard",
        description: error.message || "No se pudo eliminar el dashboard.",
        variant: "destructive",
      });
    }
  });

  const handleEditTitle = (chartId: string, currentTitle: string) => {
    setEditingTitle(chartId);
    setNewTitle(currentTitle);
  };

  const handleSaveTitle = (chartId: number) => {
    updateTitleMutation.mutate({ id: chartId, title: newTitle });
  };

  const handleCancelEdit = () => {
    setEditingTitle(null);
    setNewTitle("");
  };

  const handleDeleteDashboard = (id: number) => {
    deleteDashboardMutation.mutate(id);
  };

  const handleChartTypeChange = (chartId: number, newType: 'bar' | 'line' | 'pie' | 'doughnut' | 'map') => {
    setChartTypes(prev => ({
      ...prev,
      [chartId]: newType
    }));
  };

  const handleMapTypeChange = (chartId: number, newType: 'heat' | 'cluster' | 'coverage' | 'density') => {
    setMapTypes(prev => ({
      ...prev,
      [chartId]: newType
    }));
  };

  const handleImportData = () => {
    setImportDialogOpen(true);
  };

  const handleDynamicChartTypeChange = (chartKey: string, newType: 'bar' | 'line' | 'pie' | 'doughnut') => {
    setDynamicChartTypes(prev => ({
      ...prev,
      [chartKey]: newType
    }));
  };

  // Toggle column activation for dynamic tables
  const handleToggleColumn = (chartId: number, column: string) => {
    setActiveColumns(prev => ({
      ...prev,
      [chartId]: {
        ...(prev[chartId] || {}),
        [column]: !(prev[chartId]?.[column] || false)
      }
    }));
  };

  // Generate ONE interactive table based on active columns
  useEffect(() => {
    Object.keys(activeColumns).forEach(chartIdStr => {
      const chartId = parseInt(chartIdStr);
      const cols = activeColumns[chartId];
      const activeCols = Object.keys(cols).filter(k => cols[k]);
      
      if (activeCols.length === 0) {
        setGeneratedTables(prev => {
          const newTables = { ...prev };
          delete newTables[chartId];
          return newTables;
        });
        return;
      }

      const chart = importedDataCharts.find((c: any) => c.id === chartId);
      if (!chart) return;

      try {
        const rawData = typeof chart.rawData === 'string' ? JSON.parse(chart.rawData) : chart.rawData;
        if (!Array.isArray(rawData)) return;

        const filteredData = rawData.map((row: any) => {
          const newRow: any = {};
          activeCols.forEach(col => {
            newRow[col] = row[col];
          });
          return newRow;
        });

        setGeneratedTables(prev => ({
          ...prev,
          [chartId]: [{
            columns: activeCols,
            data: filteredData
          }]
        }));
      } catch (error) {
        console.error('Error generating table:', error);
      }
    });
  }, [activeColumns, importedDataCharts]);

  // Handle picture upload
  const handlePictureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPictureFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPicturePreview(reader.result as string);
        setFormData(prev => ({ ...prev, pictureUrl: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle expense supporting document upload
  const handleExpenseDocumentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast({
          title: "Archivo muy grande",
          description: "El archivo debe ser menor a 2MB",
          variant: "destructive",
        });
        e.target.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setExpenseSupportingDoc({
          fileName: file.name,
          fileData: reader.result as string
        });
      };
      reader.readAsDataURL(file);
    }
  };

  // Parse Google Maps URL
  const parseGoogleMapsUrl = (url: string) => {
    try {
      const decimalPattern = /@(-?\d+\.\d+),(-?\d+\.\d+)/;
      const decimalMatch = url.match(decimalPattern);
      
      if (decimalMatch) {
        return {
          lat: parseFloat(decimalMatch[1]),
          lng: parseFloat(decimalMatch[2])
        };
      }
      return null;
    } catch (error) {
      console.error('Error parsing Google Maps URL:', error);
      return null;
    }
  };

  // Search location using Nominatim
  const searchLocation = async () => {
    if (!locationSearch.trim()) {
      toast({
        title: "Error",
        description: "Ingresa una ubicación o enlace de Google Maps para buscar",
        variant: "destructive",
      });
      return;
    }

    setIsSearchingLocation(true);
    
    try {
      // Check if it's a Google Maps link
      if (locationSearch.includes('google.com/maps')) {
        const coords = parseGoogleMapsUrl(locationSearch);
        if (coords) {
          setTempLocation({
            address: locationSearch,
            lat: coords.lat.toString(),
            lng: coords.lng.toString()
          });
          
          toast({
            title: "Ubicación encontrada",
            description: `Coordenadas extraídas del enlace de Google Maps`,
          });
          setIsSearchingLocation(false);
          return;
        }
      }
      
      // Search by name using Nominatim
      const encodedQuery = encodeURIComponent(locationSearch);
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodedQuery}&limit=1&addressdetails=1`;
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': 'MEPYD-WaterProjects/1.0'
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const results = await response.json();
      
      if (Array.isArray(results) && results.length > 0) {
        const result = results[0];
        const lat = parseFloat(result.lat);
        const lng = parseFloat(result.lon);
        
        if (!isNaN(lat) && !isNaN(lng)) {
          setTempLocation({
            address: result.display_name || locationSearch,
            lat: lat.toString(),
            lng: lng.toString()
          });
          
          toast({
            title: "Ubicación encontrada",
            description: `${result.display_name || 'Ubicación encontrada'}`,
          });
        } else {
          throw new Error('Coordenadas inválidas en la respuesta');
        }
      } else {
        toast({
          title: "No se encontró la ubicación",
          description: "Intenta con un término de búsqueda más específico",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error searching location:', error);
      toast({
        title: "Error en la búsqueda",
        description: `No se pudo buscar la ubicación`,
        variant: "destructive",
      });
    } finally {
      setIsSearchingLocation(false);
    }
  };

  // Add location to project
  const addLocation = () => {
    if (!tempLocation.address || !tempLocation.lat || !tempLocation.lng) {
      toast({
        title: "Error",
        description: "Complete todos los campos de ubicación",
        variant: "destructive",
      });
      return;
    }

    const newLocation = {
      address: tempLocation.address,
      lat: parseFloat(tempLocation.lat),
      lng: parseFloat(tempLocation.lng)
    };

    setFormData(prev => ({
      ...prev,
      locations: [...prev.locations, newLocation]
    }));

    setTempLocation({ address: "", lat: "", lng: "" });
    setLocationSearch("");
    
    toast({
      title: "Ubicación agregada",
      description: "La ubicación se ha agregado correctamente",
    });
  };

  // Remove location from project
  const removeLocation = (index: number) => {
    setFormData(prev => ({
      ...prev,
      locations: prev.locations.filter((_, i) => i !== index)
    }));
  };

  // Search location for edit modal
  const searchEditLocation = async () => {
    if (!editLocationSearch.trim()) {
      toast({
        title: "Error",
        description: "Ingresa una ubicación o enlace de Google Maps para buscar",
        variant: "destructive",
      });
      return;
    }

    setIsSearchingEditLocation(true);
    
    try {
      if (editLocationSearch.includes('google.com/maps')) {
        const coords = parseGoogleMapsUrl(editLocationSearch);
        if (coords) {
          setEditTempLocation({
            address: editLocationSearch,
            lat: coords.lat.toString(),
            lng: coords.lng.toString()
          });
          
          toast({
            title: "Ubicación encontrada",
            description: `Coordenadas extraídas del enlace de Google Maps`,
          });
          setIsSearchingEditLocation(false);
          return;
        }
      }
      
      const encodedQuery = encodeURIComponent(editLocationSearch);
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodedQuery}&limit=1&addressdetails=1`;
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': 'MEPYD-WaterProjects/1.0'
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const results = await response.json();
      
      if (Array.isArray(results) && results.length > 0) {
        const result = results[0];
        const lat = parseFloat(result.lat);
        const lng = parseFloat(result.lon);
        
        if (!isNaN(lat) && !isNaN(lng)) {
          setEditTempLocation({
            address: result.display_name || editLocationSearch,
            lat: lat.toString(),
            lng: lng.toString()
          });
          
          toast({
            title: "Ubicación encontrada",
            description: `${result.display_name || 'Ubicación encontrada'}`,
          });
        } else {
          throw new Error('Coordenadas inválidas en la respuesta');
        }
      } else {
        toast({
          title: "No se encontró la ubicación",
          description: "Intenta con un término de búsqueda más específico",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error searching location:', error);
      toast({
        title: "Error en la búsqueda",
        description: `No se pudo buscar la ubicación`,
        variant: "destructive",
      });
    } finally {
      setIsSearchingEditLocation(false);
    }
  };

  // Add location for edit modal
  const addEditLocation = () => {
    if (!editTempLocation.address || !editTempLocation.lat || !editTempLocation.lng) {
      toast({
        title: "Error",
        description: "Complete todos los campos de ubicación",
        variant: "destructive",
      });
      return;
    }

    const newLocation = {
      address: editTempLocation.address,
      lat: parseFloat(editTempLocation.lat),
      lng: parseFloat(editTempLocation.lng)
    };

    const currentLocations = editFormData.locations || [];
    console.log('Current locations before adding:', currentLocations);
    console.log('New location to add:', newLocation);
    
    const updatedLocations = [...currentLocations, newLocation];
    console.log('Updated locations array:', updatedLocations);
    
    setEditFormData(prev => ({
      ...prev,
      locations: updatedLocations
    }));

    setEditTempLocation({ address: "", lat: "", lng: "" });
    setEditLocationSearch("");
    
    toast({
      title: "Ubicación agregada",
      description: "La ubicación se ha agregado correctamente",
    });
  };

  // Remove location from edit modal
  const removeEditLocation = (index: number) => {
    const currentLocations = editFormData.locations || [];
    setEditFormData(prev => ({
      ...prev,
      locations: currentLocations.filter((_, i) => i !== index)
    }));
  };

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      objectives: "",
      initialBudget: "",
      startDate: "",
      endDate: "",
      priority: "medium",
      programType: "results-based",
      fundingSource: "government",
      serviceProviderId: "",
      status: "planning",
      administratorId: "",
      pictureUrl: "",
      locations: []
    });
    setPictureFile(null);
    setPicturePreview("");
    setLocationSearch("");
    setTempLocation({ address: "", lat: "", lng: "" });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Find service provider by current slot
    const currentProvider = serviceProviders.find(p => p.code === currentSlot);
    
    const projectData = {
      ...formData,
      initialBudget: parseFloat(formData.initialBudget) || 0,
      currentBudget: parseFloat(formData.initialBudget) || 0,
      startDate: formData.startDate ? new Date(formData.startDate) : null,
      endDate: formData.endDate ? new Date(formData.endDate) : null,
      estimatedDuration: formData.startDate && formData.endDate 
        ? Math.ceil((new Date(formData.endDate).getTime() - new Date(formData.startDate).getTime()) / (1000 * 60 * 60 * 24))
        : null,
      serviceProviderId: currentProvider ? currentProvider.id : 1, // fallback to first provider
      administratorId: formData.administratorId ? parseInt(formData.administratorId) : null,
      pictureUrl: formData.pictureUrl || null,
      locations: formData.locations.length > 0 ? formData.locations : null,
      status: formData.status,
    };

    createProjectMutation.mutate(projectData);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active': return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'completed': return <CheckCircle className="h-4 w-4 text-blue-600" />;
      case 'planning': return <Clock className="h-4 w-4 text-yellow-600" />;
      case 'suspended': return <Pause className="h-4 w-4 text-red-600" />;
      default: return <AlertCircle className="h-4 w-4 text-gray-600" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'completed': return 'bg-blue-100 text-blue-800';
      case 'planning': return 'bg-yellow-100 text-yellow-800';
      case 'suspended': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical': return 'bg-red-100 text-red-800';
      case 'high': return 'bg-orange-100 text-orange-800';
      case 'medium': return 'bg-blue-100 text-blue-800';
      case 'low': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatCurrency = (amount: string | number) => {
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    return new Intl.NumberFormat('es-DO', {
      style: 'currency',
      currency: 'DOP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  const calculateProgress = (project: WaterProject) => {
    if (!project.startDate || !project.endDate) return 0;
    
    const start = new Date(project.startDate).getTime();
    const end = new Date(project.endDate).getTime();
    const now = Date.now();
    
    if (now < start) return 0;
    if (now > end) return 100;
    
    return Math.round(((now - start) / (end - start)) * 100);
  };

  if (isLoading) {
    return (
      <div className="w-full p-4">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-64 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full p-4 space-y-6">
      <Header title="Proyectos de Agua" />

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Proyectos Activos</p>
                <p className="text-2xl font-bold text-green-600">
                  {projects.filter((p: WaterProject) => p.status === 'active').length}
                </p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">En Planificación</p>
                <p className="text-2xl font-bold text-yellow-600">
                  {projects.filter((p: WaterProject) => p.status === 'planning').length}
                </p>
              </div>
              <Clock className="h-8 w-8 text-yellow-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Presupuesto Total</p>
                <p className="text-2xl font-bold text-blue-600">
                  {formatCurrency(projects.reduce((sum: number, p: WaterProject) => sum + parseFloat(p.initialBudget || '0'), 0))}
                </p>
              </div>
              <DollarSign className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Proyectos</p>
                <p className="text-2xl font-bold text-purple-600">{projects.length}</p>
              </div>
              <Droplets className="h-8 w-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Action Bar */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <h2 className="text-xl font-semibold">Gestión de Proyectos</h2>
          <Badge variant="outline" className="text-sm">
            {getProviderName()}
          </Badge>
        </div>
        
        <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
          <DialogTrigger asChild>
            <Button className="flex items-center space-x-2">
              <Plus className="h-4 w-4" />
              <span>Nuevo Proyecto</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-7xl w-full h-[95vh] flex flex-col p-0" aria-describedby="create-project-description">
            <DialogHeader className="px-6 pt-6 pb-4 border-b">
              <DialogTitle className="text-2xl">Crear Nuevo Proyecto de Agua</DialogTitle>
              <p id="create-project-description" className="text-sm text-muted-foreground">
                Complete la información para crear un nuevo proyecto de agua para {getProviderName()}
              </p>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-4">
              <div className="space-y-6">
                {/* Project Picture */}
                <div className="bg-gray-50 rounded-lg p-4 border-2 border-dashed border-gray-300">
                  <Label className="text-base font-semibold mb-3 block">Foto del Proyecto</Label>
                  <div className="flex flex-col md:flex-row gap-4 items-start">
                    {picturePreview ? (
                      <div className="relative w-full md:w-48 h-48">
                        <img 
                          src={picturePreview} 
                          alt="Vista previa" 
                          className="w-full h-full object-cover rounded-lg border-2 border-gray-300"
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          className="absolute top-2 right-2"
                          onClick={() => {
                            setPictureFile(null);
                            setPicturePreview("");
                            setFormData(prev => ({ ...prev, pictureUrl: "" }));
                          }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <div className="w-full md:w-48 h-48 border-2 border-dashed border-gray-400 rounded-lg flex flex-col items-center justify-center bg-white">
                        <ImageIcon className="h-12 w-12 text-gray-400 mb-2" />
                        <p className="text-sm text-gray-500">Sin imagen</p>
                      </div>
                    )}
                    <div className="flex-1">
                      <Input
                        type="file"
                        accept="image/*"
                        onChange={handlePictureChange}
                        className="mb-2"
                        data-testid="input-project-picture"
                      />
                      <p className="text-xs text-gray-500">
                        Sube una foto representativa del proyecto (JPG, PNG)
                      </p>
                    </div>
                  </div>
                </div>

                {/* Project Key Data */}
                <div className="bg-white rounded-lg border p-4">
                  <h3 className="text-lg font-semibold mb-4">Datos Clave del Proyecto</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <Label htmlFor="name">Nombre del Proyecto *</Label>
                      <Input
                        id="name"
                        value={formData.name}
                        onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="Ej: Mejoramiento Sistema de Agua Potable"
                        required
                        data-testid="input-project-name"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <Label htmlFor="description">Descripción</Label>
                      <Textarea
                        id="description"
                        value={formData.description}
                        onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="Descripción detallada del proyecto..."
                        rows={3}
                        data-testid="input-project-description"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <Label htmlFor="objectives">Objetivos</Label>
                      <Textarea
                        id="objectives"
                        value={formData.objectives}
                        onChange={(e) => setFormData(prev => ({ ...prev, objectives: e.target.value }))}
                        placeholder="Objetivos específicos del proyecto..."
                        rows={2}
                        data-testid="input-project-objectives"
                      />
                    </div>

                    <div>
                      <Label htmlFor="administratorId">Líder del Proyecto</Label>
                      <Select 
                        value={formData.administratorId || 'unassigned'} 
                        onValueChange={(value) => setFormData(prev => ({ ...prev, administratorId: value === 'unassigned' ? '' : value }))}
                      >
                        <SelectTrigger data-testid="select-project-leader">
                          <SelectValue placeholder="Seleccionar líder" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unassigned">Sin asignar</SelectItem>
                          {serviceProviderUsers.map((user: any) => (
                            <SelectItem key={user.id} value={user.id.toString()}>
                              {user.firstName && user.lastName 
                                ? `${user.firstName} ${user.lastName}` 
                                : user.username}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="status">Estado *</Label>
                      <Select value={formData.status} onValueChange={(value) => setFormData(prev => ({ ...prev, status: value }))}>
                        <SelectTrigger data-testid="select-project-status">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="planning">Planificación</SelectItem>
                          <SelectItem value="active">Activo</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="initialBudget">Presupuesto Inicial (DOP)</Label>
                      <Input
                        id="initialBudget"
                        type="number"
                        value={formData.initialBudget}
                        onChange={(e) => setFormData(prev => ({ ...prev, initialBudget: e.target.value }))}
                        placeholder="15000000"
                        min="0"
                        step="0.01"
                        data-testid="input-project-budget"
                      />
                    </div>

                    <div>
                      <Label htmlFor="priority">Prioridad</Label>
                      <Select value={formData.priority} onValueChange={(value) => setFormData(prev => ({ ...prev, priority: value }))}>
                        <SelectTrigger data-testid="select-project-priority">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Baja</SelectItem>
                          <SelectItem value="medium">Media</SelectItem>
                          <SelectItem value="high">Alta</SelectItem>
                          <SelectItem value="critical">Crítica</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="startDate">Fecha de Inicio</Label>
                      <Input
                        id="startDate"
                        type="date"
                        value={formData.startDate}
                        onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                        data-testid="input-project-start-date"
                      />
                    </div>

                    <div>
                      <Label htmlFor="endDate">Fecha de Finalización</Label>
                      <Input
                        id="endDate"
                        type="date"
                        value={formData.endDate}
                        onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                        data-testid="input-project-end-date"
                      />
                    </div>

                    <div>
                      <Label htmlFor="programType">Tipo de Programa</Label>
                      <Select value={formData.programType} onValueChange={(value) => setFormData(prev => ({ ...prev, programType: value }))}>
                        <SelectTrigger data-testid="select-program-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="results-based">Programa por Resultados</SelectItem>
                          <SelectItem value="ipf">Financiamiento de Inversión (IPF)</SelectItem>
                          <SelectItem value="intermediate">Resultados Intermedios</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="fundingSource">Fuente de Financiamiento</Label>
                      <Select value={formData.fundingSource} onValueChange={(value) => setFormData(prev => ({ ...prev, fundingSource: value }))}>
                        <SelectTrigger data-testid="select-funding-source">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="world-bank">Banco Mundial</SelectItem>
                          <SelectItem value="government">Gobierno</SelectItem>
                          <SelectItem value="mixed">Mixto</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Location(s) Section */}
                <div className="bg-white rounded-lg border p-4">
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <MapPin className="h-5 w-5" />
                    Ubicación(es) del Proyecto
                  </h3>
                  
                  {/* Location Search */}
                  <div className="space-y-3 mb-4">
                    <Label>Buscar Ubicación</Label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Buscar por dirección o pegar enlace de Google Maps"
                        value={locationSearch}
                        onChange={(e) => setLocationSearch(e.target.value)}
                        onKeyPress={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            searchLocation();
                          }
                        }}
                        data-testid="input-location-search"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={searchLocation}
                        disabled={isSearchingLocation}
                        data-testid="button-search-location"
                      >
                        <Search className="h-4 w-4 mr-2" />
                        {isSearchingLocation ? "Buscando..." : "Buscar"}
                      </Button>
                    </div>
                  </div>

                  {/* Interactive Map */}
                  <div className="mb-4">
                    <Label className="mb-2 block">Mapa Interactivo (haz clic para seleccionar ubicación)</Label>
                    <div 
                      ref={mapRef} 
                      className="w-full h-[400px] rounded-lg border border-gray-300"
                      style={{ zIndex: 1 }}
                    />
                    <p className="text-xs text-gray-500 mt-2">
                      Haz clic en el mapa para seleccionar una ubicación o usa la búsqueda arriba
                    </p>
                  </div>

                  {/* Manual Location Input */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
                    <div>
                      <Label htmlFor="locationAddress">Dirección</Label>
                      <Input
                        id="locationAddress"
                        placeholder="Dirección completa"
                        value={tempLocation.address}
                        onChange={(e) => setTempLocation(prev => ({ ...prev, address: e.target.value }))}
                        data-testid="input-location-address"
                      />
                    </div>
                    <div>
                      <Label htmlFor="locationLat">Latitud</Label>
                      <Input
                        id="locationLat"
                        type="number"
                        step="any"
                        placeholder="18.4861"
                        value={tempLocation.lat}
                        onChange={(e) => setTempLocation(prev => ({ ...prev, lat: e.target.value }))}
                        data-testid="input-location-lat"
                      />
                    </div>
                    <div>
                      <Label htmlFor="locationLng">Longitud</Label>
                      <Input
                        id="locationLng"
                        type="number"
                        step="any"
                        placeholder="-69.9312"
                        value={tempLocation.lng}
                        onChange={(e) => setTempLocation(prev => ({ ...prev, lng: e.target.value }))}
                        data-testid="input-location-lng"
                      />
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    onClick={addLocation}
                    className="w-full mb-3"
                    data-testid="button-add-location"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Agregar Ubicación
                  </Button>

                  {/* Added Locations List */}
                  {formData.locations.length > 0 && (
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Ubicaciones Agregadas:</Label>
                      {formData.locations.map((loc, index) => (
                        <div key={index} className="flex items-start gap-2 p-3 bg-gray-50 rounded-lg border">
                          <MapPin className="h-4 w-4 text-blue-600 mt-1 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">{loc.address}</p>
                            <p className="text-xs text-gray-500">
                              Lat: {loc.lat.toFixed(6)}, Lng: {loc.lng.toFixed(6)}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeLocation(index)}
                            className="flex-shrink-0"
                            data-testid={`button-remove-location-${index}`}
                          >
                            <X className="h-4 w-4 text-red-600" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-6 pb-2 border-t mt-6">
                <Button type="button" variant="outline" onClick={() => setIsCreateModalOpen(false)} data-testid="button-cancel">
                  Cancelar
                </Button>
                <Button type="submit" disabled={createProjectMutation.isPending} data-testid="button-create-project">
                  {createProjectMutation.isPending ? "Creando..." : "Crear Proyecto"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Projects Tabs */}
      <Tabs defaultValue="active" className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-6">
          <TabsTrigger value="active" className="text-base">
            <Droplets className="h-4 w-4 mr-2" />
            Proyectos Activos ({projects.length})
          </TabsTrigger>
          <TabsTrigger value="archived" className="text-base">
            <Archive className="h-4 w-4 mr-2" />
            Archivados ({archivedProjects.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active">
          {/* Projects Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {projects.map((project: WaterProject) => (
          <Card key={project.id} className="group hover:shadow-xl transition-all duration-300 border border-gray-200 hover:border-blue-300 bg-gradient-to-br from-white to-gray-50">
            {/* Header with Provider and Status */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-4 py-3 rounded-t-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Droplets className="h-5 w-5" />
                  <span className="font-medium text-sm">
                    {serviceProviders.find(sp => sp.id === project.serviceProviderId)?.name || getProviderName()}
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  {getStatusIcon(project.status)}
                  <Badge className={`${getStatusColor(project.status)} text-xs font-medium`}>
                    {project.status === 'active' ? 'Activo' : 
                     project.status === 'planning' ? 'Planificación' :
                     project.status === 'completed' ? 'Completado' : 
                     project.status === 'suspended' ? 'Suspendido' : project.status}
                  </Badge>
                </div>
              </div>
            </div>

            <CardContent className="p-6 space-y-4">
              {/* Title and Priority */}
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <h3 className="font-bold text-lg text-gray-900 leading-tight group-hover:text-blue-700 transition-colors">
                    {project.name}
                  </h3>
                  <Badge className={`${getPriorityColor(project.priority || 'medium')} ml-2 flex-shrink-0`}>
                    {project.priority === 'critical' ? 'Crítica' :
                     project.priority === 'high' ? 'Alta' :
                     project.priority === 'medium' ? 'Media' : 'Baja'}
                  </Badge>
                </div>
                <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">{project.description}</p>
              </div>
              
              {/* Progress Section */}
              {project.startDate && project.endDate && (
                <div className="bg-gray-50 rounded-lg p-3 space-y-2">
                  <div className="flex justify-between items-center text-sm">
                    <span className="font-medium text-gray-700">Progreso del Proyecto</span>
                    <span className="font-bold text-blue-600">{calculateProgress(project)}%</span>
                  </div>
                  <Progress value={calculateProgress(project)} className="h-3 bg-gray-200" />
                </div>
              )}

              {/* Key Metrics */}
              <div className="grid grid-cols-1 gap-3">
                <div className="bg-green-50 rounded-lg p-3 border border-green-200">
                  <div className="flex items-center space-x-3">
                    <div className="bg-green-100 p-2 rounded-full">
                      <DollarSign className="h-4 w-4 text-green-600" />
                    </div>
                    <div>
                      <p className="text-xs text-green-700 font-medium">Presupuesto Total</p>
                      <p className="font-bold text-green-800 text-lg">{formatCurrency(project.initialBudget || 0)}</p>
                    </div>
                  </div>
                </div>
                
                <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                  <div className="flex items-center space-x-3">
                    <div className="bg-blue-100 p-2 rounded-full">
                      <Calendar className="h-4 w-4 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-xs text-blue-700 font-medium">Duración Estimada</p>
                      <p className="font-bold text-blue-800 text-lg">{project.estimatedDuration || 0} días</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Indicators Section */}
              <ProjectIndicatorsPreview projectId={project.id} />

              {/* Timeline */}
              {project.startDate && (
                <div className="border-t border-gray-200 pt-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-500 font-medium">Fecha de Inicio</p>
                      <p className="text-gray-900 font-semibold">{new Date(project.startDate).toLocaleDateString('es-ES')}</p>
                    </div>
                    {project.endDate && (
                      <div>
                        <p className="text-gray-500 font-medium">Fecha de Fin</p>
                        <p className="text-gray-900 font-semibold">{new Date(project.endDate).toLocaleDateString('es-ES')}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Project Tags */}
              <div className="flex flex-wrap gap-2 pt-2">
                <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-200">
                  {project.programType === 'results-based' ? 'Por Resultados' :
                   project.programType === 'ipf' ? 'IPF' : 'Intermedios'}
                </Badge>
                <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700 border-orange-200">
                  {project.fundingSource === 'world-bank' ? 'Banco Mundial' :
                   project.fundingSource === 'government' ? 'Gobierno' : 'Mixto'}
                </Badge>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-gray-100">
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <Button 
                    size="sm" 
                    variant="default"
                    className="bg-purple-600 hover:bg-purple-700 text-white font-semibold"
                    onClick={() => {
                      window.location.href = `/project-analysis?id=${project.id}`;
                    }}
                  >
                    <BarChart3 className="h-4 w-4 mr-2" />
                    Analizar
                  </Button>
                  <Button 
                    size="sm" 
                    variant="default"
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                    onClick={() => {
                      setSelectedProject(project);
                      setIsDetailsModalOpen(true);
                    }}
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    Detalles
                  </Button>
                </div>
                <div className="flex space-x-2">
                  <Button 
                    size="sm" 
                    variant="outline"
                    className="flex-1 border-gray-300 hover:bg-gray-50"
                    onClick={() => {
                      console.log('Opening edit modal for project:', project);
                      console.log('Project locations:', project.locations);
                      setEditingProject(project);
                      const initialFormData = {
                        name: project.name,
                        description: project.description,
                        objectives: project.objectives,
                        initialBudget: project.initialBudget,
                        startDate: project.startDate ? new Date(project.startDate).toISOString().split('T')[0] : '',
                        endDate: project.endDate ? new Date(project.endDate).toISOString().split('T')[0] : '',
                        priority: project.priority,
                        programType: project.programType,
                        fundingSource: project.fundingSource,
                        estimatedDuration: project.estimatedDuration,
                        administratorId: project.administratorId || '',
                        status: project.status || 'planning',
                        locations: project.locations || [],
                      };
                      console.log('Initial edit form data:', initialFormData);
                      console.log('Initial locations in form:', initialFormData.locations);
                      setEditFormData(initialFormData);
                      setIsEditModalOpen(true);
                    }}
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Editar
                  </Button>
                  <Button 
                    size="sm" 
                    variant="outline"
                    className="border-orange-200 text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                    onClick={() => {
                      archiveProjectMutation.mutate(project.id);
                    }}
                    title="Archivar proyecto"
                  >
                    <Archive className="h-4 w-4" />
                  </Button>
                  <Button 
                    size="sm" 
                    variant="outline"
                    className="border-red-200 text-red-600 hover:text-red-700 hover:bg-red-50"
                    onClick={() => {
                      setDeletingProject(project);
                      setIsDeleteConfirmOpen(true);
                    }}
                    title="Eliminar proyecto permanentemente"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                
                {/* Status Toggle */}
                {(project.status === 'planning' || project.status === 'active') && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className={`w-full mt-2 text-xs font-medium ${
                      project.status === 'active' 
                        ? 'text-yellow-700 hover:text-yellow-800 bg-yellow-50 hover:bg-yellow-100 border border-yellow-200' 
                        : 'text-green-700 hover:text-green-800 bg-green-50 hover:bg-green-100 border border-green-200'
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      const newStatus = project.status === 'planning' ? 'active' : 'planning';
                      updateProjectMutation.mutate({
                        id: project.id,
                        data: { ...project, status: newStatus }
                      });
                    }}
                  >
                    <TrendingUp className="h-4 w-4 mr-1" />
                    {project.status === 'planning' ? 'Activar Proyecto' : 'Cambiar a Planificación'}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
          </div>

          {projects.length === 0 && (
            <Card className="text-center py-12">
              <CardContent>
                <Droplets className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-600 mb-2">No hay proyectos de agua</h3>
                <p className="text-gray-500 mb-4">
                  Comienza creando tu primer proyecto de agua para {getProviderName()}
                </p>
                <Button onClick={() => setIsCreateModalOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Crear Primer Proyecto
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="archived">
          {/* Archived Projects Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {archivedProjects.map((project: WaterProject) => (
              <Card key={project.id} className="group hover:shadow-xl transition-all duration-300 border border-gray-300 bg-gradient-to-br from-gray-50 to-gray-100 opacity-90">
                {/* Header with Provider and Archived Badge */}
                <div className="bg-gradient-to-r from-gray-600 to-gray-700 text-white px-4 py-3 rounded-t-lg">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Archive className="h-5 w-5" />
                      <span className="font-medium text-sm">Archivado</span>
                    </div>
                    <Badge className="bg-gray-500 text-white text-xs font-medium">
                      {project.status === 'active' ? 'Activo' : 
                       project.status === 'planning' ? 'Planificación' :
                       project.status === 'completed' ? 'Completado' : 
                       project.status === 'suspended' ? 'Suspendido' : project.status}
                    </Badge>
                  </div>
                </div>

                <CardContent className="p-6 space-y-4">
                  {/* Title */}
                  <div className="space-y-3">
                    <h3 className="font-bold text-lg text-gray-700 leading-tight">
                      {project.name}
                    </h3>
                    <p className="text-sm text-gray-600 line-clamp-2">{project.description}</p>
                  </div>
                  
                  {/* Restore Button */}
                  <div className="flex justify-end space-x-2 pt-4 border-t">
                    <Button 
                      size="sm" 
                      variant="outline"
                      className="border-green-200 text-green-600 hover:text-green-700 hover:bg-green-50"
                      onClick={() => {
                        restoreProjectMutation.mutate(project.id);
                      }}
                      title="Restaurar proyecto"
                    >
                      <ArchiveRestore className="h-4 w-4 mr-2" />
                      Restaurar
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {archivedProjects.length === 0 && (
            <Card className="text-center py-12">
              <CardContent>
                <Archive className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-600 mb-2">No hay proyectos archivados</h3>
                <p className="text-gray-500">
                  Los proyectos archivados aparecerán aquí
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Dashboards de Google Sheets - Sección COMPLETA con Análisis Dinámico */}
      {importedDataCharts.length > 0 && (
        <div className="space-y-6 mt-8">
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm">
            {/* Header con botón para expandir/colapsar */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <div 
                className="flex items-center space-x-3 cursor-pointer hover:opacity-80"
                onClick={() => setSyncSectionExpanded(!syncSectionExpanded)}
              >
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Dashboards de Google Sheets ({importedDataCharts.length})
                </h3>
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-gray-500">
                    {syncSectionExpanded ? 'Ocultar' : 'Mostrar'}
                  </span>
                  <i className={`fas ${syncSectionExpanded ? 'fa-chevron-up' : 'fa-chevron-down'} text-gray-400`}></i>
                </div>
              </div>
              
              {/* Botón de Importar Principal */}
              <Button 
                size="sm" 
                onClick={(e) => {
                  e.stopPropagation();
                  handleImportData();
                }}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <i className="fas fa-file-import mr-2"></i>
                Importar Google Sheets
              </Button>
            </div>

            {/* Contenido colapsable */}
            {syncSectionExpanded && (
              <div className="p-4 space-y-8">
                {/* Dashboards individuales */}
                {importedDataCharts.map((chart: any, index: number) => {
                  const rawData = typeof chart.rawData === 'string' ? JSON.parse(chart.rawData) : chart.rawData;
                  const columns = rawData && Array.isArray(rawData) && rawData.length > 0 
                    ? Object.keys(rawData[0]) 
                    : [];
                  const activeColsForChart = activeColumns[chart.id] || {};
                  const activatedCount = Object.values(activeColsForChart).filter(Boolean).length;

                  return (
                    <div key={chart.id} className="space-y-6 border-b border-gray-200 pb-8 last:border-b-0 last:pb-0">
                      {/* Dashboard Principal */}
                      <div className="relative">
                        {/* Controles de edición y eliminación */}
                        <div className="absolute top-4 right-4 z-10">
                          {editingTitle === String(chart?.id || '') ? (
                            <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg p-2 shadow-sm">
                              <Input
                                value={newTitle}
                                onChange={(e) => setNewTitle(e.target.value)}
                                className="w-48 h-8 text-sm"
                                placeholder="Nuevo título"
                              />
                              <Button 
                                size="sm" 
                                onClick={() => handleSaveTitle(chart.id)}
                                disabled={updateTitleMutation.isPending}
                                className="h-8 px-2"
                              >
                                <i className="fas fa-check text-xs"></i>
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline" 
                                onClick={handleCancelEdit}
                                className="h-8 px-2"
                              >
                                <i className="fas fa-times text-xs"></i>
                              </Button>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2 bg-white/90 backdrop-blur-sm border border-gray-200 rounded-lg p-3 shadow-sm">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                onClick={() => chart.id && handleEditTitle(String(chart.id), chart.title)}
                                className="bg-white border-gray-200 h-8 px-3 whitespace-nowrap text-xs"
                              >
                                <i className="fas fa-edit text-xs mr-1"></i>
                                Editar
                              </Button>
                              
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button 
                                    size="sm" 
                                    variant="outline" 
                                    className="bg-red-50 border-red-200 text-red-600 hover:bg-red-100 h-8 px-3 whitespace-nowrap text-xs"
                                  >
                                    <i className="fas fa-trash text-xs mr-1"></i>
                                    Eliminar
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>¿Eliminar Dashboard?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Esta acción eliminará permanentemente el dashboard "{chart.title}" y todos sus datos asociados. 
                                      Esta acción no se puede deshacer.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                    <AlertDialogAction 
                                      onClick={() => handleDeleteDashboard(chart.id)}
                                      className="bg-red-600 hover:bg-red-700"
                                    >
                                      Eliminar Dashboard
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                              
                              <div className="col-span-1">
                                <select 
                                  className="w-full h-8 px-2 text-xs border border-gray-200 rounded bg-white"
                                  value={chartTypes[chart.id] || 'bar'}
                                  onChange={(e) => {
                                    const newChartType = e.target.value as 'bar' | 'line' | 'pie' | 'doughnut' | 'map';
                                    handleChartTypeChange(chart.id, newChartType);
                                  }}
                                >
                                  <option value="bar">Barras</option>
                                  <option value="line">Ondas</option>
                                  <option value="pie">Pastel</option>
                                  <option value="doughnut">Donut</option>
                                  <option value="map">Mapa RD</option>
                                </select>
                                
                                {chartTypes[chart.id] === 'map' && (
                                  <select 
                                    className="w-full h-6 px-2 text-xs border border-gray-200 rounded bg-blue-50 mt-1"
                                    value={mapTypes[chart.id] || 'cluster'}
                                    onChange={(e) => {
                                      const newMapType = e.target.value as 'heat' | 'cluster' | 'coverage' | 'density';
                                      handleMapTypeChange(chart.id, newMapType);
                                    }}
                                  >
                                    <option value="cluster">Agrupado</option>
                                    <option value="heat">Calor</option>
                                    <option value="coverage">Cobertura</option>
                                    <option value="density">Densidad</option>
                                  </select>
                                )}
                              </div>
                              
                              <Button 
                                size="sm" 
                                variant="outline" 
                                onClick={handleImportData}
                                className="bg-blue-50 border-blue-200 text-blue-600 hover:bg-blue-100 h-8 px-3 whitespace-nowrap text-xs"
                              >
                                <i className="fas fa-file-import text-xs mr-1"></i>
                                Importar
                              </Button>
                            </div>
                          )}
                        </div>
                        
                        {chartTypes[chart.id] === 'map' ? (
                          <MapChart
                            title={editingTitle === String(chart?.id || '') ? "Editando título..." : chart.title}
                            subtitle={`Mapa de República Dominicana - Importado ${new Date(chart.importedAt).toLocaleString('es-ES')}`}
                            data={chart.data?.datasets?.[0]?.data || []}
                            height="h-96"
                            mapType={mapTypes[chart.id] || 'cluster'}
                            onExport={() => console.log(`Exportando mapa ${chart.title}...`)}
                          />
                        ) : (
                          <ChartContainer
                            title={editingTitle === String(chart?.id || '') ? "Editando título..." : chart.title}
                            subtitle={`Importado ${new Date(chart.importedAt).toLocaleString('es-ES')}`}
                            chartType={chartTypes[chart.id] as 'bar' | 'line' | 'pie' | 'doughnut' || 'bar'}
                            data={chart.data}
                            height="h-96"
                            allowTypeChange={false}
                            onExport={() => console.log(`Exportando ${chart.title}...`)}
                          />
                        )}
                      </div>

                      {/* Análisis Dinámico de Datos - Switch Toggles */}
                      {columns.length > 0 && (
                        <Card className="border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50">
                          <CardHeader>
                            <div className="flex items-center justify-between">
                              <CardTitle className="text-base flex items-center gap-2">
                                <BarChart3 className="h-5 w-5 text-orange-600" />
                                Análisis Dinámico de Datos
                              </CardTitle>
                              <Badge variant="outline" className="bg-white">
                                {columns.length} columnas disponibles
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-600 mt-2">
                              Activa las columnas que deseas analizar. Se generarán tablas y gráficos automáticamente.
                            </p>
                          </CardHeader>
                          <CardContent>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                              {columns.map((column: string, colIdx: number) => (
                                <div 
                                  key={colIdx} 
                                  className="flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-200 hover:border-orange-300 transition-colors"
                                >
                                  <div className="flex items-center gap-3">
                                    <Switch
                                      checked={activeColsForChart[column] || false}
                                      onCheckedChange={() => handleToggleColumn(chart.id, column)}
                                      data-testid={`toggle-column-${column}`}
                                    />
                                    <div 
                                      className="cursor-pointer flex-1"
                                      onClick={() => handleToggleColumn(chart.id, column)}
                                    >
                                      <p className="font-medium text-sm">{column}</p>
                                      <p className="text-xs text-gray-500">
                                        {activeColsForChart[column] ? 'Activado' : 'Desactivado'}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                            
                            {activatedCount > 0 && (
                              <div className="mt-4 p-3 bg-blue-100 border border-blue-300 rounded-lg">
                                <p className="text-sm text-blue-900">
                                  <strong>{activatedCount}</strong> columna(s) activada(s). 
                                  Las tablas se generarán automáticamente basadas en las conexiones entre los datos.
                                </p>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      )}

                      {/* Generated Dynamic Table - ONE COMBINED TABLE */}
                      {generatedTables[chart.id] && generatedTables[chart.id].length > 0 && (
                        <div className="space-y-4">
                          {generatedTables[chart.id].map((table, tableIdx) => (
                            <Card key={tableIdx} className="border-green-200 bg-white">
                              <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                                    <CardTitle className="text-base">
                                      Tabla Interactiva - {table.columns.length} columna(s) seleccionada(s)
                                    </CardTitle>
                                  </div>
                                  <div className="text-sm text-gray-600">
                                    {table.data.length} filas
                                  </div>
                                </div>
                                <p className="text-xs text-gray-600 mt-1">
                                  Datos filtrados por las columnas activadas
                                </p>
                              </CardHeader>
                              <CardContent className="pt-4">
                                <div className="overflow-x-auto max-h-96 overflow-y-auto border rounded-lg">
                                  <Table>
                                    <TableHeader className="sticky top-0 bg-green-100 z-10">
                                      <TableRow>
                                        <TableHead className="bg-green-100 border-r font-semibold text-green-900">
                                          #
                                        </TableHead>
                                        {table.columns.map((col: string, colIdx: number) => (
                                          <TableHead key={colIdx} className="bg-green-100 font-semibold text-green-900">
                                            {col}
                                          </TableHead>
                                        ))}
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {Array.isArray(table.data) && table.data.map((row: any, rowIdx: number) => (
                                        <TableRow key={rowIdx} className="hover:bg-green-50 transition-colors">
                                          <TableCell className="border-r bg-gray-50 font-medium text-gray-600">
                                            {rowIdx + 1}
                                          </TableCell>
                                          {table.columns.map((col: string, colIdx: number) => (
                                            <TableCell key={colIdx} className="text-sm">
                                              {row[col] !== undefined && row[col] !== null ? String(row[col]) : '-'}
                                            </TableCell>
                                          ))}
                                        </TableRow>
                                      ))}
                                    </TableBody>
                                  </Table>
                                </div>
                              </CardContent>
                            </Card>
                          ))}

                          {/* Generated Charts based on active columns */}
                          {(() => {
                            const table = generatedTables[chart.id][0];
                            if (!table || table.columns.length === 0) return null;

                            return (
                              <div className="space-y-4">
                                <div className="flex items-center gap-2 pt-4">
                                  <BarChart3 className="h-5 w-5 text-purple-600" />
                                  <h4 className="text-base font-semibold text-gray-900">
                                    Gráficos Generados ({table.columns.length})
                                  </h4>
                                </div>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  {table.columns.map((column: string, colIdx: number) => {
                                    const frequency: Record<string, number> = {};
                                    table.data.forEach((row: any) => {
                                      const value = String(row[column] || 'Sin datos');
                                      frequency[value] = (frequency[value] || 0) + 1;
                                    });

                                    const sortedEntries = Object.entries(frequency)
                                      .sort((a, b) => b[1] - a[1])
                                      .slice(0, 10);

                                    const chartData = {
                                      labels: sortedEntries.map(([label]) => label),
                                      datasets: [{
                                        label: column,
                                        data: sortedEntries.map(([, count]) => count),
                                        backgroundColor: [
                                          'rgba(34, 197, 94, 0.8)',
                                          'rgba(59, 130, 246, 0.8)',
                                          'rgba(245, 158, 11, 0.8)',
                                          'rgba(239, 68, 68, 0.8)',
                                          'rgba(139, 92, 246, 0.8)',
                                          'rgba(236, 72, 153, 0.8)',
                                          'rgba(20, 184, 166, 0.8)',
                                          'rgba(251, 146, 60, 0.8)',
                                          'rgba(99, 102, 241, 0.8)',
                                          'rgba(16, 185, 129, 0.8)'
                                        ],
                                        borderColor: 'rgb(34, 197, 94)',
                                        borderWidth: 2
                                      }]
                                    };

                                    const chartKey = `${chart.id}-${column}`;
                                    const currentChartType = dynamicChartTypes[chartKey] || 'bar';

                                    return (
                                      <Card key={colIdx} className="border-blue-200 relative">
                                        <CardHeader className="pb-3">
                                          {/* Controles encima del gráfico */}
                                          <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-200">
                                            <CardTitle className="text-sm flex items-center gap-2">
                                              <BarChart3 className="h-4 w-4 text-blue-600" />
                                              {column}
                                            </CardTitle>
                                            
                                            {/* Selector de Tipo de Gráfico - ARRIBA DEL GRÁFICO */}
                                            <Select
                                              value={currentChartType}
                                              onValueChange={(value) => handleDynamicChartTypeChange(chartKey, value as 'bar' | 'line' | 'pie' | 'doughnut')}
                                            >
                                              <SelectTrigger className="w-[140px] h-8 text-xs border-blue-300 bg-blue-50 hover:bg-blue-100">
                                                <SelectValue />
                                              </SelectTrigger>
                                              <SelectContent>
                                                <SelectItem value="bar">
                                                  <div className="flex items-center gap-2">
                                                    <BarChart3 className="h-4 w-4" />
                                                    Barras
                                                  </div>
                                                </SelectItem>
                                                <SelectItem value="line">
                                                  <div className="flex items-center gap-2">
                                                    <TrendingUp className="h-4 w-4" />
                                                    Línea
                                                  </div>
                                                </SelectItem>
                                                <SelectItem value="pie">
                                                  <div className="flex items-center gap-2">
                                                    <PieChart className="h-4 w-4" />
                                                    Pie
                                                  </div>
                                                </SelectItem>
                                                <SelectItem value="doughnut">
                                                  <div className="flex items-center gap-2">
                                                    <PieChart className="h-4 w-4" />
                                                    Doughnut
                                                  </div>
                                                </SelectItem>
                                              </SelectContent>
                                            </Select>
                                          </div>
                                          <p className="text-xs text-gray-600">Top 10 valores más frecuentes</p>
                                        </CardHeader>
                                        <CardContent>
                                          <ChartContainer
                                            title=""
                                            subtitle=""
                                            chartType={currentChartType}
                                            data={chartData}
                                            height="h-64"
                                            allowTypeChange={false}
                                            onExport={() => {}}
                                          />
                                        </CardContent>
                                      </Card>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Project Details Modal */}
      <Dialog open={isDetailsModalOpen} onOpenChange={setIsDetailsModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" aria-describedby="project-details-description">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              {selectedProject?.name}
              <Badge variant="secondary" className="bg-blue-100 text-blue-800 border-blue-200">
                {serviceProviders.find(sp => sp.id === selectedProject?.serviceProviderId)?.name || getProviderName()}
              </Badge>
            </DialogTitle>
            <p id="project-details-description" className="text-sm text-muted-foreground">
              Detalles del proyecto de agua potable
            </p>
          </DialogHeader>
          {selectedProject && (
            <div className="space-y-6">
              {/* Project Overview */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-2 mb-2">
                      <Target className="h-5 w-5 text-blue-600" />
                      <span className="font-semibold">Estado</span>
                    </div>
                    <Badge className={getStatusColor(selectedProject.status)}>
                      {selectedProject.status === 'active' ? 'Activo' : 
                       selectedProject.status === 'planning' ? 'Planificación' :
                       selectedProject.status === 'completed' ? 'Completado' : 
                       selectedProject.status === 'suspended' ? 'Suspendido' : selectedProject.status}
                    </Badge>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-2 mb-2">
                      <DollarSign className="h-5 w-5 text-green-600" />
                      <span className="font-semibold">Presupuesto</span>
                    </div>
                    <p className="text-xl font-bold text-green-600">
                      {formatCurrency(selectedProject.initialBudget || 0)}
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-2 mb-2">
                      <TrendingUp className="h-5 w-5 text-purple-600" />
                      <span className="font-semibold">Progreso</span>
                    </div>
                    <p className="text-xl font-bold text-purple-600">
                      {calculateProgress(selectedProject)}%
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Description and Objectives */}
              <div className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Descripción</h4>
                  <p className="text-gray-700">{selectedProject.description}</p>
                </div>
                
                {selectedProject.objectives && (
                  <div>
                    <h4 className="font-semibold mb-2">Objetivos</h4>
                    <p className="text-gray-700">{selectedProject.objectives}</p>
                  </div>
                )}
              </div>

              {/* Timeline */}
              {selectedProject.startDate && (
                <div>
                  <h4 className="font-semibold mb-3">Cronograma</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex items-center space-x-3">
                      <Calendar className="h-5 w-5 text-blue-600" />
                      <div>
                        <p className="text-sm text-gray-600">Fecha de Inicio</p>
                        <p className="font-semibold">{new Date(selectedProject.startDate).toLocaleDateString('es-ES')}</p>
                      </div>
                    </div>
                    
                    {selectedProject.endDate && (
                      <div className="flex items-center space-x-3">
                        <Calendar className="h-5 w-5 text-red-600" />
                        <div>
                          <p className="text-sm text-gray-600">Fecha de Finalización</p>
                          <p className="font-semibold">{new Date(selectedProject.endDate).toLocaleDateString('es-ES')}</p>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {selectedProject.estimatedDuration && (
                    <div className="mt-3">
                      <p className="text-sm text-gray-600">Duración Estimada: <span className="font-semibold">{selectedProject.estimatedDuration} días</span></p>
                    </div>
                  )}
                </div>
              )}

              {/* Indicators Section */}
              <div>
                <h4 className="font-semibold mb-3 flex items-center">
                  <Target className="h-5 w-5 mr-2 text-blue-600" />
                  Indicadores Activos
                  {selectedProjectIndicators && selectedProjectIndicators.length > 0 && (
                    <span className="ml-2 text-sm text-gray-600">({selectedProjectIndicators.length})</span>
                  )}
                </h4>
                
                {isLoadingIndicators ? (
                  <div className="p-4 bg-gray-50 rounded-lg text-center text-gray-600">
                    Cargando indicadores...
                  </div>
                ) : selectedProjectIndicators && selectedProjectIndicators.length > 0 ? (
                  <div className="space-y-2">
                    {selectedProjectIndicators.map((indicator: any) => {
                      const progress = indicator.targetValue 
                        ? Math.round((parseFloat(indicator.currentValue || '0') / parseFloat(indicator.targetValue || '1')) * 100)
                        : 0;
                      
                      return (
                        <div 
                          key={indicator.id} 
                          className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                          data-testid={`indicator-item-${indicator.id}`}
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <p className="font-medium text-gray-900">{indicator.name}</p>
                              <Badge variant="outline" className="text-xs">
                                {indicator.code}
                              </Badge>
                              <Badge 
                                variant="secondary" 
                                className="text-xs"
                              >
                                {indicator.dataType === 'validation' ? 'Validación' : 'Cuantitativo'}
                              </Badge>
                            </div>
                            {indicator.description && (
                              <p className="text-sm text-gray-600 mt-1">{indicator.description}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-3 ml-4">
                            <div className="text-right min-w-[100px]">
                              <p className="text-xs text-gray-500">Progreso</p>
                              <p className={`text-2xl font-bold ${
                                progress >= 100 ? 'text-green-600' :
                                progress >= 75 ? 'text-blue-600' :
                                progress >= 50 ? 'text-yellow-600' :
                                'text-orange-600'
                              }`}>
                                {progress}%
                              </p>
                            </div>
                            <div className="text-right min-w-[120px]">
                              <p className="text-xs text-gray-500">Actual / Meta</p>
                              <p className="text-sm font-semibold text-gray-700">
                                {formatNumber(indicator.currentValue || '0')} / {formatNumber(indicator.targetValue || '0')} {indicator.unit}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-4 bg-gray-50 rounded-lg text-center text-gray-600">
                    Este proyecto no tiene indicadores configurados todavía.
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex space-x-2 pt-4 border-t">
                <Button 
                  className="flex-1"
                  onClick={() => {
                    setIsIndicatorsModalOpen(true);
                    setIsDetailsModalOpen(false);
                  }}
                >
                  <BarChart3 className="h-4 w-4 mr-2" />
                  Ver Indicadores
                </Button>
                <Button 
                  variant="outline" 
                  className="flex-1"
                  onClick={() => {
                    setSelectedProject(selectedProject);
                    setIsTeamModalOpen(true);
                  }}
                >
                  <Users className="h-4 w-4 mr-2" />
                  Gestionar Equipo
                </Button>
                <Button 
                  variant="outline" 
                  className="flex-1"
                  onClick={() => {
                    setIsBudgetModalOpen(true);
                    setIsDetailsModalOpen(false);
                  }}
                >
                  <DollarSign className="h-4 w-4 mr-2" />
                  Ver Presupuesto
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Project Modal with Tabs */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Proyecto: {editingProject?.name}</DialogTitle>
          </DialogHeader>
          
          <Tabs defaultValue="general" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="general">
                <Edit className="h-4 w-4 mr-2" />
                General
              </TabsTrigger>
              <TabsTrigger value="indicators">
                <Target className="h-4 w-4 mr-2" />
                Indicadores
              </TabsTrigger>
              <TabsTrigger value="finances">
                <DollarSign className="h-4 w-4 mr-2" />
                Finanzas
              </TabsTrigger>
              <TabsTrigger value="import">
                <Upload className="h-4 w-4 mr-2" />
                Importar CSV
              </TabsTrigger>
            </TabsList>

            {/* General Tab */}
            <TabsContent value="general" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Metadatos del Proyecto</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="edit-name">Nombre del Proyecto</Label>
                      <Input
                        id="edit-name"
                        value={editFormData.name || ''}
                        onChange={(e) => setEditFormData({...editFormData, name: e.target.value})}
                        placeholder="Nombre del proyecto"
                        data-testid="input-edit-name"
                      />
                    </div>
                    <div>
                      <Label htmlFor="edit-priority">Prioridad</Label>
                      <Select value={editFormData.priority} onValueChange={(value) => setEditFormData({...editFormData, priority: value})}>
                        <SelectTrigger data-testid="select-edit-priority">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Baja</SelectItem>
                          <SelectItem value="medium">Media</SelectItem>
                          <SelectItem value="high">Alta</SelectItem>
                          <SelectItem value="critical">Crítica</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="edit-leader">Líder del Proyecto</Label>
                      <Select 
                        value={editFormData.administratorId?.toString() || 'unassigned'} 
                        onValueChange={(value) => setEditFormData({...editFormData, administratorId: value === 'unassigned' ? '' : value})}
                      >
                        <SelectTrigger data-testid="select-edit-leader">
                          <SelectValue placeholder="Seleccionar líder" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unassigned">Sin asignar</SelectItem>
                          {serviceProviderUsers.map((user: any) => (
                            <SelectItem key={user.id} value={user.id.toString()}>
                              {user.firstName} {user.lastName} ({user.username})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="edit-status">Estado</Label>
                      <Select value={editFormData.status} onValueChange={(value) => setEditFormData({...editFormData, status: value})}>
                        <SelectTrigger data-testid="select-edit-status">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="planning">Planificación</SelectItem>
                          <SelectItem value="active">Activo</SelectItem>
                          <SelectItem value="completed">Completado</SelectItem>
                          <SelectItem value="suspended">Suspendido</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="edit-description">Descripción</Label>
                    <Textarea
                      id="edit-description"
                      value={editFormData.description || ''}
                      onChange={(e) => setEditFormData({...editFormData, description: e.target.value})}
                      placeholder="Descripción detallada del proyecto"
                      rows={3}
                    />
                  </div>

                  <div>
                    <Label htmlFor="edit-objectives">Objetivos</Label>
                    <Textarea
                      id="edit-objectives"
                      value={editFormData.objectives || ''}
                      onChange={(e) => setEditFormData({...editFormData, objectives: e.target.value})}
                      placeholder="Objetivos específicos del proyecto"
                      rows={3}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="edit-start-date">Fecha de Inicio</Label>
                      <Input
                        id="edit-start-date"
                        type="date"
                        value={editFormData.startDate || ''}
                        onChange={(e) => setEditFormData({...editFormData, startDate: e.target.value})}
                      />
                    </div>
                    <div>
                      <Label htmlFor="edit-end-date">Fecha de Fin</Label>
                      <Input
                        id="edit-end-date"
                        type="date"
                        value={editFormData.endDate || ''}
                        onChange={(e) => setEditFormData({...editFormData, endDate: e.target.value})}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="edit-budget">Presupuesto Inicial</Label>
                      <Input
                        id="edit-budget"
                        type="number"
                        value={editFormData.initialBudget || ''}
                        onChange={(e) => setEditFormData({...editFormData, initialBudget: e.target.value})}
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <Label htmlFor="edit-duration">Duración Estimada (días)</Label>
                      <Input
                        id="edit-duration"
                        type="number"
                        value={editFormData.estimatedDuration || ''}
                        readOnly
                        disabled
                        className="bg-gray-100 cursor-not-allowed"
                        placeholder="Se calcula automáticamente"
                      />
                      <p className="text-xs text-gray-500 mt-1">Se calcula automáticamente según las fechas</p>
                    </div>
                  </div>

                  {/* Location(s) Section - Edit Modal */}
                  <div className="border-t pt-4 mt-4">
                    <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                      <MapPin className="h-5 w-5" />
                      Ubicación(es) del Proyecto
                    </h3>
                    
                    {/* Location Search */}
                    <div className="space-y-3 mb-4">
                      <Label>Buscar Ubicación</Label>
                      <div className="flex gap-2">
                        <Input
                          placeholder="Buscar por dirección o pegar enlace de Google Maps"
                          value={editLocationSearch}
                          onChange={(e) => setEditLocationSearch(e.target.value)}
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              searchEditLocation();
                            }
                          }}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={searchEditLocation}
                          disabled={isSearchingEditLocation}
                        >
                          <Search className="h-4 w-4 mr-2" />
                          {isSearchingEditLocation ? "Buscando..." : "Buscar"}
                        </Button>
                      </div>
                    </div>

                    {/* Interactive Map */}
                    <div className="mb-4">
                      <Label className="mb-2 block">Mapa Interactivo (haz clic para seleccionar ubicación)</Label>
                      <div 
                        ref={editMapRef} 
                        className="w-full h-[400px] rounded-lg border border-gray-300"
                        style={{ zIndex: 1 }}
                      />
                      <p className="text-xs text-gray-500 mt-2">
                        Haz clic en el mapa para seleccionar una ubicación o usa la búsqueda arriba
                      </p>
                    </div>

                    {/* Manual Location Input */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
                      <div>
                        <Label>Dirección</Label>
                        <Input
                          placeholder="Dirección completa"
                          value={editTempLocation.address}
                          onChange={(e) => setEditTempLocation(prev => ({ ...prev, address: e.target.value }))}
                        />
                      </div>
                      <div>
                        <Label>Latitud</Label>
                        <Input
                          type="number"
                          step="any"
                          placeholder="18.4861"
                          value={editTempLocation.lat}
                          onChange={(e) => setEditTempLocation(prev => ({ ...prev, lat: e.target.value }))}
                        />
                      </div>
                      <div>
                        <Label>Longitud</Label>
                        <Input
                          type="number"
                          step="any"
                          placeholder="-69.9312"
                          value={editTempLocation.lng}
                          onChange={(e) => setEditTempLocation(prev => ({ ...prev, lng: e.target.value }))}
                        />
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="secondary"
                      onClick={addEditLocation}
                      className="w-full mb-3"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Agregar Ubicación
                    </Button>

                    {/* Added Locations List */}
                    {editFormData.locations && editFormData.locations.length > 0 && (
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Ubicaciones Agregadas:</Label>
                        {editFormData.locations.map((loc: any, index: number) => (
                          <div key={index} className="flex items-start gap-2 p-3 bg-gray-50 rounded-lg border">
                            <MapPin className="h-4 w-4 text-blue-600 mt-1 flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate">{loc.address}</p>
                              <p className="text-xs text-gray-500">
                                Lat: {loc.lat.toFixed(6)}, Lng: {loc.lng.toFixed(6)}
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeEditLocation(index)}
                              className="flex-shrink-0"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end space-x-2 mt-4">
                    <Button variant="outline" onClick={() => setIsEditModalOpen(false)}>Cancelar</Button>
                    <Button 
                      onClick={() => {
                        if (editingProject) {
                          // Calcular automáticamente la duración estimada basándose en las fechas
                          const calculatedDuration = editFormData.startDate && editFormData.endDate 
                            ? Math.ceil((new Date(editFormData.endDate).getTime() - new Date(editFormData.startDate).getTime()) / (1000 * 60 * 60 * 24))
                            : null;
                          
                          const updateData: any = {
                            ...editFormData,
                            initialBudget: parseFloat(editFormData.initialBudget) || 0,
                            estimatedDuration: calculatedDuration,
                            startDate: editFormData.startDate ? new Date(editFormData.startDate) : null,
                            endDate: editFormData.endDate ? new Date(editFormData.endDate) : null,
                            administratorId: editFormData.administratorId ? parseInt(editFormData.administratorId) : null,
                            status: editFormData.status,
                          };
                          
                          // Only include locations if there are new locations to add
                          if (editFormData.locations && editFormData.locations.length > 0) {
                            updateData.locations = editFormData.locations;
                          }
                          console.log('Updating project with data:', updateData);
                          console.log('Locations being sent:', updateData.locations);
                          updateProjectMutation.mutate({ id: editingProject.id, data: updateData });
                        }
                      }}
                      disabled={updateProjectMutation.isPending}
                      data-testid="button-save-edit"
                    >
                      {updateProjectMutation.isPending ? "Guardando..." : "Guardar Cambios"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Indicators Tab */}
            <TabsContent value="indicators" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Indicadores del Proyecto</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <h4 className="font-semibold text-lg">Indicadores Base</h4>
                    
                    {/* Financial Execution Indicator */}
                    <div className="border rounded-lg p-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <h5 className="font-medium">Ejecución Financiera</h5>
                          <p className="text-sm text-gray-600">Seguimiento automático del gasto ejecutado vs presupuesto</p>
                        </div>
                        <Badge variant="outline">Automático</Badge>
                      </div>
                      <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <p className="text-gray-600">Ejecutado</p>
                          <p className="font-semibold text-green-600">{formatCurrency(editingProject?.totalExpenses || 0)}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Restante</p>
                          <p className="font-semibold">{formatCurrency(editingProject?.currentBudget || 0)}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">% Ejecución</p>
                          <p className="font-semibold text-blue-600">
                            {editingProject?.initialBudget ? 
                              Math.round((parseFloat(editingProject.totalExpenses || '0') / parseFloat(editingProject.initialBudget || '1')) * 100) 
                              : 0}%
                          </p>
                        </div>
                      </div>
                      <Progress value={
                        editingProject?.initialBudget ? 
                          Math.round((parseFloat(editingProject.totalExpenses || '0') / parseFloat(editingProject.initialBudget || '1')) * 100) 
                          : 0
                      } className="mt-2" />
                    </div>

                    {/* Time Progress Indicator */}
                    <div className="border rounded-lg p-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <h5 className="font-medium">Progreso Temporal (Timekeeper)</h5>
                          <p className="text-sm text-gray-600">Tiempo transcurrido vs duración planificada</p>
                        </div>
                        <Badge variant="outline">Automático</Badge>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-gray-600">Tiempo Transcurrido</p>
                          <p className="font-semibold">{editingProject ? calculateProgress(editingProject) : 0}%</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Estado</p>
                          <p className="font-semibold text-blue-600">En Progreso</p>
                        </div>
                      </div>
                      <Progress value={editingProject ? calculateProgress(editingProject) : 0} className="mt-2" />
                    </div>
                  </div>

                  {/* Custom Indicators Section */}
                  {projectIndicators.length > 0 && (
                    <div className="space-y-4">
                      <h4 className="font-semibold text-lg">Indicadores Personalizados</h4>
                      {projectIndicators.map((indicator: any) => (
                        <div key={indicator.id} className="border rounded-lg p-4 bg-blue-50">
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <div className="flex items-center space-x-2">
                                <h5 className="font-medium">{indicator.name}</h5>
                                <Badge variant="secondary">{indicator.code}</Badge>
                              </div>
                              <p className="text-sm text-gray-600 mt-1">{indicator.description}</p>
                            </div>
                            <div className="flex items-center space-x-2">
                              <Badge variant="outline">{indicator.type}</Badge>
                              <Button
                                variant="ghost"
                                size="sm"
                                data-testid={`button-update-indicator-${indicator.id}`}
                                onClick={() => {
                                  setEditingIndicator(indicator);
                                  setEditIndicatorData({
                                    currentValue: indicator.currentValue || "0"
                                  });
                                  setIsEditIndicatorModalOpen(true);
                                }}
                                className="h-8 w-8 p-0 text-blue-600 hover:text-blue-800 hover:bg-blue-50"
                                title="Actualizar valor"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                data-testid={`button-delete-indicator-${indicator.id}`}
                                onClick={() => {
                                  if (editingProject) {
                                    deleteIndicatorMutation.mutate({ 
                                      projectId: editingProject.id, 
                                      indicatorId: indicator.id 
                                    });
                                  }
                                }}
                                disabled={deleteIndicatorMutation.isPending}
                                className="h-8 w-8 p-0 text-red-600 hover:text-red-800 hover:bg-red-50"
                                title="Eliminar indicador"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                          <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div>
                              <p className="text-gray-600">Valor Actual</p>
                              <p className="font-semibold text-blue-600">
                                {formatNumber(indicator.currentValue || '0')} {indicator.unit}
                              </p>
                            </div>
                            <div>
                              <p className="text-gray-600">Meta</p>
                              <p className="font-semibold">
                                {formatNumber(indicator.targetValue || '0')} {indicator.unit}
                              </p>
                            </div>
                            <div>
                              <p className="text-gray-600">Progreso</p>
                              <p className="font-semibold text-green-600">
                                {indicator.targetValue ? 
                                  Math.round((parseFloat(indicator.currentValue || '0') / parseFloat(indicator.targetValue || '1')) * 100) 
                                  : 0}%
                              </p>
                            </div>
                            <div>
                              <p className="text-gray-600">Frecuencia</p>
                              <p className="font-semibold capitalize">{indicator.measurementFrequency || 'N/A'}</p>
                            </div>
                          </div>
                          <Progress 
                            value={
                              indicator.targetValue ? 
                                Math.min(100, (parseFloat(indicator.currentValue || '0') / parseFloat(indicator.targetValue || '1')) * 100) 
                                : 0
                            } 
                            className="mt-3" 
                          />
                          <div className="flex justify-between items-center mt-2 text-xs text-gray-500">
                            <span>Creado: {new Date(indicator.createdAt).toLocaleDateString()}</span>
                            <span className={`px-2 py-1 rounded-full text-xs ${
                              indicator.validationStatus === 'approved' ? 'bg-green-100 text-green-800' :
                              indicator.validationStatus === 'rejected' ? 'bg-red-100 text-red-800' :
                              'bg-yellow-100 text-yellow-800'
                            }`}>
                              {indicator.validationStatus === 'pending' ? 'Pendiente' :
                               indicator.validationStatus === 'approved' ? 'Aprobado' : 'Rechazado'}
                            </span>
                          </div>
                          
                          {/* Show validation statements if this is a validation indicator */}
                          {indicator.dataType === 'validation' && (
                            <div className="mt-4 pt-4 border-t border-blue-200">
                              <h6 className="font-medium text-sm mb-3">Enunciados de Validación</h6>
                              <ValidationStatementsView indicatorId={indicator.id} />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-6">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">Crear Indicador Personalizado</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div>
                            <Label htmlFor="indicator-name">Nombre del Indicador</Label>
                            <Input
                              id="indicator-name"
                              value={newIndicator.name}
                              onChange={(e) => setNewIndicator({...newIndicator, name: e.target.value})}
                              placeholder="Ej: Conexiones de agua realizadas"
                            />
                          </div>
                          <div>
                            <Label htmlFor="indicator-datatype">Tipo de Indicador</Label>
                            <Select value={newIndicator.dataType} onValueChange={(value) => setNewIndicator({...newIndicator, dataType: value})}>
                              <SelectTrigger>
                                <SelectValue placeholder="Seleccionar tipo" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="validation">Validación (Lista de verificación)</SelectItem>
                                <SelectItem value="quantitative">Cuantitativo (Valores numéricos)</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label htmlFor="indicator-unit">Unidad de Medida</Label>
                            <Input
                              id="indicator-unit"
                              value={newIndicator.unit}
                              onChange={(e) => setNewIndicator({...newIndicator, unit: e.target.value})}
                              placeholder={newIndicator.dataType === 'validation' ? "Ej: tareas, requisitos" : "Ej: conexiones, metros, personas"}
                              disabled={newIndicator.dataType === 'validation'}
                            />
                          </div>
                        </div>

                        <div>
                          <Label htmlFor="indicator-description">Descripción</Label>
                          <Textarea
                            id="indicator-description"
                            value={newIndicator.description}
                            onChange={(e) => setNewIndicator({...newIndicator, description: e.target.value})}
                            placeholder="Descripción detallada del indicador"
                            rows={2}
                          />
                        </div>

                        {/* Campos condicionales según el tipo de indicador */}
                        {newIndicator.dataType === 'quantitative' ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <Label htmlFor="indicator-target">Meta/Objetivo</Label>
                              <Input
                                id="indicator-target"
                                type="number"
                                step="0.01"
                                value={newIndicator.targetValue}
                                onChange={(e) => setNewIndicator({...newIndicator, targetValue: e.target.value})}
                                placeholder="Valor objetivo a alcanzar"
                              />
                            </div>
                            <div>
                              <Label htmlFor="indicator-frequency">Frecuencia de Medición</Label>
                              <Select value={newIndicator.frequency} onValueChange={(value) => setNewIndicator({...newIndicator, frequency: value})}>
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="daily">Diario</SelectItem>
                                  <SelectItem value="weekly">Semanal</SelectItem>
                                  <SelectItem value="monthly">Mensual</SelectItem>
                                  <SelectItem value="quarterly">Trimestral</SelectItem>
                                  <SelectItem value="annually">Anual</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <Label htmlFor="validation-items">Número de Enunciados</Label>
                              <Input
                                id="validation-items"
                                type="number"
                                min="1"
                                max="20"
                                value={newIndicator.validationItemsCount || "5"}
                                onChange={(e) => {
                                  const count = parseInt(e.target.value) || 5;
                                  setNewIndicator({...newIndicator, validationItemsCount: e.target.value});
                                  // Ajustar el array de enunciados
                                  const newStatements = Array(count).fill("").map((_, i) => validationStatements[i] || "");
                                  setValidationStatements(newStatements);
                                }}
                                placeholder="¿Cuántos puntos de verificación?"
                              />
                            </div>
                            <div>
                              <Label htmlFor="indicator-frequency">Frecuencia de Validación</Label>
                              <Select value={newIndicator.frequency} onValueChange={(value) => setNewIndicator({...newIndicator, frequency: value})}>
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="weekly">Semanal</SelectItem>
                                  <SelectItem value="monthly">Mensual</SelectItem>
                                  <SelectItem value="quarterly">Trimestral</SelectItem>
                                  <SelectItem value="milestone">Por hito</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        )}

                        {/* Campos para ingresar los enunciados de validación */}
                        {newIndicator.dataType === 'validation' && (
                          <div className="bg-green-50 p-4 rounded-lg space-y-3">
                            <h4 className="font-medium text-green-800 mb-2">
                              <CheckCircle className="h-4 w-4 inline mr-2" />
                              Enunciados de Validación
                            </h4>
                            <p className="text-sm text-green-700 mb-3">
                              Ingresa el texto para cada enunciado que se deberá verificar:
                            </p>
                            <div className="space-y-2">
                              {validationStatements.map((statement, index) => (
                                <div key={index} className="flex items-center gap-2">
                                  <span className="text-sm font-medium text-green-800 min-w-[30px]">{index + 1}.</span>
                                  <Input
                                    value={statement}
                                    onChange={(e) => {
                                      const newStatements = [...validationStatements];
                                      newStatements[index] = e.target.value;
                                      setValidationStatements(newStatements);
                                    }}
                                    placeholder={`Ej: Realizó encuesta, Completó documentación, etc.`}
                                    className="flex-1 bg-white"
                                    data-testid={`input-statement-${index}`}
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Información visual según el tipo */}
                        {newIndicator.dataType === 'quantitative' && (
                          <div className="bg-orange-50 p-4 rounded-lg">
                            <h4 className="font-medium text-orange-800 mb-2">
                              <BarChart3 className="h-4 w-4 inline mr-2" />
                              Indicador Cuantitativo
                            </h4>
                            <p className="text-sm text-orange-700">
                              Este indicador se medirá con valores numéricos que se ingresarán periódicamente 
                              para hacer seguimiento al progreso hacia la meta establecida.
                            </p>
                          </div>
                        )}

                        <Button 
                          className="w-full"
                          onClick={() => {
                            // Validación según el tipo de indicador
                            const isValidQuantitative = newIndicator.dataType === 'quantitative' && newIndicator.name && newIndicator.targetValue;
                            const isValidValidation = newIndicator.dataType === 'validation' && newIndicator.name && newIndicator.validationItemsCount;
                            
                            if (editingProject && (isValidQuantitative || isValidValidation)) {
                              // Generate a code based on name
                              const code = newIndicator.name.toUpperCase()
                                .replace(/[^A-Z0-9\s]/g, '')
                                .replace(/\s+/g, '_')
                                .substring(0, 20) + '_' + Date.now().toString().slice(-4);
                              
                              const indicatorData = {
                                code: code,
                                name: newIndicator.name,
                                description: newIndicator.description || '',
                                type: 'result', // Default type
                                unit: newIndicator.dataType === 'validation' ? 'enunciados' : (newIndicator.unit || ''),
                                targetValue: newIndicator.dataType === 'validation' ? newIndicator.validationItemsCount : newIndicator.targetValue.toString(),
                                currentValue: '0', // String for decimal field
                                measurementFrequency: newIndicator.frequency,
                                dataType: newIndicator.dataType
                              };
                              
                              createIndicatorMutation.mutate({ 
                                projectId: editingProject.id, 
                                indicator: indicatorData,
                                statements: newIndicator.dataType === 'validation' ? validationStatements : undefined
                              });
                            }
                          }}
                          disabled={
                            createIndicatorMutation.isPending || 
                            !newIndicator.name || 
                            (newIndicator.dataType === 'quantitative' && !newIndicator.targetValue) ||
                            (newIndicator.dataType === 'validation' && !newIndicator.validationItemsCount)
                          }
                        >
                          {createIndicatorMutation.isPending ? "Creando..." : "Crear Indicador"}
                        </Button>
                      </CardContent>
                    </Card>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Finances Tab */}
            <TabsContent value="finances" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Gestión Financiera</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Budget Summary */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card>
                      <CardContent className="pt-4">
                        <div className="flex items-center space-x-2">
                          <DollarSign className="h-5 w-5 text-green-600" />
                          <div>
                            <p className="text-sm text-gray-600">Presupuesto Inicial</p>
                            <p className="text-lg font-semibold">RD$ {(editingProject?.initialBudget || 0).toLocaleString()}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="pt-4">
                        <div className="flex items-center space-x-2">
                          <TrendingUp className="h-5 w-5 text-blue-600" />
                          <div>
                            <p className="text-sm text-gray-600">Ejecutado</p>
                            <p className="text-lg font-semibold text-blue-600">RD$ {((editingProject?.initialBudget || 0) * 0.25).toLocaleString()}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="pt-4">
                        <div className="flex items-center space-x-2">
                          <Clock className="h-5 w-5 text-orange-600" />
                          <div>
                            <p className="text-sm text-gray-600">Disponible</p>
                            <p className="text-lg font-semibold text-orange-600">RD$ {((editingProject?.initialBudget || 0) * 0.75).toLocaleString()}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Register Expense */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Registrar Nuevo Gasto</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="expense-amount">Monto</Label>
                          <Input
                            id="expense-amount"
                            type="number"
                            value={newExpense.amount}
                            onChange={(e) => setNewExpense({...newExpense, amount: e.target.value})}
                            placeholder="0.00"
                          />
                        </div>
                        <div>
                          <Label htmlFor="expense-date">Fecha</Label>
                          <Input
                            id="expense-date"
                            type="date"
                            value={newExpense.date}
                            onChange={(e) => setNewExpense({...newExpense, date: e.target.value})}
                          />
                        </div>
                      </div>
                      <div>
                        <Label htmlFor="expense-description">Descripción del Gasto</Label>
                        <Textarea
                          id="expense-description"
                          value={newExpense.description}
                          onChange={(e) => setNewExpense({...newExpense, description: e.target.value})}
                          placeholder="Descripción detallada del gasto"
                          rows={2}
                        />
                      </div>
                      <div>
                        <Label htmlFor="expense-category">Categoría</Label>
                        <Select value={newExpense.category} onValueChange={(value) => setNewExpense({...newExpense, category: value})}>
                          <SelectTrigger>
                            <SelectValue placeholder="Seleccionar categoría" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="materials">Materiales</SelectItem>
                            <SelectItem value="labor">Mano de Obra</SelectItem>
                            <SelectItem value="equipment">Equipos</SelectItem>
                            <SelectItem value="services">Servicios</SelectItem>
                            <SelectItem value="other">Otros</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="expense-document">Documento Justificativo (Opcional)</Label>
                        <div className="space-y-2">
                          <Input
                            id="expense-document"
                            type="file"
                            onChange={handleExpenseDocumentChange}
                            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                            data-testid="input-expense-document"
                          />
                          {expenseSupportingDoc && (
                            <Badge variant="outline" className="flex items-center gap-2 w-fit">
                              <FileText className="h-3 w-3" />
                              {expenseSupportingDoc.fileName}
                              <button onClick={() => setExpenseSupportingDoc(null)}>
                                <X className="h-3 w-3" />
                              </button>
                            </Badge>
                          )}
                          <p className="text-xs text-gray-500">
                            Adjunta factura, recibo u otro documento de respaldo (máx. 2MB)
                          </p>
                        </div>
                      </div>
                      <Button 
                        className="w-full"
                        data-testid="button-submit-expense"
                        onClick={() => {
                          if (editingProject && newExpense.amount && newExpense.description && newExpense.category) {
                            const expenseData = {
                              amount: newExpense.amount,
                              expenseDate: new Date(newExpense.date),
                              description: newExpense.description,
                              category: newExpense.category,
                              projectId: editingProject.id,
                              requestedBy: 1,
                              status: "pending",
                              supportingDocument: expenseSupportingDoc?.fileData || null
                            };
                            createExpenseMutation.mutate({ projectId: editingProject.id, expense: expenseData });
                          }
                        }}
                        disabled={createExpenseMutation.isPending || !newExpense.amount || !newExpense.description || !newExpense.category}
                      >
                        {createExpenseMutation.isPending ? "Registrando..." : "Registrar Gasto"}
                      </Button>
                    </CardContent>
                  </Card>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Import CSV Tab */}
            <TabsContent value="import" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Importar Datos de Indicadores (CSV)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                    <Upload className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h4 className="text-lg font-medium mb-2">Cargar archivo CSV</h4>
                    <p className="text-gray-600 mb-4">
                      Arrastra y suelta tu archivo CSV aquí, o haz clic para seleccionar
                    </p>
                    <Button variant="outline">
                      Seleccionar Archivo
                    </Button>
                  </div>

                  <div className="bg-blue-50 p-4 rounded-lg">
                    <h5 className="font-medium mb-2">Formato esperado del CSV:</h5>
                    <div className="text-sm text-gray-700 space-y-1">
                      <p><strong>indicator_key:</strong> ID o slug del indicador a actualizar</p>
                      <p><strong>date:</strong> Fecha en formato YYYY-MM-DD</p>
                      <p><strong>value:</strong> Valor numérico o texto según el indicador</p>
                      <p><strong>notes:</strong> Notas opcionales</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h5 className="font-medium">Vista previa (después de cargar):</h5>
                    <div className="border rounded-lg p-4 bg-gray-50">
                      <p className="text-sm text-gray-600">Los datos aparecerán aquí para revisión antes de importar</p>
                    </div>
                  </div>

                  <div className="flex justify-end space-x-2">
                    <Button variant="outline">Cancelar</Button>
                    <Button disabled>Importar Datos</Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar proyecto?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará permanentemente el proyecto 
              "{deletingProject?.name}" y todos sus datos asociados, incluyendo indicadores, 
              gastos y evidencias.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => {
                if (deletingProject) {
                  deleteProjectMutation.mutate(deletingProject.id);
                }
              }}
              disabled={deleteProjectMutation.isPending}
            >
              {deleteProjectMutation.isPending ? "Eliminando..." : "Eliminar Proyecto"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Team Management Modal */}
      <Dialog open={isTeamModalOpen} onOpenChange={setIsTeamModalOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" aria-describedby="team-modal-description">
          <DialogHeader>
            <DialogTitle>Gestión de Equipo - {selectedProject?.name}</DialogTitle>
            <p id="team-modal-description" className="text-sm text-muted-foreground">
              Administra los miembros del equipo asignados a este proyecto de agua
            </p>
          </DialogHeader>
          
          <div className="space-y-6">
            {/* Current Team Members */}
            <div>
              <h3 className="text-lg font-semibold mb-4">Miembros del Equipo</h3>
              
              {projectTeamMembers.length === 0 ? (
                <div className="text-center py-8 border border-dashed border-gray-300 rounded-lg">
                  <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 mb-2">No hay miembros asignados</p>
                  <p className="text-sm text-gray-500">Agrega el primer miembro del equipo</p>
                </div>
              ) : (
                <div className="grid gap-4">
                  {projectTeamMembers.map((member: any) => (
                    <div key={member.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                      <div className="flex items-center space-x-4">
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                          <Users className="h-5 w-5 text-blue-600" />
                        </div>
                        <div>
                          <h4 className="font-medium text-gray-900">{member.name}</h4>
                          <p className="text-sm text-gray-600">{member.email}</p>
                          <div className="flex items-center space-x-2 mt-1">
                            <Badge variant="outline" className="text-xs">{member.role}</Badge>
                            {member.department && (
                              <Badge variant="outline" className="text-xs">{member.department}</Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            {/* Add New Member Form */}
            <div className="border-t pt-6">
              <h3 className="text-lg font-semibold mb-4">Agregar Miembro del Equipo</h3>
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="member-user">Usuario</Label>
                    <Select 
                      value={newTeamMember.email} 
                      onValueChange={(value) => {
                        const selectedUser = availableUsers.find((u: any) => u.id.toString() === value);
                        if (selectedUser) {
                          setNewTeamMember({
                            ...newTeamMember, 
                            email: value,
                            name: `${selectedUser.firstName || ''} ${selectedUser.lastName || ''}`.trim() || selectedUser.username
                          });
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccionar usuario" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableUsers.map((user: any) => (
                          <SelectItem key={user.id} value={user.id.toString()}>
                            {`${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username} ({user.email})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="member-role">Rol en el Proyecto</Label>
                    <Select value={newTeamMember.role} onValueChange={(value) => setNewTeamMember({...newTeamMember, role: value})}>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccionar rol" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="administrator">Administrador</SelectItem>
                        <SelectItem value="validator">Validador</SelectItem>
                        <SelectItem value="editor">Editor</SelectItem>
                        <SelectItem value="collaborator">Colaborador</SelectItem>
                        <SelectItem value="viewer">Visualizador</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div className="flex justify-end space-x-2">
                  <Button
                    variant="outline"
                    onClick={() => setNewTeamMember({ name: '', email: '', role: '', department: '' })}
                  >
                    Limpiar
                  </Button>
                  <Button
                    onClick={() => {
                      if (!selectedProject?.id || !newTeamMember.email || !newTeamMember.role) {
                        toast({
                          title: "Campos requeridos",
                          description: "Por favor selecciona un usuario y un rol.",
                          variant: "destructive",
                        });
                        return;
                      }
                      
                      addTeamMemberMutation.mutate({
                        projectId: selectedProject.id,
                        userId: parseInt(newTeamMember.email), // email field contains userId
                        role: newTeamMember.role
                      });
                    }}
                    disabled={addTeamMemberMutation.isPending || !newTeamMember.email || !newTeamMember.role}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Agregar al Equipo
                  </Button>
                </div>
              </div>
            </div>
            
            {/* Action Buttons */}
            <div className="flex justify-end space-x-2 pt-4 border-t">
              <Button variant="outline" onClick={() => setIsTeamModalOpen(false)}>
                Cerrar
              </Button>
              <Button onClick={() => {
                toast({
                  title: "Equipo guardado",
                  description: "Los cambios en el equipo del proyecto han sido guardados.",
                });
                setIsTeamModalOpen(false);
              }}>
                Guardar Cambios
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Indicators Modal */}
      <Dialog open={isIndicatorsModalOpen} onOpenChange={setIsIndicatorsModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Indicadores del Proyecto: {selectedProject?.name}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6">
            {/* Base Indicators */}
            <div className="space-y-4">
              <h4 className="font-semibold text-lg">Indicadores Base</h4>
              
              {/* Financial Execution */}
              <div className="border rounded-lg p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h5 className="font-medium">Ejecución Financiera</h5>
                    <p className="text-sm text-gray-600">Seguimiento automático del gasto ejecutado vs presupuesto</p>
                  </div>
                  <Badge variant="outline">Automático</Badge>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600">Ejecutado</p>
                    <p className="font-semibold text-green-600">{formatCurrency(selectedProject?.totalExpenses || 0)}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">Restante</p>
                    <p className="font-semibold">{formatCurrency(selectedProject?.currentBudget || 0)}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">% Ejecución</p>
                    <p className="font-semibold text-blue-600">
                      {selectedProject?.initialBudget ? 
                        Math.round((parseFloat(selectedProject.totalExpenses || '0') / parseFloat(selectedProject.initialBudget || '1')) * 100) 
                        : 0}%
                    </p>
                  </div>
                </div>
                <Progress value={
                  selectedProject?.initialBudget ? 
                    Math.round((parseFloat(selectedProject.totalExpenses || '0') / parseFloat(selectedProject.initialBudget || '1')) * 100) 
                    : 0
                } className="mt-2" />
              </div>

              {/* Time Progress */}
              <div className="border rounded-lg p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <h5 className="font-medium">Progreso Temporal</h5>
                    <p className="text-sm text-gray-600">Tiempo transcurrido vs duración planificada</p>
                  </div>
                  <Badge variant="outline">Automático</Badge>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600">Tiempo Transcurrido</p>
                    <p className="font-semibold">{selectedProject ? calculateProgress(selectedProject) : 0}%</p>
                  </div>
                  <div>
                    <p className="text-gray-600">Estado</p>
                    <p className="font-semibold text-blue-600">En Progreso</p>
                  </div>
                </div>
                <Progress value={selectedProject ? calculateProgress(selectedProject) : 0} className="mt-2" />
              </div>
            </div>

            {/* Custom Indicators */}
            {selectedProjectIndicators.length > 0 && (
              <div className="space-y-4">
                <h4 className="font-semibold text-lg">Indicadores Personalizados</h4>
                <Tabs defaultValue="all" className="w-full">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="all">Todos</TabsTrigger>
                    <TabsTrigger value="validation">Validación</TabsTrigger>
                    <TabsTrigger value="quantitative">Cuantitativos</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="all" className="space-y-4 mt-4">
                    {selectedProjectIndicators.map((indicator: any) => (
                      <IndicatorCard key={indicator.id} indicator={indicator} />
                    ))}
                  </TabsContent>
                  
                  <TabsContent value="validation" className="space-y-4 mt-4">
                    {selectedProjectIndicators
                      .filter((indicator: any) => indicator.dataType === 'validation')
                      .map((indicator: any) => (
                        <ValidationIndicatorCard 
                          key={indicator.id} 
                          indicator={indicator}
                          setUpdatingIndicator={setUpdatingIndicator}
                          setUpdateType={setUpdateType}
                          setIsUpdateIndicatorModalOpen={setIsUpdateIndicatorModalOpen}
                        />
                      ))}
                    {selectedProjectIndicators.filter((indicator: any) => indicator.dataType === 'validation').length === 0 && (
                      <div className="text-center py-8 text-gray-500">
                        <CheckCircle className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                        <p>No hay indicadores de validación para este proyecto.</p>
                      </div>
                    )}
                  </TabsContent>
                  
                  <TabsContent value="quantitative" className="space-y-4 mt-4">
                    {selectedProjectIndicators
                      .filter((indicator: any) => indicator.dataType === 'quantitative')
                      .map((indicator: any) => (
                        <QuantitativeIndicatorCard 
                          key={indicator.id} 
                          indicator={indicator}
                          setUpdatingIndicator={setUpdatingIndicator}
                          setUpdateType={setUpdateType}
                          setIsUpdateIndicatorModalOpen={setIsUpdateIndicatorModalOpen}
                          setNewQuantitativeValue={setNewQuantitativeValue}
                        />
                      ))}
                    {selectedProjectIndicators.filter((indicator: any) => indicator.dataType === 'quantitative').length === 0 && (
                      <div className="text-center py-8 text-gray-500">
                        <BarChart3 className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                        <p>No hay indicadores cuantitativos para este proyecto.</p>
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </div>
            )}
            
            {selectedProjectIndicators.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                <Target className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>No hay indicadores personalizados creados para este proyecto.</p>
              </div>
            )}
          </div>
          
          <div className="flex justify-end pt-4 border-t">
            <Button variant="outline" onClick={() => setIsIndicatorsModalOpen(false)}>
              Cerrar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Budget Modal */}
      <Dialog open={isBudgetModalOpen} onOpenChange={setIsBudgetModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Presupuesto y Gastos: {selectedProject?.name}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6">
            {/* Budget Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center space-x-2">
                    <DollarSign className="h-5 w-5 text-green-600" />
                    <div>
                      <p className="text-sm text-gray-600">Presupuesto Inicial</p>
                      <p className="text-lg font-semibold">{formatCurrency(selectedProject?.initialBudget || 0)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center space-x-2">
                    <TrendingUp className="h-5 w-5 text-blue-600" />
                    <div>
                      <p className="text-sm text-gray-600">Ejecutado</p>
                      <p className="text-lg font-semibold text-blue-600">{formatCurrency(selectedProject?.totalExpenses || 0)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center space-x-2">
                    <Clock className="h-5 w-5 text-orange-600" />
                    <div>
                      <p className="text-sm text-gray-600">Disponible</p>
                      <p className="text-lg font-semibold text-orange-600">{formatCurrency(selectedProject?.currentBudget || 0)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Execution Progress */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Ejecución Presupuestaria</span>
                <span className="font-semibold">
                  {selectedProject?.initialBudget ? 
                    Math.round((parseFloat(selectedProject.totalExpenses || '0') / parseFloat(selectedProject.initialBudget || '1')) * 100) 
                    : 0}%
                </span>
              </div>
              <Progress value={
                selectedProject?.initialBudget ? 
                  Math.round((parseFloat(selectedProject.totalExpenses || '0') / parseFloat(selectedProject.initialBudget || '1')) * 100) 
                  : 0
              } className="h-3" />
            </div>

            {/* Expenses List */}
            <div className="space-y-4">
              <h4 className="font-semibold text-lg">Gastos Detallados</h4>
              
              {projectExpenses.length > 0 ? (
                <div className="space-y-3">
                  {projectExpenses.map((expense: any) => (
                    <div key={expense.id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h5 className="font-medium">{expense.description}</h5>
                          <div className="space-y-1 mt-1">
                            <p className="text-sm text-gray-600">
                              <span className="font-medium">Fecha:</span> {expense.expenseDate ? new Date(expense.expenseDate).toLocaleDateString('es-ES') : 'No especificada'}
                            </p>
                            {expense.requestedByName && (
                              <p className="text-sm text-gray-600">
                                <span className="font-medium">Registrado por:</span> {expense.requestedByName}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-lg">{formatCurrency(expense.amount)}</p>
                          {expense.category && (
                            <Badge variant="outline" className="mt-1">{expense.category}</Badge>
                          )}
                        </div>
                      </div>
                      
                      {(expense.receiptNumber || expense.budgetLine) && (
                        <div className="mt-3 pt-3 border-t text-xs text-gray-500 grid grid-cols-2 gap-4">
                          {expense.receiptNumber && (
                            <div>
                              <span className="font-medium">Recibo:</span> {expense.receiptNumber}
                            </div>
                          )}
                          {expense.budgetLine && (
                            <div>
                              <span className="font-medium">Línea:</span> {expense.budgetLine}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <DollarSign className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                  <p>No hay gastos registrados para este proyecto.</p>
                </div>
              )}
            </div>
          </div>
          
          <div className="flex justify-end pt-4 border-t">
            <Button variant="outline" onClick={() => setIsBudgetModalOpen(false)}>
              Cerrar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Update Indicator Modal */}
      <Dialog open={isUpdateIndicatorModalOpen} onOpenChange={setIsUpdateIndicatorModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Actualizar Indicador: {updatingIndicator?.name}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6">
            {updateType === 'validation' && updatingIndicator && (
              <ValidationUpdateForm 
                indicator={updatingIndicator}
                onClose={() => setIsUpdateIndicatorModalOpen(false)}
              />
            )}
            
            {updateType === 'quantitative' && updatingIndicator && (
              <QuantitativeUpdateForm 
                indicator={updatingIndicator}
                newValue={newQuantitativeValue}
                setNewValue={setNewQuantitativeValue}
                onClose={() => setIsUpdateIndicatorModalOpen(false)}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Indicator Value Modal */}
      <Dialog open={isEditIndicatorModalOpen} onOpenChange={setIsEditIndicatorModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingIndicator?.dataType === 'validation' ? 'Actualizar Enunciados de Validación' : 'Actualizar Valor del Indicador'}
            </DialogTitle>
          </DialogHeader>
          
          {editingIndicator && (
            <div className="space-y-4">
              <div className="bg-blue-50 p-4 rounded-lg">
                <h4 className="font-medium text-blue-800 mb-1">{editingIndicator.name}</h4>
                <p className="text-sm text-blue-700">{editingIndicator.description}</p>
                <div className="mt-2 grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium">Meta:</span> {formatNumber(editingIndicator.targetValue || '0')} {editingIndicator.unit}
                  </div>
                  <div>
                    <span className="font-medium">Valor Actual:</span> {formatNumber(editingIndicator.currentValue || '0')} {editingIndicator.unit}
                  </div>
                </div>
              </div>

              {/* Validation Indicator - Show checkboxes */}
              {editingIndicator.dataType === 'validation' && (
                <div className="space-y-4">
                  <div className="border rounded-lg p-4">
                    <h5 className="font-medium mb-3">Enunciados de Validación</h5>
                    <ValidationStatementsView indicatorId={editingIndicator.id} />
                  </div>
                  
                  <div className="flex justify-end space-x-2 pt-4 border-t">
                    <Button 
                      variant="outline" 
                      onClick={() => setIsEditIndicatorModalOpen(false)}
                      type="button"
                      data-testid="button-close-edit-indicator"
                    >
                      Cerrar
                    </Button>
                  </div>
                </div>
              )}

              {/* Quantitative Indicator - Show value input form */}
              {editingIndicator.dataType === 'quantitative' && (
                <form onSubmit={(e) => {
                  e.preventDefault();
                  if (editingProject && editingIndicator) {
                    updateIndicatorMutation.mutate({
                      projectId: editingProject.id,
                      indicatorId: editingIndicator.id,
                      data: {
                        currentValue: parseFloat(editIndicatorData.currentValue)
                      }
                    });
                  }
                }} className="space-y-4">
                  <div>
                    <Label htmlFor="edit-current-value">Nuevo Valor Actual *</Label>
                    <Input
                      id="edit-current-value"
                      type="number"
                      step="0.01"
                      value={editIndicatorData.currentValue}
                      onChange={(e) => setEditIndicatorData({ currentValue: e.target.value })}
                      placeholder={`Ingrese el nuevo valor en ${editingIndicator.unit}`}
                      required
                      data-testid="input-edit-indicator-value"
                    />
                    <p className="text-sm text-gray-500 mt-1">
                      Progreso actual: {editingIndicator.targetValue ? 
                        Math.round((parseFloat(editIndicatorData.currentValue || '0') / parseFloat(editingIndicator.targetValue || '1')) * 100) 
                        : 0}%
                    </p>
                  </div>

                  <div className="flex justify-end space-x-2 pt-4 border-t">
                    <Button 
                      variant="outline" 
                      onClick={() => setIsEditIndicatorModalOpen(false)}
                      type="button"
                      data-testid="button-cancel-edit-indicator"
                    >
                      Cancelar
                    </Button>
                    <Button 
                      type="submit"
                      disabled={updateIndicatorMutation.isPending}
                      className="bg-blue-600 hover:bg-blue-700"
                      data-testid="button-save-edit-indicator"
                    >
                      {updateIndicatorMutation.isPending ? "Actualizando..." : "Actualizar Valor"}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Indicator Card Components for different data types
function IndicatorCard({ indicator }: { indicator: any }) {
  return (
    <div className="border rounded-lg p-4 bg-blue-50">
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <div className="flex items-center space-x-2">
            <h5 className="font-medium">{indicator.name}</h5>
            <Badge variant="secondary">{indicator.code}</Badge>
            <Badge variant="outline" className="text-xs">
              {indicator.dataType === 'validation' ? 'Validación' : 'Cuantitativo'}
            </Badge>
          </div>
          <p className="text-sm text-gray-600 mt-1">{indicator.description}</p>
        </div>
        <Badge variant="outline">{indicator.type?.toUpperCase()}</Badge>
      </div>
      <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
        <div>
          <p className="text-gray-600">Valor Actual</p>
          <p className="font-semibold text-blue-600">
            {formatNumber(indicator.currentValue || '0')} {indicator.unit}
          </p>
        </div>
        <div>
          <p className="text-gray-600">Meta</p>
          <p className="font-semibold">
            {formatNumber(indicator.targetValue || '0')} {indicator.unit}
          </p>
        </div>
        <div>
          <p className="text-gray-600">Progreso</p>
          <p className="font-semibold text-green-600">
            {indicator.targetValue ? 
              Math.round((parseFloat(indicator.currentValue || '0') / parseFloat(indicator.targetValue || '1')) * 100) 
              : 0}%
          </p>
        </div>
        <div>
          <p className="text-gray-600">Frecuencia</p>
          <p className="font-semibold capitalize">{indicator.measurementFrequency || 'N/A'}</p>
        </div>
      </div>
      <Progress 
        value={
          indicator.targetValue ? 
            Math.min(100, (parseFloat(indicator.currentValue || '0') / parseFloat(indicator.targetValue || '1')) * 100) 
            : 0
        } 
        className="mt-3" 
      />
    </div>
  );
}

function ValidationIndicatorCard({ 
  indicator, 
  setUpdatingIndicator, 
  setUpdateType, 
  setIsUpdateIndicatorModalOpen 
}: { 
  indicator: any,
  setUpdatingIndicator: (indicator: any) => void,
  setUpdateType: (type: 'validation' | 'quantitative') => void,
  setIsUpdateIndicatorModalOpen: (open: boolean) => void
}) {
  const [validationStatements, setValidationStatements] = useState<any[]>([]);

  // Fetch validation statements for this indicator
  const { data: statements } = useQuery({
    queryKey: [`/api/indicators/${indicator.id}/validation-statements`],
    enabled: !!indicator.id,
  });

  const completedCount = statements?.filter((stmt: any) => stmt.isCompleted).length || 0;
  const totalCount = statements?.length || 0;
  const completionPercentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const handleUpdateValidation = () => {
    setUpdatingIndicator(indicator);
    setUpdateType('validation');
    setIsUpdateIndicatorModalOpen(true);
  };

  return (
    <div className="border rounded-lg p-4 bg-green-50">
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <div className="flex items-center space-x-2">
            <CheckCircle className="h-5 w-5 text-green-600" />
            <h5 className="font-medium">{indicator.name}</h5>
            <Badge variant="secondary">{indicator.code}</Badge>
            <Badge variant="outline" className="text-xs bg-green-100 text-green-800">
              Validación
            </Badge>
          </div>
          <p className="text-sm text-gray-600 mt-1">{indicator.description}</p>
        </div>
        <div className="flex items-center space-x-2">
          <Button 
            variant="outline" 
            size="sm"
            onClick={handleUpdateValidation}
            className="text-green-700 border-green-300 hover:bg-green-100"
          >
            <TrendingUp className="h-4 w-4 mr-1" />
            Actualizar
          </Button>
          <Badge variant="outline">{indicator.type?.toUpperCase()}</Badge>
        </div>
      </div>
      
      <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
        <div>
          <p className="text-gray-600">Completado</p>
          <p className="font-semibold text-green-600">{completedCount} de {totalCount}</p>
        </div>
        <div>
          <p className="text-gray-600">Progreso</p>
          <p className="font-semibold text-blue-600">{completionPercentage}%</p>
        </div>
        <div>
          <p className="text-gray-600">Frecuencia</p>
          <p className="font-semibold capitalize">{indicator.measurementFrequency || 'N/A'}</p>
        </div>
      </div>
      
      <Progress value={completionPercentage} className="mt-3" />
      
      {statements && statements.length > 0 && (
        <div className="mt-4 space-y-2">
          <h6 className="font-medium text-sm">Enunciados de Validación:</h6>
          {statements.map((statement: any) => (
            <div key={statement.id} className="flex items-center space-x-2 text-sm p-2 bg-white rounded border">
              <div className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                statement.isCompleted 
                  ? 'bg-green-500 border-green-500' 
                  : 'border-gray-300'
              }`}>
                {statement.isCompleted && <CheckCircle className="h-3 w-3 text-white" />}
              </div>
              <span className={`flex-1 ${statement.isCompleted ? 'line-through text-gray-500' : ''}`}>
                {statement.statementNumber}. {statement.statement}
              </span>
              {statement.evidenceRequired && (
                <Badge variant="outline" className="text-xs">Evidencia</Badge>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function QuantitativeIndicatorCard({ 
  indicator, 
  setUpdatingIndicator, 
  setUpdateType, 
  setIsUpdateIndicatorModalOpen,
  setNewQuantitativeValue 
}: { 
  indicator: any,
  setUpdatingIndicator: (indicator: any) => void,
  setUpdateType: (type: 'validation' | 'quantitative') => void,
  setIsUpdateIndicatorModalOpen: (open: boolean) => void,
  setNewQuantitativeValue: (value: any) => void
}) {
  // Fetch quantitative values for this indicator
  const { data: values } = useQuery({
    queryKey: [`/api/indicators/${indicator.id}/quantitative-values`],
    enabled: !!indicator.id,
  });

  const latestValue = values?.[0];
  const previousValue = values?.[1];
  const trend = latestValue && previousValue ? 
    (parseFloat(latestValue.value) > parseFloat(previousValue.value) ? 'up' : 'down') : 'neutral';

  const handleUpdateQuantitative = () => {
    setUpdatingIndicator(indicator);
    setUpdateType('quantitative');
    setNewQuantitativeValue({
      value: "",
      unit: indicator.unit || "",
      description: "",
      measurementDate: new Date().toISOString().split('T')[0]
    });
    setIsUpdateIndicatorModalOpen(true);
  };

  return (
    <div className="border rounded-lg p-4 bg-orange-50">
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <div className="flex items-center space-x-2">
            <BarChart3 className="h-5 w-5 text-orange-600" />
            <h5 className="font-medium">{indicator.name}</h5>
            <Badge variant="secondary">{indicator.code}</Badge>
            <Badge variant="outline" className="text-xs bg-orange-100 text-orange-800">
              Cuantitativo
            </Badge>
          </div>
          <p className="text-sm text-gray-600 mt-1">{indicator.description}</p>
        </div>
        <div className="flex items-center space-x-2">
          <Button 
            variant="outline" 
            size="sm"
            onClick={handleUpdateQuantitative}
            className="text-orange-700 border-orange-300 hover:bg-orange-100"
          >
            <Plus className="h-4 w-4 mr-1" />
            Actualizar
          </Button>
          <Badge variant="outline">{indicator.type?.toUpperCase()}</Badge>
        </div>
      </div>
      
      <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
        <div>
          <p className="text-gray-600">Valor Actual</p>
          <div className="flex items-center space-x-1">
            <p className="font-semibold text-blue-600">
              {latestValue ? formatNumber(latestValue.value) : formatNumber(indicator.currentValue || '0')} {indicator.unit}
            </p>
            {trend === 'up' && <TrendingUp className="h-4 w-4 text-green-500" />}
            {trend === 'down' && <TrendingUp className="h-4 w-4 text-red-500 rotate-180" />}
          </div>
        </div>
        <div>
          <p className="text-gray-600">Meta</p>
          <p className="font-semibold">
            {formatNumber(indicator.targetValue || '0')} {indicator.unit}
          </p>
        </div>
        <div>
          <p className="text-gray-600">Progreso</p>
          <p className="font-semibold text-green-600">
            {indicator.targetValue ? 
              Math.round((parseFloat(latestValue?.value || indicator.currentValue || '0') / parseFloat(indicator.targetValue || '1')) * 100) 
              : 0}%
          </p>
        </div>
        <div>
          <p className="text-gray-600">Mediciones</p>
          <p className="font-semibold">{values?.length || 0} registros</p>
        </div>
      </div>
      
      <Progress 
        value={
          indicator.targetValue ? 
            Math.min(100, (parseFloat(latestValue?.value || indicator.currentValue || '0') / parseFloat(indicator.targetValue || '1')) * 100) 
            : 0
        } 
        className="mt-3" 
      />
      
      {values && values.length > 0 && (
        <div className="mt-4">
          <h6 className="font-medium text-sm mb-2">Historial de Mediciones:</h6>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {values.slice(0, 5).map((value: any) => (
              <div key={value.id} className="flex justify-between items-center text-sm p-2 bg-white rounded border">
                <span>{formatNumber(value.value)} {value.unit}</span>
                <span className="text-gray-500 text-xs">
                  {new Date(value.measurementDate).toLocaleDateString()}
                </span>
              </div>
            ))}
            {values.length > 5 && (
              <p className="text-xs text-gray-500 text-center">
                ... y {values.length - 5} mediciones más
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Form components for updating indicators
function ValidationUpdateForm({ indicator, onClose }: { indicator: any, onClose: () => void }) {
  const [statements, setStatements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  // Fetch validation statements
  const { data: fetchedStatements, refetch } = useQuery({
    queryKey: [`/api/indicators/${indicator.id}/validation-statements`],
    enabled: !!indicator.id,
  });

  useState(() => {
    if (fetchedStatements) {
      setStatements(fetchedStatements);
      setLoading(false);
    }
  }, [fetchedStatements]);

  const updateStatementMutation = useMutation({
    mutationFn: async ({ statementId, isCompleted }: { statementId: number, isCompleted: boolean }) => {
      return apiRequest(`/api/indicators/${indicator.id}/validation-statements/${statementId}`, {
        method: "PATCH",
        body: JSON.stringify({
          isCompleted,
          completedBy: 1 // Current user ID
        }),
      });
    },
    onSuccess: () => {
      toast({
        title: "Enunciado actualizado",
        description: "El estado del enunciado ha sido actualizado correctamente.",
      });
      refetch();
      queryClient.invalidateQueries({ queryKey: [`/api/water-projects/${indicator.projectId}/indicators`] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo actualizar el enunciado.",
        variant: "destructive",
      });
    },
  });

  const handleStatementToggle = (statementId: number, isCompleted: boolean) => {
    updateStatementMutation.mutate({ statementId, isCompleted });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-green-50 p-4 rounded-lg">
        <h4 className="font-medium text-green-800 mb-2">Indicador de Validación</h4>
        <p className="text-sm text-green-700">{indicator.description}</p>
      </div>

      <div className="space-y-3">
        <h5 className="font-medium">Enunciados de Validación:</h5>
        {statements.map((statement: any) => (
          <div key={statement.id} className="flex items-start space-x-3 p-3 border rounded-lg bg-white">
            <div className="flex-shrink-0 mt-1">
              <input
                type="checkbox"
                checked={statement.isCompleted}
                onChange={(e) => handleStatementToggle(statement.id, e.target.checked)}
                className="h-4 w-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                disabled={updateStatementMutation.isPending}
              />
            </div>
            <div className="flex-1">
              <p className={`text-sm ${statement.isCompleted ? 'line-through text-gray-500' : 'text-gray-900'}`}>
                {statement.statementNumber}. {statement.statement}
              </p>
              {statement.evidenceRequired && (
                <Badge variant="outline" className="text-xs mt-1">Requiere Evidencia</Badge>
              )}
              {statement.isCompleted && statement.completedAt && (
                <p className="text-xs text-green-600 mt-1">
                  Completado el {new Date(statement.completedAt).toLocaleDateString()}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-end space-x-2 pt-4 border-t">
        <Button variant="outline" onClick={onClose}>
          Cerrar
        </Button>
      </div>
    </div>
  );
}

function QuantitativeUpdateForm({ 
  indicator, 
  newValue, 
  setNewValue, 
  onClose 
}: { 
  indicator: any, 
  newValue: any, 
  setNewValue: (value: any) => void, 
  onClose: () => void 
}) {
  const { toast } = useToast();

  const createValueMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/indicators/${indicator.id}/quantitative-values`, {
        value: parseFloat(newValue.value),
        unit: newValue.unit,
        description: newValue.description,
        measurementDate: newValue.measurementDate,
        enteredBy: 1
      });
    },
    onSuccess: () => {
      toast({
        title: "Valor agregado",
        description: "El nuevo valor cuantitativo ha sido registrado correctamente.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/indicators/${indicator.id}/quantitative-values`] });
      queryClient.invalidateQueries({ queryKey: [`/api/water-projects/${indicator.projectId}/indicators`] });
      onClose();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo agregar el valor cuantitativo.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newValue.value || !newValue.unit) {
      toast({
        title: "Error",
        description: "Por favor complete todos los campos requeridos.",
        variant: "destructive",
      });
      return;
    }
    createValueMutation.mutate();
  };

  return (
    <div className="space-y-4">
      <div className="bg-orange-50 p-4 rounded-lg">
        <h4 className="font-medium text-orange-800 mb-2">Indicador Cuantitativo</h4>
        <p className="text-sm text-orange-700">{indicator.description}</p>
        <div className="mt-2 grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="font-medium">Meta:</span> {formatNumber(indicator.targetValue || '0')} {indicator.unit}
          </div>
          <div>
            <span className="font-medium">Frecuencia:</span> {indicator.measurementFrequency}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="value">Valor *</Label>
            <Input
              id="value"
              type="number"
              step="0.01"
              value={newValue.value}
              onChange={(e) => setNewValue({ ...newValue, value: e.target.value })}
              placeholder="Ingrese el valor"
              required
            />
          </div>
          <div>
            <Label htmlFor="unit">Unidad *</Label>
            <Input
              id="unit"
              value={newValue.unit}
              onChange={(e) => setNewValue({ ...newValue, unit: e.target.value })}
              placeholder="ej: litros/segundo, personas, %"
              required
            />
          </div>
        </div>

        <div>
          <Label htmlFor="measurementDate">Fecha de Medición</Label>
          <Input
            id="measurementDate"
            type="date"
            value={newValue.measurementDate}
            onChange={(e) => setNewValue({ ...newValue, measurementDate: e.target.value })}
          />
        </div>

        <div>
          <Label htmlFor="description">Descripción</Label>
          <Textarea
            id="description"
            value={newValue.description}
            onChange={(e) => setNewValue({ ...newValue, description: e.target.value })}
            placeholder="Describe las condiciones o contexto de esta medición..."
            rows={3}
          />
        </div>

        <div className="flex justify-end space-x-2 pt-4 border-t">
          <Button variant="outline" onClick={onClose} type="button">
            Cancelar
          </Button>
          <Button 
            type="submit" 
            disabled={createValueMutation.isPending}
            className="bg-orange-600 hover:bg-orange-700"
          >
            {createValueMutation.isPending ? "Agregando..." : "Agregar Valor"}
          </Button>
        </div>
      </form>
    </div>
  );
}

// Component to show validation statements with checkboxes
function ValidationStatementsView({ indicatorId }: { indicatorId: number }) {
  const { toast } = useToast();
  
  const { data: statements = [], isLoading } = useQuery({
    queryKey: ["/api/indicators", indicatorId, "validation-statements"],
    queryFn: async () => {
      const response = await fetch(`/api/indicators/${indicatorId}/validation-statements`, { credentials: 'include' });
      return response.json();
    },
  });

  const updateStatementMutation = useMutation({
    mutationFn: async ({ statementId, isCompleted }: { statementId: number; isCompleted: boolean }) => {
      const response = await fetch(`/api/indicator-validation-statements/${statementId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isCompleted }),
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to update statement');
      }
      return response.json();
    },
    onSuccess: async (data, variables) => {
      // Recalculate completed statements count
      const updatedStatements = await fetch(`/api/indicators/${indicatorId}/validation-statements`, { credentials: 'include' }).then(r => r.json());
      const completedCount = updatedStatements.filter((s: any) => s.isCompleted).length;
      
      // Update indicator current value
      const indicator = await fetch(`/api/water-projects/indicators/${indicatorId}`, { credentials: 'include' }).then(r => r.json());
      if (indicator && indicator.projectId) {
        await fetch(`/api/water-projects/${indicator.projectId}/indicators/${indicatorId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ currentValue: completedCount }),
          credentials: 'include'
        });
      }
      
      // Invalidate all related queries
      queryClient.invalidateQueries({ queryKey: ["/api/indicators", indicatorId, "validation-statements"] });
      queryClient.invalidateQueries({ queryKey: ["/api/water-projects"] });
      
      toast({
        title: variables.isCompleted ? "Enunciado completado" : "Enunciado marcado como pendiente",
        description: `Progreso actualizado: ${completedCount} de ${updatedStatements.length} completados`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo actualizar el enunciado",
        variant: "destructive",
      });
    }
  });

  if (isLoading) {
    return <div className="text-sm text-gray-600">Cargando enunciados...</div>;
  }

  if (!statements || statements.length === 0) {
    return (
      <div className="text-sm text-gray-600 bg-gray-50 p-3 rounded">
        No hay enunciados configurados para este indicador.
      </div>
    );
  }

  const completedCount = statements.filter((s: any) => s.isCompleted).length;

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center text-sm font-medium text-gray-700 bg-blue-50 p-3 rounded-lg">
        <span>Progreso:</span>
        <span className="text-blue-600">{completedCount} de {statements.length} completados ({Math.round((completedCount / statements.length) * 100)}%)</span>
      </div>
      
      <div className="space-y-2">
        {statements.map((statement: any) => (
          <div 
            key={statement.id}
            className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
            data-testid={`statement-item-${statement.id}`}
          >
            <input
              type="checkbox"
              checked={statement.isCompleted || false}
              onChange={(e) => {
                updateStatementMutation.mutate({
                  statementId: statement.id,
                  isCompleted: e.target.checked
                });
              }}
              disabled={updateStatementMutation.isPending}
              className="mt-1 h-5 w-5 text-green-600 focus:ring-green-500 border-gray-300 rounded cursor-pointer disabled:opacity-50"
              data-testid={`checkbox-statement-${statement.id}`}
            />
            <div className="flex-1">
              <p className={`text-sm ${statement.isCompleted ? 'text-gray-600 line-through' : 'text-gray-900'}`}>
                {statement.statement}
              </p>
              {statement.completedAt && (
                <p className="text-xs text-green-600 mt-1">
                  ✓ Completado: {new Date(statement.completedAt).toLocaleDateString('es-ES')}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Component to preview indicators in project cards
function ProjectIndicatorsPreview({ projectId }: { projectId: number }) {
  const { data: indicators = [], isLoading } = useQuery({
    queryKey: ["/api/water-projects", projectId, "indicators"],
    queryFn: async () => {
      const response = await fetch(`/api/water-projects/${projectId}/indicators`, { credentials: 'include' });
      return response.json();
    },
  });

  if (isLoading) {
    return (
      <div className="bg-purple-50 rounded-lg p-3 border border-purple-200">
        <div className="flex items-center space-x-2">
          <Target className="h-4 w-4 text-purple-600" />
          <p className="text-xs text-purple-700 font-medium">Cargando indicadores...</p>
        </div>
      </div>
    );
  }

  if (!indicators || indicators.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center space-x-2 mb-2">
        <Target className="h-4 w-4 text-purple-600" />
        <p className="text-sm font-semibold text-purple-800">Indicadores ({indicators.length})</p>
      </div>
      {indicators.slice(0, 3).map((indicator: any) => {
        const progress = indicator.targetValue 
          ? Math.round((parseFloat(indicator.currentValue || '0') / parseFloat(indicator.targetValue || '1')) * 100)
          : 0;
        
        return (
          <div 
            key={indicator.id} 
            className="bg-purple-50 rounded-lg p-2 border border-purple-200"
            data-testid={`card-indicator-${indicator.id}`}
          >
            <div className="flex items-center justify-between">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-purple-900 truncate">{indicator.name}</p>
              </div>
              <div className="flex items-center space-x-2 ml-2">
                <div className={`text-xs font-bold px-2 py-1 rounded ${
                  progress >= 100 ? 'bg-green-100 text-green-700' :
                  progress >= 75 ? 'bg-blue-100 text-blue-700' :
                  progress >= 50 ? 'bg-yellow-100 text-yellow-700' :
                  'bg-orange-100 text-orange-700'
                }`}>
                  {progress}%
                </div>
              </div>
            </div>
          </div>
        );
      })}
      {indicators.length > 3 && (
        <p className="text-xs text-purple-600 text-center">
          +{indicators.length - 3} indicador{indicators.length - 3 !== 1 ? 'es' : ''} más
        </p>
      )}
    </div>
  );
}