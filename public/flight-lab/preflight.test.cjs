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
test('only opt-in free flight can skip to a two metre hover at the selected site',()=>{
  const noop=()=>{};
  const elements={}, buttons=[], launches=[];
  const header={append:button=>buttons.push(button)};
  const dialog={setAttribute:noop,close(){this.open=false;},showModal(){this.open=true;},
    querySelector(key){
      if(key==='.pf-head')return header;
      return elements[key]??={add:noop,append:noop,replaceChildren:noop};
    },classList:{toggle:noop}};
  const context={
    document:{createElement:tag=>tag==='dialog'?dialog:{},body:{append:noop}},
    window:{addEventListener:noop},Option:class{},performance,requestAnimationFrame:noop,cancelAnimationFrame:noop,
    THREE:{WebGLRenderer:class{shadowMap={}},Scene:class{add(){}},PerspectiveCamera:class{},
      DirectionalLight:class{position={set:noop};shadow={camera:{},mapSize:{set:noop}}},
      HemisphereLight:class{},Vector3:class{}},
    createRemote:()=>({clear:noop,setMode:noop}),createLaunchPad:noop,
    createMavic:()=>({model:{traverse:noop,position:{}},arms:[],power:noop})
  };
  const create=runInNewContext(readFileSync(require.resolve('./preflight.js'),'utf8')+'\ncreatePreflight',context);
  const options={remote:{},locations:['Madhapur','HITEC City'],onLaunch:(...args)=>launches.push(args)};
  create(options).open(0);
  assert.equal(buttons.length,0);
  const free=create({...options,allowSkip:true});
  free.open(1);
  assert.equal(buttons[0].textContent,'Skip preflight');
  buttons[0].onclick();
  assert.equal(dialog.open,false);
  assert.deepEqual(launches,[[1,2]]);
  free.open(0);
  buttons[0].onclick();
  assert.deepEqual(launches,[[1,2],[0,2]]);
});

test('a stale first animation timestamp cannot reverse preflight camera smoothing',()=>{
  const delta=runInNewContext(readFileSync(require.resolve('./preflight.js'),'utf8')+'\npreflightDelta');
  assert.equal(delta(532,3587),0);
  assert.equal(delta(3603,3587),.016);
  assert.equal(delta(4332,532),.15);
});
