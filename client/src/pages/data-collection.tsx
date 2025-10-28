import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import Header from "@/components/header";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useActiveProject } from "@/contexts/ActiveProjectContext";
import { useState } from "react";

export default function DataCollection() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [formFilter, setFormFilter] = useState("all");
  const { toast } = useToast();
  const { activeProjectId } = useActiveProject();

  const { data: submissions = [], isLoading } = useQuery({
    queryKey: ["/api/form-submissions", activeProjectId],
    queryFn: async () => {
      if (!activeProjectId) return [];
      const response = await fetch(`/api/form-submissions?waterProjectId=${activeProjectId}`, { 
        credentials: 'include' 
      });
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!activeProjectId,
  });

  console.log("Submissions data:", submissions);

  const { data: forms = [] } = useQuery({
    queryKey: ["/api/forms"],
  });

  // Mutation to update validation status
  const updateValidationStatusMutation = useMutation({
    mutationFn: async ({ submissionId, status }: { submissionId: number; status: string }) => {
      return await apiRequest("PUT", `/api/form-submissions/${submissionId}`, { 
        validationStatus: status,
        validatedBy: 'admin',
        validatedAt: new Date().toISOString()
      });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/form-submissions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Estado actualizado",
        description: `Envío ${variables.status === 'approved' ? 'aprobado' : 'rechazado'} exitosamente`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo actualizar el estado de validación",
        variant: "destructive",
      });
    },
  });

  // Mutation to delete submission
  const deleteSubmissionMutation = useMutation({
    mutationFn: async (submissionId: number) => {
      return await apiRequest("DELETE", `/api/form-submissions/${submissionId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/form-submissions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Dato eliminado",
        description: "El dato se ha eliminado exitosamente",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo eliminar el dato",
        variant: "destructive",
      });
    },
  });

  const handleDeleteSubmission = (submissionId: number, formName: string) => {
    if (window.confirm(`¿Estás seguro de que quieres eliminar este dato de "${formName}"? Esta acción no se puede deshacer.`)) {
      deleteSubmissionMutation.mutate(submissionId);
    }
  };

  const handleImportData = () => {
    // TODO: Implement data import functionality
    console.log("Import data clicked");
  };

  const handleExportData = () => {
    // TODO: Implement data export functionality
    console.log("Export data clicked");
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <Badge className="bg-green-100 text-green-800">Aprobado</Badge>;
      case 'rejected':
        return <Badge className="bg-red-100 text-red-800">Rechazado</Badge>;
      default:
        return <Badge className="bg-yellow-100 text-yellow-800">Pendiente</Badge>;
    }
  };

  const filteredSubmissions = submissions.filter((submission: any) => {
    const matchesSearch = searchTerm === "" || 
      JSON.stringify(submission.data).toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || submission.validationStatus === statusFilter;
    const matchesForm = formFilter === "all" || submission.formId.toString() === formFilter;
    
    return matchesSearch && matchesStatus && matchesForm;
  });

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-spinner fa-spin text-4xl text-primary mb-4"></i>
          <p className="text-lg text-secondary-color">Cargando datos recolectados...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Header
        title="Datos Recolectados"
        subtitle="Gestiona y valida los datos enviados a través de formularios"
        action={{
          label: "Importar Datos",
          icon: "fas fa-file-import",
          onClick: handleImportData
        }}
      />

      <main className="flex-1 overflow-y-auto p-6 scrollbar-thin">
        {/* Data Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card className="bg-surface shadow-sm border border-gray-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-secondary-color">Total Registros</p>
                  <p className="text-3xl font-bold text-gray-900 mt-2">{submissions.length}</p>
                </div>
                <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center">
                  <i className="fas fa-database text-blue-600 text-xl"></i>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-surface shadow-sm border border-gray-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-secondary-color">Pendientes</p>
                  <p className="text-3xl font-bold text-gray-900 mt-2">
                    {submissions.filter((s: any) => s.validationStatus === 'pending').length}
                  </p>
                </div>
                <div className="h-12 w-12 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <i className="fas fa-clock text-yellow-600 text-xl"></i>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-surface shadow-sm border border-gray-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-secondary-color">Aprobados</p>
                  <p className="text-3xl font-bold text-gray-900 mt-2">
                    {submissions.filter((s: any) => s.validationStatus === 'approved').length}
                  </p>
                </div>
                <div className="h-12 w-12 bg-green-100 rounded-lg flex items-center justify-center">
                  <i className="fas fa-check text-green-600 text-xl"></i>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-surface shadow-sm border border-gray-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-secondary-color">Rechazados</p>
                  <p className="text-3xl font-bold text-gray-900 mt-2">
                    {submissions.filter((s: any) => s.validationStatus === 'rejected').length}
                  </p>
                </div>
                <div className="h-12 w-12 bg-red-100 rounded-lg flex items-center justify-center">
                  <i className="fas fa-times text-red-600 text-xl"></i>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters and Actions */}
        <Card className="bg-surface shadow-sm border border-gray-200 mb-6">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex flex-col sm:flex-row gap-4 flex-1">
                <div className="flex-1">
                  <Input
                    placeholder="Buscar en los datos..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full"
                  />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full sm:w-40">
                    <SelectValue placeholder="Estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los estados</SelectItem>
                    <SelectItem value="pending">Pendiente</SelectItem>
                    <SelectItem value="approved">Aprobado</SelectItem>
                    <SelectItem value="rejected">Rechazado</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={formFilter} onValueChange={setFormFilter}>
                  <SelectTrigger className="w-full sm:w-48">
                    <SelectValue placeholder="Formulario" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los formularios</SelectItem>
                    {forms.map((form: any) => (
                      <SelectItem key={form.id} value={form.id.toString()}>
                        {form.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleExportData}>
                  <i className="fas fa-file-export mr-2"></i>
                  Exportar
                </Button>
                <Button onClick={handleImportData} className="bg-primary hover:bg-primary-dark">
                  <i className="fas fa-file-import mr-2"></i>
                  Importar
                </Button>
              </div>
            </div>
          </CardHeader>
        </Card>

        {/* Data Table */}
        <Card className="bg-surface shadow-sm border border-gray-200">
          <CardContent className="p-0">
            {filteredSubmissions.length === 0 ? (
              <div className="text-center py-12 text-secondary-color">
                <i className="fas fa-inbox text-4xl mb-4"></i>
                <p className="text-lg font-medium mb-2">No hay datos disponibles</p>
                <p className="text-sm">
                  {submissions.length === 0 
                    ? "Aún no se han enviado datos a través de formularios"
                    : "No se encontraron resultados con los filtros aplicados"
                  }
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto scrollbar-thin">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ID</TableHead>
                      <TableHead>Formulario</TableHead>
                      <TableHead>Datos</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Ubicación</TableHead>
                      <TableHead>Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSubmissions.map((submission: any) => {
                      const form = forms.find((f: any) => f.id === submission.formId);
                      return (
                        <TableRow key={submission.id}>
                          <TableCell className="font-medium">#{submission.id}</TableCell>
                          <TableCell>{form?.name || 'Formulario eliminado'}</TableCell>
                          <TableCell>
                            <div className="max-w-xs">
                              {submission.data && typeof submission.data === 'object' ? (
                                <div className="space-y-1">
                                  {Object.entries(submission.data)
                                    .filter(([key]) => key !== 'ubicacion') // Skip ubicacion field
                                    .map(([key, value]) => {
                                      // Find the field label from the form definition
                                      const field = form?.fields?.find((f: any) => f.id === key || f.name === key);
                                      const label = field?.label || key;
                                      
                                      return (
                                        <div key={key} className="text-xs">
                                          <span className="font-medium text-gray-600">{label}:</span>{' '}
                                          <span className="text-gray-900">
                                            {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                                          </span>
                                        </div>
                                      );
                                    })}
                                </div>
                              ) : (
                                <span className="text-gray-400">Sin datos</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{getStatusBadge(submission.validationStatus)}</TableCell>
                          <TableCell>
                            {new Date(submission.submittedAt).toLocaleDateString('es-ES')}
                          </TableCell>
                          <TableCell>
                            {submission.geolocation ? (
                              <Button variant="ghost" size="sm">
                                <i className="fas fa-map-marker-alt text-blue-600"></i>
                              </Button>
                            ) : (
                              <span className="text-gray-400">Sin ubicación</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              {submission.validationStatus === 'pending' && (
                                <>
                                  <Button 
                                    variant="ghost" 
                                    size="sm"
                                    onClick={() => updateValidationStatusMutation.mutate({ 
                                      submissionId: submission.id, 
                                      status: 'approved' 
                                    })}
                                    disabled={updateValidationStatusMutation.isPending}
                                    className="text-green-600 hover:text-green-700 hover:bg-green-50"
                                    title="Aprobar envío"
                                  >
                                    <i className="fas fa-check"></i>
                                  </Button>
                                  <Button 
                                    variant="ghost" 
                                    size="sm"
                                    onClick={() => updateValidationStatusMutation.mutate({ 
                                      submissionId: submission.id, 
                                      status: 'rejected' 
                                    })}
                                    disabled={updateValidationStatusMutation.isPending}
                                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                    title="Rechazar envío"
                                  >
                                    <i className="fas fa-times"></i>
                                  </Button>
                                </>
                              )}
                              
                              {submission.validationStatus === 'approved' && (
                                <Button 
                                  variant="ghost" 
                                  size="sm"
                                  onClick={() => updateValidationStatusMutation.mutate({ 
                                    submissionId: submission.id, 
                                    status: 'pending' 
                                  })}
                                  disabled={updateValidationStatusMutation.isPending}
                                  className="text-yellow-600 hover:text-yellow-700 hover:bg-yellow-50"
                                  title="Marcar como pendiente"
                                >
                                  <i className="fas fa-undo"></i>
                                </Button>
                              )}
                              
                              {submission.validationStatus === 'rejected' && (
                                <Button 
                                  variant="ghost" 
                                  size="sm"
                                  onClick={() => updateValidationStatusMutation.mutate({ 
                                    submissionId: submission.id, 
                                    status: 'pending' 
                                  })}
                                  disabled={updateValidationStatusMutation.isPending}
                                  className="text-yellow-600 hover:text-yellow-700 hover:bg-yellow-50"
                                  title="Marcar como pendiente"
                                >
                                  <i className="fas fa-undo"></i>
                                </Button>
                              )}
                              
                              <Button 
                                variant="destructive" 
                                size="sm"
                                onClick={() => handleDeleteSubmission(submission.id, form?.name || 'este formulario')}
                                disabled={deleteSubmissionMutation.isPending}
                                className="bg-red-600 hover:bg-red-700 text-white"
                                data-testid={`button-delete-submission-${submission.id}`}
                              >
                                <i className="fas fa-trash mr-1"></i>
                                Eliminar
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </>
  );
}
