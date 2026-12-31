/* East is +x, south is +z. Y is metres above the common 500 m datum. All X/Z coordinates are tile-local unless specified. */
function createDistrict(T, scene, data, relief, surface, shops, launches) {
  const extent = data.extent, size = extent * 2;
  const [east,south]=data.center, samples=size/10, maskSize=1024;
  const site=data.site, durgam=site==='madhapur';
  const monument=site==='sagar'||site==='charminar'||site==='golconda';
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
  const mix = (a,b,t) => a + (b-a)*t;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048;
  const ctx = canvas.getContext('2d');
  const scale = canvas.width / size;
  const coverMap = document.createElement('canvas');
  coverMap.width = coverMap.height = maskSize;
  const mask = coverMap.getContext('2d', {willReadFrequently:true});
  const layers = ['open','park','scrub','rock','water','road','building','parking'];
  const raster = document.createElement('canvas');
  raster.width = raster.height = samples;
  const rc = raster.getContext('2d'), pixels = rc.createImageData(samples,samples);
  const types = new Uint8Array(samples*samples);
  for (let i=0; i<types.length; i++) {
    const r=surface[3*i], g=surface[3*i+1], b=surface[3*i+2];
    const green = g > r*.92 && g > b*1.2 && g>28;
    types[i] = green ? (r < 78 ? 1 : 2) : r>g*1.28 && r>130 ? 3 : 0;
    const base = green ? [80,112,61] : [159,146,120];
    for (let k=0;k<3;k++) pixels.data[i*4+k]=base[k]*.58+surface[3*i+k]*.42;
    pixels.data[i*4+3]=255;
  }
  rc.putImageData(pixels,0,0);
  ctx.drawImage(raster,0,0,canvas.width,canvas.height);
  for (const c of [ctx,mask]) {
    const s = c.canvas.width / size;
    c.setTransform(s,0,0,s,c.canvas.width/2,c.canvas.height/2);
    c.lineJoin=c.lineCap='round';
  }
  function path(points,close=true) {
    const p=new Path2D();
    for (const [x,z] of points) p.lineTo(x,z);
    if(close) p.closePath();
    return p;
  }
  const parks=/^(grass|park|garden|wood|forest|meadow|grassland|scrub|pitch|playground|heath)$/;
  const water=[];
  for(const [kind,name,points] of data.land) {
    if(!parks.test(kind) && kind!=='water') continue;
    const p=path(points), wet=kind==='water';
    if(wet) water.push({points,name,p});
    ctx.fillStyle=wet?'#478d94':kind==='pitch'?'#93945599':'#66824370';
    ctx.fill(p);
    mask.fillStyle=wet?'rgb(4,0,0)':kind==='scrub'?'rgb(2,0,0)':'rgb(1,0,0)';
    mask.fill(p);
  }
  const bays=paintDistrictLand(ctx,mask,path,data.land,data.landscape.areas);
  if(monument)prepareTileMonuments(site,data,mask);
  // Lake polygons are shared across all touched tiles. Use the same waterline
  // on both sides of every seam, but create just one reflective mesh per lake.
  const lake=water.find(w=>w.name==='Durgam Cheruvu'||w.name==='Hussain Sagar');
  const level=lake?.name==='Durgam Cheruvu'?56:12.5;
  const gridStep=size/(relief.length-1);
  if(lake){
    const bounds=new T.Box2().setFromPoints(lake.points.map(([x,z])=>new T.Vector2(x,z))).expandByScalar(18);
    for(let j=0;j<relief.length;j++)for(let i=0;i<relief.length;i++){
      const x=i*gridStep-extent,z=j*gridStep-extent;
      if(x<bounds.min.x||x>bounds.max.x||z<bounds.min.y||z>bounds.max.y)continue;
      const inside=(dx,dz)=>ctx.isPointInPath(lake.p,(x+extent+dx)*scale,(z+extent+dz)*scale);
      if(inside(0,0)||inside(18,0)||inside(-18,0)||inside(0,18)||inside(0,-18))relief[j][i]=level*10;
    }
  }
  function ground(x,z) {
    const a=clamp((x+extent)/gridStep,0,relief.length-1);
    const b=clamp((z+extent)/gridStep,0,relief.length-1);
    const i=Math.min(a|0,relief.length-2),j=Math.min(b|0,relief.length-2);

    // Match the two actual triangles of the terrain cell, including the diagonal.
    const u=a-i,v=b-j,top=relief[j],bottom=relief[j+1];
    return (u+v<1 ? top[i]*(1-u-v)+top[i+1]*u+bottom[i]*v :
      bottom[i+1]*(u+v-1)+bottom[i]*(1-u)+top[i+1]*(1-v))/10;
  }
  const buildings=data.buildings.map(([kind,name,legacyHeight,points,profile={},estimate])=>{
    const ring=points.map(([x,z])=>new T.Vector2(x,z));
    const bounds=new T.Box2().setFromPoints(ring);
    const x=(bounds.min.x+bounds.max.x)/2,z=(bounds.min.y+bounds.max.y)/2;
    const area=Math.abs(T.ShapeUtils.area(ring));
    const gx=east+x,gz=south+z;
    const hash=Math.imul(Math.round(gx*10),73856093)^Math.imul(Math.round(gz*10),19349663);
    const styleSeed=(hash^(hash>>>16))>>>0;
    const seed=styleSeed/4294967296;
    const areaName=gz>6000&&gx>6100?'old':Math.hypot(gx-1604,gz-5944)<1850?'fort':
      gx<2600&&gz<2000?'west':'central';
    const office=kind==='office'||kind==='commercial'||/technology|knowledge|cyber|mindspace/i.test(name);
    const floors=areaName==='old'||areaName==='fort' ? (area<90?1+seed*1.5:2+seed*2.5) :
      area<90 ? 1+seed*2 : area<380 ? 2+seed*4 : area<1000 ? 3+seed*5 :
      area>11000 ? 5 : (office || (durgam && x<0 && z<950)) ? 8+seed*12 : 4+seed*7;
    const height=profile.height || (profile.levels&&profile.levels*(office?3.95:3.25)) ||
      legacyHeight || estimate || (kind==='roof'?4:/inorbit/i.test(name)?24:
      Math.round(floors)*(office?3.95:3.25));
    const base=ground(x,z);
    const p=path(points);
    mask.fillStyle='rgb(6,0,0)'; mask.fill(p);
    return {kind,name,points,base,height,bounds,p,profile,styleSeed,areaName};
  });
  // Taper flyovers only where the elevated way actually ends.
  const ends=new Map();
  for (const [,,,bridge,,points] of data.roads) if(bridge){
    for(const p of [points[0],points.at(-1)]) ends.set(String(p),(ends.get(String(p))||0)+1);
  }
  const roads=data.roads.map(([kind,width,oneway,bridge,name,points])=>{
    const cable=bridge && name==='Durgam Cheruvu Bridge';
    const approach=!bridge && name==='Durgam Cheruvu Bridge' && points.some(([x])=>x+east>210 && x+east<222);
    // Subdivide the way for the road users and bridge ribbons.
    const track=[];
    function add(x,z) {
      let y=ground(x,z);
      if (approach) y=mix(y,78,clamp((x+east-125)/80,0,1));
      else if (cable) {
        const s=DurgamBridge.station(x+east,z+south);
        const end=s-DurgamBridge.length;
        const side=Math.sign(DurgamBridge.offset(x+east,z+south));
        const [ax,az]=DurgamBridge.point(s,side*6);
        const alignment=clamp(1-end/20,0,1);
        x=mix(x,ax-east,alignment); z=mix(z,az-south,alignment);
        const deck=Math.max(78+end*.015,y+6);
        y=mix(78,deck,clamp(end/120,0,1));
        y=mix(y,ground(x,z),clamp((x+east-2070)/100,0,1));
      } else if(bridge) {
        // A clipped endpoint continues on the next tile, so keep the deck elevated.
        const run=p=>Math.max(Math.abs(p[0]),Math.abs(p[1]))<extent-.01&&ends.get(String(p))===1?Math.hypot(x-p[0],z-p[1]):100;
        y+=5*clamp(Math.min(run(points[0]),run(points.at(-1)))/60,0,1);
      }
      track.push([x,y+.12,z]);
    }
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i], n=Math.ceil(Math.hypot(u-x,v-z)/10);
      for(let j=0;j<n;j++) add(mix(x,u,j/n),mix(z,v,j/n));
    }
    add(...points[points.length-1]);
    return {points:track,kind,width,oneway,bridge:bridge||approach,name,p:path(points,false)};
  }).filter(r=>r.points.length>1);
  function stroke(c,p,width,color){
    c.strokeStyle=color; c.lineWidth=width; c.stroke(p);
  }
  for (const road of roads) {
    stroke(mask,road.p,road.width+3,'rgb(5,0,0)');
    if(!road.bridge) stroke(ctx,road.p,road.width+2.6,'#c2b8a2');
  }
  for(const r of roads) if(!r.bridge) stroke(ctx,r.p,r.width,r.width<3?'#b6a891':r.width<6?'#77766f':'#545658');
  // Bake afternoon shadows once so they stay sharp without a district-sized shadow map.
  ctx.fillStyle='rgba(23,34,47,.34)';
  for(const b of buildings) {
    const p=new Path2D();
    const dx=b.height*.54, dz=b.height*.26;

    const pts=b.points;
    const area=pts.reduce((s,[x,z],i)=>s+x*pts[(i+1)%pts.length][1]-z*pts[(i+1)%pts.length][0],0);
    for(let i=0;i<pts.length;i++){
      const [x,z]=pts[i], [u,v]=pts[(i+1)%pts.length];
      if(((u-x)*dz-(v-z)*dx)*area>=0) continue;
      p.moveTo(x,z);p.lineTo(u,v);p.lineTo(u+dx,v+dz);p.lineTo(x+dx,z+dz);p.closePath();
    }
    ctx.fill(p);
    stroke(ctx,b.p,2,'#1c252c4d');
  }
  // Keep the pavement and sightline in front of a signed entrance clear.
  const signs=createStorefronts(T,scene,buildings,roads,shops,ground);
  mask.fillStyle='rgb(6,0,0)';
  for(const {x,z,nx,nz,width} of signs){
    mask.save();
    mask.translate(x,z);
    mask.rotate(Math.atan2(nz,nx));
    mask.fillRect(-1,-width/2-2,14,width+4);
    mask.restore();
  }
  for(const [x,z] of launches){
    mask.beginPath();mask.arc(x,z,18,0,Math.PI*2);mask.fill();
  }
  // Keep the open forecourts clear of procedurally scattered granite and trees.
  if(east===10000 && south===2500)mask.fillRect(-1110,467,127,92);
  if(east===10000 && south===7500){
    mask.fillRect(-5,-335,65,86);
    mask.fillRect(-720,943,80,75);
  }
  mask.fillStyle='rgb(4,0,0)';
  if(lake)mask.fill(lake.p);
  if(lake)stroke(mask,lake.p,6,'rgb(4,0,0)');
  const cells=mask.getImageData(0,0,maskSize,maskSize).data;
  function cover(x,z) {
    const u=x+extent,v=z+extent;
    if(u<0||u>=size||v<0||v>=size) return 'road';
    const key=cells[4*((u*maskSize/size|0)+(v*maskSize/size|0)*maskSize)];
    const terrain = types[(u/10|0)+(v/10|0)*samples];
    if (durgam && !key && !terrain && Math.hypot(x-410,z-704)<690) return 'scrub';
    return layers[key || terrain];
  }
  // Grid of solid footprints for low altitude avoidance.
  const obstacles=new Map();
  const key=(x,z)=>Math.floor(x/50)+Math.floor(z/50)*256;
  for(const b of buildings){
    const {min,max}=b.bounds;
    for(let x=min.x;x<max.x+50;x+=50) for(let z=min.y;z<max.y+50;z+=50){
      const cell=key(x,z);
      if(!obstacles.has(cell)) obstacles.set(cell,[]);
      obstacles.get(cell).push(b);
    }
  }
  const works=east===10000&&south===7500?createMetroWorks(T,scene,roads,ground):null;
  const junctions=streetJunctions(roads);
  const curbs=createCurbDetails(T,scene,roads,ground,cover,extent,obstacles,junctions);
  const plantingCover=(x,z)=>curbs.clearance(x,z)>-Infinity?'building':cover(x,z);
  // Paint a reusable feathered crown instead of an opaque oval per tree.
  const stamp=document.createElement('canvas');
  stamp.width=stamp.height=48;
  const brush=stamp.getContext('2d');
  const shade=brush.createRadialGradient(24,24,0,24,24,24);
  shade.addColorStop(0,'rgba(15,32,38,.49)');
  shade.addColorStop(.60,'rgba(15,32,38,.38)');
  shade.addColorStop(.83,'rgba(15,32,38,.19)');
  shade.addColorStop(1,'rgba(15,32,38,0)');
  brush.fillStyle=shade;brush.fillRect(0,0,48,48);
  const vegetation=createDistrictTrees(T,scene,ground,plantingCover,extent,(x,z,r,height)=>{
    const h=height?height*.72:r*.5;
    ctx.drawImage(stamp,x+h*.54-r*1.22,z+h*.26-r*1.1,r*2.44,r*2.2);
    if(height&&r>2)ctx.drawImage(stamp,x-r*.38,z-r*.38,r*.76,r*.76);
  },roads,data.center,data.landscape.tracks);
  const terrain=new T.PlaneGeometry(size,size,relief.length-1,relief.length-1);
  terrain.rotateX(-Math.PI/2);
  const vertices=terrain.attributes.position;
  for(let i=0;i<vertices.count;i++) vertices.setY(i,ground(vertices.getX(i),vertices.getZ(i)));
  terrain.computeVertexNormals();
  const tex=new T.CanvasTexture(canvas);
  tex.anisotropy=4;tex.encoding=T.sRGBEncoding;
  const soil=new T.MeshLambertMaterial({map:tex});
  // Separate the shoulder from the asphalt before applying close-range detail.
  const paving=document.createElement('canvas');
  paving.width=paving.height=canvas.width;
  const pc=paving.getContext('2d');
  pc.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2);
  pc.lineJoin=pc.lineCap='round';
  for(const r of roads)if(!r.bridge&&r.width>=3)stroke(pc,r.p,r.width+2.6,'#00ff00');
  for(const r of roads)if(!r.bridge)stroke(pc,r.p,r.width,r.width>=3?'#ff0000':'#000');
  // Reuse the blue mask channel for resurfaced strips and utility repairs.
  // Offsets follow each mapped road, including bends. No extra draw calls.
  pc.globalCompositeOperation='lighter';
  pc.lineCap='butt';
  pc.setLineDash([6,57,2,38,12,93]);
  for(const r of roads){
    if(r.bridge||r.width<4)continue;
    const [x,,z]=r.points[0];
    pc.lineDashOffset=x*3+z;
    stroke(pc,r.p,Math.min(3.2,r.width*.55),'#0000bc');
  }
  const roadMask=new T.CanvasTexture(paving);
  soil.addEventListener('dispose',()=>roadMask.dispose());
  soil.onBeforeCompile=shader=>{
    shader.uniforms.roadMask={value:roadMask};
    shader.fragmentShader='uniform sampler2D roadMask;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 p=vUv*2500.;
      vec3 surface=texture2D(roadMask,vUv).rgb;
      vec2 h=fract(vec2(dot(floor(p*2.),vec2(.1031,.11369)),dot(floor(p*.25),vec2(.13787,.09943))));
      h=fract(h*(h.yx+19.19)*131.7);
      float depthMetres=1./gl_FragCoord.w;
      float detail=1.-smoothstep(12.,85.,depthMetres);
      float grain=.80+.23*h.x+.14*h.y;
      if(detail>0.){
        // Fade fine aggregate before the grains become smaller than a pixel.
        vec2 chip=floor(p*32.);
        vec3 q=fract(chip.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        float stone=fract((q.x+q.y)*q.z)-.5;
        float grit=stone*(1.-smoothstep(4.,20.,depthMetres));
        grain=mix(grain,.96+.08*h.y+.22*grit,detail);
        float repairMask=smoothstep(.26,.52,surface.b+.08*stone);
        float asphalt=.96+.08*h.y+grit*.48-.19*repairMask;
        // Dark sediment at the road edge, where the two mask channels meet.
        asphalt-=.24*smoothstep(.03,.38,surface.g);
        vec2 block=p*vec2(2.,4.);
        block.x+=.5*mod(floor(block.y),2.);
        vec2 joint=abs(fract(block)-.5);
        float edge=smoothstep(.445,.495,max(joint.x,joint.y));
        float slab=fract(dot(floor(block),vec2(.371,.641)));
        float paving=.91+.16*slab-.29*edge+.08*grit;
        grain=mix(grain,asphalt,surface.r*detail);
        grain=mix(grain,paving,surface.g*detail);
      }
      diffuseColor.rgb*=grain;
    `);
  };
  const floor=new T.Mesh(terrain,soil);
  scene.add(floor);
  const blocks=createDistrictBuildings(T,scene,buildings);

  const metroClearance=data.landscape.tracks.length?createMetro(T,scene,data.landscape.tracks,ground,roads):()=>-Infinity;
  createViaducts(T,scene,roads,east);
  const paintClear=createRoadClearance(roads.filter(r=>!r.bridge&&r.width>=3),0);
  const updateLights=createStreetDetails(T,scene,roads,ground,junctions,paintClear);
  if(durgam){
    // The bridge model uses a local origin at Durgam Cheruvu's waterline.
    const bridge=new T.Group();
    bridge.position.y=56;
    createCableBridge(T,bridge);
    scene.add(bridge);
  }
  const landmarkClearance=durgam?(x,z)=>56+DurgamBridge.clearance(x,z):
    monument?createTileMonuments(T,scene,site,data,ground):()=>-Infinity;
  // Check the whole bay after buildings, roads and launch zones have overwritten the lot mask.
  const parked=[];
  for(const {x,z,yaw,paint} of bays){
    const dx=Math.sin(yaw),dz=Math.cos(yaw);
    const clear=(a,b)=>cover(x+a*dx+b*dz,z+a*dz-b*dx)==='parking';
    if(!clear(0,0)||!clear(2,1)||!clear(2,-1)||!clear(-2,1)||!clear(-2,-1))continue;
    const grade=(ground(x+2*dx,z+2*dz)-ground(x-2*dx,z-2*dz))/4;
    parked.push({x,z,y:ground(x,z)+.035,yaw,pitch:-Math.atan(grade),paint});
  }
  const reflect=lake&&(durgam||site==='sagar')?createLake(T,scene,lake.points,level,durgam):null;
  function obstacle(x,z){
    let h=-Infinity;
    for(const b of obstacles.get(key(x,z))||[]) {
      if(b.crowns)for(const c of b.crowns){
        if((x-c.x)**2+(z-c.z)**2<=c.r*c.r)h=Math.max(h,c.top);
      }
      if(ctx.isPointInPath(b.p,(x+extent)*scale,(z+extent)*scale)) h=Math.max(h,b.base+b.height+2.5);
    }
    return Math.max(h,curbs.clearance(x,z),works?works(x,z):-Infinity,landmarkClearance(x,z),metroClearance(x,z));
  }
  const surfaceHeight=site==='sagar'?(x,z)=>onTileIsland(data,x,z)?14.5:ground(x,z):ground;
  const clearance=(x,z)=>Math.max(surfaceHeight(x,z),obstacle(x,z));
  return {ground:surfaceHeight,clearance,obstacle,roads,water,parked,
    dispose(){if(reflect)reflect.dispose();},
    update(dt,x,z,renderer,camera){
      blocks.userData.updateLOD(x,z);
      vegetation.userData.updateLOD(x,z);
      updateLights(x,z);
      curbs.update(x,z);
      metroClearance.update?.(dt,x,z);
      if(reflect)reflect.update(dt,renderer,camera);
    }
  };
}

function createViaducts(T,scene,roads,east){
  const positions=[],colors=[],indices=[],piers=[];
  function band(a,b,nx,nz,left,right,h,color,drop=0){
    const i=positions.length/3;
    for(const p of [a,b]) {
      for(const s of [left,right]){
        positions.push(p[0]+nx*s,p[1]+h-(s===left?0:drop),p[2]+nz*s);
        colors.push(color.r,color.g,color.b);
      }
    }
    indices.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  const [tar,concrete,paint,edge]=[0x51555b,0xb7af9f,0xf6ecd6,0x7d7871].map(c=>new T.Color(c).convertSRGBToLinear());
  for(const road of roads) {
    if(!road.bridge)continue;
    const half=road.width/2;
    let dist=0;
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i],dx=b[0]-a[0],dz=b[2]-a[2];
      const length=Math.hypot(dx,dz);
      if(length<.01)continue;
      const nx=-dz/length,nz=dx/length;
      const strip=(l,r,h,c,d)=>band(a,b,nx,nz,l,r,h,c,d);
      strip(-half,half,0,tar);
      for(const sign of [-1,1]){
        strip(sign*half,sign*(half+1.65),.12,concrete);
        strip(sign*(half+1.65),sign*(half+1.66),.12,edge,1.6);
        strip(sign*(half-.3),sign*(half-.12),.025,paint);
        if(half>=4.8 && i%2)strip(sign*1.60,sign*1.77,.03,paint);
      }
      dist+=length;
      if(dist>28 && !(road.name==='Durgam Cheruvu Bridge'&&a[0]+east>215&&a[0]+east<635)){
        dist=0;piers.push(a);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);
  scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  const supports=new T.InstancedMesh(new T.CylinderGeometry(1.1,1.3,36,10),new T.MeshLambertMaterial({color:edge}),piers.length);
  piers.forEach(([x,y,z],i)=>supports.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y-18.6,z)));
  scene.add(supports);
}

function createLake(T,scene,points,level,durgam){
  const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
  const geo=new T.ShapeGeometry(shape);
  geo.rotateX(-Math.PI/2);
  geo.translate(0,level,0);
  const target=new T.WebGLRenderTarget(512,384);
  target.texture.encoding=T.sRGBEncoding;
  const mirror=new T.PerspectiveCamera();
  const projected=new T.Matrix4();
  const material=new T.ShaderMaterial({
    uniforms:{time:{value:0},mirrorMap:{value:target.texture},projected:{value:projected}},side:T.DoubleSide,
    vertexShader:`varying vec3 v;
      void main(){ v=(modelMatrix*vec4(position,1.)).xyz+vec3(0.,.28,0.); gl_Position=projectionMatrix*viewMatrix*vec4(v,1.); }`,
    fragmentShader:`varying vec3 v;
      uniform float time;
      uniform sampler2D mirrorMap;
      uniform mat4 projected;
      float hash(vec2 p){return fract(sin(dot(p,vec2(72.19,41.7)))*15478.37);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 ray=normalize(cameraPosition-v);
        vec2 u=v.xz*vec2(.48,2.);
        float r=noise(u+time*.46)+.45*noise(u*2.45-time*.65)+.25*noise(u*5.+time*.21);
        float fresnel=pow(1.-abs(ray.y),3.);
        vec3 color=mix(vec3(.11,.35,.36),vec3(.57,.71,.76),fresnel*.94);
        vec4 screen=projected*vec4(v,1.);
        vec2 sampleUV=.5+.5*screen.xy/screen.w;
        vec2 wave=vec2(noise(u*.54+time*.38)-.5,r-.85)*vec2(.008,.021);
        vec3 reflected=texture2D(mirrorMap,sampleUV+wave).rgb;
        color=mix(color,reflected*vec3(.8,.94,1.),.36+.36*fresnel);
        color+=.068*(r-.8)+.052*noise(v.xz*.022);
        color+=vec3(1.,.94,.75)*smoothstep(1.29,1.64,r)*.32;
        float bridge=abs(v.z-(637.15-(v.x-217.35)*.25521)-8.-r*3.);
        ${durgam?'color*=.70+.30*smoothstep(10.,17.,bridge);':''}
        gl_FragColor=vec4(color,1.);
      }`
  });
  const lake=new T.Mesh(geo,material);
  scene.add(lake);
  const viewVolume=new T.Frustum(),viewProjection=new T.Matrix4();
  geo.computeBoundingBox();
  const waterBounds=geo.boundingBox.clone().translate(scene.position).expandByScalar(1);
  let elapsed=1;
  function update(dt,renderer,camera){
    elapsed+=dt;
    material.uniforms.time.value+=dt;
    if(elapsed<.15 || (durgam&&Math.hypot(camera.position.x-400,camera.position.z-680)>1750))return;
    viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    viewVolume.setFromProjectionMatrix(viewProjection);
    if(!viewVolume.intersectsBox(waterBounds))return;
    elapsed=0;
    // Project the other side of the water plane. Reuse the last camera matrix
    // between captures so the reflection stays attached to the bridge.
    mirror.copy(camera);
    mirror.position.y=2*(level+.28)-camera.position.y;
    mirror.rotation.set(-camera.rotation.x,camera.rotation.y,-camera.rotation.z,'YXZ');
    lake.visible=false;
    renderer.setRenderTarget(target);
    renderer.render(scene.parent,mirror);
    projected.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    renderer.setRenderTarget(null);
    lake.visible=true;
  }
  return {update,dispose:()=>target.dispose()};
}

function createSky(T,scene) {
  scene.fog=new T.FogExp2(0xcfd6d5,.00093);
  scene.add(new T.HemisphereLight(0xe9f3ff,0xc2b196,.78));
  const sun=new T.DirectionalLight(0xfff1d9,.86);
  sun.position.set(-.54,1,-.26);
  scene.add(sun);
  const sky=new T.Mesh(new T.SphereGeometry(4600,40,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 v;
      float hash(vec2 p){return fract(sin(dot(p,vec2(72.19,41.7)))*15478.37);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 ray=normalize(v);
        float a=max(0.,ray.y);
        vec3 col=mix(vec3(.812,.84,.835),vec3(.26,.58,.83),1.-exp(-a*4.));
        vec2 q=ray.xz/(a+.065)*2.;
        float n=noise(q)*.56+noise(q*2.13)*.28+noise(q*5.21)*.11+noise(q*11.)*.05;
        col=mix(col,vec3(.99,.98,.94),smoothstep(.46,.81,n)*smoothstep(0.,.21,a)*.86);
        float glow=max(dot(ray,normalize(vec3(-.54,1.,-.26))),0.);
        col+=vec3(1.,.89,.7)*(.25*pow(glow,9.)+.8*pow(glow,400.));
        gl_FragColor=vec4(col,1.);
      }`
  }));
  scene.add(sky);
  return sky;
}

