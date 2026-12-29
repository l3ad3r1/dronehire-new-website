const test=require('node:test');
const assert=require('node:assert/strict');
const resolve=require('./city-contact.js');
const state=()=>({x:0,y:10,z:0,vx:0,vy:0,vz:0});
const inside=()=>true;

test('ordinary motion integrates each axis with a single clearance query',()=>{
  const s={...state(),vx:12,vy:3,vz:-6};
  let calls=0;
  assert.equal(resolve(s,1/120,{clearance(){calls++;return 0;}},inside),'');
  assert.equal(calls,1);
  assert.deepEqual([s.x,s.y,s.z],[.1,10.025,-.05]);
});

test('boost cannot skip a narrow wall, and glancing contact slides along it',()=>{
  const s={...state(),vx:50,vz:10};
  const wall={clearance:(x)=>x>=1 && x<1.25?20:0};
  assert.match(resolve(s,.08,wall,inside),/Obstacle/);
  assert.ok(s.x<1 && s.x>.75);
  assert.ok(Math.abs(s.z-.8)<1e-8);
  assert.deepEqual([s.vx,s.vz,s.y],[0,10,10]);
  s.y=22;s.vx=50;
  assert.equal(resolve(s,.08,wall,inside),'');
  assert.ok(s.x>4);
});

test('a loaded roof and ceiling cancel only velocity into the surface',()=>{
  const s={...state(),vy:-7,vx:1};
  const roof={clearance:()=>7.84};
  resolve(s,.08,roof,inside);
  assert.deepEqual([s.y,s.vy,s.vx],[9.84,0,1]);
  s.y=229.98;s.vy=4;
  assert.match(resolve(s,.08,roof,inside),/ceiling/);
  assert.deepEqual([s.y,s.vy],[230,0]);
  s.vy=-1;
  resolve(s,.08,roof,inside);
  assert.ok(s.y<230);
});

test('map edges are checked before terrain queries and missing tiles never inject Infinity',()=>{
  const s={...state(),vx:12};
  assert.match(resolve(s,.01,{clearance(x){assert.ok(x<=0);return 0;}},x=>x<=0),/Map edge/);
  assert.equal(s.x,0);
  s.vx=12;
  assert.match(resolve(s,.01,{clearance:x=>x>0?Infinity:0},inside),/Loading/);
  assert.deepEqual(s,state());
  s.vy=-1;
  assert.match(resolve(s,.01,{clearance:()=>Infinity},inside),/Loading/);
  assert.deepEqual(s,state());
});
