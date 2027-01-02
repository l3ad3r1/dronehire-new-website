const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('./vendor/three.min.js');
const {createSky,makeCloudField}=require('./city-sky.js');

test('cloud field is deterministic, varied and continuous at wrap boundaries',()=>{
  const size=128,field=makeCloudField(size);
  assert.deepEqual(field,makeCloudField(size));
  let min=255,max=0,edge=0;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=4*(y*size+x),d=field[i];
    min=Math.min(min,d);max=Math.max(max,d);
    assert.equal(field[i+3],255);
    if(x===0)edge=Math.max(edge,Math.abs(d-field[4*(y*size+size-1)]));
    if(y===0)edge=Math.max(edge,Math.abs(d-field[4*((size-1)*size+x)]));
  }
  assert.ok(max-min>65);
  assert.ok(edge<12);
});

test('sky uses the shared sun direction, haze and animated cloud uniforms',()=>{
  const scene=new T.Scene(),sky=createSky(T,scene);
  assert.equal(sky.parent,scene);
  assert.equal(scene.fog.density,.00076);
  const sun=scene.children.find(o=>o.isDirectionalLight);
  const direction=sky.material.uniforms.sunDirection.value;
  assert.ok(direction.distanceTo(sun.position.clone().normalize())<1e-8);
  assert.equal(sky.material.depthWrite,false);
  sky.userData.update(2,100);
  assert.ok(sky.material.uniforms.drift.value>0);
  assert.ok(sky.material.uniforms.heightShift.value>0);
  const drift=sky.material.uniforms.drift.value;
  sky.userData.update(NaN,NaN);
  assert.equal(sky.material.uniforms.drift.value,drift);
  assert.equal(sky.material.uniforms.heightShift.value,0);
});

test('low power mode skips the second cloud sample',()=>{
  const sky=createSky(T,new T.Scene(),true);
  assert.equal(sky.material.defines.LOW_POWER,1);
  assert.equal(sky.material.uniforms.clouds.value.wrapS,T.RepeatWrapping);
  assert.equal(sky.material.uniforms.clouds.value.image.data.length,256*256*4);
});

test('night mode changes fog and illumination and restores daylight without rebuilding',()=>{
  for(const lowPower of [false,true]){
    const scene=new T.Scene(),sky=createSky(T,scene,lowPower);
    const sun=scene.children.find(o=>o.isDirectionalLight);
    const hemi=scene.children.find(o=>o.isHemisphereLight);
    const direction=sun.position.clone(),count=scene.children.length;
    const fog=scene.fog,uniforms=sky.material.uniforms;
    sky.userData.setNight(true);
    assert.equal(uniforms.night.value,1);
    assert.equal(fog.color.getHex(),0x18243a);
    assert.ok(fog.density>.00076);
    assert.ok(sun.intensity<1.04&&hemi.intensity<.70);
    assert.ok(uniforms.moonDirection.value.z<-.9);
    assert.ok(uniforms.moonDirection.value.y>0&&uniforms.moonDirection.value.y<.3);
    sky.userData.setNight(true);
    assert.equal(scene.children.length,count);
    sky.userData.setNight(false);
    assert.equal(uniforms.night.value,0);
    assert.equal(fog.color.getHex(),0xcfd6d5);
    assert.equal(fog.density,.00076);
    assert.equal(sun.intensity,1.04);
    assert.equal(hemi.intensity,.70);
    assert.deepEqual(sun.position.toArray(),direction.toArray());
  }
});
