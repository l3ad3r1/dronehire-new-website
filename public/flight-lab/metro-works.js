'use strict';
// A simulated roadside utility relocation site on the mapped Darul Shifa corridor.
function createMetroWorks(T,scene,roads,ground){
  const road=roads.find(r=>r.name==='Darul Shifa Road'&&r.width===10&&
    Math.abs(r.points[0][0]-207.7)<.1&&Math.abs(r.points[0][2]+179.5)<.1);
  if(!road)return;
  // A block extends 1.51 m along the road and .83 m sideways. Leave room
  // for both this diagonal and the footpath around each side-road mouth.
  const xs=road.points.map(p=>p[0]),zs=road.points.map(p=>p[2]);
  const minX=Math.min(...xs)-10,maxX=Math.max(...xs)+10;
  const minZ=Math.min(...zs)-10,maxZ=Math.max(...zs)+10;
  const approaches=[];
  for(const r of roads){
    if(r===road||r.bridge)continue;
    const margin=r.width/2+3.2;
    for(let i=1;i<r.points.length;i++){
      const [x,,z]=r.points[i-1],[u,,v]=r.points[i];
      if(Math.max(x,u)<minX-margin||Math.min(x,u)>maxX+margin||
        Math.max(z,v)<minZ-margin||Math.min(z,v)>maxZ+margin)continue;
      const dx=u-x,dz=v-z;
      approaches.push({x,z,dx,dz,length2:dx*dx+dz*dz||1,margin});
    }
  }
  function blocksAccess(a,b){
    return approaches.some(({x,z,dx,dz,length2,margin})=>{
      const t=Math.max(0,Math.min(1,((a-x)*dx+(b-z)*dz)/length2));
      return (a-x-dx*t)**2+(b-z-dz*t)**2<margin**2;
    });
  }
  // Keep the outer metre of pavement open for a continuous walking route.
  road.works={footOffset:6.02};
  const pieces=[],pipes=[],pose=new T.Object3D(),boards=[];
  let distance=0,lastBlock=-Infinity,lastBoard=-Infinity;
  for(let j=1;j<road.points.length;j++){
    const [x,,z]=road.points[j-1],[u,,v]=road.points[j];
    const len=Math.hypot(u-x,v-z),yaw=Math.atan2(u-x,v-z);
    for(let n=Math.ceil(distance/3);n*3<distance+len;n++){
      if(n<5||n>76)continue;
      const t=(n*3-distance)/len;
      const a=x+(u-x)*t,b=z+(v-z)*t;
      if(blocksAccess(a+Math.cos(yaw)*4.64,b-Math.sin(yaw)*4.64))continue;
      function add(offset,y,w,h,d,color,list=pieces){
        const px=a+Math.cos(yaw)*offset,pz=b-Math.sin(yaw)*offset;
        list.push([px,ground(px,pz)+y,pz,yaw,w,h,d,color]);
      }
      add(4.64,.085,1.32,.13,3.02,0x96673d);
      add(4.02,.51,.28,.91,2.92,n%2?0xe35c16:0xe7e4d4);
      add(4.02,.76,.31,.13,2.94,n%2?0xfff1d0:0xd34f12);
      add(4.02,.16,.47,.28,2.96,0x404447);
      if(n!==lastBlock+1||n-lastBoard>=19){
        lastBoard=n;
        add(4.62,1.16,.09,2.2,.09,0x454849);
        add(4.62,2.02,1.38,.84,.08,0,boards);
      }else if(n%10<6){
        add(4.86,.47,.31,.31,2.94,0x48545a,pipes);
        add(4.86,.47,.35,.35,.19,0xa4a9a6,pipes);
      }else{
        add(4.75,.28,.94,.22,2.75,0x352b23);
        for(const offset of [4.48,5.12])add(offset,.47,.09,.32,2.86,0xbd9156);
      }
      lastBlock=n;
    }
    distance+=len;
  }
  function batch(items,geo,material){
    if(!items.length)return;
    const mesh=new T.InstancedMesh(geo,material,items.length);
    items.forEach(([x,y,z,yaw,w,h,d,color],i)=>{
      pose.position.set(x,y,z);pose.rotation.set(0,yaw,0);pose.scale.set(w,h,d);
      pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
      if(color)mesh.setColorAt(i,new T.Color(color).convertSRGBToLinear());
    });
    scene.add(mesh);
  }
  const steel=new T.MeshLambertMaterial();
  batch(pieces,new T.BoxGeometry(),steel);
  batch(pipes,new T.CylinderGeometry(1,1,1,12).rotateX(Math.PI/2),steel);
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=128;
  const c=canvas.getContext('2d');
  c.fillStyle='#ffbc28';c.fillRect(0,0,256,128);
  c.fillStyle='#10263b';c.fillRect(4,4,248,120);
  c.textAlign='center';c.fillStyle='#ffbc28';c.font='bold 28px Arial';
  c.fillText('METRO WORKS',128,46);
  c.fillStyle='#ffffff';c.font='bold 20px Arial';c.fillText('UTILITY DIVERSION',128,79);
  c.fillText('SLOW DOWN',128,108);
  const map=new T.CanvasTexture(canvas);map.encoding=T.sRGBEncoding;
  batch(boards,new T.BoxGeometry(),new T.MeshBasicMaterial({map}));
  return (x,z)=>boards.reduce((h,[u,y,v])=>Math.hypot(x-u,z-v)<1?Math.max(h,y+.45):h,-Infinity);
}
