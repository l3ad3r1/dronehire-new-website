const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(require.resolve('./traffic-links.js'),'utf8'),ctx);

// Build the same endpoint geometry and permitted vehicle directions as street life.
function way(points,{tileKey='0_0',oneway=0,width=6,name='',bridge=false,kind='residential'}={}){
  const sign=Number(oneway)===-1?-1:1;
  const lanes=(oneway?[sign]:[-1,1]).map(sign=>({sign,foot:false}));
  const edges=[];
  for(let i=1;i<points.length;i++){
    const [x,y,z]=points[i-1], [bx,by,bz]=points[i];
    const span=Math.hypot(bx-x,bz-z);
    if(span<.2)continue;
    edges.push({x,y,z,ux:(bx-x)/span,uz:(bz-z)/span,grade:(by-y)/span,span,lanes,width});
  }
  return {first:edges[0],last:edges.at(-1),road:{points,tileKey,name,bridge,kind}};
}
function line(a,b,options){return way([a,b],options);}
const p=(x,z=0,y=0)=>[x,y,z];

test('links compatible ends in both directions and clears links on refresh',()=>{
  const a=line(p(0),p(10)),b=line(p(10),p(20));
  ctx.linkTrafficEdges([a,b]);
  assert.equal(a.last.exitNext.edge,b.first);
  assert.equal(a.last.exitNext.sign,1);
  assert.equal(b.first.exitPrev.edge,a.last);
  assert.equal(b.first.exitPrev.sign,-1);
  assert.equal(a.last.next,undefined);
  assert.equal(b.first.prev,undefined);
  ctx.linkTrafficEdges([a]);
  assert.equal(a.last.exitNext,undefined);
});

test('respects reversed one-way ways and excludes incompatible directions',()=>{
  const a=line(p(0),p(10),{oneway:1});
  const b=line(p(20),p(10),{oneway:-1});
  ctx.linkTrafficEdges([a,b]);
  assert.equal(a.last.exitNext.edge,b.last);
  assert.equal(a.last.exitNext.sign,-1);
  assert.equal(b.last.exitNext,undefined);
  const wrong=line(p(20),p(10),{oneway:1});
  ctx.linkTrafficEdges([a,wrong]);
  assert.equal(a.last.exitNext,undefined);
});

test('rejects crossings, different elevations, parallel roads and excessive width changes',()=>{
  const a=line(p(0),p(10));
  for(const b of [
    line(p(10),p(10,20)),
    line(p(10,0,5),p(20,0,5)),
    line(p(10,2),p(20,2),{tileKey:'1_0'}),
    line(p(10),p(20),{width:18})
  ]){
    ctx.linkTrafficEdges([a,b]);
    assert.equal(a.last.exitNext,undefined);
  }
});

test('selects the straightest continuation at a mapped junction',()=>{
  const a=line(p(0),p(10)),straight=line(p(10),p(20)),bend=line(p(10),p(20,4));
  ctx.linkTrafficEdges([a,bend,straight]);
  assert.equal(a.last.exitNext.edge,straight.first);
});

test('connects actual clipped Hyderabad roads across the 0_0 / 1_0 boundary',()=>{
  const roads=[];
  for(const [tx,tz] of [[0,0],[1,0]]){
    const tile=require('./map/'+tx+'_'+tz+'.json');
    for(const [kind,width,oneway,bridge,name,points] of tile.roads){
      if(!/^(primary|secondary|trunk|motorway|tertiary|residential|unclassified|service|road)/.test(kind)||width<2.8)continue;
      const pts=points.map(([x,z])=>[x+tx*2500,0,z+tz*2500]);
      const w=way(pts,{tileKey:tx+'_'+tz,oneway,width,name,bridge});
      if(w.first)roads.push(w);
    }
  }
  ctx.linkTrafficEdges(roads);
  let seams=0;
  const owners=new Map();
  for(const w of roads){owners.set(w.first,w.road.tileKey);owners.set(w.last,w.road.tileKey);}
  for(const w of roads)for(const link of [w.first.exitPrev,w.last.exitNext]){
    if(link&&owners.get(link.edge)!==w.road.tileKey)seams++;
  }
  assert.ok(seams>50,'expected many mapped seam links, got '+seams);
});

test('connects a real bend at the 3_3 / 3_4 tile border',()=>{
  const roads=[];
  for(const tz of [3,4]){
    const tile=require('./map/3_'+tz+'.json');
    for(const [kind,width,oneway,bridge,name,points] of tile.roads){
      const pts=points.map(([x,z])=>[x+7500,0,z+tz*2500]);
      const atBorder=([x,,z])=>Math.hypot(x-7536.2,z-8750)<.05;
      if(!atBorder(pts[0])&&!atBorder(pts.at(-1)))continue;
      roads.push(way(pts,{kind,width,oneway,name,bridge,tileKey:'3_'+tz}));
    }
  }
  assert.equal(roads.length,2);
  const [a,b]=roads;
  ctx.linkTrafficEdges(roads);
  assert.equal(a.last.exitNext.edge,b.first);
  assert.equal(b.first.exitPrev.edge,a.last);
});

test('matches a border bend with changed width and preserves one-way travel',()=>{
  const a=line(p(1200),p(1250),{oneway:1,width:7,name:'Main'});
  const b=line(p(1250),p(1260,20),{tileKey:'1_0',oneway:1,width:14,name:'MAIN'});
  ctx.linkTrafficEdges([a,b]);
  assert.equal(a.last.exitNext.edge,b.first);
  assert.equal(b.first.exitPrev,undefined);
  const wrong=line(p(1250),p(1260,20),{tileKey:'1_0',oneway:-1,width:14,name:'Main'});
  ctx.linkTrafficEdges([a,wrong]);
  assert.equal(a.last.exitNext,undefined);
});

test('does not infer a bend from nearby parallel, elevated or ambiguous roads',()=>{
  const a=line(p(1200),p(1250),{name:'Main'});
  const options={tileKey:'1_0',name:'Main'};
  for(const b of [
    line(p(1250,1),p(1260,21),options),
    line(p(1250,0,4),p(1260,20,4),options),
    line(p(1250),p(1260,20),{...options,bridge:true}),
    line(p(1250),p(1260,20),{...options,name:'Other'}),
    line(p(1250),p(1260,20),{...options,name:'Other',kind:'service'}),
    line(p(1200),p(1250),{...options})
  ]){
    ctx.linkTrafficEdges([a,b]);
    assert.equal(a.last.exitNext,undefined);
  }
  const b=line(p(1250),p(1260,20),options);
  const duplicate=line(p(1250),p(1260,20),options);
  ctx.linkTrafficEdges([a,b,duplicate]);
  assert.equal(a.last.exitNext,undefined);
});
