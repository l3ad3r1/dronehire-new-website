/* Connect mapped vehicle ways at their endpoints without changing their internal edges. */
(function(root){
  'use strict';

  function linkTrafficEdges(ends){
    const cells=new Map(), endpoints=[];
    const cell=3, key=(x,z)=>x+','+z;
    const nameOf=road=>(road.name||'').trim().toLowerCase();
    function borderBend(a,b,distance,straight){
      // Only relax the tangent test at a shared tile border. A nearby parallel
      // carriageway has a different crossing point even when its name agrees.
      const parse=key=>/^(-?\d+)_(-?\d+)$/.exec(key||'');
      const ak=parse(a.item.road.tileKey),bk=parse(b.item.road.tileKey);
      if(!ak||!bk||distance>.35||straight<.35)return false;
      const ax=+ak[1],az=+ak[2],bx=+bk[1],bz=+bk[2];
      const vx=bx-ax,vz=bz-az;
      if(Math.abs(vx)+Math.abs(vz)!==1)return false;
      const border=(vx?(ax+vx*.5):(az+vz*.5))*2500;
      const ap=vx?a.x:a.z,bp=vx?b.x:b.z;
      const inwardA=-(a.dx*vx+a.dz*vz),inwardB=b.dx*vx+b.dz*vz;
      return Math.abs(ap-border)<=.35&&Math.abs(bp-border)<=.35&&
        inwardA>.1&&inwardB>.1;
    }
    function endpoint(item,first){
      const edge=first?item.first:item.last;
      if(!edge)return;
      // The inward tangent points into the way at either end.
      const sign=first?1:-1;
      const x=edge.x+(first?0:edge.ux*edge.span);
      const z=edge.z+(first?0:edge.uz*edge.span);
      const y=edge.y+(first?0:edge.grade*edge.span);
      const lanes=edge.lanes||[];
      const allows=s=>lanes.some(l=>!l.foot&&l.sign===s);
      const e={item,edge,first,sign,x,y,z,dx:edge.ux*sign,dz:edge.uz*sign,
        enter:allows(sign),leave:allows(-sign)};
      endpoints.push(e);
      const k=key(Math.floor(x/cell),Math.floor(z/cell));
      if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push(e);
    }
    for(const item of ends){
      if(item.first)delete item.first.exitPrev;
      if(item.last)delete item.last.exitNext;
      endpoint(item,true);
      endpoint(item,false);
    }
    const choices=new Map(),closest=new Map();
    for(const a of endpoints){
      const ix=Math.floor(a.x/cell),iz=Math.floor(a.z/cell);
      let best=null,bestScore=Infinity;
      for(let x=ix-1;x<=ix+1;x++)for(let z=iz-1;z<=iz+1;z++){
        for(const b of cells.get(key(x,z))||[]){
          if(a===b || a.edge===b.edge || !(a.leave&&b.enter||a.enter&&b.leave))continue;
          const distance=Math.hypot(a.x-b.x,a.z-b.z);
          // Clipping rounds boundary coordinates independently in adjacent tiles.
          const seam=a.item.road.tileKey!==b.item.road.tileKey;
          if(distance>(seam?2.8:.35))continue;
          const height=Math.abs(a.y-b.y);
          if(height>1.5)continue;
          const straight=-(a.dx*b.dx+a.dz*b.dz);
          const ar=a.item.road,br=b.item.road;
          const aw=a.edge.width,bw=b.edge.width;
          const sameName=!!nameOf(ar)&&nameOf(ar)===nameOf(br);
          const bend=straight<.82;
          if(bend&&(!seam||!borderBend(a,b,distance,straight)||
            !!ar.bridge!==!!br.bridge||(!sameName&&
              (nameOf(ar)&&nameOf(br)||!ar.kind||ar.kind!==br.kind))))continue;
          if(Math.min(aw,bw)<2.8 || Math.max(aw,bw)>Math.min(aw,bw)*(bend&&sameName?3:2.5))continue;
          // Separate nearby parallel carriageways and vertically separated roads.
          const lateral=Math.abs((b.x-a.x)*a.dz-(b.z-a.z)*a.dx);
          if(lateral>(seam?.5:.3))continue;
          if(!!ar.bridge!==!!br.bridge && height>.6)continue;
          const score=(1-straight)*12+distance+height*2+
            Math.abs(Math.log(aw/bw))+(sameName?0:.5);
          // Track the best geometric partner in both directions, including
          // one-way roads. Ambiguous bends at intersections remain unlinked.
          const match=closest.get(a);
          if(!match||score<match.score){
            closest.set(a,{b,score,second:match?match.score:Infinity});
          }else if(score<match.second)match.second=score;
          if(a.leave&&b.enter&&score<bestScore){best={b,bend,score};bestScore=score;}
        }
      }
      if(best)choices.set(a,best);
    }
    for(const [a,{b,bend}] of choices){
      if(bend){
        const ab=closest.get(a),ba=closest.get(b);
        if(ab.b!==b||ba?.b!==a||ab.second-ab.score<.35||ba.second-ba.score<.35)continue;
      }
      a.edge[a.first?'exitPrev':'exitNext']={edge:b.edge,sign:b.sign};
    }
  }

  root.linkTrafficEdges=linkTrafficEdges;
})(typeof globalThis!=='undefined'?globalThis:this);
