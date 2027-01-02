/* Shared ground exercise for free flight and lessons. No real aircraft connection. */
function preparationState(){
  const arms=[false,false,false,false], props=[false,false,false,false];
  let powered=false, area=false, home=false, altitude=0, armed=false, height=0;
  const ready=()=>powered && area && home && altitude>40;
  return {
    arms,props,ready,
    unfold(i){if(i>=0 && i<4)arms[i]=true;},
    inspect(i){if(arms.every(Boolean) && i>=0 && i<4)props[i]=true;},
    power(){return powered=props.every(Boolean);},
    check(clear,pin,metres){if(!armed){area=clear;home=pin;altitude=metres;}},
    arm(){return armed=ready();},
    lift(dt,input){if(armed && input)height=Math.min(2,height+Math.min(.15,dt)*1.25*Math.max(0,Math.min(1,Number(input))));return height;}
  };
}

// A costly map load can leave the first animation timestamp older than the dialog opening time.
function preflightDelta(now,last){
  return Math.max(0,Math.min(.15,(now-last)/1000));
}

function preflightView(){
  let yaw=0,pitch=0,scale=1;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  return {
    get yaw(){return yaw;},get pitch(){return pitch;},get scale(){return scale;},
    orbit(dx,dy){yaw-=dx*.012;pitch=clamp(pitch+dy*.009,-.65,.4);},
    dolly(factor){scale=clamp(scale*factor,.55,1.8);},
    reset(){yaw=0;pitch=0;scale=1;}
  };
}

function preflightRotorAngle(x,y,basis){
  if(!basis)return null;
  const {cx,cy,xx,xy,zx,zy}=basis,det=xx*zy-xy*zx;
  if(Math.abs(det)<1)return null;
  const dx=x-cx,dy=y-cy,u=(dx*zy-dy*zx)/det,v=(xx*dy-xy*dx)/det;
  return Math.hypot(u,v)<.14?null:Math.atan2(v,u);
}
function preflightTurnDelta(from,to){
  return Math.atan2(Math.sin(to-from),Math.cos(to-from));
}

