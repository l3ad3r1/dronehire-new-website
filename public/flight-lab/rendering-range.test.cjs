const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const T=require('./vendor/three.min.js');
const env=vm.createContext({});
for(const file of ['district','traffic-flow','traffic-links','street-life']){
  vm.runInContext(fs.readFileSync(require.resolve('./'+file+'.js'),'utf8'),env);
}

test('street lights update instance counts and recover their exact transforms on return',()=>{
  const scene=new T.Group();
  const roads=[{kind:'primary',width:10,points:[[0,0,-80],[0,0,80]]}];
  const move=env.createStreetDetails(T,scene,roads,()=>0);
  const lights=scene.children.filter(m=>m.isInstancedMesh);
  assert.equal(lights.length,5);
  move(0,0);
  const before=lights.map(m=>Array.from(m.instanceMatrix.array));
  assert.ok(lights.every(m=>m.visible&&m.count));
  move(500,0);
  assert.deepEqual(lights.map(m=>m.visible),[true,true,false,false,false]);
  move(900,0);
  assert.ok(lights.every(m=>!m.visible));
  move(0,0);
  assert.deepEqual(lights.map(m=>Array.from(m.instanceMatrix.array)),before);
});

test('a camera turn restores offscreen traffic without resetting its progress',()=>{
  const roads=[{kind:'primary',width:10,points:[[0,0,-210],[0,0,-30]]}];
  const scene=new T.Group();
  scene.position.set(2500,0,5000);
  const life=env.createStreetLife(T,scene,roads,[],false);
  const camera=new T.PerspectiveCamera(70,1,.1,1000);
  camera.position.set(2500,4,5000);
  function draw(yaw){
    camera.rotation.y=yaw;camera.updateMatrixWorld();
    life.update(.08,0,0,camera);
    const shadows=scene.children[0].children.find(m=>m.name==='Contact shadows');
    return Array.from(shadows.instanceMatrix.array.slice(0,shadows.count*16));
  }
  const first=draw(0);
  assert.ok(first.length>0);
  assert.equal(draw(Math.PI).length,0);
  const second=draw(0);
  assert.ok(second.length>0);
  assert.notDeepEqual(second,first);
});

test('a distant block keeps its roof height and switches only outside the transition band',()=>{
  vm.runInContext(fs.readFileSync(require.resolve('./district-buildings.js'),'utf8'),env);
  const blocks=env.createDistrictBuildings(T,new T.Scene(),[{
    name:'',kind:'residential',base:10,height:21,points:[[0,0],[20,0],[20,20],[0,20]]
  }]);
  const shell=blocks.children.find(m=>m.name==='skyline');
  const near=blocks.children.filter(m=>m!==shell);
  shell.geometry.computeBoundingBox();
  assert.equal(shell.geometry.boundingBox.max.y,31);
  for(const [distance,far] of [[0,false],[510,false],[560,true],[510,true],[460,false]]){
    blocks.userData.updateLOD(-distance,0);
    assert.equal(shell.visible,far);
    assert.ok(near.length && near.every(m=>m.visible!==far));
  }
});

test('four streamed tile crossings replace the horizon without duplicate districts',()=>{
  for(const file of ['skyline-data','skyline','city-map']){
    vm.runInContext(fs.readFileSync(require.resolve('./'+file+'.js'),'utf8'),env);
  }
  const scene=new T.Scene(),update=env.createSkyline(T,scene);
  const tiles=new Map();
  for(let x=0;x<=10000;x+=100){
    const wanted=env.nearbyTiles(x,0);
    for(const key of tiles.keys())if(!wanted.has(key))tiles.delete(key);
    update(x,0,tiles);
    for(const key of wanted){
      const proxy=scene.children[0].children.find(m=>m.name==='Skyline '+key);
      assert.equal(Number(!!proxy?.visible)+Number(tiles.has(key)),1);
      tiles.set(key,{});
    }
    update(x,0,tiles);
    for(const m of scene.children[0].children)if(m.visible)assert.ok(!tiles.has(m.name.slice(8)));
  }
});
