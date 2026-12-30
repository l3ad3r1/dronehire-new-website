const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('./vendor/three.min.js');
const vm=require('node:vm'),fs=require('node:fs');
const env=vm.createContext({});
vm.runInContext(fs.readFileSync(require.resolve('./curb-details.js'),'utf8'),env);
const main={width:8,kind:'primary',oneway:1,points:Array.from({length:5},(_,i)=>[i*10,0,0])};
function build(roads=[main],cover=()=>'open',grid=new Map(),ground=()=>0){
  const scene=new T.Group();
  const curbs=env.createCurbDetails(T,scene,roads,ground,cover,1250,grid);
  curbs.update(0,0);
  return {scene,...curbs};
}

test('bus shelter roof blocks low flight, leaving the pedestrian route and carriageway open',()=>{
  const {scene,clearance,update}=build();
  assert.equal(scene.children.length,2);
  assert.equal(scene.getObjectByName('Bus shelters').count,1);
  assert.equal(scene.getObjectByName('Storm drains').count,2);
  assert.equal(clearance(24,-6.55),2.78);
  assert.equal(clearance(24,-4.78),-Infinity);
  assert.equal(clearance(24,0),-Infinity);
  update(170,0);
  assert.equal(scene.getObjectByName('Storm drains').visible,false);
  assert.equal(scene.getObjectByName('Bus shelters').visible,true);
  update(420,0);
  assert.ok(scene.children.every(m=>!m.visible));
  update(24,0);
  assert.ok(scene.children.every(m=>m.visible));
});

test('reversed one-way roads use the opposite side',()=>{
  const {clearance}=build([{...main,oneway:-1}]);
  assert.equal(clearance(24,6.55),2.78);
  assert.equal(clearance(24,-6.55),-Infinity);
});

test('side streets, works, bridges and service roads stay clear of furniture',()=>{
  const side={kind:'service',width:4,points:[[24,0,-10],[24,0,0],[24,0,10]]};
  assert.equal(build([main,side]).scene.children.length,0);
  for(const attrs of [{works:true},{bridge:true},{kind:'service'}]){
    assert.equal(build([{...main,...attrs}]).scene.children.length,0);
  }
});

test('no shelter on water, steep slopes, signed entrances or a building touching the slab',()=>{
  for(const land of ['water','building','parking','park']){
    assert.equal(build([main],()=>land).clearance(24,-6.55),-Infinity);
  }
  assert.equal(build([main],undefined,undefined,x=>x*.25).clearance(24,-6.55),-Infinity);
  const grid=new Map([[-256,[{bounds:{min:{x:26,y:-9},max:{x:28,y:-6}}}]]]);
  assert.equal(build([main],undefined,grid).clearance(24,-6.55),-Infinity);
});

test('a skew crossing reserves both ramp and approach space for pedestrians',()=>{
  const scene=new T.Group();
  const junctions=new Map([[main,{arms:[{start:16,end:22}]}]]);
  env.createCurbDetails(T,scene,[main],()=>0,()=>'open',1250,new Map(),junctions);
  assert.equal(scene.children.length,0);
});
