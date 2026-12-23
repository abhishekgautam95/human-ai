import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after, beforeEach } from 'node:test';

const tempDir = mkdtempSync(join(tmpdir(), 'human-ai-ollama-test-'));
process.env.DATABASE_PATH = join(tempDir, 'test.db');
process.env.OLLAMA_BASE_URL = 'http://127.0.0.1:11434';
process.env.OLLAMA_MODEL = 'llama3.2';
process.env.OLLAMA_FALLBACK_ENABLED = 'true';

const { db } = await import('../dist/database/db.js');
const { isOllamaConfigured } = await import('../dist/config/env.js');
const { generateOllamaReply, streamOllamaReply } = await import('../dist/services/ollama/client.js');

const originalFetch = globalThis.fetch;

beforeEach(() => {
  globalThis.fetch = originalFetch;
});

after(() => {
  globalThis.fetch = originalFetch;
  db.close();
  rmSync(tempDir, { recursive: true, force: true });
});

test('isOllamaConfigured returns true when model and http URL are set', () => {
  assert.equal(isOllamaConfigured(), true);
});

test('generateOllamaReply posts expected payload including optional image', async () => {
  let capturedUrl = '';
  let capturedBody = null;

  globalThis.fetch = async (url, init) => {
    capturedUrl = String(url);
    capturedBody = JSON.parse(init.body);
    return new Response(
      JSON.stringify({ message: { content: 'Namaste from Ollama' } }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  };

  const result = await generateOllamaReply(
    'What is this?',
    [{ role: 'user', content: 'Hi' }],
    'hinglish',
    'aGVsbG8=',
    false
  );

  assert.equal(capturedUrl, 'http://127.0.0.1:11434/api/chat');
  assert.equal(capturedBody.model, 'llama3.2');
  assert.equal(capturedBody.stream, false);
  assert.equal(capturedBody.messages[0].role, 'system');
  assert.deepEqual(capturedBody.messages[2].images, ['aGVsbG8=']);
  assert.deepEqual(result, {
    reply: 'Namaste from Ollama',
    model: 'llama3.2',
    provider: 'ollama',
  });
});

test('generateOllamaReply throws a clear error on non-OK response', async () => {
  globalThis.fetch = async () => new Response('model not found', { status: 404 });
  await assert.rejects(
    () => generateOllamaReply('hello', [], 'english', undefined, false),
    /Ollama request failed \(404\): model not found/
  );
});

test('streamOllamaReply parses NDJSON token chunks across boundaries', async () => {
  const encoder = new TextEncoder();
  const chunks = [
    '{"message":{"content":"Hel"},"done":false}\n{"message":{"con',
    'tent":"lo "},"done":false}\n{"message":{"content":"world"},"done":true}\n',
  ];

  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    assert.equal(body.stream, true);
    const stream = new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    });
    return new Response(stream, {
      status: 200,
      headers: { 'content-type': 'application/x-ndjson' },
    });
  };

  const deltas = [];
  const result = await streamOllamaReply(
    'hi',
    [],
    'english',
    (text) => deltas.push(text),
    undefined,
    false
  );

  assert.deepEqual(deltas, ['Hel', 'lo ', 'world']);
  assert.deepEqual(result, {
    reply: 'Hello world',
    model: 'llama3.2',
    provider: 'ollama',
  });
});
