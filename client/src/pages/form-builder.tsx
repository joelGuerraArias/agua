import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import Header from "@/components/header";
import FormFieldPalette from "@/components/form-field-palette";
import FormPreview from "@/components/form-preview";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { FormField, FormFieldType } from "@/lib/constants";
import { createFormField } from "@/lib/form-builder";
import { apiRequest } from "@/lib/queryClient";

export default function FormBuilder() {
  const [formFields, setFormFields] = useState<FormField[]>([]);
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [selectedProject, setSelectedProject] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingFormId, setEditingFormId] = useState<string | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isAddFieldDialogOpen, setIsAddFieldDialogOpen] = useState(false);
  const [pendingFieldType, setPendingFieldType] = useState<FormFieldType | null>(null);
  const [newFieldName, setNewFieldName] = useState("");
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const { data: forms = [] } = useQuery({
    queryKey: ["/api/forms"],
  });

  const { data: waterProjects = [] } = useQuery({
    queryKey: ["/api/water-projects"],
  });

  const createFormMutation = useMutation({
    mutationFn: async (formData: {
      name: string;
      description: string;
      waterProjectId: number;
      fields: FormField[];
    }) => {
      console.log("Creating form with data:", formData);
      return await apiRequest("POST", "/api/forms", {
        ...formData,
        fields: formData.fields,
        status: "draft",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
      toast({
        title: "Formulario creado",
        description: "El formulario se ha creado exitosamente.",
      });
      // Reset form
      resetForm();
    },
    onError: (error: Error) => {
      console.error("Error creating form:", error);
      const errorMessage = error.message || "No se pudo crear el formulario. Inténtalo de nuevo.";
      toast({
        title: "Error al crear formulario",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const updateFormMutation = useMutation({
    mutationFn: async (formData: {
      id: string;
      name: string;
      description: string;
      waterProjectId: number;
      fields: FormField[];
    }) => {
      console.log("Updating form with data:", formData);
      return await apiRequest("PUT", `/api/forms/${formData.id}`, {
        name: formData.name,
        description: formData.description,
        waterProjectId: formData.waterProjectId,
        fields: formData.fields,
        status: "draft",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
      toast({
        title: "Formulario actualizado",
        description: "El formulario se ha actualizado exitosamente.",
      });
      resetForm();
    },
    onError: (error: Error) => {
      console.error("Error updating form:", error);
      const errorMessage = error.message || "No se pudo actualizar el formulario. Inténtalo de nuevo.";
      toast({
        title: "Error al actualizar formulario",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const deleteFormMutation = useMutation({
    mutationFn: async (formId: string) => {
      console.log("Deleting form:", formId);
      return await apiRequest("DELETE", `/api/forms/${formId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Formulario eliminado",
        description: "El formulario se ha eliminado exitosamente.",
      });
    },
    onError: (error: Error) => {
      console.error("Error deleting form:", error);
      const errorMessage = error.message || "No se pudo eliminar el formulario. Inténtalo de nuevo.";
      toast({
        title: "Error al eliminar formulario",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const changeFormStatusMutation = useMutation({
    mutationFn: async ({ formId, status }: { formId: string; status: string }) => {
      return await apiRequest("PUT", `/api/forms/${formId}`, { status });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Estado actualizado",
        description: `El formulario ahora está ${variables.status === 'active' ? 'activo' : variables.status === 'draft' ? 'en borrador' : 'archivado'}.`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "No se pudo cambiar el estado del formulario.",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormName("");
    setFormDescription("");
    setFormFields([]);
    setIsCreateModalOpen(false);
    setEditingFormId(null);
    setIsEditMode(false);
  };

  const loadFormForEditing = async (formId: string) => {
    try {
      const response = await fetch(`/api/forms/${formId}`);
      const formData = await response.json();
      
      setFormName(formData.name);
      setFormDescription(formData.description || "");
      // Use waterProjectId (new) or fall back to projectId (legacy forms)
      const projectIdToUse = formData.waterProjectId || formData.projectId;
      setSelectedProject(projectIdToUse ? projectIdToUse.toString() : "");
      setEditingFormId(formId);
      setIsEditMode(true);
      setIsCreateModalOpen(true); // Open the modal for editing
      
      // Cargar campos del formulario
      if (formData.fields) {
        if (typeof formData.fields === 'string') {
          setFormFields(JSON.parse(formData.fields));
        } else if (Array.isArray(formData.fields)) {
          setFormFields(formData.fields);
        }
      } else {
        setFormFields([]);
      }
      
      toast({
        title: "Formulario cargado",
        description: `Editando formulario: ${formData.name}`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudo cargar el formulario para edición.",
        variant: "destructive",
      });
    }
  };

  const handleFieldSelect = (type: FormFieldType) => {
    setPendingFieldType(type);
    setNewFieldName("");
    setIsAddFieldDialogOpen(true);
  };

  const handleAddFieldConfirm = () => {
    if (!newFieldName.trim()) {
      toast({
        title: "Error",
        description: "El nombre del campo es obligatorio.",
        variant: "destructive",
      });
      return;
    }

    if (pendingFieldType) {
      const newField = createFormField(pendingFieldType, newFieldName.trim());
      setFormFields([...formFields, newField]);
      setIsAddFieldDialogOpen(false);
      setPendingFieldType(null);
      setNewFieldName("");
    }
  };

  const handleFieldRemove = (fieldId: string) => {
    setFormFields(formFields.filter(field => field.id !== fieldId));
  };

  const handleFieldUpdate = (fieldId: string, updates: Partial<FormField>) => {
    setFormFields(formFields.map(field => 
      field.id === fieldId ? { ...field, ...updates } : field
    ));
  };

  const handleDeleteForm = (formId: string, formName: string) => {
    if (window.confirm(`¿Estás seguro de que quieres eliminar el formulario "${formName}"? Esta acción no se puede deshacer.`)) {
      deleteFormMutation.mutate(formId);
    }
  };

  const handleSaveForm = () => {
    if (!formName.trim()) {
      toast({
        title: "Error",
        description: "El nombre del formulario es obligatorio.",
        variant: "destructive",
      });
      return;
    }

    if (!selectedProject) {
      toast({
        title: "Error",
        description: "Debes seleccionar un proyecto para asociar el formulario.",
        variant: "destructive",
      });
      return;
    }

    if (formFields.length === 0) {
      toast({
        title: "Error",
        description: "Debes agregar al menos un campo al formulario.",
        variant: "destructive",
      });
      return;
    }

    if (isEditMode && editingFormId) {
      // Actualizar formulario existente
      updateFormMutation.mutate({
        id: editingFormId,
        name: formName,
        description: formDescription,
        waterProjectId: parseInt(selectedProject),
        fields: formFields,
      });
    } else {
      // Crear nuevo formulario
      createFormMutation.mutate({
        name: formName,
        description: formDescription,
        waterProjectId: parseInt(selectedProject),
        fields: formFields,
      });
    }
  };

  return (
    <>
      <Header
        title="Constructor de Formularios"
        subtitle="Diseña formularios personalizados para la recolección de datos"
        action={{
          label: "Nuevo Formulario",
          icon: "fas fa-plus",
          onClick: () => setIsCreateModalOpen(true)
        }}
      />

      <main className="flex-1 overflow-y-auto p-6">
        {/* Existing Forms */}
        <Card className="bg-surface shadow-sm border border-gray-200 mb-8">
          <CardHeader>
            <h3 className="text-lg font-semibold text-gray-900">Formularios Existentes</h3>
          </CardHeader>
          <CardContent>
            {forms.length === 0 ? (
              <div className="text-center py-8 text-secondary-color">
                <i className="fas fa-clipboard-list text-4xl mb-4"></i>
                <p className="text-lg font-medium mb-2">No hay formularios creados</p>
                <p className="text-sm">Crea tu primer formulario para comenzar a recolectar datos</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {forms.map((form: any) => (
                  <Card key={form.id} className="border border-gray-200 hover:border-primary transition-colors">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="font-medium text-gray-900">{form.name}</h4>
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                          form.status === 'active' ? 'bg-green-100 text-green-800' :
                          form.status === 'draft' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {form.status === 'active' ? 'Activo' : 
                           form.status === 'draft' ? 'Borrador' : 'Archivado'}
                        </span>
                      </div>
                      {form.description && (
                        <p className="text-sm text-secondary-color mb-3">{form.description}</p>
                      )}
                      <div className="flex items-center justify-between text-xs text-secondary-color mb-3">
                        <span>{Array.isArray(form.fields) ? form.fields.length : 0} campos</span>
                        <span>{new Date(form.createdAt).toLocaleDateString('es-ES')}</span>
                      </div>
                      <div className="flex space-x-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => loadFormForEditing(form.id.toString())}
                          className="flex-1"
                          disabled={deleteFormMutation.isPending || changeFormStatusMutation.isPending}
                        >
                          <i className="fas fa-edit mr-1"></i>
                          Editar
                        </Button>
                        
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => {
                            // Navigate to individual form page
                            setLocation(`/form/${form.id}`);
                          }}
                          className="bg-primary hover:bg-primary-dark px-3"
                          disabled={deleteFormMutation.isPending}
                        >
                          <i className="fas fa-eye mr-1"></i>
                          Ver
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDeleteForm(form.id.toString(), form.name)}
                          className="px-2"
                          disabled={deleteFormMutation.isPending || changeFormStatusMutation.isPending}
                        >
                          {deleteFormMutation.isPending ? (
                            <i className="fas fa-spinner fa-spin"></i>
                          ) : (
                            <i className="fas fa-trash"></i>
                          )}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Form Builder Interface */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Field Palette */}
          <Card className="bg-surface shadow-sm border border-gray-200">
            <CardHeader>
              <FormFieldPalette onFieldSelect={handleFieldSelect} />
            </CardHeader>
          </Card>

          {/* Form Preview */}
          <Card className="bg-surface shadow-sm border border-gray-200">
            <CardHeader>
              <h4 className="text-sm font-semibold text-gray-700 uppercase tracking-wider">
                Vista Previa del Formulario
              </h4>
            </CardHeader>
            <CardContent>
              <FormPreview
                fields={formFields}
                onFieldRemove={handleFieldRemove}
                onFieldUpdate={handleFieldUpdate}
              />
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Create/Edit Form Modal */}
      <Dialog open={isCreateModalOpen} onOpenChange={(open) => {
        setIsCreateModalOpen(open);
        if (!open) resetForm();
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {isEditMode ? "Editar Formulario" : "Crear Nuevo Formulario"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="formName">Nombre del Formulario</Label>
              <Input
                id="formName"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ej: Registro de Conexiones Q1 2025"
              />
            </div>
            <div>
              <Label htmlFor="formDescription">Descripción</Label>
              <Textarea
                id="formDescription"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Describe el propósito del formulario..."
                rows={3}
              />
            </div>
            <div>
              <Label htmlFor="projectSelect">Proyecto Asociado</Label>
              <Select value={selectedProject} onValueChange={setSelectedProject}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona un proyecto" />
                </SelectTrigger>
                <SelectContent>
                  {waterProjects.length === 0 ? (
                    <div className="p-2 text-sm text-gray-500 text-center">
                      No hay proyectos disponibles
                    </div>
                  ) : (
                    waterProjects.map((project: any) => (
                      <SelectItem key={project.id} value={project.id.toString()}>
                        {project.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end space-x-3 pt-4">
              <Button
                variant="outline"
                onClick={() => setIsCreateModalOpen(false)}
                disabled={createFormMutation.isPending}
              >
                Cancelar
              </Button>
              <Button
                onClick={handleSaveForm}
                disabled={createFormMutation.isPending || updateFormMutation.isPending}
                className="bg-primary hover:bg-primary-dark"
              >
                {(createFormMutation.isPending || updateFormMutation.isPending) ? (
                  <>
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                    {isEditMode ? "Actualizando..." : "Creando..."}
                  </>
                ) : (
                  isEditMode ? "Actualizar Formulario" : "Crear Formulario"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Diálogo para ingresar nombre del campo */}
      <Dialog open={isAddFieldDialogOpen} onOpenChange={setIsAddFieldDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nombre del Campo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="fieldName">
                Ingresa el nombre para el campo de tipo "{pendingFieldType}"
              </Label>
              <Input
                id="fieldName"
                value={newFieldName}
                onChange={(e) => setNewFieldName(e.target.value)}
                placeholder="Ej: Nombre del Punto de Muestreo"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddFieldConfirm();
                  }
                }}
                autoFocus
                data-testid="input-field-name"
              />
            </div>
            <div className="flex justify-end space-x-3">
              <Button
                variant="outline"
                onClick={() => {
                  setIsAddFieldDialogOpen(false);
                  setPendingFieldType(null);
                  setNewFieldName("");
                }}
                data-testid="button-cancel-field"
              >
                Cancelar
              </Button>
              <Button
                onClick={handleAddFieldConfirm}
                className="bg-primary hover:bg-primary-dark"
                data-testid="button-add-field"
              >
                Agregar Campo
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
