import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useActiveProject } from "@/contexts/ActiveProjectContext";
import { useServiceProvider } from "@/contexts/ServiceProviderContext";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { DEFAULT_PROJECTS } from "@/lib/constants";

import type { Project } from "@/../../shared/schema";

const navigationItems = [
  {
    title: "Gestión de Datos",
    items: [
      { path: "/", label: "Panel Principal", icon: "fas fa-tachometer-alt" },
      { path: "/form-builder", label: "Constructor de Formularios", icon: "fas fa-edit" },
      { path: "/form-submission", label: "Envío de Formularios", icon: "fas fa-paper-plane" },
      { path: "/data-collection", label: "Datos Recolectados", icon: "fas fa-database" },
      { path: "/maps", label: "Mapas Geoespaciales", icon: "fas fa-map-marked-alt" },
    ]
  },
  {
    title: "Análisis y Reportes",
    items: [
      { path: "/reports", label: "Tableros Interactivos", icon: "fas fa-chart-bar" },
      { path: "/auto-reports", label: "Reportes Automáticos", icon: "fas fa-file-alt" },
      { path: "/chatbot", label: "Asistente IA", icon: "fas fa-robot" },
      { path: "/marco-logico", label: "Marco Lógico", icon: "fas fa-balance-scale" },
      { path: "/marco-ejecucion", label: "Marco de Ejecución", icon: "fas fa-tasks" },
    ]
  },
  {
    title: "Administración",
    items: [
      { path: "/admin/panel", label: "Panel de Administración", icon: "fas fa-shield-alt" },
      { path: "/admin/users", label: "Gestión de Usuarios", icon: "fas fa-users" },
      { path: "/admin/audit", label: "Auditoría y Seguridad", icon: "fas fa-shield-alt" },
      { path: "/admin/settings", label: "Configuración", icon: "fas fa-cog" },
    ]
  }
];

interface SidebarProps {
  onLogout?: () => void;
}

