import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  env,
  isAllowedOrigin,
  isGeminiConfigured,
  isOllamaConfigured,
} from '../config/env.js';
import {
  generateChatReply,
  streamChatReply,
  type HistoryItem,
} from '../services/gemini/client.js';
import {
  generateOllamaReply,
  streamOllamaReply,
} from '../services/ollama/client.js';
import { addMessage } from '../services/memory/memoryService.js';
import { db } from '../database/db.js';
import {
  isSafeBase64Image,
  MAX_MESSAGE_CHARS,
  sanitizeHistory,
} from '../utils/validation.js';

interface ChatBody {
  conversationId?: string;
  message?: string;
  history?: HistoryItem[];
  language?: string;
  imageBase64?: string;
}

function parseChatRequest(request: FastifyRequest<{ Body: ChatBody }>, reply: FastifyReply) {
  const message = request.body?.message?.trim();
  if (!message) {
    reply.status(400).send({ error: 'Message is required' });
    return null;
  }
  if (message.length > MAX_MESSAGE_CHARS) {
    reply.status(413).send({ error: `Message must be at most ${MAX_MESSAGE_CHARS} characters` });
    return null;
  }

  const imageBase64 = request.body?.imageBase64;
  if (imageBase64 !== undefined && !isSafeBase64Image(imageBase64)) {
    reply.status(413).send({ error: 'Camera frame is invalid or exceeds the 1 MiB limit' });
    return null;
  }

  const conversationId = request.body?.conversationId;
  const history = sanitizeHistory(request.body?.history);
  const language = request.body?.language || 'hinglish';
  const memoryEnabled = conversationId
    ? (db.prepare(`SELECT memory_enabled FROM conversations WHERE id = ?`).get(conversationId) as { memory_enabled?: number } | undefined)?.memory_enabled !== 0
    : true;

  return { message, conversationId, history, language, imageBase64, memoryEnabled };
}

function persistTurn(conversationId: string | undefined, userMessage: string, assistantReply: string) {
  if (conversationId && assistantReply) {
    addMessage(conversationId, 'user', userMessage, 'text');
    addMessage(conversationId, 'assistant', assistantReply, 'text');
  }
}

export async function chatRoutes(app: FastifyInstance) {
  app.post<{ Body: ChatBody }>('/api/chat', async (request, reply) => {
    const parsed = parseChatRequest(request, reply);
    if (!parsed) return;
    const { message, conversationId, history, language, imageBase64, memoryEnabled } = parsed;

    try {
      if (!isGeminiConfigured() && isOllamaConfigured()) {
        const result = await generateOllamaReply(message, history, language, imageBase64, memoryEnabled);
        persistTurn(conversationId, message, result.reply);
        return reply.send({ ...result, fallback: true });
      }

      const result = await generateChatReply(message, history, language, imageBase64, memoryEnabled);
      persistTurn(conversationId, message, result.reply);
      return reply.send({ ...result, provider: 'gemini', fallback: false });
    } catch (err) {
      if (env.ollamaFallbackEnabled && isOllamaConfigured()) {
        request.log.warn(err, 'Gemini chat failed; falling back to local Ollama');
        try {
          const fallbackResult = await generateOllamaReply(message, history, language, imageBase64, memoryEnabled);
          persistTurn(conversationId, message, fallbackResult.reply);
          return reply.send({ ...fallbackResult, fallback: true });
        } catch (ollamaErr) {
          request.log.error(ollamaErr, 'Ollama fallback also failed');
        }
      }

      request.log.error(err, 'Gemini chat generation failed');
      const status =
        err instanceof Error && err.message.includes('not configured')
          ? 503
          : 502;
      return reply.status(status).send({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to generate response from Gemini',
      });
    }
  });

  app.post<{ Body: ChatBody }>('/api/chat/stream', async (request, reply) => {
    const parsed = parseChatRequest(request, reply);
    if (!parsed) return;
    const { message, conversationId, history, language, imageBase64, memoryEnabled } = parsed;

    const origin = request.headers.origin;
    if (origin && !isAllowedOrigin(origin)) {
      return reply.status(403).send({ error: 'Origin not allowed' });
    }

    reply.hijack();
    const res = reply.raw;
    const headers: Record<string, string> = {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    };
    if (origin) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers.Vary = 'Origin';
    }
    res.writeHead(200, headers);
    res.flushHeaders?.();

    const abortController = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    };
    request.raw.on('close', onClose);

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded && !abortController.signal.aborted) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    let emittedAny = false;
    const onDelta = (text: string) => {
      emittedAny = true;
      writeEvent({ type: 'delta', text });
    };

    try {
      if (!isGeminiConfigured() && isOllamaConfigured()) {
        const result = await streamOllamaReply(
          message,
          history,
          language,
          onDelta,
          imageBase64,
          memoryEnabled,
          abortController.signal
        );
        if (!abortController.signal.aborted) {
          persistTurn(conversationId, message, result.reply);
          writeEvent({ type: 'done', ...result, fallback: true });
        }
        return;
      }

      const result = await streamChatReply(
        message,
        history,
        language,
        onDelta,
        imageBase64,
        memoryEnabled,
        abortController.signal
      );
      if (!abortController.signal.aborted) {
        persistTurn(conversationId, message, result.reply);
        writeEvent({ type: 'done', ...result, provider: 'gemini', fallback: false });
      }
    } catch (err) {
      if (abortController.signal.aborted) return;

      if (!emittedAny && env.ollamaFallbackEnabled && isOllamaConfigured()) {
        request.log.warn(err, 'Gemini stream failed before output; falling back to local Ollama');
        try {
          const fallbackResult = await streamOllamaReply(
            message,
            history,
            language,
            onDelta,
            imageBase64,
            memoryEnabled,
            abortController.signal
          );
          if (!abortController.signal.aborted) {
            persistTurn(conversationId, message, fallbackResult.reply);
            writeEvent({ type: 'done', ...fallbackResult, fallback: true });
          }
          return;
        } catch (ollamaErr) {
          request.log.error(ollamaErr, 'Ollama streaming fallback also failed');
        }
      }

      request.log.error(err, 'Chat streaming failed');
      writeEvent({
        type: 'error',
        error:
          err instanceof Error
            ? err.message
            : 'Failed to stream response',
      });
    } finally {
      request.raw.off('close', onClose);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });
}
