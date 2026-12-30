/* Deterministic lane speeds, car following and junction phases for Flight Lab. */
(function(root) {
  'use strict';
  const major = kind => /^(motorway|trunk|primary|secondary|tertiary)/.test(kind || '');
  const rank = kind => /^(motorway|trunk)/.test(kind || '') ? 3 :
    /^(primary|secondary)/.test(kind || '') ? 2 : 1;
  function laneProfile(road, peak, direction=1, laneIndex=0) {
    const kind=road.kind, arterial=major(kind), highway=/^(motorway|trunk)/.test(kind || '');
    const speed=road.works ? (peak ? 2.6 : 3.2) : arterial ?
      (peak ? (highway ? 6.2 : 5.5) : (highway ? 13 : 10)) :
      (peak ? 4.1 : 6.2);
    const headway=road.works ? 2.1 : arterial ? (peak ? 1.35 : 2.15) : (peak ? 2.1 : 2.8);
    const cruise=speed + Math.min(laneIndex,2)*.35;
    // Density is vehicles per kilometre, using a five-metre vehicle.
    return {speed:cruise, headway, density:1000/(5+cruise*headway),
      acceleration:2.2, braking:5};
  }
  function stoppingDistance(speed, braking=5) {
    const v=Math.max(0,speed);
    return v*.55+v*v/(2*braking);
  }
  function queueSpeed(speed, clearance, profile, dt) {
    const b=profile.braking, reaction=.55;
    // Invert the stopping-distance equation for the available bumper gap.
    const safe=Number.isFinite(clearance) ?
      Math.max(0,Math.sqrt((b*reaction)**2+2*b*Math.max(0,clearance))-b*reaction) : Infinity;
    const target=Math.min(profile.speed,safe);
    return target<speed ? Math.max(target,speed-b*dt) : Math.min(target,speed+profile.acceleration*dt);
  }
  function hash(value) {
    let h=2166136261;
    for(const c of String(value))h=Math.imul(h^c.charCodeAt(0),16777619);
    return h>>>0;
  }
  function createSignalPlan(approaches,nodeKey) {
    if(approaches.length<2 || !approaches.some(a=>major(a.kind)))return null;
    const groups=[], ids=new Map();
    for(const a of approaches) {
      const len=Math.hypot(a.dx,a.dz);
      if(!len)continue;
      const dx=a.dx/len,dz=a.dz/len;
      let index=groups.findIndex(g=>Math.abs(g.dx*dx+g.dz*dz)>.82);
      if(index<0){index=groups.length;groups.push({dx,dz,weight:0});}
      groups[index].weight=Math.max(groups[index].weight,rank(a.kind));
      ids.set(a.id,index);
    }
    if(groups.length<2)return null;
    const cycle=Math.max(64,groups.length*12);
    const available=cycle-4*groups.length;
    const weight=groups.reduce((sum,g)=>sum+g.weight,0);
    let cursor=0;
    const phases=groups.map(g=>{
      const green=available*g.weight/weight;
      const phase={start:cursor,green,end:cursor+green+4};
      cursor=phase.end;
      return phase;
    });
    return {cycle,offset:hash(nodeKey)%Math.floor(cycle),phases,ids};
  }
  function signalState(plan,id,time) {
    if(!plan || !plan.ids.has(id))return 'green';
    const phase=plan.phases[plan.ids.get(id)];
    const t=((time+plan.offset)%plan.cycle+plan.cycle)%plan.cycle;
    if(t>=phase.start && t<phase.start+phase.green)return 'green';
    if(t>=phase.start+phase.green && t<phase.start+phase.green+3)return 'amber';
    return 'red';
  }
  // Roads contain points in local metres. Edges are linked within each road
  // and have x, y, z, ux, uz, grade, span, s and length fields.
  function planNetwork(ends) {
    const nodes=new Map();
    function add(road,edge,sign,x,y,z,incoming) {
      const key=Math.round(x*2)+','+Math.round(z*2);
      if(!nodes.has(key))nodes.set(key,[]);
      const layers=nodes.get(key);
      let node=layers.find(n=>Math.abs(n.y-y)<1.5);
      if(!node){node={y,arms:[]};layers.push(node);}
      node.arms.push({edge,sign,road,incoming,dx:edge.ux*sign,dz:edge.uz*sign});
    }
    for(const {road,first,last} of ends) {
      if(!first||!last)continue;
      const substantial=/^(trunk|primary|secondary|tertiary)$/.test(road.kind || '');
      const one=[true,1,'yes','1',-1,'-1'].includes(road.oneway);
      const direction=Number(road.oneway)===-1?-1:1;
      for(let e=first;e;e=e.next) {
        if(e.flowSignals)delete e.flowSignals;
        if(substantial) {
          const start=e.s===0, end=e.s+e.span>=e.length-1e-6;
          if(start)add(road,e,-1,e.x,e.y,e.z,!one || direction<0);
          if(end)add(road,e,1,e.x+e.ux*e.span,e.y+e.grade*e.span,e.z+e.uz*e.span,!one || direction>0);
        }
        if(e===last)break;
      }
    }
    for(const [key,layers] of nodes) for(const node of layers) {
      const arms=node.arms;
      if(new Set(arms.map(a=>a.road)).size<2)continue;
      const physical=[];
      for(const a of arms) {
        const dx=-a.dx,dz=-a.dz;
        if(!physical.some(p=>p.dx*dx+p.dz*dz>.94))physical.push({dx,dz});
      }
      if(physical.length<3)continue;
      const incoming=arms.filter(a=>a.incoming);
      const plan=createSignalPlan(incoming.map((a,id)=>({id,dx:a.dx,dz:a.dz,kind:a.road.kind})),key+','+node.y.toFixed(1));
      if(!plan)continue;
      incoming.forEach((arm,id)=>{
        // Store the distance to the stop line at each upstream edge entrance.
        const setback=Math.max(5, ...arms.filter(a=>a.road!==arm.road).map(a=>(a.road.width||0)/2+2));
        let edge=arm.edge, distance=-setback;
        while(edge && distance<90) {
          distance+=edge.span;
          if(!edge.flowSignals)edge.flowSignals={};
          const sign=arm.sign;
          (edge.flowSignals[sign]??=[]).push({plan,id,distance});
          edge=sign>0?edge.prev:edge.next;
        }
      });
    }
  }
  // Distance from the vehicle centre to the nearest closed stop line.
  // Once its centre passes the line the vehicle is allowed to clear.
  function signalDistance(edge,sign,t,time) {
    let nearest=Infinity;
    for(const signal of edge.flowSignals?.[sign] || []) {
      const d=signal.distance-(sign>0?t:edge.span-t);
      if(d>=0 && signalState(signal.plan,signal.id,time)!=='green')nearest=Math.min(nearest,d);
    }
    return nearest;
  }
  root.TrafficFlow={laneProfile,stoppingDistance,queueSpeed,createSignalPlan,signalState,planNetwork,signalDistance};
})(typeof globalThis!=='undefined'?globalThis:this);
