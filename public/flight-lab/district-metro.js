/* Elevated metro viaducts along the mapped track centrelines. */
function createMetro(T, scene, lines, ground, roads) {
  const group = new T.Group();
  group.name = 'Hyderabad Metro viaducts';
  scene.add(group);
  const roadClear = createRoadClearance(roads);
  const cellSize = 48, roadCells = new Map(), trackCells = new Map();
  const key = (x,z) => Math.floor(x/cellSize)+','+Math.floor(z/cellSize);
  function index(map, item, ax,az,bx,bz,pad) {
    for(let x=Math.floor((Math.min(ax,bx)-pad)/cellSize); x<=Math.floor((Math.max(ax,bx)+pad)/cellSize); x++)
      for(let z=Math.floor((Math.min(az,bz)-pad)/cellSize); z<=Math.floor((Math.max(az,bz)+pad)/cellSize); z++) {
        const k=x+','+z;
        if(!map.has(k)) map.set(k,[]);
        map.get(k).push(item);
      }
  }
  function nearest(x,z,ax,az,bx,bz) {
    const dx=bx-ax,dz=bz-az,d=dx*dx+dz*dz;
    return d ? Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/d)) : 0;
  }
  for(const road of roads) for(let i=1;i<road.points.length;i++) {
    const a=road.points[i-1],b=road.points[i], pad=road.width/2+6;
    index(roadCells,[a,b,pad],a[0],a[2],b[0],b[2],pad);
  }
  function requiredHeight(x,z) {
    let h=ground(x,z)+8.5;
    for(const [a,b,pad] of roadCells.get(key(x,z))||[]) {
      const t=nearest(x,z,a[0],a[2],b[0],b[2]);
      if(Math.hypot(x-a[0]-(b[0]-a[0])*t,z-a[2]-(b[2]-a[2])*t)<=pad)
        h=Math.max(h,a[1]+(b[1]-a[1])*t+6.5);
    }
    return h;
  }

  // Bake coloured faces into a few meshes per tile.
  const materials = {
    concrete: new T.MeshPhongMaterial({specular:0x000000,color:0xada99f}),
    steel: new T.MeshPhongMaterial({specular:0x000000,color:0x63696b}),
    sleepers: new T.MeshPhongMaterial({specular:0x000000,color:0x79726b}),
    bed: new T.MeshPhongMaterial({specular:0x000000,color:0x777570})
  };
  const batches=new Map();
  function face(kind,tile,a,b,c,d) {
    const k=kind+':'+tile;
    if(!batches.has(k)) batches.set(k,{kind,positions:[]});
    const p=batches.get(k).positions;
    p.push(...a,...d,...c,...a,...c,...b);
  }
  function section(x,y,z,nx,nz,width,depth) {
    const w=width/2;
    return [[x-nx*w,y,z-nz*w],[x+nx*w,y,z+nz*w],
      [x+nx*w,y-depth,z+nz*w],[x-nx*w,y-depth,z-nz*w]];
  }
  function connect(kind,tile,a,b) {
    for(let j=0;j<4;j++) face(kind,tile,a[j],b[j],b[(j+1)%4],a[(j+1)%4]);
  }
  function tileAt(x,z) { return Math.floor(x/600)+','+Math.floor(z/600); }
  function pier(x,z,top,tile) {
    const bottom=ground(x,z)-.35;
    for(let j=0;j<8;j++) {
      const a=j*Math.PI/4,b=(j+1)*Math.PI/4;
      const p=(angle,y,r)=>[x+Math.cos(angle)*r,y,z+Math.sin(angle)*r];
      face('concrete',tile,p(a,bottom,1.15),p(b,bottom,1.15),p(b,top,.85),p(a,top,.85));
    }
  }
  const routes=[],decks=[];
  for(const line of lines) {
    if(line.length<2) continue;
    const distance=[0];
    for(let i=1;i<line.length;i++) distance.push(distance[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));
    const length=distance.at(-1);
    if(length<.01) continue;
    const count=Math.max(1,Math.ceil(length/5)), samples=[];
    let segment=1;
    for(let i=0;i<=count;i++) {
      const s=length*i/count;
      while(segment<line.length-1 && distance[segment]<s) segment++;
      const a=line[segment-1],b=line[segment], span=distance[segment]-distance[segment-1];
      const t=span ? (s-distance[segment-1])/span : 0;
      const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
      samples.push({x,z,y:requiredHeight(x,z)});
    }
    // Raise adjacent segments to a maximum 3.5% grade while preserving road clearance.
    for(let i=1;i<samples.length;i++) {
      const a=samples[i-1],b=samples[i];
      b.y=Math.max(b.y,a.y-.035*Math.hypot(b.x-a.x,b.z-a.z));
    }
    for(let i=samples.length-2;i>=0;i--) {
      const a=samples[i],b=samples[i+1];
      a.y=Math.max(a.y,b.y-.035*Math.hypot(b.x-a.x,b.z-a.z));
    }
    for(let i=0;i<samples.length;i++) {
      const a=samples[Math.max(0,i-1)],b=samples[Math.min(samples.length-1,i+1)];
      const d=Math.hypot(b.x-a.x,b.z-a.z)||1;
      samples[i].nx=-(b.z-a.z)/d;
      samples[i].nz=(b.x-a.x)/d;
    }
    decks.push(samples);
    if(length>100) routes.push({samples, length});
    const cross=(p,offset,y,w,h)=>section(p.x+p.nx*offset,p.y+y,p.z+p.nz*offset,p.nx,p.nz,w,h);
    for(let i=1;i<samples.length;i++) {
      const a=samples[i-1],b=samples[i],tile=tileAt(a.x,a.z);
      connect('concrete',tile,cross(a,0,0,4,.85),cross(b,0,0,4,.85));
      connect('bed',tile,cross(a,0,.12,3.5,.12),cross(b,0,.12,3.5,.12));
      for(const offset of [-.7175,.7175])
        connect('steel',tile,cross(a,offset,.38,.09,.17),cross(b,offset,.38,.09,.17));
      for(const offset of [-1.92,1.92])
        connect('concrete',tile,cross(a,offset,.57,.16,.57),cross(b,offset,.57,.16,.57));
      index(trackCells,[a,b],a.x,a.z,b.x,b.z,3);
      // A pair of sleepers per five-metre segment.
      for(const t of [.25,.75]) {
        const p={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:a.y+(b.y-a.y)*t,nx:a.nx,nz:a.nz};
        const dx=-p.nz*.11,dz=p.nx*.11;
        const s=cross(p,0,.23,2.4,.1);
        const shift=(v,sign)=>[v[0]+sign*dx,v[1],v[2]+sign*dz];
        connect('sleepers',tile,s.map(v=>shift(v,-1)),s.map(v=>shift(v,1)));
      }
      if(i%5===0 && roadClear(b.x,b.z,2.5)) pier(b.x,b.z,b.y-.85,tile);
    }
  }
  for(const {kind,positions} of batches.values()) {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.computeVertexNormals();
    group.add(new T.Mesh(geometry,materials[kind]));
  }
  const clearance=(x,z)=>{
    let h=-Infinity;
    for(const [a,b] of trackCells.get(key(x,z))||[]) {
      const t=nearest(x,z,a.x,a.z,b.x,b.z);
      if(Math.hypot(x-a.x-(b.x-a.x)*t,z-a.z-(b.z-a.z)*t)<=2.7)
        h=Math.max(h,a.y+(b.y-a.y)*t+5.5);
    }
    return h;
  };
  clearance.decks=decks;
  // Bake the painted body and its fittings once. A whole train needs just
  // two instanced draws, regardless of how many windows and doors it has.
  if(!routes.length)return clearance;
  const maxTrains=Math.min(24,routes.reduce((n,r)=>n+Math.max(1,Math.floor(r.length/650)),0));
  const pose=new T.Object3D(),box=new T.BoxGeometry(1,1,1),vertex=new T.Vector3();
  const material=new T.MeshLambertMaterial({vertexColors:true});
  function carriage(cab){
    const xyz=[],rgb=[],indices=[];
    function part(color,x,y,z,w,h,d,tilt=0){
      const tint=new T.Color(color).convertSRGBToLinear();
      pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(tilt,0,0);pose.updateMatrix();
      const base=xyz.length/3;
      for(let i=0;i<box.attributes.position.count;i++){
        vertex.fromBufferAttribute(box.attributes.position,i).applyMatrix4(pose.matrix);
        xyz.push(vertex.x,vertex.y,vertex.z);
        rgb.push(tint.r,tint.g,tint.b);
      }
      for(const i of box.index.array)indices.push(base+i);
    }
    const shell=0xd2d8d9,blue=0x0878ac,glass=0x152f42,frame=0x435766;
    const mid=cab?-.25:0,len=cab?17.1:17.6;
    part(shell,0,1.94,mid,2.86,2.65,len);
    part(blue,0,1.3,mid,2.89,.35,len);
    part(0xd4423e,0,1.55,mid,2.9,.085,len);
    part(0xb4c1c7,0,3.32,mid,2.62,.17,len);
    part(0x2b333a,0,.57,0,2.27,.37,15.8);
    for(const sign of [-1,1]){
      if(!cab||sign<0)part(0x30383e,0,1.92,sign*9.04,2.28,2.52,.5);
      part(0x222b30,0,.37,sign*5.9,2.45,.53,2.6);
      for(const axle of [-1,1])part(frame,0,.17,5.9*sign+axle*.85,1.73,.34,.41);
      // Rooftop air conditioning, ribbed vents and cable ducting.
      part(0x96a6ad,0,3.53,sign*4,1.92,.27,3.35);
      for(let j=-3;j<=3;j++)part(frame,0,3.68,sign*4+j*.36,1.46,.035,.16);
      part(0x819499,sign*.92,3.45,0,.12,.13,4.9);
      for(const z of [-6.75,-2.25,2.25,6.75]){
        part(0x889da6,sign*1.45,1.84,z,.05,2.38,1.54);
        for(const half of [-1,1]){
          part(shell,sign*1.48,1.84,z+half*.37,.035,2.29,.7);
          part(glass,sign*1.51,2.2,z+half*.37,.03,1.05,.5);
          part(blue,sign*1.51,1.3,z+half*.37,.03,.35,.7);
        }
      }
      for(const z of [-4.5,0,4.5]){
        part(frame,sign*1.44,2.23,z,.055,1.22,2.7);
        for(const half of [-1,1]){
          part(glass,sign*1.48,2.23,z+half*.65,.045,1.1,1.23);
          part(0x47697d,sign*1.51,2.6,z+half*.65,.015,.25,1.23);
        }
      }
    }
    if(cab){
      part(blue,0,1.84,8.51,2.81,2.5,.64);
      part(0x102638,0,2.34,8.89,2.54,1.53,.26,-.23);
      part(0x4a697d,0,2.62,8.98,2.28,.3,.04,-.23);
      part(0xf3b44c,0,2.88,8.94,1.04,.095,.06);
      part(0x303b46,0,.74,8.85,2.58,.32,.33);
      for(const side of [-1,1]){
        part(glass,side*1.42,2.23,8,.08,1.16,.83);
        part(glass,side*.94,1.24,8.86,.62,.34,.12);
        part(0xfff2c2,side*.94,1.24,8.94,.45,.15,.065);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const mesh=new T.InstancedMesh(geometry,material,maxTrains*(cab?2:1));
    mesh.name=cab?'Metro cabs':'Metro trailers';
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;mesh.count=0;group.add(mesh);
    return mesh;
  }
  const cabs=carriage(true),trailers=carriage(false);
  pose.scale.set(1,1,1);
  let time=0;
  function sample(route,s){
    const a=route.samples,u=Math.max(0,Math.min(a.length-1.000001,s/route.length*(a.length-1)));
    const i=Math.floor(u),t=u-i,p=a[i],q=a[i+1];
    return {x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t,z:p.z+(q.z-p.z)*t};
  }
  clearance.update=(dt,x,z)=>{
    time+=dt;
    cabs.count=trailers.count=0;
    for(let r=0;r<routes.length&&trailers.count<maxTrains;r++){
      const route=routes[r],count=Math.max(1,Math.floor(route.length/650));
      // Keep every train on a single mapped track moving together so they
      // cannot run through each other when the clipped route reverses.
      const span=(route.length-60)/count;
      const cruise=12,ramp=Math.min(6,span/cruise),duration=span/cruise+ramp;
      const phase=(time+6.75*r)%(2*(duration+3));
      const t=Math.max(0,Math.min(duration,phase,2*duration+3-phase));
      const travel=t<ramp?cruise*t*t/(2*ramp):
        t>duration-ramp?span-cruise*(duration-t)**2/(2*ramp):cruise*(t-ramp/2);
      for(let j=0;j<count&&trailers.count<maxTrains;j++){
        const center=30+j*span+travel,p=sample(route,center);
        if(Math.hypot(p.x-x,p.z-z)>800)continue;
        for(let car=-1;car<=1;car++){
          // Orient the car along its two bogies, smoothing grade and bends.
          const s=center+car*18.6,sign=car===-1?-1:1;
          const a=sample(route,s-sign*5.9),b=sample(route,s+sign*5.9);
          const dx=b.x-a.x,dz=b.z-a.z;
          pose.position.set((a.x+b.x)/2,(a.y+b.y)/2+.38,(a.z+b.z)/2);
          pose.rotation.set(-Math.atan2(b.y-a.y,Math.hypot(dx,dz)),Math.atan2(dx,dz),0,'YXZ');
          pose.updateMatrix();
          const mesh=car?cabs:trailers;
          mesh.setMatrixAt(mesh.count++,pose.matrix);
        }
      }
    }
    for(const mesh of [cabs,trailers])if(mesh.count)mesh.instanceMatrix.needsUpdate=true;
  };
  return clearance;
}
