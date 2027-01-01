const test = require('node:test');
const assert = require('node:assert/strict');
const {createDynamics, advanceDynamics, resetDynamics, normalKmh} = require('./city-dynamics.js');

const launch = (yaw = 0) => createDynamics({x:0, y:50, z:0, yaw});
const speed = s => Math.hypot(s.vx, s.vz);
function fly(s, controls, seconds, fps = 60) {
  const input = {forward:0, right:0, up:0, yaw:0, boost:false, mode:'normal', ...controls};
  for (let i = 0; i < Math.round(seconds * fps); i++) advanceDynamics(s, input, 1 / fps);
  return s;
}

test('neutral sticks maintain hover, and throttle release arrests climb', () => {
  const s = fly(launch(), {}, 5);
  assert.ok(Math.hypot(s.x, s.y - 50, s.z, s.yaw) < 1e-6);
  fly(s, {up:1}, 2);
  assert.ok(s.y > 50 && s.vy > 0);
  fly(s, {}, 5);
  assert.ok(Math.abs(s.vy) < .02);
  const height = s.y;
  fly(s, {}, 2);
  assert.ok(Math.abs(s.y - height) < .04);
  fly(s, {up:-1}, 2);
  assert.ok(s.y < height && s.vy < 0);
});

test('forward thrust builds speed and braking takes distance', () => {
  const s = fly(launch(), {forward:1}, .1);
  const initial = speed(s);
  fly(s, {forward:1}, 4);
  const cruise = speed(s), z = s.z;
  assert.ok(initial > 0 && initial < cruise / 2 && z < 0);
  fly(s, {}, .1);
  assert.ok(s.z < z && speed(s) > 0);
  fly(s, {}, 6);
  assert.ok(speed(s) < .05);
});

test('yaw follows stick direction and forward motion follows heading', () => {
  const s = fly(launch(), {yaw:1}, .5);
  assert.ok(s.yaw > 0 && s.yawRate > 0);
  fly(s, {}, 3);
  assert.ok(Math.abs(s.yawRate) < .01);
  const east = fly(launch(Math.PI / 2), {forward:1}, 2);
  assert.ok(east.x > 0 && Math.abs(east.z) < .01);
});

test('full diagonal input respects cruise speed in every flight mode', () => {
  let previous = 0;
  for (const mode of ['cine','normal','sport']) {
    const straight = speed(fly(launch(), {mode, forward:1}, 8));
    const diagonal = fly(launch(), {mode, forward:1, right:1}, 8);
    assert.ok(straight > previous);
    assert.ok(diagonal.x > 0 && diagonal.z < 0);
    assert.ok(Math.abs(speed(diagonal) - straight) < straight * .02);
    previous = straight;
  }
  assert.ok(Math.abs(speed(fly(launch(), {forward:1, boost:true}, 12))-previous)<.05);
});

test('the same timed manoeuvre gives consistent results across frame rates', () => {
  function manoeuvre(fps) {
    const s = fly(launch(), {up:.5, forward:1, yaw:.3}, 2, fps);
    fly(s, {right:.7, up:-.3}, 1, fps);
    return fly(s, {}, 2, fps);
  }
  const reference = manoeuvre(120);
  for (const fps of [30,60,144]) {
    const s = manoeuvre(fps);
    for (const field of ['x','y','z','yaw','vx','vy','vz']) {
      assert.ok(Math.abs(s[field] - reference[field]) < .05, field + ' at ' + fps + ' fps');
    }
  }
});

test('reset cancels momentum without changing the current location or heading', () => {
  const s = fly(launch(), {forward:1, right:.5, yaw:1, up:1}, 1);
  const pose = [s.x,s.y,s.z,s.yaw];
  assert.ok(s.pitch < 0 && s.roll < 0);
  resetDynamics(s);
  assert.deepEqual([s.pitch,s.roll,s.pitchRate,s.rollRate], [0,0,0,0]);
  assert.deepEqual([s.x,s.y,s.z,s.yaw], pose);
  assert.deepEqual([s.vx,s.vy,s.vz,s.yawRate], [0,0,0,0]);
  fly(s, {}, 1);
  assert.ok(Math.hypot(s.x-pose[0],s.y-pose[1],s.z-pose[2],s.yaw-pose[3]) < 1e-6);
});

