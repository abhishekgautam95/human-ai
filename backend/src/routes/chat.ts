import type { FastifyInstance } from 'fastify';
import { generateChatReply, type HistoryItem } from '../services/gemini/client.js';

interface ChatBody {
  message?: string;
  history?: HistoryItem[];
  language?: string;
}

export async function chatRoutes(app: FastifyInstance) {
  app.post<{ Body: ChatBody }>('/api/chat', async (request, reply) => {
    const message = request.body?.message?.trim();
    if (!message) {
      return reply.status(400).send({ error: 'Message is required' });
    }

    const history = Array.isArray(request.body?.history)
      ? request.body.history
      : [];
    const language = request.body?.language || 'hinglish';

    try {
      const result = await generateChatReply(message, history, language);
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
