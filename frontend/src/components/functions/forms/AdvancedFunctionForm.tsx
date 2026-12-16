import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface AdvancedFunctionFormProps {
  formData: any;
  selectedProvider: 'retell' | 'vapi';
  onFieldChange: (field: string, value: any) => void;
}

export function AdvancedFunctionForm({ formData, selectedProvider, onFieldChange }: AdvancedFunctionFormProps) {
  if (selectedProvider !== 'retell') {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">
          Advanced settings are only available for Voice AI functions.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium mb-4">Execution Behavior</h3>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="speak_during">Speak During Execution</Label>
            <Select
              value={formData.speak_during_execution ? "true" : "false"}
              onValueChange={(value) => onFieldChange("speak_during_execution", value === "true")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="false">No - Stay silent while executing</SelectItem>
                <SelectItem value="true">Yes - Continue speaking during execution</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-gray-500">
              Whether the AI should continue speaking while the function executes
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="speak_after">Speak After Execution</Label>
            <Select
              value={formData.speak_after_execution ? "true" : "false"}
              onValueChange={(value) => onFieldChange("speak_after_execution", value === "true")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="false">No - Process result silently</SelectItem>
                <SelectItem value="true">Yes - Announce completion</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-gray-500">
              Whether the AI should speak after the function completes
            </p>
          </div>
        </div>
      </div>

      <div className="bg-blue-50 p-4 rounded-lg">
        <h4 className="font-medium text-blue-900 mb-2">💡 Execution Tips</h4>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• <strong>Speak During:</strong> Use for quick functions (&lt;2 seconds) to maintain conversation flow</li>
          <li>• <strong>Speak After:</strong> Use when you want to confirm the action was completed</li>
          <li>• <strong>Execution Message:</strong> Shows to user while function runs (if speak_during is false)</li>
        </ul>
      </div>

      <div className="bg-gray-50 p-4 rounded-lg">
        <h4 className="font-medium mb-2">Webhook Request Format</h4>
        <p className="text-sm text-gray-600 mb-3">
          Your webhook will receive a POST request with the following format:
        </p>
        <pre className="text-xs bg-white p-3 rounded border overflow-x-auto">
{`POST ${formData.url || 'https://your-api.com/webhook'}
Content-Type: application/json

{
  "parameter_name": "parameter_value",
  // ... other parameters
}`}
        </pre>
      </div>

      <div className="bg-amber-50 p-4 rounded-lg">
        <h4 className="font-medium text-amber-900 mb-2">⚠️ Important Notes</h4>
        <ul className="text-sm text-amber-800 space-y-1">
          <li>• Your webhook must respond within the timeout period</li>
          <li>• Return JSON response for the AI to process</li>
          <li>• Use HTTPS endpoints for security</li>
          <li>• Test your webhook before assigning to agents</li>
        </ul>
      </div>
    </div>
  );
}