import type { FastifyInstance } from 'fastify';
import { generateChatReply, type HistoryItem } from '../services/gemini/client.js';
import { addMessage } from '../services/memory/memoryService.js';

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

    const conversationId = request.body?.conversationId;
    const history = Array.isArray(request.body?.history)
      ? request.body.history
      : [];
    const language = request.body?.language || 'hinglish';
    const imageBase64 = request.body?.imageBase64;

    try {
      const result = await generateChatReply(message, history, language, imageBase64);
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
