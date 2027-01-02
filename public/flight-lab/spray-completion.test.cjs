const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('./vendor/three.min.js');
const createFarm=runInNewContext(readFileSync(require.resolve('./farm-field.js'),'utf8')+'\ncreateFarmField');
const {createDynamics,advanceDynamics}=require('./city-dynamics.js');
const resolveContact=require('./city-contact.js');
const {createSprayDrill}=require('./training-drills.js');

test('Agras can fly all three marked lanes with real terrain contact',()=>{
  const field=createFarm(T,new T.Scene());
  const contact=(state,dt)=>resolveContact(state,dt,field,(x,z)=>Math.abs(x)<=1000&&Math.abs(z)<=1000);
  const flight=createDynamics({x:0,y:18,z:0});
  const drill=createSprayDrill();
  const dt=1/60;
  let water=20;
  function tick(controls,engaged){
    const warning=advanceDynamics(flight,{aircraft:'agri',mode:'normal',...controls},dt,contact);
    assert.equal(warning,'','route must remain clear of obstacles');
    if(engaged)water-=dt*.1;
    drill.step({...flight,engaged,speed:Math.hypot(flight.vx,flight.vz)});
  }
  const clamp=v=>Math.max(-1,Math.min(1,v));
  // Use only the same stick axes available in normal flight. Hold each waypoint
  // until the aircraft has stopped before changing direction.
  function reach(x,y,z,engaged){
    for(let frame=0;frame<60*40;frame++){
      const dx=x-flight.x,dz=z-flight.z,dy=y-flight.y;
      if(Math.hypot(dx,dz)<.15&&Math.abs(dy)<.1&&Math.hypot(flight.vx,flight.vy,flight.vz)<.15)return;
      tick({right:clamp(dx*.65),forward:clamp(-dz*.65),up:clamp(dy*1.2)},engaged);
    }
    assert.fail('waypoint was not reached: '+[x,y,z]);
  }
  reach(0,3,0,false);
  reach(0,3,-52,true);
  assert.equal(drill.rows[0].reduce((a,b)=>a+b,0),45);
  reach(5,3,-52,false);
  reach(5,3,0,true);
  assert.equal(drill.rows[1].reduce((a,b)=>a+b,0),45);
  reach(10,3,0,false);
  reach(10,3,-52,true);
  assert.equal(drill.count,135);
  assert.equal(drill.step({...flight,engaged:false,speed:0}),'Field complete');
  assert.ok(water>0,'a full field fits within the simulated tank');
});
