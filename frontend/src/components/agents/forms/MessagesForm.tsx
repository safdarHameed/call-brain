import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CreateAgentRequest } from "@/types/agents";
import { FunctionSelectionForm } from "./FunctionSelectionForm";
import { KnowledgeBaseSelectionForm } from "./KnowledgeBaseSelectionForm";

interface MessagesFormProps {
  formData: CreateAgentRequest;
  selectedProvider?: "retell" | "vapi";
  onFieldChange: (field: keyof CreateAgentRequest, value: any) => void;
}

export function MessagesForm({
  formData,
  selectedProvider,
  onFieldChange,
}: MessagesFormProps) {
  return (
    <div className="space-y-8">
      {/* Messages Section */}
      <div className="space-y-4">
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-4">
            Agent Messages
          </h3>
          <p className="text-sm text-gray-600 mb-4">
            Configure what your agent says during different parts of a call
          </p>
        </div>

        <div className="space-y-4">
          {/* First Message - Show for Vapi or as fallback for Retell */}
          {selectedProvider !== "retell" && (
            <div className="space-y-2">
              <Label htmlFor="firstMessage">First Message *</Label>
              <Textarea
                id="firstMessage"
                value={formData.firstMessage}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                  onFieldChange("firstMessage", e.target.value)
                }
                placeholder="Hello! How can I help you today?"
                rows={3}
                required
              />
              <p className="text-xs text-gray-500">
                The first thing your agent says when answering a call
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="voicemailMessage">Voicemail Message</Label>
            <Textarea
              id="voicemailMessage"
              value={formData.voicemailMessage}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                onFieldChange("voicemailMessage", e.target.value)
              }
              placeholder="Please leave a message after the beep..."
              rows={3}
            />
            <p className="text-xs text-gray-500">
              Message played when the call goes to voicemail
            </p>
          </div>

          {/* End Call Message - Not supported by Retell API */}
          {selectedProvider !== "retell" && (
            <div className="space-y-2">
              <Label htmlFor="endCallMessage">End Call Message</Label>
              <Textarea
                id="endCallMessage"
                value={formData.endCallMessage}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                  onFieldChange("endCallMessage", e.target.value)
                }
                placeholder="Thank you for calling. Have a great day!"
                rows={3}
              />
              <p className="text-xs text-gray-500">
                Message played before ending the call
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Functions Section */}
      <div className="space-y-4">
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-4">
            Functions & Tools
          </h3>
          <p className="text-sm text-gray-600 mb-4">
            Select function tools that your agent can use during conversations
          </p>
        </div>

        <FunctionSelectionForm
          formData={formData}
          onFieldChange={onFieldChange}
        />
      </div>

      {/* Knowledge Bases Section */}
      <div className="space-y-4">
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-4">
            Knowledge Bases
          </h3>
          <p className="text-sm text-gray-600 mb-4">
            Select knowledge bases that your agent can query for information
          </p>
        </div>

        <KnowledgeBaseSelectionForm
          formData={formData}
          onFieldChange={onFieldChange}
        />
      </div>
    </div>
  );
}
