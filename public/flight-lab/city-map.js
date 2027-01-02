// One east/south metre frame for flight. Geometry stays close to its tile origin.
const cityOrigin=[17.437,78.386];
const tileSize=2500;
const mapSites={
  madhapur:[0,0],sagar:[17.4239,78.4738],charminar:[17.3616,78.4747],golconda:[17.3833,78.4011]
};
function siteOffset(site){
  if(!site||site==='madhapur')return [0,0];
  const [lat,lon]=mapSites[site];
  return [(lon-cityOrigin[1])*106230,(cityOrigin[0]-lat)*110680];
}
const tileIndex=x=>Math.floor(x/tileSize+.5);
const tileKey=(x,z)=>tileIndex(x)+'_'+tileIndex(z);
const owners=new Map(Object.keys(mapSites).map(site=>[tileKey(...siteOffset(site)),site]));
// Standalone agricultural exercise southwest of the streamed city.
const farmCenter=[-12500,12500];
const farmKey=tileKey(...farmCenter);
const inMap=(x,z)=>Math.abs(x-farmCenter[0])<=1000&&Math.abs(z-farmCenter[1])<=1000||
  x>=-3400&&z>=-3400&&x<=13400&&z<=13400;

function prepareTileMonuments(site,data,mask){
  const [dx,dz]=data.offset;
  const local=points=>points.map(([x,z])=>[x-dx,z-dz]);
  const buildings=data.buildings.map(([k,n,h,p])=>[k,n,h,local(p)]);
  const source=new Map(buildings.map((b,i)=>[b,data.buildings[i]]));
  const model={buildings,roads:site==='golconda'?data.roads.map(([k,w,o,b,n,p])=>[k,w,o,b,n,local(p)]):[]};
  mask.save();mask.translate(dx,dz);
  prepareMonuments(site,model,mask);
  mask.restore();
  data.buildings=model.buildings.map(b=>source.get(b));
  data.monument={roads:model.roads,palaces:model.palaces};
}
function onTileIsland(data,x,z){
  return onBuddhaIsland(x-data.offset[0],z-data.offset[1]);
}
function createTileMonuments(T,scene,site,data,ground){
  const [dx,dz]=data.offset;
  const group=new T.Group();
  group.position.set(dx,0,dz);
  scene.add(group);
  const h=createMonuments(T,group,site,data.monument,(x,z)=>ground(x+dx,z+dz));
  return (x,z)=>h(x-dx,z-dz);
}

function nearbyTiles(x,z){
  const wanted=new Set([tileKey(x,z)]);
  for(let i=-1;i<=5;i++)for(let j=-1;j<=5;j++){
    const dx=Math.max(0,Math.abs(x-i*tileSize)-1250);
    const dz=Math.max(0,Math.abs(z-j*tileSize)-1250);
    if(Math.hypot(dx,dz)<1200)wanted.add(i+'_'+j);
  }
  // Uncut lake meshes and curtain walls can reach beyond their owning tile.
  for(const [key,site] of owners){
    const [a,b]=siteOffset(site);
    if(site==='sagar'&&Math.hypot(x-a,z-b)<2750||
       site==='golconda'&&Math.hypot(x-a,z-b)<2700)wanted.add(key);
  }
  return wanted;
}

function tileRadar(data,world){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const c=canvas.getContext('2d');
  c.translate(512,512);c.scale(1024/tileSize,1024/tileSize);
  c.fillStyle='#287f96';
  for(const w of world.water)c.fill(w.p);
  c.fillStyle='#3e5558';
  for(const [,,,points] of data.buildings){
    c.beginPath();for(const [x,z] of points)c.lineTo(x,z);c.fill();
  }
  c.lineCap=c.lineJoin='round';
  for(const r of world.roads){
    c.lineWidth=r.width<6?2:r.width*.6;
    c.strokeStyle=r.width<6?'#4d6969':'#a4b9ae';c.stroke(r.p);
  }
  return canvas;
}

function disposeTile(tile){
  const resources=new Set();
  tile.group.traverse(node=>{
    if(node.geometry)resources.add(node.geometry);
    if(node.isInstancedMesh)resources.add(node);
    if(!node.material)return;
    for(const material of [].concat(node.material)){
      resources.add(material);
      for(const value of Object.values(material))if(value?.isTexture)resources.add(value);
    }
  });
  tile.group.parent.remove(tile.group);
  tile.world.dispose?.();
  for(const r of resources)r.dispose();
}

