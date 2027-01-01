const test=require('node:test');
const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const {readFileSync}=require('node:fs');
const T=require('./vendor/three.min.js');
const make=runInNewContext(readFileSync(require.resolve('./fleet-models.js'),'utf8')+'\ncreateFleetDrone');

for(const id of ['fpv','agri','rescue']){
  test(id+' batches finite geometry and uses glossy optics',()=>{
    const drone=make(T,id);
    let meshes=0,gloss=0;
    drone.model.traverse(part=>{
      if(!part.isMesh)return;
      meshes++;
      if(part.material.shininess>100)gloss++;
      for(const attribute of Object.values(part.geometry.attributes)){
        assert.ok(attribute.array.every(Number.isFinite));
      }
    });
    assert.ok(gloss>=1);
    assert.ok(meshes<70,'details should remain batched');
  });
  test(id+' retains four interactive motors through a preflight cycle',()=>{
    const drone=make(T,id);
    assert.equal(drone.arms.length,4);
    drone.power(false);
    for(const arm of drone.arms){
      arm.setExtension(0);
      arm.setBlades(0);
      const folded=arm.hinge.rotation.y;
      if(id==='fpv'){
        assert.equal(arm.extension,1);
        assert.equal(arm.hub.visible,false);
      }
      arm.setExtension(1);
      arm.setBlades(1);
      if(id==='fpv'){
        assert.equal(arm.hinge.rotation.y,folded);
        assert.equal(arm.hub.visible,true);
        assert.equal(arm.hub.children.filter(child=>child.isGroup).length,3);
      }else assert.notEqual(arm.hinge.rotation.y,folded);
    }
    const rotor=drone.arms[0].hub;
    const before=rotor.rotation.y;
    drone.update(.05);
    assert.equal(rotor.rotation.y,before);
    drone.power(true);
    drone.motors(true);
    drone.update(.05);
    assert.notEqual(rotor.rotation.y,before);
  });
}

test('water spray moves only when engaged and shuts off with motors',()=>{
  const drone=make(T,'agri');
  const spray=drone.model.getObjectByName('Water spray');
  assert.equal(spray.visible,false);
  drone.payload(true);
  assert.equal(spray.visible,true);
  drone.update(.1);
  const points=spray.geometry.attributes.position.array;
  const first=points.slice();
  drone.update(.1);
  assert.notDeepEqual(points,first);
  drone.motors(false);
  drone.payload(true);
  assert.equal(spray.visible,false);
});
