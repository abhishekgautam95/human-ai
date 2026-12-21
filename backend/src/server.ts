import Fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import { env } from './config/env.js';
import { healthRoutes } from './routes/health.js';
import { chatRoutes } from './routes/chat.js';
import { liveRoutes } from './routes/live.js';
import { conversationRoutes } from './routes/conversations.js';
import { memoryRoutes } from './routes/memories.js';
import { settingsRoutes } from './routes/settings.js';

const app = Fastify({ logger: true, bodyLimit: 2 * 1024 * 1024 });

await app.register(cors, {
  origin: env.allowedOrigins,
});
await app.register(websocket);

await app.register(healthRoutes);
await app.register(chatRoutes);
await app.register(liveRoutes);
await app.register(conversationRoutes);
await app.register(memoryRoutes);
await app.register(settingsRoutes);

app.setErrorHandler((error, _request, reply) => {
  app.log.error(error);
  reply.status(500).send({ error: 'Internal server error' });
});

try {
  await app.listen({ port: env.port, host: env.host });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
