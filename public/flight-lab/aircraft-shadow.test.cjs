const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const env=vm.createContext({});
for(const file of ['city-map','aircraft-view']){
  vm.runInContext(fs.readFileSync(require.resolve('./'+file+'.js'),'utf8'),env);
}
const flat={tiles:new Map([['0_0',{}]]),ground:()=>10,clearance:()=>10};
test('aircraft shadow follows the same sun as the buildings over flat and sloped terrain',()=>{
  const point=env.aircraftShadowPoint(flat,0,20,0);
  assert.equal(point.x,5.4);
  assert.equal(point.z,2.6);
  const ground=x=>10+x*.1;
  const slope=env.aircraftShadowPoint({...flat,ground,clearance:ground},0,20,0);
  assert.ok(slope.x<point.x);
  assert.ok(Math.abs(slope.x-(20-slope.y)*.54)<.002);
});
test('no floating shadow on obstacles, unloaded neighbours or at high altitude',()=>{
  assert.equal(env.aircraftShadowPoint({...flat,clearance:()=>22},0,20,0),null);
  assert.equal(env.aircraftShadowPoint(flat,1249,20,0),null);
  assert.equal(env.aircraftShadowPoint(flat,0,35,0),null);
});
