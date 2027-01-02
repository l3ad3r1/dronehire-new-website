const test=require('node:test');
const assert=require('node:assert/strict');
const {createSprayDrill,createSearchDrill}=require('./training-drills.js');

test('coverage rejects misses, duplicate passes, excessive speed and altitude',()=>{
  const drill=createSprayDrill();
  const pass={x:0,y:3,z:-5,speed:4,engaged:true};
  for(const change of [{x:2.5},{z:-4.99},{z:-50},{speed:8},{y:6},{engaged:false}]){
    drill.step({...pass,...change});
  }
  assert.equal(drill.count,0);
  drill.step(pass);drill.step(pass);
  assert.equal(drill.count,1);
  for(const x of [0,5,10])for(let z=-49.9;z<-5;z+=1)drill.step({...pass,x,z});
  assert.equal(drill.count,135);
  assert.equal(drill.nextTarget(0,0),null);
  assert.equal(drill.step(pass),'Field complete');
});

test('search requires uninterrupted light on an unobstructed survivor',()=>{
  const found=[];
  const scene={targets:[{x:0,y:4,z:-20},{x:20,y:4,z:0}],
    resetFound(){found.length=0;},setFound(i){found.push(i);}};
  let wall=9;
  const drill=createSearchDrill(scene,(_,z)=>z===-10?wall:0);
  const aim={x:0,y:4,z:0,yaw:0,pitch:0,engaged:true};
  drill.step(aim,2);
  assert.equal(drill.count,0);
  wall=0;
  drill.step(aim,1);
  drill.step({...aim,engaged:false},.1);
  drill.step(aim,1);
  assert.equal(drill.count,0);
  drill.step(aim,.51);
  drill.step(aim,2);
  assert.deepEqual(found,[0]);
  assert.equal(drill.nextTarget(0,-20).x,20);
  drill.step({...aim,yaw:Math.PI/2},1.6);
  assert.deepEqual(found,[0,1]);
  assert.equal(drill.nextTarget(0,0),null);
  assert.equal(drill.step(aim,.1),'All survivors located');
  createSearchDrill(scene,()=>0);
  assert.deepEqual(found,[]);
});

test('guidance points to a missed metre and skips completed lanes',()=>{
  const drill=createSprayDrill();
  const pass={x:0,y:2,speed:4,engaged:true};
  for(let z=-5;z>-50;z--)if(z!==-15)drill.step({...pass,z});
  assert.equal(drill.nextTarget(0,-16).z,-15.5);
  drill.step({...pass,z:-15});
  assert.equal(drill.nextTarget(0,-16).x,5);
});
