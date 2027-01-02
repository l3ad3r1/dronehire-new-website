const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('./vendor/three.min.js');
const {createRescueScene}=require('./rescue-scene.js');
const {createSearchDrill}=require('./training-drills.js');

test('all three survivors can be confirmed from clear airborne viewpoints',()=>{
  const group=new T.Group();
  const scene=createRescueScene(T,group,()=>0);
  const drill=createSearchDrill(scene,scene.clearance);
  const signals=group.children.filter(o=>o.isGroup).map(person=>person.children.at(-1));
  function aim(index,x,y,z){
    const target=scene.targets[index];
    const dx=target.x-x,dz=target.z-z;
    assert.ok(y>=Math.max(2,scene.clearance(x,z)+2));
    return {x,y,z,yaw:Math.atan2(dx,-dz),pitch:Math.atan2(target.y-y,Math.hypot(dx,dz)),engaged:true};
  }

  const blocked=aim(2,0,4,-28);
  assert.equal(drill.step(blocked,2),'View blocked · Climb or move');
  assert.equal(drill.count,0);
  assert.ok(signals.every(signal=>!signal.visible));

  const views=[aim(0,-8,4,-12),aim(1,8,4,-13),aim(2,0,8,-31)];
  views.forEach((view,index)=>{
    drill.step(view,1);
    assert.equal(drill.count,index);
    assert.equal(drill.step(view,.6),index===2?'All survivors located':'Survivor located');
    assert.equal(drill.count,index+1);
    assert.deepEqual(signals.map(signal=>signal.visible),[0,1,2].map(i=>i<=index));
  });
  assert.equal(drill.step(blocked,.1),'All survivors located');
});

test('search report records interrupted holds and blocked light time',()=>{
  let obstruction=0;
  const scene={targets:[{x:0,y:0,z:-10}],resetFound(){},setFound(){}};
  const drill=createSearchDrill(scene,()=>obstruction);
  const view={x:0,y:5,z:0,yaw:0,pitch:Math.atan2(-5,10),engaged:true};
  drill.step(view,.5);
  drill.step({...view,engaged:false},.2);
  obstruction=10;
  drill.step(view,.75);
  obstruction=0;
  drill.step(view,1.5);
  assert.deepEqual(drill.report(),{
    stats:[['Interrupted holds',1],['Blocked light time','0.8 s']],
    tip:'Climb or move sideways when the beam is blocked.'
  });
  assert.equal(drill.count,1);
});
