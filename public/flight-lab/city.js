'use strict';
const el=id=>document.getElementById(id);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const locations=[
  // x, z, camera height above lake, heading, gimbal angle
  [585,830,79,-33,-13],
  [598,546,30,-104,-3],
  [135,728,144,-53,-19],
  [351,372,85,-69,-15],
  [-970,-75,94,-47,-17],
  [-420,-530,111,-54,-12],
  [257,-495,20.8,-154,-14],
  [692,-430,16.6,-174,-14]
];

function makeRadar(world) {
  const base=document.createElement('canvas');
  base.width=base.height=2048;
  const c=base.getContext('2d');
  c.fillStyle='#243b3e';c.fillRect(0,0,2048,2048);
  c.translate(1024,1024);c.scale(.4096,.4096);
  c.fillStyle='#287f96';
  for(const w of world.water)c.fill(w.p);
  c.lineCap=c.lineJoin='round';
  for(const r of world.roads){
    c.lineWidth=r.width<6?2:r.width*.6;
    c.strokeStyle=r.width<6?'#4d6969':'#a4b9ae';c.stroke(r.p);
  }
  const radar=el('radar').getContext('2d');
  return (x,z,yaw)=>{
    radar.fillStyle='#183437';radar.fillRect(0,0,320,320);
    radar.drawImage(base,1024+x*.4096-170,1024+z*.4096-170,340,340,0,0,320,320);
    radar.save();radar.translate(160,160);radar.rotate(yaw);
    radar.fillStyle='#ffffff2b';radar.beginPath();radar.moveTo(0,0);radar.arc(0,0,145,-2.2,-.94);radar.fill();
    radar.beginPath();radar.moveTo(0,-19);radar.lineTo(14,15);radar.lineTo(0,9);radar.lineTo(-14,15);radar.closePath();
    radar.fillStyle='#ff8539';radar.strokeStyle='#fff';radar.lineWidth=3;radar.fill();radar.stroke();radar.restore();
  };
}