function createPreflight({remote,locations,onLocation,onLaunch,onCancel,fleet,onAircraft,defaultLocation,lowPower=false,allowSkip=false,battery=()=>100}){
  const T=THREE, dialog=document.createElement('dialog');
  dialog.className='pf-dialog';
  dialog.setAttribute('aria-label','Mavic 3 Pro preflight');
  dialog.innerHTML=`
    <div class="pf-head">
      <div><small>DRONEHIRE &nbsp; / &nbsp; FLIGHT LAB</small><strong>DJI Mavic 3 Pro</strong>${fleet?'<div class="pf-role" aria-live="polite"></div>':''}</div>
      <select aria-label="Launch site"></select>
    </div>
    ${fleet?'<div class="pf-fleet" role="radiogroup" aria-label="Choose aircraft"></div>':''}
    <div class="pf-strip"></div>
    <div class="pf-layout">
      <div class="pf-stage">
        <canvas tabindex="0" aria-label="Interactive Mavic 3 Pro on a landing pad"></canvas>
        <span class="pf-live">POWER OFF</span>
        <div class="pf-rotor-grip" hidden aria-hidden="true"></div>
        <div class="pf-pins"></div>
      </div>
      <div class="pf-instructions">
        <div class="pf-view-tools" role="group" aria-label="Model view">
          <button type="button" class="pf-inspect-mode" aria-pressed="false">Touch orbit</button>
          <button type="button" class="pf-zoom-out" aria-label="Zoom out">−</button>
          <button type="button" class="pf-zoom-in" aria-label="Zoom in">+</button>
          <button type="button" class="pf-view-reset">Reset view</button>
          <small class="pf-pointer-hint">Drag to orbit. Click the pad to enable wheel zoom.</small>
          <small class="pf-touch-hint">Turn on Touch orbit to tilt the view with a swipe.</small>
        </div>
        <div class="pf-copy" aria-live="polite"></div>
        <div class="pf-tools"></div>
      </div>
    </div>
    <div class="remote-dock pf-remote" hidden></div>
    <div class="pf-foot"><button id="pf-reset">Reset</button><span>Simulated flight only</span>
    ${onCancel?'<button id="pf-cancel">Cancel</button>':'<a href="/training/lessons" target="_top">Flight school →</a>'}</div>`;
  document.body.append(dialog);
  const $=selector=>dialog.querySelector(selector);
  const site=$('select'),stage=$('.pf-stage'),canvas=$('canvas'),pins=$('.pf-pins'),tools=$('.pf-tools');
  const grip=$('.pf-rotor-grip');
  locations.forEach((name,i)=>site.add(new Option(name,i)));
  const steps=['Arms','Propellers','Power','Checks','Takeoff'];
  const dock=$('.pf-remote');
  const trainer=createRemote(dock,{
    mode:remote.mode,
    onMode:mode=>{remote.setMode(mode);const menu=document.getElementById('mode');if(menu)menu.value=mode;},
    onBrake:()=>{hold=false;}
  });
  function displayRadio(show){
    trainer.clear();dock.hidden=!show;
    dialog.classList.toggle('using-rc',show);
    trainer.setMode(remote.mode);
  }
  const renderer=new T.WebGLRenderer({canvas,antialias:!lowPower,alpha:false});
  renderer.outputEncoding=T.sRGBEncoding;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(38,1,.005,25);
  const sun=new T.DirectionalLight(0xfff0da,1.15);
  sun.position.set(-1,2,1);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-.55,right:.55,top:.55,bottom:-.55,near:.1,far:4});
  const shadowSize=lowPower?512:1024;
  sun.shadow.mapSize.set(shadowSize,shadowSize);sun.shadow.normalBias=.0006;
  scene.add(sun,new T.HemisphereLight(0xe1eeff,0xffecd6,.86));
  createLaunchPad(T,scene);
  const models=new Map();
  let aircraft,drone,model,arms,fixedArms;
  function selectAircraft(id){
    if(model)scene.remove(model);
    aircraft=id;
    fixedArms=id==='fpv';
    steps[0]=fixedArms?'Mounts':'Arms';
    if(!models.has(id)){
      const craft=fleet?createFleetDrone(T,id):createMavic(T);
      craft.model.traverse(o=>{if(o.isMesh&&!o.material.transparent){o.castShadow=true;o.receiveShadow=true;}});
      models.set(id,craft);
    }
    drone=models.get(id);
    ({model,arms}=drone);
    scene.add(model);
    if(fleet){
      onAircraft?.(id);
      const {name,description}=fleet[id];
      $('.pf-head strong').textContent=name;
      $('.pf-role').textContent=description;
      dialog.setAttribute('aria-label',name+' preflight');
      canvas.setAttribute('aria-label','Interactive '+name+' on a landing pad');
    }
  }
  if(fleet){
    const names={mavic:'Mavic 3 Pro',fpv:'DJI FPV',agri:'Agras T25',rescue:'M30T'};
    for(const [id,profile] of Object.entries(fleet)){
      const label=document.createElement('label'),radio=document.createElement('input');
      radio.type='radio';radio.name='pf-aircraft';radio.value=id;radio.checked=id==='mavic';
      radio.setAttribute('aria-label',profile.name+' · Normal mode '+profile.kmh+' km/h');
      radio.onchange=()=>{
        selectAircraft(id);
        const index=defaultLocation?.(id);
        if(index!=null&&index!==site.selectedIndex){
          site.selectedIndex=index;
          onLocation(index);
        }
        reset();
      };
      const speed=document.createElement('span');
      speed.textContent='N '+profile.kmh+' km/h';
      label.append(radio,names[id],speed);
      $('.pf-fleet').append(label);
    }
  }
  selectAircraft('mavic');
  const v=new T.Vector3(), aim=new T.Vector3(), focus=new T.Vector3(), destination=new T.Vector3();
  const extension=[0,0,0,0], blades=[0,0,0,0];
  let state,step,chosen,hold,powerTime,last,request,height,spinning,zoom,angle,drag=null;
  let rotorDrag=null,rotorBasis=null,recordTurn=null;
  const view=preflightView(),orbitMode=$('.pf-inspect-mode');
  function setOrbitMode(active){
    stage.classList.toggle('pf-touch-orbit',active);
    orbitMode.setAttribute('aria-pressed',String(active));
  }
  orbitMode.onclick=()=>setOrbitMode(orbitMode.getAttribute('aria-pressed')!=='true');
  $('.pf-zoom-out').onclick=()=>view.dolly(1.2);
  $('.pf-zoom-in').onclick=()=>view.dolly(1/1.2);
  $('.pf-view-reset').onclick=()=>view.reset();
  let markers=[];
  function action(label,handler,primary=false,parent=tools){
    const button=document.createElement('button');
    button.textContent=label;button.type='button';button.onclick=handler;
    if(primary)button.className='pf-primary';
    parent.append(button);
    return button;
  }
  function clear(){
    hold=false;drag=null;pins.hidden=false;markers=[];pins.replaceChildren();tools.replaceChildren();
    if(rotorDrag&&grip.hasPointerCapture?.(rotorDrag.id))grip.releasePointerCapture(rotorDrag.id);
    rotorDrag=null;rotorBasis=null;recordTurn=null;grip.hidden=true;
  }
  function describe(title,body){
    $('.pf-copy').innerHTML='<h2>'+title+'</h2><p>'+body+'</p>';
  }
  function marker(i,label,fn){
    const pin=action(i+1,fn,false,pins);
    pin.setAttribute('aria-label',label);pin.title=label;
    markers.push({pin,i});
  }
  function show(next){
    clear();displayRadio(next===4);step=next;chosen=-1;
    $('.pf-strip').innerHTML=steps.map((s,i)=>'<span class="'+(i<step?'done':i===step?'current':'')+'">'+(i<step?'✓ ':i+1+' ')+s+'</span>').join('');
    if(step<2){
      const inspecting=step===1;
      const flags=inspecting?state.props:state.arms;
      const count=flags.filter(Boolean).length;
      if(fixedArms){
        describe(inspecting?'Fit the propellers':'Check motor mounts',
          inspecting?'Tap each motor to fit a three-blade propeller. Turn it to inspect the hub and tips.':'The arms are fixed. Drag the pad to rotate, then tap each mount to confirm it looks secure.');
      }else{
        describe(inspecting?'Inspect the propellers':'Unfold the arms',
          inspecting?'Select a motor to spread its blades and inspect each tip.':'Tap each numbered motor to swing its arm into place. Drag the pad to rotate.');
      }
      arms.forEach((arm,i)=>{
        if(flags[i])return;
        const label=fixedArms
          ?(inspecting?'Fit '+arm.name+' propeller':'Check '+arm.name+' mount')
          :(inspecting?'Inspect ':'Unfold ')+arm.name;
        marker(i,label,()=>{
          if(inspecting)inspect(i);
          else{state.unfold(i);show(state.arms.every(Boolean)?1:0);}
        });
      });
      tools.innerHTML='<span class="pf-count">'+count+' / 4 '+(inspecting?'inspected':fixedArms?'checked':'unfolded')+'</span>';
      if(!inspecting){
        const practice=action('Practice sticks',()=>{
          const open=dock.hidden;
          displayRadio(open);
          practice.textContent=open?(fixedArms?'Back to mounts':'Back to arms'):'Practice sticks';
          pins.hidden=open;
          if(open)describe('Mode 2 · Motors off','Left stick controls lift and yaw. Right stick controls pitch and roll. Drag either one to see its effect.');
          else show(0);
        });
      }
    }else if(step===2){
      describe('Power on','Hold the power button on the battery for one second. Watch for the status lights.');
      powerTime=0;
      const power=action('⏻',null,false,pins);
      power.className='pf-power';power.setAttribute('aria-label','Hold power button');
      markers.push({pin:power,i:-1});
      bindHold(power);
      tools.innerHTML='<progress aria-label="Power hold" value="0" max="1"></progress>';
    }else if(step===3){
      $('.pf-live').textContent='LINKED · '+battery()+'%';
      describe('Prepare for launch','Controller linked · Sensors OK. Choose a return height above a 40 m practice rooftop.');
      tools.innerHTML=`<label><input type="checkbox"> Launch area clear of people and obstacles</label>
        <label><input type="checkbox"> Confirm home at the selected site</label>
        <select aria-label="Practice return altitude"><option value="">Return height</option><option>30 m</option><option>40 m</option><option>60 m</option></select>
        <span role="status"></span>`;
      const [area,home]=tools.querySelectorAll('input'),select=tools.querySelector('select');
      const arm=action('Start motors',()=>{if(state.arm())show(4);},true);
      arm.disabled=true;
      const validate=()=>{
        const metres=parseInt(select.value)||0;
        state.check(area.checked,home.checked,metres);
        tools.querySelector('[role=status]').textContent=metres&&metres<=40?'Too low to clear the rooftop.':'';
        arm.disabled=!state.ready()||battery()<=0;
      };
      area.onchange=home.onchange=select.onchange=validate;
    }else{
      drone.motors(true);
      $('.pf-live').textContent='MOTORS ON';
      describe('Lift off manually','Push the left stick up to climb. Centre it to hover. At 2 m, both sticks control the aircraft.');
      tools.innerHTML='<output>0.0 m / 2 m</output>';
      bindHold(action('↑ Hold to climb',null,true));
    }
  }
  function inspect(i){
    clear();chosen=i;spinning=0;
    describe(arms[i].name+' propeller',fixedArms?
      'Check that the hub is seated. Drag around the hub or turn the blades to inspect all three blades.':
      'Drag around the hub or use Turn blades. Check the blade edges, tips and hub.');
    let travel=0,confirmed=false;
    const confirm=action('Blades intact',()=>{
      if(confirmed||chosen!==i||travel<Math.PI)return;
      confirmed=true;confirm.disabled=true;
      state.inspect(i);show(state.props.every(Boolean)?2:1);
    },true);
    confirm.disabled=true;
    action('Turn blades',()=>{
      if(spinning>0||confirmed)return;
      spinning=Math.PI;recordTurn?.(Math.PI);
    });
    action('Back',()=>show(1));
    const progress=document.createElement('progress'),status=document.createElement('span');
    progress.max=Math.PI;progress.value=0;progress.setAttribute('aria-label','Propeller inspection');
    status.className='pf-rotor-status';status.setAttribute('role','status');status.textContent='Turn 180° to enable confirmation';
    tools.append(progress);tools.append(status);
    recordTurn=delta=>{
      travel=Math.min(Math.PI,travel+Math.abs(delta));
      progress.value=travel;confirm.disabled=travel<Math.PI;
      const message=travel>=Math.PI?'Ready to confirm':Math.floor(travel/Math.PI*180)+'° / 180° inspected';
      if(status.textContent!==message)status.textContent=message;
    };
  }
  function bindHold(b){
    b.onpointerdown=e=>{if(e.button!==0)return;b.setPointerCapture(e.pointerId);hold=true;};
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=b.onblur=()=>hold=false;
    b.onkeydown=e=>{if(['Space','Enter'].includes(e.code)){e.preventDefault();hold=true;}};
    b.onkeyup=()=>hold=false;
    b.oncontextmenu=e=>e.preventDefault();
  }
  function reset(){
    state=preparationState();height=0;spinning=0;zoom=0;angle=.28;
    view.reset();setOrbitMode(false);drag=null;
    drone.power(false);
    model.position.y=.062;
    arms.forEach((a,i)=>{
      extension[i]=fixedArms?1:0;blades[i]=0;
      a.setExtension(extension[i]);a.setBlades(0);
    });
    $('.pf-live').textContent='POWER OFF';
    show(0);
  }
  function launch(metres){
    hold=false;trainer.clear();dialog.close();
    if(fleet)onLaunch(site.selectedIndex,metres,aircraft);
    else onLaunch(site.selectedIndex,metres);
  }
  if(allowSkip)action('Skip preflight',()=>launch(2),false,$('.pf-head'));
  function frame(now){
    if(!dialog.open)return;
    const dt=preflightDelta(now,last);last=now;
    const smooth=1-Math.exp(-dt*9);
    if(step===2){
      powerTime=hold?powerTime+dt:0;
      tools.querySelector('progress').value=powerTime;
      if(powerTime>=1&&state.power()){drone.power(true);show(3);}
    }
    if(!dock.hidden){
      const {left,right}=trainer;
      const up=hold?1:left[1];
      trainer.update(height,0,0,{up,yaw:left[0],forward:right[1],right:right[0]});
    }
    if(step===4){
      drone.motors(true);
      height=state.lift(dt,hold?1:trainer.left[1]);
      tools.querySelector('output').textContent=height.toFixed(1)+' m / 2 m';
      if(height>=2){
        launch(height);return;
      }
    }
    const w=stage.clientWidth,h=stage.clientHeight;
    const dpr=Math.min(lowPower?1.25:2,devicePixelRatio);
    if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr)){
      renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);
      camera.aspect=w/h;camera.updateProjectionMatrix();
    }
    model.position.y=.062+height;
    arms.forEach((arm,i)=>{
      extension[i]=Math.min(1,extension[i]+(state.arms[i]?dt*2.15:0));
      const open=state.props[i]||chosen===i;
      blades[i]=Math.max(0,Math.min(1,blades[i]+dt*(open?2.5:-2.5)));
      if(arm.extension!==extension[i])arm.setExtension(extension[i]);
      if(arm.blades!==blades[i])arm.setBlades(blades[i]);
    });
    if(chosen>=0&&spinning>0){
      const delta=Math.min(spinning,dt*6);
      arms[chosen].hub.rotation.y+=delta*(arms[chosen].axis??1);spinning-=delta;
    }
    drone.update(dt,-.1);
    focus.set(0,.04+height,0);
    if(chosen>=0)arms[chosen].hub.getWorldPosition(focus);
    const span=chosen>=0?.32:step===0?.55:step===2?.47:.65;
    // Stay above the pad and short of the vertical pole where lookAt flips.
    const pitch=Math.max(.22,Math.min(1.53,(step===4?.68:chosen>=0?1.31:1.06)+view.pitch));
    const dist=(span+Math.min(height*.75,1.25))/(.688*Math.min(camera.aspect,1))*view.scale;
    if(!zoom)aim.copy(focus);
    zoom=zoom?zoom+(dist-zoom)*smooth:dist;
    aim.lerp(focus,smooth);
    destination.setFromSphericalCoords(zoom,Math.PI/2-pitch,angle+view.yaw);
    camera.position.copy(aim).add(destination);camera.lookAt(aim);
    renderer.render(scene,camera);
    if(chosen>=0){
      const hub=arms[chosen].hub,centre=new T.Vector3(),worldScale=new T.Vector3();
      hub.getWorldPosition(centre);hub.getWorldScale(worldScale);
      const screen=(x,y,z)=>{
        v.copy(centre);v.x+=x;v.y+=y;v.z+=z;v.project(camera);
        return [(v.x+1)*w/2,(1-v.y)*h/2];
      };
      const r=(arms[chosen].radius??110)*worldScale.x,[cx,cy]=screen(0,0,0),[x1,y1]=screen(r,0,0),[x2,y2]=screen(0,0,r);
      const xx=x1-cx,xy=y1-cy,zx=x2-cx,zy=y2-cy;
      rotorBasis={cx,cy,xx,xy,zx,zy};
      grip.style.transform='matrix('+[xx/100,xy/100,zx/100,zy/100,cx-xx-zx,cy-xy-zy].join(',')+')';
      grip.hidden=false;
    }
    for(const {pin,i} of markers){
      if(i<0)v.set(0,35,43).applyMatrix4(model.matrixWorld);
      else arms[i].hub.getWorldPosition(v);
      v.project(camera);
      pin.style.left=Math.min(w-23,Math.max(23,(v.x+1)*w/2))+'px';
      pin.style.top=Math.min(h-23,Math.max(23,(1-v.y)*h/2))+'px';
    }
    request=requestAnimationFrame(frame);
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0||drag!==null)return;
    if(e.pointerType==='mouse')canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  };
  canvas.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    view.orbit(e.clientX-drag.x,e.clientY-drag.y);
    drag.x=e.clientX;drag.y=e.clientY;
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(drag?.id===e.pointerId)drag=null;
  };
  function rotorAngle(e){
    const rect=stage.getBoundingClientRect();
    return preflightRotorAngle(e.clientX-rect.left,e.clientY-rect.top,rotorBasis);
  }
  grip.onpointerdown=e=>{
    if(e.button!==0||rotorDrag||chosen<0)return;
    const a=rotorAngle(e);
    if(a===null)return;
    e.preventDefault();e.stopPropagation();
    spinning=0;rotorDrag={id:e.pointerId,angle:a};
    grip.setPointerCapture(e.pointerId);
  };
  grip.onpointermove=e=>{
    if(!rotorDrag||rotorDrag.id!==e.pointerId||chosen<0)return;
    const a=rotorAngle(e);
    if(a===null){rotorDrag.angle=null;return;}
    if(rotorDrag.angle!==null){
      const delta=preflightTurnDelta(rotorDrag.angle,a);
      arms[chosen].hub.rotation.y-=delta*(arms[chosen].axis??1);recordTurn?.(delta);
    }
    rotorDrag.angle=a;
  };
  grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=e=>{
    if(rotorDrag?.id===e.pointerId)rotorDrag=null;
  };
  canvas.onkeydown=e=>{
    const moves={ArrowLeft:[-18,0],ArrowRight:[18,0],ArrowUp:[0,-18],ArrowDown:[0,18]};
    if(moves[e.key]){e.preventDefault();view.orbit(...moves[e.key]);}
    else if(e.key==='+'||e.key==='='){e.preventDefault();view.dolly(1/1.2);}
    else if(e.key==='-'){e.preventDefault();view.dolly(1.2);}
  };
  canvas.addEventListener('wheel',e=>{
    if(document.activeElement!==canvas&&!stage.classList.contains('pf-touch-orbit'))return;
    e.preventDefault();
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?stage.clientHeight:1);
    view.dolly(Math.exp(Math.max(-1,Math.min(1,pixels*.0015))));
  },{passive:false});
  site.disabled=locations.length===1;
  site.onchange=()=>{reset();onLocation(site.selectedIndex);};
  $('#pf-reset').onclick=reset;
  function cancel(){if(onCancel&&dialog.open){hold=false;dialog.close();onCancel();}}
  if(onCancel)$('#pf-cancel').onclick=cancel;
  dialog.oncancel=e=>{e.preventDefault();cancel();};
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(e.defaultPrevented)return;
    if(e.code==='ArrowUp'&&step===4&&e.target!==site&&e.target.type!=='radio'){e.preventDefault();hold=true;}
  };
  dialog.onkeyup=e=>{if(e.code==='ArrowUp')hold=false;};
  window.addEventListener('blur',()=>hold=false);
  return {open(index){
    site.selectedIndex=index;reset();
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;cancelAnimationFrame(request);
    last=performance.now();request=requestAnimationFrame(frame);
  }};
}
