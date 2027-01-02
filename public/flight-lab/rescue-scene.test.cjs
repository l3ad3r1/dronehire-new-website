const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('./vendor/three.min.js');
const {createRescueScene}=require('./rescue-scene.js');

test('incident leaves the launch corridor clear and reports slab heights',()=>{
  const group=new T.Group(), scene=createRescueScene(T,group,()=>12);
  assert.equal(scene.clearance(0,0),-Infinity);
  assert.equal(scene.clearance(0,5),-Infinity);
  assert.ok(scene.clearance(0,-32)>14);
  assert.ok(scene.clearance(-16,-15)>13);
  assert.equal(scene.clearance(40,-30),-Infinity);
  assert.ok(group.children.length<70);
});

test('scene follows ground heights and animates beacons and waving arms',()=>{
  const group=new T.Group(), scene=createRescueScene(T,group,(x,z)=>20+x*.1);
  const people=group.children.filter(o=>o.isGroup);
  assert.equal(people.length,3);
  assert.equal(people[0].position.y,19.2);
  const arm=people[0].children.find(o=>o.isGroup);
  const before=arm.rotation.z;
  const beacons=group.children.filter(o=>o.material?.emissive?.getHex()===0xff2413);
  assert.ok(beacons.length);
  const brightness=beacons[0].material.emissiveIntensity;
  scene.update(.19);
  assert.notEqual(arm.rotation.z,before);
  assert.notEqual(beacons[0].material.emissiveIntensity,brightness);
  assert.ok(Number.isFinite(scene.clearance(0,-32)));
});

test('search targets use local chest heights and confirmations can be reset',()=>{
  const group=new T.Group(), scene=createRescueScene(T,group,(x,z)=>20+x*.1);
  assert.deepEqual(scene.targets.map(({x,z})=>[x,z]),[[-8,-20],[8,-21],[0,-43]]);
  for(const target of scene.targets)assert.equal(target.y,20+target.x*.1+1.12);
  const signals=group.children.filter(o=>o.isGroup).map(person=>person.children.at(-1));
  assert.ok(signals.every(signal=>!signal.visible));
  assert.equal(scene.setFound(1),true);
  assert.deepEqual(signals.map(signal=>signal.visible),[false,true,false]);
  assert.equal(scene.setFound(-1),false);
  assert.equal(scene.setFound('length'),false);
  scene.resetFound();
  assert.ok(signals.every(signal=>!signal.visible));
});
