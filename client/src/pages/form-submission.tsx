import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { MapPin, Navigation, Search } from "lucide-react";
import { useActiveProject } from "@/contexts/ActiveProjectContext";

export default function FormSubmission() {
  const [selectedForm, setSelectedForm] = useState("");
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { activeProjectId } = useActiveProject();

  // Detectar formulario desde la ruta dinámica o parámetros URL
  const [match, params] = useRoute("/form/:id");
  
  useEffect(() => {
    // Primero intentar obtener ID desde la ruta dinámica
    if (match && params?.id) {
      console.log('Setting form from route:', params.id);
      setSelectedForm(params.id);
      return;
    }
    
    // Si no hay ruta dinámica, intentar con parámetros URL
    const urlParams = new URLSearchParams(window.location.search);
    const formId = urlParams.get('form');
    if (formId && formId !== selectedForm) {
      console.log('Setting form from URL params:', formId);
      setSelectedForm(formId);
    }
  }, [match, params]);

  // Debug log para ver el estado del selectedForm
  console.log('Current selectedForm:', selectedForm, 'Match:', match, 'Params:', params);

  const { data: forms = [] } = useQuery({
    queryKey: ["/api/forms"],
  });

  // Filtrar formularios por proyecto activo
  const filteredForms = forms.filter((form: any) => {
    // Si no hay proyecto activo, mostrar todos los formularios
    if (!activeProjectId) return true;
    // Mostrar solo formularios del proyecto activo
    return form.waterProjectId === activeProjectId;
  });

  const { data: selectedFormData } = useQuery({
    queryKey: ["/api/forms", selectedForm],
    queryFn: async () => {
      if (!selectedForm) return null;
      try {
        const response = await fetch(`/api/forms/${selectedForm}`);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        const data = await response.json();
        return data;
      } catch (error) {
        console.error('Error fetching form:', error);
        throw error;
      }
    },
    enabled: !!selectedForm,
  });

  // Inicializar el mapa
  useEffect(() => {
    const initMap = async () => {
      if (!mapRef.current) return;

      try {
        // Cargar CSS de Leaflet dinámicamente
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);

        const L = await import('leaflet');
        
        // Configurar íconos de Leaflet
        delete (L.Icon.Default.prototype as any)._getIconUrl;
        L.Icon.Default.mergeOptions({
          iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
          iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
          shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        });

        // República Dominicana centro aproximado
        const defaultLat = 18.7357;
        const defaultLng = -70.1627;

        const map = L.map(mapRef.current).setView([defaultLat, defaultLng], 8);

        // Agregar capa de mapa base
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap contributors'
        }).addTo(map);

        mapInstanceRef.current = map;

        // Agregar evento de clic en el mapa
        map.on('click', (e: any) => {
          const { lat, lng } = e.latlng;
          setLatitude(lat.toFixed(6));
          setLongitude(lng.toFixed(6));
          
          // Actualizar marcador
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
        console.error('Error cargando el mapa:', error);
      }
    };

    initMap();

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [toast]);

  // Actualizar marcador cuando cambien las coordenadas
  useEffect(() => {
    if (mapInstanceRef.current && latitude && longitude) {
      const lat = parseFloat(latitude);
      const lng = parseFloat(longitude);
      
      if (!isNaN(lat) && !isNaN(lng)) {
        // Remover marcador anterior
        if (markerRef.current) {
          try {
            mapInstanceRef.current.removeLayer(markerRef.current);
          } catch (e) {
            console.log('Error removiendo marcador anterior:', e);
          }
        }
        
        // Agregar nuevo marcador
        import('leaflet').then((L) => {
          try {
            markerRef.current = L.marker([lat, lng]).addTo(mapInstanceRef.current);
            mapInstanceRef.current.setView([lat, lng], 12);
          } catch (e) {
            console.log('Error agregando marcador:', e);
          }
        });
      }
    }
  }, [latitude, longitude]);

  const submitFormMutation = useMutation({
    mutationFn: async (submissionData: {
      formId: number;
      data: Record<string, any>;
      latitude?: number;
      longitude?: number;
    }) => {
      return await apiRequest("POST", "/api/form-submissions", submissionData);
    },
    onSuccess: () => {
      toast({
        title: "Enviado",
        description: "El formulario se ha enviado correctamente",
      });
      setFormData({});
      setLatitude("");
      setLongitude("");
      setSelectedForm("");
      queryClient.invalidateQueries({ queryKey: ["/api/form-submissions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: "No se pudo enviar el formulario: " + error.message,
        variant: "destructive",
      });
    },
  });

  const getCurrentLocation = async () => {
    try {
      if (!navigator.geolocation) {
        toast({
          title: "Error",
          description: "Tu navegador no soporta geolocalización",
          variant: "destructive",
        });
        return;
      }

      setIsGettingLocation(true);

      // Verificar permisos primero
      if ('permissions' in navigator) {
        const permission = await navigator.permissions.query({ name: 'geolocation' });
        if (permission.state === 'denied') {
          setIsGettingLocation(false);
          toast({
            title: "Permisos requeridos",
            description: "Debes permitir el acceso a la ubicación en la configuración del navegador",
            variant: "destructive",
          });
          return;
        }
      }

      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          resolve,
          reject,
          {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0,
          }
        );
      });

      setLatitude(position.coords.latitude.toFixed(6));
      setLongitude(position.coords.longitude.toFixed(6));
      setIsGettingLocation(false);
      toast({
        title: "Ubicación obtenida",
        description: `Lat: ${position.coords.latitude.toFixed(6)}, Long: ${position.coords.longitude.toFixed(6)}`,
      });

    } catch (error: any) {
      setIsGettingLocation(false);
      let errorMessage = "No se pudo obtener la ubicación";
      
      if (error.code) {
        switch (error.code) {
          case 1: // PERMISSION_DENIED
            errorMessage = "Debes permitir el acceso a la ubicación. Verifica los permisos del navegador.";
            break;
          case 2: // POSITION_UNAVAILABLE
            errorMessage = "Tu ubicación no está disponible. Verifica tu conexión GPS/WiFi.";
            break;
          case 3: // TIMEOUT
            errorMessage = "Tiempo de espera agotado. Intenta de nuevo.";
            break;
        }
      }
      
      toast({
        title: "Error de geolocalización",
        description: errorMessage,
        variant: "destructive",
      });
      
      console.error("Error de geolocalización:", error);
    }
  };

  // Función para extraer coordenadas de enlaces de Google Maps
  const parseGoogleMapsUrl = (url: string): { lat: number; lng: number } | null => {
    try {
      // Patrón para coordenadas en formato decimal
      const decimalPattern = /(@|place\/)(-?\d+\.?\d*),(-?\d+\.?\d*)/;
      const decimalMatch = url.match(decimalPattern);
      
      if (decimalMatch) {
        return {
          lat: parseFloat(decimalMatch[2]),
          lng: parseFloat(decimalMatch[3])
        };
      }
      
      // Patrón para coordenadas en formato DMS (grados, minutos, segundos)
      const dmsPattern = /(\d+)%C2%B0(\d+)'([\d.]+)%22([NS])\+(\d+)%C2%B0(\d+)'([\d.]+)%22([EW])/;
      const dmsMatch = url.match(dmsPattern);
      
      if (dmsMatch) {
        const latDeg = parseInt(dmsMatch[1]);
        const latMin = parseInt(dmsMatch[2]);
        const latSec = parseFloat(dmsMatch[3]);
        const latDir = dmsMatch[4];
        
        const lngDeg = parseInt(dmsMatch[5]);
        const lngMin = parseInt(dmsMatch[6]);
        const lngSec = parseFloat(dmsMatch[7]);
        const lngDir = dmsMatch[8];
        
        let lat = latDeg + latMin/60 + latSec/3600;
        let lng = lngDeg + lngMin/60 + lngSec/3600;
        
        if (latDir === 'S') lat = -lat;
        if (lngDir === 'W') lng = -lng;
        
        return { lat, lng };
      }
      
      return null;
    } catch (error) {
      console.error('Error parsing Google Maps URL:', error);
      return null;
    }
  };

  // Función para buscar ubicaciones usando Nominatim (OpenStreetMap)
  const searchLocation = async (query: string) => {
    if (!query.trim()) {
      toast({
        title: "Error",
        description: "Ingresa una ubicación o enlace de Google Maps para buscar",
        variant: "destructive",
      });
      return;
    }

    setIsSearching(true);
    
    try {
      // Primero verificar si es un enlace de Google Maps
      if (query.includes('google.com/maps')) {
        const coords = parseGoogleMapsUrl(query);
        if (coords) {
          setLatitude(coords.lat.toString());
          setLongitude(coords.lng.toString());
          
          toast({
            title: "Ubicación encontrada",
            description: `Coordenadas extraídas del enlace de Google Maps`,
          });
          setIsSearching(false);
          setSearchQuery("");
          return;
        }
      }
      
      // Buscar por nombre usando Nominatim
      const encodedQuery = encodeURIComponent(query);
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodedQuery}&limit=1&addressdetails=1`;
      
      console.log('Searching for:', query);
      console.log('URL:', url);
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': 'MEPYD-DataApp/1.0'
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const responseText = await response.text();
      let results;
      
      try {
        results = JSON.parse(responseText);
        console.log('Search results:', results);
      } catch (parseError) {
        console.error('Error parsing search response:', parseError);
        throw new Error('Invalid response from location service');
      }
      
      if (Array.isArray(results) && results.length > 0) {
        const result = results[0];
        const lat = parseFloat(result.lat);
        const lng = parseFloat(result.lon);
        
        if (!isNaN(lat) && !isNaN(lng)) {
          setLatitude(lat.toString());
          setLongitude(lng.toString());
          
          toast({
            title: "Ubicación encontrada",
            description: `${result.display_name || 'Ubicación encontrada'}`,
          });
          setSearchQuery("");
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
        description: `No se pudo buscar la ubicación: ${error instanceof Error ? error.message : 'Error desconocido'}`,
        variant: "destructive",
      });
    } finally {
      setIsSearching(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedForm) {
      toast({
        title: "Error",
        description: "Selecciona un formulario",
        variant: "destructive",
      });
      return;
    }

    const submissionData = {
      formId: parseInt(selectedForm),
      data: {
        ...formData,
        ...(latitude && longitude && {
          ubicacion: {
            latitud: parseFloat(latitude),
            longitud: parseFloat(longitude),
          },
        }),
      },
      ...(latitude && longitude && {
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
      }),
    };

    submitFormMutation.mutate(submissionData);
  };

  const renderFormField = (field: any) => {
    const value = formData[field.id] || "";
    
    switch (field.type) {
      case "text":
      case "email":
        return (
          <div key={field.id} className="space-y-2">
            <Label htmlFor={field.id}>
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </Label>
            <Input
              id={field.id}
              type={field.type}
              placeholder={field.placeholder}
              value={value}
              onChange={(e) => setFormData(prev => ({ ...prev, [field.id]: e.target.value }))}
              required={field.required}
            />
          </div>
        );
      
      case "number":
        return (
          <div key={field.id} className="space-y-2">
            <Label htmlFor={field.id}>
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </Label>
            <Input
              id={field.id}
              type="number"
              placeholder={field.placeholder}
              value={value}
              onChange={(e) => setFormData(prev => ({ ...prev, [field.id]: e.target.value }))}
              required={field.required}
              min={field.validation?.min}
              max={field.validation?.max}
            />
          </div>
        );
      
      case "textarea":
        return (
          <div key={field.id} className="space-y-2">
            <Label htmlFor={field.id}>
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </Label>
            <Textarea
              id={field.id}
              placeholder={field.placeholder}
              value={value}
              onChange={(e) => setFormData(prev => ({ ...prev, [field.id]: e.target.value }))}
              required={field.required}
            />
          </div>
        );
      
      case "select":
        return (
          <div key={field.id} className="space-y-2">
            <Label htmlFor={field.id}>
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </Label>
            <Select value={value} onValueChange={(val) => setFormData(prev => ({ ...prev, [field.id]: val }))}>
              <SelectTrigger>
                <SelectValue placeholder={field.placeholder || "Seleccionar opción"} />
              </SelectTrigger>
              <SelectContent>
                {field.options?.map((option: string, index: number) => (
                  <SelectItem key={index} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        );
      
      case "date":
        return (
          <div key={field.id} className="space-y-2">
            <Label htmlFor={field.id}>
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </Label>
            <Input
              id={field.id}
              type="date"
              value={value}
              onChange={(e) => setFormData(prev => ({ ...prev, [field.id]: e.target.value }))}
              required={field.required}
            />
          </div>
        );
      
      default:
        return null;
    }
  };

  const formFields = (() => {
    if (!selectedFormData || typeof selectedFormData !== 'object') return [];
    
    try {
      console.log('Selected form data:', selectedFormData);
      
      // Si es un objeto directo con fields
      if ('fields' in selectedFormData && selectedFormData.fields !== null && selectedFormData.fields !== undefined) {
        if (typeof selectedFormData.fields === 'string') {
          // Verificar que no esté vacío antes de parsear
          const fieldsStr = selectedFormData.fields.trim();
          if (fieldsStr && fieldsStr !== 'undefined' && fieldsStr !== 'null' && fieldsStr !== '') {
            try {
              const parsed = JSON.parse(fieldsStr);
              return Array.isArray(parsed) ? parsed : [];
            } catch (parseError) {
              console.error('JSON parse error for fields string:', parseError, 'Raw string:', fieldsStr);
              return [];
            }
          }
          return [];
        } else if (Array.isArray(selectedFormData.fields)) {
          return selectedFormData.fields;
        } else if (typeof selectedFormData.fields === 'object') {
          // Si fields es un objeto, convertirlo a array
          return Object.values(selectedFormData.fields);
        }
      }
      
      return [];
    } catch (error) {
      console.error('Error processing form fields:', error, selectedFormData);
      return [];
    }
  })();

  // Determinar el título basado en si es una página individual de formulario
  const pageTitle = match && selectedFormData 
    ? `Formulario: ${selectedFormData.name}` 
    : "Envío de Formularios";
  
  const pageSubtitle = match && selectedFormData
    ? selectedFormData.description || "Complete este formulario para enviar datos"
    : "Completa y envía formularios de recolección de datos";

  return (
    <div className="p-6 overflow-y-auto scrollbar-thin h-full">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">{pageTitle}</h1>
        <p className="text-gray-600 mt-2">{pageSubtitle}</p>
        {match && selectedFormData && (
          <div className="mt-2 flex items-center gap-2 text-sm text-gray-500">
            <span>Proyecto: {selectedFormData.projectName || 'No especificado'}</span>
            <span>•</span>
            <span>Estado: {selectedFormData.status === 'active' ? 'Activo' : 'Borrador'}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Formulario Principal */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Formulario de Recolección
            </CardTitle>
          </CardHeader>
          <CardContent className="max-h-96 overflow-y-auto scrollbar-thin">
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Selección de Formulario - Solo mostrar si no es una página individual */}
              {!match && (
                <div className="space-y-4">
                  {activeProjectId && (
                    <div className="bg-blue-50 border border-blue-200 rounded-md p-3 text-sm text-blue-800">
                      <i className="fas fa-info-circle mr-2"></i>
                      Mostrando solo formularios del proyecto activo
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="form-select">Seleccionar Formulario *</Label>
                    <Select value={selectedForm} onValueChange={setSelectedForm}>
                      <SelectTrigger>
                        <SelectValue placeholder="Elegir formulario..." />
                      </SelectTrigger>
                      <SelectContent>
                        {filteredForms.length === 0 ? (
                          <div className="px-2 py-6 text-center text-sm text-gray-500">
                            {activeProjectId 
                              ? "No hay formularios para este proyecto" 
                              : "No hay formularios disponibles"}
                          </div>
                        ) : (
                          (filteredForms as any[]).map((form: any) => (
                            <SelectItem key={form.id} value={form.id.toString()}>
                              {form.name}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {/* Botón de envío - visible después del selector */}
                  <div className="pt-2 border-t border-gray-200">
                    <div className="mb-3">
                      <p className="text-sm font-medium text-gray-700 mb-1">Estado del formulario:</p>
                      <p className="text-xs text-gray-500">
                        {selectedForm ? `Formulario ${selectedForm} seleccionado` : 'Selecciona un formulario para continuar'}
                      </p>
                    </div>
                    <Button
                      type="submit"
                      className="w-full bg-primary hover:bg-primary-dark text-white font-semibold py-3"
                      disabled={submitFormMutation.isPending || !selectedForm}
                    >
                      {submitFormMutation.isPending ? (
                        <>
                          <i className="fas fa-spinner fa-spin mr-2"></i>
                          Enviando...
                        </>
                      ) : (
                        <>
                          <i className="fas fa-paper-plane mr-2"></i>
                          {selectedForm ? 'Enviar Formulario' : 'Selecciona un formulario'}
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )}

              {/* Campos del formulario seleccionado */}
              {selectedForm && (
                <div className="space-y-4 pt-4 border-t">
                  <h3 className="font-semibold text-lg">Campos del Formulario</h3>
                  {formFields.length > 0 ? (
                    <div className="space-y-4">
                      {formFields.map((field, index) => {
                        try {
                          return renderFormField(field);
                        } catch (error) {
                          console.error('Error rendering field:', field, error);
                          return (
                            <div key={`error-${index}`} className="bg-red-50 p-3 rounded border border-red-200">
                              <p className="text-red-800 text-sm">Error al cargar campo: {field?.label || 'Campo desconocido'}</p>
                            </div>
                          );
                        }
                      })}
                    </div>
                  ) : (
                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                      <p className="text-blue-800 font-medium">Formulario seleccionado: {(forms as any[]).find((f: any) => f.id.toString() === selectedForm)?.name}</p>
                      <p className="text-blue-600 text-sm mt-1">
                        Este formulario no tiene campos personalizados definidos. Los campos estándar de ubicación aparecerán abajo.
                      </p>
                      <p className="text-blue-600 text-sm mt-1">
                        Para agregar campos personalizados, ve al "Constructor de Formularios" en el menú lateral.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Campos de ubicación */}
              <div className="space-y-4 pt-4 border-t">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-lg">Ubicación Geográfica</h3>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setLatitude("18.4861");
                        setLongitude("-69.9312");
                        toast({
                          title: "Ubicación de prueba",
                          description: "Coordenadas de Santo Domingo establecidas",
                        });
                      }}
                      className="flex items-center gap-2"
                    >
                      <MapPin className="h-4 w-4" />
                      Usar Santo Domingo
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={getCurrentLocation}
                      disabled={isGettingLocation}
                      className="flex items-center gap-2"
                    >
                      <Navigation className="h-4 w-4" />
                      {isGettingLocation ? "Obteniendo..." : "Ubicación Actual"}
                    </Button>
                  </div>
                </div>

                {/* Campo de búsqueda de ubicación */}
                <div className="space-y-2">
                  <Label htmlFor="location-search">Buscar Ubicación</Label>
                  <div className="flex gap-2">
                    <Input
                      id="location-search"
                      type="text"
                      placeholder="Ej: Santo Domingo, RD o pega enlace de Google Maps"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          searchLocation(searchQuery);
                        }
                      }}
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => searchLocation(searchQuery)}
                      disabled={isSearching}
                      className="flex items-center gap-2"
                    >
                      <Search className="h-4 w-4" />
                      {isSearching ? "Buscando..." : "Buscar"}
                    </Button>
                  </div>
                  <p className="text-xs text-gray-500">
                    Puedes buscar por nombre de lugar o pegar un enlace de Google Maps
                  </p>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="latitude">Latitud</Label>
                    <Input
                      id="latitude"
                      type="number"
                      step="any"
                      placeholder="Ej: 18.4861"
                      value={latitude}
                      onChange={(e) => {
                        setLatitude(e.target.value);
                        
                        // Update map if both coordinates are valid
                        const lng = longitude;
                        if (e.target.value && lng && !isNaN(parseFloat(e.target.value)) && !isNaN(parseFloat(lng))) {
                          if (mapInstanceRef.current) {
                            try {
                              import('leaflet').then((L) => {
                                if (markerRef.current) {
                                  mapInstanceRef.current.removeLayer(markerRef.current);
                                }
                                markerRef.current = L.marker([parseFloat(e.target.value), parseFloat(lng)]).addTo(mapInstanceRef.current);
                                mapInstanceRef.current.setView([parseFloat(e.target.value), parseFloat(lng)], 12);
                              });
                            } catch (error) {
                              console.log('Error updating map:', error);
                            }
                          }
                        }
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="longitude">Longitud</Label>
                    <Input
                      id="longitude"
                      type="number"
                      step="any"
                      placeholder="Ej: -69.9312"
                      value={longitude}
                      onChange={(e) => {
                        setLongitude(e.target.value);
                        
                        // Update map if both coordinates are valid
                        const lat = latitude;
                        if (lat && e.target.value && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(e.target.value))) {
                          if (mapInstanceRef.current) {
                            try {
                              import('leaflet').then((L) => {
                                if (markerRef.current) {
                                  mapInstanceRef.current.removeLayer(markerRef.current);
                                }
                                markerRef.current = L.marker([parseFloat(lat), parseFloat(e.target.value)]).addTo(mapInstanceRef.current);
                                mapInstanceRef.current.setView([parseFloat(lat), parseFloat(e.target.value)], 12);
                              });
                            } catch (error) {
                              console.log('Error updating map:', error);
                            }
                          }
                        }
                      }}
                    />
                  </div>
                </div>

                {/* Mapa interactivo */}
                <div className="space-y-2">
                  <Label>Mapa Interactivo</Label>
                  <p className="text-sm text-gray-600 mb-2">
                    Haz clic en el mapa para seleccionar una ubicación
                  </p>
                  <div 
                    ref={mapRef} 
                    className="h-64 w-full rounded-lg border border-gray-300"
                    style={{ minHeight: '250px' }}
                  />
                </div>
              </div>


            </form>
          </CardContent>
        </Card>

        {/* Panel de información */}
        <Card>
          <CardHeader>
            <CardTitle>Información sobre Geolocalización</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h4 className="font-semibold mb-2">Solución de problemas de ubicación</h4>
              <div className="text-sm text-gray-600 space-y-2">
                <p><strong>Si no funciona "Ubicación Actual":</strong></p>
                <ol className="list-decimal list-inside space-y-1 ml-2">
                  <li>Verifica que hayas permitido el acceso a la ubicación</li>
                  <li>Revisa el ícono de ubicación en la barra de direcciones</li>
                  <li>Asegúrate de estar usando HTTPS (conexión segura)</li>
                  <li>Intenta recargar la página y permitir nuevamente</li>
                  <li>Usa "Usar Santo Domingo" como prueba rápida</li>
                </ol>
              </div>
            </div>

            <div>
              <h4 className="font-semibold mb-2">Búsqueda de Ubicaciones</h4>
              <p className="text-sm text-gray-600 mb-4">
                Puedes buscar ubicaciones de varias maneras:
              </p>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• <strong>Por nombre:</strong> "Santo Domingo, República Dominicana"</li>
                <li>• <strong>Por dirección:</strong> "Calle El Conde, Zona Colonial"</li>
                <li>• <strong>Enlaces de Google Maps:</strong> Copia y pega cualquier enlace</li>
                <li>• <strong>Coordenadas manuales:</strong> Ingresa lat/lng directamente</li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold mb-2">Coordenadas de Referencia</h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• <strong>Santo Domingo:</strong> 18.4861, -69.9312</li>
                <li>• <strong>Santiago:</strong> 19.4515, -70.6970</li>
                <li>• <strong>Puerto Plata:</strong> 19.7932, -70.6916</li>
                <li>• <strong>La Romana:</strong> 18.4273, -68.9728</li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold mb-2">Para usar una API de ubicación</h4>
              <p className="text-sm text-gray-600">
                Si necesitas servicios avanzados de geolocalización, puedes usar APIs como:
              </p>
              <ul className="text-sm text-gray-600 space-y-1 mt-2">
                <li>• <strong>Google Maps API:</strong> Requiere clave API de Google Cloud</li>
                <li>• <strong>OpenStreetMap:</strong> Servicio gratuito sin API key</li>
                <li>• <strong>MapBox:</strong> Requiere token de acceso</li>
              </ul>
            </div>

            {latitude && longitude && (
              <div className="bg-green-50 p-3 rounded-lg">
                <h4 className="font-semibold text-green-800 mb-1">Ubicación Actual</h4>
                <p className="text-sm text-green-700">
                  Lat: {latitude}, Long: {longitude}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}