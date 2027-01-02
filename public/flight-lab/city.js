'use strict';
const el=id=>document.getElementById(id);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const farmSite=19,rescueSite=20;
const locations=[
  // x, z, preview altitude, heading, gimbal angle, optional district
  [585,830,79,-33,-13],
  [598,546,30,-104,-3],
  [135,728,144,-53,-19],
  [351,372,85,-69,-15],
  [-970,-75,94,-47,-17],
  [-420,-530,111,-54,-12],
  [257,-495,20.8,136,-14],
  [692,-430,16.6,-174,-14],
  [164,920,34,-90,-12,'sagar'],
  [21,94,38,-16,-14,'charminar'],
  [220,-105,122,-85,-12,'golconda'],
  [-510,-1390,39,-5,-9],
  [-1032,-193,15,-24,-10],
  [13,232,36,88,-8],
  [-934,-833,82,103,-8],
  [9000,3012,25,-90,-11],
  [10026,7180,15,180,-12],
  [9340,8479,12,-90,-10],
  [10227,7231,15,166,-12],
  [...farmCenter,18,0,-18],
  [5660,1590,25,0,-26]
].map(([x,z,h,yaw,pitch,site],index)=>{
  const [dx,dz]=siteOffset(site);
  return [x+dx,z+dz,h+(site||index===farmSite?0:56),yaw,pitch,site];
});

function makeRadar(world){
  const radar=el('radar').getContext('2d');
  return (x,z,yaw,destination)=>{
    radar.fillStyle='#243b3e';radar.fillRect(0,0,320,320);
    const scale=1024/tileSize;
    for(const tile of world.tiles.values()){
      const u=160+Math.round((tile.cx-x)*scale)-512,v=160+Math.round((tile.cz-z)*scale)-512;
      if(u<320&&v<320&&u>-1024&&v>-1024)radar.drawImage(tile.radar,u,v);
    }
    if(destination){
      const dx=destination[0]-x,dz=destination[1]-z;
      const distance=Math.hypot(dx,dz);
      const size=Math.min(scale,130/Math.max(distance,1));
      radar.strokeStyle='#ffe278';radar.lineWidth=4;
      radar.beginPath();radar.moveTo(160,160);radar.lineTo(160+dx*size,160+dz*size);radar.stroke();
      radar.beginPath();radar.arc(160+dx*size,160+dz*size,9,0,Math.PI*2);
      radar.fillStyle='#ffe278';radar.fill();
      const bearing=(Math.round(Math.atan2(dx,-dz)*180/Math.PI)+360)%360;
      const range=distance>1000?(distance/1000).toFixed(1)+' km':Math.round(distance)+' m';
      el('route').textContent=distance<45?'Arrived':range+'  /  '+String(bearing).padStart(3,'0')+'°';
    }
    radar.save();radar.translate(160,160);radar.rotate(yaw);
    radar.fillStyle='#ffffff2b';radar.beginPath();radar.moveTo(0,0);radar.arc(0,0,145,-2.2,-.94);radar.fill();
    radar.beginPath();radar.moveTo(0,-19);radar.lineTo(14,15);radar.lineTo(0,9);radar.lineTo(-14,15);radar.closePath();
    radar.fillStyle='#ff8539';radar.strokeStyle='#fff';radar.lineWidth=3;radar.fill();radar.stroke();radar.restore();
  };
}

