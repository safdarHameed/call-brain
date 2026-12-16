"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  useAgencyClients,
  useCreateClient,
  useDeleteClient,
  useToggleClientStatus,
  useResendClientInvitation,
} from "@/hooks/api/useClients";
import { ChangeClientPasswordDialog } from "./ChangeClientPasswordDialog";
import { useAgencyStats } from "@/hooks/api/useAgencyStats";
import { useToastContext } from "@/providers/ToastProvider";
import {
  handleApiError,
  isGhlTokenExpiredError,
  isGhlNotInstalledError,
} from "@/utils/errorHandler";
import { AgencyClient } from "@/types/clients";
import { PlansSelectionDialog } from "@/components/plans/PlansSelectionDialog";
// Removed old branding system - using CSS variables now
import {
  Users,
  Plus,
  Search,
  Mail,
  Calendar,
  MoreVertical,
  Edit,
  Trash2,
  UserPlus,
  CheckCircle,
  AlertTriangle,
  Loader2,
  Copy,
  Download,
  Clock,
  Phone,
  Eye,
  Building2,
  Power,
  PowerOff,
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UpdateLocationIdDialog } from "./UpdateLocationIdDialog";
import { GhlLocationSelector } from "@/components/ghl/GhlLocationSelector";
import { useAgencyInfo } from "@/hooks/api/useAgents";
import { useAgencySettings } from "@/hooks/api/useAgencySettings";
import { ImportAgentsModal } from "./ImportAgentsModal";
import { useGhlInstalledLocations } from "@/hooks/api/useGhl";
import { VideoGuideButton } from "@/components/common/VideoGuideButton";

