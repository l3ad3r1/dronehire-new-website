const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const T=require('./vendor/three.min.js');
const env=vm.createContext({});
vm.runInContext(fs.readFileSync(require.resolve('./district.js'),'utf8'),env);

const avenue={kind:'primary',width:10,points:[-40,-8,0,8,40].map(z=>[0,0,z])};
const cross={kind:'secondary',width:8,points:[[-40,0,0],[0,0,0],[40,0,0]]};

test('only shared three-arm or four-arm nodes at ground level get crossings',()=>{
  const arms=road=>env.streetJunctions([avenue,road]).get(avenue).arms;
  assert.equal(arms(cross).filter(a=>a.cross).length,2);
  assert.equal(arms({...cross,points:cross.points.slice(1)}).length,2);
  assert.equal(arms({...cross,bridge:true}).length,0);
  assert.equal(arms({...cross,points:cross.points.map(([x,,z])=>[x,6,z])}).length,0);
  assert.equal(arms({...cross,points:[cross.points[0],cross.points[2]]}).length,0);
  assert.ok(arms({...cross,works:true}).every(a=>!a.cross));
  assert.ok(arms({...cross,kind:'service'}).every(a=>!a.cross));
});

test('a short median between divided carriageways stays clear',()=>{
  const link={...avenue,points:[[0,0,0],[0,0,9]]};
  const other={...cross,points:cross.points.map(([x])=>[x,0,9])};
  const {arms}=env.streetJunctions([link,cross,other]).get(link);
  assert.equal(arms.length,2);
  assert.ok(arms.every(a=>!a.cross));
});

test('markings leave junction clear and face left-hand traffic including reverse one-ways',()=>{
  for(const oneway of [0,1,-1]){
    const scene=new T.Group();
    env.createStreetDetails(T,scene,[{...avenue,oneway},cross],()=>0);
    const bars=[];
    let ramps=0;
    for(const mesh of scene.children.filter(m=>!m.isInstancedMesh)){
      const p=mesh.geometry.attributes.position;
      for(let i=0;i<p.count;i+=4){
        const x=(p.getX(i)+p.getX(i+1))/2,z=(p.getZ(i)+p.getZ(i+2))/2;
        assert.ok(Math.abs(x)>=5||Math.abs(z)>=4);
        if(p.getY(i+1)>.1)ramps++;
        if(Math.abs(Math.abs(z)-8.6)<.01)bars.push([x,z]);
      }
    }
    assert.ok(ramps>=8);
    assert.equal(bars.length,oneway?1:2);
    for(const [x,z] of bars){
      if(oneway){
        assert.ok(Math.abs(x)<.01);
        assert.equal(Math.sign(z),-oneway);
      }else assert.ok(x*z<0);
    }
  }
});

test('Madhapur and Darul Shifa mapped approaches fit inside their roads',()=>{
  for(const tile of ['0_0','4_3']){
    const roads=require('./map/'+tile+'.json').roads.map(([kind,width,oneway,bridge,name,points])=>
      ({kind,width,oneway,bridge,name,points:points.map(([x,z])=>[x,0,z])}));
    let count=0;
    for(const {arms,length} of env.streetJunctions(roads).values()){
      for(const a of arms.filter(a=>a.cross)){
        assert.ok(a.start>=0&&a.end<=length);
        count++;
      }
    }
    assert.ok(count>10);
  }
});

test('split carriageways suppress kerbs inside an adjacent lane without a shared node',()=>{
  vm.runInContext(fs.readFileSync(require.resolve('./district-trees.js'),'utf8'),env);
  const slip={kind:'residential',width:5,points:[[6,0,-50],[6,0,50]]};
  const scene=new T.Group(),roads=[avenue,slip];
  env.createStreetDetails(T,scene,roads,()=>0,env.streetJunctions(roads),env.createRoadClearance(roads,0));
  const xs=scene.children.filter(m=>!m.isInstancedMesh).flatMap(m=>{
    const p=m.geometry.attributes.position;
    return Array.from({length:p.count},(_,i)=>p.getX(i));
  });
  assert.ok(xs.some(x=>x<=-5));
  assert.ok(xs.every(x=>x<3.5));
});

test('distant markings disappear and return without toggling at the cutoff',()=>{
  const scene=new T.Group();
  const update=env.createStreetDetails(T,scene,[avenue],()=>0);
  const paint=scene.children.filter(m=>!m.isInstancedMesh);
  assert.ok(paint.length);
  for(const [x,visible] of [[0,true],[495,true],[550,false],[495,false],[450,true]]){
    update(x,0);
    assert.ok(paint.every(mesh=>mesh.visible===visible));
  }
});
