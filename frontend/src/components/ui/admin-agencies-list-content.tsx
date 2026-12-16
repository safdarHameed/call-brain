"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  MoreVertical,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  Building2,
  CheckCircle,
  XCircle,
  Loader2,
  X,
  Power,
  PowerOff,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getAllAgencies,
  getAgencyClients,
  toggleAgencyStatus,
} from "@/services/api/admin";
import { Agency, Client } from "@/types/admin";
import { useToastContext } from "@/providers/ToastProvider";

export function AdminAgenciesListContent() {
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const agenciesPerPage = 10;
  const [clientsModalOpen, setClientsModalOpen] = useState(false);
  const [selectedAgency, setSelectedAgency] = useState<Agency | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [clientsError, setClientsError] = useState<string | null>(null);
  const [togglingAgencyId, setTogglingAgencyId] = useState<string | null>(null);
  const { success, error: showError } = useToastContext();

  useEffect(() => {
    fetchAgencies();
  }, []);

  const fetchAgencies = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAllAgencies();
      // Handle nested response: res.data.data.agencies
      const agencies = res.data?.data?.agencies || [];
      setAgencies(agencies);
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to fetch agencies");
    } finally {
      setLoading(false);
    }
  };

  const handleStatusFilter = (status: string) => {
    setStatusFilter(status);
    setCurrentPage(1);
  };

  // Filter agencies based on search query and status
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredAgencies = agencies.filter((agency) => {
    const email = (agency.email || "").toLowerCase();
    const usernameSource =
      agency.username ?? (agency.email ? agency.email.split("@")[0] : "");
    const username = usernameSource.toLowerCase();
    const matchesSearch =
      !normalizedQuery ||
      email.includes(normalizedQuery) ||
      username.includes(normalizedQuery);

    const matchesStatus =
      statusFilter === "" ||
      (statusFilter === "active" && agency.isActive) ||
      (statusFilter === "inactive" && !agency.isActive) ||
      (statusFilter === "connected" && agency.stripeConnected) ||
      (statusFilter === "disconnected" && !agency.stripeConnected);

    return matchesSearch && matchesStatus;
  });

  // Pagination
  const totalPages = Math.ceil(filteredAgencies.length / agenciesPerPage);
  const startIndex = (currentPage - 1) * agenciesPerPage;
  const endIndex = startIndex + agenciesPerPage;
  const currentAgencies = filteredAgencies.slice(startIndex, endIndex);

  const getInitials = (email: string) => {
    return email.charAt(0).toUpperCase();
  };

  const getStatusBadge = (agency: Agency) => {
    if (agency.isActive) {
      return (
        <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
          Active
        </Badge>
      );
    } else {
      return (
        <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100">
          Inactive
        </Badge>
      );
    }
  };

  const getStripeBadge = (agency: Agency) => {
    if (agency.stripeConnected) {
      return (
        <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">
          Stripe Connected
        </Badge>
      );
    } else {
      return (
        <Badge className="bg-orange-100 text-orange-800 hover:bg-orange-100">
          Setup Required
        </Badge>
      );
    }
  };

  const statusFilterLabels: Record<string, string> = {
    active: "Active only",
    inactive: "Inactive only",
    connected: "Stripe connected",
    disconnected: "Setup required",
  };

  const appliedFilters = [
    statusFilter && {
      label: `Status: ${statusFilterLabels[statusFilter] ?? statusFilter}`,
      onClear: () => handleStatusFilter(""),
    },
  ].filter(Boolean) as { label: string; onClear: () => void }[];

  const loadAgencyClients = async (agencyId: string) => {
    setClientsLoading(true);
    setClientsError(null);
    try {
      const res = await getAgencyClients(agencyId);
      const rawClients =
        (res as any)?.data?.clients ??
        (res as any)?.data?.data?.clients ??
        (res as any)?.clients ??
        [];
      const clientsData = Array.isArray(rawClients) ? rawClients : [];
      setClients(clientsData);
    } catch (err: any) {
      setClients([]);
      setClientsError(
        err?.response?.data?.error || "Failed to load agency clients"
      );
    } finally {
      setClientsLoading(false);
    }
  };

  const handleViewClients = (agency: Agency) => {
    setSelectedAgency(agency);
    setClientsModalOpen(true);
    void loadAgencyClients(agency.id);
  };

  const handleClientsModalChange = (open: boolean) => {
    setClientsModalOpen(open);
    if (!open) {
      setSelectedAgency(null);
      setClients([]);
      setClientsError(null);
      setClientsLoading(false);
    }
  };

  const handleToggleAgencyStatus = async (agency: Agency) => {
    if (togglingAgencyId) return; // Prevent multiple simultaneous toggles

    setTogglingAgencyId(agency.id);
    try {
      const response = await toggleAgencyStatus(agency.id);
      // Handle nested response: response.data.data or response.data
      const message =
        (response as any)?.data?.message ||
        (response as any)?.message ||
        `Agency ${agency.isActive ? "deactivated" : "activated"} successfully`;
      success(message);
      // Refresh agencies list
      await fetchAgencies();
    } catch (err: any) {
      const errorMessage =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        `Failed to ${agency.isActive ? "deactivate" : "activate"} agency`;
      showError(errorMessage);
    } finally {
      setTogglingAgencyId(null);
    }
  };

  // Shimmer loading component for agencies
  const ShimmerRow = () => (
    <tr className="animate-pulse">
      <td className="py-4 px-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gray-200 rounded-full"></div>
          <div>
            <div className="h-4 bg-gray-200 rounded w-32 mb-2"></div>
            <div className="h-3 bg-gray-200 rounded w-48"></div>
          </div>
        </div>
      </td>
      <td className="py-4 px-6">
        <div className="flex items-center gap-2">
          <div className="h-6 bg-gray-200 rounded-full w-16"></div>
          <div className="h-6 bg-gray-200 rounded-full w-24"></div>
        </div>
      </td>
      <td className="py-4 px-6">
        <div className="flex items-center gap-2">
          <div className="h-4 bg-gray-200 rounded w-6"></div>
          <div className="h-4 bg-gray-200 rounded w-12"></div>
        </div>
      </td>
      <td className="py-4 px-6">
        <div className="h-4 bg-gray-200 rounded w-24"></div>
      </td>
      <td className="py-4 px-6">
        <div className="w-8 h-8 bg-gray-200 rounded"></div>
      </td>
    </tr>
  );

  return (
    <div className="p-8 h-full overflow-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Agency management
        </h1>
        <p className="text-gray-600">
          Manage your partner agencies and their account configurations here.
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            placeholder="Search agencies"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 w-80"
          />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="gap-2">
              <Filter className="w-4 h-4" />
              Filters
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => handleStatusFilter("")}>
              All agencies
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleStatusFilter("active")}>
              Active only
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleStatusFilter("inactive")}>
              Inactive only
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleStatusFilter("connected")}>
              Stripe connected
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => handleStatusFilter("disconnected")}
            >
              Setup required
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {appliedFilters.map((filter) => (
          <Badge
            key={filter.label}
            className="flex items-center gap-1 bg-gray-100 text-gray-800 hover:bg-gray-100"
          >
            {filter.label}
            <button
              type="button"
              onClick={filter.onClear}
              className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full hover:bg-gray-200"
              aria-label={`Clear ${filter.label}`}
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        ))}
      </div>

      {/* Agency count */}
      <div className="mb-6">
        <p className="text-sm text-gray-600">
          All agencies{" "}
          <span className="ml-1 px-2 py-1 bg-gray-100 rounded text-xs">
            {loading ? "..." : filteredAgencies.length}
          </span>
        </p>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Agency name
                </th>
                <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Clients
                </th>
                <th className="text-left py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date added
                </th>
                <th className="w-12"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {loading ? (
                // Shimmer loading rows
                Array.from({ length: 5 }).map((_, index) => (
                  <ShimmerRow key={index} />
                ))
              ) : currentAgencies.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12">
                    <p className="text-gray-500">No agencies found.</p>
                  </td>
                </tr>
              ) : (
                currentAgencies.map((agency: Agency) => (
                  <tr key={agency.id} className="hover:bg-gray-50">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center">
                          <Building2 className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <div className="font-medium text-gray-900">
                            {agency.username || agency.email.split("@")[0]}
                          </div>
                          <div className="text-sm text-gray-500">
                            {agency.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        {getStatusBadge(agency)}
                        {getStripeBadge(agency)}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-900">
                          {agency.clientCount}
                        </span>
                        <span className="text-sm text-gray-500">clients</span>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-sm text-gray-900">
                        {new Date(agency.createdAt).toLocaleDateString(
                          "en-US",
                          {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          }
                        )}
                      </span>
                    </td>
                    <td className="py-4 px-6">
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
                            onClick={() => handleViewClients(agency)}
                          >
                            View clients
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className={
                              agency.isActive
                                ? "text-orange-600 hover:bg-orange-50"
                                : "text-green-600 hover:bg-green-50"
                            }
                            onClick={() => handleToggleAgencyStatus(agency)}
                            disabled={togglingAgencyId === agency.id}
                          >
                            {togglingAgencyId === agency.id ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                {agency.isActive
                                  ? "Deactivating..."
                                  : "Activating..."}
                              </>
                            ) : agency.isActive ? (
                              <>
                                <PowerOff className="h-4 w-4 mr-2" />
                                Deactivate Agency
                              </>
                            ) : (
                              <>
                                <Power className="h-4 w-4 mr-2" />
                                Activate Agency
                              </>
                            )}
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

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-between mt-6">
          <div className="flex items-center gap-2">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <Button
                key={page}
                variant={currentPage === page ? "default" : "outline"}
                size="sm"
                onClick={() => setCurrentPage(page)}
                className="w-8 h-8 p-0"
              >
                {page}
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setCurrentPage(Math.min(totalPages, currentPage + 1))
              }
              disabled={currentPage === totalPages}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-600 text-sm">{error}</p>
        </div>
      )}

      <Dialog open={clientsModalOpen} onOpenChange={handleClientsModalChange}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {selectedAgency
                ? `Clients for ${
                    selectedAgency.username || selectedAgency.email
                  }`
                : "Agency clients"}
            </DialogTitle>
            {selectedAgency?.email && (
              <DialogDescription>{selectedAgency.email}</DialogDescription>
            )}
          </DialogHeader>
          <div className="mt-4">
            {clientsLoading ? (
              <div className="flex items-center justify-center py-10 text-gray-600">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Loading clients...
              </div>
            ) : clientsError ? (
              <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-600">
                {clientsError}
              </div>
            ) : clients.length === 0 ? (
              <div className="rounded-md border border-gray-200 bg-gray-50 p-6 text-center text-sm text-gray-600">
                No clients found for this agency.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-md border border-gray-200">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                        Client
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                        Status
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                        Date added
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {clients.map((client) => (
                      <tr key={client.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="flex flex-col">
                            <span className="font-medium text-gray-900">
                              {client.username || client.email.split("@")[0]}
                            </span>
                            <span className="text-sm text-gray-500">
                              {client.email}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2 text-sm">
                            {client.isActive ? (
                              <>
                                <CheckCircle className="h-4 w-4 text-green-500" />
                                <span className="text-gray-700">Active</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="h-4 w-4 text-gray-400" />
                                <span className="text-gray-700">Inactive</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-700">
                          {new Date(client.createdAt).toLocaleDateString(
                            "en-US",
                            {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            }
                          )}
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
    </div>
  );
}
