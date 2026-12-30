const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const T=require('./vendor/three.min.js');
const ctx=vm.createContext({});
for(const file of ['traffic-flow.js','traffic-links.js','street-life.js'])
  vm.runInContext(fs.readFileSync(require.resolve('./'+file),'utf8'),ctx);

const road=points=>({kind:'residential',width:8,oneway:0,name:'Seam Road',points});
function setup(){
  const scene=new T.Scene();
  const traffic=ctx.createStreetLife(T,scene,[],[],false);
  // The second way was surveyed in reverse order. Both meet at x=1250.
  traffic.addTile('0_0',[road([[1050,0,0],[1250,0,0]])],[],0,0);
  traffic.addTile('1_0',[road([[-1050,0,0],[-1250,0,0]])],[],2500,0);
  traffic.update(.05,1250,0);
  return traffic;
}

test('vehicles cross a tile seam in both directions with their identity and pose intact',()=>{
  const traffic=setup(), previous=new Map(), crossed=[0,0];
  for(let frame=0;frame<600;frame++){
    traffic.update(.05,1250,0);
    const live=traffic.vehicles();
    for(const v of live){
      assert.ok(v.vehicle && Number.isInteger(v.priority));
      const old=previous.get(v);
      if(old){
        assert.equal(v.priority,old.priority);
        assert.equal(v.vehicle,old.mesh);
        assert.ok(Math.hypot(v.x-old.x,v.z-old.z)<.8,'discontinuous vehicle pose');
        if(v.edge.tileKey!==old.tile){
          const forward=old.tile==='0_0';
          assert.equal(v.edge.tileKey,forward?'1_0':'0_0');
          assert.ok(forward?v.x>=1250:v.x<=1250);
          assert.ok(forward?Math.sin(v.yaw)>.99:Math.sin(v.yaw)<-.99);
          assert.equal(Math.sign(v.z),Math.sign(old.z));
          crossed[forward?0:1]++;
        }
      }
      previous.set(v,{x:v.x,z:v.z,tile:v.edge.tileKey,priority:v.priority,mesh:v.vehicle,yaw:v.yaw});
    }
  }
  assert.ok(crossed.every(n=>n>0),'expected crossings both ways, got '+crossed);
});

test('refreshing or removing a distant tile preserves surviving vehicles',()=>{
  const traffic=setup();
  const survivors=traffic.vehicles().filter(v=>v.edge.tileKey==='0_0');
  assert.ok(survivors.length>0);
  const identities=survivors.map(v=>[v,v.priority,v.vehicle]);
  traffic.addTile('2_0',[road([[-1250,0,0],[-1100,0,0]])],[],5000,0);
  traffic.update(.05,1250,0);
  traffic.removeTile('2_0');
  traffic.update(.05,1250,0);
  for(const [v,priority,mesh] of identities){
    assert.ok(traffic.vehicles().includes(v));
    assert.equal(v.priority,priority);
    assert.equal(v.vehicle,mesh);
  }
  const remaining=traffic.vehicles().filter(v=>v.edge.tileKey==='0_0');
  assert.ok(remaining.length>0);
  traffic.removeTile('1_0');
  traffic.update(0,1250,0);
  assert.ok(traffic.vehicles().every(v=>v.edge.tileKey!=='1_0'));
  for(const v of remaining)assert.ok(traffic.vehicles().includes(v));
  traffic.addTile('1_0',[road([[-1050,0,0],[-1250,0,0]])],[],2500,0);
  traffic.update(0,1250,0);
  for(const v of remaining)assert.ok(traffic.vehicles().includes(v));
  for(const [v,priority,mesh] of identities)if(v.edge.tileKey==='0_0'){
    assert.ok(traffic.vehicles().includes(v));
    assert.equal(v.priority,priority);
    assert.equal(v.vehicle,mesh);
  }
});

test('a lane width and elevation change blends over the seam without a sideways jump',()=>{
  const traffic=ctx.createStreetLife(T,new T.Scene(),[],[],false);
  traffic.addTile('0_0',[road([[1120,0,0],[1250,0,0]])],[],0,0);
  traffic.addTile('1_0',[{...road([[-1250,1,0],[-1100,1,15]]),width:12}],[],2500,0);
  const previous=new Map();
  let crossed=0;
  for(let i=0;i<250;i++){
    traffic.update(.06,1250,0);
    for(const v of traffic.vehicles()){
      const old=previous.get(v);
      if(old){
        assert.ok(Math.hypot(v.x-old.x,v.y-old.y,v.z-old.z)<.55);
        if(v.edge.tileKey!==old.tile)crossed++;
      }
      previous.set(v,{x:v.x,y:v.y,z:v.z,tile:v.edge.tileKey});
    }
  }
  assert.ok(crossed>0);
});

test('mapped Road No 36 carries both opposing streams across the Madhapur tile edge',()=>{
  const traffic=ctx.createStreetLife(T,new T.Scene(),[],[],true);
  for(const i of [0,1]){
    const key=i+'_0', border=1250-i*2500;
    const roads=require('./map/'+key+'.json').roads
      .filter(r=>r[4]==='Road No 36'&&r[5].some(([x])=>x===border))
      .map(([kind,width,oneway,bridge,name,points])=>({
        kind,width,oneway,bridge,name,points:points.map(([x,z])=>[x,0,z])
      }));
    traffic.addTile(key,roads,[],i*2500,0);
  }
  const previous=new Map(),directions=new Set();
  for(let i=0;i<240;i++){
    traffic.update(.08,1250,-183);
    for(const v of traffic.vehicles()){
      const old=previous.get(v);
      if(old&&old.tile!==v.edge.tileKey){
        assert.ok(Math.hypot(v.x-old.x,v.z-old.z)<.8);
        assert.equal(old.model,v.vehicle);
        directions.add(Math.sign(v.x-old.x));
      }
      previous.set(v,{tile:v.edge.tileKey,model:v.vehicle,x:v.x,z:v.z});
    }
  }
  assert.deepEqual([...directions].sort(),[-1,1]);
});
