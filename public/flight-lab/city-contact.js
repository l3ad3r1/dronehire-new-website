'use strict';

// Advance along the swept path in at most 20 cm increments. Normal flight at
// 120 Hz needs just one height query per tick. Heights use the city datum.
function resolveCityContact(s,dt,world,inMap){
  let warning='';
  const steps=Math.max(1,Math.ceil(Math.hypot(s.vx,s.vz)*dt/.2));
  const h=dt/steps;
  function floorAt(x,z){
    if(!inMap(x,z)){
      warning='Map edge · Turn back';
      return Infinity;
    }
    const floor=world.clearance(x,z)+2;
    if(!Number.isFinite(floor)){
      warning='Loading terrain ahead…';
      return Infinity;
    }
    return floor;
  }
  for(let i=0;i<steps;i++){
    const x=s.x+s.vx*h,z=s.z+s.vz*h;
    // Follow small terrain rises, but never step onto a building or above
    // the flight ceiling. On contact retain motion along a clear axis.
    const limit=Math.min(230,s.y+.2);
    let floor=floorAt(x,z);
    if(floor<=limit){
      s.x=x;s.z=z;
    }else{
      warning||='Obstacle ahead · Climb to clear';
      if(s.vx && s.vz && (floor=floorAt(x,s.z))<=limit){
        s.x=x;s.vz=0;
      }else if(s.vx && s.vz && (floor=floorAt(s.x,z))<=limit){
        s.z=z;s.vx=0;
      }else{
        s.vx=s.vz=0;
        floor=floorAt(s.x,s.z);
        if(!Number.isFinite(floor)){s.vy=0;break;}
      }
    }
    s.y=Math.min(230,Math.max(floor,s.y+s.vy*h));
    if(s.y<=floor && s.vy<0)s.vy=0;
    if(s.y===230 && s.vy>0){
      s.vy=0;
      warning||='Flight ceiling reached';
    }
  }
  return warning;
}

if(typeof module!=='undefined')module.exports=resolveCityContact;
