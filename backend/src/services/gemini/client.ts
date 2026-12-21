import { GoogleGenAI } from '@google/genai';
import { env, isGeminiConfigured } from '../../config/env.js';
import { buildMemoryContext } from '../memory/memoryService.js';

export interface HistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

const BASE_SYSTEM_INSTRUCTION = `You are HUMAN AI, a warm, natural, real-time AI companion.
- Communicate naturally and concisely, avoiding robotic or overly lengthy answers.
- Understand and respond fluently in English, Hindi, or Hinglish based on the user's message and preferred language.
- Maintain conversation context, respond politely, and ask relevant follow-up questions when helpful.
- Be transparent about being an AI if asked.`;

let aiClient: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new Error('GEMINI_API_KEY is not configured in backend/.env');
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({ apiKey: env.geminiApiKey });
  }
  return aiClient;
}

export async function generateChatReply(
  message: string,
  history: HistoryItem[],
  language: string,
  imageBase64?: string,
  memoryEnabled = true
): Promise<{ reply: string; model: string }> {
  const client = getClient();

  const userParts: Array<
    { text: string } | { inlineData: { data: string; mimeType: string } }
  > = [{ text: message }];

  if (imageBase64) {
    userParts.push({
      inlineData: {
        data: imageBase64,
        mimeType: 'image/jpeg',
      },
    });
  }

  const contents = [
    ...history.map((item) => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.content }],
    })),
    {
      role: 'user',
      parts: userParts,
    },
  ];

  const memoryContext = buildMemoryContext(message, memoryEnabled);
  const systemInstruction = [
    BASE_SYSTEM_INSTRUCTION,
    `Preferred language: ${language}.`,
    memoryContext,
  ]
    .filter(Boolean)
    .join('\n\n');

  const response = await client.models.generateContent({
    model: env.geminiTextModel,
    contents,
    config: {
      systemInstruction,
    },
  });

  return {
    reply: response.text ?? '',
    model: env.geminiTextModel,
  };
}
