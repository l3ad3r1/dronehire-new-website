'use strict';
const el=id=>document.getElementById(id);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const locations=[
  // x, z, preview altitude, heading, gimbal angle, optional district
  [585,830,79,-33,-13],
  [598,546,30,-104,-3],
  [135,728,144,-53,-19],
  [351,372,85,-69,-15],
  [-970,-75,94,-47,-17],
  [-420,-530,111,-54,-12],
  [257,-495,20.8,-154,-14],
  [692,-430,16.6,-174,-14],
  [164,920,34,-90,-12,'sagar'],
  [21,94,38,-16,-14,'charminar'],
  [220,-105,122,-109,-12,'golconda']
];

function makeRadar(world,data) {
  const base=document.createElement('canvas');
  base.width=base.height=2048;
  const c=base.getContext('2d');
  c.fillStyle='#243b3e';c.fillRect(0,0,2048,2048);
  c.translate(1024,1024);c.scale(.4096,.4096);
  c.fillStyle='#287f96';
  for(const w of world.water)c.fill(w.p);
  c.fillStyle='#3e5558';
  for(const [,,,points] of data.buildings){
    c.beginPath();
    for(const [x,z] of points)c.lineTo(x,z);
    c.fill();
  }
  c.lineCap=c.lineJoin='round';
  for(const r of world.roads){
    c.lineWidth=r.width<6?2:r.width*.6;
    c.strokeStyle=r.width<6?'#4d6969':'#a4b9ae';c.stroke(r.p);
  }
  const target={sagar:[123,920],charminar:[-6,0],golconda:[-212,32]}[data.site];
  if(target){
    c.beginPath();c.arc(...target,19,0,Math.PI*2);
    c.fillStyle='#f4cc69';c.fill();c.strokeStyle='white';c.lineWidth=4;c.stroke();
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
    renderer.setSize(view.clientWidth,view.clientHeight,false);
    camera.aspect=view.clientWidth/view.clientHeight;
    camera.fov=camera.aspect<1?78:60;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize',resize);
  const requested=new URLSearchParams(location.search).get('site');
  const initial=Math.max(0,locations.findIndex(p=>p[5]===requested));
  const site=locations[initial][5];
  const prefix=site?site+'/':'';
  const launch=Number(new URLSearchParams(location.search).get('launch'));
  el('places').selectedIndex=locations[launch]&&locations[launch][5]===site?launch:initial;
  el('loading').querySelector('p').textContent='Preparing '+el('places').selectedOptions[0].text+'…';
  const layers=['madhapur.json','relief.json','surface.bin','extra-buildings.json','shops.json','landscape.json'];
  const [data,relief,samples,extra,shops,landscape]=await Promise.all(layers.map(async url=>{
    if(site&&url==='extra-buildings.json')return [];
    const res=await fetch(prefix+url);
    if(!res.ok)throw new Error('Missing '+url);
    return url.endsWith('bin')?new Uint8Array(await res.arrayBuffer()):res.json();
  }));
  const sky=createSky(T,scene);
  data.buildings.push(...extra);
  data.landscape=landscape;
  data.site=site;
  const world=createDistrict(T,scene,data,relief,samples,shops,locations.filter(p=>p[5]===site));
  const radar=makeRadar(world,data);
  const aircraft=createAircraftView(T,renderer,el("camera"));
  let x,y,z,yaw,pitch,vx,vz,vy,drag=null;
  const rad=Math.PI/180, keys=new Set();
  let phase='prepare', pad, target, redraw=true;
  const remote=createRemote(el('city-remote'),{
    enabled:()=>phase==='fly',mode:'normal',
    onBrake:()=>{stopInput();view.focus();},
    onMode:()=>view.focus()
  });
  const {left,right}=remote;
  el('remote-toggle').onclick=()=>{
    stopInput();
    const hide=document.body.classList.toggle('rc-hidden');
    el('remote-toggle').setAttribute('aria-pressed',String(!hide));
    view.focus();
  };
  new ResizeObserver(resize).observe(view);
  function stopInput(){
    keys.clear(); remote.clear(); drag=null;
    vx=vz=vy=0;
  }
  function preview(index){
    stopInput();redraw=true;
    el('places').selectedIndex=index;
    const p=locations[index];
    if(p[5]!==site){
      // Release the old WebGL scene and all of its map buffers together.
      const url=new URL(location.href);
      if(p[5])url.searchParams.set('site',p[5]);
      else url.searchParams.delete('site');
      url.searchParams.set('launch',index);
      location.replace(url);
      return;
    }
    [x,z]=p; yaw=p[3]*rad; pitch=p[4]*rad;
    pad=world.clearance(x,z);
    target=Math.max(p[2],pad+4);
    y=pad;
  }
  const checklist=createPreflight({
    remote,locations:Array.from(el('places').options,o=>o.text),
    onLocation:preview,
    onLaunch(index,height){
      if(phase!=='prepare')return;
      preview(index);
      phase='fly';y=pad+height;pitch=site ? .19 : -.035;document.body.dataset.phase=phase;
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
  const held=(...codes)=>Number(codes.some(code=>keys.has(code)));
  let last=performance.now(),hudTime=0;
  function frame(now){
    if(phase==='prepare'&&!redraw){last=now;requestAnimationFrame(frame);return;}
    redraw=false;
    const dt=clamp((now-last)/1000,0,.085);
    last=now;
    const turn=clamp(held('KeyE','ArrowRight')-held('KeyQ','ArrowLeft')+left[0],-1,1);
    yaw+=turn*dt*1.08;
    const forward=held('KeyW')-held('KeyS')+right[1];
    const side=held('KeyD')-held('KeyA')+right[0];
    const up=clamp(held('ArrowUp','Space')-held('ArrowDown','KeyC')+left[1],-1,1);
    const [cruise,climb]={cine:[4,1.5],normal:[12,4],sport:[21,7]}[remote.mode];
    const speed=(held('ShiftLeft','ShiftRight')?50:cruise)/Math.max(1,Math.hypot(forward,side));
    const smooth=1-Math.exp(-5*dt);
    vx+=((forward*Math.sin(yaw)+side*Math.cos(yaw))*speed-vx)*smooth;
    vz+=((side*Math.sin(yaw)-forward*Math.cos(yaw))*speed-vz)*smooth;
    vy+=(up*climb-vy)*smooth;
    let warning='';
    if(phase==='fly'){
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
    camera.position.set(x,phase==='prepare'?target:y,z);
    const look=pitch;
    camera.rotation.set(look,-yaw+aircraft.angle,-.026*turn,'YXZ');
    sky.position.copy(camera.position);
    world.update(dt,x,z,renderer,camera);
    renderer.render(scene,camera);
    if(phase!=='prepare')aircraft.draw(dt,now/1000,yaw,pitch,turn,clamp((vx*Math.sin(yaw)-vz*Math.cos(yaw))/speed,-1,1),
      clamp((vx*Math.cos(yaw)+vz*Math.sin(yaw))/speed,-1,1),clamp(vy/climb,-1,1));
    if(now-hudTime>90){
      hudTime=now;
      const deg=((Math.round(yaw/rad)%360)+360)%360;
      el('bearing').textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(deg/45)%8]+' '+String(deg).padStart(3,'0')+'°';
      el('height').textContent=Math.round(y-world.ground(x,z));
      el('speed').textContent=Math.round(3.6*Math.hypot(vx,vz));
      el('coords').textContent=(data.origin[0]-z/110680).toFixed(5)+'° N  '+(data.origin[1]+x/106230).toFixed(5)+'° E';
      el('notice').textContent=warning;
      radar(x,z,yaw);
      remote.update(y-world.ground(x,z),Math.hypot(vx,vz),yaw,{up,yaw:turn,forward,right:side});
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
