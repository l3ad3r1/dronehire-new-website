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
  scene.add(new T.HemisphereLight(0xd4e8ff,0xa59986,.70));
  const sun=new T.DirectionalLight(0xffebce,1.04);
  sun.position.set(-.54,1,-.26);
  scene.add(sun);
  const clouds=new T.DataTexture(makeCloudField(),256,256,T.RGBAFormat);
  clouds.wrapS=clouds.wrapT=T.RepeatWrapping;
  clouds.magFilter=clouds.minFilter=T.LinearFilter;
  clouds.needsUpdate=true;
  const uniforms={clouds:{value:clouds},drift:{value:0},heightShift:{value:0},
    sunDirection:{value:sun.position.clone().normalize()}};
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
      void main(){
        vec3 ray=normalize(rayDirection);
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
  scene.add(sky);
  return sky;
}

if(typeof module!=='undefined'&&module.exports)module.exports={createSky,makeCloudField};
