import { Link, useLocation } from "wouter";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useServiceProvider } from "@/contexts/ServiceProviderContext";
import { useActiveProject } from "@/contexts/ActiveProjectContext";
import { useQuery } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { WaterProject } from "@shared/schema";
import { 
  ChevronDown,
  LogOut, 
  User,
  Home,
  FileText,
  Send,
  Database,
  Map,
  BarChart3,
  FileBarChart,
  Bot,
  Scale,
  CheckSquare,
  Users,
  Shield,
  Settings,
  Droplets,
  Waves,
  Building2,
  Download,
  Upload,
  MessageSquare
} from "lucide-react";
import logoPrograma from "@assets/Logo Programa Transparente-01_1760893485712.png";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";

interface NavbarProps {
  onLogout?: () => void;
}

const menuItems = [
  {
    title: "Proyectos",
    items: [
      { path: "/", label: "Panel Principal", icon: Home, description: "Vista general del sistema" },
      { path: "/water-projects", label: "Gestión de Proyectos", icon: Droplets, description: "Monitoreo y seguimiento de proyectos de agua" },
      { path: "/messages", label: "Mensajería Interna", icon: MessageSquare, description: "Chat del equipo y mensajes directos" },
    ]
  },
  {
    title: "Gestión de Datos",
    items: [
      { path: "/form-builder", label: "Constructor de Formularios", icon: FileText, description: "Crear y editar formularios" },
      { path: "/kobo-import", label: "Importar de KoboToolbox", icon: Download, description: "Importar formularios y datos de Kobo" },
      { path: "/sheet-import", label: "Importar desde Sheets", icon: Upload, description: "Importar datos desde Google Sheets" },
      { path: "/form-submission", label: "Envío de Formularios", icon: Send, description: "Enviar datos al sistema" },
      { path: "/data-collection", label: "Datos Recolectados", icon: Database, description: "Ver y gestionar datos" },
      { path: "/maps", label: "Mapas Geoespaciales", icon: Map, description: "Visualización geográfica" },
    ]
  },
  {
    title: "Análisis y Reportes",
    items: [
      { path: "/reports", label: "Tableros Interactivos", icon: BarChart3, description: "Dashboards y gráficos" },
      { path: "/auto-reports", label: "Reportes Automáticos", icon: FileBarChart, description: "Reportes PDF generados" },
      { path: "/chatbot", label: "Asistente IA", icon: Bot, description: "Consultas con inteligencia artificial" },
      { path: "/marco-logico", label: "Tareas del Proyecto", icon: Scale, description: "Planificación de proyectos" },
      { path: "/marco-ejecucion", label: "Marco de Ejecución", icon: CheckSquare, description: "Seguimiento de tareas" },
      { path: "/indicators-tree", label: "Marco de Resultados", icon: Waves, description: "Vista jerárquica de indicadores" },
    ]
  },
  {
    title: "Administración",
    items: [
      { path: "/admin/panel", label: "Panel de Administración", icon: Shield, description: "Gestión del sistema" },
      { path: "/admin/users-enhanced", label: "Gestión de Usuarios", icon: Users, description: "Crear y asignar usuarios a prestadoras" },
      { path: "/admin/audit", label: "Auditoría y Seguridad", icon: Shield, description: "Logs y seguridad" },
    ]
  }
];

