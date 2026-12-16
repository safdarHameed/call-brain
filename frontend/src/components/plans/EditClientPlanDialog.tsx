"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useUpdateClientPlan } from "@/hooks/api/useClientPlans";
import { useAgencyClients } from "@/hooks/api/useClients";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import { ClientPlan } from "@/types/plans";
import {
  Loader2,
  Users,
  Building2,
  X,
  Check,
  Shield,
} from "lucide-react";

interface Client {
  id: string;
  email: string;
  username?: string;
}

const getClientId = (client: Client): string => {
  return client.id || "";
};

interface EditClientPlanDialogProps {
  plan: ClientPlan;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditClientPlanDialog({
  plan,
  open,
  onOpenChange,
}: EditClientPlanDialogProps) {
  const [specificClients, setSpecificClients] = useState(plan.visibility === "specific");
  const [selectedClients, setSelectedClients] = useState<string[]>(plan.allowed_clients || []);
  const [searchQuery, setSearchQuery] = useState("");

  const updatePlanMutation = useUpdateClientPlan();
  const { success, error: showError } = useToastContext();
  const { data: clientsData, isLoading: clientsLoading } = useAgencyClients();
  const clients = clientsData?.data?.clients || [];

  // Reset form when plan changes or dialog opens
  useEffect(() => {
    if (open) {
      setSpecificClients(plan.visibility === "specific");
      setSelectedClients(plan.allowed_clients || []);
      setSearchQuery("");
    }
  }, [open, plan]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const updateData = {
        visibility: specificClients ? "specific" as const : "all" as const,
        allowed_clients: specificClients ? selectedClients : [],
      };

      await updatePlanMutation.mutateAsync({ planId: plan._id, data: updateData as any });
      success(`Plan visibility updated successfully`);
      onOpenChange(false);
    } catch (err: any) {
      const errorMessage = handleApiError(err, "Failed to update plan visibility");
      showError(errorMessage);
    }
  };

  const toggleClientSelection = (clientId: string) => {
    setSelectedClients((prev) =>
      prev.includes(clientId)
        ? prev.filter((id) => id !== clientId)
        : [...prev, clientId]
    );
  };

  const getClientDisplayName = (client: Client) => {
    return client.username || client.email;
  };

  const filteredClients = (clients as Client[]).filter((client) => {
    if (!getClientId(client)) return false;
    const displayName = getClientDisplayName(client).toLowerCase();
    const email = client.email.toLowerCase();
    const query = searchQuery.toLowerCase();
    return displayName.includes(query) || email.includes(query);
  });

  // Format limit display
  const formatLimit = (value: number) => {
    return value === -1 ? "Unlimited" : value.toString();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-gray-900">
            Assign Plan to Clients
          </DialogTitle>
          <DialogDescription className="text-gray-600">
            Control which clients can see and subscribe to this plan.
          </DialogDescription>
        </DialogHeader>

        {/* Plan Info */}
        <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
          <div className="w-10 h-10 bg-primary-500 rounded-lg flex items-center justify-center">
            <Shield className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="font-medium text-gray-900">{plan.name}</p>
            <p className="text-sm text-gray-500">
              {formatLimit(plan.limits?.voice_agents)} agents, {formatLimit(plan.limits?.monthly_minutes)} minutes
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Plan Visibility */}
          <div className="space-y-3">
            <Label className="text-sm font-medium text-gray-900">
              Plan Visibility
            </Label>

            {/* Specific Clients Toggle */}
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
              <label
                htmlFor="specific_clients_edit"
                className="text-sm font-medium text-gray-700 cursor-pointer flex items-center gap-2"
              >
                <Building2 className="h-4 w-4 text-primary-500" />
                Show only to specific clients
              </label>
              <Switch
                id="specific_clients_edit"
                checked={specificClients}
                onCheckedChange={(checked) => {
                  setSpecificClients(checked);
                  if (!checked) {
                    setSelectedClients([]);
                  }
                }}
              />
            </div>

            {!specificClients && (
              <p className="text-sm text-gray-500 flex items-center gap-2">
                <span className="inline-block w-2 h-2 bg-green-500 rounded-full"></span>
                This plan is visible to all clients
              </p>
            )}

            {/* Client Selection */}
            {specificClients && (
              <div className="space-y-3">
                {/* Selected Clients */}
                {selectedClients.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedClients.map((clientId) => {
                      const client = (clients as Client[]).find(
                        (c) => getClientId(c) === clientId
                      );
                      const displayName = client ? getClientDisplayName(client) : `Client ${clientId.substring(0, 8)}...`;
                      return (
                        <span
                          key={clientId}
                          className="inline-flex items-center gap-1 px-3 py-1 bg-primary-100 text-primary-700 rounded-full text-sm"
                        >
                          {displayName}
                          <button
                            type="button"
                            onClick={() => toggleClientSelection(clientId)}
                            className="hover:bg-primary-200 rounded-full p-0.5"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Search Input */}
                <Input
                  placeholder="Type to search clients..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />

                {/* Client List - Only show when searching */}
                {searchQuery.trim() && (
                  <div className="border border-gray-200 rounded-lg max-h-48 overflow-y-auto">
                    {clientsLoading ? (
                      <div className="flex items-center justify-center py-4">
                        <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
                      </div>
                    ) : filteredClients.length === 0 ? (
                      <div className="text-center py-4 text-gray-500 text-sm">
                        No clients found
                      </div>
                    ) : (
                      filteredClients.map((client) => {
                        const clientId = getClientId(client);
                        const isSelected = selectedClients.includes(clientId);
                        return (
                          <div
                            key={clientId}
                            onClick={() => {
                              toggleClientSelection(clientId);
                              setSearchQuery("");
                            }}
                            className={`flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-gray-50 border-b border-gray-100 last:border-0 ${
                              isSelected ? "bg-primary-50" : ""
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <Users className="h-4 w-4 text-gray-400" />
                              <div>
                                <p className="text-sm font-medium text-gray-900">
                                  {getClientDisplayName(client)}
                                </p>
                                {client.username && (
                                  <p className="text-xs text-gray-500">
                                    {client.email}
                                  </p>
                                )}
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="h-4 w-4 text-primary-500" />
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {selectedClients.length > 0 ? (
                  <p className="text-sm text-amber-600 flex items-center gap-2">
                    <span className="inline-block w-2 h-2 bg-amber-500 rounded-full"></span>
                    {selectedClients.length} client(s) can see this plan
                  </p>
                ) : (
                  <p className="text-sm text-red-500 flex items-center gap-2">
                    <span className="inline-block w-2 h-2 bg-red-500 rounded-full"></span>
                    No clients selected - plan won't be visible to anyone
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={updatePlanMutation.isPending}
              className="bg-primary-500 hover:bg-primary-600 text-on-primary font-medium px-6"
            >
              {updatePlanMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

