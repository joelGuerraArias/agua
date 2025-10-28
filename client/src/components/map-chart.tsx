import { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface MapChartProps {
  title: string;
  subtitle?: string;
  data?: any[];
  height?: string;
  mapType?: 'heat' | 'cluster' | 'coverage' | 'density';
  onExport?: () => void;
}

export default function MapChart({ 
  title, 
  subtitle, 
  data = [], 
  height = 'h-96',
  mapType = 'cluster',
  onExport 
}: MapChartProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [mapInstance, setMapInstance] = useState<any>(null);
  const [markers, setMarkers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Mapa de coordenadas de provincias de República Dominicana
  const provinciasRD = {
    "Santo Domingo": { lat: 18.4861, lng: -69.9312, region: "Nacional" },
    "Santiago": { lat: 19.4515, lng: -70.6969, region: "Norte" },
    "San Juan": { lat: 18.2367, lng: -71.1337, region: "Sur" },
    "Monte Cristi": { lat: 19.8803, lng: -71.0486, region: "Norte" },
    "La Romana": { lat: 18.6152, lng: -68.9868, region: "Este" },
    "Puerto Plata": { lat: 19.2833, lng: -70.5167, region: "Norte" },
    "Azua": { lat: 18.6667, lng: -70.1667, region: "Sur" },
    "Barahona": { lat: 18.0833, lng: -71.2333, region: "Sur" },
    "La Vega": { lat: 19.2167, lng: -70.5333, region: "Norte" },
    "San Pedro de Macorís": { lat: 18.5204, lng: -69.0492, region: "Este" },
    "Baní": { lat: 18.2806, lng: -70.3306, region: "Sur" },
    "Moca": { lat: 19.3833, lng: -70.5167, region: "Norte" },
    "San Francisco de Macorís": { lat: 19.3000, lng: -70.2500, region: "Norte" },
    "Higüey": { lat: 18.6150, lng: -68.7075, region: "Este" },
    "Nagua": { lat: 19.3833, lng: -69.8500, region: "Norte" }
  };

  // Función para interpretar datos del sheet y convertirlos en ubicaciones
  const interpretSheetData = (rawData: any) => {
    if (!rawData) return [];
    
    // Check if it's GeoJSON format
    if (rawData.type === 'FeatureCollection' && rawData.features) {
      return rawData.features.map((feature: any, index: number) => {
        const coords = feature.geometry.coordinates;
        const props = feature.properties || {};
        
        // Try to find a name from various common property fields
        const possibleNameFields = [
          'name', 'nombre', 'Name', 'NOMBRE', 'NAME',
          'title', 'titulo', 'label', 'etiqueta',
          'location', 'ubicacion', 'lugar',
          'place', 'sitio', 'zone', 'zona',
          'community', 'comunidad', 'village', 'poblado',
          'project', 'proyecto', 'obra',
          'description', 'descripcion'
        ];
        
        let displayName = 'Ubicación';
        for (const field of possibleNameFields) {
          if (props[field] && typeof props[field] === 'string' && props[field].trim()) {
            displayName = props[field].trim();
            break;
          }
        }
        
        // If still no name found, use first non-empty string property or index
        if (displayName === 'Ubicación') {
          const firstStringProp = Object.values(props).find(v => typeof v === 'string' && v.trim());
          displayName = firstStringProp || `Punto ${index + 1}`;
        }
        
        return {
          lat: coords[1], // GeoJSON usa [lng, lat]
          lng: coords[0],
          name: displayName,
          value: feature.properties?.value || feature.properties?.valor || 50,
          region: feature.properties?.region || feature.properties?.provincia || 'Nacional'
        };
      });
    }
    
    // Si los datos vienen como array
    if (Array.isArray(rawData)) {
      if (rawData.length === 0) return [];
      
      // Si los datos vienen como array simple de números
      if (typeof rawData[0] === 'number') {
        const provincias = Object.keys(provinciasRD);
        return rawData.slice(0, provincias.length).map((value, index) => ({
          lat: Object.values(provinciasRD)[index].lat,
          lng: Object.values(provinciasRD)[index].lng,
          name: provincias[index],
          value: typeof value === 'number' ? value : 0,
          region: Object.values(provinciasRD)[index].region
        }));
      }
      
      // Si los datos vienen con estructura más compleja
      return rawData.map((item: any, index) => {
        const provinciaKey = item.name || item.provincia || Object.keys(provinciasRD)[index % Object.keys(provinciasRD).length];
        const coordenadas = provinciasRD[provinciaKey as keyof typeof provinciasRD] || Object.values(provinciasRD)[index % Object.values(provinciasRD).length];
        
        return {
          lat: coordenadas.lat,
          lng: coordenadas.lng,
          name: provinciaKey,
          value: item.value || item.datos || item.cantidad || 0,
          region: coordenadas.region
        };
      });
    }
    
    return [];
  };

  // Datos de ejemplo con provincias dominicanas
  const defaultLocations = [
    { lat: 18.4861, lng: -69.9312, name: "Santo Domingo", value: 145, region: "Nacional" },
    { lat: 19.4515, lng: -70.6969, name: "Santiago", value: 89, region: "Norte" },
    { lat: 18.2367, lng: -71.1337, name: "San Juan", value: 34, region: "Sur" },
    { lat: 19.8803, lng: -71.0486, name: "Monte Cristi", value: 23, region: "Norte" },
    { lat: 18.6152, lng: -68.9868, name: "La Romana", value: 67, region: "Este" },
    { lat: 19.2957, lng: -69.0833, name: "Nagua", value: 28, region: "Norte" },
    { lat: 18.5204, lng: -69.0492, name: "San Pedro de Macorís", value: 45, region: "Este" },
    { lat: 19.2833, lng: -70.5167, name: "Puerto Plata", value: 78, region: "Norte" },
    { lat: 18.6667, lng: -70.1667, name: "Azua", value: 19, region: "Sur" },
    { lat: 18.0833, lng: -71.2333, name: "Barahona", value: 41, region: "Sur" }
  ];

  const getMarkerColor = (region: string) => {
    const colors = {
      Nacional: '#0066CC',
      Norte: '#28A745', 
      Sur: '#FD7E14',
      Este: '#007BFF',
      Oeste: '#6F42C1'
    };
    return colors[region as keyof typeof colors] || '#666666';
  };

  const getMapTypeDescription = () => {
    const descriptions = {
      heat: 'Mapa de calor mostrando concentración de datos',
      cluster: 'Agrupación de puntos por densidad geográfica',
      coverage: 'Análisis de cobertura territorial',
      density: 'Densidad de datos por región'
    };
    return descriptions[mapType];
  };

  useEffect(() => {
    const initializeMap = async () => {
      if (mapRef.current && !mapInstance) {
        try {
          setIsLoading(true);
          
          // Cargar CSS de Leaflet
          const link = document.createElement('link');
          link.rel = 'stylesheet';
          link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
          if (!document.querySelector(`link[href="${link.href}"]`)) {
            document.head.appendChild(link);
          }

          const L = await import('leaflet');
          
          // Configurar iconos de Leaflet
          delete (L.Icon.Default.prototype as any)._getIconUrl;
          L.Icon.Default.mergeOptions({
            iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
            iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
            shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
          });

          // Crear mapa centrado en República Dominicana
          const map = L.map(mapRef.current).setView([18.7357, -70.1627], 8);
          
          // Agregar capa base
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors'
          }).addTo(map);

          setMapInstance(map);

          // Interpretar datos del sheet o GeoJSON o usar datos de ejemplo
          const interpretedData = interpretSheetData(data);
          const locations = interpretedData.length > 0 ? interpretedData : defaultLocations;
          
          // Agregar marcadores según el tipo de mapa
          const newMarkers: any[] = [];
          
          if (mapType === 'cluster') {
            // Marcadores agrupados
            locations.forEach((location: any) => {
              const marker = L.circleMarker([location.lat, location.lng], {
                radius: Math.max(5, Math.min(20, location.value / 5)),
                fillColor: getMarkerColor(location.region || 'Nacional'),
                color: '#fff',
                weight: 2,
                opacity: 1,
                fillOpacity: 0.8
              }).addTo(map);

              marker.bindPopup(`
                <div class="p-2">
                  <h4 class="font-semibold">${location.name || 'Ubicación'}</h4>
                  <p class="text-sm">Valor: ${location.value || 0}</p>
                  <p class="text-sm">Región: ${location.region || 'N/A'}</p>
                </div>
              `);
              
              newMarkers.push(marker);
            });
          } else if (mapType === 'heat') {
            // Mapa de calor (simulado con círculos graduales)
            locations.forEach((location: any) => {
              const intensity = location.value / 100;
              const marker = L.circle([location.lat, location.lng], {
                radius: location.value * 100,
                fillColor: `rgba(255, ${Math.floor(255 - intensity * 255)}, 0, ${intensity * 0.6})`,
                color: 'rgba(255, 0, 0, 0.8)',
                weight: 1,
                fillOpacity: intensity * 0.6
              }).addTo(map);

              marker.bindPopup(`
                <div class="p-2">
                  <h4 class="font-semibold">${location.name || 'Zona'}</h4>
                  <p class="text-sm">Intensidad: ${Math.round(intensity * 100)}%</p>
                </div>
              `);
              
              newMarkers.push(marker);
            });
          } else if (mapType === 'coverage') {
            // Análisis de cobertura con círculos de radio fijo
            locations.forEach((location: any) => {
              const marker = L.circle([location.lat, location.lng], {
                radius: 5000, // 5km de radio
                fillColor: getMarkerColor(location.region || 'Nacional'),
                color: getMarkerColor(location.region || 'Nacional'),
                weight: 2,
                opacity: 0.8,
                fillOpacity: 0.2
              }).addTo(map);

              // Marcador central
              const centerMarker = L.marker([location.lat, location.lng]).addTo(map);
              
              centerMarker.bindPopup(`
                <div class="p-2">
                  <h4 class="font-semibold">${location.name || 'Centro'}</h4>
                  <p class="text-sm">Cobertura: 5km</p>
                  <p class="text-sm">Conectividad: ${location.value || 0}%</p>
                </div>
              `);
              
              newMarkers.push(marker, centerMarker);
            });
          }

          setMarkers(newMarkers);
          setIsLoading(false);

        } catch (error) {
          console.error('Error inicializando mapa:', error);
          setIsLoading(false);
        }
      }
    };

    initializeMap();

    // Cleanup
    return () => {
      if (mapInstance) {
        mapInstance.remove();
        setMapInstance(null);
      }
    };
  }, [mapType, data]);

  const exportMap = () => {
    if (onExport) {
      onExport();
    } else {
      console.log('Exportando mapa:', title);
    }
  };

  return (
    <Card className="bg-surface shadow-sm border border-gray-200">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg font-semibold text-gray-900">{title}</CardTitle>
            {subtitle && (
              <p className="text-sm text-secondary-color mt-1">{subtitle}</p>
            )}
            <p className="text-xs text-gray-500 mt-1">{getMapTypeDescription()}</p>
          </div>
          <div className="flex items-center space-x-2">
            <Badge variant="outline" className="text-xs">
              {mapType === 'heat' ? 'Calor' : 
               mapType === 'cluster' ? 'Agrupado' :
               mapType === 'coverage' ? 'Cobertura' : 'Densidad'}
            </Badge>
            {onExport && (
              <Button 
                size="sm" 
                variant="outline" 
                onClick={exportMap}
                className="text-xs"
              >
                Exportar
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className={`w-full ${height} relative border border-gray-200 rounded-lg overflow-hidden`}>
          {isLoading && (
            <div className="absolute inset-0 bg-gray-50 flex items-center justify-center z-10">
              <div className="text-center">
                <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                <p className="text-sm text-gray-600">Cargando mapa...</p>
              </div>
            </div>
          )}
          <div ref={mapRef} className="w-full h-full" />
        </div>
        
        {/* Estadísticas del mapa */}
        <div className="mt-4 grid grid-cols-3 gap-4 text-center">
          <div className="bg-gray-50 p-3 rounded-lg">
            <p className="text-xl font-bold text-blue-600">{markers.length}</p>
            <p className="text-xs text-gray-600">Ubicaciones</p>
          </div>
          <div className="bg-gray-50 p-3 rounded-lg">
            <p className="text-xl font-bold text-green-600">
              {markers.length > 0 ? 
                Math.round(defaultLocations.reduce((sum, item) => sum + item.value, 0) / defaultLocations.length) :
                0
              }%
            </p>
            <p className="text-xs text-gray-600">Promedio</p>
          </div>
          <div className="bg-gray-50 p-3 rounded-lg">
            <p className="text-xl font-bold text-purple-600">
              {mapType === 'coverage' ? '5km' : 
               mapType === 'heat' ? 'Alto' :
               mapType === 'cluster' ? 'Múltiple' : 'Variable'}
            </p>
            <p className="text-xs text-gray-600">Alcance</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}