"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useCreateAgencyPlan } from "@/hooks/api/useAgencyPlans";
import { useAdminUsers } from "@/hooks/api/useAdminUsers";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import {
  Plus,
  Loader2,
  DollarSign,
  Infinity,
  Users,
  Building2,
  X,
  Check,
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

interface CreateAgencyPlanDialogProps {
  trigger?: React.ReactNode;
}

export function CreateAgencyPlanDialog({
  trigger,
}: CreateAgencyPlanDialogProps) {
  const [open, setOpen] = useState(false);
  const [unlimitedClients, setUnlimitedClients] = useState(false);
  const [specificAgencies, setSpecificAgencies] = useState(false);
  const [selectedAgencies, setSelectedAgencies] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    max_clients: 5,
    price_amount_month: 50.0,
    trial_days: 14,
  });

  const createPlanMutation = useCreateAgencyPlan();
  const { success, error: showError } = useToastContext();
  const { users: agencies, fetchUsers, loading: agenciesLoading } = useAdminUsers();

  // Fetch agencies when dialog opens and specific agencies is enabled
  useEffect(() => {
    if (open && specificAgencies) {
      fetchUsers("agency");
    }
  }, [open, specificAgencies, fetchUsers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const planData = {
        name: formData.name,
        description: formData.description,
        limits: {
          max_clients: unlimitedClients ? -1 : formData.max_clients,
        },
        prices: [
          {
            interval: "month",
            amount: Math.round(formData.price_amount_month * 100),
          },
        ],
        trial_days: formData.trial_days,
        visibility: specificAgencies ? "specific" : "all",
        allowed_agencies: specificAgencies ? selectedAgencies : [],
      };

      await createPlanMutation.mutateAsync(planData);
      success(`Agency plan "${formData.name}" created successfully`);
      setOpen(false);
      resetForm();
    } catch (err: any) {
      const errorMessage = handleApiError(err, "Failed to create agency plan");
      showError(errorMessage);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      max_clients: 5,
      price_amount_month: 50.0,
      trial_days: 14,
    });
    setUnlimitedClients(false);
    setSpecificAgencies(false);
    setSelectedAgencies([]);
    setSearchQuery("");
  };

  const handleInputChange = (field: string, value: string | number) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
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
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button className="bg-primary-500 hover:bg-primary-600 text-on-primary">
            <Plus className="h-4 w-4 mr-2" />
            Create Plan
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-gray-900">
            Create New Agency Plan
          </DialogTitle>
          <DialogDescription className="text-gray-600">
            Create a new subscription plan for agencies. This will automatically
            create corresponding Stripe products and prices.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Plan Name */}
          <div className="space-y-2">
            <Label htmlFor="name" className="text-sm font-medium text-gray-900">
              Plan Name *
            </Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => handleInputChange("name", e.target.value)}
              placeholder="e.g., Starter, Professional, Enterprise"
              required
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label
              htmlFor="description"
              className="text-sm font-medium text-gray-900"
            >
              Description *
            </Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => handleInputChange("description", e.target.value)}
              placeholder="Brief description of what this plan includes"
              rows={3}
              required
            />
          </div>

          {/* Max Clients */}
          <div className="space-y-3">
            <Label
              htmlFor="max_clients"
              className="text-sm font-medium text-gray-900"
            >
              Max Clients *
            </Label>

            {/* Unlimited Clients Toggle */}
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
              <label
                htmlFor="unlimited_clients"
                className="text-sm font-medium text-gray-700 cursor-pointer flex items-center gap-2"
              >
                <Infinity className="h-4 w-4 text-primary-500" />
                Unlimited Clients
              </label>
              <Switch
                id="unlimited_clients"
                checked={unlimitedClients}
                onCheckedChange={(checked) => setUnlimitedClients(checked)}
              />
            </div>

            {/* Number Input - disabled when unlimited is checked */}
            {!unlimitedClients && (
            <Input
              id="max_clients"
              type="number"
              min="1"
              value={formData.max_clients}
              onChange={(e) =>
                handleInputChange("max_clients", parseInt(e.target.value) || 1)
              }
                required={!unlimitedClients}
            />
            )}
          </div>

          {/* Monthly Price */}
          <div className="space-y-2">
            <Label
              htmlFor="price_amount_month"
              className="text-sm font-medium text-gray-900"
            >
              Monthly Price (USD) *
            </Label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-500" />
              <Input
                id="price_amount_month"
                type="number"
                min="0"
                step="0.01"
                value={formData.price_amount_month}
                onChange={(e) =>
                  handleInputChange(
                    "price_amount_month",
                    parseFloat(e.target.value) || 0
                  )
                }
                className="pl-10"
                placeholder="50.00"
                required
              />
            </div>
          </div>

          {/* Trial Days */}
          <div className="space-y-2">
            <Label
              htmlFor="trial_days"
              className="text-sm font-medium text-gray-900"
            >
              Trial Period (Days) *
            </Label>
            <Input
              id="trial_days"
              type="number"
              min="0"
              value={formData.trial_days}
              onChange={(e) =>
                handleInputChange("trial_days", parseInt(e.target.value) || 0)
              }
              required
            />
          </div>

          {/* Plan Visibility */}
          <div className="space-y-3">
            <Label className="text-sm font-medium text-gray-900">
              Plan Visibility
            </Label>

            {/* Specific Agencies Toggle */}
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
              <label
                htmlFor="specific_agencies"
                className="text-sm font-medium text-gray-700 cursor-pointer flex items-center gap-2"
              >
                <Building2 className="h-4 w-4 text-primary-500" />
                Show only to specific agencies
              </label>
              <Switch
                id="specific_agencies"
                checked={specificAgencies}
                onCheckedChange={(checked) => {
                  setSpecificAgencies(checked);
                  if (!checked) {
                    setSelectedAgencies([]);
                  }
                }}
              />
            </div>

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
                      if (!agency) return null;
                      return (
                        <span
                          key={agencyId}
                          className="inline-flex items-center gap-1 px-3 py-1 bg-primary-100 text-primary-700 rounded-full text-sm"
                        >
                          {getAgencyDisplayName(agency)}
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

                {selectedAgencies.length > 0 && (
                  <p className="text-xs text-gray-500">
                    {selectedAgencies.length} agency(ies) selected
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
              onClick={() => {
                setOpen(false);
                resetForm();
              }}
              className="border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createPlanMutation.isPending}
              className="bg-primary-500 hover:bg-primary-600 text-on-primary font-medium px-6"
            >
              {createPlanMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Creating...
                </>
              ) : (
                "Create Plan"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
