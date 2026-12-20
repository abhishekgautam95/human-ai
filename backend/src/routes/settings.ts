import type { FastifyInstance } from 'fastify';
import { getSettings, updateSettings } from '../services/memory/memoryService.js';

export async function settingsRoutes(app: FastifyInstance) {
  app.get('/api/settings', async () => {
    return { settings: getSettings() };
  });

  app.put<{
    Body: {
      preferred_language?: string;
      personality?: string;
      voice_name?: string;
    };
  }>('/api/settings', async (request) => {
    const settings = updateSettings(
      request.body?.preferred_language,
      request.body?.personality,
      request.body?.voice_name
    );
    return { settings };
  });
}
