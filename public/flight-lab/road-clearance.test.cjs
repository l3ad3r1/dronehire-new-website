const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const context = vm.createContext({});
vm.runInContext(fs.readFileSync(require.resolve('./district-trees.js'), 'utf8'), context);
const createRoadClearance = context.createRoadClearance;

test('rock footprints clear road edges, ends and diagonal segments across cells', () => {
  const clear = createRoadClearance([{ width: 8, points: [[-40, 0, -40], [40, 0, 40]] }]);
  assert.equal(clear(0, 0, 2), false);
  assert.equal(clear(0, 7, 2), false);
  assert.equal(clear(0, 12, 2), true);
  assert.equal(clear(45, 45, 2), false);
  assert.equal(clear(50, 50, 2), true);
});

test('mapped road centres are always excluded', () => {
  const { roads } = require('./madhapur.json');
  const paths = roads.map(([,width,,,,points]) => ({ width, points: points.map(([x,z]) => [x,0,z]) }));
  const clear = createRoadClearance(paths);
  for (const { points } of paths) {
    for (const [x,,z] of points) assert.equal(clear(x,z,1), false);
  }
});

test('rendered granite stays off real district roads even with an all-rock cover map', () => {
  const T = require('./vendor/three.min.js');
  const { roads, extent } = require('./madhapur.json');
  const paths = roads.map(([,width,,,,points]) => ({width, points: points.map(([x,z]) => [x,0,z])}));
  const clear = createRoadClearance(paths);
  const paint = {beginPath(){}, moveTo(){}, lineTo(){}, stroke(){}, fillRect(){}};
  context.document = {createElement: () => ({getContext: () => paint})};
  const group = context.createDistrictTrees(T, new T.Scene(), () => 0, () => 'rock', extent, null, paths);
  const matrix = new T.Matrix4(), position = new T.Vector3(), scale = new T.Vector3();
  let count = 0;
  for (const mesh of group.children) {
    if (!(mesh.material instanceof T.MeshLambertMaterial)) continue;
    for (let i=0; i<mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      position.setFromMatrixPosition(matrix);
      scale.setFromMatrixScale(matrix);
      assert.ok(clear(position.x, position.z, Math.max(scale.x,scale.z)));
      count++;
    }
  }
  assert.ok(count >= 15000);
});
