import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Download } from "lucide-react";
import { toast } from "sonner";
import { apiService } from "@/services/api/base";
import { handleApiError } from "@/utils/errorHandler";

interface ImportAgentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientId: string | null;
  clientName: string | null;
  onSuccess: () => void;
}

interface ImportableAgent {
  id: string;
  name: string;
  provider: string;
}

interface ImportableAgentsData {
  agents: ImportableAgent[];
}

// Type for successResponse format (matches backend response structure)
interface SuccessResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

export function ImportAgentsModal({
  isOpen,
  onClose,
  clientId,
  clientName,
  onSuccess,
}: ImportAgentsModalProps) {
  const [agents, setAgents] = useState<ImportableAgent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && clientId) {
      fetchImportableAgents();
    }
  }, [isOpen, clientId]);

  const fetchImportableAgents = async () => {
    if (!clientId) return;
    setIsLoading(true);
    try {
      const response = await apiService.get<
        SuccessResponse<ImportableAgentsData> | ImportableAgentsData
      >(`/agency/clients/${clientId}/importable-agents`);

      // Handle successResponse format: { success: true, data: { agents: [] }, message: "..." }
      // This matches the pattern used in useClients.ts and other hooks
      const data =
        (response as SuccessResponse<ImportableAgentsData>).data ||
        (response as ImportableAgentsData);

      if (data && data.agents && Array.isArray(data.agents)) {
        setAgents(data.agents);
      } else {
        console.warn("Unexpected response format:", response);
        setAgents([]);
      }
    } catch (error) {
      console.error("Failed to fetch importable agents:", error);
      toast.error("Failed to fetch agents available for import");
      setAgents([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleImport = async (agentId: string) => {
    if (!clientId) return;
    setImportingId(agentId);
    try {
      await apiService.post(`/agency/clients/${clientId}/import-agent`, {
        agentId,
      });
      toast.success("Agent imported successfully");
      // Remove the imported agent from the list
      setAgents((prev) => prev.filter((a) => a.id !== agentId));
      onSuccess();
    } catch (error: any) {
      console.error("Failed to import agent:", error);
      const errorMessage = handleApiError(error, "Failed to import agent");
      toast.error(errorMessage);
    } finally {
      setImportingId(null);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] border-primary-100">
        <DialogHeader>
          <DialogTitle className="text-primary-900">Import Agents to {clientName}</DialogTitle>
          <DialogDescription className="text-gray-600">
            Select agents from the provider to import into this client's
            account. Only agents not currently assigned to any client are shown.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[400px] overflow-y-auto mt-4 bg-white rounded-lg border border-primary-100">
          {isLoading ? (
            <div className="flex justify-center items-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : agents.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No importable agents found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-primary-100">
                <thead className="bg-primary-50">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-primary-700">
                      Name
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-primary-700">
                      Provider
                    </th>
                    <th className="px-6 py-4 text-right text-xs font-medium uppercase tracking-wider text-primary-700">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-primary-100">
                  {agents.map((agent) => (
                    <tr
                      key={agent.id}
                      className="transition-colors hover:bg-primary-50/50"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {agent.name}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-700 capitalize border border-primary-200">
                          {agent.provider}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <Button
                          size="sm"
                          onClick={() => handleImport(agent.id)}
                          disabled={importingId === agent.id}
                          className="bg-primary text-on-primary hover:bg-primary-600 disabled:opacity-50"
                        >
                          {importingId === agent.id ? (
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          ) : (
                            <Download className="h-4 w-4 mr-2" />
                          )}
                          Import
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
