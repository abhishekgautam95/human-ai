import type { FastifyInstance } from 'fastify';
import { generateChatReply, type HistoryItem } from '../services/gemini/client.js';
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

    try {
      const memoryEnabled = conversationId
        ? (db.prepare(`SELECT memory_enabled FROM conversations WHERE id = ?`).get(conversationId) as { memory_enabled?: number } | undefined)?.memory_enabled !== 0
        : true;
      const result = await generateChatReply(message, history, language, imageBase64, memoryEnabled);
      if (conversationId) {
        addMessage(conversationId, 'user', message, 'text');
        addMessage(conversationId, 'assistant', result.reply, 'text');
      }
      return reply.send(result);
    } catch (err) {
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
