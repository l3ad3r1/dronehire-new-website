'use strict';
const $=id=>document.getElementById(id), P=FlightPhysics;
let state=P.fresh(), paused=false, view='chase', lesson=0, hover=0, route=0, turnStart=0, flew=false, completed=[], free=false, sessionDone=false;
try{completed=JSON.parse(localStorage.getItem('dronehire-flight-lessons')||localStorage.getItem('lift-lessons')||'[]');if(!Array.isArray(completed))completed=[];completed=completed.filter(x=>Number.isInteger(x)&&x>=0&&x<5);}catch{}
const keys=new Set(), sticks={left:{x:0,y:0},right:{x:0,y:0}};
const targets=[{x:0,z:-15},{x:15,z:-15},{x:15,z:0}];
const lessons=[['Take off','Meet your aircraft','Let’s get off the ground.','Select Preflight or press Space. Prepare the aircraft, then hold the throttle to climb to 2 m.'],['Find your hover','Altitude & steady control','Find a steady hover.','Use W to rise to 3–5 m, then release the controls. Hold steady for 5 seconds.'],['Turn with confidence','Yaw & orientation','See where the nose goes.','Hold A or D to turn through 360°. Notice that the forward direction turns with you.'],['Fly a simple route','Pitch & roll','Follow the orange beacons.','Fly within 2.5 m of each beacon at 3–7 m altitude. Arrows move relative to the nose.'],['Bring it home','Controlled landing','Finish with a gentle landing.','Return to the H pad. Brake, then descend with S or Land. Keep descent below 1 m/s.']];
function notify(t){$('notice').textContent=t;}
function save(){try{localStorage.setItem('dronehire-flight-lessons',JSON.stringify(completed));}catch{}}
function renderLessons(){
  $('lessonList').innerHTML=lessons.map((l,i)=>`<button class="lesson ${!free&&i===lesson?'current':''} ${completed.includes(i)?'complete':''}" data-lesson="${i}" aria-label="Lesson ${i+1}: ${l[0]}${completed.includes(i)?', completed':''}" ${!free&&i===lesson?'aria-current="step"':''}><span class="num">${completed.includes(i)?'✓':String(i+1).padStart(2,'0')}</span><span><b>${l[0]}</b><small>${l[1]}</small></span><span class="arrow">${i===lesson&&!free?'↗':'·'}</span></button>`).join('');
  $('lessonCount').textContent=free?'FREE FLIGHT':`${String(lesson+1).padStart(2,'0')} / 05`;
  $('coachTitle').textContent=free?'Your field. Your pace.':lessons[lesson][2];
  $('coachText').textContent=free?'Explore the field, change camera views, or add light wind. Select any lesson to return to training.':lessons[lesson][3];
  $('nextBtn').hidden=free||!sessionDone;$('nextBtn').textContent=lesson===4?'Finish · Free flight →':'Next lesson →';
  $('freeBtn').textContent=free?'RETURN TO GUIDED TRAINING ↗':'ENTER FREE FLIGHT ↗';
}
function selectLesson(i){lesson=i;free=false;sessionDone=false;hover=0;route=0;turnStart=state.turn;flew=state.airborne;renderLessons();updateBeacons();notify(lessons[i][3]);}
function complete(){sessionDone=true;if(!completed.includes(lesson)){completed.push(lesson);save();}renderLessons();notify(`Lesson complete: ${lessons[lesson][0]}. Nice work!`);}
function progress(v,text){$('progress').style.width=`${P.clamp(v,0,1)*100}%`;$('progressText').textContent=text;}
function lessonUpdate(dt){
  if(free){progress(0,'Explore at your own pace');return;}
  if(sessionDone){progress(1,'Skill completed · select lesson to repeat');return;}
  if(lesson===0){progress(state.y/1.95,`${state.y.toFixed(1)} / 2 m takeoff`);if(state.y>=1.95)complete();}
  if(lesson===1){if(state.y>=3&&state.y<=5&&Math.hypot(state.vx,state.vz)<.35&&Math.abs(state.vy)<.25)hover+=dt;else hover=0;progress(hover/5,`${Math.min(5,hover).toFixed(1)} / 5 seconds steady`);if(hover>=5)complete();}
  if(lesson===2){const turn=state.turn-turnStart;progress(turn/(2*Math.PI),`${Math.min(360,Math.round(turn*180/Math.PI))} / 360° rotation`);if(turn>=2*Math.PI)complete();}
  if(lesson===3){const t=targets[route];if(t&&state.y>=3&&state.y<=7&&Math.hypot(state.x-t.x,state.z-t.z)<2.5){route++;notify(`Beacon ${route} reached.${route<3?' Follow the next orange marker.':''}`);updateBeacons();}progress(route/3,`${route} / 3 beacons reached`);if(route===3)complete();}
  if(lesson===4){if(state.y>1.5)flew=true;progress(flew?.5:0,state.airborne?'Return to H · land gently':'Take off to begin landing practice');if(flew&&!state.airborne&&state.event.startsWith('Smooth'))complete();}
}
let missionRun=null,missionBeacon,world,atmosphere,scene,camera,renderer,drone,rotors=[],beacons=[],shadow,cameraPos=new THREE.Vector3(1,6,22),look=new THREE.Vector3(0,4,-7);
const viewport=$('viewport');
function mat(c,other={}){return new THREE.MeshStandardMaterial({color:c,roughness:.88,...other});}
function mesh(geo,material,x=0,y=0,z=0,parent=scene){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function box(w,h,d,m,x,y,z,parent=scene){return mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z,parent);}
function initScene(){
 scene=new THREE.Scene();scene.background=new THREE.Color('#b7d2e1');scene.fog=new THREE.Fog('#b7d2e1',115,300);
 camera=new THREE.PerspectiveCamera(55,1,.1,400);renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.85;viewport.prepend(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0xe7f5ee,0x607650,.65));const sun=new THREE.DirectionalLight(0xffedd0,.85);sun.position.set(-35,65,25);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-75,right:75,top:75,bottom:-75,far:160});sun.shadow.bias=-.001;scene.add(sun);
 world=createHyderabadWorld(THREE,scene);
 atmosphere=HyderabadAtmosphere.create(THREE,scene);atmosphere.setMode($('weather').value);
 const white=mat('#e2e5d1');
 const pad=mesh(new THREE.CylinderGeometry(3.2,3.3,.08,64),mat('#435e56'),0,.04,0);pad.receiveShadow=true;
 const pc=document.createElement('canvas');pc.width=pc.height=256;const ctx=pc.getContext('2d');ctx.fillStyle='#435e56';ctx.fillRect(0,0,256,256);ctx.strokeStyle='#efeee0';ctx.lineWidth=6;ctx.beginPath();ctx.arc(128,128,110,0,Math.PI*2);ctx.stroke();ctx.font='bold 125px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#efeee0';ctx.fillText('H',128,134);const decal=mesh(new THREE.CircleGeometry(3.15,64),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(pc)}),0,.088,0);decal.rotation.x=-Math.PI/2;
 const orange=mat('#e38c54');for(const [x,z] of [[-5,5],[5,5],[-5,-5],[5,-5]]){box(.55,.07,.55,white,x,.05,z);mesh(new THREE.ConeGeometry(.2,.7,12),orange,x,.43,z);}
 targets.forEach((t,i)=>{const group=new THREE.Group();group.position.set(t.x,0,t.z);scene.add(group);const ring=mesh(new THREE.TorusGeometry(2.5,.065,8,64),new THREE.MeshBasicMaterial({color:'#e98548',transparent:true,opacity:.8}),0,4,0,group);ring.rotation.x=Math.PI/2;const base=mesh(new THREE.RingGeometry(2.25,2.5,64),new THREE.MeshBasicMaterial({color:'#f1a76f',side:THREE.DoubleSide}),0,.06,0,group);base.rotation.x=-Math.PI/2;const beam=mesh(new THREE.CylinderGeometry(.025,.025,4,8),new THREE.MeshBasicMaterial({color:'#f1c29a'}),0,2,0,group);beacons.push(group);});
 drone=new THREE.Group();scene.add(drone);const shell=mat('#9da7a3',{metalness:.25,roughness:.5}),underside=mat('#3a4546'),prop=mat('#283a38');box(.62,.23,1.02,shell,0,.1,0,drone);box(.48,.14,.56,underside,0,-.03,-.15,drone);box(.36,.04,.57,mat('#b7bfba'),0,.238,.05,drone);
 for(const x of [-1,1])for(const z of [-1,1]){const arm=box(.69,.09,.13,shell,x*.5,.05,z*.35,drone);arm.rotation.y=-x*z*.4;mesh(new THREE.CylinderGeometry(.12,.1,.14,16),underside,x*.82,.13,z*.5,drone);const rotor=new THREE.Group();rotor.position.set(x*.82,.23,z*.5);drone.add(rotor);box(.87,.018,.065,prop,0,0,0,rotor);rotors.push(rotor);const disk=mesh(new THREE.CircleGeometry(.44,32),new THREE.MeshBasicMaterial({color:'#32443d',transparent:true,opacity:.12,side:THREE.DoubleSide}),0,.012,0,rotor);disk.rotation.x=-Math.PI/2;box(.045,.17,.05,underside,x*.7,-.055,z*.5,drone);mesh(new THREE.SphereGeometry(.045,8,8),new THREE.MeshBasicMaterial({color:z<0?'#e65f44':'#78c395'}),x*.8,.12,z*.59,drone);}
 box(.28,.2,.2,underside,0,-.08,-.56,drone);const lens=mesh(new THREE.CylinderGeometry(.072,.072,.05,20),mat('#173735',{metalness:.6,roughness:.15}),0,-.08,-.68,drone);lens.rotation.x=Math.PI/2;
 missionBeacon=new THREE.Group();scene.add(missionBeacon);missionBeacon.visible=false;
 const marker=mesh(new THREE.TorusGeometry(2.8,.1,8,48),new THREE.MeshBasicMaterial({color:0xff8a36}),0,0,0,missionBeacon);marker.rotation.x=Math.PI/2;
 mesh(new THREE.CylinderGeometry(.035,.035,10,8),new THREE.MeshBasicMaterial({color:0xffa657,transparent:true,opacity:.65}),0,5,0,missionBeacon);
 shadow=mesh(new THREE.CircleGeometry(1.15,32),new THREE.MeshBasicMaterial({color:'#273c31',transparent:true,opacity:.18,depthWrite:false}),0,.1,0);shadow.rotation.x=-Math.PI/2;shadow.castShadow=false;
 new ResizeObserver(()=>{const {width,height}=viewport.getBoundingClientRect();renderer.setSize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix();}).observe(viewport);
 updateBeacons();
}
function updateBeacons(){beacons.forEach((b,i)=>{b.visible=!missionRun&&(free||lesson===3);b.children.forEach(m=>{m.material.color.set(i===route?'#ef9958':'#b7cabb');});});}
function mapDraw(){const c=$('minimap').getContext('2d');c.clearRect(0,0,150,150);c.fillStyle='#e7ecdc';c.fillRect(0,0,150,150);c.strokeStyle='#c9d3bf';c.lineWidth=1;for(let i=15;i<150;i+=20){c.beginPath();c.moveTo(i,0);c.lineTo(i,150);c.moveTo(0,i);c.lineTo(150,i);c.stroke();}c.beginPath();c.arc(75,75,65,0,Math.PI*2);c.stroke();c.fillStyle='#597265';c.font='bold 10px Arial';c.textAlign='center';c.fillText('H',75,79);if(free||lesson===3)targets.forEach((t,i)=>{c.fillStyle=i===route?'#d8773e':'#95a689';c.beginPath();c.arc(75+t.x,75+t.z,4,0,Math.PI*2);c.fill();});const target=missionRun&&HyderabadMissions.current(missionRun);if(target&&['capture','hold'].includes(target.kind)){c.strokeStyle='#ff5500';c.lineWidth=2;c.beginPath();c.arc(75+target.x,75+target.z,4,0,Math.PI*2);c.stroke();}c.save();c.translate(75+state.x,75+state.z);c.rotate(state.yaw);c.fillStyle='#244f46';c.beginPath();c.moveTo(0,-7);c.lineTo(5,5);c.lineTo(0,2);c.lineTo(-5,5);c.closePath();c.fill();c.restore();}
const landmarkPoints=[[-38,25,-42],[43,1,-19],[36,13,-29]];
const landmarkLabels=[...$('landmarkLabels').children],labelPoint=new THREE.Vector3();let labelClock=0;
function updateLandmarkLabels(dt){
 labelClock+=dt;if(labelClock<.15)return;labelClock=0;
 landmarkPoints.forEach((point,i)=>{
  labelPoint.set(...point).project(camera);const label=landmarkLabels[i];
  const visible=labelPoint.z>=-1&&labelPoint.z<=1&&Math.abs(labelPoint.x)<.9&&Math.abs(labelPoint.y)<.85;
  label.style.display=visible?'block':'none';
  if(visible){label.style.left=`${(labelPoint.x+1)*50}%`;label.style.top=`${Math.max(28,(1-labelPoint.y)*50)}%`;}
 });
}
function input(){return {up:(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0)-sticks.left.y,yaw:(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+sticks.left.x,forward:(keys.has('ArrowUp')?1:0)-(keys.has('ArrowDown')?1:0)-sticks.right.y,right:(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0)+sticks.right.x};}
function clearInput(){keys.clear();for(const side of ['left','right']){sticks[side].x=sticks[side].y=0;$(side+'Stick').querySelector('.stick-knob').style.transform='';}}
function togglePause(value=!paused){paused=value;clearInput();$('pauseOverlay').hidden=!paused;$('pauseBtn').innerHTML=paused?'▶ <span>Resume</span>':'Ⅱ <span>Pause</span>';}
const lessonChecks=createPreflight({
 locations:['Training pad'],onLocation:()=>{},battery:()=>Math.round(state.battery),
 onCancel:()=>viewport.focus({preventScroll:true}),
 onLaunch(index,height){
  clearInput();
  if(!paused&&!state.airborne&&state.battery>0){
    state.y=height;state.airborne=true;state.auto=null;
    notify('Manual takeoff complete. Hold your hover.');
  }
  viewport.focus({preventScroll:true});
 }
});
function toggleFlight(){
 if(paused)return;
 if(!state.airborne){
  if(state.battery<=0){notify('Battery depleted. Reset to start a new flight.');return;}
  clearInput();lessonChecks.open(0);return;
 }else{state.auto=state.auto==='land'?null:'land';notify(state.auto?'Landing at current position. Press Land again to cancel.':'Landing cancelled. You have control.');}viewport.focus({preventScroll:true});}
function reset(){if(missionRun)missionRun=HyderabadMissions.create(missionRun.id);state=P.fresh();sessionDone=false;renderLessons();hover=route=0;turnStart=0;flew=false;clearInput();togglePause(false);updateBeacons();notify('Aircraft reset. Ready for a fresh flight.');updateMissionUI();}
function setView(v){view=v;document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('selected',b.dataset.view===v);b.setAttribute('aria-pressed',b.dataset.view===v);});}
$('takeoffBtn').onclick=toggleFlight;$('homeBtn').onclick=()=>{if(paused)return;if(state.airborne){state.auto=state.auto==='return'?null:'return';notify(state.auto?'Returning home: climb to 8 m, fly to H, then land.':'Return cancelled. You have control.');}else notify('Take off first to practice returning home.');};$('resetBtn').onclick=reset;$('pauseBtn').onclick=()=>togglePause();$('resumeBtn').onclick=()=>togglePause(false);
function updateMissionUI(){
 if(!missionRun)return;
 const step=HyderabadMissions.current(missionRun),status=`${missionRun.completed?'Complete':`Step ${missionRun.index+1}`} · Score ${missionRun.score}/100${step?.kind==='hold'?` · ${Math.min(step.seconds,missionRun.hold).toFixed(1)}/${step.seconds}s`:''}`;
 if($('missionStatus').textContent!==status+' — '+missionRun.message)$('missionStatus').textContent=status+' — '+missionRun.message;
 let guide='';
 if(step?.kind==='capture'||step?.kind==='hold'){const distance=Math.hypot(state.x-step.x,state.z-step.z);guide=`Target: ${Math.round(distance)} m · Altitude ${step.minY}–${step.maxY} m`;}
 if(step?.kind==='land')guide=`Home pad: ${Math.round(Math.hypot(state.x,state.z))} m`;
 if($('missionGuide').textContent!==guide)$('missionGuide').textContent=guide;
 $('captureBtn').hidden=step?.kind!=='capture';$('captureBtn').disabled=!HyderabadMissions.captureReady(missionRun,state);
}
$('missionSelect').innerHTML+=HyderabadMissions.missions.map(m=>`<option value="${m.id}">${m.title}</option>`).join('');
$('missionSelect').onchange=()=>{
 const id=$('missionSelect').value;missionRun=id?HyderabadMissions.create(id):null;
 document.body.classList.toggle('mission-active',!!missionRun);$('missionDetails').hidden=!missionRun;
 if(missionRun)$('missionDescription').textContent=HyderabadMissions.missions.find(m=>m.id===id).description;
 reset();viewport.focus({preventScroll:true});
};
$('captureBtn').onclick=()=>{if(missionRun){HyderabadMissions.update(missionRun,state,0,'capture');updateMissionUI();}};
$('lessonList').onclick=e=>{const b=e.target.closest('[data-lesson]');if(b)selectLesson(+b.dataset.lesson);};$('nextBtn').onclick=()=>{if(lesson<4)selectLesson(lesson+1);else{$('freeBtn').click();}};
$('freeBtn').onclick=()=>{if(free)selectLesson(lesson);else{free=true;renderLessons();updateBeacons();notify('Free flight. Explore the field at your own pace.');}};
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));$('weather').onchange=()=>{const mode=$('weather').value;atmosphere?.setMode(mode);$('skyLabel').textContent={day:'Clear skies',sunset:'Sunset',monsoon:'Monsoon rain'}[mode];};$('wind').onchange=()=>{$('windLabel').textContent=$('wind').checked?'Light wind':'Calm wind';};
let wasPaused=false;function openGuide(){wasPaused=paused;togglePause(true);$('guide').showModal();}for(const id of ['guideBtn','helpBtn'])$(id).onclick=openGuide;$('closeGuide').onclick=()=>$('guide').close();$('guide').addEventListener('close',()=>togglePause(wasPaused));$('trainingTab').onclick=()=>{viewport.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});viewport.focus({preventScroll:true});};
const flightKeys=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;if(e.code==='Space'&&e.target.tagName==='BUTTON')return;if(flightKeys.includes(e.code)){e.preventDefault();if(!paused)keys.add(e.code);}if(e.repeat)return;if(e.code==='Space'){e.preventDefault();toggleFlight();}if(e.code==='KeyP')togglePause();if(e.code==='KeyR')reset();if(e.code==='KeyC')setView(['chase','pilot','top'][(['chase','pilot','top'].indexOf(view)+1)%3]);});document.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{if(state.airborne)togglePause(true);else clearInput();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.airborne)togglePause(true);});
for(const side of ['left','right']){const el=$(side+'Stick');let pointer=null;const move=e=>{if(e.pointerId!==pointer||paused)return;const r=el.getBoundingClientRect(),limit=r.width*.33;let x=(e.clientX-r.left-r.width/2)/limit,y=(e.clientY-r.top-r.height/2)/limit;const len=Math.hypot(x,y);if(len>1){x/=len;y/=len;}sticks[side]={x,y};};el.onpointerdown=e=>{if(paused)return;pointer=e.pointerId;el.setPointerCapture(pointer);move(e);};el.onpointermove=move;const release=()=>{pointer=null;sticks[side]={x:0,y:0};};el.onpointerup=release;el.onpointercancel=release;el.onlostpointercapture=release;}
const stickParents={left:$('leftStick').parentElement,right:$('rightStick').parentElement}; const touchLayout=matchMedia('(max-width:850px), (pointer: coarse)'); function placeSticks(){for(const side of ['left','right']){const el=$(side+'Stick');if(touchLayout.matches)viewport.append(el);else stickParents[side].prepend(el);}} touchLayout.addEventListener('change',placeSticks);placeSticks();
let last=performance.now();function frame(now){requestAnimationFrame(frame);const dt=Math.min((now-last)/1000,.05);last=now;const controls=input();for(const k in controls)controls[k]=P.clamp(controls[k],-1,1);
 if(!paused){P.update(state,controls,dt,$('mode').value,$('wind').checked,world.obstacles);if(state.event)notify(state.event);if(missionRun){HyderabadMissions.update(missionRun,state,dt);updateMissionUI();}else lessonUpdate(dt);}
 const missionStep=missionRun&&HyderabadMissions.current(missionRun);
 if(missionBeacon){missionBeacon.visible=!!missionStep&&['capture','hold','land'].includes(missionStep.kind);if(missionBeacon.visible)missionBeacon.position.set(missionStep.x||0,.12,missionStep.z||0);}
 atmosphere?.update(paused?0:dt,state.x,state.z);
 drone.position.set(state.x,state.y+.3,state.z);drone.rotation.set(-controls.forward*(state.airborne?.09:0),-state.yaw,-controls.right*(state.airborne?.09:0),'YXZ'); // Three's negative yaw matches clockwise navigation heading.
 if(state.airborne&&!paused)rotors.forEach((r,i)=>r.rotation.y+=dt*65*(i%2?1:-1));shadow.position.set(state.x,.1,state.z);shadow.scale.setScalar(1+state.y*.04);shadow.material.opacity=.2/(1+state.y*.08);
 const s=Math.sin(state.yaw),c=Math.cos(state.yaw);let desired,aim;
 if(view==='chase'){desired=new THREE.Vector3(state.x-s*22+1,state.y+6,state.z+c*22);aim=new THREE.Vector3(state.x+s*7,state.y+4,state.z-c*7);drone.visible=true;camera.up.set(0,1,0);}
 else if(view==='pilot'){desired=new THREE.Vector3(state.x+s*.8,state.y+.4,state.z-c*.8);aim=new THREE.Vector3(state.x+s*30,state.y-2,state.z-c*30);drone.visible=false;camera.up.set(0,1,0);}
 else{desired=new THREE.Vector3(state.x,Math.max(40,state.y+25),state.z+.01);aim=new THREE.Vector3(state.x,0,state.z);drone.visible=true;camera.up.set(0,0,-1);}
 cameraPos.lerp(desired,view==='pilot'?1:1-Math.exp(-4*dt));look.lerp(aim,view==='pilot'?1:1-Math.exp(-5*dt));camera.position.copy(cameraPos);camera.lookAt(look);renderer.render(scene,camera);updateLandmarkLabels(dt);
 $('alt').innerHTML=`${state.y.toFixed(1)} <small>m</small>`;$('speed').innerHTML=`${Math.hypot(state.vx,state.vz).toFixed(1)} <small>m/s</small>`;$('distance').innerHTML=`${Math.hypot(state.x,state.z).toFixed(1)} <small>m</small>`;$('timer').textContent=`${String(Math.floor(state.time/60)).padStart(2,'0')}:${String(Math.floor(state.time%60)).padStart(2,'0')}`;$('battery').innerHTML=`${Math.ceil(state.battery)} <small>%</small>`;
 const deg=((state.yaw*180/Math.PI)%360+360)%360;$('heading').textContent=`${['N','NE','E','SE','S','SW','W','NW'][Math.round(deg/45)%8]} · ${String(Math.floor(deg)).padStart(3,'0')}°`;$('flightState').textContent=paused?'Paused':!state.airborne?'Ready for takeoff':state.auto==='return'?'Returning home':state.auto==='land'?'Landing':state.auto==='takeoff'?'Taking off':'In flight · GPS hold';
 $('takeoffBtn').innerHTML=state.airborne?(state.auto==='land'?'× &nbsp; Cancel landing':'↓ &nbsp; Land <kbd>SPACE</kbd>'):'↑ &nbsp; Preflight <kbd>SPACE</kbd>';$('homeBtn').textContent=state.auto==='return'?'× Cancel return':'⌂ Return home';$('takeoffBtn').disabled=paused;$('homeBtn').disabled=paused;
 for(const [side,x,y] of [['left',controls.yaw,-controls.up],['right',controls.right,-controls.forward]]){$(side+'Stick').querySelector('.stick-knob').style.transform=`translate(${x*$(side+'Stick').clientWidth*.33}px,${y*$(side+'Stick').clientWidth*.33}px)`;}mapDraw();
}
function reportFrameHeight(){if(window.parent===window)return;const main=document.querySelector('main');if(!main)return;const height=Math.ceil(main.getBoundingClientRect().height);window.parent.postMessage({type:'flight-lab:height',height},window.location.origin)}
if(window.parent!==window){const frameMain=document.querySelector('main');if(frameMain&&'ResizeObserver'in window)new ResizeObserver(reportFrameHeight).observe(frameMain);window.addEventListener('load',reportFrameHeight);window.addEventListener('resize',reportFrameHeight);window.addEventListener('message',event=>{if(event.origin===window.location.origin&&event.data?.type==='flight-lab:request-height')reportFrameHeight()});document.fonts?.ready.then(reportFrameHeight);requestAnimationFrame(()=>requestAnimationFrame(reportFrameHeight))}
renderLessons();try{initScene();requestAnimationFrame(frame);}catch(e){notify('The 3D field could not start. Open this folder in a browser with WebGL enabled.');console.error(e);}


