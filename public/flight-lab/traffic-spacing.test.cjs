const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ctx=vm.createContext({});
for(const file of ['traffic-flow','traffic-links','street-life']){
  vm.runInContext(fs.readFileSync(require.resolve('./'+file+'.js'),'utf8'),ctx);
}
const vehicle=(x,z,yaw=0,halfLength=2.3,halfWidth=1.08)=>({x,z,yaw,halfLength,halfWidth});
test('adjacent lanes and separated vehicles remain visible',()=>{
  assert.equal(ctx.vehiclesOverlap(vehicle(0,0),vehicle(3.2,0)),false);
  assert.equal(ctx.vehiclesOverlap(vehicle(0,0),vehicle(0,6)),false);
});
test('crossing cars and long buses reserve their full footprints',()=>{
  assert.equal(ctx.vehiclesOverlap(vehicle(0,0),vehicle(0,0,Math.PI/2)),true);
  assert.equal(ctx.vehiclesOverlap(vehicle(0,0,0,4.9,1.38),vehicle(0,5.5)),true);
  assert.equal(ctx.vehiclesOverlap(vehicle(0,0,0,4.9,1.38),vehicle(3.5,0,Math.PI/2)),true);
});

test('a queue brakes behind a parked car, stays visible and rolls away after clearance',()=>{
  const T=require('./vendor/three.min.js');
  const scene=new T.Scene();
  const parked=[{x:0,y:.15,z:0,yaw:0,pitch:0,paint:0}];
  const road={width:4,kind:'service',oneway:true,points:[[0,0,-180],[0,0,180]]};
  const traffic=ctx.createStreetLife(T,scene,[road],parked);
  function positions(){
    const values=[];
    for(const mesh of scene.children[0].children){
      if(mesh.name==='Contact shadows') continue;
      for(let i=0;i<mesh.count;i++)values.push(mesh.instanceMatrix.array[i*16+14]);
    }
    return values;
  }
  function closest(){
    return Math.max(...positions().filter(z=>z<0));
  }
  let stationary=false;
  for(let i=0;i<1100;i++){
    const before=closest();
    traffic.update(.08,0,0);
    if(before>-9 && closest()===before){stationary=true;break;}
  }
  assert.ok(stationary);
  const stopped=closest();
  assert.ok(stopped<-3);
  for(let i=0;i<60;i++){
    traffic.update(.08,0,0);
    assert.equal(closest(),stopped);
  }
  parked.length=0;
  traffic.update(.08,0,0);
  assert.ok(closest()>stopped && closest()-stopped<.1);
});
test('walkers use the two pavement edges and articulate their knees',()=>{
  const T=require('./vendor/three.min.js');
  const scene=new T.Scene();
  const road={width:6,kind:'residential',points:[[0,0,-95],[0,0,95]]};
  const traffic=ctx.createStreetLife(T,scene,[road]);
  traffic.update(.05,0,0);
  const limbs=scene.children[0].children.filter(m=>m.instanceMatrix.count===500);
  assert.equal(limbs.length,3);
  const [,legs,shins]=limbs;
  assert.ok(legs.count>=8);
  assert.equal(legs.count,shins.count);
  assert.ok(Math.abs(legs.instanceMatrix.array[12])>3);
  const start=shins.instanceMatrix.array.slice(0,16);
  traffic.update(.08,0,0);
  assert.notDeepEqual(start,shins.instanceMatrix.array.slice(0,16));
});
test('crossing traffic keeps flowing in both directions through a junction',()=>{
  const T=require('./vendor/three.min.js');
  const scene=new T.Scene();
  const roads=[[[0,0,-100],[0,0,100]],[[-100,0,0],[100,0,0]]].map(points=>
    ({width:5,kind:'trunk',oneway:true,points}));
  const traffic=ctx.createStreetLife(T,scene,roads);
  const exits=[0,0];
  for(let frame=0;frame<800;frame++){
    traffic.update(.08,0,0);
    const shadows=scene.children[0].children.find(m=>m.name==='Contact shadows');
    for(let i=0;i<shadows.count;i++){
      const m=shadows.instanceMatrix.array;
      const x=m[i*16+12],z=m[i*16+14];
      if(frame<400)continue;
      if(x>60&&x<62)exits[0]++;
      if(z>60&&z<62)exits[1]++;
    }
  }
  assert.ok(exits.every(count=>count>=6),String(exits));
});

test('switching peak preview changes existing targets without respawning cars',()=>{
  const T=require('./vendor/three.min.js');
  const road={width:7,kind:'primary',points:[[0,0,-160],[0,0,160]]};
  const life=ctx.createStreetLife(T,new T.Scene(),[road],[],false);
  life.update(.05,0,0);
  const cars=life.vehicles().map(v=>({v,cruise:v.cruise,spacing:v.lane.spacing,z:v.z}));
  assert.ok(cars.length>5);
  life.setPeak(true);
  for(const {v,cruise,spacing,z} of cars){
    assert.ok(life.vehicles().includes(v));
    assert.ok(v.cruise<cruise&&v.lane.spacing<spacing);
    assert.equal(v.z,z);
  }
  life.setPeak(false);
  for(const {v,cruise,spacing} of cars){
    assert.equal(v.cruise,cruise);
    assert.equal(v.lane.spacing,spacing);
  }
});

test('opposing signal phases build queues and release the same cars on both roads',()=>{
  const T=require('./vendor/three.min.js');
  const roads=[[[0,0,-120],[0,0,0],[0,0,120]],[[-120,0,0],[0,0,0],[120,0,0]]]
    .map((points,i)=>({width:7,kind:'primary',points,name:String(i)}));
  const life=ctx.createStreetLife(T,new T.Scene(),roads,[],true);
  const waiting=new Set(),released=new Set();
  for(let i=0;i<1100;i++){
    life.update(.08,0,0);
    for(const v of life.vehicles()){
      const axis=v.edge.road.name,station=(axis==='0'?v.z:v.x)*v.lane.sign;
      if(station< -5&&station> -16&&v.speed<.1)waiting.add(v);
      if(waiting.has(v)&&station>5)released.add(axis);
    }
  }
  assert.equal(released.size,2);
});

test('overlapping divided carriageways keep the opposing inner lanes clear',()=>{
  const T=require('./vendor/three.min.js');
  for(const separation of [10,16]){
    const roads=[1,-1].map(sign=>({kind:'primary',width:13.4,oneway:sign,
      points:[[sign*separation/2,0,-150],[sign*separation/2,0,150]]}));
    const traffic=ctx.createStreetLife(T,new T.Scene(),roads,[],true);
    traffic.update(.05,0,0);
    const vehicles=traffic.vehicles();
    assert.ok(vehicles.length>10);
    const lanes=new Set(vehicles.map(v=>v.lane));
    assert.equal(lanes.size,separation===10?6:8);
  }
});
