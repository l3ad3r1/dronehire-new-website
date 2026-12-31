const test=require('node:test');
const assert=require('node:assert/strict');
const {paintCityShadows}=require('./city-shadows.js');

class TestPath {
  constructor(){this.rings=[];}
  moveTo(x,z){this.rings.push([[x,z]]);}
  lineTo(x,z){this.rings.at(-1).push([x,z]);}
  closePath(){}
}
global.Path2D=TestPath;
function context(){
  return {fills:[],strokes:[],save(){},restore(){},
    fill(p){this.fills.push({path:p,blur:this.shadowBlur||0});},
    stroke(p){this.strokes.push(p);}};
}
const square=[[0,0],[10,0],[10,10],[0,10]];
function signedArea(ring){
  return ring.reduce((s,[x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length];
    return s+x*v-z*u;
  },0)/2;
}
test('mapped footprints and their directional projections share one fill',()=>{
  const ctx=context();
  paintCityShadows(ctx,[{points:square,height:10},{points:square.slice().reverse(),height:20}],[],false,()=>0);
  assert.equal(ctx.fills.length,1);
  assert.equal(ctx.strokes.length,1);
  assert.ok(ctx.fills[0].blur>0);
  const rings=ctx.fills[0].path.rings;
  assert.ok(rings.some(r=>r.some(([x,z])=>Math.abs(x-5.4)<1e-6&&Math.abs(z-2.6)<1e-6)));
  assert.ok(rings.every(r=>signedArea(r)>=-1e-8));
  assert.equal(ctx.strokes[0].rings.length,2);
});
test('metro shadow follows elevated mapped tracks and terrain slope',()=>{
  const flat=context(),slope=context();
  const tracks=[[[0,0],[20,0]]];
  paintCityShadows(flat,[],tracks,true,()=>0);
  paintCityShadows(slope,[],tracks,true,(x,z)=>x*.2);
  assert.equal(flat.fills[0].blur,0);
  const flatRing=flat.fills[0].path.rings[0],slopeRing=slope.fills[0].path.rings[0];
  assert.ok(Math.abs(Math.min(...flatRing.map(p=>p[0]))-8.5*.54)<1e-6);
  assert.ok(Math.min(...slopeRing.map(p=>p[0]))<Math.min(...flatRing.map(p=>p[0])));
  assert.equal(flat.fills[0].path.rings.length,2);
});
test('empty and invalid footprints and duplicate track points are skipped',()=>{
  const ctx=context();
  paintCityShadows(ctx,[{points:[],height:5},{points:square,height:0}],[[[1,1],[1,1]]],true,()=>0);
  assert.equal(ctx.fills[0].path.rings.length,0);
  assert.equal(ctx.strokes[0].rings.length,0);
});
