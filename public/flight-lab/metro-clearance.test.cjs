const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(require.resolve('./district-trees.js'),'utf8'),ctx);
test('metro corridors exclude tree crowns along segments and ends',()=>{
  const clear=ctx.createMetroTreeClearance([[[0,0],[100,0]]]);
  assert.equal(clear(50,0,3),false);
  assert.equal(clear(50,7,5),false);
  assert.equal(clear(50,10,5),true);
  assert.equal(clear(103,0,2),false);
  assert.equal(clear(50,20,5),true);
});

test('wide elevated decks exclude the entire crown even outside the deck edge',()=>{
  const clear=ctx.createMetroTreeClearance([],[
    {bridge:true,width:12,points:[[0,8,0],[100,8,0]]},
    {bridge:false,width:8,points:[[0,0,80],[100,0,80]]}
  ]);
  assert.equal(clear(50,10,5),false);
  assert.equal(clear(50,15,5),true);
  assert.equal(clear(50,80,5),true);
});

test('three-car sets keep their spacing, face outward and slow down at each end',()=>{
  const T=require('./vendor/three.min.js');
  vm.runInContext(fs.readFileSync(require.resolve('./district-metro.js'),'utf8'),ctx);
  const scene=new T.Scene();
  const clear=ctx.createMetro(T,scene,[[[0,0],[1400,0]]],()=>0,[]);
  const cabs=scene.getObjectByName('Metro cabs'),trailers=scene.getObjectByName('Metro trailers');
  const matrix=(mesh,i)=>{
    const m=new T.Matrix4();
    mesh.getMatrixAt(i,m);
    return m.elements;
  };
  const positions=[];
  for(let second=0;second<150;second++){
    clear.update(second?1:0,700,0);
    assert.equal(cabs.count,4);
    assert.equal(trailers.count,2);
    const first=matrix(trailers,0)[12];
    assert.ok(Math.abs(matrix(trailers,1)[12]-first-670)<.001);
    assert.ok(matrix(cabs,0)[8]<-.99&&matrix(cabs,1)[8]>.99);
    assert.ok(Math.abs(matrix(cabs,0)[12]-first+18.6)<.001);
    assert.ok(first>=30&&first<=700);
    positions.push(first);
  }
  assert.ok(positions[1]-positions[0]<positions[10]-positions[9]);
  assert.equal(positions[62],positions[64]);
  assert.ok(positions[68]<positions[64]);
  assert.equal(positions[127],positions[128]);
});
