import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import Map, { Source, Layer, Marker, NavigationControl, FullscreenControl, ScaleControl, type LayerProps } from "react-map-gl";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { MapPin, Upload, Layers, Trash2, Eye, EyeOff, Plus, Crosshair } from "lucide-react";
import type { GeojsonLayer, WaterProject } from "@shared/schema";
import { useActiveProject } from "@/contexts/ActiveProjectContext";
import "mapbox-gl/dist/mapbox-gl.css";

const DR_CENTER: [number, number] = [-70.1627, 18.7357];
const DR_ZOOM = 7;

export default function MapboxMaps() {
  const { toast } = useToast();
  const { activeProjectId } = useActiveProject();
  const [viewState, setViewState] = useState({
    longitude: DR_CENTER[0],
    latitude: DR_CENTER[1],
    zoom: DR_ZOOM,
  });
  const [isAddLayerOpen, setIsAddLayerOpen] = useState(false);
  const [newLayerName, setNewLayerName] = useState("");
  const [newLayerDescription, setNewLayerDescription] = useState("");
  const [newLayerType, setNewLayerType] = useState("feature");
  const [newLayerColor, setNewLayerColor] = useState("#3b82f6");
  const [geojsonInput, setGeojsonInput] = useState("");
  
  // Save map dialog state
  const [isSaveMapOpen, setIsSaveMapOpen] = useState(false);
  const [saveMapName, setSaveMapName] = useState("");
  const [saveMapDescription, setSaveMapDescription] = useState("");
  const [selectedMapId, setSelectedMapId] = useState<number | null>(null);
  
  // Map customization state
  const [mapStyle, setMapStyle] = useState("mapbox://styles/mapbox/streets-v12");
  const [selectedFeature, setSelectedFeature] = useState<any>(null);
  const [isFeatureDialogOpen, setIsFeatureDialogOpen] = useState(false);
  const [hoveredFeature, setHoveredFeature] = useState<any>(null);
  const [showLegend, setShowLegend] = useState(true);
  
  // Marker customization state
  const [markerRadius, setMarkerRadius] = useState(16);
  const [markerColor, setMarkerColor] = useState("#3b82f6");
  const [markerBlur, setMarkerBlur] = useState(0);
  const [markerOpacity, setMarkerOpacity] = useState(0.8);
  const [markerStrokeColor, setMarkerStrokeColor] = useState("#ef4444");
  const [markerStrokeWidth, setMarkerStrokeWidth] = useState(2);
  const [markerStrokeOpacity, setMarkerStrokeOpacity] = useState(1);

  const { data: mapboxTokenData, isLoading: tokenLoading } = useQuery<{ token: string }>({
    queryKey: ["/api/mapbox/token"],
  });

  const { data: layers = [], isLoading: layersLoading } = useQuery<GeojsonLayer[]>({
    queryKey: ["/api/geojson-layers", activeProjectId],
    queryFn: async () => {
      const url = activeProjectId 
        ? `/api/geojson-layers?activeProjectId=${activeProjectId}`
        : `/api/geojson-layers`;
      const response = await fetch(url, { credentials: 'include' });
      return response.json();
    },
  });

  const { data: waterProjects = [] } = useQuery<WaterProject[]>({
    queryKey: ["/api/water-projects"],
  });

  const { data: savedMaps = [] } = useQuery<any[]>({
    queryKey: ["/api/maps", activeProjectId],
    queryFn: async () => {
      if (!activeProjectId) return [];
      const response = await fetch(`/api/maps?waterProjectId=${activeProjectId}`, { 
        credentials: 'include' 
      });
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!activeProjectId,
  });

  const MAPBOX_TOKEN = mapboxTokenData?.token;

  const createLayerMutation = useMutation({
    mutationFn: async (layerData: any) => {
      return await apiRequest("POST", "/api/geojson-layers", layerData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/geojson-layers"] });
      toast({
        title: "Capa creada",
        description: "La capa GeoJSON se ha agregado exitosamente al mapa.",
      });
      setIsAddLayerOpen(false);
      setNewLayerName("");
      setNewLayerDescription("");
      setGeojsonInput("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "No se pudo crear la capa GeoJSON",
        variant: "destructive",
      });
    },
  });

  const toggleLayerVisibilityMutation = useMutation({
    mutationFn: async ({ id, isVisible }: { id: number; isVisible: boolean }) => {
      return await apiRequest("PUT", `/api/geojson-layers/${id}`, { isVisible });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/geojson-layers"] });
    },
  });

  const deleteLayerMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest("DELETE", `/api/geojson-layers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/geojson-layers"] });
      toast({
        title: "Capa eliminada",
        description: "La capa GeoJSON se ha eliminado del sistema.",
      });
    },
  });

  const saveMapMutation = useMutation({
    mutationFn: async (mapData: any) => {
      return await apiRequest("POST", "/api/maps", mapData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/maps"] });
      toast({
        title: "Mapa guardado",
        description: "El mapa se ha guardado exitosamente con todas sus capas visibles.",
      });
      setIsSaveMapOpen(false);
      setSaveMapName("");
      setSaveMapDescription("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "No se pudo guardar el mapa",
        variant: "destructive",
      });
    },
  });

  const handleCreateLayer = () => {
    if (!newLayerName || !geojsonInput) {
      toast({
        title: "Datos incompletos",
        description: "Por favor complete el nombre y los datos GeoJSON",
        variant: "destructive",
      });
      return;
    }

    try {
      const geojsonData = JSON.parse(geojsonInput);
      
      createLayerMutation.mutate({
        name: newLayerName,
        description: newLayerDescription,
        type: newLayerType,
        category: "custom",
        color: newLayerColor,
        geojsonData,
        isVisible: true,
        isPublic: true,
      });
    } catch (error) {
      toast({
        title: "Error de formato",
        description: "El GeoJSON proporcionado no es válido. Verifique el formato.",
        variant: "destructive",
      });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        setGeojsonInput(content);
        toast({
          title: "Archivo cargado",
          description: "El archivo GeoJSON se ha cargado correctamente.",
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "No se pudo leer el archivo GeoJSON",
          variant: "destructive",
        });
      }
    };
    reader.readAsText(file);
  };

  const centerMapOnLayer = (layer: GeojsonLayer) => {
    const geojsonData = layer.geojsonData as any;
    if (!geojsonData?.features || geojsonData.features.length === 0) return;

    let minLng = Infinity, maxLng = -Infinity;
    let minLat = Infinity, maxLat = -Infinity;

    geojsonData.features.forEach((feature: any) => {
      if (feature.geometry?.type === "Point") {
        const [lng, lat] = feature.geometry.coordinates;
        minLng = Math.min(minLng, lng);
        maxLng = Math.max(maxLng, lng);
        minLat = Math.min(minLat, lat);
        maxLat = Math.max(maxLat, lat);
      }
    });

    if (minLng !== Infinity) {
      const centerLng = (minLng + maxLng) / 2;
      const centerLat = (minLat + maxLat) / 2;
      const zoom = 10;

      setViewState({
        longitude: centerLng,
        latitude: centerLat,
        zoom,
      });

      toast({
        title: "Mapa centrado",
        description: `Vista ajustada a la capa "${layer.name}"`,
      });
    }
  };

  const handleSaveMap = () => {
    if (!saveMapName) {
      toast({
        title: "Nombre requerido",
        description: "Por favor ingrese un nombre para el mapa",
        variant: "destructive",
      });
      return;
    }

    if (!activeProjectId) {
      toast({
        title: "Proyecto requerido",
        description: "Seleccione un proyecto activo antes de guardar el mapa",
        variant: "destructive",
      });
      return;
    }

    const visibleLayers = layers.filter(l => l.isVisible);
    if (visibleLayers.length === 0) {
      toast({
        title: "Sin capas visibles",
        description: "Active al menos una capa antes de guardar el mapa",
        variant: "destructive",
      });
      return;
    }

    saveMapMutation.mutate({
      name: saveMapName,
      description: saveMapDescription,
      centerLat: viewState.latitude.toString(),
      centerLng: viewState.longitude.toString(),
      zoom: viewState.zoom,
      style: mapStyle,
      waterProjectId: activeProjectId,
      isPublic: true,
    });
  };

  const handleLoadMap = (mapId: number) => {
    const map = savedMaps.find((m: any) => m.id === mapId);
    if (!map) return;

    setViewState({
      latitude: parseFloat(map.centerLat),
      longitude: parseFloat(map.centerLng),
      zoom: map.zoom,
    });
    
    setMapStyle(map.style || "mapbox://styles/mapbox/streets-v12");
    setSelectedMapId(mapId);

    toast({
      title: "Mapa cargado",
      description: `Se ha cargado el mapa "${map.name}"`,
    });
  };

  const visibleLayers = layers.filter((layer) => layer.isVisible);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-950 dark:to-blue-950">
      <div className="w-full p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-2">
              Mapas Geoespaciales
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              Mapa interactivo de República Dominicana con capas GeoJSON personalizadas
            </p>
          </div>
          <div className="flex gap-2">
            <Dialog open={isSaveMapOpen} onOpenChange={setIsSaveMapOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-save-map" variant="outline" className="border-green-600 text-green-600 hover:bg-green-50">
                  <MapPin className="w-4 h-4 mr-2" />
                  Guardar Mapa
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Guardar Mapa Actual</DialogTitle>
                  <DialogDescription>
                    Guarda el mapa con todas las capas visibles actualmente
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div>
                    <Label htmlFor="map-name">Nombre del Mapa</Label>
                    <Input
                      id="map-name"
                      data-testid="input-map-name"
                      value={saveMapName}
                      onChange={(e) => setSaveMapName(e.target.value)}
                      placeholder="Ej: Mapa de Cobertura RD 2025"
                    />
                  </div>
                  <div>
                    <Label htmlFor="map-description">Descripción (opcional)</Label>
                    <Textarea
                      id="map-description"
                      data-testid="textarea-map-description"
                      value={saveMapDescription}
                      onChange={(e) => setSaveMapDescription(e.target.value)}
                      placeholder="Describe este mapa..."
                      rows={3}
                    />
                  </div>
                  <div className="bg-blue-50 p-3 rounded-lg text-sm text-blue-900">
                    <p className="font-medium mb-1">Este mapa incluirá:</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>{layers.filter(l => l.isVisible).length} capas visibles</li>
                      <li>Vista actual (zoom nivel {Math.round(viewState.zoom)})</li>
                      <li>Estilo de mapa seleccionado</li>
                    </ul>
                  </div>
                  <Button
                    onClick={handleSaveMap}
                    data-testid="button-confirm-save-map"
                    disabled={saveMapMutation.isPending}
                    className="w-full bg-green-600 hover:bg-green-700"
                  >
                    {saveMapMutation.isPending ? "Guardando..." : "Guardar Mapa"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            <Dialog open={isAddLayerOpen} onOpenChange={setIsAddLayerOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-add-layer" className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="w-4 h-4 mr-2" />
                  Agregar Capa
                </Button>
              </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Agregar Nueva Capa GeoJSON</DialogTitle>
                <DialogDescription>
                  Sube un archivo GeoJSON o pega los datos directamente para agregar una nueva capa al mapa
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div>
                  <Label htmlFor="layer-name">Nombre de la Capa</Label>
                  <Input
                    id="layer-name"
                    data-testid="input-layer-name"
                    value={newLayerName}
                    onChange={(e) => setNewLayerName(e.target.value)}
                    placeholder="Ej: Provincias de RD"
                  />
                </div>
                <div>
                  <Label htmlFor="layer-description">Descripción (opcional)</Label>
                  <Textarea
                    id="layer-description"
                    data-testid="input-layer-description"
                    value={newLayerDescription}
                    onChange={(e) => setNewLayerDescription(e.target.value)}
                    placeholder="Describe el contenido de esta capa..."
                    rows={2}
                  />
                </div>
                <div>
                  <Label htmlFor="layer-color">Color de la Capa</Label>
                  <div className="flex gap-2">
                    <Input
                      id="layer-color"
                      type="color"
                      data-testid="input-layer-color"
                      value={newLayerColor}
                      onChange={(e) => setNewLayerColor(e.target.value)}
                      className="w-20 h-10"
                    />
                    <Input
                      value={newLayerColor}
                      onChange={(e) => setNewLayerColor(e.target.value)}
                      placeholder="#3b82f6"
                      className="flex-1"
                    />
                  </div>
                </div>
                <div>
                  <Label>Subir Archivo GeoJSON</Label>
                  <Input
                    type="file"
                    accept=".geojson,.json"
                    data-testid="input-file-upload"
                    onChange={handleFileUpload}
                    className="cursor-pointer"
                  />
                </div>
                <div>
                  <Label htmlFor="geojson-data">Datos GeoJSON</Label>
                  <Textarea
                    id="geojson-data"
                    data-testid="textarea-geojson"
                    value={geojsonInput}
                    onChange={(e) => setGeojsonInput(e.target.value)}
                    placeholder='{"type":"FeatureCollection","features":[...]}'
                    rows={8}
                    className="font-mono text-sm"
                  />
                </div>
                <Button
                  onClick={handleCreateLayer}
                  data-testid="button-create-layer"
                  disabled={createLayerMutation.isPending}
                  className="w-full"
                >
                  {createLayerMutation.isPending ? "Creando..." : "Crear Capa"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-1 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Layers className="w-5 h-5" />
                  Capas Disponibles
                </CardTitle>
                <CardDescription>
                  {layers.length} capas totales • {visibleLayers.length} visibles
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
              {layersLoading ? (
                <p className="text-sm text-muted-foreground">Cargando capas...</p>
              ) : layers.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No hay capas disponibles. Agrega una nueva capa para comenzar.
                </p>
              ) : (
                layers.map((layer) => (
                  <Card key={layer.id} className="p-3">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h4 className="font-semibold text-sm flex items-center gap-2">
                            <div
                              className="w-4 h-4 rounded"
                              style={{ backgroundColor: layer.color ?? "#3b82f6" }}
                            />
                            {layer.name}
                          </h4>
                          {layer.description && (
                            <p className="text-xs text-muted-foreground mt-1">
                              {layer.description}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <Badge variant={layer.isVisible ? "default" : "secondary"} className="text-xs">
                          {layer.type}
                        </Badge>
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            data-testid={`button-center-layer-${layer.id}`}
                            onClick={() => centerMapOnLayer(layer)}
                            title="Centrar mapa en esta capa"
                          >
                            <Crosshair className="w-4 h-4 text-blue-500" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            data-testid={`button-toggle-layer-${layer.id}`}
                            onClick={() =>
                              toggleLayerVisibilityMutation.mutate({
                                id: layer.id,
                                isVisible: !layer.isVisible,
                              })
                            }
                          >
                            {layer.isVisible ? (
                              <Eye className="w-4 h-4" />
                            ) : (
                              <EyeOff className="w-4 h-4" />
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            data-testid={`button-delete-layer-${layer.id}`}
                            onClick={() => {
                              if (confirm("¿Estás seguro de eliminar esta capa?")) {
                                deleteLayerMutation.mutate(layer.id);
                              }
                            }}
                          >
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Card>
                ))
              )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="w-5 h-5" />
                  Mapas Guardados
                </CardTitle>
                <CardDescription>
                  {savedMaps.length} mapas guardados
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {savedMaps.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No hay mapas guardados. Guarda el mapa actual para poder reutilizarlo después.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {savedMaps.map((map: any) => (
                      <Card 
                        key={map.id} 
                        className={`p-3 cursor-pointer transition-colors ${
                          selectedMapId === map.id ? 'bg-blue-50 border-blue-500' : 'hover:bg-gray-50'
                        }`}
                        onClick={() => handleLoadMap(map.id)}
                      >
                        <div className="space-y-1">
                          <h4 className="font-semibold text-sm">{map.name}</h4>
                          {map.description && (
                            <p className="text-xs text-muted-foreground">{map.description}</p>
                          )}
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>Zoom: {map.zoom}</span>
                            <span>•</span>
                            <span>{new Date(map.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Apariencia del Mapa</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="map-style">Estilo Base</Label>
                  <Select value={mapStyle} onValueChange={setMapStyle}>
                    <SelectTrigger id="map-style" data-testid="select-map-style">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mapbox://styles/mapbox/streets-v12">Standard</SelectItem>
                      <SelectItem value="mapbox://styles/mapbox/outdoors-v12">Outdoors</SelectItem>
                      <SelectItem value="mapbox://styles/mapbox/light-v11">Light</SelectItem>
                      <SelectItem value="mapbox://styles/mapbox/dark-v11">Dark</SelectItem>
                      <SelectItem value="mapbox://styles/mapbox/satellite-v9">Satellite</SelectItem>
                      <SelectItem value="mapbox://styles/mapbox/satellite-streets-v12">Satellite Streets</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="border-t pt-4 space-y-4">
                  <h3 className="font-semibold text-sm">Personalización de Marcadores</h3>
                  
                  <div className="space-y-2">
                    <Label htmlFor="marker-radius">Radius: {markerRadius} px</Label>
                    <Input
                      id="marker-radius"
                      type="range"
                      min="8"
                      max="40"
                      step="2"
                      value={markerRadius}
                      onChange={(e) => setMarkerRadius(Number(e.target.value))}
                      data-testid="slider-marker-radius"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="marker-color">Color</Label>
                    <Input
                      id="marker-color"
                      type="color"
                      value={markerColor}
                      onChange={(e) => setMarkerColor(e.target.value)}
                      data-testid="input-marker-color"
                      className="h-10 w-full"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="marker-blur">Blur: {markerBlur}</Label>
                    <Input
                      id="marker-blur"
                      type="range"
                      min="0"
                      max="10"
                      step="1"
                      value={markerBlur}
                      onChange={(e) => setMarkerBlur(Number(e.target.value))}
                      data-testid="slider-marker-blur"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="marker-opacity">Opacity: {markerOpacity.toFixed(2)}</Label>
                    <Input
                      id="marker-opacity"
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={markerOpacity}
                      onChange={(e) => setMarkerOpacity(Number(e.target.value))}
                      data-testid="slider-marker-opacity"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="marker-stroke-color">Stroke Color</Label>
                    <Input
                      id="marker-stroke-color"
                      type="color"
                      value={markerStrokeColor}
                      onChange={(e) => setMarkerStrokeColor(e.target.value)}
                      data-testid="input-marker-stroke-color"
                      className="h-10 w-full"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="marker-stroke-width">Stroke Width: {markerStrokeWidth} px</Label>
                    <Input
                      id="marker-stroke-width"
                      type="range"
                      min="0"
                      max="8"
                      step="1"
                      value={markerStrokeWidth}
                      onChange={(e) => setMarkerStrokeWidth(Number(e.target.value))}
                      data-testid="slider-marker-stroke-width"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="marker-stroke-opacity">Stroke Opacity: {markerStrokeOpacity.toFixed(2)}</Label>
                    <Input
                      id="marker-stroke-opacity"
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={markerStrokeOpacity}
                      onChange={(e) => setMarkerStrokeOpacity(Number(e.target.value))}
                      data-testid="slider-marker-stroke-opacity"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>Mapa de República Dominicana</CardTitle>
              <CardDescription>
                {waterProjects.length} proyectos de agua • {visibleLayers.length} capas activas
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[600px] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800">
                {MAPBOX_TOKEN ? (
                  <Map
                    {...viewState}
                    onMove={(evt) => setViewState(evt.viewState)}
                    mapStyle={mapStyle}
                    mapboxAccessToken={MAPBOX_TOKEN}
                    data-testid="mapbox-map"
                  >
                    <NavigationControl position="top-right" />
                    <FullscreenControl position="top-right" />
                    <ScaleControl />

                    {/* Map Legend Toggle Button */}
                    {visibleLayers.length > 0 && (
                      <Button
                        size="sm"
                        variant={showLegend ? "default" : "secondary"}
                        className="absolute bottom-6 left-6 z-20 shadow-lg"
                        onClick={() => setShowLegend(!showLegend)}
                        data-testid="button-toggle-legend"
                      >
                        <Layers className="w-4 h-4 mr-2" />
                        {showLegend ? "Ocultar" : "Mostrar"} Leyenda
                      </Button>
                    )}

                    {/* Map Legend */}
                    {visibleLayers.length > 0 && showLegend && (
                      <div className="absolute bottom-16 left-6 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm rounded-lg shadow-xl border border-slate-200 dark:border-slate-700 p-4 max-w-xs z-10">
                        <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
                          <Layers className="w-4 h-4" />
                          Leyenda del Mapa
                        </h3>
                        <div className="space-y-2">
                          {visibleLayers.map((layer) => {
                            const geojsonData = layer.geojsonData as any;
                            const pointCount = geojsonData?.features?.filter((f: any) => f.geometry?.type === "Point").length || 0;
                            
                            return (
                              <div key={layer.id} className="flex items-center gap-2 text-sm">
                                <div
                                  className="rounded-full shadow-md flex-shrink-0"
                                  style={{ 
                                    width: `${markerRadius / 2}px`,
                                    height: `${markerRadius / 2}px`,
                                    backgroundColor: markerColor,
                                    opacity: markerOpacity,
                                    borderWidth: `${markerStrokeWidth}px`,
                                    borderStyle: 'solid',
                                    borderColor: markerStrokeColor,
                                  }}
                                />
                                <div className="flex-1 min-w-0">
                                  <div className="font-medium truncate">{layer.name}</div>
                                  {pointCount > 0 && (
                                    <div className="text-xs text-muted-foreground">{pointCount} punto{pointCount !== 1 ? 's' : ''}</div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {visibleLayers.map((layer) => {
                      const geojsonData = layer.geojsonData as any;
                      const features = geojsonData?.features || [];

                      return (
                        <div key={layer.id}>
                          {features.map((feature: any, idx: number) => {
                            if (feature.geometry?.type === "Point") {
                              const [lng, lat] = feature.geometry.coordinates;
                              return (
                                <Marker
                                  key={`${layer.id}-${idx}`}
                                  longitude={lng}
                                  latitude={lat}
                                >
                                  <div
                                    className="relative cursor-pointer hover:scale-110 transition-transform"
                                    data-testid={`marker-geojson-${layer.id}-${idx}`}
                                    onClick={() => {
                                      setSelectedFeature({ ...feature, layerColor: layer.color, layerName: layer.name });
                                      setIsFeatureDialogOpen(true);
                                    }}
                                    onMouseEnter={() => setHoveredFeature({ ...feature, layerColor: layer.color, layerName: layer.name })}
                                    onMouseLeave={() => setHoveredFeature(null)}
                                  >
                                    <div
                                      className="rounded-full shadow-xl"
                                      style={{ 
                                        width: `${markerRadius}px`,
                                        height: `${markerRadius}px`,
                                        backgroundColor: markerColor,
                                        filter: markerBlur > 0 ? `blur(${markerBlur}px)` : undefined,
                                        opacity: markerOpacity,
                                        borderWidth: `${markerStrokeWidth}px`,
                                        borderStyle: 'solid',
                                        borderColor: `${markerStrokeColor}${Math.round(markerStrokeOpacity * 255).toString(16).padStart(2, '0')}`,
                                      }}
                                    />
                                    {hoveredFeature?.properties?.nombre === feature.properties?.nombre && (
                                      <div className="absolute bottom-12 left-1/2 transform -translate-x-1/2 bg-black/90 text-white px-3 py-2 rounded-lg shadow-xl whitespace-nowrap z-50 pointer-events-none">
                                        <div className="text-sm font-semibold">{feature.properties?.nombre || "Sin nombre"}</div>
                                        {feature.properties?.provincia && (
                                          <div className="text-xs text-gray-300">{feature.properties.provincia}</div>
                                        )}
                                        {feature.properties?.estado && (
                                          <div className="text-xs text-blue-300 mt-1">{feature.properties.estado.replace(/_/g, " ")}</div>
                                        )}
                                        <div className="absolute -bottom-1 left-1/2 transform -translate-x-1/2 w-2 h-2 bg-black/90 rotate-45" />
                                      </div>
                                    )}
                                  </div>
                                </Marker>
                              );
                            }
                            return null;
                          })}
                        </div>
                      );
                    })}
                  </Map>
                ) : (
                  <div className="h-full flex items-center justify-center bg-slate-100 dark:bg-slate-900">
                    <div className="text-center space-y-2">
                      <MapPin className="w-12 h-12 text-slate-400 mx-auto" />
                      <p className="text-slate-600 dark:text-slate-400">
                        Token de Mapbox no configurado
                      </p>
                      <p className="text-sm text-slate-500">
                        Configura MAPBOX_ACCESS_TOKEN en las variables de entorno
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Feature Details Dialog */}
        <Dialog open={isFeatureDialogOpen} onOpenChange={setIsFeatureDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <div
                  className="w-5 h-5 rounded-full border-2 border-white shadow"
                  style={{ backgroundColor: selectedFeature?.layerColor ?? "#3b82f6" }}
                />
                {selectedFeature?.properties?.nombre || "Detalle del Punto"}
              </DialogTitle>
              <DialogDescription>
                Información completa del punto seleccionado
              </DialogDescription>
            </DialogHeader>

            {selectedFeature && (
              <div className="space-y-4">
                {/* Ubicación */}
                <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-lg space-y-2">
                  <h3 className="font-semibold text-sm text-slate-700 dark:text-slate-300">Ubicación</h3>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {selectedFeature.properties?.provincia && (
                      <div>
                        <span className="text-muted-foreground">Provincia:</span>
                        <p className="font-medium">{selectedFeature.properties.provincia}</p>
                      </div>
                    )}
                    {selectedFeature.properties?.municipio && (
                      <div>
                        <span className="text-muted-foreground">Municipio:</span>
                        <p className="font-medium">{selectedFeature.properties.municipio}</p>
                      </div>
                    )}
                    {selectedFeature.properties?.localidad && (
                      <div className="col-span-2">
                        <span className="text-muted-foreground">Localidad:</span>
                        <p className="font-medium">{selectedFeature.properties.localidad}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Información del Proyecto */}
                <div className="space-y-3">
                  {selectedFeature.properties?.id && (
                    <div>
                      <span className="text-sm text-muted-foreground">ID:</span>
                      <Badge className="ml-2">{selectedFeature.properties.id}</Badge>
                    </div>
                  )}
                  
                  {selectedFeature.properties?.fuente_hidrica && (
                    <div>
                      <span className="text-sm text-muted-foreground">Fuente Hídrica:</span>
                      <p className="font-medium">{selectedFeature.properties.fuente_hidrica}</p>
                    </div>
                  )}

                  {selectedFeature.properties?.estado && (
                    <div>
                      <span className="text-sm text-muted-foreground">Estado:</span>
                      <Badge variant={selectedFeature.properties.estado === "en_ejecución" ? "default" : "secondary"} className="ml-2">
                        {selectedFeature.properties.estado.replace(/_/g, " ")}
                      </Badge>
                    </div>
                  )}

                  {selectedFeature.properties?.ultima_muestra && (
                    <div>
                      <span className="text-sm text-muted-foreground">Última Muestra:</span>
                      <p className="font-medium">{selectedFeature.properties.ultima_muestra}</p>
                    </div>
                  )}

                  {selectedFeature.properties?.frecuencia_muestreo && (
                    <div>
                      <span className="text-sm text-muted-foreground">Frecuencia de Muestreo:</span>
                      <p className="font-medium">{selectedFeature.properties.frecuencia_muestreo}</p>
                    </div>
                  )}
                </div>

                {/* Actividades */}
                {selectedFeature.properties?.actividades && selectedFeature.properties.actividades.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-sm mb-2">Actividades</h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedFeature.properties.actividades.map((act: string, idx: number) => (
                        <Badge key={idx} variant="outline">{act}</Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Parámetros Clave */}
                {selectedFeature.properties?.parametros_clave && selectedFeature.properties.parametros_clave.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-sm mb-2">Parámetros Clave</h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedFeature.properties.parametros_clave.map((param: string, idx: number) => (
                        <Badge key={idx} variant="secondary">{param}</Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Nota */}
                {selectedFeature.properties?.nota && (
                  <div className="bg-blue-50 dark:bg-blue-950 p-3 rounded-lg">
                    <h3 className="font-semibold text-sm mb-1 text-blue-900 dark:text-blue-100">Nota</h3>
                    <p className="text-sm text-blue-800 dark:text-blue-200">{selectedFeature.properties.nota}</p>
                  </div>
                )}

                {/* Coordenadas */}
                {selectedFeature.geometry?.coordinates && (
                  <div className="text-xs text-muted-foreground border-t pt-3">
                    <span>Coordenadas: </span>
                    <code className="bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                      {selectedFeature.geometry.coordinates[1].toFixed(4)}, {selectedFeature.geometry.coordinates[0].toFixed(4)}
                    </code>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
