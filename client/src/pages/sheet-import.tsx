import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import Header from "@/components/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Upload, FileSpreadsheet, AlertCircle, CheckCircle2, PlusCircle, BarChart3 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function SheetImport() {
  const [importMode, setImportMode] = useState<"import" | "create">("import");
  const [selectedSheet, setSelectedSheet] = useState<string>("");
  const [selectedForm, setSelectedForm] = useState<string>("");
  const [newFormName, setNewFormName] = useState<string>("");
  const [newFormDescription, setNewFormDescription] = useState<string>("");
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [columnMapping, setColumnMapping] = useState<any>(null);
  const [sheetColumns, setSheetColumns] = useState<string[]>([]);
  const [activeColumns, setActiveColumns] = useState<Record<string, boolean>>({});
  const [generatedTables, setGeneratedTables] = useState<any[]>([]);
  const { toast } = useToast();

  const { data: dataImports = [], isLoading: isLoadingSheets } = useQuery({
    queryKey: ["/api/data-imports"],
  });

  const { data: forms = [], isLoading: isLoadingForms } = useQuery({
    queryKey: ["/api/forms"],
  });

  // Get selected sheet data for preview
  const selectedSheetData = dataImports.find((imp: any) => imp.id.toString() === selectedSheet);

  // Get selected form for field mapping
  const selectedFormData = forms.find((f: any) => f.id.toString() === selectedForm);

  // Import to existing form mutation
  const importMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/import-sheet-to-form", {
        sheetId: parseInt(selectedSheet),
        formId: parseInt(selectedForm)
      });
    },
    onSuccess: (response: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/form-submissions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      
      toast({
        title: "✅ Importación exitosa",
        description: `Se importaron ${response.submissionsCreated || 0} registros al formulario.`,
      });
      
      // Reset selections
      setSelectedSheet("");
      setSelectedForm("");
      setPreviewData([]);
      setColumnMapping(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error en la importación",
        description: error.message || "No se pudieron importar los datos",
        variant: "destructive",
      });
    },
  });

  // Create new form from sheet mutation
  const createFormMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/create-form-from-sheet", {
        sheetId: parseInt(selectedSheet),
        formName: newFormName,
        formDescription: newFormDescription,
        importData: true
      });
    },
    onSuccess: (response: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
      queryClient.invalidateQueries({ queryKey: ["/api/form-submissions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      
      toast({
        title: "✅ Formulario creado exitosamente",
        description: `Se creó el formulario "${response.formName}" con ${response.submissionsCreated || 0} registros importados.`,
      });
      
      // Reset selections
      setSelectedSheet("");
      setNewFormName("");
      setNewFormDescription("");
      setPreviewData([]);
      setColumnMapping(null);
      setSheetColumns([]);
    },
    onError: (error: any) => {
      toast({
        title: "Error al crear formulario",
        description: error.message || "No se pudo crear el formulario",
        variant: "destructive",
      });
    },
  });

  // Generate preview for existing form
  const handleGeneratePreviewImport = () => {
    if (!selectedSheetData || !selectedFormData) return;

    try {
      const sheetData = typeof selectedSheetData.data === 'string' 
        ? JSON.parse(selectedSheetData.data) 
        : selectedSheetData.data;

      if (!Array.isArray(sheetData) || sheetData.length === 0) {
        toast({
          title: "Sheet vacío",
          description: "El Google Sheet seleccionado no contiene datos",
          variant: "destructive",
        });
        return;
      }

      // Get form fields
      const formFields = typeof selectedFormData.fields === 'string'
        ? JSON.parse(selectedFormData.fields)
        : selectedFormData.fields;

      // Generate column mapping
      const sheetColumns = Object.keys(sheetData[0]);
      const formFieldLabels = formFields.map((f: any) => f.label);
      const formFieldNames = formFields.map((f: any) => f.name);

      const mapping: any = {};
      sheetColumns.forEach(col => {
        // Try to find exact match by label or name
        const matchedField = formFields.find((f: any) => 
          f.label === col || f.name === col
        );
        if (matchedField) {
          mapping[col] = { 
            fieldName: matchedField.name, 
            fieldLabel: matchedField.label,
            matched: true 
          };
        } else {
          mapping[col] = { 
            fieldName: null, 
            fieldLabel: null,
            matched: false 
          };
        }
      });

      setColumnMapping(mapping);
      setPreviewData(sheetData.slice(0, 5)); // Show first 5 rows

      // Check if any columns matched
      const hasMatches = Object.values(mapping).some((m: any) => m.matched);
      if (!hasMatches) {
        toast({
          title: "⚠️ Sin coincidencias",
          description: "Ninguna columna del Sheet coincide con los campos del formulario",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error generating preview:', error);
      toast({
        title: "Error",
        description: "No se pudo generar la vista previa",
        variant: "destructive",
      });
    }
  };

  // Generate preview for new form creation
  const handleGeneratePreviewCreate = () => {
    if (!selectedSheetData) return;

    try {
      const sheetData = typeof selectedSheetData.data === 'string' 
        ? JSON.parse(selectedSheetData.data) 
        : selectedSheetData.data;

      if (!Array.isArray(sheetData) || sheetData.length === 0) {
        toast({
          title: "Sheet vacío",
          description: "El Google Sheet seleccionado no contiene datos",
          variant: "destructive",
        });
        return;
      }

      // Extract columns from first row
      const columns = Object.keys(sheetData[0]);
      setSheetColumns(columns);
      setPreviewData(sheetData.slice(0, 5));

      toast({
        title: "Vista previa generada",
        description: `Se detectaron ${columns.length} columnas que se convertirán en campos del formulario`,
      });
    } catch (error) {
      console.error('Error generating preview:', error);
      toast({
        title: "Error",
        description: "No se pudo generar la vista previa",
        variant: "destructive",
      });
    }
  };

  const handleImport = () => {
    if (!selectedSheet || !selectedForm) {
      toast({
        title: "Selección incompleta",
        description: "Debes seleccionar un Sheet y un formulario",
        variant: "destructive",
      });
      return;
    }

    importMutation.mutate();
  };

  const handleCreateForm = () => {
    if (!selectedSheet || !newFormName.trim()) {
      toast({
        title: "Información incompleta",
        description: "Debes seleccionar un Sheet y proporcionar un nombre para el formulario",
        variant: "destructive",
      });
      return;
    }

    createFormMutation.mutate();
  };

  const matchedColumns = columnMapping 
    ? Object.values(columnMapping).filter((m: any) => m.matched).length 
    : 0;
  const totalColumns = columnMapping ? Object.keys(columnMapping).length : 0;

  // Generate dynamic tables based on active columns
  useEffect(() => {
    if (!selectedSheetData || !previewData.length) return;

    const activeColumnNames = Object.keys(activeColumns).filter(col => activeColumns[col]);
    if (activeColumnNames.length === 0) {
      setGeneratedTables([]);
      return;
    }

    try {
      const fullData = typeof selectedSheetData.data === 'string' 
        ? JSON.parse(selectedSheetData.data) 
        : selectedSheetData.data;

      const tables = [];

      // Generate cross-tabulation for pairs of columns
      if (activeColumnNames.length >= 2) {
        for (let i = 0; i < activeColumnNames.length; i++) {
          for (let j = i + 1; j < activeColumnNames.length; j++) {
            const col1 = activeColumnNames[i];
            const col2 = activeColumnNames[j];

            // Group data by col1 and col2
            const groupedData: Record<string, Record<string, number>> = {};
            
            fullData.forEach((row: any) => {
              const key1 = String(row[col1] || 'Sin datos');
              const key2 = String(row[col2] || 'Sin datos');
              
              if (!groupedData[key1]) groupedData[key1] = {};
              if (!groupedData[key1][key2]) groupedData[key1][key2] = 0;
              
              // Try to parse as number for aggregation
              const numValue = parseFloat(row[col2]);
              if (!isNaN(numValue) && col1 !== col2) {
                groupedData[key1][key2] += numValue;
              } else {
                groupedData[key1][key2] += 1;
              }
            });

            // Convert to table format
            const uniqueKeys2 = Array.from(new Set(fullData.map((r: any) => String(r[col2] || 'Sin datos'))));
            const tableData = Object.entries(groupedData).map(([key1, values]) => ({
              [col1]: key1,
              ...values
            }));

            if (tableData.length > 0) {
              tables.push({
                title: `${col1} vs ${col2}`,
                columns: [col1, ...uniqueKeys2],
                data: tableData,
                groupBy: col1,
                countBy: col2
              });
            }
          }
        }
      }

      // Generate frequency tables for individual columns
      activeColumnNames.forEach(col => {
        const frequency: Record<string, number> = {};
        fullData.forEach((row: any) => {
          const value = String(row[col] || 'Sin datos');
          frequency[value] = (frequency[value] || 0) + 1;
        });

        const tableData = Object.entries(frequency)
          .map(([value, count]) => ({ [col]: value, 'Frecuencia': count }))
          .sort((a, b) => b.Frecuencia - a.Frecuencia);

        if (tableData.length > 0) {
          tables.push({
            title: `Frecuencia: ${col}`,
            columns: [col, 'Frecuencia'],
            data: tableData.slice(0, 10), // Top 10
            type: 'frequency'
          });
        }
      });

      setGeneratedTables(tables);
    } catch (error) {
      console.error('Error generating dynamic tables:', error);
      setGeneratedTables([]);
    }
  }, [activeColumns, selectedSheetData, previewData]);

  // Toggle column activation
  const handleToggleColumn = (column: string) => {
    setActiveColumns(prev => ({
      ...prev,
      [column]: !prev[column]
    }));
  };

  return (
    <>
      <Header
        title="Importar desde Google Sheets"
        subtitle="Importa datos a formularios existentes o crea nuevos formularios desde Sheets"
      />

      <main className="flex-1 overflow-y-auto p-6 scrollbar-thin">
        {/* Instructions Card */}
        <Card className="mb-6 bg-blue-50 border-blue-200">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5" />
              <div className="text-sm text-blue-900">
                <p className="font-medium mb-1">Instrucciones:</p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>Selecciona el modo de importación (formulario existente o nuevo)</li>
                  <li>Selecciona el Google Sheet que deseas importar</li>
                  <li>Completa la información requerida según el modo seleccionado</li>
                  <li>Genera la vista previa para verificar los datos</li>
                  <li>Confirma la importación o creación</li>
                </ol>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Mode Selection */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Modo de Importación</CardTitle>
          </CardHeader>
          <CardContent>
            <RadioGroup value={importMode} onValueChange={(value) => {
              setImportMode(value as "import" | "create");
              setSelectedSheet("");
              setSelectedForm("");
              setNewFormName("");
              setNewFormDescription("");
              setPreviewData([]);
              setColumnMapping(null);
              setSheetColumns([]);
            }}>
              <div className="flex items-center space-x-2 mb-3">
                <RadioGroupItem value="import" id="import" data-testid="radio-import" />
                <Label htmlFor="import" className="cursor-pointer">
                  <div className="flex items-center gap-2">
                    <Upload className="h-4 w-4" />
                    <span className="font-medium">Importar a formulario existente</span>
                  </div>
                  <p className="text-sm text-gray-600 ml-6">
                    Importa datos del Sheet a un formulario ya creado
                  </p>
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="create" id="create" data-testid="radio-create" />
                <Label htmlFor="create" className="cursor-pointer">
                  <div className="flex items-center gap-2">
                    <PlusCircle className="h-4 w-4" />
                    <span className="font-medium">Crear formulario nuevo desde Sheet</span>
                  </div>
                  <p className="text-sm text-gray-600 ml-6">
                    Crea un nuevo formulario basado en las columnas del Sheet e importa los datos automáticamente
                  </p>
                </Label>
              </div>
            </RadioGroup>
          </CardContent>
        </Card>

        {/* Configuration Section */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5" />
              Configuración
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Sheet Selection - Always shown */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">
                Google Sheet Importado *
              </label>
              <Select value={selectedSheet} onValueChange={setSelectedSheet}>
                <SelectTrigger data-testid="select-sheet">
                  <SelectValue placeholder="Seleccionar Sheet..." />
                </SelectTrigger>
                <SelectContent>
                  {isLoadingSheets ? (
                    <SelectItem value="loading" disabled>Cargando...</SelectItem>
                  ) : dataImports.length === 0 ? (
                    <SelectItem value="empty" disabled>No hay Sheets importados</SelectItem>
                  ) : (
                    dataImports.map((imp: any) => (
                      <SelectItem key={imp.id} value={imp.id.toString()}>
                        {imp.fileName} ({imp.recordsProcessed} registros)
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* Import Mode - Form Selection */}
            {importMode === "import" && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">
                  Formulario de Destino *
                </label>
                <Select value={selectedForm} onValueChange={setSelectedForm}>
                  <SelectTrigger data-testid="select-form">
                    <SelectValue placeholder="Seleccionar formulario..." />
                  </SelectTrigger>
                  <SelectContent>
                    {isLoadingForms ? (
                      <SelectItem value="loading" disabled>Cargando...</SelectItem>
                    ) : forms.length === 0 ? (
                      <SelectItem value="empty" disabled>No hay formularios creados</SelectItem>
                    ) : (
                      forms.map((form: any) => (
                        <SelectItem key={form.id} value={form.id.toString()}>
                          {form.name}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Create Mode - Form Details */}
            {importMode === "create" && (
              <>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Nombre del Nuevo Formulario *
                  </label>
                  <Input
                    value={newFormName}
                    onChange={(e) => setNewFormName(e.target.value)}
                    placeholder="Ej: Formulario de Precipitaciones"
                    data-testid="input-form-name"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Descripción (Opcional)
                  </label>
                  <Input
                    value={newFormDescription}
                    onChange={(e) => setNewFormDescription(e.target.value)}
                    placeholder="Descripción del formulario..."
                    data-testid="input-form-description"
                  />
                </div>
              </>
            )}

            {/* Preview Button */}
            <div className="flex gap-2">
              {importMode === "import" ? (
                <Button
                  onClick={handleGeneratePreviewImport}
                  disabled={!selectedSheet || !selectedForm}
                  variant="outline"
                  data-testid="button-preview"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Generar Vista Previa
                </Button>
              ) : (
                <Button
                  onClick={handleGeneratePreviewCreate}
                  disabled={!selectedSheet}
                  variant="outline"
                  data-testid="button-preview"
                >
                  <PlusCircle className="h-4 w-4 mr-2" />
                  Generar Vista Previa
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Column Mapping Preview for Import Mode */}
        {importMode === "import" && columnMapping && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Mapeo de Columnas</span>
                <span className="text-sm font-normal text-gray-600">
                  {matchedColumns} de {totalColumns} columnas coinciden
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {matchedColumns === 0 ? (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Las columnas del Sheet no coinciden con los campos del formulario.
                    Verifica que los nombres sean exactos.
                  </AlertDescription>
                </Alert>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Columna del Sheet</TableHead>
                      <TableHead>Campo del Formulario</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.entries(columnMapping).map(([column, mapping]: [string, any]) => (
                      <TableRow key={column}>
                        <TableCell className="font-medium">{column}</TableCell>
                        <TableCell>
                          {mapping.matched ? (
                            <span className="text-green-700">{mapping.fieldLabel}</span>
                          ) : (
                            <span className="text-gray-400 italic">No coincide</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {mapping.matched ? (
                            <CheckCircle2 className="h-4 w-4 text-green-600" />
                          ) : (
                            <AlertCircle className="h-4 w-4 text-gray-400" />
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        )}

        {/* Columns Preview for Create Mode */}
        {importMode === "create" && sheetColumns.length > 0 && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Campos del Nuevo Formulario</CardTitle>
              <p className="text-sm text-gray-600">
                Se crearán {sheetColumns.length} campos basados en las columnas del Sheet
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {sheetColumns.map((col, idx) => (
                  <div key={idx} className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                    <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0" />
                    <span className="font-medium text-sm">{col}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Data Preview */}
        {previewData.length > 0 && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Vista Previa de Datos (primeras 5 filas)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {Object.keys(previewData[0]).map(key => (
                        <TableHead key={key}>{key}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewData.map((row, idx) => (
                      <TableRow key={idx}>
                        {Object.values(row).map((value: any, cellIdx) => (
                          <TableCell key={cellIdx}>{String(value || '')}</TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Column Toggles for Dynamic Table Generation */}
        {previewData.length > 0 && Object.keys(previewData[0]).length > 0 && (
          <Card className="mb-6 bg-gradient-to-r from-blue-50 to-purple-50 border-blue-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-blue-600" />
                Análisis Dinámico de Datos
              </CardTitle>
              <p className="text-sm text-gray-600">
                Activa las columnas para generar tablas de análisis automáticamente
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.keys(previewData[0]).map((column) => (
                  <div 
                    key={column} 
                    className="flex items-center justify-between p-4 bg-white rounded-lg border border-gray-200 hover:border-blue-300 transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <Switch
                        checked={activeColumns[column] || false}
                        onCheckedChange={() => handleToggleColumn(column)}
                        data-testid={`toggle-column-${column}`}
                      />
                      <div>
                        <p className="font-medium text-sm">{column}</p>
                        <p className="text-xs text-gray-500">
                          {activeColumns[column] ? 'Activado' : 'Desactivado'}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              {Object.values(activeColumns).some(v => v) && (
                <div className="mt-4 p-3 bg-blue-100 border border-blue-300 rounded-lg">
                  <p className="text-sm text-blue-900">
                    <strong>{Object.values(activeColumns).filter(v => v).length}</strong> columna(s) activada(s). 
                    Las tablas se generarán automáticamente basadas en las conexiones entre los datos.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Generated Dynamic Tables */}
        {generatedTables.length > 0 && (
          <div className="space-y-6 mb-6">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-green-600" />
              <h3 className="text-lg font-semibold text-gray-900">
                Tablas Generadas Automáticamente ({generatedTables.length})
              </h3>
            </div>

            {generatedTables.map((table, tableIdx) => (
              <Card key={tableIdx} className="border-green-200 bg-green-50">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                    {table.title}
                  </CardTitle>
                  {table.type === 'frequency' && (
                    <p className="text-xs text-gray-600">Top 10 valores más frecuentes</p>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          {table.columns.map((col: string, colIdx: number) => (
                            <TableHead key={colIdx} className="bg-green-100">
                              {col}
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {Array.isArray(table.data) && table.data.map((row: any, rowIdx: number) => (
                          <TableRow key={rowIdx}>
                            {table.columns.map((col: string, colIdx: number) => (
                              <TableCell key={colIdx}>
                                {row[col] !== undefined ? String(row[col]) : '-'}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Action Buttons */}
        {((importMode === "import" && columnMapping && matchedColumns > 0) || 
          (importMode === "create" && sheetColumns.length > 0)) && (
          <div className="flex justify-end gap-2">
            <Button
              onClick={() => {
                setSelectedSheet("");
                setSelectedForm("");
                setNewFormName("");
                setNewFormDescription("");
                setPreviewData([]);
                setColumnMapping(null);
                setSheetColumns([]);
              }}
              variant="outline"
              data-testid="button-cancel"
            >
              Cancelar
            </Button>
            
            {importMode === "import" ? (
              <Button
                onClick={handleImport}
                disabled={importMutation.isPending}
                data-testid="button-import"
              >
                {importMutation.isPending ? (
                  <>
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                    Importando...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    Confirmar Importación
                  </>
                )}
              </Button>
            ) : (
              <Button
                onClick={handleCreateForm}
                disabled={createFormMutation.isPending}
                data-testid="button-create"
              >
                {createFormMutation.isPending ? (
                  <>
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                    Creando...
                  </>
                ) : (
                  <>
                    <PlusCircle className="h-4 w-4 mr-2" />
                    Crear Formulario e Importar
                  </>
                )}
              </Button>
            )}
          </div>
        )}
      </main>
    </>
  );
}
