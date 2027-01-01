/* Assisted quadrotor flight. SI units, +Y up, +Z south, yaw clockwise from north. */
(function(root){
  'use strict';
  const step=1/120, gravity=9.81, mass=.9;
  // Assisted velocity targets in m/s, attitude limits in radians and yaw in rad/s.
  // DJI limits for Mavic 3 Pro, FPV, Agras T25 and Matrice 30T. Cine and
  // utility cruise are training presets. T25 uses the radar operating envelope.
  const profiles={
    mavic:{
      response:14,
      cine:{speed:4,climb:1.5,down:1.5,tilt:.32,turn:.72},
      normal:{speed:15,climb:4,down:4,tilt:Math.PI/6,turn:1.08},
      sport:{speed:21,climb:8,down:6,tilt:35*Math.PI/180,turn:1.65}
    },
    fpv:{
      // Use the manual horizontal limit on Shift, retaining assisted vertical control.
      response:23,boost:39,
      cine:{speed:10,climb:3,down:3,tilt:.52,turn:1.4},
      normal:{speed:15,climb:8,down:7,tilt:.94,turn:2.8},
      sport:{speed:27,climb:15,down:10,tilt:1.04,turn:4.2}
    },
    agri:{
      response:10,
      cine:{speed:2,climb:1,down:1,tilt:.18,turn:.38},
      normal:{speed:6,climb:2,down:2,tilt:.32,turn:.64},
      sport:{speed:10,climb:3,down:3,tilt:.43,turn:.94}
    },
    rescue:{
      response:16,
      cine:{speed:5,climb:2,down:2,tilt:.38,turn:.8},
      normal:{speed:16,climb:5,down:4,tilt:25*Math.PI/180,turn:1.35},
      sport:{speed:23,climb:6,down:5,tilt:35*Math.PI/180,turn:100*Math.PI/180}
    }
  };
  const profileFor=id=>Object.hasOwn(profiles,id)?profiles[id]:profiles.mavic;
  const normalKmh=id=>Math.round(profileFor(id).normal.speed*3.6);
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
    const profile=profileFor(input.aircraft);
    const mode=input.boost||input.mode==='sport'?profile.sport:input.mode==='cine'?profile.cine:profile.normal;
    const stiffness=profile.response**2,damping=2*profile.response;
    const forward=unit(input.forward),right=unit(input.right);
    const peak=profile.boost??profile.sport.speed;
    const speed=(input.boost?peak:mode.speed)/Math.max(1,Math.hypot(forward,right));
    const verticalSpeed=unit(input.up)*(input.up<0?mode.down:mode.climb);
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
      const lift=gravity+Math.max(-5,Math.min(6,(verticalSpeed-s.vy)*3.4));
      const scale=Math.min(1,lift*Math.tan(mode.tilt)/Math.max(.001,Math.hypot(af,ar)));
      const demandPitch=-Math.atan2(af*scale,lift);
      const demandRoll=-Math.atan2(ar*scale,Math.hypot(lift,af*scale));
      // Damped angular acceleration models the attitude controller's response.
      s.pitchRate+=((demandPitch-s.pitch)*stiffness-damping*s.pitchRate)*step;
      s.rollRate+=((demandRoll-s.roll)*stiffness-damping*s.rollRate)*step;
      s.pitch+=s.pitchRate*step;s.roll+=s.rollRate*step;
      const vertical=Math.cos(s.pitch)*Math.cos(s.roll);
      const demandThrust=Math.min(2.2*mass*gravity,mass*lift/vertical);
      s.thrust+=(demandThrust-s.thrust)*step*24;
      const thrust=s.thrust/mass;
      const f=-thrust*Math.sin(s.pitch)*Math.cos(s.roll),r=-thrust*Math.sin(s.roll);
      s.vx+=(f*sn+r*cs-drag*s.vx)*step;
      s.vz+=(-f*cs+r*sn-drag*s.vz)*step;
      s.vy+=(thrust*vertical-gravity)*step;
      // Bound controller overshoot without instantly braking on mode changes.
      const horizontal=Math.hypot(s.vx,s.vz);
      if(horizontal>peak){s.vx*=peak/horizontal;s.vz*=peak/horizontal;}
      s.vy=Math.max(-profile.sport.down,Math.min(profile.sport.climb,s.vy));
      warning=resolve(s,step)||warning;
    }
    return warning;
  }
  const api={createDynamics,advanceDynamics,resetDynamics,normalKmh};
  if(typeof module!=='undefined')module.exports=api;
  else root.CityDynamics=api;
})(typeof window!=='undefined'?window:globalThis);
