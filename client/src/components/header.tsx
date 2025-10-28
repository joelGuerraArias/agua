import { Button } from "@/components/ui/button";

interface HeaderProps {
  title: string;
  subtitle?: string;
  action?: {
    label: string;
    icon?: string;
    onClick: () => void;
  };
}

export default function Header({ title, subtitle, action }: HeaderProps) {
  const currentTime = new Date().toLocaleString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });



  return (
    <header className="bg-surface shadow-sm border-b border-gray-200 py-4">
      <div className="flex items-center justify-between w-full px-6">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">{title}</h2>
          {subtitle && (
            <p className="text-sm text-secondary-color mt-1">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 text-sm text-secondary-color">
            <i className="fas fa-clock"></i>
            <span>
              Última actualización: <span>{currentTime}</span>
            </span>
          </div>
          {action && (
            <Button 
              onClick={action.onClick} 
              className="bg-blue-600 text-white hover:bg-blue-700 px-4 py-2 rounded-lg shadow-sm"
            >
              {action.icon && <i className={`${action.icon} mr-2`}></i>}
              {action.label}
            </Button>
          )}
          {!action && (
            <div className="text-red-500 text-sm">No action provided</div>
          )}
        </div>
      </div>
    </header>
  );
}
