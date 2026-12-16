"use client";

import { useState, useEffect } from "react";
import {
  useAllClientPlans,
  useCreateClientPlan,
} from "@/hooks/api/useClientPlans";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError } from "@/utils/errorHandler";
import { CreateClientPlanRequest } from "@/types/plans";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Users,
  Phone,
  BookOpen,
  Cog,
  FileText,
  Plus,
  Loader2,
  CreditCard,
  Infinity,
  Building2,
  X,
  Check,
} from "lucide-react";
import { useAgencyClients } from "@/hooks/api/useClients";

interface Client {
  id: string;
  email: string;
  username?: string;
}

const getClientId = (client: Client): string => {
  return client.id || "";
};

interface CreateClientPlanDialogProps {
  trigger: React.ReactNode;
}

export function CreateClientPlanDialog({
  trigger,
}: CreateClientPlanDialogProps) {
  const [open, setOpen] = useState(false);
  const [billingInterval, setBillingInterval] = useState<"month">("month");
const { data: allPlans, isLoading, refetch } = useAllClientPlans();
  const createPlanMutation = useCreateClientPlan();
  const { success, error: showError } = useToastContext();
  const { data: clientsData, isLoading: clientsLoading } = useAgencyClients();
  const clients = clientsData?.data?.clients || [];

  // Unlimited toggles for each limit
  const [unlimitedLimits, setUnlimitedLimits] = useState({
    voice_agents: false,
    phone_numbers: false,
    knowledge_bases: false,
    functions: false,
    files: false,
    monthly_minutes: false,
  });

  // Visibility settings
  const [specificClients, setSpecificClients] = useState(false);
  const [selectedClients, setSelectedClients] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  const [formData, setFormData] = useState<CreateClientPlanRequest>({
    name: "",
    description: "",
    limits: {
      voice_agents: 1,
      phone_numbers: 1,
      knowledge_bases: 1,
      functions: 5,
      files: 10,
      monthly_minutes: 100,
    },
    addon_credit_pricing: {
      price_per_minute: 150, // $1.50 per minute in cents
      currency: "usd",
      description: "Addon Credit Purchase",
    },
    prices: [
      {
        interval: "month",
        amount: 2500, // $25.00
      },
    ],
    trial_days: 0,
  });
  const [pricePerMinuteInput, setPricePerMinuteInput] = useState(
    (formData.addon_credit_pricing.price_per_minute / 100).toFixed(2) || 1.5
  );

  const handleInputChange = (field: string, value: string | number) => {
    if (field.startsWith("limits.")) {
      const limitKey = field.split(".")[1] as keyof typeof formData.limits;
      setFormData((prev) => ({
        ...prev,
        limits: {
          ...prev.limits,
          [limitKey]: Number(value),
        },
      }));
    } else if (field.startsWith("addon_credit_pricing.")) {
      const pricingKey = field.split(
        "."
      )[1] as keyof typeof formData.addon_credit_pricing;
      setFormData((prev) => ({
        ...prev,
        addon_credit_pricing: {
          ...prev.addon_credit_pricing,
          [pricingKey]:
            pricingKey === "price_per_minute" ? Number(value) : value,
        },
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [field]: value,
      }));
    }
  };

  const handlePriceChange = (amount: number) => {
    setFormData((prev) => ({
      ...prev,
      prices: prev.prices.map((price) =>
        price.interval === "month"
          ? { ...price, amount: amount * 100 } // Convert to cents
          : price
      ),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      // Validate form
      if (!formData.name.trim()) {
        showError("Plan name is required");
        return;
      }

      if (!formData.description.trim()) {
        showError("Plan description is required");
        return;
      }

      // Ensure we have at least one price
      if (formData.prices.length === 0) {
        showError("At least one pricing option is required");
        return;
      }

      // Build limits with unlimited values (-1)
      const limits = {
        voice_agents: unlimitedLimits.voice_agents ? -1 : formData.limits.voice_agents,
        phone_numbers: unlimitedLimits.phone_numbers ? -1 : formData.limits.phone_numbers,
        knowledge_bases: unlimitedLimits.knowledge_bases ? -1 : formData.limits.knowledge_bases,
        functions: unlimitedLimits.functions ? -1 : formData.limits.functions,
        files: unlimitedLimits.files ? -1 : formData.limits.files,
        monthly_minutes: unlimitedLimits.monthly_minutes ? -1 : formData.limits.monthly_minutes,
      };

      const planData = {
        ...formData,
        limits,
        visibility: specificClients ? "specific" : "all",
        allowed_clients: specificClients ? selectedClients : [],
      };

      await createPlanMutation.mutateAsync(planData as any);
      success("Client plan created successfully");
      setOpen(false);
      resetForm();

      await refetch();
    } catch (err: any) {
      const errorMessage = handleApiError(err, "Failed to create client plan");
      showError(errorMessage);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      limits: {
        voice_agents: 1,
        phone_numbers: 1,
        knowledge_bases: 1,
        functions: 5,
        files: 10,
        monthly_minutes: 100,
      },
      addon_credit_pricing: {
        price_per_minute: 150,
        currency: "usd",
        description: "Addon Credit Purchase",
      },
      prices: [
        {
          interval: "month",
          amount: 2500,
        },
      ],
      trial_days: 0,
    });
    setPricePerMinuteInput("1.50");
    setBillingInterval("month");
    setUnlimitedLimits({
      voice_agents: false,
      phone_numbers: false,
      knowledge_bases: false,
      functions: false,
      files: false,
      monthly_minutes: false,
    });
    setSpecificClients(false);
    setSelectedClients([]);
    setSearchQuery("");
  };

  const toggleUnlimitedLimit = (key: keyof typeof unlimitedLimits) => {
    setUnlimitedLimits((prev) => ({ ...prev, [key]: !prev[key] }));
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

  const limitConfigs = [
    {
      key: "voice_agents" as const,
      label: "Voice Agents",
      icon: Users,
      description: "Number of voice agents clients can create",
      default: 1,
    },
    {
      key: "phone_numbers" as const,
      label: "Phone Numbers",
      icon: Phone,
      description: "Number of phone numbers clients can use",
      default: 1,
    },
    {
      key: "knowledge_bases" as const,
      label: "Knowledge Bases",
      icon: BookOpen,
      description: "Number of knowledge bases clients can create",
      default: 1,
    },
    {
      key: "functions" as const,
      label: "Functions",
      icon: Cog,
      description: "Number of custom functions clients can create",
      default: 5,
    },
    {
      key: "files" as const,
      label: "Files",
      icon: FileText,
      description: "Number of files clients can upload",
      default: 10,
    },
    {
      key: "monthly_minutes" as const,
      label: "Monthly Minutes",
      icon: CreditCard,
      description: "Monthly call minutes included in plan",
      default: 100,
    },
  ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            Create Client Plan
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <div>
              <Label htmlFor="name">Plan Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => handleInputChange("name", e.target.value)}
                placeholder="e.g., Basic Plan, Pro Plan"
                required
              />
            </div>

            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) =>
                  handleInputChange("description", e.target.value)
                }
                placeholder="Describe what this plan includes..."
                rows={3}
                required
              />
            </div>
          </div>

          {/* Limits Configuration */}
          <div className="space-y-4">
            <div>
              <Label className="text-base font-medium">Resource Limits</Label>
              <p className="text-sm text-gray-600 mb-4">
                Set limits for each resource type that clients can use
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {limitConfigs.map((config) => {
                const Icon = config.icon;
                const isUnlimited = unlimitedLimits[config.key];
                return (
                  <div key={config.key} className="space-y-2">
                    <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-primary-100 rounded-lg flex items-center justify-center">
                        <Icon className="h-4 w-4 text-primary-600" />
                      </div>
                      <Label
                        htmlFor={config.key}
                        className="text-sm font-medium"
                      >
                        {config.label}
                      </Label>
                    </div>
                      <div className="flex items-center gap-1">
                        <Infinity className="h-3 w-3 text-gray-400" />
                        <Switch
                          id={`unlimited_${config.key}`}
                          checked={isUnlimited}
                          onCheckedChange={() => toggleUnlimitedLimit(config.key)}
                        />
                      </div>
                    </div>
                    {!isUnlimited ? (
                    <Input
                      id={config.key}
                      type="number"
                      min="0"
                      value={formData.limits[config.key]}
                      onChange={(e) =>
                        handleInputChange(
                          `limits.${config.key}`,
                          e.target.value
                        )
                      }
                      placeholder={config.default.toString()}
                    />
                    ) : (
                      <div className="h-10 px-3 py-2 bg-primary-50 border border-primary-200 rounded-md flex items-center text-primary-700 text-sm font-medium">
                        <Infinity className="h-4 w-4 mr-2" />
                        Unlimited
                      </div>
                    )}
                    <p className="text-xs text-gray-500">
                      {config.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Addon Minutes Pricing */}
          <div className="space-y-4">
            <div>
              <Label className="text-base font-medium">
                Addon Minutes Pricing
              </Label>
              <p className="text-sm text-gray-600 mb-4">
                Set the price per minute for addon minutes that clients can
                purchase when they exceed their monthly plan limit
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="price-per-minute">Price per Minute ($)</Label>
              <Input
                id="price-per-minute"
                type="number"
                min="0"
                step="0.01"
                value={pricePerMinuteInput}
                onChange={(e) => {
                  setPricePerMinuteInput(e.target.value); // update local field
                  const parsed = parseFloat(e.target.value);
                  if (!isNaN(parsed)) {
                    handleInputChange(
                      "addon_credit_pricing.price_per_minute",
                      Math.round(parsed * 100)
                    );
                  }
                }}
                placeholder="1.50"
                required
              />

              <p className="text-xs text-gray-500">
                Enter the price in dollars (e.g., 1.50 for $1.50 per minute).
                This is the rate clients will pay for additional minutes beyond
                their monthly plan limit.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="credit-description">Description</Label>
              <Input
                id="credit-description"
                value={formData.addon_credit_pricing.description}
                onChange={(e) =>
                  handleInputChange(
                    "addon_credit_pricing.description",
                    e.target.value
                  )
                }
                placeholder="Addon Minutes Purchase"
              />
              <p className="text-xs text-gray-500">
                Description shown to clients when purchasing addon minutes
              </p>
            </div>
          </div>

          {/* Pricing Configuration */}
          <div className="space-y-4">
            <div>
              <Label className="text-base font-medium">Pricing</Label>
              <p className="text-sm text-gray-600 mb-4">
                Set pricing for your client plan
              </p>
            </div>

            {/* Monthly Pricing */}
            <div className="space-y-2">
              <Label htmlFor="monthly-price">Monthly Price ($)</Label>
              <Input
                id="monthly-price"
                type="number"
                min="0"
                step="0.01"
                value={
                  (formData.prices.find((p) => p.interval === "month")
                    ?.amount || 0) / 100
                }
                onChange={(e) =>
                  handlePriceChange(parseFloat(e.target.value) || 0)
                }
                placeholder="25.00"
                required
              />
            </div>
          </div>

          {/* Trial Days */}
          <div className="space-y-2">
            <Label htmlFor="trial-days">Free Trial Days</Label>
            <Input
              id="trial-days"
              type="number"
              min="0"
              max="30"
              value={formData.trial_days}
              onChange={(e) =>
                handleInputChange("trial_days", parseInt(e.target.value) || 0)
              }
              placeholder="0"
            />
            <p className="text-xs text-gray-500">
              Number of free trial days (0-30)
            </p>
          </div>

          {/* Plan Visibility */}
          <div className="space-y-3">
            <div>
              <Label className="text-base font-medium">Plan Visibility</Label>
              <p className="text-sm text-gray-600 mb-4">
                Control which clients can see and subscribe to this plan
              </p>
            </div>

            {/* Specific Clients Toggle */}
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
              <label
                htmlFor="specific_clients"
                className="text-sm font-medium text-gray-700 cursor-pointer flex items-center gap-2"
              >
                <Building2 className="h-4 w-4 text-primary-500" />
                Show only to specific clients
              </label>
              <Switch
                id="specific_clients"
                checked={specificClients}
                onCheckedChange={(checked) => {
                  setSpecificClients(checked);
                  if (!checked) {
                    setSelectedClients([]);
                  }
                }}
              />
            </div>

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

                {selectedClients.length > 0 && (
                  <p className="text-xs text-gray-500">
                    {selectedClients.length} client(s) selected
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={createPlanMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="gap-2 bg-primary-500 hover:bg-primary-600 text-on-primary"
              disabled={createPlanMutation.isPending}
            >
              {createPlanMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Create Plan
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
