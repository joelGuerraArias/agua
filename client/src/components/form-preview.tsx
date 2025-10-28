import { useState, useEffect, useRef } from "react";
import { FormField } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Navigation, MapPin } from "lucide-react";

interface FormPreviewProps {
  fields: FormField[];
  onFieldRemove: (fieldId: string) => void;
  onFieldEdit?: (field: FormField) => void;
  onFieldUpdate?: (fieldId: string, updates: Partial<FormField>) => void;
}

export default function FormPreview({ fields, onFieldRemove, onFieldEdit, onFieldUpdate }: FormPreviewProps) {
  const [locationData, setLocationData] = useState<{[key: string]: {lat: string, lng: string}}>({});
  const [loadingLocation, setLoadingLocation] = useState<{[key: string]: boolean}>({});
  const [mapInstances, setMapInstances] = useState<{[key: string]: any}>({});
  const [markerInstances, setMarkerInstances] = useState<{[key: string]: any}>({});
  const [editingLabels, setEditingLabels] = useState<{[key: string]: boolean}>({});
  const [tempLabels, setTempLabels] = useState<{[key: string]: string}>({});
  const mapRefs = useRef<{[key: string]: HTMLDivElement | null}>({});
  const { toast } = useToast();

  // Funciones para editar etiquetas
  const startEditingLabel = (fieldId: string, currentLabel: string) => {
    setEditingLabels(prev => ({ ...prev, [fieldId]: true }));
    setTempLabels(prev => ({ ...prev, [fieldId]: currentLabel }));
  };

  const cancelEditingLabel = (fieldId: string) => {
    setEditingLabels(prev => ({ ...prev, [fieldId]: false }));
    setTempLabels(prev => {
      const newState = { ...prev };
      delete newState[fieldId];
      return newState;
    });
  };

  const saveLabel = (fieldId: string) => {
    const newLabel = tempLabels[fieldId]?.trim();
    if (newLabel && onFieldUpdate) {
      onFieldUpdate(fieldId, { label: newLabel });
    }
    setEditingLabels(prev => ({ ...prev, [fieldId]: false }));
    setTempLabels(prev => {
      const newState = { ...prev };
      delete newState[fieldId];
      return newState;
    });
  };

  const handleLabelKeyPress = (e: React.KeyboardEvent, fieldId: string) => {
    if (e.key === 'Enter') {
      saveLabel(fieldId);
    } else if (e.key === 'Escape') {
      cancelEditingLabel(fieldId);
    }
  };

  // Initialize maps for location fields
  useEffect(() => {
    const initializeMaps = async () => {
      const locationFields = fields.filter(field => field.type === 'location');
      
      for (const field of locationFields) {
        if (mapRefs.current[field.id] && !mapInstances[field.id]) {
          try {
            // Load CSS for Leaflet
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
            if (!document.querySelector(`link[href="${link.href}"]`)) {
              document.head.appendChild(link);
            }

            const L = await import('leaflet');
            
            // Configure Leaflet icons
            delete (L.Icon.Default.prototype as any)._getIconUrl;
            L.Icon.Default.mergeOptions({
              iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
              iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
              shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
            });

            // Dominican Republic center
            const defaultLat = 18.7357;
            const defaultLng = -70.1627;

            const map = L.map(mapRefs.current[field.id]!).setView([defaultLat, defaultLng], 8);

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
              attribution: '© OpenStreetMap contributors'
            }).addTo(map);

            // Add click event
            map.on('click', (e: any) => {
              const { lat, lng } = e.latlng;
              updateLocationData(field.id, lat.toFixed(6), lng.toFixed(6), L, map);
            });

            setMapInstances(prev => ({ ...prev, [field.id]: map }));
          } catch (error) {
            console.error('Error initializing map for field', field.id, error);
          }
        }
      }
    };

    initializeMaps();
  }, [fields]);

  const updateLocationData = (fieldId: string, lat: string, lng: string, L: any, map: any) => {
    setLocationData(prev => ({ 
      ...prev, 
      [fieldId]: { lat, lng } 
    }));

    // Remove existing marker
    if (markerInstances[fieldId]) {
      map.removeLayer(markerInstances[fieldId]);
    }

    // Add new marker
    const marker = L.marker([parseFloat(lat), parseFloat(lng)]).addTo(map);
    setMarkerInstances(prev => ({ ...prev, [fieldId]: marker }));

    toast({
      title: "Ubicación seleccionada",
      description: `Lat: ${lat}, Long: ${lng}`,
    });
  };

  const getCurrentLocation = async (fieldId: string) => {
    try {
      if (!navigator.geolocation) {
        toast({
          title: "Error",
          description: "Tu navegador no soporta geolocalización",
          variant: "destructive",
        });
        return;
      }

      setLoadingLocation(prev => ({ ...prev, [fieldId]: true }));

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

      const lat = position.coords.latitude.toFixed(6);
      const lng = position.coords.longitude.toFixed(6);
      
      setLocationData(prev => ({ 
        ...prev, 
        [fieldId]: { lat, lng } 
      }));
      
      setLoadingLocation(prev => ({ ...prev, [fieldId]: false }));

      // Update map if exists
      const map = mapInstances[fieldId];
      if (map) {
        const L = await import('leaflet');
        updateLocationData(fieldId, lat, lng, L, map);
        map.setView([parseFloat(lat), parseFloat(lng)], 12);
      }
      
      toast({
        title: "Ubicación obtenida",
        description: `Lat: ${lat}, Long: ${lng}`,
      });

    } catch (error: any) {
      setLoadingLocation(prev => ({ ...prev, [fieldId]: false }));
      let errorMessage = "No se pudo obtener la ubicación";
      
      if (error.code) {
        switch (error.code) {
          case 1:
            errorMessage = "Debes permitir el acceso a la ubicación";
            break;
          case 2:
            errorMessage = "Tu ubicación no está disponible";
            break;
          case 3:
            errorMessage = "Tiempo de espera agotado";
            break;
        }
      }
      
      toast({
        title: "Error de geolocalización",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const renderField = (field: FormField) => {
    const commonProps = {
      id: field.id,
      required: field.required,
    };

    switch (field.type) {
      case 'text':
        return (
          <Input
            {...commonProps}
            type="text"
            placeholder={field.placeholder}
            className="w-full"
          />
        );

      case 'number':
        return (
          <Input
            {...commonProps}
            type="number"
            placeholder={field.placeholder}
            min={field.validation?.min}
            max={field.validation?.max}
            className="w-full"
          />
        );

      case 'date':
        return (
          <Input
            {...commonProps}
            type="date"
            className="w-full"
          />
        );

      case 'textarea':
        return (
          <Textarea
            {...commonProps}
            placeholder={field.placeholder}
            className="w-full"
          />
        );

      case 'select':
        return (
          <Select>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Seleccione una opción" />
            </SelectTrigger>
            <SelectContent>
              {field.options?.map((option, index) => (
                <SelectItem key={index} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );

      case 'radio':
        return (
          <RadioGroup>
            {field.options?.map((option, index) => (
              <div key={index} className="flex items-center space-x-2">
                <RadioGroupItem value={option} id={`${field.id}-${index}`} />
                <Label htmlFor={`${field.id}-${index}`}>{option}</Label>
              </div>
            ))}
          </RadioGroup>
        );

      case 'checkbox':
        return (
          <div className="space-y-2">
            {field.options?.map((option, index) => (
              <div key={index} className="flex items-center space-x-2">
                <Checkbox id={`${field.id}-${index}`} />
                <Label htmlFor={`${field.id}-${index}`}>{option}</Label>
              </div>
            ))}
          </div>
        );

      case 'location':
        const currentLocation = locationData[field.id] || { lat: '', lng: '' };
        const isLoading = loadingLocation[field.id] || false;
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                step="any"
                placeholder="Latitud (ej: 18.4861)"
                value={currentLocation.lat}
                onChange={(e) => {
                  const lat = e.target.value;
                  setLocationData(prev => ({ 
                    ...prev, 
                    [field.id]: { ...prev[field.id] || { lng: '' }, lat } 
                  }));
                  
                  // Update map if both coordinates are valid
                  const lng = locationData[field.id]?.lng || '';
                  if (lat && lng && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(lng))) {
                    const map = mapInstances[field.id];
                    if (map) {
                      import('leaflet').then((L) => {
                        updateLocationData(field.id, lat, lng, L, map);
                        map.setView([parseFloat(lat), parseFloat(lng)], 12);
                      });
                    }
                  }
                }}
                className="w-full"
              />
              <Input
                type="number"
                step="any"
                placeholder="Longitud (ej: -69.9312)"
                value={currentLocation.lng}
                onChange={(e) => {
                  const lng = e.target.value;
                  setLocationData(prev => ({ 
                    ...prev, 
                    [field.id]: { ...prev[field.id] || { lat: '' }, lng } 
                  }));
                  
                  // Update map if both coordinates are valid
                  const lat = locationData[field.id]?.lat || '';
                  if (lat && lng && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(lng))) {
                    const map = mapInstances[field.id];
                    if (map) {
                      import('leaflet').then((L) => {
                        updateLocationData(field.id, lat, lng, L, map);
                        map.setView([parseFloat(lat), parseFloat(lng)], 12);
                      });
                    }
                  }
                }}
                className="w-full"
              />
            </div>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => getCurrentLocation(field.id)}
                disabled={isLoading}
                className="flex items-center gap-2"
              >
                <Navigation className="h-4 w-4" />
                {isLoading ? "Obteniendo..." : "Ubicación Actual"}
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => {
                  const lat = "18.4861";
                  const lng = "-69.9312";
                  setLocationData(prev => ({ ...prev, [field.id]: { lat, lng } }));
                  const map = mapInstances[field.id];
                  if (map) {
                    import('leaflet').then((L) => {
                      updateLocationData(field.id, lat, lng, L, map);
                      map.setView([parseFloat(lat), parseFloat(lng)], 12);
                    });
                  }
                }}
                className="flex items-center gap-2"
              >
                <MapPin className="h-4 w-4" />
                Santo Domingo
              </Button>
            </div>
            <div className="space-y-1">
              <Label className="text-sm text-gray-600">Mapa Interactivo</Label>
              <p className="text-xs text-gray-500">Haz clic en el mapa para seleccionar ubicación</p>
              <div 
                ref={(el) => {
                  mapRefs.current[field.id] = el;
                }}
                className="h-48 w-full rounded-lg border border-gray-300 bg-gray-100"
                style={{ minHeight: '192px' }}
              />
            </div>
          </div>
        );

      case 'file':
        return (
          <Input
            {...commonProps}
            type="file"
            className="w-full"
          />
        );

      default:
        return null;
    }
  };

  if (fields.length === 0) {
    return (
      <div className="border-2 border-gray-300 border-dashed rounded-lg p-6 min-h-96 flex items-center justify-center">
        <div className="text-center text-gray-500">
          <i className="fas fa-mouse-pointer text-4xl mb-4 text-gray-300"></i>
          <p className="text-lg font-medium mb-2">Arrastra campos aquí</p>
          <p className="text-sm">Construye tu formulario arrastrando campos desde la izquierda</p>
        </div>
      </div>
    );
  }

  return (
    <div className="border-2 border-gray-300 border-dashed rounded-lg p-6 min-h-96 space-y-4">
      {fields.map((field) => (
        <div key={field.id} className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center flex-1">
              {editingLabels[field.id] ? (
                <div className="flex items-center space-x-2 flex-1">
                  <Input
                    value={tempLabels[field.id] || ''}
                    onChange={(e) => setTempLabels(prev => ({ ...prev, [field.id]: e.target.value }))}
                    onKeyDown={(e) => handleLabelKeyPress(e, field.id)}
                    className="text-sm font-medium flex-1"
                    placeholder="Escribe la etiqueta del campo"
                    autoFocus
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => saveLabel(field.id)}
                    className="bg-green-500 hover:bg-green-600 text-white border-green-500 h-8 w-8 p-0 flex items-center justify-center"
                  >
                    ✓
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => cancelEditingLabel(field.id)}
                    className="bg-red-500 hover:bg-red-600 text-white border-red-500 h-8 w-8 p-0 flex items-center justify-center"
                  >
                    ✕
                  </Button>
                </div>
              ) : (
                <div 
                  className="flex items-center cursor-pointer hover:bg-gray-100 p-1 rounded flex-1"
                  onClick={() => startEditingLabel(field.id, field.label)}
                >
                  <Label className="text-sm font-medium text-gray-700 cursor-pointer">
                    {field.label}
                    {field.required && <span className="text-red-500 ml-1">*</span>}
                  </Label>
                  <i className="fas fa-edit text-xs text-gray-400 ml-2"></i>
                </div>
              )}
            </div>
            <div className="flex items-center space-x-2 ml-2">
              {onFieldEdit && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onFieldEdit(field)}
                  className="text-blue-600 hover:bg-blue-50 border-blue-300 h-8 px-3"
                  data-testid={`button-edit-field-${field.id}`}
                >
                  <i className="fas fa-cog text-sm mr-1"></i>
                  <span className="text-xs">Config</span>
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => onFieldRemove(field.id)}
                className="text-red-600 hover:bg-red-50 border-red-300 h-8 px-3"
                data-testid={`button-delete-field-${field.id}`}
              >
                <i className="fas fa-trash text-sm mr-1"></i>
                <span className="text-xs">Eliminar</span>
              </Button>
            </div>
          </div>
          {renderField(field)}
        </div>
      ))}
    </div>
  );
}
