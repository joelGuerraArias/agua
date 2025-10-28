import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Settings } from "lucide-react";
import coraasanLogo from "@assets/CORAASAN_1760803234206.jpg";
import coraavegaLogo from "@assets/CORAAVEGA_1760803234207.png";
import inapaLogo from "@assets/INAPA_1760803234208.png";
import indhriLogo from "@assets/INDRHI_1760803234212.png";
import coaaromLogo from "@assets/COAAROM_1760803234209.png";
import programaLogo from "@assets/Logo Programa Transparente-01_1760803452290.png";
import bancoMundialLogo from "@assets/Banco Mundial_1760803487858.webp";

interface ServiceProvider {
  id: string;
  name: string;
  fullName: string;
  description: string;
  logo: string;
  color: string;
  bgColor: string;
  borderColor: string;
}

const serviceProviders: ServiceProvider[] = [
  {
    id: 'coraasan',
    name: 'CORAASAN',
    fullName: 'Corporación del Acueducto y Alcantarillado de Santiago',
    description: 'Prestación de servicios de agua potable y saneamiento en la región Norte',
    logo: coraasanLogo,
    color: 'text-blue-700',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200 hover:border-blue-300'
  },
  {
    id: 'inapa',
    name: 'INAPA',
    fullName: 'Instituto Nacional de Aguas Potables y Alcantarillados',
    description: 'Institución nacional encargada del suministro de agua potable y alcantarillado',
    logo: inapaLogo,
    color: 'text-green-700',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-200 hover:border-green-300'
  },
  {
    id: 'coraavega',
    name: 'CORAAVEGA',
    fullName: 'Corporación del Acueducto y Alcantarillado de La Vega',
    description: 'Prestación de servicios de agua potable y saneamiento en La Vega',
    logo: coraavegaLogo,
    color: 'text-cyan-700',
    bgColor: 'bg-cyan-50',
    borderColor: 'border-cyan-200 hover:border-cyan-300'
  },
  {
    id: 'indhri',
    name: 'INDHRI',
    fullName: 'Instituto Nacional de Recursos Hidráulicos',
    description: 'Gestión y desarrollo de los recursos hidráulicos del país',
    logo: indhriLogo,
    color: 'text-purple-700',
    bgColor: 'bg-purple-50',
    borderColor: 'border-purple-200 hover:border-purple-300'
  },
  {
    id: 'coaarom',
    name: 'COAAROM',
    fullName: 'Corporación del Acueducto y Alcantarillado de Moca',
    description: 'Prestación de servicios de agua potable y saneamiento en Moca',
    logo: coaaromLogo,
    color: 'text-red-700',
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200 hover:border-red-300'
  }
];

interface ServiceProviderSelectionProps {
  onProviderSelect: (providerId: string, isAdmin?: boolean) => void;
}

