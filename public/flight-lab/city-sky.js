// A periodic cloud field is baked once. The sky only samples it while rendering.
function makeCloudField(size=256){
  function hash(x,y,n){
    x=((x%n)+n)%n;y=((y%n)+n)%n;
    let h=Math.imul(x+17,374761393)^Math.imul(y+31,668265263);
    h=Math.imul(h^(h>>>13),1274126177);
    return ((h^(h>>>16))>>>0)/4294967295;
  }
  function noise(x,y,n){
    const i=Math.floor(x),j=Math.floor(y);
    let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
    const a=hash(i,j,n),b=hash(i+1,j,n),c=hash(i,j+1,n),d=hash(i+1,j+1,n);
    return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
  }
  const density=new Float32Array(size*size),pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let d=0;
    for(const [n,w] of [[4,.52],[8,.27],[16,.14],[32,.07]])
      d+=w*noise(x/size*n,y/size*n,n);
    density[y*size+x]=d;
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,d=density[i];
    // A directional derivative gives the cloud tops a soft sun-facing edge.
    const ahead=density[((y+size-2)%size)*size+(x+size-4)%size];
    pixels[4*i]=Math.round(255*d);
    pixels[4*i+1]=Math.round(255*Math.max(0,Math.min(1,.5+(d-ahead)*3)));
    pixels[4*i+2]=0;pixels[4*i+3]=255;
  }
  return pixels;
}

