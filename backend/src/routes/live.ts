import type { FastifyInstance } from 'fastify';
import { attachLiveSession } from '../services/voice/liveSession.js';
import { isAllowedOrigin } from '../config/env.js';

interface LiveQuery {
  language?: string;
}

export async function liveRoutes(app: FastifyInstance) {
  app.get<{ Querystring: LiveQuery }>(
    '/api/live',
    { websocket: true },
    (socket, request) => {
      if (!isAllowedOrigin(request.headers.origin)) {
        request.log.warn({ origin: request.headers.origin }, 'Rejected live WebSocket origin');
        socket.close(1008, 'Origin not allowed');
        return;
      }
      const language = request.query?.language || 'hinglish';
      void attachLiveSession(socket, language, request.log);
    }
  );
}
