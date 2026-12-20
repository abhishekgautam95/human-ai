import Fastify from 'fastify';
import cors from '@fastify/cors';
import { env } from './config/env.js';
import { healthRoutes } from './routes/health.js';
import { chatRoutes } from './routes/chat.js';

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: env.corsOrigin,
});

await app.register(healthRoutes);
await app.register(chatRoutes);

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
