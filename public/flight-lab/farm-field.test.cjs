const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('./vendor/three.min.js');
const create=runInNewContext(readFileSync(require.resolve('./farm-field.js'),'utf8')+'\ncreateFarmField');

test('Moinabad field builds a deterministic bounded instanced scene',()=>{
  const scene=new T.Scene();
  const field=create(T,scene);
  assert.equal(field.root.parent,scene);
  assert.equal(field.clearance(0,0),0);
  assert.ok(field.clearance(45,13)>=4);
  assert.ok(field.clearance(-11,-19)>=2.9);
  assert.ok(field.clearance(0,1020)>0);
  let instances=0,draws=0;
  field.root.traverse(m=>{
    if(!m.isMesh)return;
    draws++;
    if(m.isInstancedMesh)instances+=m.count;
    const a=m.geometry.attributes.position.array;
    assert.ok(a.every(Number.isFinite));
    if(m.isInstancedMesh)assert.ok(m.instanceMatrix.array.every(Number.isFinite));
  });
  assert.ok(instances>4000);
  assert.ok(draws<20,'terrain should use batched draws');
});

test('launch verge opens into individual crop rows',()=>{
  const {root}=create(T,new T.Scene());
  const leaves=root.getObjectByName('leaves');
  const ridges=root.getObjectByName('ridges');
  assert.ok(leaves.count>3000);
  assert.ok(ridges.count>=390);
  assert.ok(root.getObjectByName('plots').count>90);
});

test('numbered lane boards mark both ends while leaving spray paths clear',()=>{
  const field=create(T,new T.Scene()), boxes=field.root.getObjectByName('boxes');
  const matrix=new T.Matrix4(), position=new T.Vector3(), scale=new T.Vector3(), rotation=new T.Quaternion();
  const boards=[];
  for(let i=0;i<boxes.count;i++){
    boxes.getMatrixAt(i,matrix);matrix.decompose(position,rotation,scale);
    if(Math.abs(scale.x-.82)<.001&&Math.abs(scale.y-.68)<.001)boards.push([position.x,position.z]);
  }
  assert.equal(boards.length,6);
  for(const x of [0,5,10]){
    for(const z of [-5,-50]){
      assert.ok(boards.some(([bx,bz])=>Math.abs(bx-x-2.05)<.001&&bz===z));
      assert.ok(field.clearance(x+2.05,z)>=2.1);
    }
    for(let z=-5;z>=-50;z--)assert.equal(field.clearance(x,z),0);
  }
});
