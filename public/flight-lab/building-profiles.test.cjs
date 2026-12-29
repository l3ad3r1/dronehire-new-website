const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const T=require('./vendor/three.min.js');

test('height layers align with the source footprints and preserve surveyed fields',()=>{
  let recorded=0,levels=0,satellite=0;
  for(let i=-1;i<=5;i++)for(let j=-1;j<=5;j++){
    const key='./map/'+i+'_'+j;
    const profiles=require(key+'-profiles.json');
    const {buildings}=require(key+'.json');
    const heights=fs.readFileSync(require.resolve(key+'-heights.bin'));
    assert.equal(heights.length,2*buildings.length);
    for(const n of Object.keys(profiles))assert.ok(buildings[n]);
    buildings.forEach((b,n)=>{
      const p=profiles[n]||{},dm=heights.readUInt16LE(n*2);
      if(p.height)recorded++;
      else if(p.levels)levels++;
      if(b[2])assert.ok((p.height||p.levels)&&!dm);
      if(dm){assert.ok(dm>=25&&dm<=1000);satellite++;}
    });
  }
  assert.ok(recorded>80&&levels>600&&satellite>160000);
});

test('different residential styles share one wall material with finite geometry',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(fs.readFileSync(require.resolve('./district-buildings.js'),'utf8'),ctx);
  const rows=['brick','stone','concrete','glass'].map((material,i)=>({
    points:[[0,0],[12,0],[12,10],[0,10]].map(([x,z])=>[x+20*i,z]),
    kind:'yes',name:'',base:0,height:12,profile:{material,levels:4},styleSeed:i
  }));
  const group=ctx.createDistrictBuildings(T,new T.Scene(),rows);
  const walls=group.children.filter(m=>m.name==='residential');
  assert.equal(walls.length,1);
  assert.ok(group.children.some(m=>m.name==='glass'));
  const uv=walls[0].geometry.attributes.uv;
  const patterns=new Set(Array.from({length:uv.count},(_,i)=>Math.floor(uv.getY(i)/128)));
  assert.ok(patterns.has(3)&&patterns.has(4));
  for(const mesh of group.children)assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
});
