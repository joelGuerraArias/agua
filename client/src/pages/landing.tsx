import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import heroImage from "@assets/pexels-photo-10678358_1760802828434.webp";
import programaLogo from "@assets/Logo Programa Transparente-01_1760803646453.png";

export default function LandingPage() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Hero Image Background */}
      <div 
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${heroImage})` }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/40 to-black/60"></div>
      </div>

      {/* Content */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4">
        <div className="text-center space-y-12">
          {/* Logo */}
          <div className="flex justify-center">
            <img 
              src={programaLogo} 
              alt="Programa de Modernización del Sector Agua"
              className="h-32 md:h-40 w-auto object-contain drop-shadow-2xl"
            />
          </div>

          {/* CTA Button */}
          <div>
            <Button
              size="lg"
              onClick={() => setLocation("/select-provider")}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xl px-16 py-7 h-auto rounded-full shadow-2xl hover:shadow-blue-500/50 transition-all duration-300 transform hover:scale-105"
              data-testid="button-enter"
            >
              Entrar
            </Button>
          </div>
        </div>

        {/* Footer */}
        <div className="absolute bottom-8 text-white/90 text-sm text-center">
          <p className="font-medium">Producto de FGJ Multimedia</p>
          <p className="mt-1 text-white/70">Plataforma SaaS de Monitoreo Digital V 1.1</p>
        </div>
      </div>
    </div>
  );
}
