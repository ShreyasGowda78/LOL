import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSE_CONFIG } from '../src/config/roseConfig.js';

test('Rose anatomy matches Section 04 exact counts', () => {
  const { anatomy, dimensions, stemPoints, leafBranches, thorns } = ROSE_CONFIG;
  const petalSum = anatomy.petalTiers.reduce((sum, tier) => sum + tier.count, 0);
  const leafSum = leafBranches.reduce((sum, br) => sum + br.leafCount, 0);

  assert.equal(anatomy.centralSpiral, 1);
  assert.equal(petalSum, 75);
  assert.equal(anatomy.totalPetals, 75);
  assert.equal(anatomy.sepals, 5);
  assert.equal(anatomy.mainStem, 1);
  assert.equal(leafBranches.length, 3);
  assert.equal(leafSum, 7);
  assert.equal(thorns.length, 6);
  assert.equal(stemPoints.length, 5);

  assert.equal(dimensions.openDiameter, 6.4);
  assert.equal(dimensions.closedBudDiameter, 1.8);
  assert.equal(dimensions.bloomHeight, 2.4);
  assert.equal(dimensions.stemLength, 5.5);
  assert.equal(dimensions.stemBaseRadius, 0.075);
  assert.equal(dimensions.stemUpperRadius, 0.12);
  assert.equal(dimensions.maxLeafLength, 1.8);
  assert.deepEqual(dimensions.center, [0, 1.2, 0]);
});
