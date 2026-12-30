/* Run node scripts/benchmark-city.cjs before or after. Install Playwright
 * with Chromium or set NODE_PATH to the folder containing playwright.
 * Both runs serve the simulator from local files inside the browser route.
 * No development server or workspace checkout is needed. */
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const root=path.resolve(__dirname,'..'), baseline='03c4d1b';
const variant=process.argv[2];
if(!['before','after'].includes(variant))throw Error('Choose before or after');
const out=path.join(os.tmpdir(),'dh-batch3-'+variant);
const mime={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',
  jpg:'image/jpeg',woff2:'font/woff2',png:'image/png',svg:'image/svg+xml'};

function cameraScript(body){
  const script=body.toString();
  const launch='[257,-495,20.8,136,-14]', camera='    // During the checks', draw='    renderer.render(scene,camera);';
  for(const marker of [launch,camera,draw])if(!script.includes(marker))throw Error('Benchmark marker missing: '+marker);
  return Buffer.from(script.replace(launch,'[5300,13300,100,0,-40]').replace(camera,`
    if(phase==='fly'){
      if(!window.framesLog){window.framesLog=[];window.first=now;}
      const t=(now-first)/1000;
      x=5300+80*Math.sin(t*.1);z=13300-70*t/60;y=world.ground(x,z)+100;yaw=0;pitch=-.8;
    }
`+camera).replace(draw,draw+`
    if(phase==='fly' && !(framesLog.at(-1)?.[0]>=60000))
      framesLog.push([now-first,renderer.info.render.calls,renderer.info.render.triangles,world.tiles.size]);
`));
}

(async()=>{
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try{
    const p=await browser.newPage({viewport:{width:680,height:400}});
    p.setDefaultTimeout(180000);
    const errors=[];
    let bytes=0;
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500));});
    await p.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!=='http://localhost'||!url.pathname.startsWith('/flight-lab/'))return route.abort();
      const file='public'+url.pathname;
      try{
        let body=variant==='before'
          ?execFileSync('git',['show',baseline+':'+file],{cwd:root,maxBuffer:32*1024*1024})
          :fs.readFileSync(path.join(root,file));
        bytes+=body.length;
        if(file.endsWith('/city.js'))body=cameraScript(body);
        await route.fulfill({body,contentType:mime[file.split('.').pop()]||'application/octet-stream'});
      }catch(e){console.error(e.message);errors.push(e.message);await route.abort();}
    });
    await p.goto('http://localhost/flight-lab/city.html?launch=6');
    await p.getByRole('button',{name:/skip preflight/i}).click();
    await p.waitForFunction(()=>window.framesLog?.at(-1)?.[0]>=60000);
    const frames=await p.evaluate(()=>window.framesLog);
    const times=frames.slice(1).map((row,i)=>row[0]-frames[i][0]).sort((a,b)=>a-b);
    const percentile=q=>Number(times[Math.floor(times.length*q)].toFixed(1));
    const max=i=>Math.max(...frames.map(row=>row[i]));
    const metrics={variant,baseline,browser:browser.version(),samples:times.length,medianMs:percentile(.5),
      p95Ms:percentile(.95),peakCalls:max(1),peakTriangles:max(2),peakTiles:max(3),uncompressedBytes:bytes,errors};
    console.log(metrics);
    fs.writeFileSync(out+'.json',JSON.stringify({metrics,frames},null,2));
    await p.screenshot({path:out+'.jpg'});
    if(errors.length)process.exitCode=1;
  }finally{await browser.close();}
})();
