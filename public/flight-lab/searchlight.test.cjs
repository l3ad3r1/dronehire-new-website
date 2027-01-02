const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('./vendor/three.min.js');
const {createSearchlight}=require('./searchlight.js');

test('searchlight switches without adding or removing scene lights',()=>{
  const scene=new T.Scene(), beam=createSearchlight(T,scene);
  const light=scene.children.find(o=>o.isSpotLight);
  assert.ok(light);
  assert.equal(light.intensity,0);
  assert.equal(light.castShadow,false);
  assert.ok(light.angle>0&&light.angle<.3);
  assert.ok(light.penumbra>.5&&light.penumbra<=1);
  assert.ok(light.distance>50&&light.decay>1);
  const children=scene.children.slice();
  beam.setEnabled(true);
  assert.ok(light.intensity>0);
  beam.setEnabled(false);
  assert.equal(light.intensity,0);
  assert.deepEqual(scene.children,children);
});

test('aim follows heading and gimbal pitch in world coordinates',()=>{
  const scene=new T.Scene(), beam=createSearchlight(T,scene);
  const light=scene.children.find(o=>o.isSpotLight);
  beam.setEnabled(true);
  beam.update(10,20,30,Math.PI/2,-Math.PI/6);
  assert.deepEqual(light.position.toArray(),[10,20,30]);
  const d=light.target.position.clone().sub(light.position);
  assert.ok(Math.abs(d.x-Math.sqrt(3)/2)<1e-9);
  assert.ok(Math.abs(d.y+.5)<1e-9);
  assert.ok(Math.abs(d.z)<1e-9);
  beam.update(0,0,0,0,0);
  assert.deepEqual(light.target.position.toArray(),[0,0,-1]);
});
