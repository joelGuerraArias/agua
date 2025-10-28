import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useServiceProvider } from '@/contexts/ServiceProviderContext';
import { ArrowLeft, Droplets, Waves, Building2, Shield } from 'lucide-react';
import allLogos from '@assets/Screenshot_188_1750715529851.png';

interface LoginProps {
  onLogin: () => void;
  onBack?: () => void;
  onForgotPassword?: () => void;
  onResetPassword?: () => void;
}

export default function Login({ onLogin, onBack, onForgotPassword, onResetPassword }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const { selectedProvider, isAdmin, getProviderName, getProviderFullName } = useServiceProvider();

  const getProviderIcon = () => {
    switch (selectedProvider) {
      case 'coraasan': return <Droplets className="h-6 w-6" />;
      case 'inapa': return <Waves className="h-6 w-6" />;
      case 'coraavega': return <Droplets className="h-6 w-6" />;
      case 'indhri': return <Building2 className="h-6 w-6" />;
      case 'admin': return <Shield className="h-6 w-6" />;
      default: return null;
    }
  };

  const getProviderColor = () => {
    switch (selectedProvider) {
      case 'coraasan': return 'text-blue-700 bg-blue-50 border-blue-200';
      case 'inapa': return 'text-green-700 bg-green-50 border-green-200';
      case 'coraavega': return 'text-cyan-700 bg-cyan-50 border-cyan-200';
      case 'indhri': return 'text-purple-700 bg-purple-50 border-purple-200';
      case 'admin': return 'text-gray-700 bg-gray-50 border-gray-200';
      default: return 'text-gray-700 bg-gray-50 border-gray-200';
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username,
          password,
          serviceProvider: selectedProvider,
          isAdmin: isAdmin
        }),
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Acceso autorizado",
          description: `Bienvenido al sistema ${getProviderName()}${isAdmin ? ' (Administrador)' : ''}`,
        });
        
        // Guardar información de la sesión
        localStorage.setItem('user_session', JSON.stringify(data.user));
        localStorage.setItem('session_type', isAdmin ? 'admin' : 'service_provider');
        localStorage.setItem('mepyd_is_admin', isAdmin.toString());
        
        // Guardar serviceProviderId numérico para multi-tenancy (clave diferente al código)
        if (data.user.serviceProviderId) {
          localStorage.setItem('mepyd_service_provider_id', data.user.serviceProviderId.toString());
        }
        
        onLogin();
      } else {
        toast({
          title: "Error de autenticación",
          description: data.error || "Credenciales inválidas. Por favor intenta nuevamente.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Login error:', error);
      toast({
        title: "Error de conexión",
        description: "No se pudo conectar con el servidor. Por favor intenta nuevamente.",
        variant: "destructive",
      });
    }
    
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        
        {/* Back button and provider info */}
        {onBack && (
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              onClick={onBack}
              className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
            >
              <ArrowLeft className="h-4 w-4" />
              Cambiar prestadora
            </Button>
            <Badge className={`flex items-center gap-2 px-3 py-2 ${getProviderColor()}`}>
              {getProviderIcon()}
              {getProviderName()}
              {isAdmin && ' (Admin)'}
            </Badge>
          </div>
        )}

        {/* Provider context info */}
        {selectedProvider && (
          <Card className="bg-white/80 backdrop-blur-sm border border-gray-200">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${getProviderColor()}`}>
                  {getProviderIcon()}
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">
                    {isAdmin ? 'Acceso Administrativo' : getProviderName()}
                  </h3>
                  <p className="text-sm text-gray-600">
                    {isAdmin ? 'Administrador del Sistema MEPYD' : getProviderFullName()}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
        {/* Logos institucionales */}
        <div className="text-center space-y-6">
          <div className="flex justify-center items-center">
            <img 
              src={allLogos} 
              alt="Logos Institucionales - CORAASAN, CAASD, INDRHI, Armada Nacional" 
              className="h-20 w-auto object-contain"
            />
          </div>
          
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-gray-900">
              Sistema de Gestión de Datos
            </h1>
            <p className="text-lg text-gray-600">
              Ministerio de Economía, Planificación y Desarrollo
            </p>
            <p className="text-sm text-gray-500">
              República Dominicana
            </p>
          </div>
        </div>

        {/* Formulario de login */}
        <Card className="shadow-2xl border border-gray-200 bg-white">
          <CardHeader className="space-y-1 text-center">
            <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">
              Iniciar Sesión
            </CardTitle>
            <CardDescription className="text-gray-600 dark:text-gray-300">
              Ingrese sus credenciales para acceder al sistema
            </CardDescription>
          </CardHeader>
          
          <CardContent className="space-y-4">
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Usuario
                </Label>
                <Input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ingrese su usuario"
                  required
                  className="h-11 text-center text-lg font-mono tracking-wider"
                  autoComplete="username"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Contraseña
                </Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingrese su contraseña"
                  required
                  className="h-11 text-center text-lg font-mono tracking-wider"
                  autoComplete="current-password"
                />
              </div>

              <Button 
                type="submit" 
                className="w-full h-12 text-lg font-semibold bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-800"
                disabled={isLoading}
                data-testid="button-login"
              >
                {isLoading ? (
                  <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Verificando...</span>
                  </div>
                ) : (
                  'Acceder al Sistema'
                )}
              </Button>
            </form>

            {/* Enlaces de recuperación de contraseña */}
            <div className="flex flex-col space-y-2 text-sm text-center">
              {onForgotPassword && (
                <button
                  onClick={onForgotPassword}
                  className="text-blue-600 hover:text-blue-800 hover:underline"
                  data-testid="link-forgot-password"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              )}
              {onResetPassword && (
                <button
                  onClick={onResetPassword}
                  className="text-blue-600 hover:text-blue-800 hover:underline"
                  data-testid="link-reset-password"
                >
                  ¿Ya tienes un código de recuperación?
                </button>
              )}
            </div>

            {/* Información de credenciales de prueba */}
            <div className="mt-6 p-3 bg-blue-50 dark:bg-blue-900/30 rounded-lg border border-blue-200 dark:border-blue-700">
              <p className="text-xs text-blue-800 dark:text-blue-300 text-center">
                <strong>Credenciales de prueba:</strong> Usuario: 1234 | Contraseña: 1234
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="text-center text-xs text-gray-500 dark:text-gray-400 space-y-1">
          <p>Sistema desarrollado para la gestión de datos territoriales</p>
          <p>© 2025 MEPYD - República Dominicana</p>
        </div>
      </div>
    </div>
  );
}