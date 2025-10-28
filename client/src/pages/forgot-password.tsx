import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useServiceProvider } from '@/contexts/ServiceProviderContext';
import { ArrowLeft, Key, CheckCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface ForgotPasswordProps {
  onBack: () => void;
}

export default function ForgotPassword({ onBack }: ForgotPasswordProps) {
  const [username, setUsername] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);
  const { toast } = useToast();
  const { selectedProvider, isAdmin } = useServiceProvider();

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/request-reset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username,
          isAdmin,
          serviceProvider: selectedProvider,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setResetToken(data.resetToken || '');
        setShowSuccess(true);
        toast({
          title: "Solicitud exitosa",
          description: "Se ha generado tu código de recuperación",
        });
      } else {
        toast({
          title: "Error",
          description: data.message || "No se pudo procesar la solicitud",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Request reset error:', error);
      toast({
        title: "Error de conexión",
        description: "No se pudo conectar con el servidor",
        variant: "destructive",
      });
    }
    
    setIsLoading(false);
  };

  const handleCopyToken = () => {
    navigator.clipboard.writeText(resetToken);
    toast({
      title: "Copiado",
      description: "Código copiado al portapapeles",
    });
  };

  if (showSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-8">
          <Button
            variant="ghost"
            onClick={onBack}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al inicio
          </Button>

          <Card className="bg-white/80 backdrop-blur-sm border border-gray-200">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
              <CardTitle className="text-2xl">¡Código Generado!</CardTitle>
              <CardDescription>
                Usa este código para restablecer tu contraseña
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert className="bg-blue-50 border-blue-200">
                <AlertDescription className="text-center">
                  <p className="font-semibold text-blue-900 mb-2">Tu código de recuperación:</p>
                  <div className="bg-white p-3 rounded border border-blue-200 break-all font-mono text-sm">
                    {resetToken}
                  </div>
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <Button
                  onClick={handleCopyToken}
                  className="w-full"
                  variant="outline"
                  data-testid="button-copy-token"
                >
                  Copiar código
                </Button>
                <Button
                  onClick={onBack}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  data-testid="button-continue-reset"
                >
                  Continuar con recuperación
                </Button>
              </div>

              <p className="text-sm text-gray-600 text-center">
                Este código expira en 15 minutos
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        <Button
          variant="ghost"
          onClick={onBack}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver al inicio
        </Button>

        <Card className="bg-white/80 backdrop-blur-sm border border-gray-200">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <Key className="h-6 w-6 text-blue-600" />
            </div>
            <CardTitle className="text-2xl">Recuperar Contraseña</CardTitle>
            <CardDescription>
              Ingresa tu usuario o correo electrónico para recibir un código de recuperación
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRequestReset} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username">Usuario o Correo Electrónico</Label>
                <Input
                  id="username"
                  type="text"
                  placeholder="usuario@ejemplo.com"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  disabled={isLoading}
                  data-testid="input-username"
                />
              </div>

              <Button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700"
                disabled={isLoading}
                data-testid="button-request-reset"
              >
                {isLoading ? 'Procesando...' : 'Solicitar código de recuperación'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
