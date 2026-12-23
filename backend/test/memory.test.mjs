import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after } from 'node:test';

const tempDir = mkdtempSync(join(tmpdir(), 'human-ai-memory-test-'));
process.env.DATABASE_PATH = join(tempDir, 'test.db');

const { db } = await import('../dist/database/db.js');
const {
  addMemory,
  addMessage,
  buildMemoryContext,
  createConversation,
  forgetLastTurn,
  getMessages,
  getSettings,
  renameConversation,
  setConversationMemoryEnabled,
  updateSettings,
} = await import('../dist/services/memory/memoryService.js');

after(() => {
  db.close();
  rmSync(tempDir, { recursive: true, force: true });
});

test('memory toggle controls buildMemoryContext output', () => {
  addMemory('User prefers concise Hindi answers', 'pinned');
  const enabled = buildMemoryContext('anything', true);
  assert.match(enabled, /User prefers concise Hindi answers/);
  assert.equal(buildMemoryContext('anything', false), '');
});

test('buildMemoryContext ranks pinned and relevant memories and caps at 8', () => {
  for (let i = 1; i <= 10; i += 1) {
    addMemory(`Coffee note number ${i}`, 'fact');
  }
  addMemory('Unrelated garden detail', 'fact');
  const context = buildMemoryContext('coffee note', true);
  const bulletLines = context.split('\n').filter((line) => line.startsWith('- '));
  assert.equal(bulletLines.length, 8);
  assert.match(bulletLines[0], /\[pinned\]/);
  assert.doesNotMatch(context, /Unrelated garden detail/);
});

test('setConversationMemoryEnabled persists per conversation', () => {
  const conv = createConversation('Private chat');
  assert.equal(conv.memory_enabled, 1);
  const updated = setConversationMemoryEnabled(conv.id, false);
  assert.equal(updated?.memory_enabled, 0);
});

test('renameConversation updates title and returns null for missing id', () => {
  const conv = createConversation('Old title');
  const renamed = renameConversation(conv.id, 'Renamed chat');
  assert.equal(renamed?.title, 'Renamed chat');
  assert.equal(renameConversation('missing-id', 'Nope'), null);
});

test('forgetLastTurn removes latest user turn and trailing assistant reply only', () => {
  const conv = createConversation('Turn test');
  addMessage(conv.id, 'user', 'First question', 'text');
  addMessage(conv.id, 'assistant', 'First answer', 'text');
  addMessage(conv.id, 'user', 'Second question', 'text');
  addMessage(conv.id, 'assistant', 'Second answer', 'text');

  forgetLastTurn(conv.id);
  const remaining = getMessages(conv.id);
  assert.deepEqual(
    remaining.map((m) => [m.role, m.content]),
    [
      ['user', 'First question'],
      ['assistant', 'First answer'],
    ]
  );
});

test('settings update persists language, personality, and voice_name', () => {
  const updated = updateSettings('hindi', 'calm and helpful', 'Aoede');
  assert.deepEqual(
    { ...updated },
    {
      preferred_language: 'hindi',
      personality: 'calm and helpful',
      voice_name: 'Aoede',
    }
  );
  assert.deepEqual({ ...getSettings() }, { ...updated });
});
