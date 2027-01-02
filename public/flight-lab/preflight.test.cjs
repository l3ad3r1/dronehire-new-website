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
function preflightFixture(){
  const noop=()=>{};
  const mounts={}, elements={}, buttons=[], launches=[], radios=[], built=[], resets=[];
  const header={append:button=>buttons.push(button)};
  const dialog={setAttribute:noop,close(){this.open=false;},showModal(){this.open=true;},
    querySelector(key){
      if(key==='.pf-head')return header;
      return elements[key]??={children:[],attributes:{},classList:{toggle:noop,contains:()=>false},
        setAttribute(name,value){this.attributes[name]=value;},getAttribute(name){return this.attributes[name];},
        listeners:{},addEventListener(name,fn){this.listeners[name]=fn;},add:noop,
        focus:noop,setPointerCapture:noop,
        append(node){this.children.push(node);},replaceChildren(){this.children=[];}};
    },classList:{toggle:noop}};
  const context={
    document:{createElement(tag){
      if(tag==='dialog')return dialog;
      const el={setAttribute:noop,append:noop};
      if(tag==='input')radios.push(el);
      return el;
    },body:{append:noop}},
    window:{addEventListener:noop},Option:class{},performance,requestAnimationFrame:noop,cancelAnimationFrame:noop,
    THREE:{WebGLRenderer:class{shadowMap={}},Scene:class{add(){} remove(){}},PerspectiveCamera:class{},
      DirectionalLight:class{position={set:noop};shadow={camera:{},mapSize:{set:noop}}},
      HemisphereLight:class{},Vector3:class{}},
    createRemote:()=>({clear:noop,setMode:noop}),createLaunchPad:noop,
    createFleetDrone:(T,id)=>{
      built.push(id);
      const arms=mounts[id]=Array.from({length:4},(_,i)=>({name:'Motor '+i,
        setExtension(t){this.extension=t;},setBlades(t){this.blades=t;}}));
      return {model:{traverse:noop,position:{}},arms,power:on=>{if(!on)resets.push(id);}};
    },
    createMavic:()=>({model:{traverse:noop,position:{}},arms:[],power:noop})
  };
  const create=runInNewContext(readFileSync(require.resolve('./preflight.js'),'utf8')+'\ncreatePreflight',context);
  const options={remote:{},locations:['Madhapur','HITEC City'],onLaunch:(...args)=>launches.push(args)};
  return {create,options,buttons,launches,dialog,radios,built,resets,elements,mounts};
}

