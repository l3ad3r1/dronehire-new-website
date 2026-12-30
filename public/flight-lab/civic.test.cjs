const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),T=require('./vendor/three.min.js');
const ctx=vm.createContext({});
for(const file of ['district-buildings','district']){
  vm.runInContext(fs.readFileSync(require.resolve('./'+file+'.js'),'utf8'),ctx);
}
test('civic landmarks have finite geometry and matching roof collision heights',()=>{
  for(const [key,name,count] of [['4_1','Telangana Secretariat',9],['4_3','Mecca Masjid',2],['4_3','Salarjung Museum',3]]){
    const {buildings}=require('./map/'+key+'.json');
    const i=buildings.findIndex(b=>b[1]===name);
    const [kind,,h,points]=buildings[i];
    const height=h||fs.readFileSync(require.resolve('./map/'+key+'-heights.bin')).readUInt16LE(2*i)/10;
    const row={kind,name,points,height,base:10};
    const group=ctx.createDistrictBuildings(T,new T.Scene(),[row]);
    assert.equal(row.crowns.length,count);
    const mesh=group.children.find(m=>m.name==='roof');
    const pos=mesh.geometry.attributes.position;
    assert.ok(pos.array.every(Number.isFinite));
    mesh.geometry.computeBoundingBox();
    assert.ok(Math.abs(mesh.geometry.boundingBox.max.y-Math.max(...row.crowns.map(c=>c.top)))<.001);
  }
});
test('road boards share one atlas and avoid repeating adjacent street names',()=>{
  const labels=[];
  const painter={fillRect(){},strokeRect(){},fillText(name){labels.push(name);}};
  const env=vm.createContext({document:{createElement:()=>({getContext:()=>painter})}});
  vm.runInContext(fs.readFileSync(require.resolve('./district.js'),'utf8'),env);
  const scene=new T.Scene();
  env.createRoadSigns(T,scene,[[0,0,0,0,'Mint Road'],[10,0,0,0,'Mint Road'],[180,0,0,1,'Mint Road'],[360,0,0,0,'']]);
  assert.deepEqual(labels,['Mint Road']);
  assert.equal(scene.children.length,1);
  assert.equal(scene.children[0].geometry.attributes.position.count,16);
});
