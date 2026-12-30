const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const context=vm.createContext({});
vm.runInContext(fs.readFileSync(require.resolve('./traffic-flow.js'),'utf8'),context);
const flow=context.TrafficFlow;

test('peak arterial traffic has lower speeds and greater density',()=>{
  const road={kind:'primary'};
  const peak=flow.laneProfile(road,true), quiet=flow.laneProfile(road,false);
  assert.ok(peak.speed<quiet.speed);
  assert.ok(peak.density>quiet.density);
  assert.ok(Math.abs(1000/peak.density-(5+peak.speed*peak.headway))<1e-8);
  const works={kind:'primary',works:true};
  const busy=flow.laneProfile(works,true),quietWorks=flow.laneProfile(works,false);
  assert.ok(busy.speed<quietWorks.speed&&quietWorks.speed<peak.speed);
  assert.ok(busy.density>quietWorks.density);
});

test('period profiles interpolate speed and demand and respect road works',()=>{
  const road={kind:'primary'};
  const quiet=flow.laneProfile(road,false);
  const morning=flow.laneProfile(road,true,1,0,'morning');
  const evening=flow.laneProfile(road,true,1,0,'evening');
  const half=flow.laneProfile(road,true,1,0,'evening',.5);
  assert.ok(evening.speed<morning.speed && morning.speed<quiet.speed);
  assert.ok(evening.density>morning.density && morning.density>quiet.density);
  assert.ok(Math.abs(half.speed-(quiet.speed+evening.speed)/2)<1e-8);
  assert.ok(half.density>quiet.density && half.density<evening.density);
  assert.equal(flow.laneProfile(road,true,1,0,'evening',0).speed,quiet.speed);
  const works={...road,works:true};
  assert.ok(flow.laneProfile(works,true,1,0,'evening').speed<flow.laneProfile(works,false).speed);
  assert.ok(flow.laneProfile(works,true,1,0,'morning').speed<flow.laneProfile(road,true,1,0,'morning').speed);
  assert.equal(flow.laneProfile(road,true).speed,5.5);
});

test('queue braking and release respect acceleration and stopping distance',()=>{
  const profile=flow.laneProfile({kind:'primary'},true);
  let speed=profile.speed;
  assert.ok(flow.stoppingDistance(speed)>speed);
  for(let i=0;i<100;i++)speed=flow.queueSpeed(speed,0,profile,.05);
  assert.equal(speed,0);
  const released=flow.queueSpeed(speed,Infinity,profile,.05);
  assert.ok(released>0 && released<=profile.acceleration*.05+1e-8);
  for(let i=0;i<100;i++)speed=flow.queueSpeed(speed,Infinity,profile,.05);
  assert.equal(speed,profile.speed);
});

function roadAt(points,kind='primary',y=0){
  const road={kind,width:8,points:points.map(([x,z])=>[x,y,z])};
  let first,last;
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[bx,bz]=points[i];
    const length=Math.hypot(bx-x,bz-z);
    const edge={x,y,z,ux:(bx-x)/length,uz:(bz-z)/length,grade:0,
      span:length,s:0,length,prev:last};
    if(last)last.next=edge;
    else first=edge;
    last=edge;
  }
  return {road,first,last};
}

test('orthogonal approaches alternate with amber and all-red intervals',()=>{
  const plan=flow.createSignalPlan([
    {id:0,dx:1,dz:0,kind:'primary'},
    {id:1,dx:-1,dz:0,kind:'primary'},
    {id:2,dx:0,dz:1,kind:'secondary'}
  ],'junction');
  const states=new Set();
  for(let t=0;t<plan.cycle;t+=.25){
    const a=flow.signalState(plan,0,t), b=flow.signalState(plan,2,t);
    assert.equal(a,flow.signalState(plan,1,t));
    assert.ok(a!=='green'||b!=='green');
    states.add(a); states.add(b);
  }
  assert.deepEqual([...states].sort(),['amber','green','red']);
});

test('network signals propagate upstream and release past the stop line',()=>{
  const a=roadAt([[-100,0],[-20,0],[0,0],[100,0]]);
  const b=roadAt([[0,-100],[0,0],[0,100]],'secondary');
  flow.planNetwork([a,b]);
  const upstream=a.first, near=upstream.next;
  let redTime;
  for(let t=0;t<64;t++)if(Number.isFinite(flow.signalDistance(near,1,1,t))){redTime=t;break;}
  assert.notEqual(redTime,undefined);
  assert.ok(flow.signalDistance(upstream,1,50,redTime)>flow.signalDistance(near,1,1,redTime));
  assert.equal(flow.signalDistance(near,1,19,redTime),Infinity);
  assert.ok(Number.isFinite(flow.signalDistance(b.first,1,90,
    Array.from({length:64},(_,t)=>t).find(t=>Number.isFinite(flow.signalDistance(b.first,1,90,t))))));
});

test('grade-separated crossings and parallel continuations have no signals',()=>{
  const a=roadAt([[-50,0],[0,0],[50,0]]);
  const b=roadAt([[0,-50],[0,0],[0,50]],'secondary',8);
  flow.planNetwork([a,b]);
  for(let t=0;t<64;t++)assert.equal(flow.signalDistance(a.first,1,10,t),Infinity);
  assert.equal(flow.createSignalPlan([
    {id:0,dx:1,dz:0,kind:'primary'},
    {id:1,dx:-1,dz:0,kind:'secondary'}
  ],'straight'),null);
});

test('network planning excludes ramps and clears obsolete signals',()=>{
  const a=roadAt([[-50,0],[0,0],[50,0]]);
  const b=roadAt([[0,-50],[0,0],[0,50]],'secondary');
  flow.planNetwork([a,b]);
  assert.ok(a.first.flowSignals);
  b.road.kind='secondary_link';
  flow.planNetwork([a,b]);
  assert.equal(a.first.flowSignals,undefined);
  assert.equal(b.first.flowSignals,undefined);
});

test('divided crossings share phases and keep the connecting carriageway clear',()=>{
  const cross=roadAt([[-60,0],[-6,0],[6,0],[60,0]]);
  const west=roadAt([[-6,-60],[-6,0],[-6,60]],'secondary');
  const east=roadAt([[6,-60],[6,0],[6,60]],'secondary');
  flow.planNetwork([cross,west,east]);
  const horizontal=cross.first.flowSignals[1][0];
  const vertical=west.first.flowSignals[1][0];
  const other=east.first.flowSignals[1][0];
  assert.equal(horizontal.plan,vertical.plan);
  assert.equal(vertical.plan,other.plan);
  assert.equal(cross.first.next.flowSignals,undefined);
  for(let t=0;t<64;t+=.25){
    assert.equal(flow.signalState(vertical.plan,vertical.id,t),flow.signalState(other.plan,other.id,t));
    assert.ok(flow.signalState(horizontal.plan,horizontal.id,t)!=='green' ||
      flow.signalState(vertical.plan,vertical.id,t)!=='green');
  }
});