// Use shared mapped nodes, never a screen-space crossing of two polylines.
// A walkable intersection needs at least three arms at the same grade.
function streetJunctions(roads){
  const nodes=new Map(),plans=new Map();
  // The local coordinates span 2,500 metres. Index only marked road vertices.
  const key=(x,z)=>Math.round(x*1000)*4000000+Math.round(z*1000);
  for(const road of roads){
    if(road.bridge||road.width<5.8||!/^(primary|secondary|tertiary|trunk|motorway)/.test(road.kind))continue;
    plans.set(road,{length:0,arms:[]});
    for(const [x,,z] of road.points)nodes.set(key(x,z),[]);
  }
  for(const road of roads){
    const {points,width,kind,bridge}=road;
    if(bridge||width<3||!/^(primary|secondary|tertiary|trunk|motorway|residential|unclassified|service|road)/.test(kind))continue;
    let length=0;
    const plan=plans.get(road);
    for(let i=0;i<points.length;i++){
      const [x,y,z]=points[i];
      const node=nodes.get(key(x,z));
      if(!node)continue;
      if(plan&&i)length+=Math.hypot(x-points[i-1][0],z-points[i-1][2]);
      for(const sign of [-1,1]){
        const next=points[i+sign];
        if(!next)continue;
        const dx=next[0]-x,dz=next[2]-z,len=Math.hypot(dx,dz);
        if(len>=.1)node.push({road,y,at:length,sign,dx:dx/len,dz:dz/len});
      }
    }
    if(plan)plan.length=length;
  }
  for(const node of nodes.values()){
    if(node.length<3)continue;
    for(const a of node){
      const plan=plans.get(a.road);
      if(!plan)continue;
      const level=node.filter(b=>Math.abs(a.y-b.y)<.5);
      if(level.length<3)continue;
      let radius=0,cross=false;
      for(const b of level){
        const sin=Math.abs(a.dx*b.dz-a.dz*b.dx);
        if(sin<.55)continue;
        const skew=Math.abs(a.dx*b.dx+a.dz*b.dz);
        radius=Math.max(radius,(b.road.width/2+.65+skew*a.road.width/2)/sin);
        if(/^(primary|secondary|tertiary)$/.test(b.road.kind))cross=true;
      }
      if(radius)plan.arms.push({at:a.at,sign:a.sign,radius,
        cross:cross&&!level.some(b=>b.road.works)&&/^(primary|secondary|tertiary)$/.test(a.road.kind)});
    }
  }
  for(const {arms,length} of plans.values()){
    arms.sort((a,b)=>a.at-b.at||a.sign-b.sign);
    for(let i=0;i<arms.length;i++){
      const a=arms[i],b=arms[i+a.sign];
      // Leave short connectors between divided carriageways free of paint.
      const room=b?(Math.abs(b.at-a.at)-b.radius-a.radius)/2:
        (a.sign===1?length-a.at:a.at)-a.radius;
      if(room<4.5)a.cross=false;
      const end=a.at+a.sign*(a.radius+(a.cross?4.5:0));
      a.start=Math.min(a.at,end);a.end=Math.max(a.at,end);
    }
    arms.sort((a,b)=>a.start-b.start);
  }
  return plans;
}

