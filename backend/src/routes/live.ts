import type { FastifyInstance } from 'fastify';
import { attachLiveSession } from '../services/voice/liveSession.js';

interface LiveQuery {
  language?: string;
}

export async function liveRoutes(app: FastifyInstance) {
  app.get<{ Querystring: LiveQuery }>(
    '/api/live',
    { websocket: true },
    (socket, request) => {
      const language = request.query?.language || 'hinglish';
      void attachLiveSession(socket, language, request.log);
    }
  );
}