async function start(){
  const T=THREE, view=el('view');
  const lowPower=navigator.deviceMemory<=4||navigator.hardwareConcurrency<=4||
    (matchMedia('(pointer:coarse)').matches&&Math.min(innerWidth,innerHeight)<800);
  // Approximate rotor-tip footprints in metres. The close-up models are
  // framed independently so the same checklist works across aircraft sizes.
  const fleet={
    mavic:{name:'DJI Mavic 3 Pro',description:'24 / 70 / 166 mm · Z for lenses',footprint:[.50,.55]},
    fpv:{name:'DJI FPV',description:'Assisted · boost to 140 km/h',footprint:[.312,.255]},
    agri:{name:'DJI Agras T25',description:'20 L tank · dual atomizers',footprint:[2.675,2.585],tool:'Spray'},
    rescue:{name:'DJI Matrice 30T',description:'24–405 mm · Z for lenses',footprint:[.94,.84],tool:'Light'}
  };
  for(const [id,profile] of Object.entries(fleet))profile.kmh=CityDynamics.normalKmh(id);
  let droneId='mavic';
  const renderer=new T.WebGLRenderer({canvas:view,antialias:!lowPower,alpha:false,powerPreference:'high-performance'});
  renderer.outputEncoding=T.sRGBEncoding;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(60,1,.28,5500);
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,lowPower?1.25:1.5,Math.sqrt((lowPower?1250000:2200000)/(innerWidth*innerHeight))));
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
  const launch=Number(new URLSearchParams(location.search).get('launch'));
  let home=locations[launch]&&locations[launch][5]===site?launch:initial;
  let cityHome=home<farmSite?home:initial;
  let incident,exercise;
  const flightLabel=()=>home===farmSite?'HYDERABAD  /  TRAINING FARM':
    home===rescueSite?'HYDERABAD  /  NIGHT RESCUE DRILL':'HYDERABAD  /  FREE FLIGHT';
  let destination=null,loadingPad=true;
  const sky=createSky(T,scene,lowPower);
  const updateSkyline=createSkyline(T,scene);
  const traffic=createStreetLife(T,scene,[]);
  const world=createCityMap(T,scene,locations,()=>{redraw=true;},traffic,lowPower);
  const terrainClearance=world.clearance;
  world.clearance=(x,z)=>{
    const h=terrainClearance(x,z);
    if(!incident?.visible)return h;
    const dx=x-incident.position.x,dz=z-incident.position.z;
    return Math.abs(dx)<40&&Math.abs(dz)<60?Math.max(h,exercise.clearance(dx,dz)):h;
  };
  const aircraftShadow=createAircraftShadow(T,scene,world);
  const radar=makeRadar(world);
  const aircraft=createAircraftView(T,renderer,el("camera"));
  const payload=el('payload');
  const tank=el('water-tank'),level=el('water-level'),refill=el('refill');
  let engaged=false,beam,litres=level.max;
  function showWater(){
    level.value=litres;
    tank.classList.toggle('low',litres<=level.max*.2);
    el('water-value').textContent=litres>0&&litres<.1?'<0.1 L':litres.toFixed(1)+' L';
    refill.hidden=litres>0;
    payload.disabled=droneId==='agri'&&litres===0;
  }
  let drill,review,hint,refilling=false,elapsed=0,guided=false;
  const assist=el('drill-assist'),marker=el('drill-marker'),direction=el('drill-direction');
  const point=new T.Vector3();
  assist.onclick=()=>{
    guided=!guided;
    if(guided)review.guide();
    assist.setAttribute('aria-pressed',String(guided));
    view.focus({preventScroll:true});
  };
  el('drill-repeat').onclick=()=>prepare();
  function guideDrill(){
    const [cx,cz]=locations[home];
    const next=guided&&drill.nextTarget(x-cx,z-cz);
    marker.hidden=true;
    if(!next){direction.textContent='';return;}
    const dx=next.x+cx-x,dz=next.z+cz-z,range=Math.hypot(dx,dz);
    const heading=(Math.round(Math.atan2(dx,-dz)/rad)+360)%360;
    const tilt=Math.round(Math.atan2(next.y-y,range)/rad);
    direction.textContent=drill.rows
      ?next.label+(range>1?' · '+heading+'°':'')+'\n'+range.toFixed(1)+' m'
      :'HDG '+heading+'°\nTilt '+tilt+'°';
    // Float the lane cue above the crop in chase view, clear of the aircraft.
    const cueHeight=drill.rows&&!aircraft.firstPerson?Math.max(next.y,y-.08*range):next.y;
    point.set(next.x+cx,cueHeight,next.z+cz).project(camera);
    if(point.z< -1||point.z>1||Math.abs(point.x)>.96||Math.abs(point.y)>.92)return;
    marker.style.left=(50+50*point.x)+'%';
    marker.style.top=(50-50*point.y)+'%';
    marker.hidden=false;
  }
  const panel=el('drill'),chart=el('drill-map').getContext('2d');
  refill.onclick=()=>{refilling=true;prepare();};
  function startDrill(){
    if(home===farmSite&&droneId==='agri'){
      if(!refilling||!drill?.rows)drill=createSprayDrill();
    }else if(home===rescueSite&&droneId==='rescue'){
      drill=createSearchDrill(exercise,(u,v)=>world.clearance(incident.position.x+u,incident.position.z+v));
    }else drill=null;
    if(!refilling||!drill?.rows){
      elapsed=0;
      review=drill?createFlightReview(drill.rows?'farm':'rescue'):null;
    }
    el('flight-review').hidden=true;
    refilling=false;
    guided=false;
    assist.setAttribute('aria-pressed','false');
    marker.hidden=true;
    direction.textContent='';
    panel.hidden=!drill;
    if(drill)el('drill-name').textContent=drill.rows?'Spray coverage':'Survivors';
  }
  function completeDrill(){
    const {stats,tip}=drill.report();
    const {mode,time,best,improved}=review.finish(elapsed);
    el('review-mode').textContent=mode;
    el('review-tip').textContent=tip;
    const list=el('review-stats');
    list.replaceChildren();
    const times=[['Flight time',formatDrillTime(time)]];
    if(best!==null)times.push([improved?'New device best':'Device best',formatDrillTime(best)]);
    for(const [label,value] of [...times,...stats]){
      const term=document.createElement('dt'),result=document.createElement('dd');
      term.textContent=label;
      result.textContent=value;
      list.append(term,result);
    }
    const report=el('flight-review');
    report.hidden=false;
    report.open=innerHeight>=650;
    if(drill.rows){
      setPayload(false);
      showWater();
    }
  }
  function displayDrill(){
    const {rows,count,total}=drill;
    const finished=count===total;
    panel.classList.toggle('complete',finished);
    el('drill-time').textContent=Math.floor(elapsed/60)+'m '+String(Math.floor(elapsed%60)).padStart(2,'0')+'s';
    el('drill-time').hidden=finished;
    assist.hidden=finished;
    el('drill-repeat').hidden=!finished;
    guideDrill();
    el('drill-score').textContent=count+' / '+total+(rows?' m':'');
    el('drill-hint').textContent=!rows&&engaged&&!aircraft.firstPerson&&count<total&&!drill.held
      ?'Use FPV to aim · P':hint;
    chart.clearRect(0,0,400,60);
    if(rows){
      chart.font='bold 18px monospace';
      rows.forEach((row,i)=>{
        chart.fillStyle='#fff';chart.fillText(i+1,0,i*20+16);
        for(let j=0;j<row.length;j++){
          chart.fillStyle=row[j]?'#64dfa7':'#58605f';
          chart.fillRect(26+8*j,i*20+3,7,14);
        }
      });
      const lane=Math.round((x-farmCenter[0])/5),cell=Math.floor(farmCenter[1]-z-5);
      if(lane>=0&&lane<3&&cell>=0&&cell<45){
        chart.fillStyle='#fff';chart.fillRect(26+8*cell,lane*20,7,20);
      }
    }else{
      for(let i=0;i<total;i++){
        const w=400/total;
        chart.fillStyle='#58605f';chart.fillRect(i*w,0,w-5,60);
        chart.fillStyle='#64dfa7';
        chart.fillRect(i*w,0,(w-5)*(i<count?1:i===count?drill.held/1.5:0),60);
      }
    }
  }
  function setPayload(on){
    const tool=fleet[droneId].tool;
    engaged=!!tool&&on&&!payload.disabled;
    aircraft.payload(engaged);
    payload.hidden=!tool;
    payload.setAttribute('aria-pressed',String(engaged));
    payload.textContent=tool?tool+(engaged?' ON':' OFF'):'';
    payload.title='Toggle '+(tool||'payload')+' (F)';
    if(engaged&&droneId==='rescue'&&!beam)beam=createSearchlight(T,scene);
    beam?.setEnabled(engaged&&droneId==='rescue');
  }
  payload.onclick=()=>{
    if(phase!=='fly'||payload.hidden)return;
    setPayload(!engaged);
    if(droneId==='agri')showWater();
    view.focus({preventScroll:true});
  };
  let x,y,z,yaw,pitch,drag=null;
  const flight=CityDynamics.createDynamics();
  const contact=(state,dt)=>resolveCityContact(state,dt,world,inMap);
  const rad=Math.PI/180, keys=new Set();
  let street;
  let phase='prepare', pad, target, redraw=true;
  const gimbal=el('gimbal'),tilt=el('tilt'),tiltValue=el('tilt-value');
  const canTilt=()=>phase==='fly'&&aircraft.firstPerson&&(droneId==='mavic'||droneId==='rescue');
  function setTilt(degrees){
    pitch=degrees*rad;
    tilt.value=degrees;
    tiltValue.textContent=degrees+'°';
  }
  tilt.oninput=()=>setTilt(tilt.valueAsNumber);
  el('level-camera').onclick=()=>setTilt(0);
  el('down-camera').onclick=()=>setTilt(-90);
  setupTrafficPreview((peak,period,intensity)=>{traffic.setPeak(peak,period,intensity);redraw=true;});
  el('traffic-period').addEventListener('change',()=>view.focus());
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
    CityDynamics.resetDynamics(flight);
  }
  function moveStreet(step){
    street.step(step);
    el('street-back').disabled=!street.back;
    el('street-next').disabled=!street.next;
    view.focus({preventScroll:true});
  }
  function toggleStreet(){
    if(phase==='prepare'||home===farmSite)return;
    stopInput();
    if(engaged)setPayload(false);
    street=street?null:streetCamera(world.tiles,x,z,yaw);
    phase=street?'street':'fly';
    document.body.dataset.phase=phase;
    el('street-tools').hidden=!street;
    document.querySelector('.identity small').textContent=street?'HYDERABAD  /  STREET LEVEL':flightLabel();
    el('street-mode').textContent=street?'Return to drone':'Street level';
    if(street){
      // Keep the building in sight when switching from flight to the pavement.
      street.yaw=yaw;
      street.pitch=clamp(pitch,-.12,.45);
      el('street-name').textContent=street.name;
      el('notice').textContent='';
      moveStreet(0);
    }
    hudTime=-Infinity;
    view.focus({preventScroll:true});
  }
  el('street-mode').onclick=toggleStreet;
  el('street-back').onclick=()=>moveStreet(-10);
  el('street-next').onclick=()=>moveStreet(10);
  let selection=0;
  async function preview(index){
    const id=++selection;
    stopInput();loadingPad=true;
    home=index;destination=null;
    if(index<farmSite)cityHome=index;
    const farm=index===farmSite,night=index===rescueSite;
    document.body.dataset.scenario=farm?'farm':night?'rescue':'city';
    document.querySelector('.identity small').textContent=flightLabel();
    // Flight navigation offers only destinations reachable from this map.
    for(const option of el('places').options){
      option.hidden=option.value!=='reset'&&(farm!==(option.index===farmSite)||option.index===rescueSite&&!night);
    }
    el('route').textContent='';
    el('places').selectedIndex=index;
    const p=locations[index];
    el('loading').hidden=false;
    el('loading').querySelector('p').textContent='Preparing '+el('places').selectedOptions[0].text+'…';
    await world.prepare(p[0],p[1]);
    if(id!==selection)return;
    sky.userData.setNight(night);
    if(night&&!incident){
      incident=new T.Group();
      const [cx,cz]=p;
      incident.position.set(cx,0,cz);
      exercise=createRescueScene(T,incident,(u,v)=>world.ground(cx+u,cz+v));
      scene.add(incident);
    }
    if(incident)incident.visible=night;
    if(night)exercise.resetFound();
    [x,z]=p; yaw=p[3]*rad;pitch=p[4]*rad;
    pad=world.clearance(x,z);
    target=Math.max(p[2],pad+4);
    y=pad;loadingPad=false;redraw=true;
    el('loading').hidden=true;
  }
  let pending;
  const checklist=createPreflight({
    remote,lowPower,fleet,allowSkip:true,locations:Array.from(el('places').options,o=>o.text),
    defaultLocation(id){return id==='agri'?farmSite:id==='rescue'?rescueSite:cityHome;},
    onAircraft(id){document.body.dataset.aircraft=id;},
    onLocation(index){
      pending=preview(index);
      pending.catch(showError);
    },
    async onLaunch(index,height,id='mavic'){
      if(phase!=='prepare')return;
      try{await pending;}catch(error){showError(error);return;}
      if(index!==home)return;
      droneId=id;
      startDrill();
      const name=fleet[id].name;
      aircraft.select(id,name);
      tank.hidden=id!=='agri';
      litres=level.max;
      showWater();
      setPayload(false);
      el('change-drone').textContent=name;
      view.setAttribute('aria-label',name+' flight over Hyderabad');
      phase='fly';y=pad+height;pitch=index===18 ? -.06 : index>=15 ? .19 : index===14 ? .20 : index===6 ? -.30 : index===13 ? .065 : index===11 ? .17 : locations[index][5] ? .19 : -.035;
      if(id==='fpv')pitch=-.07;
      if(id==='rescue'||id==='agri')pitch=-.38;
      if(index===farmSite)pitch=-.10;
      if(index===rescueSite)pitch=-.045;
      Object.assign(flight,{x,y,z,yaw});
      document.body.dataset.phase=phase;
      view.focus();
    }
  });
  function prepare(){
    if(engaged)setPayload(false);
    phase='prepare';
    document.body.dataset.phase=phase;
    pending=preview(home);
    pending.then(()=>checklist.open(home),showError);
  }
  el('change-drone').onclick=prepare;
  el('places').add(new Option('New preflight…','reset'));
  el('places').onchange=()=>{
    if(el('places').value==='reset'){prepare();return;}
    destination=locations[el('places').selectedIndex];
    view.focus();
  };
  el('fullscreen').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch {el('fullscreen').hidden=true;}
    view.focus();
  };
  if(!document.fullscreenEnabled)el('fullscreen').style.display='none';
  addEventListener('keydown',e=>{
    if(phase==='prepare'||e.ctrlKey||e.metaKey||e.altKey||e.target.tagName==='SELECT')return;
    if(e.code==='KeyG'||(street&&e.code==='Escape')){if(!e.repeat)toggleStreet();return;}
    if(street){
      if(['ArrowUp','ArrowDown','KeyW','KeyS'].includes(e.code)){
        e.preventDefault();
        if(!e.repeat)moveStreet(['ArrowUp','KeyW'].includes(e.code)?10:-10);
      }
      return;
    }
    if(canTilt()&&(e.code==='KeyH'||e.code==='KeyB')){
      setTilt(e.code==='KeyH'?0:-90);return;
    }
    if(e.target===tilt&&e.code.startsWith('Arrow'))return;
    if(e.code==='KeyR'){if(!e.repeat)prepare();return;}
    if(e.code==='KeyZ' && !e.repeat)aircraft.cycleLens();
    if(e.code==='KeyV' && !e.repeat)aircraft.cycle();
    if(e.code==='KeyF' && !e.repeat)payload.click();
    if(e.code==='KeyP' && !e.repeat)el('fpv').click();
    if(e.code.startsWith('Arrow'))e.preventDefault();
    keys.add(e.code);
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('blur',()=>{stopInput();});
  view.onpointerdown=e=>{
    if(phase==='prepare')return;
    view.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};
  };
  view.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    if(street){
      street.yaw+=(e.clientX-drag.x)*.004;
      street.pitch=clamp(street.pitch-(e.clientY-drag.y)*.004,-1.4,1.4);
    }else{
      const sensitivity=.004/aircraft.zoom;
      flight.yaw+=(e.clientX-drag.x)*sensitivity;
      pitch=clamp(pitch-(e.clientY-drag.y)*sensitivity,-Math.PI/2,1.25);
    }
    drag.x=e.clientX;drag.y=e.clientY;
  };
  view.onlostpointercapture=()=>{drag=null;};
  view.onwheel=e=>{if(phase==='fly'&&e.altKey){e.preventDefault();pitch=clamp(pitch-e.deltaY*.001/aircraft.zoom,-Math.PI/2,1.25);}};
  const held=(...codes)=>Number(codes.some(code=>keys.has(code)));
  let last=performance.now(),hudTime=0;
  function frame(now){
    if(!loadingPad)world.stream(x,z);
    if(loadingPad||(phase==='prepare'&&!redraw)){last=now;requestAnimationFrame(frame);return;}
    redraw=false;
    const dt=clamp((now-last)/1000,0,.085);
    last=now;
    const turn=clamp(held('KeyE','ArrowRight')-held('KeyQ','ArrowLeft')+left[0],-1,1);
    const forward=held('KeyW')-held('KeyS')+right[1];
    const side=held('KeyD')-held('KeyA')+right[0];
    const up=clamp(held('ArrowUp','Space')-held('ArrowDown','KeyC')+left[1],-1,1);
    let warning='';
    if(phase==='fly'){
      if(engaged&&droneId==='agri'){
        // Training flow preset of six litres per simulated minute.
        litres=Math.max(0,litres-dt*.1);
        if(!litres){setPayload(false);showWater();}
      }
      warning=CityDynamics.advanceDynamics(flight,{
        forward,right:side,up,yaw:turn,aircraft:droneId,mode:remote.mode,boost:held('ShiftLeft','ShiftRight')
      },dt,contact);
      ({x,y,z,yaw}=flight);
      if(drill&&drill.count<drill.total){
        elapsed+=dt;
        const [cx,cz]=locations[home];
        hint=drill.step({x:x-cx,y,z:z-cz,yaw,pitch,engaged,speed:Math.hypot(flight.vx,flight.vz)},dt);
        if(drill.count===drill.total)completeDrill();
      }
    }
    // During the checks show a scenic preview while the aircraft stays at its pad.
    if(street)camera.position.set(street.x,street.y,street.z);
    else camera.position.set(x,phase==='prepare'?target:y,z);
    aircraft.advanceLens(dt);
    const adjusting=canTilt();
    if(gimbal.hidden===adjusting)gimbal.hidden=!adjusting;
    if(adjusting){
      pitch=clamp(pitch,-Math.PI/2,30*rad);
      const degrees=Math.round(pitch/rad);
      if(tilt.valueAsNumber!==degrees){
        tilt.value=degrees;
        tiltValue.textContent=degrees+'°';
      }
    }
    const firstPerson=phase==='fly'&&aircraft.firstPerson;
    const racing=firstPerson&&droneId==='fpv';
    const fov=(camera.aspect<1?78:60)+(racing?24:firstPerson?12:0);
    const zoom=firstPerson?aircraft.zoom:1;
    if(camera.fov!==fov||camera.zoom!==zoom){
      camera.fov=fov;camera.zoom=zoom;camera.updateProjectionMatrix();
    }
    const look=racing?clamp(pitch+.22*flight.pitch,-1.54,1.4):pitch;
    if(street)camera.rotation.set(street.pitch,-street.yaw,0,'YXZ');
    else camera.rotation.set(look,-yaw+aircraft.angle,racing?flight.roll*.68:firstPerson?0:-.024*flight.yawRate,'YXZ');
    if(engaged&&droneId==='rescue')beam.update(x,y,z,yaw,pitch);
    sky.position.copy(camera.position);
    sky.userData.update(dt,camera.position.y);
    camera.updateMatrixWorld();
    aircraftShadow(phase==='fly',x,y,z,yaw,fleet[droneId].footprint,droneId==='mavic'?null:flight);
    updateSkyline(street?.x??x,street?.z??z,world.tiles);
    world.update(dt,street?.x??x,street?.z??z,renderer,camera);
    if(incident?.visible)exercise.update(dt);
    renderer.render(scene,camera);
    if(phase==='fly')aircraft.draw(dt,now/1000,yaw,pitch,flight);
    if(now-hudTime>90){
      hudTime=now;
      if(drill&&phase==='fly')displayDrill();
      if(droneId==='agri'&&engaged)showWater();
      const deg=((Math.round((street?.yaw??yaw)/rad)%360)+360)%360;
      el('bearing').textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(deg/45)%8]+' '+String(deg).padStart(3,'0')+'°';
      el('height').textContent=Math.round(y-world.ground(x,z));
      el('speed').textContent=Math.round(3.6*Math.hypot(flight.vx,flight.vz));
      const lat=(cityOrigin[0]-(street?.z??z)/110680).toFixed(5), lon=(cityOrigin[1]+(street?.x??x)/106230).toFixed(5);
      el('coords').textContent=lat+'° N  '+lon+'° E';
      const panorama='https://www.google.com/maps/@?api=1&map_action=pano&viewpoint='+lat+'%2C'+lon+'&heading='+deg+'&pitch='+Math.round((street?.pitch??0)/rad);
      const map='https://www.google.com/maps/search/?api=1&query='+lat+'%2C'+lon;
      if(el('google-map').href!==map)el('google-map').href=map;
      if(el('street-view').href!==panorama)el('street-view').href=panorama;
      el('notice').textContent=warning;
      if(street)radar(street.x,street.z,street.yaw,null);
      else radar(x,z,yaw,destination);
      remote.update(y-world.ground(x,z),Math.hypot(flight.vx,flight.vz),yaw,{up,yaw:turn,forward,right:side});
    }
    requestAnimationFrame(frame);
  }
  prepare();
  frame(performance.now());
}
function showError(error){
  console.error(error);
  el('loading').hidden=false;
  el('loading').querySelector('p').textContent='Unable to load the map. '+error.message;
}
start().catch(showError);
