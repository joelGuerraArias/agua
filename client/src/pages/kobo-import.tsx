import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Loader2, RefreshCw, Download, CheckCircle, XCircle, Database, Eye, FileDown } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface KoboAsset {
  uid: string;
  name: string;
  asset_type: string;
  deployment__active: boolean;
  deployment__submission_count: number;
  has_deployment: boolean;
  url: string;
  date_modified: string;
}

interface KoboForm {
  id: number;
  koboAssetId: string;
  name: string;
  description: string;
  koboUrl: string;
  serviceProviderId: number;
  lastSyncedAt: string | null;
  isActive: boolean;
  metadata: {
    submissionCount: number;
    deploymentActive: boolean;
  };
}

interface WaterProject {
  id: number;
  name: string;
  serviceProviderId: number;
}

export default function KoboImportPage() {
  const { toast } = useToast();
  const [selectedProject, setSelectedProject] = useState<string>("none");
  const [viewingFormId, setViewingFormId] = useState<number | null>(null);

  const { data: connectionStatus, isLoading: isTestingConnection } = useQuery<{
    success: boolean;
    message: string;
  }>({
    queryKey: ["/api/kobo/test-connection"],
  });

  const { data: koboForms, isLoading: isLoadingKoboForms } = useQuery<KoboAsset[]>({
    queryKey: ["/api/kobo/forms"],
    enabled: connectionStatus?.success === true,
  });

  const { data: importedForms, isLoading: isLoadingImported } = useQuery<KoboForm[]>({
    queryKey: ["/api/kobo/imported-forms"],
  });

  const { data: waterProjects } = useQuery<WaterProject[]>({
    queryKey: ["/api/water-projects"],
  });

  const { data: submissionsData, isLoading: isLoadingSubmissions } = useQuery<{
    form: KoboForm;
    systemFormId: number;
    submissions: Array<{
      id: number;
      formId: number;
      data: Record<string, any>;
      submittedAt: string;
      validationStatus: string;
    }>;
  }>({
    queryKey: [viewingFormId ? `/api/kobo/form-submissions/${viewingFormId}` : null, viewingFormId],
    enabled: viewingFormId !== null,
  });

  const importFormMutation = useMutation({
    mutationFn: async ({ assetId, waterProjectId }: { assetId: string; waterProjectId?: number }) => {
      const response = await fetch("/api/kobo/import-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ assetId, waterProjectId }),
      });
      if (!response.ok) throw new Error(await response.text());
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Formulario importado",
        description: "El formulario se ha importado exitosamente",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/kobo/imported-forms"] });
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error al importar",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const syncSubmissionsMutation = useMutation({
    mutationFn: async (koboFormId: number) => {
      const response = await fetch(`/api/kobo/sync-submissions/${koboFormId}`, {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) throw new Error(await response.text());
      return response.json();
    },
    onSuccess: (data: any, koboFormId: number) => {
      const message = data.synced > 0 
        ? `${data.synced} respuestas nuevas sincronizadas exitosamente`
        : `${data.totalInSystem || 0} respuestas ya sincronizadas. No hay nuevas respuestas.`;
      
      toast({
        title: "Sincronización completa",
        description: message,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/kobo/imported-forms"] });
      queryClient.invalidateQueries({ queryKey: ["/api/form-submissions"] });
      // Invalidate the specific form submissions if viewing
      queryClient.invalidateQueries({ queryKey: ["/api/kobo/form-submissions", koboFormId] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error al sincronizar",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleImport = (assetId: string) => {
    const waterProjectId = selectedProject && selectedProject !== "none" ? parseInt(selectedProject) : undefined;
    importFormMutation.mutate({ assetId, waterProjectId });
  };

  const handleSync = (koboFormId: number) => {
    syncSubmissionsMutation.mutate(koboFormId);
  };

  const isFormImported = (assetId: string) => {
    return importedForms?.some(form => form.koboAssetId === assetId);
  };

  return (
    <div className="w-full py-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold" data-testid="page-title">Importar desde KoboToolbox</h1>
          <p className="text-muted-foreground mt-1">
            Conecta y sincroniza formularios desde tu cuenta de KoboToolbox
          </p>
        </div>
      </div>

      {/* Connection Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Estado de Conexión
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isTestingConnection ? (
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Probando conexión...</span>
            </div>
          ) : connectionStatus?.success ? (
            <div className="flex items-center gap-2 text-green-600" data-testid="connection-success">
              <CheckCircle className="h-5 w-5" />
              <span>{connectionStatus.message}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-red-600" data-testid="connection-error">
              <XCircle className="h-5 w-5" />
              <span>{connectionStatus?.message || "Error de conexión"}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Project Selection */}
      {connectionStatus?.success && (
        <Card>
          <CardHeader>
            <CardTitle>Seleccionar Proyecto de Agua</CardTitle>
            <CardDescription>
              Los formularios importados se asociarán con el proyecto seleccionado
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Select value={selectedProject} onValueChange={setSelectedProject}>
              <SelectTrigger data-testid="select-project">
                <SelectValue placeholder="Selecciona un proyecto (opcional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin proyecto asociado</SelectItem>
                {waterProjects?.map((project) => (
                  <SelectItem key={project.id} value={String(project.id)}>
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      {/* Available Kobo Forms */}
      {connectionStatus?.success && (
        <Card>
          <CardHeader>
            <CardTitle>Formularios Disponibles en KoboToolbox</CardTitle>
            <CardDescription>
              Selecciona los formularios que deseas importar
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingKoboForms ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : koboForms && koboForms.length > 0 ? (
              <div className="space-y-3">
                {koboForms.map((form) => (
                  <div
                    key={form.uid}
                    className="flex items-center justify-between p-4 border rounded-lg"
                    data-testid={`kobo-form-${form.uid}`}
                  >
                    <div className="flex-1">
                      <h3 className="font-semibold">{form.name}</h3>
                      <div className="flex gap-2 mt-2">
                        <Badge variant={form.deployment__active ? "default" : "secondary"}>
                          {form.deployment__active ? "Activo" : "Inactivo"}
                        </Badge>
                        <Badge variant="outline">
                          {form.deployment__submission_count || 0} respuestas
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        Modificado: {new Date(form.date_modified).toLocaleDateString()}
                      </p>
                    </div>
                    <Button
                      onClick={() => handleImport(form.uid)}
                      disabled={isFormImported(form.uid) || importFormMutation.isPending}
                      data-testid={`button-import-${form.uid}`}
                    >
                      {importFormMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <Download className="h-4 w-4 mr-2" />
                      )}
                      {isFormImported(form.uid) ? "Importado" : "Importar"}
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center py-8 text-muted-foreground">
                No se encontraron formularios en KoboToolbox
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Imported Forms */}
      <Card>
        <CardHeader>
          <CardTitle>Formularios Importados</CardTitle>
          <CardDescription>
            Gestiona los formularios que ya has importado de KoboToolbox
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingImported ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : importedForms && importedForms.length > 0 ? (
            <div className="space-y-3">
              {importedForms.map((form) => (
                <div
                  key={form.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                  data-testid={`imported-form-${form.id}`}
                >
                  <div className="flex-1">
                    <h3 className="font-semibold">{form.name}</h3>
                    <p className="text-sm text-muted-foreground">{form.description}</p>
                    <div className="flex gap-2 mt-2">
                      <Badge variant={form.isActive ? "default" : "secondary"}>
                        {form.isActive ? "Activo" : "Inactivo"}
                      </Badge>
                      <Badge variant="outline">
                        {form.metadata?.submissionCount || 0} respuestas en Kobo
                      </Badge>
                      {form.lastSyncedAt && (
                        <Badge variant="outline">
                          Última sincronización: {new Date(form.lastSyncedAt).toLocaleString()}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => setViewingFormId(form.id)}
                      variant="outline"
                      data-testid={`button-view-${form.id}`}
                    >
                      <Eye className="h-4 w-4 mr-2" />
                      Ver Datos
                    </Button>
                    <Button
                      onClick={() => handleSync(form.id)}
                      disabled={syncSubmissionsMutation.isPending}
                      variant="outline"
                      data-testid={`button-sync-${form.id}`}
                    >
                      {syncSubmissionsMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <RefreshCw className="h-4 w-4 mr-2" />
                      )}
                      Sincronizar
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center py-8 text-muted-foreground">
              No has importado ningún formulario todavía
            </p>
          )}
        </CardContent>
      </Card>

      {/* Submissions Viewer Dialog */}
      <Dialog open={viewingFormId !== null} onOpenChange={(open) => !open && setViewingFormId(null)}>
        <DialogContent className="max-w-6xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Datos Sincronizados - {submissionsData?.form?.name}</DialogTitle>
            <DialogDescription>
              Respuestas importadas de KoboToolbox
            </DialogDescription>
          </DialogHeader>

          {isLoadingSubmissions ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : submissionsData && submissionsData.submissions.length > 0 ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Total de respuestas: <strong>{submissionsData.submissions.length}</strong>
                </p>
                <Button
                  onClick={() => {
                    // Export to CSV
                    const submissions = submissionsData.submissions;
                    if (submissions.length === 0) return;

                    // Get all unique keys from all submissions
                    const allKeys = new Set<string>();
                    submissions.forEach(s => {
                      Object.keys(s.data).forEach(key => allKeys.add(key));
                    });
                    const headers = ['ID', 'Fecha de Envío', 'Estado', ...Array.from(allKeys)];

                    // Create CSV content
                    const csvContent = [
                      headers.join(','),
                      ...submissions.map(s => {
                        const row = [
                          s.id,
                          new Date(s.submittedAt).toLocaleString(),
                          s.validationStatus,
                          ...Array.from(allKeys).map(key => {
                            const value = s.data[key];
                            if (value === null || value === undefined) return '';
                            if (typeof value === 'object') return JSON.stringify(value);
                            return `"${String(value).replace(/"/g, '""')}"`;
                          })
                        ];
                        return row.join(',');
                      })
                    ].join('\n');

                    // Download
                    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                    const link = document.createElement('a');
                    link.href = URL.createObjectURL(blob);
                    link.download = `kobo_${submissionsData.form.name}_${new Date().toISOString().split('T')[0]}.csv`;
                    link.click();
                  }}
                  variant="outline"
                  size="sm"
                  data-testid="button-export-csv"
                >
                  <FileDown className="h-4 w-4 mr-2" />
                  Exportar a CSV
                </Button>
              </div>

              <div className="border rounded-lg overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="sticky left-0 bg-background z-10">ID</TableHead>
                      <TableHead>Fecha de Envío</TableHead>
                      <TableHead>Estado</TableHead>
                      {/* Dynamic columns from form fields */}
                      {(() => {
                        const allKeys = new Set<string>();
                        submissionsData.submissions.forEach(s => {
                          Object.keys(s.data).forEach(key => {
                            // Only exclude system fields, not user fields that start with underscore
                            if (!key.includes('uuid') && !key.includes('meta/')) {
                              allKeys.add(key);
                            }
                          });
                        });
                        return Array.from(allKeys).map(key => (
                          <TableHead key={key} className="min-w-[150px]">
                            {key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                          </TableHead>
                        ));
                      })()}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {submissionsData.submissions.map((submission) => {
                      const allKeys = new Set<string>();
                      submissionsData.submissions.forEach(s => {
                        Object.keys(s.data).forEach(key => {
                          // Only exclude system fields, not user fields that start with underscore
                          if (!key.includes('uuid') && !key.includes('meta/')) {
                            allKeys.add(key);
                          }
                        });
                      });
                      
                      return (
                        <TableRow key={submission.id} data-testid={`submission-row-${submission.id}`}>
                          <TableCell className="font-medium sticky left-0 bg-background">{submission.id}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            {new Date(submission.submittedAt).toLocaleString()}
                          </TableCell>
                          <TableCell>
                            <Badge variant={
                              submission.validationStatus === 'approved' ? 'default' :
                              submission.validationStatus === 'rejected' ? 'destructive' :
                              'secondary'
                            }>
                              {submission.validationStatus === 'pending' ? 'Pendiente' :
                               submission.validationStatus === 'approved' ? 'Aprobado' : 'Rechazado'}
                            </Badge>
                          </TableCell>
                          {Array.from(allKeys).map(key => {
                            const value = submission.data[key];
                            let displayValue = '';
                            
                            if (value === null || value === undefined) {
                              displayValue = '-';
                            } else if (typeof value === 'object') {
                              // Handle GPS coordinates
                              if (value.latitude && value.longitude) {
                                displayValue = `${value.latitude}, ${value.longitude}`;
                              } else {
                                displayValue = JSON.stringify(value);
                              }
                            } else if (typeof value === 'string' && value.includes('T') && value.includes(':')) {
                              // Format datetime
                              try {
                                const date = new Date(value);
                                if (!isNaN(date.getTime())) {
                                  displayValue = date.toLocaleString();
                                } else {
                                  displayValue = value;
                                }
                              } catch {
                                displayValue = value;
                              }
                            } else {
                              displayValue = String(value);
                            }
                            
                            return (
                              <TableCell key={key}>
                                {displayValue}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          ) : (
            <p className="text-center py-8 text-muted-foreground">
              No hay respuestas sincronizadas todavía. Usa el botón "Sincronizar" para importar las respuestas de KoboToolbox.
            </p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
