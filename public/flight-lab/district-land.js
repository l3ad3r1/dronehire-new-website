// Bake mapped surfaces into the terrain before roads and building shadows.
function paintDistrictLand(ctx,mask,path,land,areas){
  const bays=[];
  const tints={
    commercial:'#9b999366',retail:'#b6ac9666',industrial:'#82878a77',residential:'#b79d7940',
    garages:'#78767488',railway:'#89776088',construction:'#c49262aa',brownfield:'#94684988',
    golf_course:'#638746ac',wetland:'#537966ad',swimming_pool:'#39a9c0',education:'#bfa97966'
  };
  for(const [kind,,points] of land){
    if(!tints[kind])continue;
    const p=path(points);
    ctx.fillStyle=tints[kind];ctx.fill(p);
    ctx.strokeStyle='#564e3c4d';ctx.lineWidth=1.1;ctx.stroke(p);
    if(kind==='swimming_pool'||kind==='golf_course'){
      mask.fillStyle='rgb(5,0,0)';mask.fill(p);
    }
  }
  const campus=/^(university|college|hospital|school)$/;
  for(const [kind,points] of areas)if(campus.test(kind)){
    const p=path(points);
    ctx.fillStyle='#c5b89d50';ctx.fill(p);
    ctx.strokeStyle='#b3a282';ctx.lineWidth=1.8;ctx.stroke(p);
  }
  for(const [kind,points,frame] of areas){
    if(campus.test(kind))continue;
    const p=path(points);
    mask.fillStyle=kind==='parking'?'rgb(7,0,0)':'rgb(5,0,0)';mask.fill(p);
    const paved=kind==='parking'||kind==='fuel';
    ctx.fillStyle=paved?'#787773':kind==='basketball'?'#ad6747':kind==='tennis'?'#467787':'#63804e';
    ctx.fill(p);
    ctx.save();
    ctx.clip(p);
    const [[x,z],a,,b]=frame;
    const length=([u,v])=>Math.hypot(u-x,v-z);
    const [u,v]=length(a)>length(b)?a:b;
    const w=length([u,v]),h=Math.min(length(a),length(b));
    const [cx,cz]=frame[2];
    ctx.translate((x+cx)/2,(z+cz)/2);
    const angle=Math.atan2(v-z,u-x);
    ctx.rotate(angle);
    ctx.lineWidth=.55;ctx.strokeStyle='#f9f6d7bd';
    if(kind==='parking'){
      for(let row=-h/2+1;row+5<h/2;row+=11){
        ctx.beginPath();
        for(let i=-w/2+1;i<w/2;i+=2.8){
          ctx.moveTo(i,row);ctx.lineTo(i,row+4.8);
          if(i+2.8>w/2)continue;
          const dx=(u-x)/w,dz=(v-z)/w;
          const px=(x+cx)/2+(i+1.4)*dx-(row+2.4)*dz;
          const pz=(z+cz)/2+(i+1.4)*dz+(row+2.4)*dx;
          const seed=Math.abs(Math.round(px*31+pz*17));
          if(seed%11<7)bays.push({x:px,z:pz,yaw:-angle+(seed%2)*Math.PI,paint:(seed>>3)%4});
        }
        ctx.stroke();
      }
    }else if(!paved&&w>6&&h>4){
      const l=w*.45,r=h*.44;
      ctx.strokeRect(-l,-r,l*2,r*2);
      ctx.beginPath();ctx.moveTo(0,-r);ctx.lineTo(0,r);ctx.stroke();
      if(kind==='tennis'||kind==='badminton'){
        ctx.strokeRect(-l*.55,-r*.76,l*1.1,r*1.52);
        ctx.beginPath();ctx.moveTo(-l*.55,0);ctx.lineTo(l*.55,0);ctx.stroke();
      }else if(kind==='soccer'||kind==='basketball'){
        ctx.beginPath();ctx.arc(0,0,r*.26,0,Math.PI*2);ctx.stroke();
        for(const s of [-1,1])ctx.strokeRect(s*l,-r*.5,-s*l*.3,r);
      }
    }
    ctx.restore();
  }
  return bays;
}
