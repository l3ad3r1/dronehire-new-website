// Approximate architectural details on the local OpenStreetMap grid.
function onBuddhaIsland(x,z){
  if(x<106||x>173||z<907||z>937)return false;
  let inside=false;
  const p=monumentMap.island;
  for(let i=1;i<p.length;i++){
    const [a,b]=p[i-1],[u,v]=p[i];
    if((b>z)!==(v>z)&&x<a+(z-b)*(u-a)/(v-b))inside=!inside;
  }
  return inside;
}

function prepareMonuments(site,data,mask){
  mask.save();
  mask.fillStyle=mask.strokeStyle='rgb(6,0,0)';
  function outline(points){
    mask.beginPath();
    for(const [x,z] of points)mask.lineTo(x,z);
  }
  if(site==='charminar'){
    data.buildings=data.buildings.filter(([,name])=>name!=='Charminar');
    // Keep the pedestrian plaza and the south approach free of generated trees.
    mask.beginPath();mask.arc(-6,-.5,36,0,Math.PI*2);mask.fill();
    mask.lineWidth=39;outline([[-6,0],[21,94]]);mask.stroke();
  }else if(site==='sagar'){
    outline(monumentMap.island);mask.fill();
  }else if(site==='golconda'){
    mask.lineWidth=10;
    for(const points of monumentMap.walls){outline(points);mask.stroke();}
    data.palaces=[];
    data.buildings=data.buildings.filter(([kind,name,,points])=>{
      if(!points.every(([x,z])=>Math.abs(x)<241&&z<180&&z>-200))return true;
      data.palaces.push({kind,name,points});
      outline(points);mask.fill();mask.stroke();
      return false;
    });
  }
  mask.restore();
}

