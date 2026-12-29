const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const streetCamera=require('node:vm').runInNewContext(readFileSync(__dirname+'/street-camera.js','utf8')+';streetCamera');
const road={name:'Main Road',width:6,points:[[0,5,0],[10,6,0],[10,7,10]]};
const tiles=new Map([['1_0',{cx:2500,cz:0,world:{roads:[
  {...road,bridge:true,name:'Flyover'},road
]}}]]);
test('street camera uses the ground road, tile offset and interpolated elevation',()=>{
  const eye=streetCamera(tiles,2505,0,Math.PI/2);
  assert.equal(eye.name,'Main Road');
  assert.equal(eye.x,2505);
  assert.equal(eye.y,7.15);
  assert.equal(eye.z,-3.25);
  eye.step(10);
  assert.equal(eye.z,5);
  eye.step(10);
  assert.equal(eye.next,false);
  assert.equal(eye.z,10);
  eye.step(-40);
  assert.equal(eye.back,false);
});
test('facing west reverses street travel and shoulder',()=>{
  const eye=streetCamera(tiles,2505,0,-Math.PI/2);
  assert.equal(eye.z,3.25);
  eye.step(10);
  assert.equal(eye.x,2500);
  assert.equal(eye.next,false);
  assert.equal(streetCamera(new Map(),0,0,0),null);
});