test('contact resolution owns movement and reports a collision across fixed substeps', () => {
  const s = launch();
  let steps = 0;
  const warning = advanceDynamics(s, {forward:1}, .1, (state, dt) => {
    assert.equal(dt, 1 / 120);
    state.z -= dt;
    return ++steps === 1 ? 'Blocked' : '';
  });
  assert.equal(steps, 12);
  assert.equal(warning, 'Blocked');
  assert.ok(Math.abs(s.z + .1) < 1e-9);
});
test('powered flight stops against a roofline, then clears it after climbing',()=>{
  const resolve=require('./city-contact.js');
  const world={clearance:(x,z)=>z<=-8&&z>=-12?54:0};
  const contact=(state,dt)=>resolve(state,dt,world,()=>true);
  const s=launch();
  for(let i=0;i<180;i++)advanceDynamics(s,{forward:1},1/60,contact);
  assert.ok(s.z>-8 && s.z<-7.8 && s.vz===0);
  for(let i=0;i<240;i++)advanceDynamics(s,{forward:1,up:1},1/60,contact);
  assert.ok(s.y>56 && s.z<-12);
});

test('fleet profiles preserve mode order, boost limits and diagonal velocity hold',()=>{
  for(const [aircraft,normal,sport,peak] of [['mavic',15,21,21],['fpv',15,27,39],['agri',6,10,10],['rescue',16,23,23]]){
    assert.equal(normalKmh(aircraft),Math.round(normal*3.6));
    const cruise=(mode,boost=false)=>speed(fly(launch(),{aircraft,mode,forward:1,right:1,boost},15));
    assert.ok(cruise('cine')<normal);
    assert.ok(Math.abs(cruise('normal')-normal)<.05,aircraft);
    assert.ok(Math.abs(cruise('sport')-sport)<.05,aircraft);
    assert.ok(Math.abs(cruise('normal',true)-peak)<.05,aircraft);
  }
  assert.deepEqual(fly(launch(),{aircraft:'mavic',forward:1},2),fly(launch(),{forward:1},2));
});

test('sport and boost respect separate climb and descent limits',()=>{
  for(const [aircraft,climb,down] of [['mavic',8,6],['fpv',15,10],['agri',3,3],['rescue',6,5]]){
    for(const controls of [{mode:'sport'},{boost:true}]){
      const vertical=up=>fly(launch(),{aircraft,up,...controls},8).vy;
      assert.ok(Math.abs(vertical(1)-climb)<.01,aircraft);
      assert.ok(Math.abs(vertical(-1)+down)<.01,aircraft);
    }
  }
});

test('loaded sprayer turns and accelerates more gently than rescue and racing quads',()=>{
  const sprayer=fly(launch(),{aircraft:'agri',forward:1,yaw:1},.3);
  for(const aircraft of ['agri','mavic','rescue','fpv']){
    const s=fly(launch(),{aircraft,forward:1,yaw:1},.3);
    if(aircraft!=='agri')assert.ok(speed(s)>speed(sprayer) && s.yawRate>sprayer.yawRate,aircraft);
    fly(s,{aircraft},5);
    assert.ok(speed(s)<.05 && Math.abs(s.yawRate)<.01);
  }
});

test('boosted FPV cannot skip a thin obstacle during a slow frame',()=>{
  const resolve=require('./city-contact.js');
  const s=fly(launch(),{aircraft:'fpv',forward:1,boost:true},12);
  assert.ok(Math.abs(speed(s)-39)<.05);
  const wall=s.z-2;
  const world={clearance:(x,z)=>z<=wall && z>=wall-.21?100:0};
  const warning=advanceDynamics(s,{aircraft:'fpv',forward:1,boost:true},.25,
    (state,dt)=>resolve(state,dt,world,()=>true));
  assert.match(warning,/Obstacle/);
  assert.ok(s.z>wall && s.z<wall+.2 && s.vz===0);
});
