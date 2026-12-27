/* East is +x, south is +z. Y is height above the lake in metres. */
function createDistrict(T, scene, data, relief, surface) {
  const extent = data.extent, size = extent * 2;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
  const mix = (a,b,t) => a + (b-a)*t;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 4096;
  const ctx = canvas.getContext('2d');
  const scale = canvas.width / size;
  const coverMap = document.createElement('canvas');
  coverMap.width = coverMap.height = 2048;
  const mask = coverMap.getContext('2d', {willReadFrequently:true});
  const layers = ['open','park','scrub','rock','water','road','building'];
  const raster = document.createElement('canvas');
  raster.width = raster.height = 500;
  const rc = raster.getContext('2d'), pixels = rc.createImageData(500,500);
  const types = new Uint8Array(500*500);
  for (let i=0; i<types.length; i++) {
    const r=surface[3*i], g=surface[3*i+1], b=surface[3*i+2];
    const green = g > r*.92 && g > b*1.2 && g>28;
    types[i] = green ? (r < 78 ? 1 : 2) : r>g*1.28 && r>130 ? 3 : 0;
    const base = green ? [80,112,61] : [159,146,120];
    for (let k=0;k<3;k++) pixels.data[i*4+k]=base[k]*.58+surface[3*i+k]*.42;
    pixels.data[i*4+3]=255;
  }
  rc.putImageData(pixels,0,0);
  ctx.drawImage(raster,0,0,4096,4096);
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
  const parks=/^(grass|park|garden|wood|meadow|grassland|scrub|pitch|playground|heath)$/;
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
  const lake=water.find(w=>w.name==='Durgam Cheruvu');
  // Flatten the old DEM shoreline to the current mapped water boundary.
  const gridStep=size/(relief.length-1);
  for (let j=0;j<relief.length;j++) for (let i=0;i<relief.length;i++) {
    const x=i*gridStep-extent,z=j*gridStep-extent;
    if(x < -60 || x > 925 || z < 50 || z > 1290) continue;
    const inside=(dx,dz)=>ctx.isPointInPath(lake.p,(x+extent+dx)*scale,(z+extent+dz)*scale);
    if(inside(0,0) || inside(18,0) || inside(-18,0) || inside(0,18) || inside(0,-18)) relief[j][i]=0;
  }
  function ground(x,z) {
    const a=clamp((x+extent)/gridStep,0,relief.length-1.001);
    const b=clamp((z+extent)/gridStep,0,relief.length-1.001);
    const i=a|0,j=b|0;
    const sample=row=>mix(row[i],row[i+1],a-i);
    return mix(sample(relief[j]),sample(relief[j+1]),b-j)/10;
  }
  const buildings=data.buildings.map(([kind,name,measured,points],index)=>{
    const bounds=new T.Box2().setFromPoints(points.map(([x,z])=>new T.Vector2(x,z)));
    const x=(bounds.min.x+bounds.max.x)/2,z=(bounds.min.y+bounds.max.y)/2;
    const area=Math.abs(T.ShapeUtils.area(points.map(([x,z])=>new T.Vector2(x,z))));
    const seed=(index*0.61803398875)%1;
    const office=kind==='office'||kind==='commercial'||/technology|knowledge|cyber|mindspace/i.test(name);
    const floors=area<90 ? 1+seed*2 : area<380 ? 2+seed*4 : area<1000 ? 3+seed*5 :
      area>11000 ? 5 : (office || (x<0 && z<950)) ? 8+seed*12 : 4+seed*7;
    const height=measured || (kind==='roof'?4:/inorbit/i.test(name)?24:
      Math.round(floors)*(office?3.95:3.25));
    const base=ground(x,z);
    const p=path(points);
    mask.fillStyle='rgb(6,0,0)'; mask.fill(p);
    return {kind,name,points,base,height,bounds,p};
  });
  const roads=data.roads.map(([kind,width,oneway,bridge,name,points])=>{
    const cable=bridge && name==='Durgam Cheruvu Bridge';
    // Subdivide the way for the road users and bridge ribbons.
    const track=[];
    function add(x,z) {
      let y=ground(x,z);
      if (cable) y=x<610?22:Math.max(22+(x-610)*.015, y+Math.min(6,Math.max(0,(2170-x)/10)));
      else if(bridge) y+=5;
      track.push([x,y+.12,z]);
    }
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i], n=Math.ceil(Math.hypot(u-x,v-z)/10);
      for(let j=0;j<n;j++) add(mix(x,u,j/n),mix(z,v,j/n));
    }
    add(...points[points.length-1]);
    return {points:track,kind,width,oneway,bridge,name,p:path(points,false)};
  }).filter(r=>r.points.length>1);
  function stroke(c,p,width,color){
    c.strokeStyle=color; c.lineWidth=width; c.stroke(p);
  }
  for (const road of roads) {
    stroke(mask,road.p,road.width+3,'rgb(5,0,0)');
    if(!road.bridge) stroke(ctx,road.p,road.width+2.6,'#c2b8a2');
  }
  for(const r of roads) if(!r.bridge) stroke(ctx,r.p,r.width,r.width<3?'#b6a891':r.width<6?'#77766f':'#545658');
  ctx.setLineDash([4,5]);
  for(const r of roads) if(!r.bridge && r.width>=6) stroke(ctx,r.p,.62,'#fff9dcaf');
  ctx.setLineDash([]);
  // Bake afternoon shadows once so they stay sharp without a district-sized shadow map.
  ctx.fillStyle='rgba(23,34,47,.34)';
  for(const b of buildings) {
    const p=new Path2D(b.p);
    const dx=b.height*.54, dz=b.height*.26;
    p.addPath(b.p,new DOMMatrix().translate(dx,dz));
    const pts=b.points;
    for(let i=0;i<pts.length;i++){
      const [x,z]=pts[i], [u,v]=pts[(i+1)%pts.length];
      p.moveTo(x,z);p.lineTo(u,v);p.lineTo(u+dx,v+dz);p.lineTo(x+dx,z+dz);p.closePath();
    }
    ctx.fill(p);
  }
  const cells=mask.getImageData(0,0,2048,2048).data;
  function cover(x,z) {
    const u=x+extent,v=z+extent;
    if(u<0||u>=size||v<0||v>=size) return 'road';
    const key=cells[4*((u*2048/size|0)+(v*2048/size|0)*2048)];
    return layers[key || types[(u/10|0)+(v/10|0)*500]];
  }
  ctx.fillStyle='rgba(14,31,24,.38)';
  createDistrictTrees(T,scene,ground,cover,extent,(x,z,r)=>{
    ctx.beginPath();ctx.ellipse(x+r*.72,z+r*.36,r*1.25,r,.44,0,Math.PI*2);ctx.fill();
  });
  const terrain=new T.PlaneGeometry(size,size,200,200);
  terrain.rotateX(-Math.PI/2);
  const vertices=terrain.attributes.position;
  for(let i=0;i<vertices.count;i++) vertices.setY(i,ground(vertices.getX(i),vertices.getZ(i)));
  terrain.computeVertexNormals();
  const tex=new T.CanvasTexture(canvas);
  tex.anisotropy=4;tex.encoding=T.sRGBEncoding;
  const floor=new T.Mesh(terrain,new T.MeshLambertMaterial({map:tex}));
  scene.add(floor);
  createDistrictBuildings(T,scene,buildings);
  createViaducts(T,scene,roads);
  createCableBridge(T,scene);
  const traffic=createStreetLife(T,scene,roads);
  const lakeSurface=createLake(T,scene,lake.points);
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
  function clearance(x,z){
    let h=ground(x,z);
    for(const b of obstacles.get(key(x,z))||[]) {
      if(ctx.isPointInPath(b.p,(x+extent)*scale,(z+extent)*scale)) h=Math.max(h,b.base+b.height+2.5);
    }
    if(x>210&&x<616&&Math.abs(z-(637-(x-217)*.2545))<15) h=Math.max(h,22);
    return h;
  }
  return {ground,clearance,roads,water,update(dt,x,z){
    traffic.update(dt,x,z);
    lakeSurface.uniforms.time.value+=dt;
  }};
}

function createViaducts(T,scene,roads){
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
      if(dist>28 && !(road.name==='Durgam Cheruvu Bridge'&&a[0]<610)){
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

function createLake(T,scene,points){
  const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
  const geo=new T.ShapeGeometry(shape);
  geo.rotateX(-Math.PI/2);
  const material=new T.ShaderMaterial({
    uniforms:{time:{value:0}},side:T.DoubleSide,
    vertexShader:`varying vec3 v;
      void main(){ v=position+vec3(0.,.28,0.); gl_Position=projectionMatrix*viewMatrix*vec4(v,1.); }`,
    fragmentShader:`varying vec3 v;
      uniform float time;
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
        color+=.08*(r-.8)+.06*noise(v.xz*.022);
        color+=vec3(1.,.94,.75)*smoothstep(1.29,1.64,r)*.32;
        float bridge=abs(v.z-(637.-(v.x-217.)*.2545)-8.-r*3.);
        color*=.70+.30*smoothstep(10.,17.,bridge);
        gl_FragColor=vec4(color,1.);
      }`
  });
  scene.add(new T.Mesh(geo,material));
  return material;
}

function createSky(T,scene) {
  scene.fog=new T.FogExp2(0xcfd6d5,.00083);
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
