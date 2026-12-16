"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useRegisteredPhoneNumbers,
  useOwnedPhoneNumbers,
  useAssignToAgent,
  useUnassignFromAgent,
  useUpdatePhoneNumber,
  useDeletePhoneNumber,
} from "@/hooks/api/usePhoneNumbers";
import { useAgents } from "@/hooks/api/useAgents";
import { useToastContext } from "@/providers/ToastProvider";
import { handleApiError, getErrorMessage } from "@/utils/errorHandler";
import { RegisteredPhoneNumber, OwnedPhoneNumber } from "@/types/phoneNumbers";
import { Agent } from "@/types/agents";
import {
  Phone,
  Users,
  Settings,
  Trash2,
  Loader2,
  CheckCircle,
  AlertTriangle,
  Plus,
  Link as LinkIcon,
  Unlink,
  ShoppingCart,
  PlusCircle,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDistanceToNow } from "date-fns";
import { Input } from "@/components/ui/input";
import { RegisterPhoneNumberDialog } from "@/components/phone-numbers/RegisterPhoneNumberDialog";
import { BrowseNumbersDialog } from "@/components/phone-numbers/BrowseNumbersDialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
// Helper function to get country flag emoji from country code
const getCountryFlag = (countryCode: string): string => {
  // Convert country code to flag emoji
  // Each flag is made of two regional indicator symbols
  const codePoints = countryCode
    .toUpperCase()
    .split('')
    .map(char => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
};
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Search, X } from "lucide-react";

interface PhoneNumbersListProps {
  onRegisterNumber: () => void;
  onBrowseNumbers: () => void;
}

// Common countries list with ISO codes and dialing codes
const COUNTRIES = [
  { code: "US", name: "United States", dialCode: "+1" },
  { code: "CA", name: "Canada", dialCode: "+1" },
  { code: "GB", name: "United Kingdom", dialCode: "+44" },
  { code: "AU", name: "Australia", dialCode: "+61" },
  { code: "DE", name: "Germany", dialCode: "+49" },
  { code: "FR", name: "France", dialCode: "+33" },
  { code: "IT", name: "Italy", dialCode: "+39" },
  { code: "ES", name: "Spain", dialCode: "+34" },
  { code: "NL", name: "Netherlands", dialCode: "+31" },
  { code: "BE", name: "Belgium", dialCode: "+32" },
  { code: "CH", name: "Switzerland", dialCode: "+41" },
  { code: "AT", name: "Austria", dialCode: "+43" },
  { code: "SE", name: "Sweden", dialCode: "+46" },
  { code: "NO", name: "Norway", dialCode: "+47" },
  { code: "DK", name: "Denmark", dialCode: "+45" },
  { code: "FI", name: "Finland", dialCode: "+358" },
  { code: "PL", name: "Poland", dialCode: "+48" },
  { code: "IE", name: "Ireland", dialCode: "+353" },
  { code: "PT", name: "Portugal", dialCode: "+351" },
  { code: "GR", name: "Greece", dialCode: "+30" },
  { code: "NZ", name: "New Zealand", dialCode: "+64" },
  { code: "JP", name: "Japan", dialCode: "+81" },
  { code: "KR", name: "South Korea", dialCode: "+82" },
  { code: "CN", name: "China", dialCode: "+86" },
  { code: "IN", name: "India", dialCode: "+91" },
  { code: "BR", name: "Brazil", dialCode: "+55" },
  { code: "MX", name: "Mexico", dialCode: "+52" },
  { code: "AR", name: "Argentina", dialCode: "+54" },
  { code: "CL", name: "Chile", dialCode: "+56" },
  { code: "CO", name: "Colombia", dialCode: "+57" },
  { code: "PE", name: "Peru", dialCode: "+51" },
  { code: "ZA", name: "South Africa", dialCode: "+27" },
  { code: "AE", name: "United Arab Emirates", dialCode: "+971" },
  { code: "SA", name: "Saudi Arabia", dialCode: "+966" },
  { code: "IL", name: "Israel", dialCode: "+972" },
  { code: "TR", name: "Turkey", dialCode: "+90" },
  { code: "RU", name: "Russia", dialCode: "+7" },
  { code: "SG", name: "Singapore", dialCode: "+65" },
  { code: "MY", name: "Malaysia", dialCode: "+60" },
  { code: "TH", name: "Thailand", dialCode: "+66" },
  { code: "PH", name: "Philippines", dialCode: "+63" },
  { code: "ID", name: "Indonesia", dialCode: "+62" },
  { code: "VN", name: "Vietnam", dialCode: "+84" },
  { code: "AF", name: "Afghanistan", dialCode: "+93" },
  { code: "AL", name: "Albania", dialCode: "+355" },
  { code: "DZ", name: "Algeria", dialCode: "+213" },
];

// Helper function to safely format dates
const formatDateSafely = (dateString: string | undefined | null): string => {
  if (!dateString) return "recently";
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "recently";
    return formatDistanceToNow(date, { addSuffix: true });
  } catch {
    return "recently";
  }
};

