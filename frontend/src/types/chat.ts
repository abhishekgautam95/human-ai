export type MessageRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
}

export interface HealthStatus {
  status: string;
  service: string;
  geminiConfigured: boolean;
  model: string;
  timestamp: string;
}
