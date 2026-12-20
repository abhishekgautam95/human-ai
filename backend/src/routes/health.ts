import type { FastifyInstance } from 'fastify';
import { env, isGeminiConfigured } from '../config/env.js';

export async function healthRoutes(app: FastifyInstance) {
  app.get('/api/health', async () => {
    return {
      status: 'ok',
      service: 'human-ai-backend',
      geminiConfigured: isGeminiConfigured(),
      model: env.geminiTextModel,
      timestamp: new Date().toISOString(),
    };
  });
}
