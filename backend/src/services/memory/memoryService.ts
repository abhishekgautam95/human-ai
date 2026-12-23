import { randomUUID } from 'node:crypto';
import { db } from '../../database/db.js';

export interface ConversationRow {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  memory_enabled: number;
}

export interface MessageRow {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant';
  content: string;
  source: 'text' | 'voice';
  created_at: string;
}

export interface MemoryRow {
  id: string;
  category: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface SettingsRow {
  preferred_language: string;
  personality: string;
  voice_name: string;
}

export function listConversations(): ConversationRow[] {
  return db
    .prepare(
      `SELECT id, title, created_at, updated_at, memory_enabled
       FROM conversations
       WHERE user_id = 'default'
       ORDER BY updated_at DESC`
    )
    .all() as unknown as ConversationRow[];
}

export function createConversation(title = 'New Conversation'): ConversationRow {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO conversations (id, user_id, title) VALUES (?, 'default', ?)`
  ).run(id, title);
  return db
    .prepare(`SELECT id, title, created_at, updated_at, memory_enabled FROM conversations WHERE id = ?`)
    .get(id) as unknown as ConversationRow;
}

export function setConversationMemoryEnabled(
  id: string,
  enabled: boolean
): ConversationRow | null {
  db.prepare(
    `UPDATE conversations SET memory_enabled = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(enabled ? 1 : 0, id);
  return (
    (db
      .prepare(`SELECT id, title, created_at, updated_at, memory_enabled FROM conversations WHERE id = ?`)
      .get(id) as unknown as ConversationRow | undefined) ?? null
  );
}

export function renameConversation(
  id: string,
  title: string
): ConversationRow | null {
  db.prepare(
    `UPDATE conversations SET title = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(title, id);
  return (
    (db
      .prepare(`SELECT id, title, created_at, updated_at, memory_enabled FROM conversations WHERE id = ?`)
      .get(id) as unknown as ConversationRow | undefined) ?? null
  );
}

export function deleteConversation(id: string): void {
  db.prepare(`DELETE FROM conversations WHERE id = ?`).run(id);
}

export function forgetLastTurn(conversationId: string): void {
  // A turn is the most recent user message and any assistant reply after it.
  const lastUser = db
    .prepare(
      `SELECT rowid FROM messages WHERE conversation_id = ? AND role = 'user' ORDER BY rowid DESC LIMIT 1`
    )
    .get(conversationId) as { rowid: number } | undefined;
  if (!lastUser) return;
  db.prepare(`DELETE FROM messages WHERE conversation_id = ? AND rowid >= ?`).run(
    conversationId,
    lastUser.rowid
  );
}

export function getMessages(conversationId: string): MessageRow[] {
  return db
    .prepare(
      `SELECT id, conversation_id, role, content, source, created_at
       FROM messages
       WHERE conversation_id = ?
       ORDER BY created_at ASC, rowid ASC`
    )
    .all(conversationId) as unknown as MessageRow[];
}

export function addMessage(
  conversationId: string,
  role: 'user' | 'assistant',
  content: string,
  source: 'text' | 'voice' = 'text'
): MessageRow {
  const existing = db
    .prepare(`SELECT id, title FROM conversations WHERE id = ?`)
    .get(conversationId) as { id: string; title: string } | undefined;

  if (!existing) {
    const title = role === 'user' ? content.slice(0, 40) : 'New Conversation';
    db.prepare(
      `INSERT INTO conversations (id, user_id, title) VALUES (?, 'default', ?)`
    ).run(conversationId, title);
  } else if (existing.title === 'New Conversation' && role === 'user') {
    db.prepare(`UPDATE conversations SET title = ? WHERE id = ?`).run(
      content.slice(0, 40),
      conversationId
    );
  }

  const id = randomUUID();
  db.prepare(
    `INSERT INTO messages (id, conversation_id, role, content, source) VALUES (?, ?, ?, ?, ?)`
  ).run(id, conversationId, role, content, source);

  db.prepare(
    `UPDATE conversations SET updated_at = datetime('now') WHERE id = ?`
  ).run(conversationId);

  return db
    .prepare(
      `SELECT id, conversation_id, role, content, source, created_at FROM messages WHERE id = ?`
    )
    .get(id) as unknown as MessageRow;
}

export function listMemories(): MemoryRow[] {
  return db
    .prepare(
      `SELECT id, category, content, created_at, updated_at
       FROM memories
       WHERE user_id = 'default'
       ORDER BY updated_at DESC`
    )
    .all() as unknown as MemoryRow[];
}

export function addMemory(content: string, category = 'fact'): MemoryRow {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO memories (id, user_id, category, content) VALUES (?, 'default', ?, ?)`
  ).run(id, category, content);
  return db
    .prepare(
      `SELECT id, category, content, created_at, updated_at FROM memories WHERE id = ?`
    )
    .get(id) as unknown as MemoryRow;
}

export function updateMemory(id: string, content: string, category?: string): MemoryRow | null {
  if (category) {
    db.prepare(
      `UPDATE memories SET content = ?, category = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(content, category, id);
  } else {
    db.prepare(
      `UPDATE memories SET content = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(content, id);
  }
  const row = db
    .prepare(
      `SELECT id, category, content, created_at, updated_at FROM memories WHERE id = ?`
    )
    .get(id) as unknown as MemoryRow | undefined;
  return row ?? null;
}

export function deleteMemory(id: string): void {
  db.prepare(`DELETE FROM memories WHERE id = ?`).run(id);
}

export function getSettings(): SettingsRow {
  return db
    .prepare(
      `SELECT preferred_language, personality, voice_name FROM settings WHERE user_id = 'default'`
    )
    .get() as unknown as SettingsRow;
}

export function updateSettings(
  preferredLanguage?: string,
  personality?: string,
  voiceName?: string
): SettingsRow {
  const current = getSettings();
  const nextLang = preferredLanguage ?? current.preferred_language;
  const nextPersonality = personality ?? current.personality;
  const nextVoice = voiceName ?? current.voice_name;
  db.prepare(
    `UPDATE settings SET preferred_language = ?, personality = ?, voice_name = ?, updated_at = datetime('now') WHERE user_id = 'default'`
  ).run(nextLang, nextPersonality, nextVoice);
  return getSettings();
}

export function buildMemoryContext(query = '', enabled = true): string {
  if (!enabled) return '';
  const tokens = new Set(query.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []);
  const memories = listMemories()
    .map((memory) => {
      const relevance = [...tokens].filter((token) =>
        memory.content.toLowerCase().includes(token)
      ).length;
      return { memory, score: (memory.category === 'pinned' ? 100 : 0) + relevance };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || b.memory.updated_at.localeCompare(a.memory.updated_at))
    .slice(0, 8)
    .map((item) => item.memory);
  const settings = getSettings();
  const lines: string[] = [];
  if (settings.personality) {
    lines.push(`Personality style: ${settings.personality}`);
  }
  if (memories.length > 0) {
    lines.push('Relevant user facts & preferences:');
    for (const m of memories) {
      lines.push(`- [${m.category}] ${m.content}`);
    }
  }
  return lines.join('\n');
}