test('only opt-in free flight can skip to a two metre hover at the selected site',()=>{
  const {create,options,buttons,launches,dialog,radios}=preflightFixture();
  create(options).open(0);
  assert.equal(radios.length,0);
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

test('model orbit and zoom are bounded and reset independently of preparation',()=>{
  const view=runInNewContext(readFileSync(require.resolve('./preflight.js'),'utf8')+'\npreflightView')();
  view.orbit(10,20);
  assert.ok(view.yaw<0 && view.pitch>0);
  view.orbit(0,1000);
  assert.equal(view.pitch,.4);
  view.orbit(0,-1000);
  assert.equal(view.pitch,-.65);
  view.dolly(100);
  assert.equal(view.scale,1.8);
  view.dolly(.01);
  assert.equal(view.scale,.55);
  view.reset();
  assert.equal(view.yaw,0);
  assert.equal(view.pitch,0);
  assert.equal(view.scale,1);
});

test('rotor drag resolves angles in a projected ellipse and wraps across the seam',()=>{
  const source=readFileSync(require.resolve('./preflight.js'),'utf8');
  const angle=runInNewContext(source+'\npreflightRotorAngle');
  const delta=runInNewContext(source+'\npreflightTurnDelta');
  const basis={cx:100,cy:80,xx:60,xy:10,zx:-8,zy:35};
  assert.equal(angle(100,80,basis),null);
  assert.equal(angle(100,80,null),null);
  assert.equal(angle(100,80,{...basis,xx:0,xy:0}),null);
  assert.ok(Math.abs(angle(160,90,basis))<1e-9);
  assert.ok(Math.abs(angle(92,115,basis)-Math.PI/2)<1e-9);
  assert.ok(Math.abs(delta(Math.PI-.1,-Math.PI+.1)-.2)<1e-9);
  assert.ok(Math.abs(delta(-Math.PI+.1,Math.PI-.1)+.2)<1e-9);
});

test('touch orbit can be toggled and view controls leave skip available',()=>{
  const {create,options,elements,buttons,launches}=preflightFixture();
  create({...options,allowSkip:true}).open(1);
  const mode=elements['.pf-inspect-mode'];
  mode.onclick();
  assert.equal(mode.getAttribute('aria-pressed'),'true');
  mode.onclick();
  assert.equal(mode.getAttribute('aria-pressed'),'false');
  elements['.pf-zoom-in'].onclick();
  elements['.pf-zoom-out'].onclick();
  elements['.pf-view-reset'].onclick();
  buttons[0].onclick();
  assert.deepEqual(launches,[[1,2]]);
});

test('switching aircraft resets checks, reuses models and preserves the selected launch site',()=>{
  const {create,options,buttons,launches,radios,built,resets,elements}=preflightFixture();
  const fleet={mavic:{name:'Camera',description:'Survey',kmh:36},fpv:{name:'Vector',description:'Racing',kmh:140}};
  const free=create({...options,allowSkip:true,fleet});
  free.open(1);
  assert.deepEqual(built,['mavic']);
  assert.deepEqual(radios.map(r=>r.value),['mavic','fpv']);
  radios[1].onchange();
  assert.equal(elements['.pf-head strong'].textContent,'Vector');
  assert.equal(elements['.pf-role'].textContent,'Racing');
  radios[0].onchange();
  radios[1].onchange();
  assert.deepEqual(built,['mavic','fpv']);
  assert.deepEqual(resets,['mavic','fpv','mavic','fpv']);
  buttons[0].onclick();
  assert.deepEqual(launches,[[1,2,'fpv']]);
});

test('DJI FPV checks fixed mounts, fits tri-blade props and resets without folding',()=>{
  const {create,options,radios,elements,mounts}=preflightFixture();
  const fleet={mavic:{name:'DJI Mavic 3 Pro'},fpv:{name:'DJI FPV'}};
  create({...options,fleet}).open(0);
  radios[1].onchange();
  const pins=elements['.pf-pins'],copy=elements['.pf-copy'],tools=elements['.pf-tools'];
  const checkMounts=()=>{
    assert.match(copy.innerHTML,/Check motor mounts/);
    assert.equal(pins.children.length,4);
    assert.ok(mounts.fpv.every(a=>a.extension===1&&a.blades===0));
  };
  checkMounts();
  for(let i=0;i<4;i++){
    assert.match(pins.children[0].title,/^Check /);
    pins.children[0].onclick();
  }
  for(let i=0;i<4;i++){
    assert.match(pins.children[0].title,/^Fit /);
    pins.children[0].onclick();
    assert.match(copy.innerHTML,/three blades/);
    const [confirm,turn]=tools.children;
    assert.equal(confirm.disabled,true);
    confirm.onclick();
    assert.match(copy.innerHTML,/three blades/);
    turn.onclick();
    assert.equal(confirm.disabled,false);
    confirm.onclick();
    confirm.onclick();
  }
  assert.match(copy.innerHTML,/Power on/);
  elements['#pf-reset'].onclick();
  checkMounts();
  radios[0].onchange();
  assert.match(copy.innerHTML,/Unfold the arms/);
  assert.ok(mounts.mavic.every(a=>a.extension===0));
});

test('aircraft change previews its default site once and allows manual override',()=>{
  const {create,options,radios,elements,buttons,launches}=preflightFixture();
  const changes=[];
  const fleet={mavic:{name:'Camera'},agri:{name:'Agras'},rescue:{name:'M30T'}};
  const pf=create({...options,fleet,allowSkip:true,locations:['City','Field','Rescue'],
    defaultLocation:id=>({mavic:0,agri:1,rescue:2})[id],onLocation:i=>changes.push(i)});
  pf.open(0);
  radios[1].onchange();
  assert.equal(elements.select.selectedIndex,1);
  radios[2].onchange();
  assert.equal(elements.select.selectedIndex,2);
  elements.select.selectedIndex=0;
  elements.select.onchange();
  buttons[0].onclick();
  assert.deepEqual(changes,[1,2,0]);
  assert.deepEqual(launches,[[0,2,'rescue']]);
});
