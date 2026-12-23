import type {
  ChatMessage,
  Conversation,
  HealthStatus,
  MemoryItem,
  UserSettings,
} from '../types/chat';

const API_BASE = '/api';

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error(`Health check failed (${res.status})`);
  return res.json() as Promise<HealthStatus>;
}

export async function sendChatMessage(
  message: string,
  history: Pick<ChatMessage, 'role' | 'content'>[],
  language: string,
  conversationId?: string,
  imageBase64?: string
): Promise<{ reply: string; model: string; provider?: 'gemini' | 'ollama'; fallback?: boolean }> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history, language, conversationId, imageBase64 }),
  });
  const data = (await res.json()) as {
    reply?: string;
    model?: string;
    provider?: 'gemini' | 'ollama';
    fallback?: boolean;
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || `Chat request failed (${res.status})`);
  return {
    reply: data.reply ?? '',
    model: data.model ?? 'gemini',
    provider: data.provider,
    fallback: data.fallback,
  };
}

export async function fetchConversations(): Promise<Conversation[]> {
  const res = await fetch(`${API_BASE}/conversations`);
  if (!res.ok) throw new Error('Failed to load conversations');
  const data = (await res.json()) as { conversations: Conversation[] };
  return data.conversations;
}

export async function createConversation(title?: string): Promise<Conversation> {
  const res = await fetch(`${API_BASE}/conversations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });
  if (!res.ok) throw new Error('Failed to create conversation');
  const data = (await res.json()) as { conversation: Conversation };
  return data.conversation;
}

export async function deleteConversation(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/conversations/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete conversation');
}

export async function setConversationMemory(id: string, enabled: boolean): Promise<Conversation> {
  const res = await fetch(`${API_BASE}/conversations/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ memory_enabled: enabled }),
  });
  if (!res.ok) throw new Error('Failed to update conversation memory');
  return ((await res.json()) as { conversation: Conversation }).conversation;
}

export async function forgetLastTurn(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/conversations/${id}/last-turn`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to forget the last turn');
}

export async function fetchMessages(conversationId: string): Promise<ChatMessage[]> {
  const res = await fetch(`${API_BASE}/conversations/${conversationId}/messages`);
  if (!res.ok) throw new Error('Failed to load messages');
  const data = (await res.json()) as {
    messages: Array<{
      id: string;
      role: 'user' | 'assistant';
      content: string;
      source: 'text' | 'voice';
      created_at: string;
    }>;
  };
  return data.messages.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    source: m.source,
    timestamp: m.created_at,
  }));
}

export async function saveConversationMessage(
  conversationId: string,
  role: 'user' | 'assistant',
  content: string,
  source: 'text' | 'voice'
): Promise<void> {
  await fetch(`${API_BASE}/conversations/${conversationId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role, content, source }),
  });
}

export async function fetchMemories(): Promise<MemoryItem[]> {
  const res = await fetch(`${API_BASE}/memories`);
  if (!res.ok) throw new Error('Failed to load memories');
  const data = (await res.json()) as { memories: MemoryItem[] };
  return data.memories;
}

export async function addMemory(content: string, category: string): Promise<MemoryItem> {
  const res = await fetch(`${API_BASE}/memories`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, category }),
  });
  if (!res.ok) throw new Error('Failed to add memory');
  const data = (await res.json()) as { memory: MemoryItem };
  return data.memory;
}

export async function updateMemory(
  id: string,
  content: string,
  category?: string
): Promise<MemoryItem> {
  const res = await fetch(`${API_BASE}/memories/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, category }),
  });
  if (!res.ok) throw new Error('Failed to update memory');
  const data = (await res.json()) as { memory: MemoryItem };
  return data.memory;
}

export async function deleteMemory(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/memories/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete memory');
}

export async function fetchSettings(): Promise<UserSettings> {
  const res = await fetch(`${API_BASE}/settings`);
  if (!res.ok) throw new Error('Failed to load settings');
  const data = (await res.json()) as { settings: UserSettings };
  return data.settings;
}

export async function saveSettings(
  preferred_language: string,
  personality: string,
  voice_name: string
): Promise<UserSettings> {
  const res = await fetch(`${API_BASE}/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ preferred_language, personality, voice_name }),
  });
  if (!res.ok) throw new Error('Failed to save settings');
  const data = (await res.json()) as { settings: UserSettings };
  return data.settings;
}
