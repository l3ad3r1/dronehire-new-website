const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const T = require('./vendor/three.min.js');

function create(scene=new T.Scene()) {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(require.resolve('./district-buildings.js'), 'utf8'), context);
  const rows = ['residential', 'office', 'office'].map((kind, i) => ({
    kind, name: '', base: 0, height: 15, styleSeed: i,
    points: [[0, 0], [20, 0], [20, 20], [0, 20]].map(([x, z]) => [x + i * 30, z])
  }));
  return context.createDistrictBuildings(T, scene, rows);
}

test('weathered finishes remain deterministic and share the existing batches', () => {
  const first = create(), second = create();
  assert.deepEqual(first.children.map(m => m.name).sort(), second.children.map(m => m.name).sort());
  for (const name of ['residential', 'glass', 'roof']) {
    const a = first.children.find(m => m.name === name).material.map;
    const b = second.children.find(m => m.name === name).material.map;
    assert.ok(Buffer.from(a.image.data).equals(Buffer.from(b.image.data)));
    assert.equal(a.generateMipmaps, true);
    assert.equal(a.wrapS, T.RepeatWrapping);
    assert.ok(a.image.data.some((v, i) => i % 4 !== 3 && v < 160));
  }
});

test('glass adds view-dependent pane reflections without an extra mesh', () => {
  const group = create();
  const glass = group.children.filter(m => m.name === 'glass');
  assert.equal(glass.length, 1);
  const shader = { fragmentShader: '#include <envmap_fragment>' };
  glass[0].material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /reflect\(/);
  assert.match(shader.fragmentShader, /vUv/);
  assert.match(shader.fragmentShader, /glancing/);
  group.userData.updateLOD(1000, 0);
  assert.equal(glass[0].visible, false);
  group.userData.updateLOD(0, 0);
  assert.equal(glass[0].visible, true);
});


test('glass and sky share one drifting cloud field on desktop only',()=>{
  const {createSky}=require('./city-sky.js');
  for(const lowPower of [false,true]){
    const scene=new T.Scene(),sky=createSky(T,scene,lowPower);
    const mesh=create(scene).children.find(m=>m.name==='glass');
    const shader={uniforms:{},fragmentShader:'#include <envmap_fragment>'};
    mesh.material.onBeforeCompile(shader);
    if(lowPower){
      assert.equal(shader.uniforms.clouds,undefined);
      assert.equal(mesh.material.defines?.REFLECT_CLOUDS,undefined);
    }else{
      assert.equal(shader.uniforms.clouds,sky.material.uniforms.clouds);
      assert.equal(mesh.material.defines.REFLECT_CLOUDS,1);
      sky.userData.update(1,100);
      assert.ok(shader.uniforms.drift.value>0);
    }
  }
});