export default function ServiceProviderSelection({ onProviderSelect }: ServiceProviderSelectionProps) {
  const [selectedProvider, setSelectedProvider] = useState<string>('');
  
  const handleProviderSelect = (providerId: string) => {
    setSelectedProvider(providerId);
    setTimeout(() => {
      onProviderSelect(providerId, false);
    }, 300);
  };

  const handleAdminAccess = () => {
    setSelectedProvider('admin');
    setTimeout(() => {
      onProviderSelect('admin', true);
    }, 300);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl mx-auto">
        
        {/* Header */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center gap-6 mb-6 flex-wrap">
            <img 
              src={programaLogo} 
              alt="Programa de Modernización del Sector Agua" 
              className="h-20 w-auto object-contain"
            />
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">
                Plataforma MEPYD
              </h1>
              <p className="text-lg text-gray-600">
                Sistema de Gestión de Datos del Sector Agua
              </p>
            </div>
            <img 
              src={bancoMundialLogo} 
              alt="Banco Mundial" 
              className="h-16 w-auto object-contain"
            />
          </div>
          
          <div className="bg-white/80 backdrop-blur-sm rounded-lg p-6 border border-gray-200 shadow-sm max-w-2xl mx-auto">
            <h2 className="text-2xl font-semibold text-gray-800 mb-3">
              Selecciona tu Prestadora de Servicios
            </h2>
            <p className="text-gray-600">
              Cada prestadora de servicios maneja sus datos de forma independiente y segura. 
              Selecciona la institución correspondiente para acceder a tu entorno específico.
            </p>
          </div>
        </div>

        {/* Service Providers Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {serviceProviders.map((provider) => (
            <Card 
              key={provider.id}
              className={`cursor-pointer transition-all duration-300 transform hover:scale-105 hover:shadow-xl border-2 ${provider.borderColor} ${
                selectedProvider === provider.id ? 'ring-4 ring-blue-500 ring-opacity-50' : ''
              }`}
              onClick={() => handleProviderSelect(provider.id)}
              data-testid={`card-provider-${provider.id}`}
            >
              <CardHeader className={`${provider.bgColor} text-center pb-4`}>
                <div className="flex justify-center mb-4">
                  <img 
                    src={provider.logo} 
                    alt={provider.name}
                    className="h-24 w-24 object-contain"
                  />
                </div>
                <CardTitle className="text-xl font-bold text-gray-900">
                  {provider.name}
                </CardTitle>
                <Badge variant="outline" className="w-fit mx-auto mt-2">
                  Prestadora
                </Badge>
              </CardHeader>
              <CardContent className="p-4">
                <h3 className="font-semibold text-gray-800 mb-2 text-center text-sm">
                  {provider.fullName}
                </h3>
                <p className="text-gray-600 text-xs text-center leading-relaxed">
                  {provider.description}
                </p>
                <div className="mt-4 text-center">
                  <Button 
                    variant="outline" 
                    className={`w-full text-sm ${provider.borderColor.replace('hover:', '')} ${provider.color} hover:${provider.bgColor}`}
                    data-testid={`button-select-${provider.id}`}
                  >
                    Acceder
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Admin Access */}
        <div className="flex justify-center">
          <Card 
            className={`cursor-pointer transition-all duration-300 transform hover:scale-105 hover:shadow-xl border-2 border-gray-300 hover:border-gray-400 max-w-md ${
              selectedProvider === 'admin' ? 'ring-4 ring-gray-500 ring-opacity-50' : ''
            }`}
            onClick={handleAdminAccess}
            data-testid="card-provider-admin"
          >
            <CardHeader className="bg-gray-50 text-center pb-4">
              <div className="flex justify-center mb-4">
                <img 
                  src={programaLogo} 
                  alt="Programa de Modernización del Sector Agua"
                  className="h-20 w-auto object-contain"
                />
              </div>
              <CardTitle className="text-xl font-bold text-gray-900">
                Acceso Administrativo
              </CardTitle>
              <Badge variant="secondary" className="w-fit mx-auto mt-2">
                Programa Nacional
              </Badge>
            </CardHeader>
            <CardContent className="p-6">
              <p className="text-gray-600 text-sm text-center leading-relaxed mb-4">
                Acceso completo a todas las prestadoras de servicios. 
                Solo para administradores del Programa de Modernización del Sector Agua.
              </p>
              <div className="text-center">
                <Button 
                  variant="outline" 
                  className="w-full border-gray-300 text-gray-700 hover:bg-gray-50 flex items-center justify-center gap-2"
                  data-testid="button-select-admin"
                >
                  <Settings className="h-4 w-4" />
                  Acceso de Administrador
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Footer */}
        <div className="text-center mt-12 text-gray-500 text-sm">
          <p>© 2025 Ministerio de Economía, Planificación y Desarrollo (MEPYD)</p>
          <p className="mt-1">Sistema de Gestión de Datos del Sector Agua - República Dominicana</p>
        </div>

      </div>
    </div>
  );
}
