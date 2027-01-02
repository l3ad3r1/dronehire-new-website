/* Draw the nearby aircraft with a short near plane, keeping full depth precision
 * on the kilometre-scale city pass. The two cameras use the same viewing azimuth. */
function createAircraftView(T, renderer, button) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(40, 1, .01, 12);
  const drones = new Map();
  let active, name;
  const sun = new T.DirectionalLight(0xfff1d9, 1.18);
  const edge = new T.DirectionalLight(0xcce6ff, .72);
  edge.position.set(1,.7,-1);
  scene.add(new T.HemisphereLight(0xeef7ff, 0xb2ac99, 1.08), sun, edge);
  const modes = ['Chase','Front','FPV'];
  const fpv=document.getElementById('fpv'), lens=document.getElementById('lens');
  // Full-frame equivalent focal lengths. The M30T uses the endpoints of its zoom lens.
  const optics={mavic:[24,70,166],rescue:[24,113,405]};
  let lenses, focal=0, zoom=1;
  const reducedMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  function targetZoom(){return mode===2&&lenses?lenses[focal]/24:1;}
  function advanceLens(dt){
    const target=targetZoom();
    if(mode!==2||!lenses||reducedMotion?.matches){zoom=target;return;}
    if(!(dt>0)||!Number.isFinite(dt))return;
    // Interpolate in log space so equal focal ratios take equal time.
    const error=Math.log(target/zoom);
    zoom=Math.abs(error)<.001?target:zoom*Math.exp(error*(1-Math.exp(-9*dt)));
  }
  function updateLens(){
    lens.hidden=!lenses||mode!==2;
    if(lens.hidden)return;
    lens.textContent=lenses[focal]+' mm';
    lens.title='Switch lens to '+lenses[(focal+1)%lenses.length]+' mm (Z)';
  }
  function cycleLens(){
    if(!lenses)return;
    if(mode!==2){setMode(2);return;}
    focal=(focal+1)%lenses.length;
    if(reducedMotion?.matches)zoom=targetZoom();
    updateLens();
    document.getElementById('view').focus({preventScroll:true});
  }
  lens.onclick=cycleLens;
  let mode = 0, external = 0;
  function select(id,label) {
    if(active)scene.remove(active.model);
    if(!drones.has(id))drones.set(id,createFleetDrone(T,id));
    active=drones.get(id);
    scene.add(active.model);
    active.power(true);
    active.motors(true);
    name=label;
    lenses=optics[id];focal=0;
    external=0;
    setMode(id==='fpv'?2:0);
  }
  function setMode(next) {
    mode=next;
    zoom=targetZoom();
    updateLens();
    if(mode!==2)external=mode;
    fpv.setAttribute('aria-pressed',String(mode===2));
    document.querySelector('.cross').hidden=mode!==2;
    button.querySelector('span').textContent=modes[mode];
    button.title=name+' · Switch to '+modes[(mode+1)%3]+' (V)';
    document.getElementById('view').focus({preventScroll:true});
  }
  function cycle(){setMode((mode+1)%modes.length);}
  button.onclick=cycle;
  fpv.onclick=()=>setMode(mode===2?external:2);
  function draw(dt,time,yaw,pitch,flight) {
    if (mode===2 || !active) return;
    const {model,update}=active;
    model.rotation.set(flight.pitch+.006*Math.sin(time*2.7),.012*Math.sin(time*1.15),
      flight.roll+.005*Math.cos(time*2),'YXZ');
    model.position.y=.006*Math.sin(time*3.2)+.002*flight.vy;
    update(dt,pitch-flight.pitch,flight);
    sun.position.set(-.54,1,-.26).applyAxisAngle(scene.up,yaw);
    const {clientWidth:innerWidth,clientHeight:innerHeight}=renderer.domElement; const front=mode===1, aspect=innerWidth/innerHeight;
    // Frame the aircraft within the flight viewport.
    const flightHeight=innerHeight;
    const fraction=flightHeight/innerHeight;
    const span=front ? Math.min(.70*aspect,.97*fraction) : Math.min(.40*aspect,.52*fraction);
    const distance=.525/(2*Math.tan(camera.fov*Math.PI/360)*span);
    const elevation=front ? .21 : Math.max(.19,Math.min(1.35,.14-pitch));
    const azimuth=front?Math.PI-.55:0;
    camera.position.setFromSphericalCoords(distance, Math.PI/2-elevation, azimuth);
    camera.lookAt(0,0,0);
    camera.setViewOffset(innerWidth,innerHeight,0,innerHeight/2-flightHeight*(front ? .54 : .67),innerWidth,innerHeight);
    renderer.autoClear=false;
    renderer.clearDepth();
    renderer.render(scene,camera);
    renderer.autoClear=true;
  }
  return {draw,cycle,select,cycleLens,advanceLens,get zoom(){return zoom;},payload(on){active.payload?.(on);},get firstPerson(){return mode===2;},get angle(){return mode===1 ? Math.PI-.55 : 0;}};
}


