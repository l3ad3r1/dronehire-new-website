/* Assisted quadrotor flight. SI units, +Y up, +Z south, yaw clockwise from north. */
(function(root){
  'use strict';
  const step=1/120, gravity=9.81, mass=.9;
  const modes={
    cine:{speed:4,climb:1.5,tilt:.32,turn:.72},
    normal:{speed:12,climb:4,tilt:.56,turn:1.08},
    sport:{speed:21,climb:7,tilt:.76,turn:1.65}
  };
  const unit=v=>Math.max(-1,Math.min(1,v||0));
  function resetDynamics(s){
    s.vx=s.vy=s.vz=s.yawRate=s.pitch=s.roll=s.pitchRate=s.rollRate=s.remaining=0;
    s.thrust=mass*gravity;
  }
  function createDynamics({x=0,y=0,z=0,yaw=0}={}){
    const s={x,y,z,yaw};
    resetDynamics(s);
    return s;
  }
  function freeMove(s,dt){
    s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
    return '';
  }
  function advanceDynamics(s,input,dt,resolve=freeMove){
    const mode=modes[input.mode]||modes.normal;
    const forward=unit(input.forward),right=unit(input.right);
    const speed=(input.boost?50:mode.speed)/Math.max(1,Math.hypot(forward,right));
    const tilt=input.boost?.84:mode.tilt;
    let warning='';
    // Discard long pauses so a suspended tab cannot fly through the city on resume.
    s.remaining+=Math.max(0,Math.min(.25,dt));
    while(s.remaining+1e-10>=step){
      s.remaining-=step;
      s.yawRate+=(unit(input.yaw)*mode.turn-s.yawRate)*step*9;
      s.yaw+=s.yawRate*step;
      const sn=Math.sin(s.yaw),cs=Math.cos(s.yaw);
      const vf=s.vx*sn-s.vz*cs,vr=s.vx*cs+s.vz*sn;
      // Velocity hold commands a bounded tilt. Neutral sticks actively brake.
      const drag=.055+.0025*Math.hypot(vf,vr);
      const af=(forward*speed-vf)*2.3+drag*vf;
      const ar=(right*speed-vr)*2.3+drag*vr;
      const lift=gravity+Math.max(-5,Math.min(6,(unit(input.up)*mode.climb-s.vy)*3.4));
      const scale=Math.min(1,lift*Math.tan(tilt)/Math.max(.001,Math.hypot(af,ar)));
      const demandPitch=-Math.atan2(af*scale,lift);
      const demandRoll=-Math.atan2(ar*scale,Math.hypot(lift,af*scale));
      // Damped angular acceleration models the attitude controller's response.
      s.pitchRate+=((demandPitch-s.pitch)*196-28*s.pitchRate)*step;
      s.rollRate+=((demandRoll-s.roll)*196-28*s.rollRate)*step;
      s.pitch+=s.pitchRate*step;s.roll+=s.rollRate*step;
      const vertical=Math.cos(s.pitch)*Math.cos(s.roll);
      const demandThrust=Math.min(2.2*mass*gravity,mass*lift/vertical);
      s.thrust+=(demandThrust-s.thrust)*step*24;
      const thrust=s.thrust/mass;
      const f=-thrust*Math.sin(s.pitch)*Math.cos(s.roll),r=-thrust*Math.sin(s.roll);
      s.vx+=(f*sn+r*cs-drag*s.vx)*step;
      s.vz+=(-f*cs+r*sn-drag*s.vz)*step;
      s.vy+=(thrust*vertical-gravity)*step;
      warning=resolve(s,step)||warning;
    }
    return warning;
  }
  const api={createDynamics,advanceDynamics,resetDynamics};
  if(typeof module!=='undefined')module.exports=api;
  else root.CityDynamics=api;
})(typeof window!=='undefined'?window:globalThis);
