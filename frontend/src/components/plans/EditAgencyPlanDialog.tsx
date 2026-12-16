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
import { useUpdateAgencyPlan } from "@/hooks/api/useAgencyPlans";
import { useAdminUsers } from "@/hooks/api/useAdminUsers";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import { AgencyPlan } from "@/types/plans";
import {
  Loader2,
  Users,
  Building2,
  X,
  Check,
  Shield,
} from "lucide-react";

interface Agency {
  _id?: string;
  id?: string;
  email: string;
  agencySettings?: {
    branding?: {
      companyName?: string;
    };
  };
}

// Helper to get agency ID (handles both _id and id formats)
const getAgencyId = (agency: Agency): string => {
  return agency._id || agency.id || "";
};

interface EditAgencyPlanDialogProps {
  plan: AgencyPlan;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditAgencyPlanDialog({
  plan,
  open,
  onOpenChange,
}: EditAgencyPlanDialogProps) {
  const [specificAgencies, setSpecificAgencies] = useState(plan.visibility === "specific");
  const [selectedAgencies, setSelectedAgencies] = useState<string[]>(plan.allowed_agencies || []);
  const [searchQuery, setSearchQuery] = useState("");

  const updatePlanMutation = useUpdateAgencyPlan();
  const { success, error: showError } = useToastContext();
  const { users: agencies, fetchUsers, loading: agenciesLoading } = useAdminUsers();

  // Reset form when plan changes or dialog opens
  useEffect(() => {
    if (open) {
      setSpecificAgencies(plan.visibility === "specific");
      setSelectedAgencies(plan.allowed_agencies || []);
      setSearchQuery("");
    }
  }, [open, plan]);

  // Fetch agencies when dialog opens and specific agencies is enabled
  useEffect(() => {
    if (open && specificAgencies) {
      fetchUsers("agency");
    }
  }, [open, specificAgencies, fetchUsers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const updateData = {
        visibility: specificAgencies ? "specific" as const : "all" as const,
        allowed_agencies: specificAgencies ? selectedAgencies : [],
      };

      await updatePlanMutation.mutateAsync({ planId: plan._id, data: updateData });
      success(`Plan visibility updated successfully`);
      onOpenChange(false);
    } catch (err: any) {
      const errorMessage = handleApiError(err, "Failed to update plan visibility");
      showError(errorMessage);
    }
  };

  const toggleAgencySelection = (agencyId: string) => {
    setSelectedAgencies((prev) =>
      prev.includes(agencyId)
        ? prev.filter((id) => id !== agencyId)
        : [...prev, agencyId]
    );
  };

  const getAgencyDisplayName = (agency: Agency) => {
    return agency.agencySettings?.branding?.companyName || agency.email;
  };

  const filteredAgencies = (agencies as Agency[]).filter((agency) => {
    if (!getAgencyId(agency)) return false; // Skip agencies without valid ID
    const displayName = getAgencyDisplayName(agency).toLowerCase();
    const email = agency.email.toLowerCase();
    const query = searchQuery.toLowerCase();
    return displayName.includes(query) || email.includes(query);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-gray-900">
            Assign Plan to Agencies
          </DialogTitle>
          <DialogDescription className="text-gray-600">
            Control which agencies can see and subscribe to this plan.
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
              {plan.limits?.max_clients === -1 ? "Unlimited clients" : `${plan.limits?.max_clients} clients`}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Plan Visibility */}
          <div className="space-y-3">
            <Label className="text-sm font-medium text-gray-900">
              Plan Visibility
            </Label>

            {/* Specific Agencies Toggle */}
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
              <label
                htmlFor="specific_agencies_edit"
                className="text-sm font-medium text-gray-700 cursor-pointer flex items-center gap-2"
              >
                <Building2 className="h-4 w-4 text-primary-500" />
                Show only to specific agencies
              </label>
              <Switch
                id="specific_agencies_edit"
                checked={specificAgencies}
                onCheckedChange={(checked) => {
                  setSpecificAgencies(checked);
                  if (!checked) {
                    setSelectedAgencies([]);
                  }
                }}
              />
            </div>

            {!specificAgencies && (
              <p className="text-sm text-gray-500 flex items-center gap-2">
                <span className="inline-block w-2 h-2 bg-green-500 rounded-full"></span>
                This plan is visible to all agencies
              </p>
            )}

            {/* Agency Selection */}
            {specificAgencies && (
              <div className="space-y-3">
                {/* Selected Agencies */}
                {selectedAgencies.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedAgencies.map((agencyId) => {
                      const agency = (agencies as Agency[]).find(
                        (a) => getAgencyId(a) === agencyId
                      );
                      // Show the ID if agency not loaded yet
                      const displayName = agency ? getAgencyDisplayName(agency) : `Agency ${agencyId.substring(0, 8)}...`;
                      return (
                        <span
                          key={agencyId}
                          className="inline-flex items-center gap-1 px-3 py-1 bg-primary-100 text-primary-700 rounded-full text-sm"
                        >
                          {displayName}
                          <button
                            type="button"
                            onClick={() => toggleAgencySelection(agencyId)}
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
                  placeholder="Type to search agencies..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />

                {/* Agency List - Only show when searching */}
                {searchQuery.trim() && (
                  <div className="border border-gray-200 rounded-lg max-h-48 overflow-y-auto">
                    {agenciesLoading ? (
                      <div className="flex items-center justify-center py-4">
                        <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
                      </div>
                    ) : filteredAgencies.length === 0 ? (
                      <div className="text-center py-4 text-gray-500 text-sm">
                        No agencies found
                      </div>
                    ) : (
                      filteredAgencies.map((agency) => {
                        const agencyId = getAgencyId(agency);
                        const isSelected = selectedAgencies.includes(agencyId);
                        return (
                          <div
                            key={agencyId}
                            onClick={() => {
                              toggleAgencySelection(agencyId);
                              setSearchQuery(""); // Clear search after selection
                            }}
                            className={`flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-gray-50 border-b border-gray-100 last:border-0 ${
                              isSelected ? "bg-primary-50" : ""
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <Users className="h-4 w-4 text-gray-400" />
                              <div>
                                <p className="text-sm font-medium text-gray-900">
                                  {getAgencyDisplayName(agency)}
                                </p>
                                {agency.agencySettings?.branding?.companyName && (
                                  <p className="text-xs text-gray-500">
                                    {agency.email}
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

                {selectedAgencies.length > 0 ? (
                  <p className="text-sm text-amber-600 flex items-center gap-2">
                    <span className="inline-block w-2 h-2 bg-amber-500 rounded-full"></span>
                    {selectedAgencies.length} agency(ies) can see this plan
                  </p>
                ) : (
                  <p className="text-sm text-red-500 flex items-center gap-2">
                    <span className="inline-block w-2 h-2 bg-red-500 rounded-full"></span>
                    No agencies selected - plan won't be visible to anyone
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

