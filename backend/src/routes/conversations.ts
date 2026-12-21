import type { FastifyInstance } from 'fastify';
import {
  addMessage,
  createConversation,
  deleteConversation,
  forgetLastTurn,
  getMessages,
  listConversations,
  setConversationMemoryEnabled,
} from '../services/memory/memoryService.js';
import { MAX_MESSAGE_CHARS } from '../utils/validation.js';

export async function conversationRoutes(app: FastifyInstance) {
  app.get('/api/conversations', async () => {
    return { conversations: listConversations() };
  });

  app.post<{ Body: { title?: string } }>('/api/conversations', async (request) => {
    const conv = createConversation(request.body?.title || 'New Conversation');
    return { conversation: conv };
  });

  app.patch<{ Params: { id: string }; Body: { memory_enabled?: boolean } }>(
    '/api/conversations/:id',
    async (request, reply) => {
      if (typeof request.body?.memory_enabled !== 'boolean') {
        return reply.status(400).send({ error: 'memory_enabled must be a boolean' });
      }
      const conversation = setConversationMemoryEnabled(
        request.params.id,
        request.body.memory_enabled
      );
      if (!conversation) return reply.status(404).send({ error: 'Conversation not found' });
      return { conversation };
    }
  );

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
    if (content.length > MAX_MESSAGE_CHARS) {
      return reply.status(413).send({ error: `Message must be at most ${MAX_MESSAGE_CHARS} characters` });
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

  app.delete<{ Params: { id: string } }>(
    '/api/conversations/:id/last-turn',
    async (request) => {
      forgetLastTurn(request.params.id);
      return { ok: true };
    }
  );
}
