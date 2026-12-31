/* Static afternoon shadows, painted once onto the district terrain texture. */
function paintCityShadows(ctx,buildings,tracks,lowPower,ground) {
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
  // Metro decks are four metres wide and at least 8.5 m above ground.
  // Sample long segments so changes in the terrain affect the projection.
  for(const line of tracks)for(let i=1;i<line.length;i++){
    const [ax,az]=line[i-1],[bx,bz]=line[i];
    const length=Math.hypot(bx-ax,bz-az);
    if(!length)continue;
    const nx=-(bz-az)/length*2,nz=(bx-ax)/length*2;
    const count=Math.ceil(length/10);
    for(let j=0;j<count;j++){
      const x=ax+(bx-ax)*j/count,z=az+(bz-az)*j/count;
      const u=ax+(bx-ax)*(j+1)/count,v=az+(bz-az)*(j+1)/count;
      const projectDeck=(px,pz)=>{
        const deck=ground(px,pz)+8.5;
        let h=8.5;
        for(let k=0;k<2;k++)
          h=Math.max(0,deck-ground(px+h*.54,pz+h*.26));
        return [px+h*.54,pz+h*.26];
      };
      const [sx,sz]=projectDeck(x,z),[tx,tz]=projectDeck(u,v);
      // The deck is elevated, so its shadow starts at the projected deck.
      polygon(cast,[[sx-nx,sz-nz],[tx-nx,tz-nz],
        [tx+nx,tz+nz],[sx+nx,sz+nz]]);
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
