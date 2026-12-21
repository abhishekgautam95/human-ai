import type { HistoryItem } from '../services/gemini/client.js';

export const MAX_MESSAGE_CHARS = 8_000;
export const MAX_HISTORY_ITEMS = 12;
export const MAX_HISTORY_ITEM_CHARS = 4_000;
export const MAX_IMAGE_BASE64_CHARS = 1_400_000; // about 1 MiB of JPEG data
export const MEMORY_CATEGORIES = ['fact', 'preference', 'context', 'pinned'] as const;

export function isMemoryCategory(value: string): value is (typeof MEMORY_CATEGORIES)[number] {
  return MEMORY_CATEGORIES.includes(value as (typeof MEMORY_CATEGORIES)[number]);
}

export function sanitizeHistory(value: unknown): HistoryItem[] {
  if (!Array.isArray(value)) return [];
  return value.slice(-MAX_HISTORY_ITEMS).flatMap((item): HistoryItem[] => {
    if (!item || typeof item !== 'object') return [];
    const candidate = item as { role?: unknown; content?: unknown };
    if ((candidate.role !== 'user' && candidate.role !== 'assistant') || typeof candidate.content !== 'string') {
      return [];
    }
    const content = candidate.content.trim().slice(0, MAX_HISTORY_ITEM_CHARS);
    return content ? [{ role: candidate.role, content }] : [];
  });
}

export function isSafeBase64Image(value: unknown): value is string {
  return typeof value === 'string'
    && value.length > 0
    && value.length <= MAX_IMAGE_BASE64_CHARS
    && /^[A-Za-z0-9+/]+={0,2}$/.test(value);
}
