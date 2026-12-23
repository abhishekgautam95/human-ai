import type { FastifyInstance } from 'fastify';
import { env, isGeminiConfigured, isOllamaConfigured } from '../config/env.js';

export async function healthRoutes(app: FastifyInstance) {
  app.get('/api/health', async () => {
    return {
      status: 'ok',
      service: 'human-ai-backend',
      geminiConfigured: isGeminiConfigured(),
      model: env.geminiTextModel,
      ollamaConfigured: isOllamaConfigured(),
      ollamaModel: env.ollamaModel || null,
      ollamaFallbackEnabled: env.ollamaFallbackEnabled,
      timestamp: new Date().toISOString(),
    };
  });
}
