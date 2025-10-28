import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useServiceProvider } from '@/contexts/ServiceProviderContext';
import { 
  Shield, 
  Users, 
  Plus, 
  Edit, 
  Trash2, 
  Eye,
  EyeOff,
  User,
  Building2,
  Droplets,
  Waves,
  UserPlus,
  UserX
} from 'lucide-react';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";

interface SystemUser {
  id: string;
  username: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  lastLogin?: string;
  serviceProviders: string[]; // Array of assigned service providers
}

interface ServiceProviderInfo {
  id: string;
  code: string;
  name: string;
  fullName: string;
  description: string;
}

export default function UserManagementEnhanced() {
  const [systemUsers, setSystemUsers] = useState<SystemUser[]>([]);
  const [serviceProviders, setServiceProviders] = useState<ServiceProviderInfo[]>([]);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedUser, setSelectedUser] = useState<SystemUser | null>(null);
  
  // Form state for creating/editing users
  const [userForm, setUserForm] = useState({
    username: '',
    password: '',
    email: '',
    firstName: '',
    lastName: '',
    role: 'viewer',
    serviceProviders: [] as string[]
  });

  const { toast } = useToast();
  const { isAdmin, currentUser, selectedProvider } = useServiceProvider();
  
  // Check if user is a provider admin
  // system_admin assigned to a provider = provider admin
  const isProviderAdmin = 
    currentUser?.role === "admin" || 
    currentUser?.role === "provider_admin" ||
    (currentUser?.role === "system_admin" && currentUser?.serviceProviderId);
  const myProviderId = selectedProvider || currentUser?.serviceProviderId;
  
  // Filtered users based on permissions
  const filteredUsers = systemUsers.filter(user => {
    // Admin general ve todos
    if (isAdmin) return true;
    
    // Admin de prestadora solo ve usuarios de su prestadora
    if (isProviderAdmin && myProviderId) {
      return user.serviceProviders.includes(myProviderId);
    }
    
    return false;
  });
  
  // Filtered service providers for selection
  const availableProviders = serviceProviders.filter(provider => {
    // Admin general ve todas las prestadoras
    if (isAdmin) return true;
    
    // Admin de prestadora solo ve su prestadora
    if (isProviderAdmin && myProviderId) {
      return provider.code === myProviderId;
    }
    
    return false;
  });

  const getProviderIcon = (provider: string) => {
    switch (provider) {
      case 'coraasan': return <Droplets className="h-3 w-3" />;
      case 'inapa': return <Waves className="h-3 w-3" />;
      case 'coraavega': return <Droplets className="h-3 w-3" />;
      case 'coaarom': return <Droplets className="h-3 w-3" />;
      case 'indhri': return <Building2 className="h-3 w-3" />;
      default: return <Building2 className="h-3 w-3" />;
    }
  };

  const getProviderColor = (provider: string) => {
    switch (provider) {
      case 'coraasan': return 'text-blue-700 bg-blue-50 border-blue-200';
      case 'inapa': return 'text-green-700 bg-green-50 border-green-200';
      case 'coraavega': return 'text-orange-700 bg-orange-50 border-orange-200';
      case 'coaarom': return 'text-pink-700 bg-pink-50 border-pink-200';
      case 'indhri': return 'text-purple-700 bg-purple-50 border-purple-200';
      default: return 'text-gray-700 bg-gray-50 border-gray-200';
    }
  };

  const getRoleDisplayName = (role: string) => {
    switch (role) {
      case 'project_admin': return 'Administrador de Proyecto';
      case 'editor': return 'Editor';
      case 'viewer': return 'Visualizador';
      case 'system_admin': return 'Administrador del Sistema';
      default: return role;
    }
  };

  const loadServiceProviders = async () => {
    try {
      const response = await fetch('/api/service-providers');
      if (response.ok) {
        const providers = await response.json();
        // Transform to match interface with code as id
        const transformed = providers.map((p: any) => ({
          id: p.code,
          code: p.code,
          name: p.name,
          fullName: p.fullName,
          description: p.description
        }));
        setServiceProviders(transformed);
      }
    } catch (error) {
      console.error('Error loading service providers:', error);
      toast({
        title: "Error",
        description: "No se pudieron cargar las prestadoras de servicios",
        variant: "destructive",
      });
    }
  };

  const loadSystemUsers = async () => {
    try {
      const response = await fetch('/api/users/enhanced');
      if (response.ok) {
        const users = await response.json();
        setSystemUsers(users);
      }
    } catch (error) {
      console.error('Error loading users:', error);
      toast({
        title: "Error",
        description: "No se pudieron cargar los usuarios del sistema",
        variant: "destructive",
      });
    }
  };

  const createOrUpdateUser = async (isEdit = false) => {
    if (!userForm.username || (!isEdit && !userForm.password) || !userForm.email) {
      toast({
        title: "Error de validación",
        description: "Usuario, contraseña (si es nuevo) y email son requeridos",
        variant: "destructive",
      });
      return;
    }

    if (userForm.serviceProviders.length === 0) {
      toast({
        title: "Error de validación",
        description: "Debe asignar al usuario a al menos una prestadora de servicios",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const url = isEdit ? `/api/users/${selectedUser?.id}` : '/api/users/create-enhanced';
      const method = isEdit ? 'PUT' : 'POST';
      
      // Prepare data - only include password if it's provided (for edits) or required (for creates)
      const requestData: any = {
        username: userForm.username,
        email: userForm.email,
        firstName: userForm.firstName,
        lastName: userForm.lastName,
        role: userForm.role,
        serviceProviders: userForm.serviceProviders
      };
      
      // Include password only if provided
      if (userForm.password && userForm.password.trim() !== '') {
        requestData.password = userForm.password;
      }
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestData),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      if (data.success) {
        toast({
          title: isEdit ? "Usuario actualizado" : "Usuario creado",
          description: `Usuario ${userForm.username} ${isEdit ? 'actualizado' : 'creado'} exitosamente`,
        });
        
        // Reset form and close dialog
        setUserForm({
          username: '',
          password: '',
          email: '',
          firstName: '',
          lastName: '',
          role: 'viewer',
          serviceProviders: []
        });
        setIsCreateDialogOpen(false);
        setIsEditDialogOpen(false);
        setSelectedUser(null);
        
        // Reload users
        loadSystemUsers();
      } else {
        toast({
          title: isEdit ? "Error al actualizar usuario" : "Error al crear usuario",
          description: data.error || `No se pudo ${isEdit ? 'actualizar' : 'crear'} el usuario`,
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error with user operation:', error);
      toast({
        title: "Error de conexión",
        description: `No se pudo ${isEdit ? 'actualizar' : 'crear'} el usuario`,
        variant: "destructive",
      });
    }
    setIsLoading(false);
  };

  const handleEdit = (user: SystemUser) => {
    setSelectedUser(user);
    setUserForm({
      username: user.username,
      password: '', // Don't load password for security
      email: user.email,
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      role: user.role,
      serviceProviders: user.serviceProviders || []
    });
    setIsEditDialogOpen(true);
  };

  const handleDelete = async (user: SystemUser) => {
    if (!confirm(`¿Está seguro de desactivar al usuario "${user.username}"? El usuario ya no podrá acceder al sistema pero sus datos se mantendrán.`)) {
      return;
    }

    setIsLoading(true);
    try {
      // Determine if it's an admin user or service provider user
      const isAdminUser = user.role === 'system_admin' || user.serviceProviders.length === 0;
      
      let response;
      if (isAdminUser) {
        // Delete admin user
        response = await fetch(`/api/auth/admin/users/${user.id}`, {
          method: 'DELETE',
        });
      } else {
        // Delete service provider user - use the first service provider
        const serviceProvider = user.serviceProviders[0] || 'coraasan';
        response = await fetch(`/api/auth/users/${serviceProvider}/${user.id}`, {
          method: 'DELETE',
        });
      }

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Usuario desactivado",
          description: `Usuario ${user.username} ha sido desactivado correctamente`,
        });
        
        // Reload users
        loadSystemUsers();
      } else {
        toast({
          title: "Error al desactivar usuario",
          description: data.error || 'No se pudo desactivar el usuario',
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error deleting user:', error);
      toast({
        title: "Error",
        description: "Error al eliminar el usuario",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleProviderToggle = (providerId: string, checked: boolean) => {
    setUserForm(prev => ({
      ...prev,
      serviceProviders: checked 
        ? [...prev.serviceProviders, providerId]
        : prev.serviceProviders.filter(id => id !== providerId)
    }));
  };

  const resetForm = () => {
    setUserForm({
      username: '',
      password: '',
      email: '',
      firstName: '',
      lastName: '',
      role: 'viewer',
      serviceProviders: []
    });
    setSelectedUser(null);
  };

  useEffect(() => {
    loadServiceProviders();
    loadSystemUsers();
  }, []);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Users className="h-8 w-8 text-blue-600" />
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Gestión de Usuarios</h1>
            <p className="text-gray-600">Administra usuarios y sus asignaciones a prestadoras de servicios</p>
          </div>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={(open) => {
          setIsCreateDialogOpen(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-2">
              <UserPlus className="h-4 w-4" />
              Crear Usuario
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Crear Nuevo Usuario</DialogTitle>
              <DialogDescription>
                Crea un nuevo usuario y asígnalo a una o más prestadoras de servicios
              </DialogDescription>
            </DialogHeader>
            
            <div className="grid gap-4 py-4">
              {/* User Basic Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="username">Usuario *</Label>
                  <Input
                    id="username"
                    placeholder="usuario123"
                    value={userForm.username}
                    onChange={(e) => setUserForm({...userForm, username: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email *</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="usuario@correo.com"
                    value={userForm.email}
                    onChange={(e) => setUserForm({...userForm, email: e.target.value})}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Contraseña *</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Contraseña segura"
                    value={userForm.password}
                    onChange={(e) => setUserForm({...userForm, password: e.target.value})}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">Nombre</Label>
                  <Input
                    id="firstName"
                    placeholder="Opcional"
                    value={userForm.firstName}
                    onChange={(e) => setUserForm({...userForm, firstName: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Apellido</Label>
                  <Input
                    id="lastName"
                    placeholder="Opcional"
                    value={userForm.lastName}
                    onChange={(e) => setUserForm({...userForm, lastName: e.target.value})}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="role">Rol</Label>
                <Select value={userForm.role} onValueChange={(value) => setUserForm({...userForm, role: value})}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="viewer">Visualizador</SelectItem>
                    <SelectItem value="editor">Editor</SelectItem>
                    <SelectItem value="project_admin">Administrador de Proyecto</SelectItem>
                    <SelectItem value="system_admin">Administrador del Sistema</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Service Provider Assignment */}
              <div className="space-y-3">
                <Label>Asignar a Prestadoras de Servicios *</Label>
                <p className="text-sm text-gray-600">Selecciona las prestadoras a las que este usuario tendrá acceso</p>
                <div className="space-y-3">
                  {availableProviders.map((provider) => (
                    <div key={provider.id} className="flex items-start space-x-3">
                      <Checkbox
                        id={provider.id}
                        checked={userForm.serviceProviders.includes(provider.id)}
                        onCheckedChange={(checked) => handleProviderToggle(provider.id, !!checked)}
                      />
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          {getProviderIcon(provider.id)}
                          <Label htmlFor={provider.id} className="text-sm font-medium cursor-pointer">
                            {provider.name} - {provider.fullName}
                          </Label>
                        </div>
                        <p className="text-xs text-gray-500">{provider.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsCreateDialogOpen(false);
                  resetForm();
                }}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={() => createOrUpdateUser(false)}
                disabled={isLoading}
              >
                {isLoading ? 'Creando...' : 'Crear Usuario'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Users Table */}
      <Card>
        <CardHeader>
          <CardTitle>Usuarios del Sistema</CardTitle>
          <CardDescription>
            Lista de todos los usuarios registrados y sus asignaciones a prestadoras
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuario</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Rol</TableHead>
                <TableHead>Prestadoras Asignadas</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Último Acceso</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-gray-600" />
                      {user.username}
                    </div>
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    {user.firstName || user.lastName ? 
                      `${user.firstName || ''} ${user.lastName || ''}`.trim() : 
                      'No especificado'
                    }
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {getRoleDisplayName(user.role)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {user.serviceProviders.map((providerId) => {
                        const provider = serviceProviders.find(p => p.id === providerId);
                        return (
                          <Badge 
                            key={providerId} 
                            className={`flex items-center gap-1 text-xs ${getProviderColor(providerId)}`}
                          >
                            {getProviderIcon(providerId)}
                            {provider?.name || providerId.toUpperCase()}
                          </Badge>
                        );
                      })}
                      {user.serviceProviders.length === 0 && (
                        <span className="text-xs text-gray-500">Sin asignar</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={user.isActive ? "default" : "secondary"}>
                      {user.isActive ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {user.lastLogin ? 
                      new Date(user.lastLogin).toLocaleString('es-ES') : 
                      'Nunca'
                    }
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleEdit(user)}
                        data-testid={`button-edit-user-${user.id}`}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleDelete(user)}
                        disabled={isLoading}
                        className="text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                        data-testid={`button-deactivate-user-${user.id}`}
                        title="Desactivar usuario"
                      >
                        <UserX className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {systemUsers.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              No hay usuarios registrados en el sistema
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={(open) => {
        setIsEditDialogOpen(open);
        if (!open) {
          resetForm();
        }
      }}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Usuario</DialogTitle>
            <DialogDescription>
              Modifica la información del usuario y sus asignaciones
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            {/* Same form fields as create, but without password requirement */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-username">Usuario</Label>
                <Input
                  id="edit-username"
                  placeholder="usuario123"
                  value={userForm.username}
                  onChange={(e) => setUserForm({...userForm, username: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-email">Email</Label>
                <Input
                  id="edit-email"
                  type="email"
                  placeholder="usuario@correo.com"
                  value={userForm.email}
                  onChange={(e) => setUserForm({...userForm, email: e.target.value})}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-password">Nueva Contraseña (opcional)</Label>
              <div className="relative">
                <Input
                  id="edit-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Dejar vacío para mantener la actual"
                  value={userForm.password}
                  onChange={(e) => setUserForm({...userForm, password: e.target.value})}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-firstName">Nombre</Label>
                <Input
                  id="edit-firstName"
                  placeholder="Opcional"
                  value={userForm.firstName}
                  onChange={(e) => setUserForm({...userForm, firstName: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-lastName">Apellido</Label>
                <Input
                  id="edit-lastName"
                  placeholder="Opcional"
                  value={userForm.lastName}
                  onChange={(e) => setUserForm({...userForm, lastName: e.target.value})}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-role">Rol</Label>
              <Select value={userForm.role} onValueChange={(value) => setUserForm({...userForm, role: value})}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="viewer">Visualizador</SelectItem>
                  <SelectItem value="editor">Editor</SelectItem>
                  <SelectItem value="project_admin">Administrador de Proyecto</SelectItem>
                  <SelectItem value="system_admin">Administrador del Sistema</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Service Provider Assignment */}
            <div className="space-y-3">
              <Label>Prestadoras de Servicios Asignadas</Label>
              <div className="space-y-3">
                {availableProviders.map((provider) => (
                  <div key={provider.id} className="flex items-start space-x-3">
                    <Checkbox
                      id={`edit-${provider.id}`}
                      checked={userForm.serviceProviders.includes(provider.id)}
                      onCheckedChange={(checked) => handleProviderToggle(provider.id, !!checked)}
                    />
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {getProviderIcon(provider.id)}
                        <Label htmlFor={`edit-${provider.id}`} className="text-sm font-medium cursor-pointer">
                          {provider.name} - {provider.fullName}
                        </Label>
                      </div>
                      <p className="text-xs text-gray-500">{provider.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsEditDialogOpen(false);
                resetForm();
              }}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={() => createOrUpdateUser(true)}
              disabled={isLoading}
            >
              {isLoading ? 'Actualizando...' : 'Actualizar Usuario'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}