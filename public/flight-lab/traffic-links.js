/* Connect mapped vehicle ways at their endpoints without changing their internal edges. */
(function(root){
  'use strict';

  function linkTrafficEdges(ends){
    const cells=new Map(), endpoints=[];
    const cell=3, key=(x,z)=>x+','+z;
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
    for(const a of endpoints){
      if(!a.leave)continue;
      const ix=Math.floor(a.x/cell),iz=Math.floor(a.z/cell);
      let best=null,bestScore=Infinity;
      for(let x=ix-1;x<=ix+1;x++)for(let z=iz-1;z<=iz+1;z++){
        for(const b of cells.get(key(x,z))||[]){
          if(a===b || a.edge===b.edge || !b.enter || (a.item===b.item && a.first===b.first))continue;
          const distance=Math.hypot(a.x-b.x,a.z-b.z);
          // Clipping rounds boundary coordinates independently in adjacent tiles.
          const seam=a.item.road.tileKey!==b.item.road.tileKey;
          if(distance>(seam?2.8:.35))continue;
          const height=Math.abs(a.y-b.y);
          if(height>1.5)continue;
          const straight=-(a.dx*b.dx+a.dz*b.dz);
          if(straight<.82)continue;
          const ar=a.item.road,br=b.item.road;
          const aw=a.edge.width,bw=b.edge.width;
          if(Math.min(aw,bw)<2.8 || Math.max(aw,bw)>Math.min(aw,bw)*2.5)continue;
          const sameName=!!ar.name&&ar.name===br.name;
          // Separate nearby parallel carriageways and vertically separated roads.
          const lateral=Math.abs((b.x-a.x)*a.dz-(b.z-a.z)*a.dx);
          if(lateral>(seam?1.25:.3))continue;
          if(!!ar.bridge!==!!br.bridge && height>.6)continue;
          const score=(1-straight)*12+distance+height*2+
            Math.abs(Math.log(aw/bw))+(sameName?0:.5);
          if(score<bestScore){best=b;bestScore=score;}
        }
      }
      if(best)a.edge[a.first?'exitPrev':'exitNext']={edge:best.edge,sign:best.sign};
    }
  }

  root.linkTrafficEdges=linkTrafficEdges;
})(typeof globalThis!=='undefined'?globalThis:this);

