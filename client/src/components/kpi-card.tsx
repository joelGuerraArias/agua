import { Card, CardContent } from "@/components/ui/card";

interface KPICardProps {
  title: string;
  value: string | number;
  change?: {
    value: string;
    type: 'increase' | 'decrease' | 'neutral';
    label: string;
  };
  icon: string;
  iconColor: string;
}

export default function KPICard({ title, value, change, icon, iconColor }: KPICardProps) {
  const getChangeColor = (type: string) => {
    switch (type) {
      case 'increase':
        return 'bg-green-100 text-green-800';
      case 'decrease':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-blue-100 text-blue-800';
    }
  };

  const getChangeIcon = (type: string) => {
    switch (type) {
      case 'increase':
        return 'fas fa-arrow-up';
      case 'decrease':
        return 'fas fa-arrow-down';
      default:
        return 'fas fa-minus';
    }
  };

  return (
    <Card className="bg-surface shadow-sm border border-gray-200">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-secondary-color">{title}</p>
            <p className="text-3xl font-bold text-gray-900 mt-2">{value}</p>
            {change && (
              <div className="flex items-center mt-2">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getChangeColor(change.type)}`}>
                  <i className={`${getChangeIcon(change.type)} mr-1`}></i>
                  {change.value}
                </span>
                <span className="text-xs text-secondary-color ml-2">{change.label}</span>
              </div>
            )}
          </div>
          <div className={`h-12 w-12 ${iconColor} rounded-lg flex items-center justify-center`}>
            <i className={`${icon} text-xl`}></i>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
