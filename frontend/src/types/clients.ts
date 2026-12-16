// Client Management Types
export interface ClientSubscription {
  status: string;
  planName: string;
  currentPeriodEnd: string | null;
  trialEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface AgencyClient {
  id: string;
  email: string;
  locationId?: string; // Add locationId field (optional for existing clients)
  isActive: boolean;
  agentProvider: string;
  hasConfiguredTwilio: boolean;
  joinedAt: string;
  subscription: ClientSubscription;
}

export interface AgencyClientsResponse {
  success: boolean;
  message: string;
  data: {
    clients: AgencyClient[];
    count: number;
  };
}
