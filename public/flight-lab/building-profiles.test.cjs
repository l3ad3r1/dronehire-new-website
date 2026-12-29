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

test('street photos attach to the three mapped facades with valid image coordinates',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(fs.readFileSync(require.resolve('./district-buildings.js'),'utf8'),ctx);
  const rows=[['0_-1',0],['0_0',49],['0_0',2]].map(([tile,i])=>{
    const [kind,name,,points]=require('./map/'+tile+'.json').buildings[i];
    return {kind,name,points,base:2,height:24};
  });
  class TextureLoader {
    load(path,onLoad){
      assert.ok(fs.existsSync(require.resolve('./'+path)));
      onLoad();
      return new T.Texture();
    }
  }
  const group=ctx.createDistrictBuildings({...T,TextureLoader},new T.Scene(),rows);
  for(const id of ['cyber','ikea','inorbit']){
    const mesh=group.children.find(m=>m.name===id);
    assert.ok(mesh?.material.visible,id);
    assert.ok(mesh.geometry.attributes.uv.array.every(v=>v>=0 && v<=1));
    assert.equal(mesh.geometry.attributes.position.count,id==='cyber'?152:4);
  }
});

test('Deccan Park has recessed glazing within the mapped red stone shell',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(fs.readFileSync(require.resolve('./district-buildings.js'),'utf8'),ctx);
  const [kind,name,height,points]=require('./map/0_0.json').buildings.find(b=>b[1]==='TCS Deccan Park');
  const group=ctx.createDistrictBuildings(T,new T.Scene(),[{kind,name,height,points,base:0}]);
  const glass=group.children.find(m=>m.name==='glass').geometry.attributes.position;
  const shell=group.children.find(m=>m.name==='roof').geometry.attributes.position;
  assert.ok(glass.count>points.length*4);
  for(let i=0;i<glass.count;i++){
    assert.ok(glass.getY(i)>0 && glass.getY(i)<height);
    assert.ok(glass.getX(i)>-901 && glass.getX(i)<-799);
  }
  assert.ok(shell.array.every(Number.isFinite));
});
