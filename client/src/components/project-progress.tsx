import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useActiveProject } from "@/contexts/ActiveProjectContext";
import { CheckCircle, Circle, Clock, Target } from "lucide-react";

interface ProjectProgressData {
  formsCompleted: number;
  totalForms: number;
  submissionsCollected: number;
  targetSubmissions: number;
  dataValidated: number;
  totalDataPoints: number;
  reportsGenerated: number;
  targetReports: number;
  marcoLogicoCompleted: boolean;
  overallProgress: number;
}

interface ProgressIndicator {
  id: string;
  name: string;
  current: number;
  target: number;
  percentage: number;
  status: 'completed' | 'in-progress' | 'pending';
  icon: React.ReactNode;
  color: string;
}

export default function ProjectProgress() {
  const { activeProjectId } = useActiveProject();
  
  const { data: progressData, isLoading } = useQuery<ProjectProgressData>({
    queryKey: ["/api/project-progress", activeProjectId],
    enabled: !!activeProjectId,
  });

  const getProgressIndicators = (data: ProjectProgressData | undefined): ProgressIndicator[] => {
    if (!data) return [];

    return [
      {
        id: 'forms',
        name: 'Formularios Creados',
        current: data.formsCompleted,
        target: data.totalForms || 5,
        percentage: Math.round((data.formsCompleted / (data.totalForms || 5)) * 100),
        status: data.formsCompleted >= (data.totalForms || 5) ? 'completed' : 'in-progress',
        icon: <Circle className="h-4 w-4" />,
        color: 'blue'
      },
      {
        id: 'submissions',
        name: 'Datos Recolectados',
        current: data.submissionsCollected,
        target: data.targetSubmissions || 100,
        percentage: Math.round((data.submissionsCollected / (data.targetSubmissions || 100)) * 100),
        status: data.submissionsCollected >= (data.targetSubmissions || 100) ? 'completed' : 'in-progress',
        icon: <Clock className="h-4 w-4" />,
        color: 'green'
      },
      {
        id: 'validation',
        name: 'Validación de Datos',
        current: data.dataValidated,
        target: data.totalDataPoints || 50,
        percentage: Math.round((data.dataValidated / (data.totalDataPoints || 50)) * 100),
        status: data.dataValidated >= (data.totalDataPoints || 50) ? 'completed' : 'in-progress',
        icon: <CheckCircle className="h-4 w-4" />,
        color: 'orange'
      },
      {
        id: 'reports',
        name: 'Reportes Generados',
        current: data.reportsGenerated,
        target: data.targetReports || 3,
        percentage: Math.round((data.reportsGenerated / (data.targetReports || 3)) * 100),
        status: data.reportsGenerated >= (data.targetReports || 3) ? 'completed' : 'in-progress',
        icon: <Target className="h-4 w-4" />,
        color: 'purple'
      },
      {
        id: 'marco-logico',
        name: 'Marco Lógico',
        current: data.marcoLogicoCompleted ? 1 : 0,
        target: 1,
        percentage: data.marcoLogicoCompleted ? 100 : 0,
        status: data.marcoLogicoCompleted ? 'completed' : 'pending',
        icon: <CheckCircle className="h-4 w-4" />,
        color: 'indigo'
      }
    ];
  };

  const indicators = getProgressIndicators(progressData);
  const overallProgress = progressData?.overallProgress || 0;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-600 bg-green-50';
      case 'in-progress': return 'text-blue-600 bg-blue-50';
      case 'pending': return 'text-gray-600 bg-gray-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  const getProgressColor = (percentage: number) => {
    if (percentage >= 100) return 'bg-green-500';
    if (percentage >= 75) return 'bg-blue-500';
    if (percentage >= 50) return 'bg-yellow-500';
    if (percentage >= 25) return 'bg-orange-500';
    return 'bg-red-500';
  };

  if (isLoading) {
    return (
      <Card className="border-l-4 border-l-blue-500">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Marco de Ejecución</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="animate-pulse space-y-2">
            <div className="h-2 bg-gray-200 rounded"></div>
            <div className="h-2 bg-gray-200 rounded"></div>
            <div className="h-2 bg-gray-200 rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-l-4 border-l-blue-500">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center justify-between">
          Marco de Ejecución
          <Badge variant="outline" className="text-xs">
            {overallProgress}% Completo
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Progress General */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-gray-600">
            <span>Progreso General</span>
            <span>{overallProgress}%</span>
          </div>
          <Progress 
            value={overallProgress} 
            className="h-2"
          />
        </div>

        {/* Indicadores Específicos */}
        <div className="space-y-2">
          {indicators.map((indicator) => (
            <div key={indicator.id} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1">
                  <div className={getStatusColor(indicator.status) + " p-1 rounded"}>
                    {indicator.status === 'completed' ? (
                      <CheckCircle className="h-3 w-3" />
                    ) : (
                      indicator.icon
                    )}
                  </div>
                  <span className="font-medium truncate">{indicator.name}</span>
                </div>
                <span className="text-gray-600">
                  {indicator.current}/{indicator.target}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Progress 
                  value={Math.min(indicator.percentage, 100)} 
                  className="h-1 flex-1"
                />
                <span className="text-xs text-gray-500 w-8">
                  {indicator.percentage}%
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Estado del Proyecto */}
        <div className="pt-2 border-t border-gray-100">
          <div className="text-xs text-gray-600">
            Estado: {overallProgress >= 100 ? (
              <Badge className="bg-green-100 text-green-800">Completado</Badge>
            ) : overallProgress >= 75 ? (
              <Badge className="bg-blue-100 text-blue-800">Avanzado</Badge>
            ) : overallProgress >= 50 ? (
              <Badge className="bg-yellow-100 text-yellow-800">En Progreso</Badge>
            ) : (
              <Badge className="bg-orange-100 text-orange-800">Iniciando</Badge>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}