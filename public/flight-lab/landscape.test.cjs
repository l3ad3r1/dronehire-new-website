const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const T = require('./vendor/three.min.js');
const {tracks, areas} = require('./landscape.json');

test('mapped Metro decks follow the district alignment and clear flyovers', () => {
  const scope = {};
  for (const name of ['district-trees', 'district-metro']) {
    vm.runInNewContext(fs.readFileSync(require.resolve('./'+name+'.js'),'utf8'), scope);
  }
  assert.ok(tracks.flat().every(p => p.every(n => Math.abs(n)<=2500)));
  const scene = new T.Scene();
  const clear = scope.createMetro(T,scene,tracks,()=>0,[
    {width:10,points:[[130,18,-653],[200,18,-653]]}
  ]);
  assert.ok(clear(165,-653)>24);
  assert.equal(clear(300,800),-Infinity);
  assert.ok(scene.children[0].children.length);
  scene.children[0].children.forEach(mesh=>assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite)));
});

test('outdoor amenities have usable marking frames', () => {
  for(const k of ['parking','school','tennis','soccer'])assert.ok(areas.some(([type])=>type===k));
  for (const [,points,frame] of areas) {
    assert.ok(points.length>=3);
    assert.equal(frame.length,4);
    assert.ok(frame.flat().every(Number.isFinite));
  }
});
