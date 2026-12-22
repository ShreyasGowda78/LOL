import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSE_CONFIG } from '../src/config/roseConfig.js';

test('Particle allocation sums strictly to 22,186 (Section 07)', () => {
  const a = ROSE_CONFIG.particles.allocation;
  const total = Object.values(a).reduce((sum, n) => sum + n, 0);

  assert.equal(a.centralSpiral + a.corePetals, 2800);
  assert.equal(a.innerPetals, 3600);
  assert.equal(a.middlePetals, 4500);
  assert.equal(a.outerPetals, 5200);
  assert.equal(a.guardPetals, 2800);
  assert.equal(a.stem, 1300);
  assert.equal(a.leaves, 1500);
  assert.equal(a.sepals, 350);
  assert.equal(a.thorns, 136);
  assert.equal(total, 22186);
});

test('Adaptive quality presets match Section 25 targets', () => {
  const q = ROSE_CONFIG.qualityPresets;
  assert.equal(q.low.phrases, 4000);
  assert.equal(q.medium.phrases, 10000);
  assert.equal(q.high.phrases, 18000);
  assert.equal(q.ultra.phrases, 22186);
  assert.equal(q.low.pixelRatioCap, 1.0);
  assert.equal(q.medium.pixelRatioCap, 1.25);
  assert.equal(q.high.pixelRatioCap, 1.5);
  assert.equal(q.ultra.pixelRatioCap, 2.0);
});