export function PhoneNumbersList({
  onRegisterNumber,
  onBrowseNumbers,
}: PhoneNumbersListProps) {
  const { data: registeredData, isLoading: registeredLoading } =
    useRegisteredPhoneNumbers();
  const { data: ownedData, isLoading: ownedLoading } = useOwnedPhoneNumbers();
  const { data: agentsData } = useAgents();
  const assignToAgentMutation = useAssignToAgent();
  const unassignFromAgentMutation = useUnassignFromAgent();
  const updatePhoneNumberMutation = useUpdatePhoneNumber();
  const deletePhoneNumberMutation = useDeletePhoneNumber();
  const { success, error: showError } = useToastContext();

  const [assigningPhoneId, setAssigningPhoneId] = useState<string | null>(null);
  const [unassigningPhoneId, setUnassigningPhoneId] = useState<string | null>(
    null
  );
  const [deletingPhoneId, setDeletingPhoneId] = useState<string | null>(null);
  const [registerDialogOpen, setRegisterDialogOpen] = useState(false);
  const [browseDialogOpen, setBrowseDialogOpen] = useState(false);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [assignTargetPhone, setAssignTargetPhone] =
    useState<RegisteredPhoneNumber | null>(null);
  const [selectedInboundAgentId, setSelectedInboundAgentId] = useState<
    string | null
  >(null);
  const [selectedOutboundAgentId, setSelectedOutboundAgentId] = useState<
    string | null
  >(null);
  const [selectedInboundCountries, setSelectedInboundCountries] = useState<
    string[]
  >([]);
  const [selectedOutboundCountries, setSelectedOutboundCountries] = useState<
    string[]
  >([]);
  const [inboundCountrySearch, setInboundCountrySearch] = useState("");
  const [outboundCountrySearch, setOutboundCountrySearch] = useState("");
  const [inboundPopoverOpen, setInboundPopoverOpen] = useState(false);
  const [outboundPopoverOpen, setOutboundPopoverOpen] = useState(false);
  const [unassignDialogOpen, setUnassignDialogOpen] = useState(false);
  const [unassignTargetPhone, setUnassignTargetPhone] =
    useState<RegisteredPhoneNumber | null>(null);

  const registeredNumbers = registeredData?.data?.phoneNumbers || [];
  const ownedNumbers = ownedData?.data?.phoneNumbers || [];
  const agents = agentsData?.data?.agents || [];
  
  // Debug: Log phone number data to see what we're receiving
  if (registeredNumbers.length > 0) {
    console.log('[Frontend] Phone numbers data:', registeredNumbers.map(p => ({
      phoneNumber: p.phoneNumber,
      provider: p.provider,
      inboundAgentName: p.inboundAgentName,
      outboundAgentName: p.outboundAgentName,
      assignedTo: p.assignedTo,
      isAssigned: p.isAssigned
    })));
  }
  const [searchTerm, setSearchTerm] = useState("");

  // Get unregistered owned numbers
  const unregisteredNumbers = ownedNumbers.filter(
    (owned) =>
      !registeredNumbers.some(
        (registered) => registered.phoneNumberSid === owned.phoneNumberSid
      )
  );
  const filteredRegisteredNumbers = registeredNumbers.filter((phoneNumber) => {
    if (!searchTerm) return true;

    // Search in phone number and friendly name
    const searchLower = searchTerm.toLowerCase();
    const phoneNumberMatch = phoneNumber.phoneNumber
      ?.toLowerCase()
      .includes(searchLower);
    const friendlyNameMatch = phoneNumber.friendlyName
      ?.toLowerCase()
      .includes(searchLower);

    return phoneNumberMatch || friendlyNameMatch;
  });

  // Check if any phone number uses Retell (which supports separate inbound/outbound)
  const hasRetellNumbers = filteredRegisteredNumbers.some(
    (phoneNumber) => phoneNumber.provider === "retell"
  );

  const handleAssignToAgent = async (
    phoneNumber: RegisteredPhoneNumber,
    inboundAgentId: string | null,
    outboundAgentId: string | null,
    inboundCountries: string[] = [],
    outboundCountries: string[] = []
  ): Promise<boolean> => {
    try {
      setAssigningPhoneId(phoneNumber.id);
      
      // Validate: Check if phone number is already assigned to different agent(s)
      if (phoneNumber.isAssigned) {
        if (phoneNumber.provider === "vapi") {
          // For VAPI: Check if assigned to different agent
          const currentAgentId = phoneNumber.assignedAgentId || phoneNumber.inboundAgentId;
          const agentToAssign = inboundAgentId || outboundAgentId;
          
          if (currentAgentId && agentToAssign && currentAgentId !== agentToAssign) {
            const currentAgent = agents.find(a => (a.id || a._id) === currentAgentId);
            const errorMessage = `Phone number is already assigned to agent "${currentAgent?.name || currentAgentId}". Please unassign it first before assigning to a different agent.`;
            showError(errorMessage);
            toast.error(errorMessage);
            return false;
          }
        } else if (phoneNumber.provider === "retell") {
          // For Retell: Check if inbound/outbound is assigned to different agents
          if (inboundAgentId && phoneNumber.inboundAgentId && phoneNumber.inboundAgentId !== inboundAgentId) {
            const currentInboundAgent = agents.find(a => (a.id || a._id) === phoneNumber.inboundAgentId);
            const errorMessage = `Phone number is already assigned to inbound agent "${currentInboundAgent?.name || phoneNumber.inboundAgentName || phoneNumber.inboundAgentId}". Please unassign it first before assigning to a different agent.`;
            showError(errorMessage);
            toast.error(errorMessage);
            return false;
          }
          
          if (outboundAgentId && phoneNumber.outboundAgentId && phoneNumber.outboundAgentId !== outboundAgentId) {
            const currentOutboundAgent = agents.find(a => (a.id || a._id) === phoneNumber.outboundAgentId);
            const errorMessage = `Phone number is already assigned to outbound agent "${currentOutboundAgent?.name || phoneNumber.outboundAgentName || phoneNumber.outboundAgentId}". Please unassign it first before assigning to a different agent.`;
            showError(errorMessage);
            toast.error(errorMessage);
            return false;
          }
        }
      }
      
      // For VAPI: Check if the agent is already assigned to another phone number
      if (phoneNumber.provider === "vapi") {
        const agentToAssign = inboundAgentId || outboundAgentId;
        if (agentToAssign) {
          // Find if this agent is already assigned to a different phone number
          const existingPhoneNumber = registeredNumbers.find((pn) => {
            if (pn.id === phoneNumber.id) return false; // Skip current phone number
            if (pn.provider !== "vapi") return false; // Only check VAPI numbers
            if (!pn.isAssigned) return false; // Only check assigned numbers
            const assignedAgentId = pn.assignedAgentId || pn.inboundAgentId;
            return assignedAgentId === agentToAssign;
          });
          
          if (existingPhoneNumber) {
            const agent = agents.find(a => (a.id || a._id) === agentToAssign);
            const errorMessage = `Agent "${agent?.name || agentToAssign}" is already assigned to phone number "${existingPhoneNumber.phoneNumber}". For VAPI, each agent can only be assigned to one phone number at a time. Please unassign it from the other number first.`;
            showError(errorMessage);
            toast.error(errorMessage);
            return false;
          }
        }
      }
      
      // For Retell: Check if the inbound agent is already assigned as inbound to another phone number
      if (phoneNumber.provider === "retell" && inboundAgentId) {
        const existingInboundPhoneNumber = registeredNumbers.find((pn) => {
          if (pn.id === phoneNumber.id) return false; // Skip current phone number
          if (pn.provider !== "retell") return false; // Only check Retell numbers
          if (!pn.isAssigned) return false; // Only check assigned numbers
          return pn.inboundAgentId === inboundAgentId;
        });
        
        if (existingInboundPhoneNumber) {
          const agent = agents.find(a => (a.id || a._id) === inboundAgentId);
          const errorMessage = `Agent "${agent?.name || inboundAgentId}" is already assigned as inbound agent to phone number "${existingInboundPhoneNumber.phoneNumber}". For Retell, each agent can only be assigned as inbound to one phone number at a time. Please unassign it from the other number first.`;
          showError(errorMessage);
          toast.error(errorMessage);
          return false;
        }
      }
      
      // For Retell: Check if the outbound agent is already assigned as outbound to another phone number
      if (phoneNumber.provider === "retell" && outboundAgentId) {
        const existingOutboundPhoneNumber = registeredNumbers.find((pn) => {
          if (pn.id === phoneNumber.id) return false; // Skip current phone number
          if (pn.provider !== "retell") return false; // Only check Retell numbers
          if (!pn.isAssigned) return false; // Only check assigned numbers
          return pn.outboundAgentId === outboundAgentId;
        });
        
        if (existingOutboundPhoneNumber) {
          const agent = agents.find(a => (a.id || a._id) === outboundAgentId);
          const errorMessage = `Agent "${agent?.name || outboundAgentId}" is already assigned as outbound agent to phone number "${existingOutboundPhoneNumber.phoneNumber}". For Retell, each agent can only be assigned as outbound to one phone number at a time. Please unassign it from the other number first.`;
          showError(errorMessage);
          toast.error(errorMessage);
          return false;
        }
      }
      
      // Debug logging
      console.log('[Frontend] handleAssignToAgent called with:', {
        phoneNumber: phoneNumber.phoneNumber,
        inboundAgentId,
        outboundAgentId,
        inboundCountries,
        outboundCountries,
        isAssigned: phoneNumber.isAssigned
      });
      
      // Use PATCH for updates if already assigned, POST for new assignments
      const isUpdate = phoneNumber.isAssigned;
      
      if (isUpdate) {
        // Use PATCH endpoint for updates
        const updatePayload: any = {};
        
        // ALWAYS explicitly set both agent IDs for PATCH endpoint
        // This ensures both inbound and outbound agents are properly set
        // null means disable that direction, string means assign that agent
        // We always send both to ensure they're both updated correctly
        updatePayload.inboundAgentId = inboundAgentId !== undefined ? inboundAgentId : null;
        updatePayload.outboundAgentId = outboundAgentId !== undefined ? outboundAgentId : null;
        
        // ALWAYS include country restrictions - send empty array if none selected (backend will convert to null)
        // This ensures country restrictions are always sent to Retell when updating
        updatePayload.inboundAllowedCountries = inboundCountries.length > 0 ? inboundCountries : [];
        updatePayload.outboundAllowedCountries = outboundCountries.length > 0 ? outboundCountries : [];
        
        console.log('[Frontend] PATCH update payload:', JSON.stringify(updatePayload, null, 2));

        await updatePhoneNumberMutation.mutateAsync({
        phoneNumberSid: phoneNumber.phoneNumberSid,
          data: updatePayload,
        });
      } else {
        // Use POST endpoint for new assignments
        const payload: any = {
          phoneNumberSid: phoneNumber.phoneNumberSid,
        };

        // ALWAYS send both inboundAgentId and outboundAgentId explicitly
        // This ensures the backend can properly handle separate inbound/outbound agents
        // When both are the same, we still send both (backend will handle it correctly)
        // null means disable that direction, string means assign that agent
        payload.inboundAgentId = inboundAgentId !== undefined ? inboundAgentId : null;
        payload.outboundAgentId = outboundAgentId !== undefined ? outboundAgentId : null;
        
        // Also send agentId for backward compatibility if both are the same
        // But the backend will prioritize inboundAgentId/outboundAgentId
        if (inboundAgentId && outboundAgentId && inboundAgentId === outboundAgentId) {
          payload.agentId = inboundAgentId;
        }
        
        console.log('[Frontend] POST assignment payload:', JSON.stringify(payload, null, 2));

        // Add country restrictions - send empty array if none selected (backend will convert to null)
        payload.inboundAllowedCountries = inboundCountries.length > 0 ? inboundCountries : [];
        payload.outboundAllowedCountries = outboundCountries.length > 0 ? outboundCountries : [];

        await assignToAgentMutation.mutateAsync(payload);
      }

      const inboundAgent = inboundAgentId ? agents.find((a) => a.id === inboundAgentId) : null;
      const outboundAgent = outboundAgentId ? agents.find((a) => a.id === outboundAgentId) : null;
      
      let message = "Phone number assigned";
      if (inboundAgentId && outboundAgentId) {
        if (inboundAgentId === outboundAgentId) {
          message = `Phone number assigned to agent "${inboundAgent?.name || inboundAgentId}"`;
        } else {
          message = `Phone number assigned - Inbound: "${inboundAgent?.name || inboundAgentId}", Outbound: "${outboundAgent?.name || outboundAgentId}"`;
        }
      } else if (inboundAgentId) {
        message = `Phone number assigned - Inbound: "${inboundAgent?.name || inboundAgentId}"`;
      } else if (outboundAgentId) {
        message = `Phone number assigned - Outbound: "${outboundAgent?.name || outboundAgentId}"`;
      }
      
      success(message);
      toast.success(message);
      return true; // Success
    } catch (err: any) {
      const errorMessage = handleApiError(err, "Failed to assign phone number");
      showError(errorMessage);
      toast.error(errorMessage);
      return false; // Error
    } finally {
      setAssigningPhoneId(null);
    }
  };

  const handleUnassignFromAgent = async (
    phoneNumber: RegisteredPhoneNumber
  ): Promise<boolean> => {
    try {
      setUnassigningPhoneId(phoneNumber.id);
      await unassignFromAgentMutation.mutateAsync({
        phoneNumberSid: phoneNumber.phoneNumberSid,
      });
      success(`Phone number unassigned from agent`);
      toast.success("Agent unassigned successfully");
      return true; // Success
    } catch (err: any) {
      const errorMessage = handleApiError(
        err,
        "Failed to unassign phone number"
      );
      showError(errorMessage);
      toast.error(errorMessage);
      return false; // Error
    } finally {
      setUnassigningPhoneId(null);
    }
  };

  const handleDeletePhoneNumber = async (
    phoneNumber: RegisteredPhoneNumber
  ) => {
    if (
      window.confirm(
        `Are you sure you want to delete phone number ${phoneNumber.friendlyName}? This action cannot be undone.`
      )
    ) {
      try {
        setDeletingPhoneId(phoneNumber._id);
        await deletePhoneNumberMutation.mutateAsync(phoneNumber._id);
        success(
          `Phone number ${phoneNumber.friendlyName} deleted successfully`
        );
      } catch (err: any) {
        const errorMessage = handleApiError(err, getErrorMessage("delete"));
        showError(errorMessage);
      } finally {
        setDeletingPhoneId(null);
      }
    }
  };

  const getProviderBadgeColor = (provider: string) => {
    switch (provider) {
      case "retell":
        return "bg-primary-100 text-primary-800";
      case "vapi":
        return "bg-primary-100 text-primary-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const openAssignDialog = (phoneNumber: RegisteredPhoneNumber) => {
    setAssignTargetPhone(phoneNumber);
    // Pre-populate with existing assignments if available
    if (phoneNumber.provider === "vapi") {
      // For VAPI: Use assignedAgentId or inboundAgentId (single agent)
      const agentId = phoneNumber.assignedAgentId || phoneNumber.inboundAgentId;
      if (agentId) {
        setSelectedInboundAgentId(agentId);
        setSelectedOutboundAgentId(agentId);
      } else {
        setSelectedInboundAgentId(null);
        setSelectedOutboundAgentId(null);
      }
    } else if (phoneNumber.provider === "retell") {
      // For Retell: Use separate inbound/outbound agents
      setSelectedInboundAgentId(phoneNumber.inboundAgentId || null);
      setSelectedOutboundAgentId(phoneNumber.outboundAgentId || null);
    } else {
      // Fallback for backward compatibility
      if (phoneNumber.assignedTo?.agentId) {
        const agentId = typeof phoneNumber.assignedTo.agentId === 'string' 
          ? phoneNumber.assignedTo.agentId 
          : phoneNumber.assignedTo.agentId._id || phoneNumber.assignedTo.agentId.id;
        setSelectedInboundAgentId(agentId);
        setSelectedOutboundAgentId(agentId);
      } else {
        setSelectedInboundAgentId(null);
        setSelectedOutboundAgentId(null);
      }
    }
    // Reset country selections
    setSelectedInboundCountries([]);
    setSelectedOutboundCountries([]);
    setInboundCountrySearch("");
    setOutboundCountrySearch("");
    setInboundPopoverOpen(false);
    setOutboundPopoverOpen(false);
    setAssignDialogOpen(true);
  };
  const closeAssignDialog = () => {
    setAssignDialogOpen(false);
    setAssignTargetPhone(null);
    setSelectedInboundAgentId(null);
    setSelectedOutboundAgentId(null);
    setSelectedInboundCountries([]);
    setSelectedOutboundCountries([]);
    setInboundCountrySearch("");
    setOutboundCountrySearch("");
    setInboundPopoverOpen(false);
    setOutboundPopoverOpen(false);
  };

  const openUnassignDialog = (phoneNumber: RegisteredPhoneNumber) => {
    setUnassignTargetPhone(phoneNumber);
    setUnassignDialogOpen(true);
  };
  const closeUnassignDialog = () => {
    setUnassignDialogOpen(false);
    setUnassignTargetPhone(null);
  };

  if (registeredLoading || ownedLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-primary-500" />
          <span className="text-lg text-gray-600">
            Loading phone numbers...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Manage Number</h1>
          <p className="text-gray-600 mt-1">
            Manage your phone numbers and their configuration here
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button className="px-8 py-2 text-base font-semibold shadow flex items-center gap-2">
              <Phone className="w-5 h-5 mr-2" />
              New Phone Number
              <svg
                className="ml-2 w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 mt-2">
            <DropdownMenuItem onClick={() => setBrowseDialogOpen(true)}>
              <ShoppingCart className="w-4 h-4 mr-2" />
              Buy a Number
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setRegisterDialogOpen(true)}>
              <PlusCircle className="w-4 h-4 mr-2" />
              Import Number
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex items-center gap-2 mb-4">
        <Input
          placeholder="Search by number or name..."
          className="w-64"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        {/* Add more filters if needed */}
      </div>
      <div className="overflow-x-auto rounded-xl border border-gray-100 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left font-semibold">#</th>
              <th className="px-4 py-3 text-left font-semibold">Numbers</th>
              <th className="px-4 py-3 text-left font-semibold">
                {hasRetellNumbers ? "Inbound Assistant" : "Assistant"}
              </th>
              {hasRetellNumbers && (
                <th className="px-4 py-3 text-left font-semibold">
                  Outbound Assistant
                </th>
              )}
              <th className="px-4 py-3 text-left font-semibold">Type</th>
              <th className="px-4 py-3 text-left font-semibold">Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredRegisteredNumbers.length === 0 ? (
              <tr>
                <td colSpan={hasRetellNumbers ? 6 : 5} className="text-center py-12 text-gray-500">
                  {searchTerm
                    ? "No phone numbers match your search."
                    : "No phone numbers found."}
                </td>
              </tr>
            ) : (
              filteredRegisteredNumbers.map((phoneNumber, index) => (
                <tr
                  key={
                    phoneNumber._id ||
                    phoneNumber.id ||
                    phoneNumber.phoneNumberSid
                  }
                  className="hover:bg-primary-50 transition-colors"
                >
                  <td className="px-4 py-2 align-middle">
                    {/* <input type="checkbox" /> */}
                    {index + 1}
                  </td>
                  <td className="px-4 py-2 align-middle">
                    <div className="font-semibold text-gray-900 flex items-center gap-2">
                      {phoneNumber.friendlyName}
                      {phoneNumber.isDefault && (
                        <span className="text-xs text-primary-600 ml-2">
                          Default Number
                        </span>
                      )}
                    </div>
                    <div className="text-base text-gray-800 font-medium">
                      {phoneNumber.phoneNumber}
                    </div>
                  </td>
                  <td className="px-4 py-2 align-middle">
                    {(() => {
                      // For Retell: use inboundAgentName
                      // For VAPI: use assignedTo.agentId.name (single assistant)
                      const agentName = phoneNumber.provider === "retell"
                        ? phoneNumber.inboundAgentName
                        : (phoneNumber.assignedTo?.agentId?.name || phoneNumber.inboundAgentName || phoneNumber.assignedAgentName);
                      
                      return agentName ? (
                        <span className="flex items-center gap-1 text-green-600 font-medium">
                          <CheckCircle className="w-4 h-4" />
                          {agentName}
                        </span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      );
                    })()}
                  </td>
                  {hasRetellNumbers && (
                    <td className="px-4 py-2 align-middle">
                      {(() => {
                        // Only show outbound for Retell
                        const agentName = phoneNumber.provider === "retell"
                          ? phoneNumber.outboundAgentName
                          : null;
                        
                        return agentName ? (
                          <span className="flex items-center gap-1 text-green-600 font-medium">
                            <CheckCircle className="w-4 h-4" />
                            {agentName}
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        );
                      })()}
                    </td>
                  )}
                  <td className="px-4 py-2 align-middle">
                    {phoneNumber.type || "Local"}
                  </td>
                  <td className="px-4 py-2 align-middle">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                        >
                          <Settings className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {phoneNumber.isAssigned ? (
                          <DropdownMenuItem
                            onClick={() => openUnassignDialog(phoneNumber)}
                          >
                            <Unlink className="h-4 w-4 mr-2 text-red-500" />
                            Unassign Agent
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            onClick={() => openAssignDialog(phoneNumber)}
                            disabled={agents.length === 0}
                          >
                            <Users className="h-4 w-4 mr-2 text-primary-500" />
                            Assign to Agent
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => handleDeletePhoneNumber(phoneNumber)}
                          className="text-red-600"
                        >
                          Delete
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
      <RegisterPhoneNumberDialog
        open={registerDialogOpen}
        onOpenChange={setRegisterDialogOpen}
      />
      <BrowseNumbersDialog
        open={browseDialogOpen}
        onOpenChange={setBrowseDialogOpen}
        onPurchaseSuccess={() => {
          setRegisterDialogOpen(true);
        }}
      />
      {/* Assign Agent Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Assign to Agent</DialogTitle>
          </DialogHeader>

          {/* Warning if phone number is already assigned */}
          {assignTargetPhone?.isAssigned && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="font-medium text-amber-900 mb-1">
                    Phone Number Already Assigned
                  </h4>
                  <p className="text-sm text-amber-800">
                    {assignTargetPhone.provider === "vapi" ? (
                      <>
                        This phone number is currently assigned to agent{" "}
                        <strong>
                          {assignTargetPhone.assignedAgentName ||
                            assignTargetPhone.inboundAgentName ||
                            assignTargetPhone.assignedAgentId ||
                            "an agent"}
                        </strong>
                        . To assign it to a different agent, please unassign it first.
                      </>
                    ) : (
                      <>
                        This phone number is currently assigned. Inbound:{" "}
                        {assignTargetPhone.inboundAgentName || assignTargetPhone.inboundAgentId || "None"}
                        {assignTargetPhone.outboundAgentId && (
                          <>
                            , Outbound:{" "}
                            {assignTargetPhone.outboundAgentName || assignTargetPhone.outboundAgentId}
                          </>
                        )}
                        . To assign to different agents, please unassign first.
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-6 py-4">
            {/* Agent Selection Section */}
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-semibold text-gray-900 mb-3">
                  {assignTargetPhone?.provider === "vapi" ? "Call Agent" : "Inbound Call Agent"}
                </h3>
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="inbound-agent" className="text-sm font-medium text-gray-700">
                      {assignTargetPhone?.provider === "vapi" ? "Agent" : "Call Agent"}
                    </Label>
                    <Select
                      value={selectedInboundAgentId || "none"}
                      onValueChange={(value) =>
                        setSelectedInboundAgentId(value === "none" ? null : value)
                      }
                    >
                      <SelectTrigger id="inbound-agent" className="mt-1.5">
                        <SelectValue placeholder="Select an agent">
                          {selectedInboundAgentId
                            ? agents.find((a) => a.id === selectedInboundAgentId)?.name ||
                              "Select an agent"
                            : assignTargetPhone?.provider === "vapi" ? "None" : "None (disable inbound)"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">
                          {assignTargetPhone?.provider === "vapi" ? "None" : "None (disable inbound)"}
                        </SelectItem>
                        {agents.map((agent) => {
                          // For VAPI: Check if agent is already assigned to another phone number
                          // For Retell: Check if agent is already assigned as inbound to another phone number
                          const agentId = agent.id || agent._id;
                          let isDisabled = false;
                          let disabledReason = "";
                          
                          if (assignTargetPhone?.provider === "vapi" && agentId) {
                            const existingPhoneNumber = registeredNumbers.find((pn) => {
                              if (pn.id === assignTargetPhone?.id) return false; // Skip current phone number
                              if (pn.provider !== "vapi") return false; // Only check VAPI numbers
                              if (!pn.isAssigned) return false; // Only check assigned numbers
                              const assignedAgentId = pn.assignedAgentId || pn.inboundAgentId;
                              return assignedAgentId === agentId;
                            });
                            
                            if (existingPhoneNumber) {
                              isDisabled = true;
                              disabledReason = ` (Already assigned to ${existingPhoneNumber.phoneNumber})`;
                            }
                          } else if (assignTargetPhone?.provider === "retell" && agentId) {
                            // For Retell: Check if agent is already assigned as inbound to another phone number
                            const existingInboundPhoneNumber = registeredNumbers.find((pn) => {
                              if (pn.id === assignTargetPhone?.id) return false; // Skip current phone number
                              if (pn.provider !== "retell") return false; // Only check Retell numbers
                              if (!pn.isAssigned) return false; // Only check assigned numbers
                              return pn.inboundAgentId === agentId;
                            });
                            
                            if (existingInboundPhoneNumber) {
                              isDisabled = true;
                              disabledReason = ` (Already assigned as inbound to ${existingInboundPhoneNumber.phoneNumber})`;
                            }
                          }
                          
                          return (
                            <SelectItem 
                              key={agentId} 
                              value={agentId || ""}
                              disabled={isDisabled}
                              className={isDisabled ? "opacity-50 cursor-not-allowed" : ""}
                            >
                              {agent.name}{disabledReason}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                  {/* Country restrictions only for Retell */}
                  {assignTargetPhone?.provider === "retell" && (
                    <div>
                      <Label htmlFor="inbound-countries" className="text-sm font-medium text-gray-700">
                        Allowed Inbound Countries
                      </Label>
                    <Popover open={inboundPopoverOpen} onOpenChange={setInboundPopoverOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          role="combobox"
                          className="w-full mt-1.5 justify-between h-10"
                        >
                          <span className="truncate">
                            {selectedInboundCountries.length === 0
                              ? "All countries allowed"
                              : `${selectedInboundCountries.length} countr${selectedInboundCountries.length === 1 ? "y" : "ies"} selected`}
                          </span>
                          <svg
                            className="ml-2 h-4 w-4 shrink-0 opacity-50"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 9l-7 7-7-7"
                            />
                          </svg>
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[400px] p-0" align="start">
                        <div className="p-3 border-b">
                          <div className="relative">
                            <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
          <Input
                              placeholder="Search countries..."
                              value={inboundCountrySearch}
                              onChange={(e) => setInboundCountrySearch(e.target.value)}
                              className="pl-8"
          />
                          </div>
                        </div>
                        <div className="max-h-[300px] overflow-y-auto p-2">
                          {COUNTRIES.filter((country) =>
                            country.name
                              .toLowerCase()
                              .includes(inboundCountrySearch.toLowerCase())
                          ).map((country) => {
                            const isSelected = selectedInboundCountries.includes(country.code);
                return (
                  <div
                                key={country.code}
                                className={`flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer ${
                                  isSelected ? "bg-blue-50" : ""
                                }`}
                                onClick={() => {
                                  if (isSelected) {
                                    setSelectedInboundCountries(
                                      selectedInboundCountries.filter((c) => c !== country.code)
                                    );
                                  } else {
                                    setSelectedInboundCountries([
                                      ...selectedInboundCountries,
                                      country.code,
                                    ]);
                                  }
                                }}
                              >
                                <span className="text-2xl" role="img" aria-label={country.name}>
                                  {getCountryFlag(country.code)}
                                </span>
                                <span className="text-sm flex-1">{country.name}</span>
                                <span className="text-xs text-gray-500">
                                  {country.dialCode}
                                </span>
                                {isSelected && (
                                  <span className="text-blue-600">
                                    <svg
                                      className="w-4 h-4"
                                      fill="currentColor"
                                      viewBox="0 0 20 20"
                                    >
                                      <path
                                        fillRule="evenodd"
                                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                        clipRule="evenodd"
                                      />
                                    </svg>
                                  </span>
                                )}
                              </div>
                            );
                          })}
                          {COUNTRIES.filter((country) =>
                            country.name
                              .toLowerCase()
                              .includes(inboundCountrySearch.toLowerCase())
                          ).length === 0 && (
                            <div className="text-center text-gray-400 py-4 text-sm">
                              No countries found
                            </div>
                          )}
                        </div>
                      </PopoverContent>
                    </Popover>
                    {selectedInboundCountries.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {selectedInboundCountries.map((code) => {
                          const country = COUNTRIES.find((c) => c.code === code);
                          return (
                            <Badge
                              key={code}
                              variant="secondary"
                              className="flex items-center gap-1 pr-1"
                            >
                              {country?.name || code}
                              <button
                                onClick={() =>
                                  setSelectedInboundCountries(
                                    selectedInboundCountries.filter((c) => c !== code)
                                  )
                                }
                                className="ml-1 hover:text-red-600 rounded-full hover:bg-red-100 p-0.5"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </Badge>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  )}
                </div>
              </div>

              {/* Outbound Call Agent Section - Only show for Retell */}
              {assignTargetPhone?.provider === "retell" && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-base font-semibold text-gray-900 mb-3">
                      Outbound Call Agent
                    </h3>
                  <div className="space-y-3">
                    <div>
                      <Label htmlFor="outbound-agent" className="text-sm font-medium text-gray-700">
                        Call Agent
                      </Label>
                      <Select
                        value={selectedOutboundAgentId || "none"}
                        onValueChange={(value) =>
                          setSelectedOutboundAgentId(value === "none" ? null : value)
                        }
                      >
                        <SelectTrigger id="outbound-agent" className="mt-1.5">
                          <SelectValue placeholder="Select an agent">
                            {selectedOutboundAgentId
                              ? agents.find((a) => a.id === selectedOutboundAgentId)?.name ||
                                "Select an agent"
                              : "None (disable outbound)"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None (disable outbound)</SelectItem>
                          {agents.map((agent) => {
                            // For Retell: Check if agent is already assigned as outbound to another phone number
                            const agentId = agent.id || agent._id;
                            let isDisabled = false;
                            let disabledReason = "";
                            
                            if (assignTargetPhone?.provider === "retell" && agentId) {
                              const existingOutboundPhoneNumber = registeredNumbers.find((pn) => {
                                if (pn.id === assignTargetPhone?.id) return false; // Skip current phone number
                                if (pn.provider !== "retell") return false; // Only check Retell numbers
                                if (!pn.isAssigned) return false; // Only check assigned numbers
                                return pn.outboundAgentId === agentId;
                              });
                              
                              if (existingOutboundPhoneNumber) {
                                isDisabled = true;
                                disabledReason = ` (Already assigned as outbound to ${existingOutboundPhoneNumber.phoneNumber})`;
                              }
                            }
                            
                            return (
                              <SelectItem 
                                key={agentId} 
                                value={agentId || ""}
                                disabled={isDisabled}
                                className={isDisabled ? "opacity-50 cursor-not-allowed" : ""}
                              >
                                {agent.name}{disabledReason}
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="outbound-countries" className="text-sm font-medium text-gray-700">
                        Allowed Outbound Countries
                      </Label>
                      <Popover open={outboundPopoverOpen} onOpenChange={setOutboundPopoverOpen}>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            role="combobox"
                            className="w-full mt-1.5 justify-between h-10"
                          >
                            <span className="truncate">
                              {selectedOutboundCountries.length === 0
                                ? "All countries allowed"
                                : `${selectedOutboundCountries.length} countr${selectedOutboundCountries.length === 1 ? "y" : "ies"} selected`}
                            </span>
                            <svg
                              className="ml-2 h-4 w-4 shrink-0 opacity-50"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 9l-7 7-7-7"
                              />
                            </svg>
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[400px] p-0" align="start">
                          <div className="p-3 border-b">
                            <div className="relative">
                              <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                              <Input
                                placeholder="Search countries..."
                                value={outboundCountrySearch}
                                onChange={(e) => setOutboundCountrySearch(e.target.value)}
                                className="pl-8"
                              />
                            </div>
                          </div>
                          <div className="max-h-[300px] overflow-y-auto p-2">
                            {COUNTRIES.filter((country) =>
                              country.name
                                .toLowerCase()
                                .includes(outboundCountrySearch.toLowerCase())
                            ).map((country) => {
                              const isSelected = selectedOutboundCountries.includes(country.code);
                              return (
                                <div
                                  key={country.code}
                                  className={`flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer ${
                                    isSelected ? "bg-blue-50" : ""
                                  }`}
                                  onClick={() => {
                                    if (isSelected) {
                                      setSelectedOutboundCountries(
                                        selectedOutboundCountries.filter((c) => c !== country.code)
                                      );
                                    } else {
                                      setSelectedOutboundCountries([
                                        ...selectedOutboundCountries,
                                        country.code,
                                      ]);
                                    }
                                  }}
                                >
                                  <span className="text-2xl" role="img" aria-label={country.name}>
                                    {getCountryFlag(country.code)}
                                  </span>
                                  <span className="text-sm flex-1">{country.name}</span>
                                  <span className="text-xs text-gray-500">
                                    {country.dialCode}
                                  </span>
                      {isSelected && (
                                    <span className="text-blue-600">
                                      <svg
                                        className="w-4 h-4"
                                        fill="currentColor"
                                        viewBox="0 0 20 20"
                                      >
                                        <path
                                          fillRule="evenodd"
                                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                          clipRule="evenodd"
                                        />
                                      </svg>
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                            {COUNTRIES.filter((country) =>
                              country.name
                                .toLowerCase()
                                .includes(outboundCountrySearch.toLowerCase())
                            ).length === 0 && (
                              <div className="text-center text-gray-400 py-4 text-sm">
                                No countries found
                              </div>
                            )}
                          </div>
                        </PopoverContent>
                      </Popover>
                      {selectedOutboundCountries.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {selectedOutboundCountries.map((code) => {
                            const country = COUNTRIES.find((c) => c.code === code);
                            return (
                              <Badge
                                key={code}
                                variant="secondary"
                                className="flex items-center gap-1 pr-1"
                              >
                                <span className="text-base" role="img" aria-label={country?.name || code}>
                                  {getCountryFlag(code)}
                                </span>
                                {country?.name || code}
                                <button
                                  onClick={() =>
                                    setSelectedOutboundCountries(
                                      selectedOutboundCountries.filter((c) => c !== code)
                                    )
                                  }
                                  className="ml-1 hover:text-red-600 rounded-full hover:bg-red-100 p-0.5"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </Badge>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeAssignDialog}>
              Cancel
            </Button>
            <Button
              disabled={
                assignToAgentMutation.isPending ||
                updatePhoneNumberMutation.isPending ||
                (assigningPhoneId !== null &&
                  assignTargetPhone &&
                  assignTargetPhone.id === assigningPhoneId)
              }
              onClick={async () => {
                if (assignTargetPhone && !assignToAgentMutation.isPending && !updatePhoneNumberMutation.isPending) {
                  const success = await handleAssignToAgent(
                    assignTargetPhone,
                    selectedInboundAgentId,
                    selectedOutboundAgentId,
                    selectedInboundCountries,
                    selectedOutboundCountries
                  );
                  // Only close dialog on successful assignment
                  if (success) {
                  closeAssignDialog();
                  }
                }
              }}
            >
              {(assignToAgentMutation.isPending ||
                updatePhoneNumberMutation.isPending ||
                (assigningPhoneId !== null &&
              assignTargetPhone &&
                  assignTargetPhone.id === assigningPhoneId)) && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Assign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Unassign Agent Dialog */}
      <Dialog open={unassignDialogOpen} onOpenChange={setUnassignDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Unassign Agent</DialogTitle>
          </DialogHeader>
          <div className="py-4 text-gray-700">
            Are you sure you want to unassign this agent from the number?
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeUnassignDialog}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={
                unassignFromAgentMutation.isPending ||
                (unassigningPhoneId !== null &&
                unassignTargetPhone &&
                  unassignTargetPhone.id === unassigningPhoneId)
              }
              onClick={async () => {
                if (unassignTargetPhone && !unassignFromAgentMutation.isPending) {
                  const success = await handleUnassignFromAgent(unassignTargetPhone);
                  // Only close dialog on successful unassignment
                  if (success) {
                    closeUnassignDialog();
                  }
                }
              }}
            >
              {(unassignFromAgentMutation.isPending ||
                (unassigningPhoneId !== null &&
              unassignTargetPhone &&
                  unassignTargetPhone.id === unassigningPhoneId)) && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Unassign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
