import type { FastifyInstance } from 'fastify';
import {
  addMemory,
  deleteMemory,
  listMemories,
  updateMemory,
} from '../services/memory/memoryService.js';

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
      const memory = addMemory(content, request.body?.category || 'fact');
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
