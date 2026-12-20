import type { FastifyInstance } from 'fastify';
import {
  addMessage,
  createConversation,
  deleteConversation,
  getMessages,
  listConversations,
} from '../services/memory/memoryService.js';

export async function conversationRoutes(app: FastifyInstance) {
  app.get('/api/conversations', async () => {
    return { conversations: listConversations() };
  });

  app.post<{ Body: { title?: string } }>('/api/conversations', async (request) => {
    const conv = createConversation(request.body?.title || 'New Conversation');
    return { conversation: conv };
  });

  app.get<{ Params: { id: string } }>(
    '/api/conversations/:id/messages',
    async (request) => {
      return { messages: getMessages(request.params.id) };
    }
  );

  app.post<{
    Params: { id: string };
    Body: { role?: 'user' | 'assistant'; content?: string; source?: 'text' | 'voice' };
  }>('/api/conversations/:id/messages', async (request, reply) => {
    const content = request.body?.content?.trim();
    const role = request.body?.role;
    if (!content || (role !== 'user' && role !== 'assistant')) {
      return reply.status(400).send({ error: 'Valid role and content are required' });
    }
    const msg = addMessage(
      request.params.id,
      role,
      content,
      request.body?.source ?? 'text'
    );
    return { message: msg };
  });

  app.delete<{ Params: { id: string } }>(
    '/api/conversations/:id',
    async (request) => {
      deleteConversation(request.params.id);
      return { ok: true };
    }
  );
}
