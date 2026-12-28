/* Normalized Mode 2 stick travel. Screen y is inverted at the input boundary. */
function stickTravel(x,y){
  const length=Math.hypot(x,y);
  if(length<=.045)return [0,0];
  const value=(Math.min(1,length)-.045)/.955;
  const gain=(.65*value+.35*value**3)/length;
  return [x*gain,-y*gain];
}

function createRemote(host,{enabled=()=>true,onBrake=()=>{},onMode=()=>{},mode='cine'}={}){
  const root=createRCShell();
  host.append(root);
  const find=selector=>root.querySelector(selector);
  const left=[0,0],right=[0,0];
  const controls=[];
  const modes=['cine','normal','sport'];
  const modeButton=find('[data-mode]'),brake=find('[data-brake]');
  const feedback=document.createElement('div');
  feedback.className='rc-feedback';
  host.append(feedback);
  let message='',expiry=0,previous='';
  function say(text){
    message=text;expiry=performance.now()+1500;
  }
  function setMode(next){
    root.dataset.mode=next;
    modeButton.title='Response: '+next+'. Click to cycle Cine, Normal and Sport';
    modeButton.setAttribute('aria-label',modeButton.title);
  }
  setMode(mode);
  modeButton.onclick=()=>{
    if(!enabled())return;
    const next=modes[(modes.indexOf(root.dataset.mode)+1)%3];
    setMode(next);onMode(next);say(next.toUpperCase()+' · Response changed');
  };
  for(const [side,axes] of [['left',left],['right',right]]){
    const well=find('[data-stick='+side+']'),knob=well.querySelector('.rc-knob');
    let pointer=null;
    well.style.touchAction='none';
    well.setAttribute('aria-label',side==='left'?'Left stick: throttle and yaw':'Right stick: pitch and roll');
    function draw(x,y){
      const scale=.32*well.getBoundingClientRect().width/Math.max(1,Math.hypot(x,y));
      knob.style.transform='translate('+x*scale+'px,'+(-y*scale)+'px)';
    }
    function move(e){
      if(pointer!==e.pointerId||!enabled())return;
      const b=well.getBoundingClientRect(), travel=b.width*.32;
      if(!travel)return;
      const x=(e.clientX-b.left-b.width/2)/travel,y=(e.clientY-b.top-b.height/2)/travel;
      [axes[0],axes[1]]=stickTravel(x,y);
      draw(x,-y);
    }
    function release(e){
      if(e && e.pointerId!==pointer)return;
      const id=pointer;pointer=null;
      if(id!==null && well.hasPointerCapture(id))well.releasePointerCapture(id);
      axes.fill(0);knob.style.transform='';
    }
    well.onpointerdown=e=>{
      if(!enabled()||pointer!==null||e.button!==0)return;
      e.preventDefault();pointer=e.pointerId;well.setPointerCapture(pointer);move(e);
    };
    well.onpointermove=move;
    well.onpointerup=well.onpointercancel=well.onlostpointercapture=release;
    well.oncontextmenu=e=>e.preventDefault();
    controls.push({release,mirror(x,y){if(pointer===null)draw(x,y);}});
  }
  function clear(){controls.forEach(c=>c.release());}
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
  brake.title='Brake and hover';
  brake.setAttribute('aria-label',brake.title);
  brake.onclick=()=>{clear();onBrake();say('Brake · Sticks centred');};
  const alt=find('[data-alt]'),speed=find('[data-speed]'),heading=find('[data-heading]');
  function update(h,v,angle,axes){
    const {up,yaw,forward,right:roll}=axes;
    controls[0].mirror(yaw,up);controls[1].mirror(roll,forward);
    const label=(n,a,b)=>Math.abs(n)<.025?'':(n>0?a:b)+' '+Math.round(Math.min(1,Math.abs(n))*100)+'%';
    const motion=[label(up,'Climb','Descend'),label(yaw,'Yaw right','Yaw left'),label(forward,'Forward','Back'),label(roll,'Roll right','Roll left')].filter(Boolean).join('  ·  ');
    const text=motion||(performance.now()<expiry?message:'Left: lift & turn   ·   Right: forward & sideways');
    const values=[h.toFixed(1),v.toFixed(1),String((Math.round(angle*180/Math.PI)%360+360)%360).padStart(3,'0'),text];
    const signature=values.join('/');
    if(previous!==signature){
      previous=signature;
      [alt.textContent,speed.textContent,heading.textContent,feedback.textContent]=values;
    }
  }
  return {left,right,clear,update,setMode,get mode(){return root.dataset.mode;}};
}
