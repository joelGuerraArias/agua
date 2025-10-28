import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState } from "react";

interface ChartDataset {
  label: string;
  data: number[];
  borderColor?: string;
  backgroundColor?: string | string[];
  tension?: number;
  fill?: boolean;
}

interface ChartData {
  labels: string[];
  datasets: ChartDataset[];
}

interface ChartContainerProps {
  title: string;
  subtitle?: string;
  onExport?: () => void;
  onImportData?: () => void;
  filter?: {
    options: { value: string; label: string }[];
    value: string;
    onChange: (value: string) => void;
  };
  chartType?: 'line' | 'bar' | 'pie' | 'doughnut';
  data?: ChartData;
  height?: string;
  children?: React.ReactNode;
  allowTypeChange?: boolean;
}

export default function ChartContainer({ 
  title, 
  subtitle, 
  onExport, 
  onImportData,
  filter, 
  chartType = 'line',
  data,
  height = 'h-80',
  children,
  allowTypeChange = false
}: ChartContainerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<any>(null);
  const [currentChartType, setCurrentChartType] = useState<'line' | 'bar' | 'pie' | 'doughnut'>(chartType);

  // Sincronizar el estado interno con el prop cuando cambie
  useEffect(() => {
    setCurrentChartType(chartType);
  }, [chartType]);

  const chartTypeOptions = [
    { value: 'bar', label: 'Barras', icon: 'fas fa-chart-bar' },
    { value: 'line', label: 'Ondas/Líneas', icon: 'fas fa-chart-line' },
    { value: 'pie', label: 'Pastel', icon: 'fas fa-chart-pie' },
    { value: 'doughnut', label: 'Donut', icon: 'fas fa-circle-notch' }
  ];

  const defaultData: ChartData = {
    labels: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
    datasets: [
      {
        label: '2023',
        data: [120, 190, 300, 500, 200, 300, 450, 320, 280, 390, 420, 380],
        borderColor: '#0066CC',
        backgroundColor: 'rgba(0, 102, 204, 0.1)',
        tension: 0.4
      },
      {
        label: '2024',
        data: [180, 250, 380, 620, 280, 420, 580, 440, 380, 520, 580, 520],
        borderColor: '#28A745',
        backgroundColor: 'rgba(40, 167, 69, 0.1)',
        tension: 0.4
      }
    ]
  };

  useEffect(() => {
    if (canvasRef.current && typeof window !== 'undefined') {
      import('chart.js/auto').then(({ default: Chart }) => {
        const ctx = canvasRef.current?.getContext('2d');
        if (ctx) {
          // Destroy existing chart if it exists
          if (chartRef.current) {
            chartRef.current.destroy();
          }

          const chartData = data || defaultData;
          
          chartRef.current = new Chart(ctx, {
            type: currentChartType as any,
            data: chartData as any,
            options: {
              responsive: true,
              maintainAspectRatio: false,
              animation: {
                duration: 2000,
                easing: 'easeInOutQuart',
                delay: (context: any) => context.dataIndex * 100,
              },
              plugins: {
                legend: {
                  position: 'top',
                  labels: {
                    usePointStyle: true,
                    padding: 20,
                    font: {
                      size: 12
                    }
                  }
                },
                tooltip: {
                  mode: 'index',
                  intersect: false,
                  backgroundColor: 'rgba(0, 0, 0, 0.8)',
                  titleColor: 'white',
                  bodyColor: 'white',
                  borderColor: 'rgba(255, 255, 255, 0.2)',
                  borderWidth: 1,
                  cornerRadius: 8,
                  displayColors: true,
                  animation: {
                    duration: 200
                  }
                }
              },
              interaction: {
                mode: 'nearest',
                axis: 'x',
                intersect: false
              },
              scales: currentChartType !== 'pie' && currentChartType !== 'doughnut' ? {
                y: {
                  beginAtZero: true,
                  grid: {
                    color: 'rgba(0, 0, 0, 0.1)',
                    drawBorder: false
                  },
                  ticks: {
                    color: 'rgba(0, 0, 0, 0.7)',
                    font: {
                      size: 11
                    }
                  }
                },
                x: {
                  grid: {
                    display: false
                  },
                  ticks: {
                    color: 'rgba(0, 0, 0, 0.7)',
                    font: {
                      size: 11
                    }
                  }
                }
              } : {},
              elements: {
                bar: {
                  borderRadius: 8,
                  borderSkipped: false,
                },
                line: {
                  tension: 0.4,
                  borderWidth: 3
                },
                point: {
                  radius: 6,
                  hoverRadius: 10,
                  borderWidth: 2
                }
              },
              hover: {
                animationDuration: 300
              }
            }
          });
        }
      });
    }

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
      }
    };
  }, [currentChartType, data, filter?.value]);

  return (
    <Card className="bg-surface shadow-sm border border-gray-200">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
            {subtitle && (
              <p className="text-sm text-secondary-color">{subtitle}</p>
            )}
          </div>
          <div className="flex items-center space-x-2">
            {/* Selector de tipo de gráfico */}
            {allowTypeChange && (
              <Select value={currentChartType} onValueChange={(value: 'line' | 'bar' | 'pie' | 'doughnut') => setCurrentChartType(value)}>
                <SelectTrigger className="text-sm w-auto">
                  <SelectValue>
                    <div className="flex items-center space-x-2">
                      <i className={chartTypeOptions.find(opt => opt.value === currentChartType)?.icon}></i>
                      <span>{chartTypeOptions.find(opt => opt.value === currentChartType)?.label}</span>
                    </div>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {chartTypeOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      <div className="flex items-center space-x-2">
                        <i className={option.icon}></i>
                        <span>{option.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {filter && (
              <Select value={filter.value} onValueChange={filter.onChange}>
                <SelectTrigger className="text-sm w-auto">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {filter.options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {onImportData && (
              <Button variant="outline" size="sm" onClick={onImportData}>
                <i className="fas fa-file-import mr-1"></i>
                Importar
              </Button>
            )}
            {onExport && (
              <Button variant="ghost" size="sm" onClick={onExport}>
                <i className="fas fa-download"></i>
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {children || (
          <div className={height}>
            <canvas ref={canvasRef}></canvas>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
