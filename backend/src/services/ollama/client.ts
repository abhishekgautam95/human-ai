import { env, isOllamaConfigured } from '../../config/env.js';
import type { HistoryItem } from '../gemini/client.js';
import { buildMemoryContext } from '../memory/memoryService.js';

const BASE_SYSTEM_INSTRUCTION = `You are HUMAN AI, a warm, natural, real-time AI companion.
- Communicate naturally and concisely, avoiding robotic or overly lengthy answers.
- Understand and respond fluently in English, Hindi, or Hinglish based on the user's message and preferred language.
- Maintain conversation context, respond politely, and ask relevant follow-up questions when helpful.
- Be transparent about being an AI if asked.`;

interface OllamaChatResponse {
  message?: {
    content?: string;
  };
  error?: string;
}

export async function generateOllamaReply(
  message: string,
  history: HistoryItem[],
  language: string,
  imageBase64?: string,
  memoryEnabled = true
): Promise<{ reply: string; model: string; provider: 'ollama' }> {
  if (!isOllamaConfigured()) {
    throw new Error('Ollama is not configured (set OLLAMA_MODEL and a valid http/https OLLAMA_BASE_URL)');
  }

  const memoryContext = buildMemoryContext(message, memoryEnabled);
  const systemInstruction = [
    BASE_SYSTEM_INSTRUCTION,
    `Preferred language: ${language}.`,
    memoryContext,
  ]
    .filter(Boolean)
    .join('\n\n');

  const userMessage: { role: 'user'; content: string; images?: string[] } = {
    role: 'user',
    content: message,
  };
  if (imageBase64) {
    userMessage.images = [imageBase64];
  }

  const messages = [
    { role: 'system', content: systemInstruction },
    ...history.map((item) => ({
      role: item.role,
      content: item.content,
    })),
    userMessage,
  ];

  const response = await fetch(`${env.ollamaBaseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model: env.ollamaModel,
      messages,
      stream: false,
    }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Ollama request failed (${response.status}): ${body || response.statusText}`);
  }

  const data = (await response.json()) as OllamaChatResponse;
  if (data.error) {
    throw new Error(`Ollama error: ${data.error}`);
  }

  return {
    reply: data.message?.content ?? '',
    model: env.ollamaModel,
    provider: 'ollama',
  };
}
