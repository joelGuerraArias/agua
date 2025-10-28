import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useServiceProvider } from '@/contexts/ServiceProviderContext';
import { 
  Shield, 
  Users, 
  Plus, 
  Edit, 
  Trash2, 
  Key, 
  Mail, 
  User, 
  Building2,
  Droplets,
  Waves,
  Eye,
  EyeOff,
  DollarSign,
  FileText,
  Check,
  X,
  ExternalLink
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
import { Separator } from '@/components/ui/separator';

interface ServiceProviderUser {
  id: number;
  serviceProvider: string;
  username: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: string;
  permissions?: any;
  isActive: boolean;
  createdAt: string;
  lastLogin?: string;
}

interface AdminUser {
  id: number;
  username: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  lastLogin?: string;
}

interface PendingExpense {
  id: number;
  projectId: number;
  projectName: string;
  description: string;
  amount: string;
  currency: string;
  category: string;
  status: string;
  requestedBy: number;
  requestedByName?: string;
  expenseDate: string;
  supportingDocument: string | null;
  createdAt: string;
}

export default function AdminPanel() {
  const [serviceProviderUsers, setServiceProviderUsers] = useState<ServiceProviderUser[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>('coraasan');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreateAdminDialogOpen, setIsCreateAdminDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  
  // Pending expenses states
  const [selectedDocument, setSelectedDocument] = useState<string | null>(null);
  const [isDocumentDialogOpen, setIsDocumentDialogOpen] = useState(false);
  
  // Form states for creating service provider users
  const [newUser, setNewUser] = useState({
    username: '',
    password: '',
    email: '',
    firstName: '',
    lastName: '',
    role: 'viewer'
  });

  // Form states for creating admin users
  const [newAdminUser, setNewAdminUser] = useState({
    username: '',
    password: '',
    email: '',
    firstName: '',
    lastName: '',
    role: 'system_admin'
  });

  const { toast } = useToast();
  const { getProviderName } = useServiceProvider();

  // Fetch all pending expenses from all projects
  const { data: pendingExpenses = [], isLoading: isLoadingExpenses, refetch: refetchExpenses } = useQuery<PendingExpense[]>({
    queryKey: ['/api/expenses/pending'],
  });

  // Mutation to approve/reject expenses
  const updateExpenseStatusMutation = useMutation({
    mutationFn: async ({ projectId, expenseId, status }: { projectId: number; expenseId: number; status: 'approved' | 'rejected' }) => {
      return apiRequest('PATCH', `/api/water-projects/${projectId}/expenses/${expenseId}`, { status });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/expenses/pending'] });
      queryClient.invalidateQueries({ queryKey: ['/api/water-projects'] });
      toast({
        title: variables.status === 'approved' ? 'Gasto Aprobado' : 'Gasto Rechazado',
        description: `El gasto ha sido ${variables.status === 'approved' ? 'aprobado' : 'rechazado'} exitosamente.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'No se pudo actualizar el estado del gasto',
        variant: 'destructive',
      });
    },
  });

  const handleApproveExpense = (projectId: number, expenseId: number) => {
    if (confirm('¿Está seguro de que desea aprobar este gasto?')) {
      updateExpenseStatusMutation.mutate({ projectId, expenseId, status: 'approved' });
    }
  };

  const handleRejectExpense = (projectId: number, expenseId: number) => {
    if (confirm('¿Está seguro de que desea rechazar este gasto?')) {
      updateExpenseStatusMutation.mutate({ projectId, expenseId, status: 'rejected' });
    }
  };

  const handleViewDocument = (documentUrl: string) => {
    setSelectedDocument(documentUrl);
    setIsDocumentDialogOpen(true);
  };

  const getProviderDisplayName = (provider: string) => {
    const providers: Record<string, string> = {
      coraasan: "CORAASAN",
      inapa: "INAPA", 
      coraavega: "CORAAVEGA",
      coaarom: "COAAROM",
      indhri: "INDHRI",
    };
    return providers[provider] || "Prestadora";
  };

  const getProviderIcon = (provider: string) => {
    switch (provider) {
      case 'coraasan': return <Droplets className="h-4 w-4" />;
      case 'inapa': return <Waves className="h-4 w-4" />;
      case 'indhri': return <Building2 className="h-4 w-4" />;
      default: return <Building2 className="h-4 w-4" />;
    }
  };

  const getProviderColor = (provider: string) => {
    switch (provider) {
      case 'coraasan': return 'text-blue-700 bg-blue-50 border-blue-200';
      case 'inapa': return 'text-green-700 bg-green-50 border-green-200';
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

  const loadServiceProviderUsers = async (provider: string) => {
    try {
      const response = await fetch(`/api/auth/users/${provider}`);
      if (response.ok) {
        const users = await response.json();
        setServiceProviderUsers(users);
      }
    } catch (error) {
      console.error('Error loading users:', error);
      toast({
        title: "Error",
        description: "No se pudieron cargar los usuarios",
        variant: "destructive",
      });
    }
  };

  const loadAdminUsers = async () => {
    try {
      // Initialize system first
      await fetch('/api/auth/init', { method: 'POST' });
      
      const response = await fetch('/api/auth/admin/users');
      if (response.ok) {
        const users = await response.json();
        setAdminUsers(users);
      }
    } catch (error) {
      console.error('Error loading admin users:', error);
    }
  };

  const createServiceProviderUser = async () => {
    if (!newUser.username || !newUser.password || !newUser.email) {
      toast({
        title: "Error de validación",
        description: "Usuario, contraseña y email son requeridos",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`/api/auth/users/${selectedProvider}/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...newUser
        }),
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Usuario creado",
          description: `Usuario ${newUser.username} creado exitosamente para ${getProviderDisplayName(selectedProvider)}`,
        });
        
        // Reset form and close dialog
        setNewUser({
          username: '',
          password: '',
          email: '',
          firstName: '',
          lastName: '',
          role: 'viewer'
        });
        setIsCreateDialogOpen(false);
        
        // Reload users
        loadServiceProviderUsers(selectedProvider);
      } else {
        toast({
          title: "Error al crear usuario",
          description: data.error || "No se pudo crear el usuario",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error creating user:', error);
      toast({
        title: "Error de conexión",
        description: "No se pudo crear el usuario",
        variant: "destructive",
      });
    }
    setIsLoading(false);
  };

  const createAdminUser = async () => {
    if (!newAdminUser.username || !newAdminUser.password || !newAdminUser.email) {
      toast({
        title: "Error de validación",
        description: "Usuario, contraseña y email son requeridos",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/auth/admin/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newAdminUser),
      });

      const data = await response.json();

      if (data.success) {
        toast({
          title: "Administrador creado",
          description: `Usuario administrador ${newAdminUser.username} creado exitosamente`,
        });
        
        // Reset form and close dialog
        setNewAdminUser({
          username: '',
          password: '',
          email: '',
          firstName: '',
          lastName: '',
          role: 'system_admin'
        });
        setIsCreateAdminDialogOpen(false);
        
        // Reload admin users
        loadAdminUsers();
      } else {
        toast({
          title: "Error al crear administrador",
          description: data.error || "No se pudo crear el administrador",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error creating admin user:', error);
      toast({
        title: "Error de conexión",
        description: "No se pudo crear el administrador",
        variant: "destructive",
      });
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadServiceProviderUsers(selectedProvider);
    loadAdminUsers();
  }, [selectedProvider]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="h-8 w-8 text-blue-600" />
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Panel de Administración</h1>
              <p className="text-gray-600">Gestión de usuarios y credenciales del sistema MEPYD</p>
            </div>
          </div>
        </div>

        {/* Admin Users Section */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-gray-600" />
                <CardTitle>Usuarios Administradores</CardTitle>
              </div>
              <Dialog open={isCreateAdminDialogOpen} onOpenChange={setIsCreateAdminDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="flex items-center gap-2">
                    <Plus className="h-4 w-4" />
                    Crear Administrador
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[600px]">
                  <DialogHeader>
                    <DialogTitle>Crear Usuario Administrador</DialogTitle>
                    <DialogDescription>
                      Crea un nuevo usuario con acceso administrativo completo al sistema MEPYD.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="admin-username">Usuario</Label>
                        <Input
                          id="admin-username"
                          placeholder="admin123"
                          value={newAdminUser.username}
                          onChange={(e) => setNewAdminUser({...newAdminUser, username: e.target.value})}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="admin-email">Email</Label>
                        <Input
                          id="admin-email"
                          type="email"
                          placeholder="admin@mepyd.gob.do"
                          value={newAdminUser.email}
                          onChange={(e) => setNewAdminUser({...newAdminUser, email: e.target.value})}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="admin-password">Contraseña</Label>
                      <div className="relative">
                        <Input
                          id="admin-password"
                          type={showAdminPassword ? "text" : "password"}
                          placeholder="Contraseña segura"
                          value={newAdminUser.password}
                          onChange={(e) => setNewAdminUser({...newAdminUser, password: e.target.value})}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                          onClick={() => setShowAdminPassword(!showAdminPassword)}
                        >
                          {showAdminPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="admin-firstName">Nombre</Label>
                        <Input
                          id="admin-firstName"
                          placeholder="Opcional"
                          value={newAdminUser.firstName}
                          onChange={(e) => setNewAdminUser({...newAdminUser, firstName: e.target.value})}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="admin-lastName">Apellido</Label>
                        <Input
                          id="admin-lastName"
                          placeholder="Opcional"
                          value={newAdminUser.lastName}
                          onChange={(e) => setNewAdminUser({...newAdminUser, lastName: e.target.value})}
                        />
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsCreateAdminDialogOpen(false)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      onClick={createAdminUser}
                      disabled={isLoading}
                    >
                      {isLoading ? 'Creando...' : 'Crear Administrador'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
            <CardDescription>
              Usuarios con acceso completo al sistema y capacidad para crear usuarios por prestadora
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Usuario</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Último Acceso</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {adminUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-blue-600" />
                        {user.username}
                      </div>
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      {user.firstName || user.lastName ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : 'No especificado'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={user.isActive ? "default" : "secondary"}>
                        {user.isActive ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {user.lastLogin ? new Date(user.lastLogin).toLocaleString('es-ES') : 'Nunca'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="outline" size="sm">
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Separator />

        {/* Service Provider Users Section */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-gray-600" />
                <CardTitle>Usuarios por Prestadora</CardTitle>
              </div>
              <div className="flex items-center gap-4">
                <Select value={selectedProvider} onValueChange={setSelectedProvider}>
                  <SelectTrigger className="w-[200px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="coraasan">CORAASAN</SelectItem>
                    <SelectItem value="inapa">INAPA</SelectItem>
                    <SelectItem value="indhri">INDRHI</SelectItem>
                  </SelectContent>
                </Select>
                <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
                  <DialogTrigger asChild>
                    <Button className="flex items-center gap-2">
                      <Plus className="h-4 w-4" />
                      Crear Usuario
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[600px]">
                    <DialogHeader>
                      <DialogTitle>
                        Crear Usuario para {getProviderDisplayName(selectedProvider)}
                      </DialogTitle>
                      <DialogDescription>
                        Crea un nuevo usuario con acceso específico a la prestadora {getProviderDisplayName(selectedProvider)}.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="username">Usuario</Label>
                          <Input
                            id="username"
                            placeholder="usuario123"
                            value={newUser.username}
                            onChange={(e) => setNewUser({...newUser, username: e.target.value})}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="email">Email</Label>
                          <Input
                            id="email"
                            type="email"
                            placeholder="usuario@correo.com"
                            value={newUser.email}
                            onChange={(e) => setNewUser({...newUser, email: e.target.value})}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="password">Contraseña</Label>
                        <div className="relative">
                          <Input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            placeholder="Contraseña segura"
                            value={newUser.password}
                            onChange={(e) => setNewUser({...newUser, password: e.target.value})}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                            onClick={() => setShowPassword(!showPassword)}
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="firstName">Nombre</Label>
                          <Input
                            id="firstName"
                            placeholder="Opcional"
                            value={newUser.firstName}
                            onChange={(e) => setNewUser({...newUser, firstName: e.target.value})}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="lastName">Apellido</Label>
                          <Input
                            id="lastName"
                            placeholder="Opcional"
                            value={newUser.lastName}
                            onChange={(e) => setNewUser({...newUser, lastName: e.target.value})}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="role">Rol</Label>
                        <Select value={newUser.role} onValueChange={(value) => setNewUser({...newUser, role: value})}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="viewer">Visualizador</SelectItem>
                            <SelectItem value="editor">Editor</SelectItem>
                            <SelectItem value="project_admin">Administrador de Proyecto</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsCreateDialogOpen(false)}
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="button"
                        onClick={createServiceProviderUser}
                        disabled={isLoading}
                      >
                        {isLoading ? 'Creando...' : 'Crear Usuario'}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
            <CardDescription>
              Gestiona usuarios con acceso específico a cada prestadora de servicios de agua
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-4">
              <Badge className={`flex items-center gap-2 w-fit ${getProviderColor(selectedProvider)}`}>
                {getProviderIcon(selectedProvider)}
                {getProviderDisplayName(selectedProvider)} - {serviceProviderUsers.length} usuarios
              </Badge>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Usuario</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Último Acceso</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {serviceProviderUsers.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-gray-600" />
                        {user.username}
                      </div>
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      {user.firstName || user.lastName ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : 'No especificado'}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {getRoleDisplayName(user.role)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={user.isActive ? "default" : "secondary"}>
                        {user.isActive ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {user.lastLogin ? new Date(user.lastLogin).toLocaleString('es-ES') : 'Nunca'}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="outline" size="sm">
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {serviceProviderUsers.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                No hay usuarios registrados para {getProviderDisplayName(selectedProvider)}
              </div>
            )}
          </CardContent>
        </Card>

        <Separator />

        {/* Pending Expenses Section */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-gray-600" />
                <CardTitle>Gastos Pendientes de Aprobación</CardTitle>
              </div>
              <Badge variant="secondary" className="text-lg">
                {pendingExpenses.length} pendiente{pendingExpenses.length !== 1 ? 's' : ''}
              </Badge>
            </div>
            <CardDescription>
              Todos los gastos pendientes de aprobación de todos los proyectos
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingExpenses ? (
              <div className="text-center py-8 text-gray-500">
                Cargando gastos pendientes...
              </div>
            ) : pendingExpenses.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No hay gastos pendientes de aprobación
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Proyecto</TableHead>
                    <TableHead>Descripción</TableHead>
                    <TableHead>Monto</TableHead>
                    <TableHead>Categoría</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Solicitado Por</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingExpenses.map((expense) => (
                    <TableRow key={expense.id} data-testid={`expense-row-${expense.id}`}>
                      <TableCell className="font-medium">
                        {expense.projectName || 'Proyecto sin nombre'}
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <div className="truncate" title={expense.description}>
                          {expense.description}
                        </div>
                      </TableCell>
                      <TableCell className="font-semibold">
                        {parseFloat(expense.amount).toLocaleString('es-DO', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{' '}
                        {expense.currency}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {expense.category || 'Sin categoría'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {new Date(expense.expenseDate).toLocaleDateString('es-ES')}
                      </TableCell>
                      <TableCell>
                        {expense.requestedByName || 'Desconocido'}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {expense.supportingDocument && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleViewDocument(expense.supportingDocument!)}
                              data-testid={`button-view-document-${expense.id}`}
                            >
                              <FileText className="h-4 w-4 mr-1" />
                              Ver Documento
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-green-600 hover:text-green-700 hover:bg-green-50"
                            onClick={() => handleApproveExpense(expense.projectId, expense.id)}
                            disabled={updateExpenseStatusMutation.isPending}
                            data-testid={`button-approve-${expense.id}`}
                          >
                            <Check className="h-4 w-4 mr-1" />
                            Aprobar
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => handleRejectExpense(expense.projectId, expense.id)}
                            disabled={updateExpenseStatusMutation.isPending}
                            data-testid={`button-reject-${expense.id}`}
                          >
                            <X className="h-4 w-4 mr-1" />
                            Rechazar
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Document Viewing Dialog */}
        <Dialog open={isDocumentDialogOpen} onOpenChange={setIsDocumentDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh]">
            <DialogHeader>
              <DialogTitle>Documento de Soporte</DialogTitle>
              <DialogDescription>
                Visualización del documento adjunto al gasto
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-auto">
              {selectedDocument && (
                <div className="w-full h-[600px]">
                  {selectedDocument.toLowerCase().endsWith('.pdf') ? (
                    <iframe
                      src={selectedDocument}
                      className="w-full h-full border rounded"
                      title="Documento de soporte"
                    />
                  ) : (
                    <img
                      src={selectedDocument}
                      alt="Documento de soporte"
                      className="w-full h-auto object-contain"
                    />
                  )}
                </div>
              )}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => window.open(selectedDocument || '', '_blank')}
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                Abrir en nueva pestaña
              </Button>
              <Button onClick={() => setIsDocumentDialogOpen(false)}>
                Cerrar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}