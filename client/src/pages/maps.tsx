import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import MapboxMaps from "@/pages/mapbox-maps";
import { 
  MapPin, 
  Plus, 
  Eye, 
  Edit, 
  Trash2, 
  Download, 
  Globe, 
  BarChart3,
  Layers,
  Settings,
  RefreshCw,
  Map as MapIcon
} from "lucide-react";
import type { Map as CustomMap, WaterProject } from "@/../../shared/schema";

interface DatawrapperMap {
  id: string;
  title: string;
  description?: string;
  chartUrl: string;
  embedCode: string;
  type: 'choropleth' | 'symbol' | 'locator';
  status: 'draft' | 'published';
  createdAt: string;
  updatedAt: string;
}

interface MapFormData {
  title: string;
  description: string;
  type: 'choropleth' | 'symbol' | 'locator';
  region: string;
  dataUrl?: string;
}

interface CustomMapFormData {
  name: string;
  description: string;
  centerLat: number;
  centerLng: number;
  zoom: number;
  style: string;
  waterProjectId?: number;
  isPublic: boolean;
}

export default function MapsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("custom");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreateCustomModalOpen, setIsCreateCustomModalOpen] = useState(false);
  const [selectedMap, setSelectedMap] = useState<DatawrapperMap | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedCustomMap, setSelectedCustomMap] = useState<CustomMap | null>(null);

  // Get active project from localStorage
  const activeProjectId = localStorage.getItem('mepyd_active_project_id');

  const [formData, setFormData] = useState<MapFormData>({
    title: "",
    description: "",
    type: "choropleth",
    region: "dominican-republic"
  });

  const [customMapForm, setCustomMapForm] = useState<CustomMapFormData>({
    name: "",
    description: "",
    centerLat: 18.7357,
    centerLng: -70.1627,
    zoom: 8,
    style: "mapbox://styles/mapbox/streets-v12",
    isPublic: true
  });

  // Fetch custom maps
  const { data: customMaps = [], isLoading: customMapsLoading } = useQuery<CustomMap[]>({
    queryKey: ['/api/maps', activeProjectId],
    queryFn: async () => {
      if (!activeProjectId) return [];
      const response = await fetch(`/api/maps?waterProjectId=${activeProjectId}`, { credentials: 'include' });
      if (!response.ok) throw new Error('Failed to fetch maps');
      return response.json();
    },
    enabled: !!activeProjectId
  });

  // Fetch water projects for assignment
  const { data: waterProjects = [] } = useQuery<WaterProject[]>({
    queryKey: ['/api/water-projects'],
  });

  // Fetch Datawrapper maps
  const { data: maps = [], isLoading, refetch, error } = useQuery({
    queryKey: ['/api/datawrapper/maps'],
    queryFn: async () => {
      const response = await fetch('/api/datawrapper/maps');
      if (!response.ok) {
        const errorData = await response.text();
        throw new Error(`Error ${response.status}: ${errorData}`);
      }
      return response.json();
    },
    retry: 2,
    retryDelay: 1000
  });

  // Create custom map mutation
  const createCustomMapMutation = useMutation({
    mutationFn: async (mapData: CustomMapFormData) => {
      const response = await apiRequest('POST', '/api/maps', mapData);
      return response.json();
    },
    onSuccess: (newMap: CustomMap) => {
      queryClient.invalidateQueries({ queryKey: ['/api/maps'] });
      setSelectedCustomMap(newMap);
      toast({
        title: "Mapa creado",
        description: "El mapa se ha abierto para agregar capas.",
      });
      setIsCreateCustomModalOpen(false);
      setCustomMapForm({
        name: "",
        description: "",
        centerLat: 18.7357,
        centerLng: -70.1627,
        zoom: 8,
        style: "mapbox://styles/mapbox/streets-v12",
        isPublic: true
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo crear el mapa.",
        variant: "destructive",
      });
    }
  });

  // Delete custom map mutation
  const deleteCustomMapMutation = useMutation({
    mutationFn: async (mapId: number) => {
      const response = await apiRequest('DELETE', `/api/maps/${mapId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/maps'] });
      toast({
        title: "Mapa eliminado",
        description: "El mapa se ha eliminado exitosamente.",
      });
    }
  });

  // Create Datawrapper map mutation
  const createMapMutation = useMutation({
    mutationFn: async (mapData: MapFormData) => {
      const response = await fetch('/api/datawrapper/maps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mapData)
      });
      if (!response.ok) {
        throw new Error('Failed to create map');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/datawrapper/maps'] });
      toast({
        title: "Mapa creado",
        description: "El mapa se ha creado exitosamente.",
      });
      setIsCreateModalOpen(false);
      setFormData({
        title: "",
        description: "",
        type: "choropleth",
        region: "dominican-republic"
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo crear el mapa. Verifica tu configuración de Datawrapper.",
        variant: "destructive",
      });
    }
  });

  // Delete Datawrapper map mutation
  const deleteMapMutation = useMutation({
    mutationFn: async (mapId: string) => {
      const response = await fetch(`/api/datawrapper/maps/${mapId}`, {
        method: 'DELETE'
      });
      if (!response.ok) {
        throw new Error('Failed to delete map');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/datawrapper/maps'] });
      toast({
        title: "Mapa eliminado",
        description: "El mapa se ha eliminado exitosamente.",
      });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMapMutation.mutate(formData);
  };

  const handleCustomMapSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Convert numbers to strings for decimal fields
    const mapData = {
      ...customMapForm,
      centerLat: customMapForm.centerLat.toString(),
      centerLng: customMapForm.centerLng.toString(),
    };
    createCustomMapMutation.mutate(mapData as any);
  };

  const handleView = (map: DatawrapperMap) => {
    setSelectedMap(map);
    setIsViewModalOpen(true);
  };

  if (error && activeTab === "datawrapper") {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="p-12 text-center">
            <div className="text-red-600 mb-4">
              <Globe className="h-12 w-12 mx-auto mb-2" />
              <h3 className="text-lg font-medium">Error de Conexión</h3>
            </div>
            <p className="text-gray-600 mb-4">
              No se pudo conectar con Datawrapper API. Verifica tu clave API o intenta nuevamente.
            </p>
            <div className="text-sm text-gray-500 mb-4">
              Error: {error.message}
            </div>
            <Button onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Reintentar
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Si hay un mapa seleccionado, mostrar la interfaz completa de Mapbox
  if (selectedCustomMap) {
    return (
      <div>
        <div className="p-6 pb-0">
          <Button 
            variant="outline" 
            onClick={() => setSelectedCustomMap(null)}
            className="mb-4"
          >
            ← Volver a la lista de mapas
          </Button>
          <div className="mb-4">
            <h2 className="text-2xl font-bold">{selectedCustomMap.name}</h2>
            {selectedCustomMap.description && (
              <p className="text-gray-600">{selectedCustomMap.description}</p>
            )}
          </div>
        </div>
        <MapboxMaps />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Mapas Geoespaciales</h1>
          <p className="text-gray-600">Mapa interactivo de República Dominicana con capas GeoJSON personalizadas</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="custom">
            <MapIcon className="h-4 w-4 mr-2" />
            Mapas Interactivos
          </TabsTrigger>
          <TabsTrigger value="datawrapper">
            <Globe className="h-4 w-4 mr-2" />
            Mapas Datawrapper
          </TabsTrigger>
        </TabsList>

        {/* Custom Maps Tab */}
        <TabsContent value="custom" className="space-y-4">
          <div className="flex justify-between items-center">
            {activeProjectId && (
              <div className="text-sm text-gray-600">
                Los mapas se crearán en el proyecto activo actual
              </div>
            )}
            <Dialog open={isCreateCustomModalOpen} onOpenChange={setIsCreateCustomModalOpen}>
              <DialogTrigger asChild>
                <Button size="lg" className="bg-red-600 hover:bg-red-700 text-white shadow-lg">
                  <Plus className="h-5 w-5 mr-2" />
                  Crear Mapa
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Crear Nuevo Mapa</DialogTitle>
                  <p className="text-sm text-gray-600 mt-2">
                    Crea un mapa base donde podrás agregar capas GeoJSON después
                  </p>
                </DialogHeader>
                <form onSubmit={handleCustomMapSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <Label htmlFor="name">Nombre del Mapa</Label>
                      <Input
                        id="name"
                        value={customMapForm.name}
                        onChange={(e) => setCustomMapForm(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="Ej: Mapa de Infraestructura de Agua"
                        required
                        data-testid="input-map-name"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <Label htmlFor="description">Descripción del Mapa</Label>
                      <Textarea
                        id="description"
                        value={customMapForm.description}
                        onChange={(e) => setCustomMapForm(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="Describe el propósito de este mapa..."
                        rows={3}
                        data-testid="textarea-map-description"
                      />
                    </div>

                    <div>
                      <Label htmlFor="centerLat">Latitud Central</Label>
                      <Input
                        id="centerLat"
                        type="number"
                        step="0.0001"
                        value={customMapForm.centerLat}
                        onChange={(e) => setCustomMapForm(prev => ({ ...prev, centerLat: parseFloat(e.target.value) }))}
                        data-testid="input-center-lat"
                      />
                    </div>

                    <div>
                      <Label htmlFor="centerLng">Longitud Central</Label>
                      <Input
                        id="centerLng"
                        type="number"
                        step="0.0001"
                        value={customMapForm.centerLng}
                        onChange={(e) => setCustomMapForm(prev => ({ ...prev, centerLng: parseFloat(e.target.value) }))}
                        data-testid="input-center-lng"
                      />
                    </div>

                    <div>
                      <Label htmlFor="zoom">Nivel de Zoom</Label>
                      <Input
                        id="zoom"
                        type="number"
                        min="1"
                        max="20"
                        value={customMapForm.zoom}
                        onChange={(e) => setCustomMapForm(prev => ({ ...prev, zoom: parseInt(e.target.value) }))}
                        data-testid="input-zoom"
                      />
                    </div>

                    <div>
                      <Label htmlFor="style">Estilo de Mapa</Label>
                      <Select 
                        value={customMapForm.style} 
                        onValueChange={(value) => setCustomMapForm(prev => ({ ...prev, style: value }))}
                      >
                        <SelectTrigger data-testid="select-map-style">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mapbox://styles/mapbox/streets-v12">Calles</SelectItem>
                          <SelectItem value="mapbox://styles/mapbox/outdoors-v12">Exteriores</SelectItem>
                          <SelectItem value="mapbox://styles/mapbox/light-v11">Claro</SelectItem>
                          <SelectItem value="mapbox://styles/mapbox/dark-v11">Oscuro</SelectItem>
                          <SelectItem value="mapbox://styles/mapbox/satellite-v9">Satélite</SelectItem>
                          <SelectItem value="mapbox://styles/mapbox/satellite-streets-v12">Satélite con Calles</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {activeProjectId && (
                      <div className="md:col-span-2">
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                          <div className="flex items-center space-x-2 text-sm text-blue-800">
                            <MapIcon className="h-4 w-4" />
                            <span>Este mapa se asignará automáticamente al proyecto activo</span>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="md:col-span-2">
                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id="isPublic"
                          checked={customMapForm.isPublic}
                          onChange={(e) => setCustomMapForm(prev => ({ ...prev, isPublic: e.target.checked }))}
                          className="h-4 w-4 rounded border-gray-300"
                          data-testid="checkbox-is-public"
                        />
                        <Label htmlFor="isPublic" className="font-normal">
                          Hacer público (visible para todos)
                        </Label>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end space-x-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsCreateCustomModalOpen(false)}
                      data-testid="button-cancel"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      disabled={createCustomMapMutation.isPending || !customMapForm.name}
                      data-testid="button-create-map"
                    >
                      {createCustomMapMutation.isPending ? "Creando..." : "Crear Mapa"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {customMapsLoading ? (
            <Card>
              <CardContent className="p-12 text-center">
                <RefreshCw className="h-8 w-8 animate-spin mx-auto text-gray-400" />
                <p className="text-gray-600 mt-4">Cargando mapas...</p>
              </CardContent>
            </Card>
          ) : customMaps.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <MapIcon className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No hay mapas disponibles</h3>
                <p className="text-gray-600 mb-4">
                  Crea un mapa base donde podrás agregar múltiples capas GeoJSON
                </p>
                <Button 
                  onClick={() => setIsCreateCustomModalOpen(true)} 
                  className="bg-red-600 hover:bg-red-700 text-white"
                  data-testid="button-create-first-map"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Crear Primer Mapa
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {customMaps.map((map) => {
                const assignedProject = waterProjects.find(p => p.id === map.waterProjectId);
                return (
                  <Card key={map.id} data-testid={`card-map-${map.id}`}>
                    <CardHeader>
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <CardTitle className="text-lg" data-testid={`text-map-name-${map.id}`}>
                            {map.name}
                          </CardTitle>
                          {map.description && (
                            <p className="text-sm text-gray-600 mt-1">{map.description}</p>
                          )}
                        </div>
                        <Badge variant={map.isPublic ? "default" : "secondary"} data-testid={`badge-visibility-${map.id}`}>
                          {map.isPublic ? "Público" : "Privado"}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Centro:</span>
                          <span className="font-medium">{map.centerLat}, {map.centerLng}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Zoom:</span>
                          <span className="font-medium">{map.zoom}</span>
                        </div>
                        {assignedProject && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">Proyecto:</span>
                            <span className="font-medium text-blue-600">{assignedProject.name}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex justify-end space-x-2 mt-4">
                        <Button
                          size="sm"
                          onClick={() => setSelectedCustomMap(map)}
                          data-testid={`button-open-${map.id}`}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          Abrir
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => deleteCustomMapMutation.mutate(map.id)}
                          disabled={deleteCustomMapMutation.isPending}
                          data-testid={`button-delete-${map.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Datawrapper Maps Tab */}
        <TabsContent value="datawrapper" className="space-y-4">
          <div className="flex justify-end space-x-2">
            <Button
              variant="outline"
              onClick={() => refetch()}
              disabled={isLoading}
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Actualizar
            </Button>
            
            <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Nuevo Mapa Datawrapper
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Crear Nuevo Mapa Datawrapper</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <Label htmlFor="title">Título del Mapa</Label>
                      <Input
                        id="title"
                        value={formData.title}
                        onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                        placeholder="Ej: Distribución de Proyectos de Agua en RD"
                        required
                      />
                    </div>

                    <div className="md:col-span-2">
                      <Label htmlFor="description">Descripción</Label>
                      <Textarea
                        id="description"
                        value={formData.description}
                        onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="Descripción del mapa..."
                        rows={3}
                      />
                    </div>

                    <div>
                      <Label htmlFor="type">Tipo de Mapa</Label>
                      <Select value={formData.type} onValueChange={(value: any) => setFormData(prev => ({ ...prev, type: value }))}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="choropleth">Coropletas (por regiones)</SelectItem>
                          <SelectItem value="symbol">Símbolos (puntos)</SelectItem>
                          <SelectItem value="locator">Localizador</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="region">Región</Label>
                      <Select value={formData.region} onValueChange={(value) => setFormData(prev => ({ ...prev, region: value }))}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="dominican-republic">República Dominicana</SelectItem>
                          <SelectItem value="caribbean">Caribe</SelectItem>
                          <SelectItem value="latin-america">América Latina</SelectItem>
                          <SelectItem value="world">Mundial</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="md:col-span-2">
                      <Label htmlFor="dataUrl">URL de Datos (Opcional)</Label>
                      <Input
                        id="dataUrl"
                        value={formData.dataUrl || ""}
                        onChange={(e) => setFormData(prev => ({ ...prev, dataUrl: e.target.value }))}
                        placeholder="https://example.com/data.csv"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        URL pública de un archivo CSV o JSON con los datos para el mapa
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end space-x-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsCreateModalOpen(false)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      disabled={createMapMutation.isPending || !formData.title}
                    >
                      {createMapMutation.isPending ? "Creando..." : "Crear Mapa"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {/* Datawrapper Maps Grid */}
          {maps.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <MapPin className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No hay mapas creados</h3>
                <p className="text-gray-600 mb-4">
                  Crea tu primer mapa interactivo con Datawrapper
                </p>
                <Button onClick={() => setIsCreateModalOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Crear Primer Mapa
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {maps.map((map: DatawrapperMap) => (
                <Card key={map.id}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <CardTitle className="text-lg">{map.title}</CardTitle>
                        {map.description && (
                          <p className="text-sm text-gray-600 mt-1">{map.description}</p>
                        )}
                      </div>
                      <Badge variant={map.status === 'published' ? 'default' : 'secondary'}>
                        {map.status === 'published' ? 'Publicado' : 'Borrador'}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center space-x-2 text-sm text-gray-600 mb-4">
                      <Layers className="h-4 w-4" />
                      <span>{map.type}</span>
                    </div>
                    <div className="flex justify-end space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleView(map)}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        Ver
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => deleteMapMutation.mutate(map.id)}
                        disabled={deleteMapMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* View Modal for Datawrapper Maps */}
      <Dialog open={isViewModalOpen} onOpenChange={setIsViewModalOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>{selectedMap?.title}</DialogTitle>
          </DialogHeader>
          {selectedMap && (
            <div className="space-y-4">
              {selectedMap.description && (
                <p className="text-gray-600">{selectedMap.description}</p>
              )}
              <div className="aspect-video bg-gray-100 rounded-lg overflow-hidden">
                <iframe
                  src={selectedMap.chartUrl}
                  className="w-full h-full"
                  title={selectedMap.title}
                />
              </div>
              <div className="flex justify-between items-center">
                <div className="flex items-center space-x-2">
                  <Badge variant={selectedMap.status === 'published' ? 'default' : 'secondary'}>
                    {selectedMap.status === 'published' ? 'Publicado' : 'Borrador'}
                  </Badge>
                  <Badge variant="outline">{selectedMap.type}</Badge>
                </div>
                <Button
                  variant="outline"
                  onClick={() => window.open(selectedMap.chartUrl, '_blank')}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Abrir en Nueva Pestaña
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
