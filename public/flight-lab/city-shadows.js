/* Static afternoon shadows, painted once onto the district terrain texture. */
function paintCityShadows(ctx,buildings,decks,lowPower,ground,roads=[]) {
  const cast=new Path2D(), contact=new Path2D();
  // Consistent winding makes overlapping subpaths a single fill.
  function polygon(path,points) {
    if(points.length<3)return;
    let area=0;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      area+=a[0]*b[1]-a[1]*b[0];
    }
    const ring=area<0?points.slice().reverse():points;
    path.moveTo(...ring[0]);
    for(let i=1;i<ring.length;i++)path.lineTo(...ring[i]);
    path.closePath();
  }
  function project(points,height) {
    const dx=height*.54,dz=height*.26;
    polygon(cast,points);
    polygon(cast,points.map(([x,z])=>[x+dx,z+dz]));
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i],[u,v]=points[(i+1)%points.length];
      polygon(cast,[[x,z],[u,v],[u+dx,v+dz],[x+dx,z+dz]]);
    }
  }
  for(const b of buildings) {
    if(b.points.length<3||!(b.height>0))continue;
    project(b.points,b.height);
    polygon(contact,b.points);
  }
  // Intersect rays from the actual deck edges with the terrain.
  function projectEdge(x,y,z) {
    let h=Math.max(0,y-ground(x,z));
    for(let k=0;k<4;k++) h=Math.max(0,y-ground(x+h*.54,z+h*.26));
    return [x+h*.54,z+h*.26];
  }
  function edges(p,nx,nz,half) {
    return [-1,1].map(s=>projectEdge(p.x+s*nx*half,p.y,p.z+s*nz*half));
  }
  function deckQuad(a,b) { polygon(cast,[a[0],b[0],b[1],a[1]]); }
  for(const samples of decks) {
    let previous;
    for(const p of samples) {
      const edge=edges(p,p.nx,p.nz,2);
      if(previous) deckQuad(previous,edge);
      previous=edge;
    }
  }
  for(const road of roads) {
    // The lake shader supplies the Durgam bridge shadow on the water.
    if(!road.bridge||road.name==='Durgam Cheruvu Bridge') continue;
    for(let i=1;i<road.points.length;i++) {
      const [x,y,z]=road.points[i-1],[u,v,w]=road.points[i];
      const length=Math.hypot(u-x,w-z);
      if(length<.01) continue;
      const nx=-(w-z)/length,nz=(u-x)/length,half=road.width/2+1.65;
      deckQuad(edges({x,y,z},nx,nz,half),edges({x:u,y:v,z:w},nx,nz,half));
    }
  }
  ctx.save();
  ctx.fillStyle='rgba(23,34,47,.29)';
  if(!lowPower){
    // Canvas shadow blur is measured in device pixels, independent of the transform.
    ctx.shadowColor='rgba(23,34,47,.20)';
    ctx.shadowBlur=1.5;
    ctx.shadowOffsetX=ctx.shadowOffsetY=0;
  }
  ctx.fill(cast);
  ctx.shadowColor='transparent';
  ctx.shadowBlur=0;
  // A single outline stroke prevents stacked opacity at neighbouring footprints.
  ctx.strokeStyle='rgba(23,34,47,.19)';
  ctx.lineWidth=lowPower?1.2:1.6;
  ctx.stroke(contact);
  ctx.restore();
}
if(typeof module!=='undefined')module.exports={paintCityShadows};
