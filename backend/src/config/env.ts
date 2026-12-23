import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 3001),
  host: process.env.HOST || '127.0.0.1',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  allowedOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiTextModel: process.env.GEMINI_TEXT_MODEL || 'gemini-3.5-flash-lite',
  geminiLiveModel: process.env.GEMINI_LIVE_MODEL || 'gemini-4-live',
  ollamaBaseUrl: (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/+$/, ''),
  ollamaModel: (process.env.OLLAMA_MODEL || '').trim(),
  ollamaFallbackEnabled: process.env.OLLAMA_FALLBACK_ENABLED === 'true',
  databasePath: process.env.DATABASE_PATH || '../database/human_ai.db',
};

export function isAllowedOrigin(origin: string | undefined): boolean {
  // Origin is absent for non-browser loopback clients only.
  if (!origin) return env.host === '127.0.0.1' || env.host === 'localhost';
  return env.allowedOrigins.includes(origin);
}

export function isGeminiConfigured(): boolean {
  return (
    Boolean(env.geminiApiKey) &&
    env.geminiApiKey !== 'your_gemini_api_key_here'
  );
}

export function isOllamaConfigured(): boolean {
  if (!env.ollamaModel) return false;
  try {
    const url = new URL(env.ollamaBaseUrl);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
