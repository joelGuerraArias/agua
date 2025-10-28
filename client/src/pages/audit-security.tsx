import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Shield, Eye, Activity, Users, Clock, MapPin, Globe } from "lucide-react";
import Header from "@/components/header";
import type { AuditLog, User } from "@/../../shared/schema";

export default function AuditSecurity() {
  const [timeFilter, setTimeFilter] = useState("24h");
  const [actionFilter, setActionFilter] = useState("all");

  // Fetch audit logs
  const { data: auditLogs = [], isLoading: logsLoading } = useQuery<AuditLog[]>({
    queryKey: ["/api/audit-logs"],
  });

  // Fetch users for context
  const { data: users = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  // Fetch login activity (we'll need to create this endpoint)
  const { data: loginActivity = [], isLoading: loginLoading } = useQuery({
    queryKey: ["/api/auth/login-activity"],
    retry: false,
  });

  const getActionIcon = (action: string) => {
    switch (action) {
      case "login":
        return <Shield className="w-4 h-4 text-green-600" />;
      case "logout":
        return <Shield className="w-4 h-4 text-gray-600" />;
      case "create":
        return <Activity className="w-4 h-4 text-blue-600" />;
      case "update":
        return <Activity className="w-4 h-4 text-orange-600" />;
      case "delete":
        return <Activity className="w-4 h-4 text-red-600" />;
      case "view":
        return <Eye className="w-4 h-4 text-gray-600" />;
      default:
        return <Activity className="w-4 h-4 text-gray-600" />;
    }
  };

  const getActionBadgeColor = (action: string) => {
    switch (action) {
      case "login":
        return "bg-green-100 text-green-800";
      case "logout":
        return "bg-gray-100 text-gray-800";
      case "create":
        return "bg-blue-100 text-blue-800";
      case "update":
        return "bg-orange-100 text-orange-800";
      case "delete":
        return "bg-red-100 text-red-800";
      case "view":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getUserName = (userId: string) => {
    const user = users.find(u => u.id === userId);
    return user ? `${user.firstName} ${user.lastName}` : "Usuario desconocido";
  };

  const formatTimestamp = (timestamp: string | Date | null) => {
    if (!timestamp) return "Fecha desconocida";
    return new Date(timestamp).toLocaleString('es-DO', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  // Filter audit logs based on selected filters
  const filteredLogs = auditLogs.filter(log => {
    if (actionFilter !== "all" && log.action !== actionFilter) {
      return false;
    }
    
    if (timeFilter !== "all" && log.timestamp) {
      const logTime = new Date(log.timestamp);
      const now = new Date();
      const hours = parseInt(timeFilter.replace('h', ''));
      const cutoff = new Date(now.getTime() - (hours * 60 * 60 * 1000));
      return logTime >= cutoff;
    }
    
    return true;
  });

  // Get recent login activity from audit logs
  const recentLogins = auditLogs
    .filter(log => log.action === "login" || log.action === "logout")
    .slice(0, 10);

  // Get unique active users from recent logs
  const activeUsers = auditLogs
    .filter(log => {
      if (!log.timestamp || !log.userId) return false;
      const logTime = new Date(log.timestamp);
      const now = new Date();
      const cutoff = new Date(now.getTime() - (24 * 60 * 60 * 1000)); // Last 24 hours
      return logTime >= cutoff;
    })
    .reduce((acc, log) => {
      if (!acc.find(u => u.userId === log.userId)) {
        acc.push({
          userId: log.userId!,
          lastAction: log.action,
          timestamp: log.timestamp!,
          ipAddress: log.ipAddress,
          userAgent: log.userAgent
        });
      }
      return acc;
    }, [] as any[]);

  if (logsLoading) {
    return (
      <div className="flex-1 overflow-auto p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto">
      <Header 
        title="Auditoría y Seguridad" 
        subtitle="Monitoreo de accesos y actividad del sistema"
      />

      <div className="p-6 space-y-6">
        {/* Security Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <Users className="h-8 w-8 text-blue-600" />
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Usuarios Activos</p>
                  <p className="text-2xl font-bold text-gray-900">{activeUsers.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <Shield className="h-8 w-8 text-green-600" />
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Inicios de Sesión</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {auditLogs.filter(log => log.action === "login").length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <Activity className="h-8 w-8 text-orange-600" />
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Acciones Totales</p>
                  <p className="text-2xl font-bold text-gray-900">{auditLogs.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <Eye className="h-8 w-8 text-purple-600" />
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Últimas 24h</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {auditLogs.filter(log => {
                      if (!log.timestamp) return false;
                      const logTime = new Date(log.timestamp);
                      const now = new Date();
                      const cutoff = new Date(now.getTime() - (24 * 60 * 60 * 1000));
                      return logTime >= cutoff;
                    }).length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Login Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              Actividad de Inicio de Sesión
            </CardTitle>
            <CardDescription>
              Últimos usuarios que han accedido al sistema
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {activeUsers.length === 0 ? (
                <p className="text-gray-500 text-center py-8">
                  No hay actividad de inicio de sesión registrada
                </p>
              ) : (
                activeUsers.map((activity, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <Shield className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="font-medium">
                          {getUserName(activity.userId)}
                        </h3>
                        <p className="text-sm text-gray-600">
                          ID: {activity.userId}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-4 text-sm text-gray-600">
                      {activity.ipAddress && (
                        <div className="flex items-center gap-1">
                          <Globe className="w-4 h-4" />
                          <span>{activity.ipAddress}</span>
                        </div>
                      )}
                      
                      <div className="flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        <span>{formatTimestamp(activity.timestamp)}</span>
                      </div>
                      
                      <Badge className={getActionBadgeColor(activity.lastAction)}>
                        {activity.lastAction === "login" ? "Conectado" : "Desconectado"}
                      </Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Activity Log */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="w-5 h-5" />
                Registro de Actividad
              </CardTitle>
              <CardDescription>
                Historial completo de acciones en el sistema
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Select value={timeFilter} onValueChange={setTimeFilter}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todo</SelectItem>
                  <SelectItem value="1h">1 hora</SelectItem>
                  <SelectItem value="24h">24 horas</SelectItem>
                  <SelectItem value="168h">7 días</SelectItem>
                </SelectContent>
              </Select>

              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  <SelectItem value="login">Inicios</SelectItem>
                  <SelectItem value="create">Crear</SelectItem>
                  <SelectItem value="update">Actualizar</SelectItem>
                  <SelectItem value="delete">Eliminar</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {filteredLogs.length === 0 ? (
                <p className="text-gray-500 text-center py-8">
                  No hay registros de actividad para los filtros seleccionados
                </p>
              ) : (
                filteredLogs.slice(0, 50).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
                  >
                    <div className="flex items-center gap-3">
                      {getActionIcon(log.action)}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">
                            {getUserName(log.userId || "system")}
                          </span>
                          <Badge className={getActionBadgeColor(log.action)}>
                            {log.action}
                          </Badge>
                        </div>
                        <p className="text-sm text-gray-600">
                          {log.entityType}: {log.entityId}
                        </p>
                        {log.details && (
                          <p className="text-xs text-gray-500 mt-1">
                            {log.details}
                          </p>
                        )}
                      </div>
                    </div>
                    
                    <div className="text-right">
                      <p className="text-sm text-gray-600">
                        {formatTimestamp(log.timestamp)}
                      </p>
                      {log.ipAddress && (
                        <p className="text-xs text-gray-500">
                          IP: {log.ipAddress}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
            
            {filteredLogs.length > 50 && (
              <div className="mt-4 text-center">
                <Button variant="outline">
                  Cargar más registros
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}