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
    concrete: new T.MeshLambertMaterial({color:0xada99f}),
    steel: new T.MeshLambertMaterial({color:0x63696b}),
    sleepers: new T.MeshLambertMaterial({color:0x79726b}),
    bed: new T.MeshLambertMaterial({color:0x777570})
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
  return (x,z)=>{
    let h=-Infinity;
    for(const [a,b] of trackCells.get(key(x,z))||[]) {
      const t=nearest(x,z,a.x,a.z,b.x,b.z);
      if(Math.hypot(x-a.x-(b.x-a.x)*t,z-a.z-(b.z-a.z)*t)<=2.7)
        h=Math.max(h,a.y+(b.y-a.y)*t+2);
    }
    return h;
  };
}
