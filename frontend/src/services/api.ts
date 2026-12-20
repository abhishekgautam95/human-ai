import type { ChatMessage, HealthStatus } from '../types/chat';

const API_BASE = '/api';

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) {
    throw new Error(`Health check failed (${res.status})`);
  }
  return res.json() as Promise<HealthStatus>;
}

export async function sendChatMessage(
  message: string,
  history: Pick<ChatMessage, 'role' | 'content'>[],
  language: string
): Promise<{ reply: string; model: string }> {
  const res = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history, language }),
  });

  const data = (await res.json()) as { reply?: string; model?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Chat request failed (${res.status})`);
  }
  return {
    reply: data.reply ?? '',
    model: data.model ?? 'gemini',
  };
}
