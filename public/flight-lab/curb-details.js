'use strict';
// Inferred stops on mapped routes. No stop names or real service schedules are implied.
function createCurbDetails(T,scene,roads,ground,cover,extent,obstacles,junctions){
  const stops=[],drains=[],nearby=new Map();
  // District road samples are at most ten metres apart. Index adjacent ways
  // once to keep the furniture away from side streets and median islands.
  for(const road of roads){
    if(road.bridge)continue;
    for(const [x,,z] of road.points){
      const key=Math.floor(x/32)+Math.floor(z/32)*256;
      if(!nearby.has(key))nearby.set(key,[]);
      nearby.get(key).push({road,x,z});
    }
  }
  function nearWay(road,x,z,margin){
    const k=Math.floor(x/32)+Math.floor(z/32)*256;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      for(const p of nearby.get(k+j*256+i)||[]){
        if(p.road!==road&&(p.x-x)**2+(p.z-z)**2<(p.road.width/2+margin)**2+25)return true;
      }
    }
    return false;
  }
  function stop(road,x,z,dx,dz){
    if(Math.max(Math.abs(x),Math.abs(z))>extent-4)return;
    if(stops.some(s=>(s.x-x)**2+(s.z-z)**2<270**2)||nearWay(road,x,z,6))return;
    const y=ground(x,z);
    for(const a of [-2.5,0,2.5])for(const b of [-1,0,1]){
      const u=x+dx*a-dz*b,v=z+dz*a+dx*b;
      const land=cover(u,v);
      if(!['road','open','scrub'].includes(land)||Math.abs(ground(u,v)-y)>.12)return;
      for(const {bounds:{min,max}} of obstacles.get(Math.floor(u/50)+Math.floor(v/50)*256)||[]){
        if(x+3>=min.x&&x-3<=max.x&&z+3>=min.y&&z-3<=max.y)return;
      }
    }
    stops.push({x,y,z,dx,dz});
  }
  for(const road of roads){
    const {points,kind,width,oneway,bridge,works}=road;
    if(bridge||works||width<5.8||!/^(primary|secondary|tertiary)$/.test(kind))continue;
    const arms=junctions?.get(road)?.arms||[];
    let travel=0,next=24;
    for(let i=1;i<points.length;i++){
      const [x,,z]=points[i-1],[u,,v]=points[i],len=Math.hypot(u-x,v-z);
      if(len<.01)continue;
      const dx=(u-x)/len,dz=(v-z)/len;
      for(;next<travel+len;next+=36){
        if(arms.some(a=>next>=a.start-3&&next<=a.end+3))continue;
        const a=x+dx*(next-travel),b=z+dz*(next-travel);
        for(const side of [1,-1]){
          const px=a+side*dz*(width/2-.65),pz=b-side*dx*(width/2-.65);
          if(!nearWay(road,px,pz,4))drains.push({x:px,y:ground(px,pz),z:pz,dx,dz});
          if(kind==='tertiary'||([true,1,'yes','1',-1,'-1'].includes(oneway)&&side!==(Number(oneway)===-1?-1:1)))continue;
          // The outer left pavement follows the carriageway direction. Leave
          // the first 1.5 m free for foot traffic and the existing lamp posts.
          stop(road,a+side*dz*(width/2+2.55),b-side*dx*(width/2+2.55),side*dx,side*dz);
        }
      }
      travel+=len;
    }
  }

  // One draw per model. Local +z faces the carriageway.
  function batch(name,items,range,parts){
    if(!items.length)return;
    const unit=new T.BoxGeometry(),pos=[],colors=[],index=[];
    for(const [x,y,z,w,h,d,tint] of parts){
      const color=new T.Color(tint).convertSRGBToLinear();
      const offset=pos.length/3;
      for(const i of unit.index.array)index.push(i+offset);
      const p=unit.attributes.position;
      for(let i=0;i<p.count;i++){
        pos.push(x+p.getX(i)*w,y+p.getY(i)*h,z+p.getZ(i)*d);
        colors.push(color.r,color.g,color.b);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial({vertexColors:true}),items.length);
    mesh.name=name;
    mesh.visible=false;
    scene.add(mesh);
    const pose=new T.Object3D();
    return (x,z)=>{
      mesh.count=0;
      for(const s of items){
        if((s.x-x)**2+(s.z-z)**2>range**2)continue;
        pose.position.set(s.x,s.y,s.z);
        pose.rotation.set(0,-Math.atan2(s.dz,s.dx),0);
        if(items===drains){
          const y=ground(s.x+s.dx,s.z+s.dz),v=ground(s.x-s.dz,s.z+s.dx);
          pose.rotation.set(-Math.atan(v-s.y),pose.rotation.y,Math.atan(y-s.y),'YXZ');
        }
        pose.updateMatrix();
        mesh.setMatrixAt(mesh.count++,pose.matrix);
      }
      mesh.visible=mesh.count>0;
      if(mesh.visible){
        mesh.instanceMatrix.updateRange.count=mesh.count*16;
        mesh.instanceMatrix.needsUpdate=true;
      }
    };
  }
  const steel=0x415358,blue=0x11657c,white=0xf0f0db;
  const shelter=[
    [0,-.02,0,5,.32,2,0xb6ab98],[0,2.71,0,5,.14,2,steel],
    [0,2.56,.94,5,.26,.12,blue],[0,2.43,.94,5,.045,.13,0xffb834],
    [0,1.45,-.81,4.4,1.9,.08,0x759693],[0,1.12,-.74,4.4,.08,.06,white],
    [0,.6,-.35,3,.11,.53,0xb37b4a],[0,.94,-.58,3,.3,.08,0x976036],
    [1.76,1.65,-.7,.62,1.15,.09,white],[1.76,2.12,-.64,.6,.15,.04,blue],
    [-1.95,2.09,.92,.5,.56,.08,blue],[-1.95,2.1,.97,.34,.36,.04,white],
    [-1.95,2.14,1,.28,.15,.03,blue]
  ];
  for(const side of [-1,1]){
    shelter.push([side*2.2,1.37,-.73,.12,2.58,.12,steel],[side*2.2,1.37,.73,.12,2.58,.12,steel],
      [side*1.24,.35,-.35,.09,.46,.46,steel],[-1.95+side*.11,1.92,.97,.06,.1,.04,white]);
  }
  for(let i=0;i<5;i++)shelter.push([1.76,1.9-i*.14,-.64,.46,.036,.04,i%2?steel:blue]);
  const grate=[[0,.026,0,.86,.035,.4,0x1c2021]];
  for(let i=-4;i<=4;i++)grate.push([i*.095,.05,0,.047,.018,.38,0x656769]);
  const shelters=batch('Bus shelters',stops,330,shelter);
  const grates=batch('Storm drains',drains,115,grate);
  let lastX=Infinity,lastZ=Infinity;
  return {
    clearance(x,z){
      for(const s of stops){
        const a=x-s.x,b=z-s.z;
        if(Math.abs(a*s.dx+b*s.dz)<=2.55&&Math.abs(b*s.dx-a*s.dz)<=1.05)return s.y+2.78;
      }
      return -Infinity;
    },
    update(x,z){
      if((x-lastX)**2+(z-lastZ)**2<12**2)return;
      lastX=x;lastZ=z;
      shelters?.(x,z);grates?.(x,z);
    }
  };
}
