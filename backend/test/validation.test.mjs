import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isMemoryCategory,
  isSafeBase64Image,
  MAX_HISTORY_ITEMS,
  sanitizeHistory,
} from '../dist/utils/validation.js';

test('history only retains valid recent user/model turns', () => {
  const history = sanitizeHistory([
    { role: 'system', content: 'ignore' },
    { role: 'user', content: '  hello  ' },
    { role: 'assistant', content: 'hi' },
    { role: 'user', content: '' },
  ]);
  assert.deepEqual(history, [
    { role: 'user', content: 'hello' },
    { role: 'assistant', content: 'hi' },
  ]);
});

test('history has a bounded tail and memory categories are allow-listed', () => {
  const turns = Array.from({ length: MAX_HISTORY_ITEMS + 4 }, (_, index) => ({ role: 'user', content: String(index) }));
  assert.equal(sanitizeHistory(turns).length, MAX_HISTORY_ITEMS);
  assert.equal(isMemoryCategory('pinned'), true);
  assert.equal(isMemoryCategory('arbitrary'), false);
});

test('camera payload validation rejects data URLs and accepts raw base64', () => {
  assert.equal(isSafeBase64Image('aGVsbG8='), true);
  assert.equal(isSafeBase64Image('data:image/jpeg;base64,aGVsbG8='), false);
});