function createMonuments(T,scene,site,data,ground){
  if(!['sagar','charminar','golconda'].includes(site))return ()=>-Infinity;
  // Batch repeated masonry into static, spatially culled meshes.
  const tiles=new Map(), obstacles=new Map(), colors=new Map();
  const unit=new T.BoxGeometry(), ball=new T.SphereGeometry(1,16,12);
  const cylinders=new Map(),pose=new T.Object3D(),point=new T.Vector3();
  const tile=(x,z,s)=>Math.floor(x/s)+','+Math.floor(z/s);
  function obstacle(x,z,r,h){
    const item=[x,z,r*r,h];
    for(let i=Math.floor((x-r)/32);i<=Math.floor((x+r)/32);i++)
      for(let j=Math.floor((z-r)/32);j<=Math.floor((z+r)/32);j++){
        const k=i+','+j;
        if(!obstacles.has(k))obstacles.set(k,[]);
        obstacles.get(k).push(item);
      }
  }
  function add(geo,color,x,y,z,w,h,d,angle=0,tilt=0){
    const key=tile(x,z,350);
    if(!tiles.has(key))tiles.set(key,{vertices:[],tints:[],indices:[]});
    const {vertices,tints,indices}=tiles.get(key);
    if(!colors.has(color))colors.set(color,new T.Color(color).convertSRGBToLinear());
    const c=colors.get(color),start=vertices.length/3;
    pose.position.set(x,y,z);pose.scale.set(w,h,d);
    pose.rotation.set(0,-angle,tilt,'YXZ');pose.updateMatrix();
    for(let i=0;i<geo.attributes.position.count;i++){
      point.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(pose.matrix);
      vertices.push(point.x,point.y,point.z);tints.push(c.r,c.g,c.b);
      if(!geo.index)indices.push(start+i);
    }
    if(geo.index)for(const i of geo.index.array)indices.push(start+i);
  }
  const box=(...args)=>add(unit,...args),oval=(...args)=>add(ball,...args);
  function column(color,x,y,z,r,h,ratio=1,n=16){
    const k=ratio+','+n;
    if(!cylinders.has(k))cylinders.set(k,new T.CylinderGeometry(ratio,1,1,n));
    add(cylinders.get(k),color,x,y,z,r,h,r);
  }
  // Pointed arch with a real opening, rather than a painted recess.
  function arch(color,x,y,z,width,height,depth,angle,opening=.64){
    const s=new T.Shape(),r=width*opening/2;
    s.moveTo(-width/2,0);s.lineTo(-r,0);s.lineTo(-r,height*.49);
    s.quadraticCurveTo(-r,height*.74,0,height*.91);
    s.quadraticCurveTo(r,height*.74,r,height*.49);
    s.lineTo(r,0);s.lineTo(width/2,0);s.lineTo(width/2,height);s.lineTo(-width/2,height);s.closePath();
    const geometry=new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:7});
    add(geometry,color,x+Math.sin(angle)*depth/2,y,z-Math.cos(angle)*depth/2,1,1,1,angle);
  }
  const sand=0xd8bd91,cream=0xffe7c3,shadow=0x72583f,ivory=0xf1d9af;
  if(site==='charminar'){
    const x=-6.2,z=-.5,y=ground(x,z),theta=.194;
    const local=(a,b,t)=>[x+a*Math.cos(t)-b*Math.sin(t),z+a*Math.sin(t)+b*Math.cos(t)];
    box(sand,x,y-.85,z,30,2,30,theta);
    box(sand,x,y+20.1,z,23,1.4,23,theta);
    box(ivory,x,y+24.7,z,23.8,.75,23.8,theta);
    box(sand,x,y+28.7,z,23.8,.8,23.8,theta);
    obstacle(x,z,16.5,y+32);
    for(let i=0;i<4;i++){
      const t=theta+i*Math.PI/2;
      const [a,b]=local(0,10.5,t);
      arch(ivory,a,y,b,22,19.7,2.4,t,.61);
      const [u,v]=local(0,11.85,t);
      arch(cream,u,y,v,16.1,19.3,.36,t,.85);
      for(const [level,count,h] of [[20.8,7,3.55],[25.05,9,3.3]]){
        for(let j=0;j<count;j++){
          const [px,pz]=local((j-(count-1)/2)*19/count,10.9,t);
          arch(ivory,px,y+level,pz,19/count,h,1.2,t,.76);
        }
      }
      for(let j=-8;j<=8;j++){
        const [px,pz]=local(j*1.11,11.4,t);
        column(cream,px,y+29.55,pz,.32,.95,.2,8);
      }
      // Clock face and hands above each arch.
      const [fx,fz]=local(0,12.15,t);
      oval(shadow,fx,y+19,fz,1.26,1.26,.22,t);
      oval(cream,fx,y+19,fz,1.1,1.1,.26,t);
      const [hx,hz]=local(0,12.44,t);
      box(shadow,hx,y+19.32,hz,.11,.74,.06,t);
      box(shadow,hx,y+19,hz,.94,.11,.06,t,.5);
      const [mx,mz]=local(11.8,11.8,t);
      column(sand,mx,y+10,mz,2.8,22,.89,12);
      column(ivory,mx,y+31.6,mz,2.45,22,.72,12);
      for(const h of [19.7,25,29.1,35.1,41.3]){
        const radius=h<30?3.05:2.56;
        column(sand,mx,y+h-.45,mz,radius*.73,.94,1.4);
        column(cream,mx,y+h+.05,mz,radius,.23);
        column(ivory,mx,y+h+.65,mz,radius*.96,.95);
        column(cream,mx,y+h+1.14,mz,radius,.16);
        for(let k=0;k<18;k++){
          const q=k*Math.PI/9;
          box(shadow,mx+Math.sin(q)*radius*.95,y+h+.64,mz+Math.cos(q)*radius*.95,.27,.55,.11,-q);
        }
      }
      column(cream,mx,y+43.1,mz,1.78,1.45,1.13);
      oval(sand,mx,y+44.75,mz,2.25,2.05,2.25);
      column(0xa87d36,mx,y+47.52,mz,.27,2.36,.09);
      obstacle(mx,mz,3.6,y+49);
    }
  }
  if(site==='sagar'){
    const x=123.3,z=920.4,y=14.5,stone=0xe6d6bd;
    const shape=new T.Shape(monumentMap.island.map(([a,b])=>new T.Vector2(a,-b)));
    const deck=new T.ExtrudeGeometry(shape,{depth:3,bevelEnabled:false});
    deck.rotateX(-Math.PI/2);add(deck,0xc6af90,0,y-3,0,1,1,1);
    for(const [a,b] of monumentMap.island)column(0x956e43,a,y+.47,b,.14,.94);
    for(let i=0;i<4;i++)column(i%2?sand:cream,x,y+.18+i*.36,z,9-i*.9,.36,1,32);
    column(0x92765b,x,y+2.6,z,5.3,2.4,.93,16);
    for(let i=0;i<24;i++){
      const t=i*Math.PI/12;
      oval(stone,x+4.4*Math.sin(t),y+3.9,z+4.4*Math.cos(t),.98,.89,.66,t);
    }
    column(cream,x,y+4.45,z,4.9,.35);
    // The standing figure faces the eastern promenade. Local X spans the shoulders.
    const sculpture=(c,a,b,d,w,h,l,tilt=0)=>oval(c,x+d,y+4.6+b,z-a,w,h,l,-Math.PI/2,tilt);
    column(stone,x,y+9.67,z,2.25,8.65,.81,24);
    sculpture(stone,0,10.6,0,2.66,3.73,1.65);
    sculpture(stone,0,13.55,0,1.16,1.67,1.1);
    sculpture(stone,0,15.3,.2,1.36,1.91,1.43);
    sculpture(0xc5b59e,0,16.37,-.05,1.4,1.15,1.42);
    sculpture(0xc5b59e,0,17.5,-.15,.62,.55,.64);
    sculpture(ivory,0,15,1.58,.18,.45,.21);
    for(const side of [-1,1]){
      sculpture(stone,side*1.32,14.92,.02,.26,.75,.36);
      sculpture(shadow,side*.54,15.47,1.51,.26,.043,.045);
      sculpture(stone,side*.96,.45,.65,.88,.48,1.68);
      sculpture(stone,side*2.24,10.1,0,.75,2.75,.83,side*.14);
    }
    sculpture(stone,-2.7,10.22,1.18,.57,2.55,.66,-.12);
    sculpture(stone,-2.45,12.94,1.45,.64,1.06,.32);
    sculpture(stone,2.16,7.28,.58,.65,1.97,.69,-.24);
    for(let i=0;i<6;i++)sculpture(0xd3c3ad,0,6.7+i*.9,1.44,1.95,.14,.33,-.34);
    obstacle(x,z,5.4,y+22.9);obstacle(x,z,9.2,y+1.5);
  }
  if(site==='golconda'){
    const stone=[0x94816b,0xa29076,0x897c67,0x83725f];
    const roads=data.roads.map(([,width,,,,p])=>({width,points:p.map(([x,z])=>[x,0,z])}));
    const clear=createRoadClearance(roads);
    function tower(x,z,r,h){
      const y=ground(x,z);
      column(stone[2],x,y+h/2-3,z,r,h+6,.89,12);
      column(stone[1],x,y+h-.4,z,r*.94,.8,1,12);
      for(let i=0;i<14;i++){
        const t=i*Math.PI/7;
        box(stone[i%4],x+Math.cos(t)*r*.8,y+h+.55,z+Math.sin(t)*r*.8,1.1,1.2,1.3,t);
      }
      obstacle(x,z,r+1,y+h+1.4);
    }
    function wall(points,h,width,outer){
      let next=0;
      for(let i=1;i<points.length;i++){
        const [x,z]=points[i-1],[u,v]=points[i],dx=u-x,dz=v-z;
        const length=Math.hypot(dx,dz),angle=Math.atan2(dz,dx);
        if(length<.01)continue;
        const n=Math.ceil(length/5),step=length/n;
        for(let j=0;j<n;j++){
          const t=(j+.5)/n,a=x+dx*t,b=z+dz*t,y=ground(a,b);
          next-=step;
          if(outer&&!clear(a,b,step*.55))continue;
          const top=y+h+(outer?0:(i%3)*.34);
          box(stone[(i+j)%4],a,top-(h+4)/2,b,step+.42,h+4,width,angle);
          box(stone[1],a,top-.25,b,step+.32,.5,width+.24,angle);
          if(step>1.3)box(stone[i%4],a,top+.52,b,step*.53,1.1,width*.76,angle);
          obstacle(a,b,Math.hypot(step,width)*.5+.6,top+1.2);
          if(outer&&next<=0&&clear(a,b,7)){tower(a,b,6.3,h+2);next=108;}
        }
      }
    }
    for(const points of monumentMap.walls)wall(points,8.2,3.6,true);
    for(const {name,points} of data.palaces){
      const hall=name==='Durbar Hall',gate=name==='Balahissar Darwaza';
      if(!hall&&!gate){
        wall([...points,points[0]],name?6.5:3.3,1.6,false);
        continue;
      }
      const [x,z,t,w,d,h]=hall?[-214.6,37.8,.374,36.9,28,16]:[165.3,-110,2.069,19.7,26.3,14];
      const y=ground(x,z);
      for(const s of [-1,1]){
        const count=hall?5:1;
        for(let j=0;j<count;j++){
          const a=(j-(count-1)/2)*w/count,b=s*(d/2-1);
          const px=x+a*Math.cos(t)-b*Math.sin(t),pz=z+a*Math.sin(t)+b*Math.cos(t);
          arch(stone[1],px,y-2,pz,w/count,h+2,2,t,hall?.68:.44);
        }
        const a=s*(w/2-1);
        box(stone[0],x+a*Math.cos(t),y+h/2-3,z+a*Math.sin(t),2,h+6,d,t);
      }
      box(stone[1],x,y+h,z,w+1,1.2,d+1,t);
      for(const a of [-w/2,w/2])for(const b of [-d/2,d/2]){
        const px=x+a*Math.cos(t)-b*Math.sin(t),pz=z+a*Math.sin(t)+b*Math.cos(t);
        column(stone[0],px,y+h/2-1,pz,2.15,h+6,.83,12);
        oval(sand,px,y+h+2,pz,1.8,1.65,1.8);
      }
      obstacle(x,z,Math.hypot(w,d)/2+2,y+h+4);
    }
  }
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  if(site==='golconda'){
    // Project courses of granite in metres across the batched walls and bastions.
    material.onBeforeCompile=shader=>{
      const vary='varying vec3 stonePoint; varying vec3 stoneNormal;\n';
      shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        stonePoint=position;
        stoneNormal=normal;
      `);
      shader.fragmentShader=vary+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 axis=abs(stoneNormal);
        vec2 face=axis.y>.72?stonePoint.xz:vec2(axis.x>axis.z?stonePoint.z:stonePoint.x,stonePoint.y);
        float row=floor(face.y*2.25);
        vec2 cell=vec2(face.x*1.13+fract(sin(row*12.7)*451.2),face.y*2.25);
        float tint=fract(sin(dot(floor(cell),vec2(18.32,57.9)))*1287.6);
        vec2 joint=abs(fract(cell)-.5);
        float mortar=smoothstep(.43,.49,max(joint.x,joint.y));
        float nearWall=1.-smoothstep(65.,155.,distance(cameraPosition,stonePoint));
        diffuseColor.rgb*=mix(1.,.79+.36*tint-.32*mortar,nearWall);
      `);
    };
  }
  for(const {vertices,tints,indices} of tiles.values()){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,material);mesh.name=site+' landmark';scene.add(mesh);
  }
  return (x,z)=>{
    let top=site==='sagar'&&onBuddhaIsland(x,z)?14.5:-Infinity;
    for(const [a,b,r,h] of obstacles.get(tile(x,z,32))||[])
      if((a-x)**2+(b-z)**2<=r)top=Math.max(top,h);
    return top;
  };
}
