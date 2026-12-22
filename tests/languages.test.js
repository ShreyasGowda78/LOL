import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const languages = JSON.parse(
  readFileSync(new URL('../src/data/languages.json', import.meta.url), 'utf8')
);

test('Language dataset has exactly 117 unique languages with valid schema (Section 08)', () => {
  assert.equal(languages.length, 117);
  const codes = new Set(languages.map((l) => l.code));
  assert.equal(codes.size, 117);

  for (const entry of languages) {
    assert.equal(typeof entry.id, 'number');
    assert.ok(entry.language && entry.language.length > 0);
    assert.ok(entry.code && entry.code.length > 0);
    assert.ok(entry.text && entry.text.length > 0);
    assert.ok(entry.direction === 'ltr' || entry.direction === 'rtl');
    assert.ok(entry.font && entry.font.length > 0);
  }

  // Verify required Indian representation
  const requiredIndian = ['kn', 'hi', 'ta', 'te', 'ml', 'mr', 'bn', 'gu', 'pa', 'sa', 'ur', 'or'];
  for (const code of requiredIndian) {
    assert.ok(codes.has(code), `Missing required Indian language code: ${code}`);
  }
});