export function ClientsManagement() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: clientsData, isLoading } = useAgencyClients();
  const { data: agencyStatsData, isLoading: statsLoading } = useAgencyStats();
  const { data: settingsData, isLoading: isLoadingSettings } =
    useAgencySettings();
  const createClientMutation = useCreateClient();
  const deleteClientMutation = useDeleteClient();
  const toggleClientStatusMutation = useToggleClientStatus();
  const resendInvitationMutation = useResendClientInvitation();
  const { success, error: showError } = useToastContext();
  const { refetch: refetchGhlLocations } = useGhlInstalledLocations();
  // Removed old branding system - using CSS variables now

  // Handle GHL OAuth callback redirect
  useEffect(() => {
    const ghlInstallStatus = searchParams.get("ghl_install");
    const errorMessage = searchParams.get("error");

    if (ghlInstallStatus === "success") {
      // Remove query params from URL
      router.replace("/agency/clients", { scroll: false });
      // Show success message
      success("GoHighLevel app installed successfully! 🎉");
      // Refresh GHL locations data
      refetchGhlLocations();
    } else if (ghlInstallStatus === "error") {
      // Remove query params from URL
      router.replace("/agency/clients", { scroll: false });
      // Show error message
      const errorMsg = errorMessage
        ? decodeURIComponent(errorMessage)
        : "Failed to install GoHighLevel app";
      showError(errorMsg);
    }
  }, [searchParams, router, success, showError, refetchGhlLocations]);

  const [searchQuery, setSearchQuery] = useState("");
  const [newClientEmail, setNewClientEmail] = useState("");
  const [newClientPassword, setNewClientPassword] = useState("");
  const [newClientPasswordConfirm, setNewClientPasswordConfirm] = useState("");
  const [newClientLocationId, setNewClientLocationId] = useState(""); // Add locationId state
  const [newClientAgentProvider, setNewClientAgentProvider] = useState(""); // Add locationId state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [plansDialogOpen, setPlansDialogOpen] = useState(false);
  const [changePasswordDialogOpen, setChangePasswordDialogOpen] =
    useState(false);
  const [selectedClient, setSelectedClient] = useState<AgencyClient | null>(
    null
  );
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [clientToDelete, setClientToDelete] = useState<AgencyClient | null>(
    null
  );
  const [updateLocationIdDialogOpen, setUpdateLocationIdDialogOpen] =
    useState(false);
  const [clientToUpdate, setClientToUpdate] = useState<AgencyClient | null>(
    null
  );
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [clientForImport, setClientForImport] = useState<AgencyClient | null>(
    null
  );

  const handleAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !newClientEmail ||
      !newClientPassword ||
      !newClientLocationId ||
      !newClientAgentProvider
    ) {
      // Add locationId validation
      showError("All fields are required for client creation!");
      return;
    }
    if (newClientPassword !== newClientPasswordConfirm) {
      showError("Passwords do not match");
      return;
    }
    if (newClientPassword.length < 6) {
      // Match backend validation
      showError("Password must be at least 6 characters");
      return;
    }
    try {
      await createClientMutation.mutateAsync({
        email: newClientEmail,
        password: newClientPassword,
        locationId: newClientLocationId, // Include locationId in payload
        agentProvider: newClientAgentProvider,
      });
      success("Client added successfully");
      setNewClientEmail("");
      setNewClientPassword("");
      setNewClientPasswordConfirm("");
      setNewClientLocationId(""); // Reset locationId field
      setNewClientAgentProvider("");
      setAddModalOpen(false);
    } catch (err: any) {
      // Check if it's a GHL token expired error
      if (isGhlTokenExpiredError(err)) {
        showError(
          "Please Reinstall The App On Agency - Your GHL integration token has expired. Please reinstall the app to continue using GHL features."
        );
      }
      // Check if it's a GHL not installed error
      else if (isGhlNotInstalledError(err)) {
        showError(
          "GHL app not installed at company level. Please install the app first to create clients with GHL locations."
        );
      } else {
        const errorMessage = handleApiError(err, "Failed to add client");
        showError(errorMessage);
      }
    }
  };

  const handleButtonClick = () => {
    if (isClientLimitReached) {
      setPlansDialogOpen(true);
    } else {
      setAddModalOpen(true);
    }
  };

  const handleChangePassword = (client: AgencyClient) => {
    setSelectedClient(client);
    setChangePasswordDialogOpen(true);
  };

  const handleDeleteClient = (client: AgencyClient) => {
    setClientToDelete(client);
    setDeleteDialogOpen(true);
  };

  const handleUpdateLocationId = (client: AgencyClient) => {
    setClientToUpdate(client);
    setUpdateLocationIdDialogOpen(true);
  };

  const handleImportAgents = (client: AgencyClient) => {
    setClientForImport(client);
    setImportModalOpen(true);
  };

  const handleToggleClientStatus = async (client: AgencyClient) => {
    try {
      await toggleClientStatusMutation.mutateAsync(client.id);
      success(
        `Client ${client.isActive ? "deactivated" : "activated"} successfully`
      );
    } catch (err: any) {
      const errorMessage =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        `Failed to ${client.isActive ? "deactivate" : "activate"} client`;
      showError(errorMessage);
    }
  };

  const handleSendInvitationEmail = async (client: AgencyClient) => {
    try {
      await resendInvitationMutation.mutateAsync(client.id);
      success(`Invitation email sent successfully to ${client.email}`);
    } catch (err: any) {
      const errorMessage =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        "Failed to send invitation email";
      showError(errorMessage);
    }
  };

  const confirmDeleteClient = async () => {
    if (!clientToDelete) return;

    try {
      await deleteClientMutation.mutateAsync(clientToDelete.id);
      success("Client deleted successfully");
      setDeleteDialogOpen(false);
      setClientToDelete(null);
    } catch (err: any) {
      // Handle the nested error structure from the API
      const errorMessage =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        "Failed to delete client";
      showError(errorMessage);
    }
  };

  // Filtered clients (search only for now)
  const clients = clientsData?.data?.clients || [];
  const filteredClients = clients.filter((client) =>
    client.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Agency stats for limit checking
  const agencyStats = agencyStatsData?.data;
  const currentClientCount = agencyStats?.clientCount || 0;
  const maxClients = agencyStats?.maxClients || 0;
  const isClientLimitReached = currentClientCount >= maxClients;

  const getStatusBadge = (client: AgencyClient) => {
    if (!client.isActive) {
      return (
        <Badge
          variant="secondary"
          className="bg-gray-100 text-gray-600 hover:bg-gray-100"
        >
          Inactive
        </Badge>
      );
    }
    if (client.hasConfiguredTwilio) {
      return (
        <Badge className="bg-primary-100 text-primary-700 border-primary-200 hover:bg-primary-100">
          Active
        </Badge>
      );
    }
    return (
      <Badge className="bg-yellow-100 text-yellow-700 border-yellow-200 hover:bg-yellow-100">
        Setup Pending
      </Badge>
    );
  };

  const getSubscriptionStatusBadge = (client: AgencyClient) => {
    const { subscription } = client;

    if (subscription.status === "no_subscription") {
      return (
        <Badge className="bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-100">
          No Plan
        </Badge>
      );
    }

    if (subscription.status === "active") {
      return (
        <Badge className="bg-green-100 text-green-700 border-green-200 hover:bg-green-100">
          {subscription.planName}
        </Badge>
      );
    }

    if (subscription.status === "trialing") {
      return (
        <Badge className="bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-100">
          Trial - {subscription.planName}
        </Badge>
      );
    }

    if (subscription.status === "past_due") {
      return (
        <Badge className="bg-red-100 text-red-700 border-red-200 hover:bg-red-100">
          Past Due
        </Badge>
      );
    }

    if (subscription.status === "canceled") {
      return (
        <Badge className="bg-orange-100 text-orange-700 border-orange-200 hover:bg-orange-100">
          Canceled
        </Badge>
      );
    }

    return (
      <Badge className="bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-100">
        {subscription.status}
      </Badge>
    );
  };

  if (isLoading || statsLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-primary-500" />
          <span className="text-lg text-primary-500">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            User management
          </h1>
          <p className="text-gray-600">
            Manage your team members and their account permissions here.
          </p>
          <div className="mt-2">
            <VideoGuideButton guideTitle="How to add clients" variant="outline" label="How to Add Clients" />
          </div>
        </div>
        {isClientLimitReached ? (
          <Button
            className="flex items-center gap-2 text-on-primary border-0 shadow-sm bg-primary-500 hover:bg-primary-600"
            title="Client limit reached. Upgrade your plan to add more clients."
            onClick={handleButtonClick}
          >
            <UserPlus className="h-4 w-4" />
            Upgrade Plan
          </Button>
        ) : (
          <Dialog open={addModalOpen} onOpenChange={setAddModalOpen}>
            <DialogTrigger asChild>
              <Button
                className="flex items-center gap-2 text-on-primary border-0 shadow-sm bg-primary-500 hover:bg-primary-600"
                title="Add a new client"
                onClick={handleButtonClick}
              >
                <UserPlus className="h-4 w-4" />
                Add New Client
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Client</DialogTitle>
              </DialogHeader>
              <form className="space-y-4" onSubmit={handleAddClient}>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Client Email
                  </label>
                  <Input
                    type="email"
                    value={newClientEmail}
                    onChange={(e) => setNewClientEmail(e.target.value)}
                    placeholder="client@example.com"
                    required
                  />
                </div>
                <GhlLocationSelector
                  value={newClientLocationId}
                  onValueChange={setNewClientLocationId}
                  placeholder="Select GHL Location"
                  className="w-full"
                  excludedLocationIds={
                    clientsData?.data?.clients
                      ?.map((client) => client.locationId)
                      .filter((id): id is string => !!id) || []
                  }
                />
                <Select
                  value={newClientAgentProvider}
                  onValueChange={setNewClientAgentProvider}
                  disabled={isLoadingSettings}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue
                      placeholder={
                        isLoadingSettings
                          ? "Loading configured Agent providers..."
                          : "Select Agent Provider"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {!settingsData?.data.hasRetellKey &&
                    !settingsData?.data.hasVapiKey &&
                    !isLoadingSettings ? (
                      <div className="p-4 text-center text-sm text-gray-500">
                        No Agent Providers configured. Please configure the at
                        least one agent provider first.
                      </div>
                    ) : (
                      <>
                        {settingsData?.data.hasVapiKey && (
                          <SelectItem key="vapi-agent" value="vapi">
                            <div className="flex items-center space-x-2 w-full">
                              <Building2 className="h-4 w-4 text-blue-500" />
                              <div className="flex flex-col flex-1">
                                <span className="font-medium">Vapi AI</span>
                              </div>
                            </div>
                          </SelectItem>
                        )}
                        {settingsData?.data.hasRetellKey && (
                          <SelectItem key="retell-agent" value="retell">
                            <div className="flex items-center space-x-2 w-full">
                              <Building2 className="h-4 w-4 text-blue-500" />
                              <div className="flex flex-col flex-1">
                                <span className="font-medium">Retell AI</span>
                              </div>
                            </div>
                          </SelectItem>
                        )}
                      </>
                    )}
                  </SelectContent>
                </Select>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Password
                  </label>
                  <Input
                    type="password"
                    value={newClientPassword}
                    onChange={(e) => setNewClientPassword(e.target.value)}
                    placeholder="Password"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Confirm Password
                  </label>
                  <Input
                    type="password"
                    value={newClientPasswordConfirm}
                    onChange={(e) =>
                      setNewClientPasswordConfirm(e.target.value)
                    }
                    placeholder="Confirm Password"
                    required
                  />
                </div>
                <div className="flex gap-2 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setAddModalOpen(false)}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={createClientMutation.isPending}
                    className="flex-1 bg-primary-500 hover:bg-primary-600 text-on-primary"
                  >
                    {createClientMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Adding...
                      </>
                    ) : (
                      "Add Client"
                    )}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Search */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            className="pl-10"
            placeholder="Search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Results count */}
      <div className="text-sm text-gray-600">
        All users {filteredClients.length}
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-primary-50">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-primary-600">
                  USER NAME
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-primary-600">
                  ACCESS
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-primary-600">
                  SUBSCRIPTION
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-primary-600">
                  AGENT PROVIDER
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-primary-600">
                  GHL LOCATION ID
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-primary-600">
                  DATE ADDED
                </th>
                <th className="px-6 py-4 text-right text-xs font-medium uppercase tracking-wider text-primary-600">
                  {/* Actions column */}
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Users className="h-12 w-12 text-gray-300" />
                      <p className="text-gray-500">No clients found</p>
                      <p className="text-sm text-gray-400">
                        Get started by adding your first client
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredClients.map((client) => (
                  <tr
                    key={client.id}
                    className="transition-colors cursor-pointer hover:bg-primary-50"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full flex items-center justify-center bg-primary-100">
                          <span className="text-sm font-medium text-primary-700">
                            {client.email.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {client.email.split("@")[0]}
                          </div>
                          <div className="text-sm text-gray-500">
                            {client.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-wrap gap-1">
                        {getStatusBadge(client)}
                        {client.hasConfiguredTwilio && (
                          <Badge className="bg-primary-50 text-primary-600 border-primary-200 hover:bg-primary-50">
                            Twilio
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getSubscriptionStatusBadge(client)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Badge className="bg-green-50 text-green-700 border-green-200 hover:bg-green-50">
                          {client.agentProvider}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {client.locationId ? (
                          <Badge className="bg-green-50 text-green-700 border-green-200 hover:bg-green-50">
                            {client.locationId}
                          </Badge>
                        ) : (
                          <Badge className="bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-50">
                            Not Set
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {format(new Date(client.joinedAt), "MMM dd, yyyy")}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            className="hover:bg-primary-50"
                            onClick={() => handleImportAgents(client)}
                          >
                            <Download className="h-4 w-4 mr-2" />
                            Import Agents
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="hover:bg-primary-50"
                            onClick={() => handleChangePassword(client)}
                          >
                            <Eye className="h-4 w-4 mr-2" />
                            Change Password
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="hover:bg-primary-50"
                            onClick={() => handleSendInvitationEmail(client)}
                            disabled={resendInvitationMutation.isPending}
                          >
                            {resendInvitationMutation.isPending ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Sending...
                              </>
                            ) : (
                              <>
                                <Mail className="h-4 w-4 mr-2" />
                                Send Email
                              </>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="hover:bg-primary-50"
                            onClick={() => handleUpdateLocationId(client)}
                          >
                            <Edit className="h-4 w-4 mr-2" />
                            Update Location ID
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className={
                              client.isActive
                                ? "text-orange-600 hover:bg-orange-50"
                                : "text-green-600 hover:bg-green-50"
                            }
                            onClick={() => handleToggleClientStatus(client)}
                            disabled={toggleClientStatusMutation.isPending}
                          >
                            {client.isActive ? (
                              <>
                                <PowerOff className="h-4 w-4 mr-2" />
                                Deactivate Client
                              </>
                            ) : (
                              <>
                                <Power className="h-4 w-4 mr-2" />
                                Activate Client
                              </>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-red-600 hover:bg-red-50"
                            onClick={() => handleDeleteClient(client)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete Client
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Plans Selection Dialog */}
      <PlansSelectionDialog
        open={plansDialogOpen}
        onOpenChange={setPlansDialogOpen}
      />

      {/* Change Client Password Dialog */}
      <ChangeClientPasswordDialog
        open={changePasswordDialogOpen}
        onOpenChange={setChangePasswordDialogOpen}
        client={selectedClient}
      />

      {/* Delete Client Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-red-600">Delete Client</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Are you sure you want to delete{" "}
              <span className="font-medium text-gray-900">
                {clientToDelete?.email}
              </span>
              ? This action cannot be undone.
            </p>
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-sm text-red-700">
                <strong>Warning:</strong> This will permanently delete from our
                records:
              </p>
              <ul className="text-sm text-red-600 mt-2 space-y-1">
                <li>• All client data and settings</li>
                <li>• All agents, functions, and knowledge bases</li>
                <li>• All phone numbers and files</li>
                <li>• All usage records and subscriptions</li>
              </ul>
              <p className="text-xs text-red-500 mt-2">
                <em>
                  Note: External provider resources (Twilio phone numbers, etc.)
                  may need to be managed separately.
                </em>
              </p>
            </div>
            <div className="flex justify-end space-x-3">
              <Button
                variant="outline"
                onClick={() => setDeleteDialogOpen(false)}
                disabled={deleteClientMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={confirmDeleteClient}
                disabled={deleteClientMutation.isPending}
              >
                {deleteClientMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  "Delete Client"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Update Location ID Dialog */}
      <UpdateLocationIdDialog
        open={updateLocationIdDialogOpen}
        onOpenChange={setUpdateLocationIdDialogOpen}
        client={clientToUpdate}
      />

      {/* Import Agents Modal */}
      <ImportAgentsModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        clientId={clientForImport?.id || null}
        clientName={clientForImport?.email || null}
        onSuccess={() => {
          // Optionally refresh clients or show success message
          // The modal handles its own success toast
        }}
      />
    </div>
  );
}
