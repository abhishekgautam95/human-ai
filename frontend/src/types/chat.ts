export type MessageRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  timestamp: string;
  source?: 'text' | 'voice';
  provider?: 'gemini' | 'ollama';
  model?: string;
}

export interface Conversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  memory_enabled: number;
}

export interface MemoryItem {
  id: string;
  category: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  preferred_language: string;
  personality: string;
  voice_name: string;
}

export interface HealthStatus {
  status: string;
  service: string;
  geminiConfigured: boolean;
  model: string;
  ollamaConfigured?: boolean;
  ollamaModel?: string | null;
  ollamaFallbackEnabled?: boolean;
  timestamp: string;
}
