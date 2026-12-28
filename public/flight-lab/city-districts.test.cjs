const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const T = require('./vendor/three.min.js');
const context = vm.createContext({});
for(const name of ['district-trees','monument-map','monuments']){
  vm.runInContext(fs.readFileSync(require.resolve('./'+name+'.js'),'utf8'),context);
}

for(const [site,origin,street,building,landmark,launch] of [
  ['sagar',[17.4239,78.4738],'Tank Bund Road','Telangana Secretariat',[123,920],[164,920]],
  ['charminar',[17.3616,78.4747],'Charminar Circle','Charminar',[-6,0],[21,94]],
  ['golconda',[17.3833,78.4011],'Royal Stairs','Durbar Hall',[-214,38],[220,-105]]
]){
  test(site+' has local roads, buildings, height data and solid landmark geometry',()=>{
    const load=name=>require('./'+site+'/'+name+'.json');
    const map=structuredClone(load('madhapur'));
    assert.deepEqual(map.origin,origin);
    assert.equal(map.extent,2500);
    assert.ok(map.roads.length>4000&&map.roads.some(r=>r[4]===street));
    assert.ok(map.buildings.length>20000&&map.buildings.some(b=>b[1]===building));
    assert.ok(load('relief').length===201&&load('relief').every(row=>row.length===201));
    assert.ok(load('shops').length&&load('landscape').areas.length);
    assert.equal(fs.statSync(require.resolve('./'+site+'/surface.bin')).size,750000);
    if(site==='sagar')assert.ok(map.land.some(([k,n])=>k==='water'&&n==='Hussain Sagar'));
    const mask={save(){},restore(){},beginPath(){},lineTo(){},stroke(){},arc(){},fill(){}};
    context.prepareMonuments(site,map,mask);
    if(site==='charminar')assert.ok(!map.buildings.some(b=>b[1]==='Charminar'));
    const scene=new T.Scene();
    const clearance=context.createMonuments(T,scene,site,map,()=>12.5);
    assert.ok(scene.children.length);
    for(const mesh of scene.children)assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(clearance(...landmark)>25);
    if(site==='sagar'){
      assert.ok(context.onBuddhaIsland(...launch));
      assert.ok(!context.onBuddhaIsland(160,908));
    }
    assert.equal(clearance(...launch),site==='sagar'?14.5:-Infinity);
  });
}
