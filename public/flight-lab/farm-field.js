/* Moinabad training fields. Coordinates are metres in a 2.5 km tile. */
function createFarmField(T,scene){
  const root=new T.Group();root.name='Moinabad farmland';scene.add(root);
  let seed=19427;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  const dummy=new T.Object3D(), color=new T.Color(), obstacles=[], batches=new Map();
  const box=new T.BoxGeometry(1,1,1), cylinder=new T.CylinderGeometry(1,1,1,9);
  const crown=new T.IcosahedronGeometry(1,1), stone=new T.IcosahedronGeometry(1,0);
  const matte=new T.MeshLambertMaterial();
  function instance(kind,geo,mat,x,y,z,sx,sy,sz,col,rx=0,ry=0,rz=0){
    if(!batches.has(kind))batches.set(kind,{geo,mat,items:[]});
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);
    dummy.updateMatrix();batches.get(kind).items.push([dummy.matrix.clone(),col]);
  }
  const cube=(x,y,z,a,b,c,col,rx=0,ry=0,rz=0)=>instance('boxes',box,matte,x,y,z,a,b,c,col,rx,ry,rz);
  const pole=(x,y,z,a,b,c,col,rx=0,ry=0,rz=0)=>instance('poles',cylinder,matte,x,y,z,a,b,c,col,rx,ry,rz);
  function texture(rows){
    const n=256,data=new Uint8Array(n*n*4);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=(y*n+x)*4, a=2*Math.PI*x/n, b=2*Math.PI*y/n;
      const row=rows?Math.cos(a*20+.13*Math.sin(b*3)):0;
      const patches=Math.sin(a*3+Math.cos(b*2))*Math.cos(b*4-a);
      const value=Math.max(0,Math.min(255,Math.round(199+21*row+13*patches+(random()-.5)*40)));
      data[i]=data[i+1]=data[i+2]=value;data[i+3]=255;
    }
    const t=new T.DataTexture(data,n,n,T.RGBAFormat);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
    t.minFilter=T.LinearMipMapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
  }
  const earth=texture(false);earth.repeat.set(125,125);
  const ground=new T.Mesh(new T.PlaneGeometry(2500,2500),new T.MeshLambertMaterial({map:earth,color:0x9c7144}));
  ground.rotation.x=-Math.PI/2;root.add(ground);
  const rows=texture(true);rows.repeat.set(10,10);
  const fieldMat=new T.MeshLambertMaterial({map:rows});
  const plane=new T.PlaneGeometry(1,1);plane.rotateX(-Math.PI/2);
  let radar=null, map=null;
  if(typeof document!=='undefined'){
    radar=document.createElement('canvas');radar.width=radar.height=1024;
    map=radar.getContext('2d');
    map.fillStyle='#987447';map.fillRect(0,0,1024,1024);
    map.translate(512,512);map.scale(1024/2500,1024/2500);
  }
  const palette=[0x5f9437,0x789f42,0x9aa14b,0xb9a15c,0x477a32,0x876643,0x62913a];
  for(let j=0;j<10;j++)for(let i=0;i<10;i++){
    if(j===4&&(i===4||i===5))continue;
    const x=-1125+i*250,z=-1125+j*250;
    const col=palette[Math.floor(random()*palette.length)];
    instance('plots',plane,fieldMat,x,.025,z,241,1,241,col,0,random()<.5?0:Math.PI/2);
    if(map){
      map.fillStyle='#'+col.toString(16).padStart(6,'0');map.fillRect(x-120.5,z-120.5,241,241);
      map.strokeStyle='#526b55';map.lineWidth=1.8;map.strokeRect(x-122,z-122,244,245);
    }
    // Narrow irrigation ditches and raised earthen banks follow the plot grid.
    cube(x,.018,z+123,246,.035,1.8,0x526b55);
    cube(x,.04,z+121.7,246,.08,.45,0xa17c4e);
    cube(x+123,.018,z,1.8,.035,245,0x506653);
    cube(x+121.7,.04,z,.45,.08,245,0xa17c4e);
  }
  const centralTexture=rows.clone();centralTexture.repeat.set(19.6,9.64);
  const central=new T.Mesh(plane,new T.MeshLambertMaterial({map:centralTexture,color:0x619b37}));
  central.position.set(0,.028,-124.5);central.scale.set(490,1,241);root.add(central);
  if(map){map.fillStyle='#619b37';map.fillRect(-245,-245,490,241);}
  cube(0,.025,-1.6,490,.045,2.1,0xa88052);
  cube(0,.027,-244.5,490,.05,1.7,0x537260);
  // Low ridges give the rows a visible profile at low flight heights.
  const ridge=new T.BufferGeometry();
  const rp=[],ri=[];
  for(let j=0;j<=40;j++){
    const z=j/40-.5, h=.29+.08*Math.sin(j*2.39)+.035*Math.cos(j*4.1);
    const w=.33+.045*Math.sin(j*1.8);
    rp.push(-w,0,z,0,h,z,w,0,z);
    if(j){const k=j*3;ri.push(k-3,k,k-2,k-2,k,k+1,k-2,k+1,k-1,k-1,k+1,k+2);}
  }
  ridge.setAttribute('position',new T.Float32BufferAttribute(rp,3));
  ridge.setIndex(ri);ridge.computeVertexNormals();
  const ridgeMat=new T.MeshLambertMaterial({side:T.DoubleSide});
  for(let i=-195;i<=195;i++){
    instance('ridges',ridge,ridgeMat,i*1.25,.035,-124.5,1,1,240,random()<.5?0x526e28:0x668c35);
  }
  // Individual leaves in the launch field are folded around a raised midrib.
  const leafGeo=new T.BufferGeometry(), verts=[],index=[];
  for(let i=0;i<6;i++){
    const a=i*2.39996,dx=Math.cos(a),dz=Math.sin(a),h=.43+(i%3)*.12;
    const k=verts.length/3;
    verts.push(0,0,0, dx*.16-dz*.075,h*.62,dz*.16+dx*.075,
      dx*.16,h*.69,dz*.16, dx*.16+dz*.075,h*.62,dz*.16-dx*.075,
      dx*.34,h,dz*.34);
    index.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3);
  }
  leafGeo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  leafGeo.setIndex(index);leafGeo.computeVertexNormals();
  const leafMat=new T.MeshLambertMaterial({side:T.DoubleSide});
  for(let row=-28;row<=28;row++)for(let z=-4.6;z>-56;z-=.82){
    if(Math.abs(row*1.25+11)<1.8&&z>-22)continue;
    const scale=.75+random()*.48;
    instance('leaves',leafGeo,leafMat,row*1.25,.10,z+random()*.13,scale,scale,scale,
      random()<.5?0x65a33d:0x77ae46,0,random()*6.28);
  }
  // Grass tufts and small stones along the launch verge.
  for(let i=0;i<900;i++){
    const x=(random()-.5)*110,z=random()*8-3,sc=.13+random()*.24;
    instance('leaves',leafGeo,leafMat,x,.01,z,sc,sc,sc,0x829448,0,random()*6.28);
    if(i%3===0)instance('stones',stone,matte,x,.025,z,.07+random()*.1,.045,.09,0x9d805d);
  }
  // Survey flags sit outside each spray swath, with numbers facing the launch.
  const digits=[[1,2],[0,1,6,4,3],[0,1,2,3,6]];
  const segments=[
    [0,.19,.23,.045], [.12,.10,.045,.17], [.12,-.10,.045,.17],
    [0,-.19,.23,.045], [-.12,-.10,.045,.17], [-.12,.10,.045,.17],
    [0,0,.23,.045]
  ];
  for(let lane=0;lane<3;lane++)for(const [z,end] of [[-5,false],[-50,true]]){
    const x=lane*5+2.05, panel=end?0x35716d:0xd18327;
    pole(x,.84,z,.045,1.68,.045,0x535b50);
    cube(x,1.50,z,.82,.68,.10,0x343b32);
    cube(x,1.50,z+.058,.74,.59,.025,panel);
    // A small coloured pennant above the board catches the eye at distance.
    cube(x,1.92,z,.055,.29,.055,0x535b50);
    cube(x+.20,2.00,z,.42,.19,.025,panel);
    for(const s of digits[lane]){
      const [dx,dy,w,h]=segments[s];
      cube(x+dx,1.50+dy,z+.078,w,h,.018,0xfff1c9);
    }
    obstacles.push({x,z,r:.42,h:2.1});
  }
  function tree(x,z,h){
    const r=h*.32;
    pole(x,h*.32,z,.17*h/5,h*.64,.17*h/5,0x66513a);
    instance('crowns',crown,matte,x,h*.75,z,r,h*.31,r,0x527a36);
    instance('crowns',crown,matte,x+r*.55,h*.65,z-r*.35,r*.65,h*.22,r*.7,0x688d40);
    instance('crowns',crown,matte,x-r*.52,h*.68,z+r*.3,r*.68,h*.23,r*.7,0x5d8139);
    obstacles.push({x,z,r,h:h*1.06});
    if(map){map.fillStyle='#527a36';map.beginPath();map.arc(x,z,r,0,Math.PI*2);map.fill();}
  }
  for(let j=0;j<10;j++)for(let i=0;i<10;i++){
    const x=-1240+i*250,z=-1238+j*250;
    if(Math.hypot(x,z)<90)continue;
    if(random()<.72)tree(x,z,4+random()*4);
    if(random()<.38)tree(x+9,z,4+random()*3);
  }
  // Shelter belt along the irrigation channel at the far edge of the rows.
  for(let i=-12;i<=12;i++){
    if(i===0||i===1||i===-5)continue;
    tree(i*13+random()*5,-247,7+random()*8);
  }
  // Pump house and tractor beside the near field.
  cube(45,.10,13,9,.20,7,0x82765d);
  cube(45,1.55,13,7,2.9,5,0xc2a878);
  cube(45,3.1,13,8,.22,6,0x756853);
  cube(43,3.55,13,4.5,.18,6,0x925d42,0,0,.21);
  cube(47,3.55,13,4.5,.18,6,0x925d42,0,0,-.21);
  cube(44,1.1,10.45,1.3,2.2,.12,0x494637);
  cube(47,1.9,10.42,1.4,.9,.13,0x465854);
  pole(39,.48,13,.42,.95,.42,0x555d54);
  cube(39,.85,13,1.5,.55,.6,0x6f8171);
  cube(41,.35,13,4,.22,.22,0x69766a);
  obstacles.push({x:45,z:13,r:5,h:4});
  const tx=-11,tz=-19;
  cube(tx,1.1,tz,1.45,.45,3.2,0x425747);
  cube(tx,1.55,tz-.8,1.3,.75,1.6,0xb94425);
  cube(tx,1.55,tz+.65,1.2,.18,1.25,0x343b30);
  cube(tx,1.95,tz+.8,.65,.55,.55,0x41392e);
  cube(tx,2.8,tz+.6,1.85,.16,1.7,0xb34a28);
  for(const sx of [-1,1]){
    cube(tx+sx*.72,2.1,tz+1.25,.07,1.3,.07,0x364037);
    for(const [z,r] of [[tz+.85,.78],[tz-1.1,.47]]){
      pole(tx+sx*.94,r,z,r,.38,r,0x252a23,0,0,Math.PI/2);
      pole(tx+sx*1.15,r,z,r*.48,.04,r*.48,0xc5ae64,0,0,Math.PI/2);
    }
  }
  pole(tx+.43,2.05,tz-.95,.075,1.1,.075,0x343931);
  obstacles.push({x:tx,z:tz,r:2,h:2.9});
  // Low granite ridges on the horizon, entirely within the tile.
  const hills=[];
  for(let i=0;i<15;i++){
    const a=i*2*Math.PI/15,x=Math.sin(a)*1020,z=Math.cos(a)*1020;
    const sx=110+random()*90,sz=100+random()*85,h=35+random()*48;
    hills.push({x,z,sx,sz,h});
    if(map){map.fillStyle='#837d56';map.beginPath();map.ellipse(x,z,sx,sz,0,0,Math.PI*2);map.fill();}
    instance('hills',crown,matte,x,-h*.18,z,sx,h,sz,0x837d56);
  }
  for(const [kind,b] of batches){
    const mesh=new T.InstancedMesh(b.geo,b.mat,b.items.length);
    mesh.name=kind;
    b.items.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.setHex(c).convertSRGBToLinear());});
    mesh.instanceMatrix.needsUpdate=true;root.add(mesh);
  }
  // Spatial lookup keeps collision queries independent of the number of trees.
  const cells=new Map(), cell=20;
  for(const o of obstacles)for(let x=Math.floor((o.x-o.r)/cell);x<=Math.floor((o.x+o.r)/cell);x++)
    for(let z=Math.floor((o.z-o.r)/cell);z<=Math.floor((o.z+o.r)/cell);z++){
      const key=x+','+z;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(o);
    }
  function clearance(x,z){
    let height=0;
    for(const o of cells.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[])
      if((x-o.x)**2+(z-o.z)**2<=o.r**2)height=Math.max(height,o.h);
    for(const h of hills){
      const q=((x-h.x)/h.sx)**2+((z-h.z)/h.sz)**2;
      if(q<1)height=Math.max(height,h.h*(Math.sqrt(1-q)-.18));
    }
    return height;
  }
  if(map){
    map.fillStyle='#695a45';map.fillRect(40,9,10,8);map.fillRect(tx-1.2,tz-2,2.4,4);
  }
  return {clearance,root,radar};
}
