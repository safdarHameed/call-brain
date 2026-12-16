// Phone Number Types
export interface PhoneNumberCapabilities {
  voice: boolean;
  sms: boolean;
  mms: boolean;
}

export interface AvailablePhoneNumber {
  phoneNumber: string;
  friendlyName: string;
  locality: string;
  region: string;
  postalCode: string;
  isoCountry: string;
  capabilities: PhoneNumberCapabilities;
  monthlyFee: string;
  price?: string;
  currency?: string;
}

export interface OwnedPhoneNumber {
  phoneNumberSid: string;
  phoneNumber: string;
  friendlyName: string;
  countryCode: string;
  capabilities: PhoneNumberCapabilities;
  dateCreated: string;
  monthlyFee: string;
}

export interface RegisteredPhoneNumber {
  id: string;
  phoneNumberSid: string;
  phoneNumber: string;
  friendlyName: string;
  provider: "retell" | "vapi";
  isRegistered: boolean;
  isAssigned: boolean;
  assignedAgentId?: string;
  assignedAgentName?: string;
  // For Retell: separate inbound/outbound agents
  inboundAgentId?: string | null;
  inboundAgentName?: string | null;
  outboundAgentId?: string | null;
  outboundAgentName?: string | null;
  retellPhoneNumberId?: string;
  vapiPhoneNumberId?: string;
  dateRegistered: string;
  dateAssigned?: string;
}

// API Request Types
export interface RegisterPhoneNumberRequest {
  phoneNumberSid: string;
}

export interface AssignToAgentRequest {
  phoneNumberSid: string;
  agentId?: string; // For backward compatibility, use same agent for both if only this is provided
  inboundAgentId?: string; // Optional separate inbound agent
  outboundAgentId?: string; // Optional separate outbound agent
  inboundAllowedCountries?: string[]; // ISO 3166-1 alpha-2 country codes (e.g., ["US", "CA", "GB"])
  outboundAllowedCountries?: string[]; // ISO 3166-1 alpha-2 country codes
}

export interface UnassignFromAgentRequest {
  phoneNumberSid: string;
}

export interface UpdatePhoneNumberRequest {
  inboundAgentId?: string | null; // null to disable inbound
  outboundAgentId?: string | null; // null to disable outbound
  inboundAllowedCountries?: string[] | null; // ISO 3166-1 alpha-2 country codes, null for all countries
  outboundAllowedCountries?: string[] | null; // ISO 3166-1 alpha-2 country codes, null for all countries
}

export interface BuyPhoneNumberRequest {
  phoneNumber: string;
}

// API Response Types
export interface AvailablePhoneNumbersResponse {
  success: boolean;
  data: {
    phoneNumbers: AvailablePhoneNumber[];
    filters: {
      countryCode: string;
      numberType: string;
      limit: number;
    };
  };
  message: string;
}

export interface OwnedPhoneNumbersResponse {
  success: boolean;
  data: {
    phoneNumbers: OwnedPhoneNumber[];
    count: number;
  };
  message: string;
}

export interface RegisteredPhoneNumbersResponse {
  success: boolean;
  data: {
    phoneNumbers: RegisteredPhoneNumber[];
    count: number;
  };
  message: string;
}

export interface RegisterPhoneNumberResponse {
  success: boolean;
  data: {
    provider: "retell" | "vapi";
    phoneNumber: string;
    phoneNumberSid: string;
    sipTrunk?: {
      trunkSid: string;
      terminationUri: string;
      authUsername: string;
    };
    retellImport?: {
      imported: boolean;
      retellPhoneNumberId: string;
    };
    vapiPhoneNumber?: {
      id: string;
      created: boolean;
    };
    registered: boolean;
    readyForAgentAssignment: boolean;
  };
  message: string;
}

export interface AssignToAgentResponse {
  success: boolean;
  data: {
    provider: "retell" | "vapi";
    phoneNumber: string;
    phoneNumberSid: string;
    agentAssignment?: {
      inbound_agent_id: string;
      outbound_agent_id: string;
      assigned: boolean;
    };
    assistantAssignment?: {
      assistantId: string;
      assigned: boolean;
    };
  };
  message: string;
}

export interface UnassignFromAgentResponse {
  success: boolean;
  data: {
    provider: "retell" | "vapi";
    phoneNumber: string;
    phoneNumberSid: string;
    agentAssignment?: {
      inbound_agent_id: null;
      outbound_agent_id: null;
      assigned: false;
    };
    assistantAssignment?: {
      assistantId: null;
      assigned: false;
    };
  };
  message: string;
}

export interface UpdatePhoneNumberResponse {
  success: boolean;
  data: {
    provider: "retell" | "vapi";
    phoneNumber: string;
    phoneNumberSid: string;
    agentAssignment?: {
      inbound_agent_id: string | null;
      outbound_agent_id: string | null;
      inbound_agent_version: number | null;
      outbound_agent_version: number | null;
      assigned: boolean;
    };
    assistantAssignment?: {
      assistantId: string | null;
      assigned: boolean;
    };
    updated: boolean;
  };
  message: string;
}

export interface BuyPhoneNumberResponse {
  success: boolean;
  data: {
    phoneNumberSid: string;
    phoneNumber: string;
    friendlyName: string;
    purchased: boolean;
  };
  message: string;
}

export interface DeletePhoneNumberResponse {
  success: boolean;
  data: {
    phoneNumberSid: string;
    phoneNumber: string;
    deleted: boolean;
  };
  message: string;
}

// Query Parameters
export interface AvailablePhoneNumbersParams {
  countryCode?: string;
  numberType?: "local" | "tollFree";
  limit?: number;
}
