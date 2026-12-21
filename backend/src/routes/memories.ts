import type { FastifyInstance } from 'fastify';
import {
  addMemory,
  deleteMemory,
  listMemories,
  updateMemory,
} from '../services/memory/memoryService.js';
import { isMemoryCategory, MAX_MESSAGE_CHARS } from '../utils/validation.js';

export async function memoryRoutes(app: FastifyInstance) {
  app.get('/api/memories', async () => {
    return { memories: listMemories() };
  });

  app.post<{ Body: { content?: string; category?: string } }>(
    '/api/memories',
    async (request, reply) => {
      const content = request.body?.content?.trim();
      if (!content) {
        return reply.status(400).send({ error: 'Memory content is required' });
      }
      if (content.length > MAX_MESSAGE_CHARS) {
        return reply.status(413).send({ error: `Memory must be at most ${MAX_MESSAGE_CHARS} characters` });
      }
      const category = request.body?.category || 'fact';
      if (!isMemoryCategory(category)) {
        return reply.status(400).send({ error: 'Invalid memory category' });
      }
      const memory = addMemory(content, category);
      return { memory };
    }
  );

  app.patch<{
    Params: { id: string };
    Body: { content?: string; category?: string };
  }>('/api/memories/:id', async (request, reply) => {
    const content = request.body?.content?.trim();
    if (!content) {
      return reply.status(400).send({ error: 'Memory content is required' });
    }
    if (content.length > MAX_MESSAGE_CHARS) {
      return reply.status(413).send({ error: `Memory must be at most ${MAX_MESSAGE_CHARS} characters` });
    }
    if (request.body?.category && !isMemoryCategory(request.body.category)) {
      return reply.status(400).send({ error: 'Invalid memory category' });
    }
    const updated = updateMemory(request.params.id, content, request.body?.category);
    if (!updated) {
      return reply.status(404).send({ error: 'Memory not found' });
    }
    return { memory: updated };
  });

  app.delete<{ Params: { id: string } }>('/api/memories/:id', async (request) => {
    deleteMemory(request.params.id);
    return { ok: true };
  });
}
