export interface PlanPrice {
  interval: "month";
  amount: number; // in cents
  stripe_price_id: string;
}

export interface AgencyPlan {
  _id: string;
  name: string;
  description: string;
  limits: {
    max_clients: number;
  };
  stripe_product_id?: string;
  prices: PlanPrice[];
  trial_days: number;
  is_default: boolean;
  active: boolean;
  visibility?: "all" | "specific";
  allowed_agencies?: string[];
  order?: number;
  createdAt: string;
  updatedAt: string;
  __v?: number; // MongoDB version field
}

export interface ClientPlan {
  _id: string;
  agency_id: string;
  name: string;
  description: string;
  limits: {
    voice_agents: number; // -1 for unlimited
    phone_numbers: number; // -1 for unlimited
    knowledge_bases: number; // -1 for unlimited
    functions: number; // -1 for unlimited
    files: number; // -1 for unlimited
    monthly_minutes: number; // -1 for unlimited
  };
  addon_credit_pricing: {
    price_per_minute: number; // in cents
    currency: string;
    description: string;
  };
  prices: PlanPrice[];
  trial_days: number;
  active: boolean;
  stripe_account_id: string; // Stripe account that owns this plan
  visibility?: "all" | "specific";
  allowed_clients?: string[];
  order: number;
  createdAt: string;
  updatedAt: string;
  __v?: number;
}

export interface CreateClientPlanRequest {
  name: string;
  description: string;
  limits: {
    voice_agents: number;
    phone_numbers: number;
    knowledge_bases: number;
    functions: number;
    files: number;
    monthly_minutes: number;
  };
  addon_credit_pricing: {
    price_per_minute: number; // in cents
    currency?: string;
    description?: string;
  };
  prices: {
    interval: "month" | "year";
    amount: number; // in cents
  }[];
  trial_days: number;
}

export interface CreateAgencyPlanRequest {
  name: string;
  description: string;
  limits: {
    max_clients: number;
  };
  price: {
    amount: number; // in cents
  };
  trial_days: number;
}

export interface UpdateAgencyPlanRequest
  extends Partial<CreateAgencyPlanRequest> {}

export interface AgencyPlanResponse {
  success: boolean;
  data: AgencyPlan;
  message: string;
}

// API returns array directly according to documentation
export type AgencyPlansListResponse = AgencyPlan[];

export interface DeleteAgencyPlanResponse {
  success: boolean;
  message: string;
  data: {
    plan: AgencyPlan;
  };
}
