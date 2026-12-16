export interface CallMessage {
  role: "bot" | "user";
  time: number;
  message: string;
}

export interface CallRecording {
  mono: string;
  stereo: string;
  assistant: string;
  customer: string;
}

export interface Call {
  callId: string;
  assistantId: string;
  assistantPhoneNumber: string;
  customerPhoneNumber: string;
  callDirection: string;
  endedReason: string;
  successEvaluation: "true" | "false";
  startTime: string;
  duration: number | null;
  cost: number | null;
  transcript: string;
  messages: CallMessage[];
  recording: CallRecording;
}

export interface CallListResponse {
  success: boolean;
  calls: Call[];
  error: string | null;
}

export interface CallListRequest {
  agentId: string;
}
