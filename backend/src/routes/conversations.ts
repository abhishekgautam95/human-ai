import type { FastifyInstance } from 'fastify';
import {
  addMessage,
  createConversation,
  deleteConversation,
  forgetLastTurn,
  getMessages,
  listConversations,
  renameConversation,
  setConversationMemoryEnabled,
} from '../services/memory/memoryService.js';
import { MAX_MESSAGE_CHARS } from '../utils/validation.js';

const MAX_TITLE_CHARS = 120;

export async function conversationRoutes(app: FastifyInstance) {
  app.get('/api/conversations', async () => {
    return { conversations: listConversations() };
  });

  app.post<{ Body: { title?: string } }>('/api/conversations', async (request) => {
    const title = request.body?.title?.trim().slice(0, MAX_TITLE_CHARS) || 'New Conversation';
    const conv = createConversation(title);
    return { conversation: conv };
  });

  app.patch<{ Params: { id: string }; Body: { memory_enabled?: boolean; title?: string } }>(
    '/api/conversations/:id',
    async (request, reply) => {
      const hasMemory = request.body?.memory_enabled !== undefined;
      const hasTitle = request.body?.title !== undefined;
      if (!hasMemory && !hasTitle) {
        return reply.status(400).send({ error: 'Provide memory_enabled or title' });
      }
      if (hasMemory && typeof request.body?.memory_enabled !== 'boolean') {
        return reply.status(400).send({ error: 'memory_enabled must be a boolean' });
      }

      let conversation = null;
      if (hasTitle) {
        const trimmedTitle =
          typeof request.body?.title === 'string'
            ? request.body.title.trim().slice(0, MAX_TITLE_CHARS)
            : '';
        if (!trimmedTitle) {
          return reply.status(400).send({ error: 'title must be a non-empty string' });
        }
        conversation = renameConversation(request.params.id, trimmedTitle);
        if (!conversation) return reply.status(404).send({ error: 'Conversation not found' });
      }
      if (hasMemory) {
        conversation = setConversationMemoryEnabled(
          request.params.id,
          request.body.memory_enabled as boolean
        );
        if (!conversation) return reply.status(404).send({ error: 'Conversation not found' });
      }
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
