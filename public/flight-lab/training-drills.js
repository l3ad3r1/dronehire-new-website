'use strict';

// Each metre scores once, including when a missed section is flown in reverse.
function createSprayDrill(){
  const rows=Array.from({length:3},()=>new Uint8Array(45));
  let covered=0,sprayTime=0,offLaneTime=0;
  function step({x,y,z,engaged,speed},dt=0){
    const lane=Math.round(x/5),distance=Math.floor(-z-5);
    if(covered===135)return 'Field complete';
    if(engaged){
      sprayTime+=dt;
      if(lane<0||lane>2||Math.abs(x-lane*5)>1.5||distance<0||distance>=45)offLaneTime+=dt;
    }
    if(lane<0||lane>2||Math.abs(x-lane*5)>1.5)return 'Line up with a numbered lane';
    if(distance<0||distance>=45)return distance<0?'Fly past the start flags':'Turn back toward the field';
    if(y>5)return 'Descend to 5 m or lower';
    if(speed>7)return 'Slow to 25 km/h or less';
    if(!engaged)return 'Turn spray on · F';
    if(!rows[lane][distance]){
      rows[lane][distance]=1;
      covered++;
    }
    if(covered===135)return 'Field complete';
    return rows[lane].includes(0)?'Spraying lane '+(lane+1):'Lane '+(lane+1)+' complete';
  }
  function nextTarget(x,z){
    let best=Infinity,target=null;
    rows.forEach((row,lane)=>{
      for(let j=0;j<row.length;j++){
        if(row[j])continue;
        const dx=lane*5-x,dz=-5.5-j-z;
        const d=dx*dx+dz*dz;
        if(d<best){
          best=d;
          target={x:lane*5,y:.6,z:-5.5-j,label:'Lane '+(lane+1)};
        }
      }
    });
    return target;
  }
  function report(){
    return {
      stats:[['Simulated water used',(sprayTime*.1).toFixed(1)+' L'],['Off-lane spray',offLaneTime.toFixed(1)+' s']],
      tip:offLaneTime>0?'Switch spray off while turning or crossing between lanes.':'Keep spray aligned with each marked lane.'
    };
  }
  return {rows,step,nextTarget,report,get count(){return covered;},total:135};
}

function createSearchDrill(scene,clearance){
  const found=new Set();
  let active=-1,held=0;
  let interrupted=0,blockedTime=0;
  scene.resetFound();
  function step({x,y,z,yaw,pitch,engaged},dt){
    if(found.size===scene.targets.length)return 'All survivors located';
    const horizontal=Math.cos(pitch);
    let candidate=-1,best=Math.cos(.12),blocked=false;
    if(engaged)scene.targets.forEach((target,i)=>{
      if(found.has(i))return;
      const dx=target.x-x,dy=target.y-y,dz=target.z-z;
      const range=Math.hypot(dx,dy,dz);
      if(range>95||range<.1)return;
      const dot=(horizontal*(Math.sin(yaw)*dx-Math.cos(yaw)*dz)+Math.sin(pitch)*dy)/range;
      if(dot<best)return;
      // Stop just before the person so their own collision box cannot block the beam.
      const steps=Math.ceil(Math.hypot(dx,dz)*2);
      for(let j=1;j<steps-1;j++){
        const t=j/steps;
        if(clearance(x+dx*t,z+dz*t)>y+dy*t){
          blocked=true;return;
        }
      }
      best=dot;candidate=i;
    });
    if(candidate!==active){
      if(held>0)interrupted++;
      held=0;active=candidate;
    }
    if(!engaged)return 'Turn searchlight on · F';
    if(active<0&&blocked)blockedTime+=dt;
    if(active<0)return blocked?'View blocked · Climb or move':'Aim at a waving survivor';
    held+=dt;
    if(held<1.5)return 'Hold steady · '+(1.5-held).toFixed(1)+' s';
    found.add(active);
    scene.setFound(active);
    active=-1;held=0;
    return found.size===scene.targets.length?'All survivors located':'Survivor located';
  }
  function nextTarget(x,z){
    let best=Infinity,target=null;
    scene.targets.forEach((person,i)=>{
      if(found.has(i))return;
      const d=Math.hypot(person.x-x,person.z-z);
      if(d<best){best=d;target={...person,label:'Search'};}
    });
    return target;
  }
  function report(){
    const tip=blockedTime>0?'Climb or move sideways when the beam is blocked.':
      interrupted>0?'Keep the beam on each survivor for the full 1.5 seconds.':
      found.size===scene.targets.length?'Maintain this steady search technique.':'Aim the beam at each survivor and hold for 1.5 seconds.';
    return {stats:[['Interrupted holds',interrupted],['Blocked light time',blockedTime.toFixed(1)+' s']],tip};
  }
  return {step,nextTarget,report,get count(){return found.size;},total:scene.targets.length,get held(){return held;}};
}

if(typeof module!=='undefined')module.exports={createSprayDrill,createSearchDrill};