function createCityMap(T,scene,launches,changed,traffic,lowPower=false){
  const tiles=new Map(),loading=new Map(),retryAt=new Map();
  let farmTile;
  let wanted=new Set(),previousX=Infinity,previousZ=Infinity;
  async function get(url){
    const res=await fetch(url);
    if(!res.ok)throw new Error('Missing '+url);
    return url.endsWith('.bin')?new Uint8Array(await res.arrayBuffer()):res.json();
  }
  let signNames,westernRoofs;
  async function supplementalRoofs(){
    const tiles=new Map();
    for(const [kind,name,h,points] of await get('extra-buildings.json')){
      const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
      const key=tileKey((Math.min(...xs)+Math.max(...xs))/2,(Math.min(...zs)+Math.max(...zs))/2);
      if(!tiles.has(key))tiles.set(key,[]);
      const [cx,cz]=key.split('_').map(v=>Number(v)*tileSize);
      tiles.get(key).push([kind,name,h,points.map(([x,z])=>[x-cx,z-cz])]);
    }
    return tiles;
  }
  async function build(key){
    const [cx,cz]=key.split('_').map(v=>Number(v)*tileSize);
    if(key===farmKey){
      if(!farmTile){
        const group=new T.Group();
        group.position.set(cx,0,cz);
        const {clearance,radar}=createFarmField(T,group);
        const world={ground:()=>0,clearance,obstacle:clearance,roads:[],update(){}};
        farmTile={world,group,radar,cx,cz};
      }
      tiles.set(key,farmTile);
      scene.add(farmTile.group);
      changed();
      return;
    }
    const prefix='map/'+key;
    signNames??=get('map/local-signs.json').catch(error=>{signNames=null;throw error;});
    const [data,surface,details,profiles,heights,signs,infill,google,extra]=await Promise.all([
      get(prefix+'.json'),get(prefix+'.bin'),get(prefix+'-details.json'),
      get(prefix+'-profiles.json'),get(prefix+'-heights.bin'),signNames,get(prefix+'-infill.json'),get(prefix+'-google.json'),
      Math.abs(cx)<=tileSize&&Math.abs(cz)<=tileSize?
        (westernRoofs??=supplementalRoofs().catch(error=>{westernRoofs=null;throw error;}))
          .then(tiles=>tiles.get(key)||[]):get(prefix+'-roofs.json')
    ]);
    if(!wanted.has(key))return;
    // Bind by source index before landmark replacements or supplemental roofs change order.
    const estimates=new DataView(heights.buffer,heights.byteOffset,heights.byteLength);
    if(estimates.byteLength!==data.buildings.length*2)throw new Error('Mismatched building layer '+key);
    data.buildings.forEach((b,i)=>{
      b[4]=profiles[i];
      b[5]=estimates.getUint16(i*2,true)/10;
    });
    for(const [i,local] of Object.entries(signs[key]||{}))details.shops[i][4]=local;
    data.site=owners.get(key)||'city';
    data.center=[cx,cz];
    const [a,b]=data.site==='city'?[cx,cz]:siteOffset(data.site);
    data.offset=[a-cx,b-cz];
    data.landscape=details;
    data.buildings.push(...extra);
    const infillProfile={compact:true};
    for(const [kind,name,h,ring] of google){
      data.buildings.push([kind,name,0,ring,infillProfile,h]);
    }
    for(const [x,z,w,d,h] of infill){
      // Set back half a metre from the inferred pixel boundary on all sides.
      const a=x+.5,b=z+.5,c=x+w-.5,e=z+d-.5;
      data.buildings.push(['yes','',0,[[a,b],[a,e],[c,e],[c,b]],infillProfile,h]);
    }
    const group=new T.Group();
    group.position.set(cx,0,cz);
    group.userData.daylight=scene.userData.daylight;
    const pads=launches.map(([x,z])=>[x-cx,z-cz]);
    const world=createDistrict(T,group,data,data.relief,surface,details.shops,pads,lowPower);
    const radar=tileRadar(data,world);
    scene.add(group);
    tiles.set(key,{world,group,radar,cx,cz});
    traffic?.addTile(key,world.roads,world.parked,cx,cz);
    changed();
  }
  function load(key){
    if(tiles.has(key))return Promise.resolve();
    if(!loading.has(key)){
      const task=build(key).finally(()=>loading.delete(key));
      loading.set(key,task);
    }
    return loading.get(key);
  }
  function focus(x,z){
    previousX=x;previousZ=z;
    wanted=nearbyTiles(x,z);
    for(const [key,tile] of tiles){
      if(wanted.has(key))continue;
      // Hysteresis prevents repeated construction when hovering on a boundary.
      if(Math.abs(x-tile.cx)<2600&&Math.abs(z-tile.cz)<2600&&tiles.size<=6)continue;
      if(tile===farmTile)scene.remove(tile.group);
      else{
        traffic?.removeTile(key);
        disposeTile(tile);
      }
      tiles.delete(key);
    }
  }
  function stream(x,z){
    if(Math.hypot(x-previousX,z-previousZ)>30)focus(x,z);
    if(loading.size)return;
    for(const key of wanted){
      if(tiles.has(key)||performance.now()<retryAt.get(key))continue;
      load(key).catch(error=>{console.error(error);retryAt.set(key,performance.now()+4000);});
      break;
    }
  }
  function ground(x,z){
    const t=tiles.get(tileKey(x,z));
    return t.world.ground(x-t.cx,z-t.cz);
  }
  function clearance(x,z){
    const home=tiles.get(tileKey(x,z));
    if(!home)return Infinity;
    let h=home.world.clearance(x-home.cx,z-home.cz);
    for(const t of tiles.values()){
      if(t===home)continue;
      h=Math.max(h,t.world.obstacle(x-t.cx,z-t.cz));
    }
    return h;
  }
  return {
    tiles,ground,clearance,stream,
    async prepare(x,z){focus(x,z);await load(tileKey(x,z));},
    update(dt,x,z,renderer,camera){
      traffic?.update(dt,x,z,camera);
      for(const t of tiles.values())t.world.update(dt,x-t.cx,z-t.cz,renderer,camera);
    }
  };
}
