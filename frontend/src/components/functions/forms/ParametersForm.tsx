import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2 } from "lucide-react";
import { COMMON_PARAMETER_TYPES } from "@/types/functions";

interface Parameter {
  name: string;
  type: string;
  description: string;
  required: boolean;
}

interface ParametersFormProps {
  parameters: Parameter[];
  onAddParameter: () => void;
  onRemoveParameter: (index: number) => void;
  onUpdateParameter: (index: number, field: string, value: any) => void;
}

export function ParametersForm({
  parameters,
  onAddParameter,
  onRemoveParameter,
  onUpdateParameter,
}: ParametersFormProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium">Function Parameters</h3>
          <p className="text-sm text-gray-500">
            Define the parameters that your function accepts. These will be passed to your webhook.
          </p>
        </div>
        <Button onClick={onAddParameter} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Add Parameter
        </Button>
      </div>

      {parameters.length === 0 ? (
        <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
          <p className="text-gray-500 mb-4">No parameters defined yet</p>
          <Button onClick={onAddParameter} variant="outline">
            <Plus className="h-4 w-4 mr-2" />
            Add Your First Parameter
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {parameters.map((param, index) => (
            <div key={index} className="border rounded-lg p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-medium">Parameter {index + 1}</h4>
                <Button
                  onClick={() => onRemoveParameter(index)}
                  variant="ghost"
                  size="sm"
                  className="text-red-600 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor={`param-name-${index}`}>Parameter Name *</Label>
                  <Input
                    id={`param-name-${index}`}
                    value={param.name}
                    onChange={(e) => onUpdateParameter(index, "name", e.target.value)}
                    placeholder="customer_id"
                  />
                  <p className="text-xs text-gray-500">
                    Use snake_case for parameter names
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor={`param-type-${index}`}>Type *</Label>
                  <Select
                    value={param.type}
                    onValueChange={(value) => onUpdateParameter(index, "type", value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {COMMON_PARAMETER_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor={`param-description-${index}`}>Description *</Label>
                <Textarea
                  id={`param-description-${index}`}
                  value={param.description}
                  onChange={(e) => onUpdateParameter(index, "description", e.target.value)}
                  placeholder="The unique identifier for the customer"
                  rows={2}
                />
                <p className="text-xs text-gray-500">
                  Clear description helps the AI understand when and how to use this parameter
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id={`param-required-${index}`}
                  checked={param.required}
                  onChange={(e) => onUpdateParameter(index, "required", e.target.checked)}
                  className="rounded border-gray-300"
                />
                <Label htmlFor={`param-required-${index}`} className="text-sm">
                  Required parameter
                </Label>
              </div>
            </div>
          ))}
        </div>
      )}

      {parameters.length > 0 && (
        <div className="bg-gray-50 p-4 rounded-lg">
          <h4 className="font-medium mb-2">Generated JSON Schema Preview</h4>
          <pre className="text-xs bg-white p-3 rounded border overflow-x-auto">
            {JSON.stringify(
              {
                type: "object",
                properties: parameters.reduce((acc, param) => {
                  if (param.name) {
                    acc[param.name] = {
                      type: param.type,
                      description: param.description,
                    };
                  }
                  return acc;
                }, {} as Record<string, any>),
                required: parameters.filter(p => p.required && p.name).map(p => p.name),
              },
              null,
              2
            )}
          </pre>
        </div>
      )}
    </div>
  );
}