'use strict';
// Road points are tile-local [east, elevation, south]. Stay on the shoulder.
function streetCamera(tiles,x,z,heading){
  let nearest=Infinity,match;
  for(const {world,cx,cz} of tiles.values()){
    const u=x-cx,v=z-cz;
    for(const road of world.roads){
      if(road.bridge||road.width<3)continue;
      const p=road.points;
      for(let i=1;i<p.length;i++){
        const [a,,b]=p[i-1],dx=p[i][0]-a,dz=p[i][2]-b;
        const length=Math.hypot(dx,dz);
        if(!length)continue;
        const t=Math.max(0,Math.min(1,((u-a)*dx+(v-b)*dz)/(length*length)));
        const distance=(u-a-t*dx)**2+(v-b-t*dz)**2;
        if(distance>=nearest)continue;
        nearest=distance;
        match={road,cx,cz,i,t,dx,dz};
      }
    }
  }
  if(!match)return null;
  const {road,cx,cz,i,t,dx,dz}=match;
  const direction=dx*Math.sin(heading)-dz*Math.cos(heading)>=0?1:-1;
  const path=road.points, lengths=[0];
  for(let j=1;j<path.length;j++){
    lengths.push(lengths[j-1]+Math.hypot(path[j][0]-path[j-1][0],path[j][2]-path[j-1][2]));
  }
  let distance=lengths[i-1]+t*(lengths[i]-lengths[i-1]);
  const camera={name:road.name||'Hyderabad',yaw:Math.atan2(direction*dx,-direction*dz),pitch:.06,step};
  function step(metres){
    distance=Math.max(0,Math.min(lengths.at(-1),distance+direction*metres));
    let j=1;
    while(j<lengths.length-1&&lengths[j]<=distance)j++;
    const [a,h,b]=path[j-1],[c,k,d]=path[j];
    const len=lengths[j]-lengths[j-1]||1;
    const offset=direction>0&&road.works ? road.works.footOffset : road.width/2+.25;
    const f=(distance-lengths[j-1])/len, side=direction*offset/len;
    camera.x=cx+a+(c-a)*f+(d-b)*side;
    camera.z=cz+b+(d-b)*f-(c-a)*side;
    camera.y=h+(k-h)*f+1.65;
    camera.back=direction>0?distance>0:distance<lengths.at(-1);
    camera.next=direction>0?distance<lengths.at(-1):distance>0;
  }
  step(0);
  return camera;
}
