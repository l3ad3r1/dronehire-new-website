const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const T=require('./vendor/three.min.js');
const ctx=vm.createContext({});
for(const name of ['skyline-data','skyline'])vm.runInContext(fs.readFileSync(require.resolve('./'+name+'.js'),'utf8'),ctx);
const data=vm.runInContext('citySkylineData',ctx);

test('skyline contains measured silhouettes and seamless 125 m DEM samples',()=>{
  let count=0;
  for(let i=-1;i<=5;i++)for(let j=-1;j<=5;j++){
    const [ground,towers]=data[i+'_'+j];
    assert.equal(ground.length,441);
    for(let k=0;k<=20;k++){
      if(i<5)assert.equal(ground[21*k+20]>>2,data[(i+1)+'_'+j][0][21*k]>>2);
      if(j<5)assert.equal(ground[420+k]>>2,data[i+'_'+(j+1)][0][k]>>2);
    }
    assert.ok(towers.length<=96);
    for(const [top,bottom,...coords] of towers){
      assert.ok(top>bottom&&coords.length>=6&&coords.length%2===0);
      count++;
    }
  }
  assert.ok(count>3000);
});

test('proxy tiles hand off to streamed districts without duplicate meshes',()=>{
  const scene=new T.Scene(),update=ctx.createSkyline(T,scene);
  const meshes=scene.children[0].children;
  const tiles=new Map([['0_0',{}]]);
  const active=key=>meshes.filter(m=>m.name==='Skyline '+key&&m.visible);
  update(0,0,tiles);
  assert.equal(active('0_0').length,0);
  const west=active('-1_0')[0];
  assert.ok(west);
  tiles.set('-1_0',{});
  update(0,0,tiles);
  assert.equal(west.visible,false);
  tiles.delete('-1_0');
  update(0,0,tiles);
  assert.equal(active('-1_0')[0],west);
  for(let i=-1;i<=5;i++)for(let j=-1;j<=5;j++)update(i*2500,j*2500,new Map());
  assert.equal(west.visible,false);
  assert.equal(new Set(meshes.map(m=>m.name)).size,meshes.length);
  for(const mesh of meshes){
    const g=mesh.geometry;
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.ok(g.attributes.color.array.every(Number.isFinite));
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
    assert.ok(g.index.count<=18000);
  }
});