function createSky(T,scene,lowPower=false){
  scene.fog=new T.FogExp2(0xcfd6d5,.00076);
  const hemisphere=new T.HemisphereLight(0xd4e8ff,0xa59986,.70);
  scene.add(hemisphere);
  const sun=new T.DirectionalLight(0xffebce,1.04);
  sun.position.set(-.54,1,-.26);
  scene.add(sun);
  const clouds=new T.DataTexture(makeCloudField(),256,256,T.RGBAFormat);
  clouds.wrapS=clouds.wrapT=T.RepeatWrapping;
  clouds.magFilter=clouds.minFilter=T.LinearFilter;
  clouds.needsUpdate=true;
  const moonDirection=new T.Vector3(-.12,.19,-1).normalize();
  const uniforms={clouds:{value:clouds},drift:{value:0},heightShift:{value:0},
    sunDirection:{value:sun.position.clone().normalize()},moonDirection:{value:moonDirection},
    night:{value:0}};
  if(!lowPower)scene.userData.daylight=uniforms;
  const sky=new T.Mesh(new T.SphereGeometry(4600,40,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,
    defines:lowPower?{LOW_POWER:1}:{},
    vertexShader:`varying vec3 rayDirection;
      void main(){rayDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 rayDirection;
      uniform sampler2D clouds;
      uniform float drift;
      uniform float heightShift;
      uniform vec3 sunDirection;
      uniform vec3 moonDirection;
      uniform float night;
      vec2 starHash(vec2 p){
        return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);
      }
      vec3 nightSky(vec3 ray){
        float h=max(ray.y,0.);
        vec3 col=mix(vec3(.085,.13,.205),vec3(.008,.018,.055),1.-exp(-h*4.));
        float mu=max(dot(ray,moonDirection),0.);
        float m2=mu*mu,m4=m2*m2,m8=m4*m4,m32=m8*m8*m8*m8;
        col+=vec3(.16,.21,.32)*(.20*m8+.50*m32);
        // Spherical coordinates keep stars fixed as the camera moves.
        vec2 uv=vec2(atan(ray.x,-ray.z)*.15915494+.5,asin(clamp(ray.y,-1.,1.))*.3183099+.5);
        vec2 grid=uv*vec2(1200.,600.),cell=floor(grid),rnd=starHash(cell);
        float star=1.-smoothstep(.035,.15,length(fract(grid)-(.2+.6*rnd)));
        col+=vec3(.65,.77,1.)*star*smoothstep(.80,.97,rnd.x)*smoothstep(.05,.35,h)*.8;
        // A softly shaded lunar disc and a few broad maria.
        float disc=smoothstep(.99970,.99974,mu);
        if(disc>0.){
          vec3 right=normalize(cross(moonDirection,vec3(0.,1.,0.)));
          vec3 up=cross(right,moonDirection);
          vec2 q=vec2(dot(ray,right),dot(ray,up))/.024;
          float maria=.5+.25*sin(q.x*12.+sin(q.y*7.))+.25*cos(q.y*15.-q.x*5.);
          col=mix(col,vec3(.83,.87,.90)*(.82+.18*maria),disc);
        }
        vec2 cloudUV=ray.xz/(h+.045)*.19+vec2(drift,heightShift);
        float cloud=smoothstep(.46,.66,texture2D(clouds,cloudUV).r)*smoothstep(.055,.22,h);
        return mix(col,vec3(.10,.14,.21),cloud*.42);
      }
      void main(){
        vec3 ray=normalize(rayDirection);
        if(night>.5){gl_FragColor=vec4(nightSky(ray),1.);return;}
        float h=max(ray.y,0.);
        vec3 horizon=vec3(.812,.84,.835);
        vec3 col=mix(horizon,vec3(.20,.495,.755),1.-exp(-h*4.0));
        float mu=max(dot(ray,sunDirection),0.);
        float m2=mu*mu,m4=m2*m2,m8=m4*m4,m32=m8*m8*m8*m8;
        float m128=m32*m32*m32*m32;
        col+=vec3(1.,.83,.59)*(.15*m8+.22*m32+.55*m128);
        col+=vec3(1.,.91,.72)*smoothstep(.99990,.99996,mu)*.8;
        // Project a high cloud layer onto a horizontal plane. Fade before the
        // horizon to keep the projection stable and the skyline unobscured.
        vec2 uv=ray.xz/(h+.045)*.19+vec2(drift,heightShift);
        vec2 field=texture2D(clouds,uv).rg;
        float density=field.r;
        #ifndef LOW_POWER
          vec2 high=texture2D(clouds,uv*1.71+vec2(.37-drift*.34,.61)).rg;
          density=mix(density,high.r,.19);
        #endif
        float cover=smoothstep(.445,.655,density)*smoothstep(.055,.22,h);
        vec3 cloudColor=mix(vec3(.68,.735,.78),vec3(1.,.995,.975),smoothstep(.1,.78,field.g));
        cloudColor+=vec3(.16,.12,.07)*m8;
        col=mix(col,cloudColor,cover*.91);
        gl_FragColor=vec4(col,1.);
      }`
  }));
  sky.frustumCulled=false;
  sky.renderOrder=-1;
  sky.userData.update=(dt,altitude=0)=>{
    if(Number.isFinite(dt)&&dt>0)uniforms.drift.value=(uniforms.drift.value+dt*.0007)%1000;
    uniforms.heightShift.value=Number.isFinite(altitude)?altitude*.000012:0;
  };
  let isNight=false;
  const dayDirection=sun.position.clone();
  sky.userData.setNight=on=>{
    on=!!on;
    if(on===isNight)return;
    isNight=on;
    uniforms.night.value=on?1:0;
    scene.fog.color.setHex(on?0x18243a:0xcfd6d5);
    scene.fog.density=on?.00115:.00076;
    hemisphere.color.setHex(on?0x9ab6e8:0xd4e8ff);
    hemisphere.groundColor.setHex(on?0x33364a:0xa59986);
    hemisphere.intensity=on?.38:.70;
    sun.color.setHex(on?0x9abaff:0xffebce);
    sun.intensity=on?.34:1.04;
    if(on)sun.position.copy(moonDirection);
    else sun.position.copy(dayDirection);
    uniforms.sunDirection.value.copy(sun.position).normalize();
  };
  scene.add(sky);
  return sky;
}

if(typeof module!=='undefined'&&module.exports)module.exports={createSky,makeCloudField};