function createStreetDetails(T,scene,roads,ground,junctions=streetJunctions(roads),paintClear){
  // Keep lane edges and the alternating kerb paint sharp even at street height.
  const tiles=new Map(),lights=[];
  const paint=[0xf3eddd,0x272a2d,0xe3aa49,0xb7ae97].map(c=>new T.Color(c).convertSRGBToLinear());
  for(const [road,{arms}] of junctions){
    const {points,width,oneway,name,works}=road;
    const single=[true,1,'yes','1',-1,'-1'].includes(oneway);
    let travel=0;
    for(let i=1;i<points.length;i++){
      const [x,,z]=points[i-1], [u,,v]=points[i];
      const len=Math.hypot(u-x,v-z);
      if(len<.1)continue;
      const dx=(u-x)/len,dz=(v-z)/len;
      const key=Math.floor(x/500)+Math.floor(z/500)*32;
      if(!tiles.has(key))tiles.set(key,{pos:[],colors:[],index:[]});
      const {pos,colors,index}=tiles.get(key);
      const nearby=arms.filter(a=>a.end>travel&&a.start<travel+len);
      function quad(from,to,left,right,color,ramp=false){
        // At splits a neighbouring carriageway can extend beyond the shared
        // node. Suppress paint on that asphalt, even on the next road segment.
        if(paintClear&&!ramp&&Math.abs(left-right)<.4){
          const t=(left+right)/2;
          for(const s of [from,(from+to)/2,to]){
            if(!paintClear(x+dx*s+dz*t,z+dz*s-dx*t,0,road))return;
          }
        }
        const first=pos.length/3;
        for(const s of [from,to])for(const t of [left,right]){
          const a=x+dx*s+dz*t,b=z+dz*s-dx*t;
          pos.push(a,ground(a,b)+.058+(ramp?(Math.abs(t)-width/2)*.08:0),b);colors.push(color.r,color.g,color.b);
        }
        index.push(first,first+1,first+2,first+1,first+3,first+2);
      }
      function strip(from,to,left,right,color){
        for(const a of nearby){
          if(a.start-travel>=to)break;
          if(a.start-travel>from)quad(from,a.start-travel,left,right,color);
          from=Math.max(from,a.end-travel);
          if(from>=to)return;
        }
        quad(from,to,left,right,color);
      }
      const w=width*.5;
      for(const {at,sign,radius,cross} of nearby){
        if(!cross)continue;
        // Clip each approach to its current segment so stripes follow slopes.
        function mark(start,end,left,right,color,ramp){
          const origin=at-travel+sign*radius;
          const from=Math.max(0,origin+(sign>0?start:-end));
          const to=Math.min(len,origin+(sign>0?end:-start));
          if(to>from)quad(from,to,left,right,color,ramp);
        }
        const stripes=Math.floor(width-.5),step=(width-.6)/stripes;
        for(let n=0;n<stripes;n++){
          const t=-w+.3+(n+.25)*step;
          mark(.35,2.95,t,t+step*.5,paint[0]);
        }
        for(const side of [-1,1]){
          mark(.35,2.95,side*w,side*(w+.76),paint[3],true);
          mark(.35,2.95,side*(w+.76),side*(w+1.2),paint[2],true);
        }
        // The incoming lane runs on the left. Reverse one-ways enter at the start.
        if(!single||sign===(Number(oneway)===-1?1:-1))
          mark(3.75,4.15,single?sign*(w-.3):0,-sign*(w-.3),paint[0]);
      }
      for(const sign of [-1,1]){
        strip(0,len,sign*(w-.35),sign*(w-.18),paint[0]);
        for(let n=0;n<len;n+=2)strip(n,Math.min(n+2,len),sign*w,sign*(w+.38),paint[Math.floor((travel+n)/2)%2]);
      }
      // Keep dash spacing continuous across the source way's vertices.
      // Wide two-way roads have a centre line and additional lane dividers.
      const count=width>=12?4:width>=8? (single?3:2) : (single?1:2);
      for(let j=1;j<count;j++){
        const d=width*(j/count-.5)-(works?.75:0);
        for(let n=Math.floor(travel/9)*9;n<travel+len;n+=9){
          const from=Math.max(0,n-travel),to=Math.min(len,n+3.5-travel);
          if(to>from)strip(from,to,d-.10,d+.10,paint[0]);
        }
      }
      if(!works&&!nearby.length&&Math.floor((travel+len)/33)>Math.floor(travel/33)){
        const p=w+1.06;
        const a=x+p*dz,b=z-p*dx;
        lights.push([a,ground(a,b),b,Math.atan2(dx,dz),name]);
      }
      travel+=len;
    }
  }
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const markings=[];
  for(const {pos,colors,index} of tiles.values()){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(index);geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const mesh=new T.Mesh(geo,material);
    markings.push(mesh);
    scene.add(mesh);
  }
  const pose=new T.Object3D();
  const steel=new T.MeshLambertMaterial({color:0x414344});
  const posts=new T.InstancedMesh(new T.CylinderGeometry(.065,.123,8,6),steel,lights.length);
  const arms=new T.InstancedMesh(new T.BoxGeometry(2.4,.13,.2),steel,lights.length);
  lights.forEach(([x,y,z,a],i)=>{
    pose.position.set(x,y+4,z);pose.rotation.set(0,a,0);pose.updateMatrix();posts.setMatrixAt(i,pose.matrix);
    pose.position.set(x-1.12*Math.cos(a),y+8,z+1.12*Math.sin(a));pose.updateMatrix();arms.setMatrixAt(i,pose.matrix);
  });
  const heads=new T.InstancedMesh(new T.BoxGeometry(.94,.2,.4),steel,lights.length);
  const lenses=new T.InstancedMesh(new T.BoxGeometry(.77,.08,.33),new T.MeshBasicMaterial({color:0xfff0cd}),lights.length);
  const collars=new T.InstancedMesh(new T.CylinderGeometry(.15,.22,.86,8),steel,lights.length);
  lights.forEach(([x,y,z,a],i)=>{
    pose.rotation.set(0,a,0);
    pose.position.set(x,y+.43,z);pose.updateMatrix();collars.setMatrixAt(i,pose.matrix);
    pose.position.set(x-2.45*Math.cos(a),y+7.98,z+2.45*Math.sin(a));
    pose.updateMatrix();heads.setMatrixAt(i,pose.matrix);
    pose.position.y-=.14;pose.updateMatrix();lenses.setMatrixAt(i,pose.matrix);
  });
  scene.add(posts,arms,heads,lenses,collars);
  createRoadSigns(T,scene,lights);
  // Reuse the same five draw batches. Upload only nearby lamp transforms
  // when the observer moves, instead of rendering every pole in a district.
  const fixtures=[posts,arms,heads,lenses,collars];
  const source=fixtures.map(mesh=>mesh.instanceMatrix.array.slice());
  let lastX=Infinity,lastZ=Infinity;
  return (x,z)=>{
    if((x-lastX)**2+(z-lastZ)**2<24**2)return;
    lastX=x;lastZ=z;
    // Keep the underlying road texture at every distance. Drop subpixel
    // kerbs, stripes and ramps as a batch, leaving a buffer on the return trip.
    for(const mesh of markings){
      const {min,max}=mesh.geometry.boundingBox;
      const dx=Math.max(0,min.x-x,x-max.x),dz=Math.max(0,min.z-z,z-max.z);
      mesh.visible=dx*dx+dz*dz<(mesh.visible?520:470)**2;
    }
    for(const mesh of fixtures)mesh.count=0;
    for(let i=0;i<lights.length;i++){
      const [u,,v]=lights[i],d=(u-x)**2+(v-z)**2;
      if(d>720**2)continue;
      for(let j=0;j<(d<350**2?5:2);j++){
        const mesh=fixtures[j];
        mesh.instanceMatrix.array.set(source[j].subarray(i*16,i*16+16),16*mesh.count++);
      }
    }
    for(const mesh of fixtures){
      mesh.visible=mesh.count>0;
      if(mesh.visible){
        mesh.instanceMatrix.updateRange.count=mesh.count*16;
        mesh.instanceMatrix.needsUpdate=true;
      }
    }
  };
}


