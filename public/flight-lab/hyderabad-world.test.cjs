const test = require('node:test');
const assert = require('node:assert/strict');
const THREE = require('./vendor/three.min.js');
require('./hyderabad-world.js');

test('world exposes landmarks and obstacle bounds while leaving viewpoints clear', () => {
  const scene = new THREE.Scene();
  const world = globalThis.createHyderabadWorld(THREE, scene);
  assert.ok(world.landmarks.skyline && world.landmarks.lake && world.landmarks.bridge);
  assert.ok(world.obstacles.length > 0);
  for (const { min, max } of world.obstacles) {
    assert.ok(min.every((v, i) => v < max[i]));
    for (const [x, z] of [[0, 0], [-20, -22], [16, -29], [34, -8], [36, -12]]) {
      assert.ok(x < min[0] || x > max[0] || z < min[2] || z > max[2]);
    }
  }
  assert.ok(scene.children.length > 0);
  world.dispose();
  assert.equal(scene.children.length, 0);
});
