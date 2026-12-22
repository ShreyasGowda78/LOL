import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSE_CONFIG } from '../src/config/roseConfig.js';
import { FLOWER_THEMES } from '../src/config/themes.js';

function smootherStep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c * (c * (c * 6 - 15) + 10);
}

test('Bloom sequencing matches Section 11 exact schedule', () => {
  const byId = Object.fromEntries(ROSE_CONFIG.anatomy.petalTiers.map((t) => [t.id, t]));
  assert.deepEqual([byId.guard.bloomStart, byId.guard.bloomEnd], [0.0, 0.58]);
  assert.deepEqual([byId.outer.bloomStart, byId.outer.bloomEnd], [0.08, 0.72]);
  assert.deepEqual([byId.middle.bloomStart, byId.middle.bloomEnd], [0.22, 0.86]);
  assert.deepEqual([byId.inner.bloomStart, byId.inner.bloomEnd], [0.38, 0.95]);
  assert.deepEqual([byId.core.bloomStart, byId.core.bloomEnd], [0.55, 1.0]);

  assert.equal(smootherStep(0), 0);
  assert.equal(smootherStep(0.5), 0.5);
  assert.equal(smootherStep(1), 1);
});

test('All 7 Section 23 flower themes are configured with valid hex colours', () => {
  assert.equal(FLOWER_THEMES.length, 7);
  const hexRe = /^#[0-9A-Fa-f]{6}$/;
  for (const theme of FLOWER_THEMES) {
    assert.match(theme.primary, hexRe);
    assert.match(theme.highlight, hexRe);
    assert.match(theme.shadow, hexRe);
    assert.match(theme.deep, hexRe);
    assert.match(theme.outer, hexRe);
    assert.match(theme.edge, hexRe);
  }
});
