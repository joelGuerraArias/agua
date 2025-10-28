import { DEFAULT_FORM_FIELDS, FormFieldType } from "@/lib/constants";

interface FormFieldPaletteProps {
  onFieldSelect: (type: FormFieldType) => void;
}

export default function FormFieldPalette({ onFieldSelect }: FormFieldPaletteProps) {
  return (
    <div className="space-y-4">
      <h4 className="text-sm font-semibold text-gray-700 uppercase tracking-wider">
        Campos Disponibles
      </h4>
      <div className="grid grid-cols-2 gap-3">
        {DEFAULT_FORM_FIELDS.map((field) => (
          <button
            key={field.type}
            onClick={() => onFieldSelect(field.type)}
            className="border border-gray-300 border-dashed rounded-lg p-3 cursor-pointer hover:border-primary hover:bg-blue-50 transition-colors text-left"
          >
            <div className="flex items-center space-x-2">
              <i className={`${field.icon} text-gray-400`}></i>
              <span className="text-sm font-medium text-gray-700">{field.label}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
