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
  done?: boolean;
  error?: string;
}

function buildOllamaMessages(
  message: string,
  history: HistoryItem[],
  language: string,
  imageBase64?: string,
  memoryEnabled = true
) {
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

  return [
    { role: 'system', content: systemInstruction },
    ...history.map((item) => ({
      role: item.role,
      content: item.content,
    })),
    userMessage,
  ];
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

  const messages = buildOllamaMessages(message, history, language, imageBase64, memoryEnabled);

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

export async function streamOllamaReply(
  message: string,
  history: HistoryItem[],
  language: string,
  onDelta: (text: string) => void,
  imageBase64?: string,
  memoryEnabled = true,
  signal?: AbortSignal
): Promise<{ reply: string; model: string; provider: 'ollama' }> {
  if (!isOllamaConfigured()) {
    throw new Error('Ollama is not configured (set OLLAMA_MODEL and a valid http/https OLLAMA_BASE_URL)');
  }

  const messages = buildOllamaMessages(message, history, language, imageBase64, memoryEnabled);
  const timeoutSignal = AbortSignal.timeout(60_000);
  const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  const response = await fetch(`${env.ollamaBaseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model: env.ollamaModel,
      messages,
      stream: true,
    }),
    signal: combinedSignal,
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Ollama request failed (${response.status}): ${body || response.statusText}`);
  }

  if (!response.body) {
    throw new Error('Ollama response stream was empty');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  const processLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const chunk = JSON.parse(trimmed) as OllamaChatResponse;
    if (chunk.error) {
      throw new Error(`Ollama error: ${chunk.error}`);
    }
    const text = chunk.message?.content ?? '';
    if (text) {
      fullText += text;
      onDelta(text);
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newlineIdx = buffer.indexOf('\n');
    while (newlineIdx !== -1) {
      const line = buffer.slice(0, newlineIdx);
      buffer = buffer.slice(newlineIdx + 1);
      processLine(line);
      newlineIdx = buffer.indexOf('\n');
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) {
    processLine(buffer);
  }

  return {
    reply: fullText,
    model: env.ollamaModel,
    provider: 'ollama',
  };
}
