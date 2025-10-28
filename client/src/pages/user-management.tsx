import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Trash2, UserPlus, Settings, Shield, Eye, Edit3 } from "lucide-react";
import Header from "@/components/header";
import { apiRequest } from "@/lib/queryClient";
import type { User, Project, ProjectUser } from "@/../../shared/schema";

export default function UserManagement() {
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [showAddUserDialog, setShowAddUserDialog] = useState(false);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [showCreateUserDialog, setShowCreateUserDialog] = useState(false);
  const [showCreateProjectDialog, setShowCreateProjectDialog] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch all users
  const { data: users = [], isLoading: usersLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  // Fetch all projects
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Fetch project users for selected project
  const { data: projectUsers = [] } = useQuery<ProjectUser[]>({
    queryKey: ["/api/projects", selectedProject, "users"],
    enabled: !!selectedProject,
  });

  // Create project mutation
  const createProjectMutation = useMutation({
    mutationFn: async (projectData: { name: string; description?: string }) => {
      return await apiRequest("POST", "/api/projects", projectData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setShowCreateProjectDialog(false);
      toast({
        title: "Proyecto creado",
        description: "El nuevo proyecto ha sido creado exitosamente.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo crear el proyecto.",
        variant: "destructive",
      });
    },
  });

  // Create user mutation
  const createUserMutation = useMutation({
    mutationFn: async (userData: { id: string; email: string; firstName: string; lastName: string; role: string }) => {
      return await apiRequest("POST", "/api/users", userData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      setShowCreateUserDialog(false);
      toast({
        title: "Usuario creado",
        description: "El usuario ha sido creado correctamente.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo crear el usuario.",
        variant: "destructive",
      });
    },
  });

  // Update user mutation
  const updateUserMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<User> }) => {
      return await apiRequest("PUT", `/api/users/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "Usuario actualizado",
        description: "Los datos del usuario se han actualizado correctamente.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo actualizar el usuario.",
        variant: "destructive",
      });
    },
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "Usuario eliminado",
        description: "El usuario ha sido eliminado correctamente.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo eliminar el usuario.",
        variant: "destructive",
      });
    },
  });

  // Add user to project mutation
  const addUserToProjectMutation = useMutation({
    mutationFn: async ({ projectId, userId, role }: { projectId: number; userId: string; role: string }) => {
      return await apiRequest("POST", `/api/projects/${projectId}/users`, { userId, role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", selectedProject, "users"] });
      setShowAssignDialog(false);
      toast({
        title: "Usuario asignado",
        description: "El usuario ha sido asignado al proyecto correctamente.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo asignar el usuario al proyecto.",
        variant: "destructive",
      });
    },
  });

  // Remove user from project mutation
  const removeUserFromProjectMutation = useMutation({
    mutationFn: async ({ projectId, userId }: { projectId: number; userId: string }) => {
      return await apiRequest("DELETE", `/api/projects/${projectId}/users/${userId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", selectedProject, "users"] });
      toast({
        title: "Usuario removido",
        description: "El usuario ha sido removido del proyecto.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo remover el usuario del proyecto.",
        variant: "destructive",
      });
    },
  });

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "system_admin":
        return "bg-red-100 text-red-800";
      case "project_admin":
        return "bg-purple-100 text-purple-800";
      case "editor":
        return "bg-blue-100 text-blue-800";
      case "viewer":
        return "bg-green-100 text-green-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case "system_admin":
        return <Shield className="w-4 h-4" />;
      case "project_admin":
        return <Settings className="w-4 h-4" />;
      case "editor":
        return <Edit3 className="w-4 h-4" />;
      case "viewer":
        return <Eye className="w-4 h-4" />;
      default:
        return <Eye className="w-4 h-4" />;
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case "system_admin":
        return "Admin Sistema";
      case "project_admin":
        return "Admin Proyecto";
      case "editor":
        return "Editor";
      case "viewer":
        return "Visualizador";
      default:
        return "Desconocido";
    }
  };

  const handleUserStatusChange = (user: User) => {
    updateUserMutation.mutate({
      id: user.id,
      data: { isActive: !user.isActive }
    });
  };

  const handleDeleteUser = (user: User) => {
    if (window.confirm(`¿Está seguro de eliminar al usuario ${user.firstName} ${user.lastName}?`)) {
      deleteUserMutation.mutate(user.id);
    }
  };

  const handleCreateProject = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = formData.get("name") as string;
    const description = formData.get("description") as string;

    if (!name) {
      toast({
        title: "Error",
        description: "Por favor ingrese un nombre para el proyecto.",
        variant: "destructive",
      });
      return;
    }

    createProjectMutation.mutate({
      name,
      description: description || undefined,
    });
  };

  const handleCreateUser = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const id = formData.get("id") as string;
    const email = formData.get("email") as string;
    const firstName = formData.get("firstName") as string;
    const lastName = formData.get("lastName") as string;
    const role = formData.get("role") as string;

    if (!id || !email || !firstName || !lastName || !role) {
      toast({
        title: "Error",
        description: "Por favor complete todos los campos obligatorios.",
        variant: "destructive",
      });
      return;
    }

    createUserMutation.mutate({
      id,
      email,
      firstName,
      lastName,
      role
    });
  };

  const handleAssignUser = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const userId = formData.get("userId") as string;
    const role = formData.get("role") as string;

    if (!selectedProject || !userId || !role) {
      toast({
        title: "Error",
        description: "Por favor seleccione un proyecto, usuario y rol.",
        variant: "destructive",
      });
      return;
    }

    addUserToProjectMutation.mutate({
      projectId: parseInt(selectedProject),
      userId,
      role
    });
  };

  // Get users not in selected project
  const availableUsers = users.filter(user => 
    !projectUsers.some(pu => pu.userId === user.id)
  );

  if (usersLoading) {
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
        title="Gestión de Usuarios" 
        subtitle="Administre usuarios del sistema y asignaciones de proyecto"
      />

      <div className="p-6 space-y-6">
        {/* System Users Section */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                Usuarios del Sistema
              </CardTitle>
              <CardDescription>
                Lista completa de usuarios registrados en la plataforma
              </CardDescription>
            </div>
            <Dialog open={showCreateUserDialog} onOpenChange={setShowCreateUserDialog}>
              <DialogTrigger asChild>
                <Button className="bg-blue-600 hover:bg-blue-700">
                  <UserPlus className="w-4 h-4 mr-2" />
                  Nuevo Usuario
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Crear Nuevo Usuario</DialogTitle>
                  <DialogDescription>
                    Complete la información para crear un nuevo usuario en el sistema.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleCreateUser} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="id">ID de Usuario *</Label>
                    <Input
                      id="id"
                      name="id"
                      type="text"
                      placeholder="Ej: juan.perez"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">Correo Electrónico *</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="Ej: juan.perez@mepyd.gob.do"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">Nombre *</Label>
                      <Input
                        id="firstName"
                        name="firstName"
                        type="text"
                        placeholder="Ej: Juan"
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="lastName">Apellido *</Label>
                      <Input
                        id="lastName"
                        name="lastName"
                        type="text"
                        placeholder="Ej: Pérez"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="role">Rol del Sistema *</Label>
                    <Select name="role" required>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccionar rol" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="system_admin">Administrador del Sistema</SelectItem>
                        <SelectItem value="project_admin">Administrador de Proyecto</SelectItem>
                        <SelectItem value="editor">Editor</SelectItem>
                        <SelectItem value="viewer">Visualizador</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setShowCreateUserDialog(false)}>
                      Cancelar
                    </Button>
                    <Button type="submit" disabled={createUserMutation.isPending}>
                      {createUserMutation.isPending ? "Creando..." : "Crear Usuario"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {users.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                      {user.profileImageUrl ? (
                        <img 
                          src={user.profileImageUrl} 
                          alt={`${user.firstName} ${user.lastName}`}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                      ) : (
                        <span className="text-blue-600 font-semibold">
                          {user.firstName?.[0]}{user.lastName?.[0]}
                        </span>
                      )}
                    </div>
                    <div>
                      <h3 className="font-medium">
                        {user.firstName} {user.lastName}
                      </h3>
                      <p className="text-sm text-gray-600">{user.email}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <Badge className={`${getRoleBadgeColor(user.role)} flex items-center gap-1`}>
                      {getRoleIcon(user.role)}
                      {getRoleLabel(user.role)}
                    </Badge>
                    
                    <Badge variant={user.isActive ? "default" : "secondary"}>
                      {user.isActive ? "Activo" : "Inactivo"}
                    </Badge>

                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleUserStatusChange(user)}
                        className={user.isActive ? "text-red-600" : "text-green-600"}
                      >
                        {user.isActive ? "Desactivar" : "Activar"}
                      </Button>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteUser(user)}
                        className="text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Project Users Section */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Usuarios por Proyecto
              </CardTitle>
              <CardDescription>
                Gestione las asignaciones de usuarios a proyectos específicos
              </CardDescription>
            </div>
            <Dialog open={showCreateProjectDialog} onOpenChange={setShowCreateProjectDialog}>
              <DialogTrigger asChild>
                <Button className="bg-green-600 hover:bg-green-700">
                  <UserPlus className="w-4 h-4 mr-2" />
                  Nuevo Proyecto
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Crear Nuevo Proyecto</DialogTitle>
                  <DialogDescription>
                    Ingrese el nombre y descripción del nuevo proyecto.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleCreateProject} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Nombre del Proyecto *</Label>
                    <Input
                      id="name"
                      name="name"
                      placeholder="Ej: Censo Nacional de Vivienda"
                      required
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="description">Descripción</Label>
                    <Input
                      id="description"
                      name="description"
                      placeholder="Descripción opcional del proyecto"
                    />
                  </div>
                  
                  <div className="flex gap-2 pt-4">
                    <Button
                      type="submit"
                      className="bg-green-600 hover:bg-green-700"
                      disabled={createProjectMutation.isPending}
                    >
                      {createProjectMutation.isPending ? "Creando..." : "Crear Proyecto"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowCreateProjectDialog(false)}
                    >
                      Cancelar
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-4">
              <Select value={selectedProject} onValueChange={setSelectedProject}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Seleccionar proyecto" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id.toString()}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {selectedProject && (
                <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
                  <DialogTrigger asChild>
                    <Button variant="outline">
                      <UserPlus className="w-4 h-4 mr-2" />
                      Asignar Usuario
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Asignar Usuario al Proyecto</DialogTitle>
                      <DialogDescription>
                        Seleccione un usuario y rol para asignar al proyecto seleccionado.
                      </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAssignUser} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="userId">Usuario</Label>
                        <Select name="userId" required>
                          <SelectTrigger>
                            <SelectValue placeholder="Seleccionar usuario" />
                          </SelectTrigger>
                          <SelectContent>
                            {availableUsers.map((user) => (
                              <SelectItem key={user.id} value={user.id}>
                                {user.firstName} {user.lastName} ({user.email})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="role">Rol en el Proyecto</Label>
                        <Select name="role" required>
                          <SelectTrigger>
                            <SelectValue placeholder="Seleccionar rol" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="project_admin">Administrador del Proyecto</SelectItem>
                            <SelectItem value="editor">Editor</SelectItem>
                            <SelectItem value="viewer">Visualizador</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setShowAssignDialog(false)}>
                          Cancelar
                        </Button>
                        <Button type="submit" disabled={addUserToProjectMutation.isPending}>
                          {addUserToProjectMutation.isPending ? "Asignando..." : "Asignar"}
                        </Button>
                      </div>
                    </form>
                  </DialogContent>
                </Dialog>
              )}
            </div>

            {selectedProject && (
              <div className="space-y-3">
                <h4 className="font-medium text-sm text-gray-700">
                  Usuarios asignados al proyecto
                </h4>
                {projectUsers.length === 0 ? (
                  <p className="text-gray-500 text-sm">
                    No hay usuarios asignados a este proyecto.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {projectUsers.map((projectUser) => {
                      const user = users.find(u => u.id === projectUser.userId);
                      if (!user) return null;

                      return (
                        <div
                          key={projectUser.id}
                          className="flex items-center justify-between p-3 border rounded-lg bg-gray-50"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                              <span className="text-blue-600 text-sm font-semibold">
                                {user.firstName?.[0]}{user.lastName?.[0]}
                              </span>
                            </div>
                            <div>
                              <p className="font-medium text-sm">
                                {user.firstName} {user.lastName}
                              </p>
                              <p className="text-xs text-gray-600">{user.email}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Badge className={`${getRoleBadgeColor(projectUser.role)} flex items-center gap-1`}>
                              {getRoleIcon(projectUser.role)}
                              {getRoleLabel(projectUser.role)}
                            </Badge>

                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => removeUserFromProjectMutation.mutate({
                                projectId: parseInt(selectedProject),
                                userId: user.id
                              })}
                              className="text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}