async function start(){
  const T=THREE, view=el('view');
  const renderer=new T.WebGLRenderer({canvas:view,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.outputEncoding=T.sRGBEncoding;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(60,1,.28,5500);
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(2200000/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;
    camera.fov=camera.aspect<1?78:60;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize',resize);
  const layers=['madhapur.json','relief.json','surface.bin','extra-buildings.json','shops.json'];
  const [data,relief,samples,extra,shops]=await Promise.all(layers.map(async url=>{
    const res=await fetch(url);
    if(!res.ok)throw new Error('Missing '+url);
    return url.endsWith('bin')?new Uint8Array(await res.arrayBuffer()):res.json();
  }));
  const sky=createSky(T,scene);
  data.buildings.push(...extra);
  const world=createDistrict(T,scene,data,relief,samples,shops,locations);
  const radar=makeRadar(world);
  const aircraft=createAircraftView(T,renderer,el("camera"));
  let x,y,z,yaw,pitch,vx,vz,vy,drag=null;
  const rad=Math.PI/180, keys=new Set(), left=[0,0],right=[0,0];
  let phase='prepare', pad, target, liftStart, liftDuration;
  function stopInput(){
    keys.clear(); left.fill(0); right.fill(0); drag=null;
    for(const thumb of document.querySelectorAll('.stick i'))thumb.style.transform='';
    vx=vz=vy=0;
  }
  function preview(index){
    stopInput();
    el('places').selectedIndex=index;
    const p=locations[index];
    [x,z]=p; yaw=p[3]*rad; pitch=p[4]*rad;
    pad=world.clearance(x,z);
    target=Math.max(p[2],pad+4);
    y=pad;
  }
  const checklist=createPreflight({
    locations:Array.from(el('places').options,o=>o.text),
    onLocation:preview,
    onLaunch(index){
      if(phase!=='prepare')return;
      preview(index);
      phase='lift';liftStart=performance.now();
      liftDuration=Math.min(4,1.6+(target-pad)/27);
      document.body.dataset.phase=phase;
      view.focus({preventScroll:true});
    }
  });
  function prepare(){
    phase='prepare';
    document.body.dataset.phase=phase;
    const index=el('places').selectedIndex;
    preview(index);
    checklist.open(index);
  }
  el('places').onchange=prepare;
  el('fullscreen').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch {el('fullscreen').hidden=true;}
    view.focus();
  };
  if(!document.fullscreenEnabled)el('fullscreen').style.display='none';
  addEventListener('keydown',e=>{
    if(phase!=='fly'||e.ctrlKey||e.metaKey||e.altKey||e.target.tagName==='SELECT')return;
    if(e.code==='KeyR'){if(!e.repeat)prepare();return;}
    if(e.code==='KeyV' && !e.repeat)aircraft.cycle();
    if(e.code.startsWith('Arrow'))e.preventDefault();
    keys.add(e.code);
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('blur',()=>{stopInput();});
  view.onpointerdown=e=>{
    if(phase!=='fly')return;
    view.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};
  };
  view.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    yaw+=(e.clientX-drag.x)*.004;
    pitch=clamp(pitch-(e.clientY-drag.y)*.004,-1.54,1.25);
    drag.x=e.clientX;drag.y=e.clientY;
  };
  view.onlostpointercapture=()=>{drag=null;};
  view.onwheel=e=>{if(phase==='fly')pitch=clamp(pitch-e.deltaY*.001,-1.54,1.25);};
  for(const [name,state] of [['leftStick',left],['rightStick',right]]){
    const stick=el(name),thumb=stick.querySelector('i');
    stick.onpointerdown=e=>{if(phase!=='fly')return;stick.setPointerCapture(e.pointerId);stick.onpointermove(e);};
    stick.onpointermove=e=>{
      if(!stick.hasPointerCapture(e.pointerId))return;
      const b=stick.getBoundingClientRect(),u=e.clientX-b.left-b.width/2,v=e.clientY-b.top-b.height/2;
      const length=Math.max(37,Math.hypot(u,v));
      state[0]=u/length;state[1]=-v/length;
      thumb.style.transform='translate('+state[0]*37+'px,'+(-state[1]*37)+'px)';
    };
    stick.onlostpointercapture=()=>{state[0]=state[1]=0;thumb.style.transform='';};
  }
  const held=(...codes)=>Number(codes.some(code=>keys.has(code)));
  let last=performance.now(),hudTime=0;
  function frame(now){
    const dt=clamp((now-last)/1000,0,.085);
    last=now;
    const turn=held('KeyE','ArrowRight')-held('KeyQ','ArrowLeft')+left[0];
    yaw+=turn*dt*1.08;
    const forward=held('KeyW')-held('KeyS')+right[1];
    const side=held('KeyD')-held('KeyA')+right[0];
    const up=held('ArrowUp','Space')-held('ArrowDown','KeyC')+left[1];
    const speed=(held('ShiftLeft','ShiftRight')?50:21)/Math.max(1,Math.hypot(forward,side));
    const smooth=1-Math.exp(-5*dt);
    vx+=((forward*Math.sin(yaw)+side*Math.cos(yaw))*speed-vx)*smooth;
    vz+=((side*Math.sin(yaw)-forward*Math.cos(yaw))*speed-vz)*smooth;
    vy+=(up*13-vy)*smooth;
    let warning='';
    if(phase==='lift'){
      const t=clamp((now-liftStart)/(liftDuration*1000),0,1);
      y=pad+(target-pad)*t*t*(3-2*t);
      warning='Auto takeoff · Climbing to the launch view';
      if(t===1){
        phase='fly';document.body.dataset.phase=phase;
        warning='';
      }
    }else if(phase==='fly'){
    const nx=clamp(x+vx*dt,-2100,2100),nz=clamp(z+vz*dt,-2100,2100);
    const limit=world.clearance(nx,nz)+2;
    if(limit>y+.8){vx=vz=0;warning='Obstacle ahead · Climb to clear';}
    else{x=nx;z=nz;}
    if(Math.abs(x)>=2100||Math.abs(z)>=2100)warning='District edge · Turn back';
    const min=world.clearance(x,z)+2;
    y=clamp(y+vy*dt,min,230);
    if((y===min&&vy<0)||(y===230&&vy>0))vy=0;
    }
    // During the checks show a scenic preview while the aircraft stays at its pad.
    camera.position.set(x,phase==='prepare'?target:phase==='lift'?Math.max(y,pad+1.4):y,z);
    const look=phase==='lift'?pitch*clamp((y-pad)/15,0,1):pitch;
    camera.rotation.set(look,-yaw+aircraft.angle,-.026*turn,'YXZ');
    sky.position.copy(camera.position);
    world.update(dt,x,z,renderer,camera);
    renderer.render(scene,camera);
    if(phase!=='prepare')aircraft.draw(dt,now/1000,yaw,pitch,turn,clamp((vx*Math.sin(yaw)-vz*Math.cos(yaw))/speed,-1,1),
      clamp((vx*Math.cos(yaw)+vz*Math.sin(yaw))/speed,-1,1),vy/13);
    if(now-hudTime>90){
      hudTime=now;
      const deg=((Math.round(yaw/rad)%360)+360)%360;
      el('bearing').textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(deg/45)%8]+' '+String(deg).padStart(3,'0')+'°';
      el('height').textContent=Math.round(y-world.ground(x,z));
      el('speed').textContent=Math.round(3.6*Math.hypot(vx,vz));
      el('coords').textContent=(data.origin[0]-z/110680).toFixed(5)+'° N  '+(data.origin[1]+x/106230).toFixed(5)+'° E';
      el('notice').textContent=warning;
      radar(x,z,yaw);
    }
    requestAnimationFrame(frame);
  }
  prepare();
  frame(performance.now());
  el('loading').remove();
}
start().catch(error=>{
  console.error(error);
  el('loading').querySelector('p').textContent='Unable to load the district. Check WebGL and reload. '+error.message;
});