// Mount two-sided name boards on existing poles. Share one atlas per district.
function createRoadSigns(T,scene,lights){
  const signs=[],labels=new Map();
  for(const light of lights){
    const [x,,z,,name]=light;
    if(!name||signs.some(([a,,b,,n])=>(a-x)**2+(b-z)**2<(n===name?175:35)**2))continue;
    if(!labels.has(name)){
      if(labels.size>=64)continue;
      labels.set(name,labels.size);
    }
    signs.push(light);
  }
  if(!signs.length)return;
  const atlas=document.createElement('canvas');
  atlas.width=1024;atlas.height=1024;
  const ctx=atlas.getContext('2d');
  ctx.fillStyle='#07505c';ctx.fillRect(0,0,1024,1024);
  ctx.strokeStyle=ctx.fillStyle='#f5f6e8';ctx.lineWidth=2;
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 23px Arial,sans-serif';
  for(const [name,id] of labels){
    const u=id%4*256,v=Math.floor(id/4)*64;
    ctx.strokeRect(u+5,v+5,246,54);
    ctx.fillText(name,u+128,v+33,230);
  }
  const xyz=[],uv=[],indices=[];
  for(const [x,y,z,a,name] of signs){
    const id=labels.get(name),u=id%4/4,v=1-Math.floor(id/4)/16;
    const cs=Math.cos(a),sn=Math.sin(a);
    for(const sign of [-1,1]){
      const start=xyz.length/3;
      for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){
        const lateral=(i-.5)*sign*2.6;
        xyz.push(x+cs*lateral+sn*sign*.14,y+3.3+j*.65,z-sn*lateral+cs*sign*.14);
        uv.push(u+i/4,v-(1-j)/16);
      }
      indices.push(start,start+1,start+2,start,start+2,start+3);
    }
  }
  const geo=new T.BufferGeometry(),map=new T.CanvasTexture(atlas);
  map.encoding=T.sRGBEncoding;map.anisotropy=4;
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({map})));
}