// The chase camera draws the aircraft in a separate scene. Its ground shadow
// belongs in the city pass, so it remains in the same place when switching to FPV.
function aircraftShadowPoint(world,x,y,z){
  const initial=y-world.ground(x,z);
  if(initial<=0||initial>=24)return null;
  let height=initial;
  for(let i=0;i<3;i++){
    const u=x+.54*height,v=z+.26*height;
    if(!world.tiles.has(tileKey(u,v)))return null;
    const ground=world.ground(u,v);
    if(i===2){
      if(height<=0||height>=24||world.clearance(u,v)>ground+.1)return null;
      return {x:u,y:ground,z:v,height};
    }
    height=y-ground;
  }
}

// Project a rotor-plane axis along the same sunlight as the shadow centre.
// Project each axis separately to retain shear during steep banks.
function projectShadowAxis(axis,slopeX,slopeZ){
  const denominator=1+.54*slopeX+.26*slopeZ;
  if(denominator<.25)return false;
  const drop=(axis.y-slopeX*axis.x-slopeZ*axis.z)/denominator;
  axis.x+=.54*drop;
  axis.y-=drop;
  axis.z+=.26*drop;
  return true;
}

function createAircraftShadow(T,scene,world){
  // A metre-wide mask leaves space for the penumbra around the four rotors.
  const mask=document.createElement('canvas');
  mask.width=mask.height=128;
  const c=mask.getContext('2d');
  c.translate(64,64);
  c.fillRect(-6,-15,12,29);
  for(const side of [-1,1])for(const end of [-1,1]){
    const x=side*16.8,z=end*20.4;
    c.beginPath();c.moveTo(0,end*6);c.lineTo(x,z);
    c.lineWidth=3;c.stroke();
    c.beginPath();c.arc(x,z,15,0,Math.PI*2);
    c.globalAlpha=.24;c.fill();c.globalAlpha=1;
    c.beginPath();c.arc(x,z,2.5,0,Math.PI*2);c.fill();
  }
  const maps=[1,3,6,10].map(blur=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=128;
    const brush=canvas.getContext('2d');
    brush.filter='blur('+blur+'px)';
    brush.drawImage(mask,0,0);
    return new T.CanvasTexture(canvas);
  });
  const material=new T.MeshBasicMaterial({map:maps[0],transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material);
  mesh.name='Aircraft ground shadow';
  mesh.visible=false;
  scene.add(mesh);
  const rotation=new T.Euler(),right=new T.Vector3(),aft=new T.Vector3();
  return (flying,x,y,z,yaw,footprint,flight)=>{
    const p=flying&&aircraftShadowPoint(world,x,y,z);
    mesh.visible=!!p;
    if(!p)return;
    // The four disks span 63.6 by 70.8 pixels of the 128-pixel mask.
    mesh.scale.set(footprint[0]*128/63.6,1,footprint[1]*128/70.8);
    mesh.position.set(p.x,p.y+.018,p.z);
    const tile=world.tiles.get(tileKey(p.x,p.z));
    const u=p.x-tile.cx,v=p.z-tile.cz;
    const slopeX=tile.world.ground(u+.5,v)-tile.world.ground(u-.5,v);
    const slopeZ=tile.world.ground(u,v+.5)-tile.world.ground(u,v-.5);
    mesh.matrixAutoUpdate=!flight;
    if(flight){
      rotation.set(flight.pitch,-yaw,flight.roll,'YXZ');
      right.set(mesh.scale.x,0,0).applyEuler(rotation);
      aft.set(0,0,mesh.scale.z).applyEuler(rotation);
      if(!projectShadowAxis(right,slopeX,slopeZ)||!projectShadowAxis(aft,slopeX,slopeZ)){
        mesh.visible=false;return;
      }
      mesh.matrix.makeBasis(right,mesh.up,aft).setPosition(mesh.position);
      mesh.matrixWorldNeedsUpdate=true;
    }else{
      mesh.rotation.set(Math.atan(slopeZ),0,-Math.atan(slopeX));
      mesh.rotateY(-yaw);
    }
    material.map=maps[p.height<4?0:p.height<9?1:p.height<15?2:3];
    material.opacity=.62*(1-T.MathUtils.smoothstep(p.height,6,24));
  };
}
