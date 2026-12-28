const {test}=require('node:test');
const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const {readFileSync}=require('node:fs');
const setup=runInNewContext(readFileSync(require.resolve('./preflight.js'),'utf8')+'\npreparationState');
function prepared(){
  const state=setup();
  for(let i=0;i<4;i++)state.unfold(i);
  for(let i=0;i<4;i++)state.inspect(i);
  state.power();
  return state;
}

test('all four arms must unfold and all propellers must be inspected before power',()=>{
  const state=setup();
  state.inspect(0);
  assert.equal(state.props[0],false);
  for(let i=0;i<4;i++)state.unfold(i);
  for(let i=0;i<4;i++){
    assert.equal(state.power(),false);
    state.inspect(i);
  }
  assert.equal(state.power(),true);
});

test('home, area and obstacle exercise gate motor start',()=>{
  const state=prepared();
  for(const conditions of [[false,true,60],[true,false,60],[true,true,30],[true,true,40]]){
    state.check(...conditions);
    assert.equal(state.arm(),false);
    assert.equal(state.lift(.1,true),0);
  }
  state.check(true,true,60);
  assert.equal(state.arm(),true);
  assert.equal(state.lift(.1,false),0);
});

test('manual lift stops on release, hands off at two metres and resets on next session',()=>{
  const state=prepared();
  state.check(true,true,60);
  state.arm();
  const first=state.lift(.1,true);
  assert.ok(first>0 && first<2);
  assert.equal(state.lift(.1,false),first);
  for(let i=0;i<30;i++)state.lift(.1,true);
  assert.equal(state.lift(.1,false),2);
  const fresh=setup();
  assert.equal(fresh.ready(),false);
  assert.equal(fresh.lift(.1,true),0);
});
