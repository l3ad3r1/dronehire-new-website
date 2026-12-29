/* Draw the nearby aircraft with a short near plane, keeping full depth precision
 * on the kilometre-scale city pass. The two cameras use the same viewing azimuth. */
function createAircraftView(T, renderer, button) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(40, 1, .01, 12);
  const {model, update} = createMavic(T);
  const sun = new T.DirectionalLight(0xfff1d9, 1.18);
  const edge = new T.DirectionalLight(0xcce6ff, .72);
  edge.position.set(1,.7,-1);
  scene.add(model, new T.HemisphereLight(0xeef7ff, 0xb2ac99, 1.08), sun, edge);
  const remote=document.getElementById('city-remote');
  const modes = ['Chase','Front','FPV'];
  let mode = 0, tilt = 0, bank = 0;
  function cycle() {
    mode=(mode+1)%modes.length;
    document.querySelector('.cross').hidden=mode!==2;
    button.querySelector('span').textContent=modes[mode];
    button.title='Mavic 3 Pro · Switch to '+modes[(mode+1)%3]+' (V)';
    document.getElementById('view').focus({preventScroll:true});
  }
  button.onclick=cycle;
  function draw(dt,time,yaw,pitch,turn,forward,side,climb) {
    if (mode===2) return;
    const follow=1-Math.exp(-6*dt);
    tilt+=(-forward*.19-tilt)*follow;
    bank+=(-side*.22-turn*.12-bank)*follow;
    model.rotation.set(tilt+.012*Math.sin(time*2.7),.025*Math.sin(time*1.15),bank+.009*Math.cos(time*2));
    model.position.y=.006*Math.sin(time*3.2)+.012*climb;
    update(dt,pitch-tilt);
    sun.position.set(-.54,1,-.26).applyAxisAngle(scene.up,yaw);
    const {clientWidth:innerWidth,clientHeight:innerHeight}=renderer.domElement; const front=mode===1, aspect=innerWidth/innerHeight;
    // Keep the aircraft framed above the remote while the city fills the canvas.
    const flightHeight=innerHeight-(remote?.offsetHeight||0);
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
  return {draw,cycle,get angle(){return mode===1 ? Math.PI-.55 : 0;}};
}
