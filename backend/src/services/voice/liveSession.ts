import { GoogleGenAI, Modality, type LiveServerMessage, type Session } from '@google/genai';
import type { FastifyBaseLogger } from 'fastify';
import { env, isGeminiConfigured } from '../../config/env.js';
import { buildMemoryContext, getSettings } from '../memory/memoryService.js';

export interface ClientSocket {
  readyState: number;
  OPEN: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  on(event: 'message', listener: (raw: { toString(): string }) => void): void;
  on(event: 'close' | 'error', listener: () => void): void;
}

interface ClientLiveMessage {
  type: 'audio' | 'audioStreamEnd' | 'video' | 'text' | 'close';
  data?: string;
  text?: string;
}

function sendJson(ws: ClientSocket, payload: Record<string, unknown>) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export async function attachLiveSession(
  clientWs: ClientSocket,
  language: string,
  logger: FastifyBaseLogger
) {
  if (!isGeminiConfigured()) {
    sendJson(clientWs, {
      type: 'error',
      message: 'GEMINI_API_KEY is not configured in backend/.env',
    });
    clientWs.close(1008, 'API key not configured');
    return;
  }

  const ai = new GoogleGenAI({
    apiKey: env.geminiApiKey,
    httpOptions: { apiVersion: 'v1beta' },
  });

  let session: Session | null = null;
  let closed = false;

  const closeAll = () => {
    if (closed) return;
    closed = true;
    if (session) {
      try {
        session.close();
      } catch {
        // ignore close errors
      }
      session = null;
    }
  };

  const memoryContext = buildMemoryContext();
  const settings = getSettings();
  const voiceName = settings.voice_name || 'Kore';
  const voiceInstruction = [
    `You are HUMAN AI, a warm, natural, real-time voice companion. Speak concisely like a real human conversation. Understand and respond fluently in English, Hindi, or Hinglish. Preferred language: ${language}.`,
    memoryContext,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    session = await ai.live.connect({
      model: env.geminiLiveModel,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName,
            },
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: {
          parts: [
            {
              text: voiceInstruction,
            },
          ],
        },
      },
      callbacks: {
        onopen: () => {
          sendJson(clientWs, { type: 'ready', model: env.geminiLiveModel });
        },
        onmessage: (msg: LiveServerMessage) => {
          if (msg.goAway) {
            sendJson(clientWs, {
              type: 'goAway',
              timeLeft: msg.goAway.timeLeft,
            });
          }

          const content = msg.serverContent;
          if (!content) return;

          if (content.modelTurn?.parts) {
            for (const part of content.modelTurn.parts) {
              if (part.inlineData?.data) {
                sendJson(clientWs, {
                  type: 'audio',
                  data: part.inlineData.data,
                });
              }
            }
          }

          if (content.inputTranscription?.text) {
            sendJson(clientWs, {
              type: 'inputTranscription',
              text: content.inputTranscription.text,
            });
          }

          if (content.outputTranscription?.text) {
            sendJson(clientWs, {
              type: 'outputTranscription',
              text: content.outputTranscription.text,
            });
          }

          if (content.interrupted) {
            sendJson(clientWs, { type: 'interrupted' });
          }

          if (content.turnComplete) {
            sendJson(clientWs, { type: 'turnComplete' });
          }
        },
        onerror: (err) => {
          logger.error(err, 'Gemini Live session error');
          const message = err.message || 'Gemini Live connection error';
          sendJson(clientWs, {
            type: 'error',
            message,
            code: /429|quota|resource.?exhausted/i.test(message) ? 'quota' : 'upstream',
          });
        },
        onclose: (event) => {
          logger.info(
            { code: event?.code, reason: event?.reason },
            'Gemini Live session closed'
          );
          sendJson(clientWs, {
            type: 'closed',
            code: event?.code,
            reason: event?.reason,
          });
          if (clientWs.readyState === clientWs.OPEN) {
            clientWs.close(1000, 'Upstream closed');
          }
          closed = true;
        },
      },
    });
  } catch (err) {
    logger.error(err, 'Failed to connect to Gemini Live API');
    sendJson(clientWs, {
      type: 'error',
      message:
        err instanceof Error ? err.message : 'Failed to connect to Gemini Live',
    });
    clientWs.close(1011, 'Upstream connection failed');
    return;
  }

  clientWs.on('message', (raw) => {
    if (!session || closed) return;
    try {
      const msg = JSON.parse(raw.toString()) as ClientLiveMessage;
      if (msg.type === 'audio' && msg.data) {
        session.sendRealtimeInput({
          audio: {
            data: msg.data,
            mimeType: 'audio/pcm;rate=16000',
          },
        });
      } else if (msg.type === 'video' && msg.data) {
        session.sendRealtimeInput({
          video: {
            data: msg.data,
            mimeType: 'image/jpeg',
          },
        });
      } else if (msg.type === 'audioStreamEnd') {
        session.sendRealtimeInput({ audioStreamEnd: true });
      } else if (msg.type === 'text' && msg.text) {
        session.sendRealtimeInput({ text: msg.text });
      } else if (msg.type === 'close') {
        closeAll();
      }
    } catch (err) {
      logger.warn(err, 'Invalid client live message');
    }
  });

  clientWs.on('close', () => {
    closeAll();
  });

  clientWs.on('error', () => {
    closeAll();
  });
}
