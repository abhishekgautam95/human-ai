import type { FastifyInstance } from 'fastify';
import { env, isGeminiConfigured, isOllamaConfigured } from '../config/env.js';
import { generateChatReply, type HistoryItem } from '../services/gemini/client.js';
import { generateOllamaReply } from '../services/ollama/client.js';
import { addMessage } from '../services/memory/memoryService.js';
import { db } from '../database/db.js';
import {
  isSafeBase64Image,
  MAX_MESSAGE_CHARS,
  sanitizeHistory,
} from '../utils/validation.js';

interface ChatBody {
  conversationId?: string;
  message?: string;
  history?: HistoryItem[];
  language?: string;
  imageBase64?: string;
}

export async function chatRoutes(app: FastifyInstance) {
  app.post<{ Body: ChatBody }>('/api/chat', async (request, reply) => {
    const message = request.body?.message?.trim();
    if (!message) {
      return reply.status(400).send({ error: 'Message is required' });
    }
    if (message.length > MAX_MESSAGE_CHARS) {
      return reply.status(413).send({ error: `Message must be at most ${MAX_MESSAGE_CHARS} characters` });
    }

    const conversationId = request.body?.conversationId;
    const history = sanitizeHistory(request.body?.history);
    const language = request.body?.language || 'hinglish';
    const imageBase64 = request.body?.imageBase64;
    if (imageBase64 !== undefined && !isSafeBase64Image(imageBase64)) {
      return reply.status(413).send({ error: 'Camera frame is invalid or exceeds the 1 MiB limit' });
    }

    const memoryEnabled = conversationId
      ? (db.prepare(`SELECT memory_enabled FROM conversations WHERE id = ?`).get(conversationId) as { memory_enabled?: number } | undefined)?.memory_enabled !== 0
      : true;

    const persistTurn = (assistantReply: string) => {
      if (conversationId) {
        addMessage(conversationId, 'user', message, 'text');
        addMessage(conversationId, 'assistant', assistantReply, 'text');
      }
    };

    try {
      if (!isGeminiConfigured() && isOllamaConfigured()) {
        const result = await generateOllamaReply(message, history, language, imageBase64, memoryEnabled);
        persistTurn(result.reply);
        return reply.send({ ...result, fallback: true });
      }

      const result = await generateChatReply(message, history, language, imageBase64, memoryEnabled);
      persistTurn(result.reply);
      return reply.send({ ...result, provider: 'gemini', fallback: false });
    } catch (err) {
      if (env.ollamaFallbackEnabled && isOllamaConfigured()) {
        request.log.warn(err, 'Gemini chat failed; falling back to local Ollama');
        try {
          const fallbackResult = await generateOllamaReply(message, history, language, imageBase64, memoryEnabled);
          persistTurn(fallbackResult.reply);
          return reply.send({ ...fallbackResult, fallback: true });
        } catch (ollamaErr) {
          request.log.error(ollamaErr, 'Ollama fallback also failed');
        }
      }

      request.log.error(err, 'Gemini chat generation failed');
      const status =
        err instanceof Error && err.message.includes('not configured')
          ? 503
          : 502;
      return reply.status(status).send({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to generate response from Gemini',
      });
    }
  });
}