export default function Sidebar({ onLogout }: SidebarProps) {
  const [location] = useLocation();
  const { activeProjectId, setActiveProject } = useActiveProject();
  const { selectedProvider, isAdmin, currentSlot, setCurrentSlot, getProviderName, getProviderFullName, getUserDisplayName } = useServiceProvider();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [projectForm, setProjectForm] = useState({
    name: "",
    description: "",
    budget: "",
    entity: ""
  });
  
  const { toast } = useToast();

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const createProjectMutation = useMutation({
    mutationFn: async (projectData: any) => {
      const response = await apiRequest("POST", "/api/projects", {
        name: projectData.name,
        description: projectData.description,
        budget: parseFloat(projectData.budget) || 0,
        entity: projectData.entity,
        status: "active"
      });
      return response.json();
    },
    onSuccess: (newProject) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setActiveProject(newProject.id, newProject.name);
      setCreateDialogOpen(false);
      setProjectForm({ name: "", description: "", budget: "", entity: "" });
      toast({
        title: "Proyecto creado",
        description: `El proyecto "${newProject.name}" ha sido creado exitosamente.`,
      });
    },
    onError: (error) => {
      console.error("Error creating project:", error);
      toast({
        title: "Error",
        description: `No se pudo crear el proyecto: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  const handleCreateProject = () => {
    if (!projectForm.name || !projectForm.description || !projectForm.entity) {
      toast({
        title: "Campos requeridos",
        description: "Por favor completa nombre, objetivo y entidad.",
        variant: "destructive",
      });
      return;
    }
    console.log("Creating project with data:", projectForm);
    createProjectMutation.mutate(projectForm);
  };

  return (
    <div className="w-64 bg-surface shadow-lg border-r border-gray-200 flex flex-col h-screen overflow-hidden">
      {/* Logo and Title */}
      <div className="p-6 border-b border-gray-200 flex-shrink-0">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
            <i className="fas fa-chart-line text-white text-lg"></i>
          </div>
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Gestión de Datos</h1>
            <p className="text-sm text-secondary-color">Programa Modernización Sector Agua</p>
          </div>
        </div>
        
        {/* Service Provider Info */}
        {selectedProvider && (
          <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-blue-900">
                  {isAdmin ? 'Administrador' : getProviderName()}
                </p>
                <p className="text-xs text-blue-700">
                  {isAdmin ? 'Acceso completo al sistema' : getProviderFullName()}
                </p>
              </div>
              {isAdmin && (
                <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center">
                  <i className="fas fa-crown text-white text-xs"></i>
                </div>
              )}
            </div>
            
            {/* Admin Slot Selector */}
            {isAdmin && (
              <div className="mt-3 pt-3 border-t border-blue-200">
                <Label className="text-xs text-blue-700 mb-2 block">Contexto Actual:</Label>
                <Select value={currentSlot || 'admin'} onValueChange={setCurrentSlot}>
                  <SelectTrigger className="h-8 text-xs bg-white border-blue-300">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="coraasan">CORAASAN</SelectItem>
                    <SelectItem value="inapa">INAPA</SelectItem>
                    <SelectItem value="indhri">INDHRI</SelectItem>
                    <SelectItem value="admin">Panel Administrativo</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-blue-600 mt-1">
                  Datos y configuración de: {getProviderName()}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Project Button */}
      <div className="p-4 border-b border-gray-200 flex-shrink-0">
        <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-2.5">
              + Crear Proyecto
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Crear Nuevo Proyecto</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Nombre del Proyecto</Label>
                <Input
                  id="name"
                  value={projectForm.name}
                  onChange={(e) => setProjectForm(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Ej: Sistema de Agua Potable Santo Domingo Norte"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Objetivo</Label>
                <Textarea
                  id="description"
                  value={projectForm.description}
                  onChange={(e) => setProjectForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe el objetivo principal del proyecto..."
                  rows={3}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="budget">Presupuesto (RD$)</Label>
                <Input
                  id="budget"
                  type="number"
                  value={projectForm.budget}
                  onChange={(e) => setProjectForm(prev => ({ ...prev, budget: e.target.value }))}
                  placeholder="0.00"
                  min="0"
                  step="0.01"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="entity">Entidad Responsable</Label>
                <Select value={projectForm.entity} onValueChange={(value) => setProjectForm(prev => ({ ...prev, entity: value }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar entidad" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CAASD">CAASD - Corporación del Acueducto y Alcantarillado de Santo Domingo</SelectItem>
                    <SelectItem value="INDRHI">INDRHI - Instituto Nacional de Recursos Hidráulicos</SelectItem>
                    <SelectItem value="INAPA">INAPA - Instituto Nacional de Aguas Potables y Alcantarillados</SelectItem>
                    <SelectItem value="CORAASAN">CORAASAN - Corporación del Acueducto y Alcantarillado de Santiago</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
                Cancelar
              </Button>
              <Button 
                onClick={handleCreateProject}
                disabled={createProjectMutation.isPending}
                className="bg-green-600 hover:bg-green-700"
              >
                {createProjectMutation.isPending ? "Creando..." : "Crear Proyecto"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Project Selector */}
      <div className="p-4 border-b border-gray-200 flex-shrink-0">
        <label className="block text-sm font-medium text-gray-700 mb-2">Proyecto Activo</label>
        <Select 
          value={activeProjectId?.toString() || ""} 
          onValueChange={(value) => {
            const project = projects.find(p => p.id.toString() === value);
            if (project) {
              setActiveProject(project.id, project.name);
            }
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {projects
              .filter((project) => 
                !project.name.toLowerCase().includes('dashboard google sheets') &&
                !project.name.toLowerCase().includes('subido') &&
                !project.name.includes(' - Subido') &&
                !project.name.startsWith('produccion_agua_rd')
              )
              .map((project) => (
                <SelectItem key={project.id} value={project.id.toString()}>
                  {project.name}
                </SelectItem>
              ))
            }
          </SelectContent>
        </Select>
      </div>



      {/* Navigation Menu */}
      <nav className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100">
        <div className="p-4 space-y-2">
          {navigationItems.map((section) => (
            <div key={section.title} className="space-y-1">
              <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
                {section.title}
              </h3>
              {section.items.map((item) => {
                const isActive = location === item.path;
                return (
                  <Link key={item.path} href={item.path}>
                    <Button
                      variant="ghost"
                      className={`w-full justify-start text-sm font-medium transition-all duration-200 ${
                        isActive 
                          ? "text-white bg-blue-600 hover:bg-blue-700 shadow-sm" 
                          : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                      }`}
                    >
                      <i className={`${item.icon} mr-3 text-sm`}></i>
                      <span className="truncate">{item.label}</span>
                    </Button>
                  </Link>
                );
              })}
              {/* Botón de Logout después de Configuración */}
              {section.title === "Administración" && (
                <div className="pt-2 mt-3 border-t border-gray-200">
                  <Button
                    variant="ghost"
                    className="w-full justify-start text-sm font-medium text-red-600 hover:bg-red-50 hover:text-red-700 transition-all duration-200"
                    onClick={onLogout}
                  >
                    <i className="fas fa-sign-out-alt mr-3 text-sm"></i>
                    <span className="truncate">Cerrar Sesión</span>
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </nav>

      {/* User Profile */}
      <div className="p-4 border-t border-gray-200 flex-shrink-0 bg-gray-50">
        <div className="flex items-center space-x-3">
          <div className="h-8 w-8 bg-blue-600 rounded-full flex items-center justify-center">
            <i className="fas fa-user text-white text-sm"></i>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{getUserDisplayName()}</p>
            <p className="text-xs text-gray-600 truncate">{isAdmin ? 'Administrador' : 'Usuario'}</p>
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-gray-400 hover:text-red-600 h-6 w-6 p-0"
            onClick={onLogout}
            title="Cerrar Sesión"
          >
            <i className="fas fa-sign-out-alt text-sm"></i>
          </Button>
        </div>
      </div>
    </div>
  );
}