export default function Navbar({ onLogout }: NavbarProps) {
  const [location] = useLocation();
  const { selectedProvider, isAdmin, getProviderName, currentSlot, getUserDisplayName, currentUser } = useServiceProvider();
  const { activeProjectId, activeProjectName, setActiveProject, clearActiveProject } = useActiveProject();
  
  // Check if user is admin of their service provider
  // system_admin assigned to a provider = provider admin
  // admin or provider_admin = provider admin
  const isProviderAdmin = 
    currentUser?.role === "admin" || 
    currentUser?.role === "provider_admin" ||
    (currentUser?.role === "system_admin" && currentUser?.serviceProviderId);
  const canAccessAdmin = isAdmin || isProviderAdmin;
  
  const { data: waterProjects = [] } = useQuery<WaterProject[]>({
    queryKey: ["/api/water-projects"],
  });

  const { data: unreadCount } = useQuery<{ count: number }>({
    queryKey: ["/api/messages/unread-count", activeProjectId],
    enabled: !!activeProjectId,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const { data: unreadMentionsCount } = useQuery<{ count: number }>({
    queryKey: ["/api/mentions/unread-count"],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Filter projects by service provider for non-admin users
  const filteredProjects = waterProjects.filter((project: any) => {
    if (isAdmin) return true; // Admins see all projects
    if (!currentUser?.serviceProviderId) return false; // No provider, no projects
    return project.serviceProviderId === currentUser.serviceProviderId;
  });

  const getProviderIcon = () => {
    const provider = currentSlot || selectedProvider;
    switch (provider) {
      case 'coraasan': return <Droplets className="h-4 w-4" />;
      case 'inapa': return <Waves className="h-4 w-4" />;
      case 'coraavega': return <Droplets className="h-4 w-4" />;
      case 'indhri': return <Building2 className="h-4 w-4" />;
      case 'admin': return <Shield className="h-4 w-4" />;
      default: return <Building2 className="h-4 w-4" />;
    }
  };

  const getProviderColor = () => {
    const provider = currentSlot || selectedProvider;
    switch (provider) {
      case 'coraasan': return 'text-blue-700 bg-blue-50 border-blue-200';
      case 'inapa': return 'text-green-700 bg-green-50 border-green-200';
      case 'coraavega': return 'text-cyan-700 bg-cyan-50 border-cyan-200';
      case 'indhri': return 'text-purple-700 bg-purple-50 border-purple-200';
      case 'admin': return 'text-gray-700 bg-gray-50 border-gray-200';
      default: return 'text-gray-700 bg-gray-50 border-gray-200';
    }
  };

  return (
    <>
      {/* Navbar Principal */}
      <nav className="bg-white border-b border-gray-200 shadow-sm">
        <div className="w-full">
          <div className="flex justify-between items-center h-16 px-6">
            {/* Logo Programa Transparente y Provider Badge */}
            <div className="flex items-center space-x-4">
              <Link href="/water-projects" className="flex items-center hover:opacity-80 transition-opacity cursor-pointer">
                <img 
                  src={logoPrograma} 
                  alt="" 
                  className="h-10 w-auto"
                />
              </Link>

              {/* Provider Badge - Clickable */}
              {selectedProvider && (
                <Link href="/water-projects">
                  <Badge className={`flex items-center gap-2 px-3 py-1.5 cursor-pointer hover:opacity-80 transition-opacity ${getProviderColor()}`}>
                    {getProviderIcon()}
                    <span className="font-semibold text-sm">{getProviderName()}</span>
                  </Badge>
                </Link>
              )}
              
              {/* Active Project Selector */}
              {filteredProjects.length > 0 && (
                <div className="flex items-center gap-2">
                  {activeProjectId && (
                    <Badge variant="secondary" className="bg-green-100 text-green-700 border-green-200 flex items-center gap-1">
                      <CheckSquare className="h-3 w-3" />
                      Activo
                    </Badge>
                  )}
                  <Select
                    value={activeProjectId?.toString() || "none"}
                    onValueChange={(value) => {
                      if (value === "none") {
                        clearActiveProject();
                      } else {
                        const project = filteredProjects.find((p: any) => p.id.toString() === value);
                        if (project) {
                          setActiveProject(project.id, project.name);
                        }
                      }
                    }}
                  >
                    <SelectTrigger className="w-[280px] bg-white border-gray-300 hover:bg-gray-50" data-testid="select-active-project">
                      <div className="flex items-center gap-2 w-full">
                        <Droplets className="h-4 w-4 text-blue-600 flex-shrink-0" />
                        <SelectValue placeholder="Seleccionar proyecto..." />
                      </div>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none" className="text-gray-500 italic">
                        Ningún proyecto seleccionado
                      </SelectItem>
                      {filteredProjects.map((project: any) => (
                        <SelectItem 
                          key={project.id} 
                          value={project.id.toString()}
                          className={activeProjectId === project.id ? "bg-blue-50 font-medium" : ""}
                        >
                          <div className="flex items-center justify-between w-full gap-2">
                            <span className="truncate">{project.name}</span>
                            {activeProjectId === project.id && (
                              <CheckSquare className="h-4 w-4 text-green-600 flex-shrink-0" />
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              
              {/* Direct Messages Link - Always visible */}
              {activeProjectId ? (
                <Link href="/messages">
                  <Button 
                    variant={location === "/messages" ? "default" : "outline"}
                    size="sm"
                    className="flex items-center gap-2 relative bg-blue-600 hover:bg-blue-700 text-white"
                    data-testid="button-messages"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>Mensajes</span>
                    {(unreadCount && unreadCount.count > 0) || (unreadMentionsCount && unreadMentionsCount.count > 0) ? (
                      <div className="absolute -top-1 -right-1 flex gap-1">
                        {unreadCount && unreadCount.count > 0 && (
                          <Badge 
                            variant="destructive" 
                            className="h-5 w-5 p-0 flex items-center justify-center text-xs"
                            title="Mensajes sin leer"
                          >
                            {unreadCount.count}
                          </Badge>
                        )}
                        {unreadMentionsCount && unreadMentionsCount.count > 0 && (
                          <Badge 
                            variant="default"
                            className="h-5 w-5 p-0 flex items-center justify-center text-xs bg-purple-600 hover:bg-purple-700"
                            title="Menciones sin leer"
                          >
                            @{unreadMentionsCount.count}
                          </Badge>
                        )}
                      </div>
                    ) : null}
                  </Button>
                </Link>
              ) : (
                <Button 
                  variant="outline"
                  size="sm"
                  disabled
                  className="flex items-center gap-2 opacity-50 cursor-not-allowed"
                  title="Selecciona un proyecto para acceder a mensajería"
                  data-testid="button-messages-disabled"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span>Mensajes</span>
                </Button>
              )}
            </div>

          {/* Menu Principal */}
          <div className="hidden md:flex items-center space-x-1">
            <NavigationMenu>
              <NavigationMenuList>
                {menuItems.map((section) => (
                  <NavigationMenuItem key={section.title}>
                    <NavigationMenuTrigger className="text-sm font-medium text-gray-700 hover:text-gray-900">
                      {section.title}
                    </NavigationMenuTrigger>
                    <NavigationMenuContent>
                      <div className="grid gap-3 p-4 w-80">
                        <div className="text-sm font-medium text-gray-900 mb-2">
                          {section.title}
                        </div>
                        {section.items.map((item) => {
                          const Icon = item.icon;
                          const isActive = location === item.path;
                          
                          // Solo mostrar items de admin si el usuario es admin (general o de prestadora)
                          if (section.title === "Administración" && !canAccessAdmin) {
                            return null;
                          }
                          
                          return (
                            <NavigationMenuLink key={item.path} asChild>
                              <Link href={item.path} className={`flex items-start space-x-3 rounded-md p-3 text-sm leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground ${
                                isActive ? 'bg-accent text-accent-foreground' : ''
                              }`}>
                                <Icon className="h-5 w-5 mt-0.5 flex-shrink-0" />
                                <div className="space-y-1">
                                  <div className="font-medium leading-none flex items-center gap-2">
                                    {item.label}
                                    {item.path === "/messages" && (
                                      <>
                                        {unreadCount && unreadCount.count > 0 && (
                                          <Badge variant="destructive" className="h-5 px-1.5 text-xs">
                                            {unreadCount.count}
                                          </Badge>
                                        )}
                                        {unreadMentionsCount && unreadMentionsCount.count > 0 && (
                                          <Badge variant="default" className="h-5 px-1.5 text-xs bg-purple-600">
                                            @{unreadMentionsCount.count}
                                          </Badge>
                                        )}
                                      </>
                                    )}
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    {item.description}
                                  </p>
                                </div>
                              </Link>
                            </NavigationMenuLink>
                          );
                        })}
                      </div>
                    </NavigationMenuContent>
                  </NavigationMenuItem>
                ))}
              </NavigationMenuList>
            </NavigationMenu>
          </div>

          {/* User Menu */}
          <div className="flex items-center space-x-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex items-center space-x-2 text-sm">
                  <User className="h-4 w-4" />
                  <span className="hidden sm:inline">{getUserDisplayName()}</span>
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Mi Cuenta</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/profile">
                    <div className="flex items-center cursor-pointer w-full">
                      <User className="mr-2 h-4 w-4" />
                      <span>Perfil</span>
                    </div>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Configuración</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={onLogout}
                  className="text-red-600 focus:text-red-600"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Cerrar Sesión</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          </div>
        </div>

        {/* Mobile menu - Responsive para móviles */}
        <div className="md:hidden">
          <div className="px-2 pt-2 pb-3 space-y-1 border-t border-gray-200">
            {menuItems.map((section) => (
              <div key={section.title} className="space-y-1">
                <div className="px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  {section.title}
                </div>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = location === item.path;
                  
                  // Solo mostrar items de admin si el usuario es admin (general o de prestadora)
                  if (section.title === "Administración" && !canAccessAdmin) {
                    return null;
                  }
                  
                  return (
                    <Link key={item.path} href={item.path}>
                      <div className={`flex items-center px-3 py-2 rounded-md text-sm font-medium ${
                        isActive 
                          ? 'bg-blue-100 text-blue-900 border-r-4 border-blue-600' 
                          : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                      }`}>
                        <Icon className="mr-3 h-4 w-4" />
                        {item.label}
                      </div>
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </nav>
    </>
  );
}