const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('./vendor/three.min.js');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const createMavic = runInNewContext(readFileSync(require.resolve('./mavic.js'), 'utf8') + '\ncreateMavic');

test('unfolded airframe matches the Mavic 3 Pro dimensions without propellers', () => {
  const {model} = createMavic(T);
  const bounds = new T.Box3();
  model.updateMatrixWorld();
  for (const part of model.children) {
    if (part.name !== 'Propeller') bounds.expandByObject(part);
  }
  const size = bounds.getSize(new T.Vector3());
  const mm = [size.z, size.x, size.y].map(m=>m*1000);
  [347.5, 290.8, 107.7].forEach((n,i)=>assert.ok(Math.abs(mm[i]-n)<.5, mm.join(', ')));
});

test('opposing propellers spin in pairs and the gimbal tracks pitch', () => {
  const {model,update} = createMavic(T);
  const rotors = model.children.filter(p=>p.name==='Propeller');
  const angles = rotors.map(p=>p.rotation.y);
  update(1/60,-.28);
  const changes = rotors.map((p,i)=>p.rotation.y-angles[i]);
  assert.equal(changes.length,4);
  assert.equal(changes.filter(d=>d>0).length,2);
  assert.equal(changes.filter(d=>d<0).length,2);
  assert.equal(model.getObjectByName('Three-camera stabilizer').rotation.x,-.28);
});

test('folding moves motor hubs and locks the motors until all four blades are deployed',()=>{
  const aircraft=createMavic(T);
  const arm=aircraft.arms[0],hub=arm.hub;
  const extended=hub.position.clone();
  aircraft.power(false);
  arm.setExtension(0);arm.setBlades(0);
  assert.ok(extended.distanceTo(hub.position)>100);
  function rotates(){
    const angle=hub.rotation.y;
    aircraft.motors(true);
    aircraft.update(.1);
    return angle!==hub.rotation.y;
  }
  assert.equal(rotates(),false);
  aircraft.power(true);
  assert.equal(rotates(),false);
  arm.setExtension(1);
  assert.ok(extended.distanceTo(hub.position)<.001);
  assert.equal(rotates(),false);
  arm.setBlades(1);
  assert.equal(rotates(),true);
  aircraft.power(false);
  assert.equal(rotates(),false);
});
