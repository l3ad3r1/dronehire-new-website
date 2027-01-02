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

test('Matrice rear propellers sit beneath their booms and spin opposite adjacent rotors in world space',()=>{
  const drone=make(T,'rescue');
  const axes=drone.arms.map(arm=>arm.axis);
  assert.deepEqual(Array.from(axes),[1,1,-1,-1]);
  const start=drone.arms.map(arm=>arm.hub.rotation.y);
  drone.update(.01);
  drone.model.updateMatrixWorld(true);
  const turns=drone.arms.map((arm,i)=>{
    const up=new T.Vector3(0,1,0).transformDirection(arm.hub.matrixWorld);
    assert.equal(Math.sign(up.y),arm.axis);
    const hubY=arm.hub.getWorldPosition(new T.Vector3()).y;
    const boomY=arm.hinge.getWorldPosition(new T.Vector3()).y;
    assert.equal(Math.sign(hubY-boomY),arm.axis);
    return Math.sign((arm.hub.rotation.y-start[i])*up.y);
  });
  assert.deepEqual(Array.from(turns),[1,-1,-1,1]);
});

test('rotors spool smoothly, respond to thrust and coast to a crisp stop',()=>{
  const drone=make(T,'fpv');
  const hub=drone.arms[0].hub;
  const start=hub.rotation.y;
  drone.update(.05);
  const first=hub.rotation.y-start;
  drone.update(.05);
  const second=hub.rotation.y-start-first;
  assert.ok(Math.abs(second)>Math.abs(first));
  drone.update(1,0,{thrust:8.829});
  const a=hub.rotation.y;
  drone.update(.1,0,{thrust:8.829});
  const hover=Math.abs(hub.rotation.y-a);
  const b=hub.rotation.y;
  drone.update(.5,0,{thrust:17.658});
  assert.ok(Math.abs(hub.rotation.y-b)/.5>hover/.1);
  drone.motors(false);
  const stopped=hub.rotation.y;
  drone.update(.1);
  assert.notEqual(hub.rotation.y,stopped);
  drone.update(3);
  const settled=hub.rotation.y;
  drone.update(.1);
  assert.ok(Math.abs(hub.rotation.y-settled)<1e-8);
  drone.power(false);
  drone.update(.5);
  assert.ok(Math.abs(hub.rotation.y-settled)<1e-8);
});

test('folding immediately stops rotor motion and rate inputs differentiate motors',()=>{
  const drone=make(T,'agri');
  drone.update(1);
  const before=drone.arms.map(a=>a.hub.rotation.y);
  drone.update(.1,0,{thrust:8.829,rollRate:2,pitchRate:1,yawRate:.5});
  const speeds=drone.arms.map((a,i)=>Math.abs(a.hub.rotation.y-before[i]));
  assert.ok(Math.max(...speeds)-Math.min(...speeds)>.1);
  drone.arms[0].setExtension(0);
  const stopped=drone.arms.map(a=>a.hub.rotation.y);
  drone.update(.5);
  assert.deepEqual(drone.arms.map(a=>a.hub.rotation.y),stopped);
});

test('positive pitch and roll speed up the lifting side of the airframe',()=>{
  for(const id of ['fpv','agri','rescue']){
    const drone=make(T,id);
    function motion(rates){
      const start=drone.arms.map(a=>a.hub.rotation.y);
      drone.update(.1,0,rates);
      return drone.arms.map((a,i)=>Math.abs(a.hub.rotation.y-start[i]));
    }
    const pitch=motion({pitchRate:1});
    assert.ok(pitch[0]>pitch[2]&&pitch[1]>pitch[3],id);
    const roll=motion({rollRate:1});
    assert.ok(roll[1]>roll[0]&&roll[3]>roll[2],id);
  }
});

test('Agras mist fades and trails motion in the aircraft frame',()=>{
  const drone=make(T,'agri');
  const mist=drone.model.getObjectByName('Water spray');
  const drops=drone.model.getObjectByName('Water droplets');
  assert.ok(mist.material.map && drops.material.map);
  assert.ok(mist.geometry.attributes.lifeAlpha);
  const shader={vertexShader:'void main() { #include <begin_vertex> }',
    fragmentShader:'void main() { #include <alphatest_fragment> }'};
  mist.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/vLifeAlpha = lifeAlpha/);
  assert.match(shader.fragmentShader,/diffuseColor.a \*= vLifeAlpha/);
  drone.payload(true);
  drone.update(.3);
  const stationary=mist.geometry.attributes.position.array.slice();
  drone.payload(false);drone.payload(true);
  drone.update(.3,0,{vx:0,vz:-5,yaw:0,pitch:0,roll:0});
  const moving=mist.geometry.attributes.position.array;
  assert.ok(moving[2]>stationary[2]);
  assert.ok(mist.geometry.attributes.lifeAlpha.array.some(a=>a>0&&a<1));
  drone.payload(false);
  assert.equal(mist.visible,false);
});

test('Matrice spotlight pivots with camera pitch',()=>{
  const drone=make(T,'rescue');
  const pivot=drone.model.getObjectByName('Spotlight pitch pivot');
  assert.ok(pivot);
  drone.update(.1,-.7);
  assert.equal(pivot.rotation.x,-.7);
  drone.update(.1,-5);
  assert.equal(pivot.rotation.x,-Math.PI/2);
});
