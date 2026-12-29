const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(require.resolve('./street-life.js'),'utf8'),ctx);
const vehicle=(x,z,yaw=0,halfLength=2.3,halfWidth=1.08)=>({x,z,yaw,halfLength,halfWidth});
test('adjacent lanes and separated vehicles remain visible',()=>{
  assert.equal(ctx.vehiclesOverlap(vehicle(0,0),vehicle(3.2,0)),false);
  assert.equal(ctx.vehiclesOverlap(vehicle(0,0),vehicle(0,6)),false);
});
test('crossing cars and long buses reserve their full footprints',()=>{
  assert.equal(ctx.vehiclesOverlap(vehicle(0,0),vehicle(0,0,Math.PI/2)),true);
  assert.equal(ctx.vehiclesOverlap(vehicle(0,0,0,4.9,1.38),vehicle(0,5.5)),true);
  assert.equal(ctx.vehiclesOverlap(vehicle(0,0,0,4.9,1.38),vehicle(3.5,0,Math.PI/2)),true);
});

