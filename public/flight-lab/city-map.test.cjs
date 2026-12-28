const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const T=require('./vendor/three.min.js');
const read=file=>fs.readFileSync(path.join(__dirname,file));
const json=file=>JSON.parse(read(file));

test('all Hyderabad tiles have matching terrain, road and imagery layers',()=>{
  const grids=new Map();
  for(let i=-1;i<=5;i++)for(let j=-1;j<=5;j++){
    const key=i+'_'+j, base='map/'+key;
    const {relief,extent,origin,roads,buildings}=json(base+'.json');
    assert.equal(extent,1250);
    assert.ok(Math.abs((origin[1]-78.386)*106230-i*2500)<.01);
    assert.ok(Math.abs((17.437-origin[0])*110680-j*2500)<.01);
    assert.equal(read(base+'.bin').length,250*250*3);
    const details=json(base+'-details.json');
    assert.ok(details.shops&&details.areas&&details.tracks);
    assert.ok(roads.length&&buildings.length,key);
    assert.ok(relief.length===101&&relief.every(row=>row.length===101));
    if(i>-1)assert.deepEqual(grids.get((i-1)+'_'+j).map(row=>row[100]),relief.map(row=>row[0]));
    if(j>-1)assert.deepEqual(grids.get(i+'_'+(j-1))[100],relief[0]);
    grids.set(key,relief);
  }
});

test('one scene streams the whole route from Durgam Cheruvu through Charminar to both other landmarks',async()=>{
  const seen=new Set(),disposed=new Set();
  const ctx=new Proxy({},{get:()=>()=>{}});
  const env=vm.createContext({
    performance,console,
    document:{createElement:()=>({getContext:()=>ctx})},
    fetch:async file=>({ok:true,json:()=>json(file),arrayBuffer:()=>read(file)}),
    createDistrict(T,group,data,relief,rgb,shops){
      const key=data.center.join(',');
      assert.ok(data.roads.length&&data.buildings.length&&shops&&rgb.length===187500);
      seen.add(key);
      const ground=(x,z)=>relief[Math.round((z+1250)/25)][Math.round((x+1250)/25)]/10;
      return {ground,clearance:ground,obstacle:()=>-Infinity,water:[],roads:[],dispose:()=>disposed.add(key)};
    }
  });
  vm.runInContext(read('city-map.js').toString(),env);
  const scene=new T.Scene();
  const world=env.createCityMap(T,scene,[],()=>{});
  let x=585,z=830;
  await world.prepare(x,z);
  for(const site of ['charminar','sagar','golconda','madhapur']){
    const [tx,tz]=env.siteOffset(site);
    const n=Math.ceil(Math.hypot(tx-x,tz-z)/50);
    const dx=(tx-x)/n,dz=(tz-z)/n;
    for(let k=0;k<n;k++){
      x+=dx;z+=dz;
      world.stream(x,z);
      await new Promise(resolve=>setImmediate(resolve));
      assert.ok(Number.isFinite(world.clearance(x,z)),site+' '+x+','+z);
      assert.ok(scene.children.length<=7);
    }
  }
  assert.ok(seen.has('5000,5000')&&seen.has('10000,7500'));
  assert.ok(disposed.has('0,0')&&disposed.has('10000,7500'));
  assert.ok(world.tiles.has('0_0'));
});
