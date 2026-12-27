/* Street-facing shopfronts built from mapped retail points and named buildings.
 * Coordinates are metres east (+x) and south (+z). A point supplies the name,
 * not the exact entrance, so choose a facade overlooking an adjacent road. */
function createStorefronts(T, scene, buildings, roads, shops, ground) {
  const signs = [], roadGrid = new Map(), shopGrid = new Map();
  const key = (x, z) => Math.floor(x/48) + Math.floor(z/48)*512;
  function insert(grid, x, z, value) {
    const k = key(x,z);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(value);
  }
  function nearby(grid, x, z, visit) {
    const k = key(x,z);
    for (let i=-1; i<=1; i++) for (let j=-1; j<=1; j++) {
      const list = grid.get(k+i+j*512);
      if (list) for (const item of list) visit(item);
    }
  }
  for (const [x,z,name,kind] of shops) {
    if (name && name.length > 1) insert(shopGrid,x,z,{x,z,name,kind});
  }
  for (const r of roads) {
    if (r.bridge || r.width<2.5 || /motorway|trunk/.test(r.kind)) continue;
    for (const [x,,z] of r.points) insert(roadGrid,x,z,{x,z,width:r.width});
  }

  const candidates = [];
  const shopName = /cafe|coffee|mart|market|store|restaurant|restaurent|pharmacy|biryani|bakery|fashion|salon|bank|sweets|jewell|bistro|kitchen|tiffin|dental|clinic|pizza|showroom/i;
  const landmark = /mall|hospital|hotel|cyber pearl|knowledge city|knowledge park|t[- ]?hub|deloitte|deccan park|ilabs|wells fargo|mindspace|tech mahindra|infosys|expo center/i;
  for (const b of buildings) {
    const {name, points, height, kind} = b;
    if (height<3 || /roof|shed|toilet|garage|carport|construction|temple|church|mosque/.test(kind) || /\bIKEA\b/i.test(name)) continue;
    const titled = name && (landmark.test(name) || shopName.test(name) || /retail|commercial|hotel|office/.test(kind));
    const large = titled && landmark.test(name) && height>7;
    const area = points.reduce((sum,[x,z],i)=>{
      const [u,v]=points[(i+1)%points.length];
      return sum + x*v-z*u;
    },0);
    let best, score = Infinity;
    for (let i=0; i<points.length; i++) {
      const [a,c]=points[i],[u,v]=points[(i+1)%points.length];
      const length = Math.hypot(u-a,v-c);
      if (length<3.5) continue;
      const nx=(v-c)*Math.sign(area)/length, nz=(a-u)*Math.sign(area)/length;
      const cx=(a+u)/2, cz=(c+v)/2;
      const count=Math.max(1,Math.floor(length/8));
      for (let j=0;j<count;j++) {
        const t=(j+.5)/count, x=a+(u-a)*t, z=c+(v-c)*t;
        const possible=[];
        nearby(shopGrid,x,z,p=>{
          const d=(p.x-x)**2+(p.z-z)**2;
          if(d<22**2)possible.push([p,Math.sqrt(d)]);
        });
        if(!possible.length && !titled) continue;
        let roadCost=Infinity;
        nearby(roadGrid,x,z,r=>{
          const dx=r.x-x,dz=r.z-z;
          const forward=dx*nx+dz*nz;
          if(forward<1 || forward>45) return;
          roadCost=Math.min(roadCost,forward+1.8*Math.abs(dx*nz-dz*nx)-Math.min(11,r.width));
        });
        const position={x,z,nx,nz,width:length/count-.4,b};
        if(roadCost<40)for (const [p,d] of possible) {
          candidates.push({...position,poi:p,score:d+.37*roadCost});
        }
        const rank=Math.min(roadCost,60)-Math.min(length,55)*.9;
        if(titled && rank<score) {
          score=rank;
          best={x:cx,z:cz,nx,nz,width:Math.min(length*.90,large?38:13),b,large,name,kind};
        }
      }
    }
    if(best)signs.push(best);
  }
  // Prefer the closest shop point for a frontage. Avoid aliases on the same wall.
  const occupied = new Map();
  function place(s) {
    let blocked = false;
    nearby(occupied,s.x,s.z,v=>{
      if((s.x-v.x)**2+(s.z-v.z)**2 < (s.name===v.name?24:(s.width+v.width)*.49)**2) blocked=true;
    });
    if(!blocked)insert(occupied,s.x,s.z,s);
    return !blocked;
  }
  for(const s of signs) if(!s.large)place(s);
  candidates.sort((a,b)=>a.score-b.score);
  for(const s of candidates){
    const p=s.poi;
    if(p.used)continue;
    s.name=p.name; s.kind=p.kind;
    if(place(s)){p.used=true; signs.push(s);}
  }
  if(!signs.length)return [];

  // Sort by tile so nearby facades usually share one draw call.
  const tileKey = s => Math.floor(s.x/420)+Math.floor(s.z/420)*32;
  signs.sort((a,b)=>tileKey(a)-tileKey(b));
  // A sheet holds 328 text panels and eight window variants. Blank
  // padding protects lettering and painted metal at lower mip levels.
  const sw=256, sh=48, perSheet=328, size=2048;
  const palettes=[
    ['#ad2827','#fff8de'],['#103953','#fbeac9'],['#086458','#fffdf2'],
    ['#f5b736','#291e1b'],['#503426','#ffddb2'],['#eceae2','#172e47'],
    ['#662a45','#f8dfa6'],['#154e99','#ffffff'],['#e47522','#fffcef']
  ];
  const group=new T.Group();
  group.name='Madhapur retail and landmark facades';
  scene.add(group);
  const locations=[];
  for(let first=0;first<signs.length;first+=perSheet){
    const sheet=document.createElement('canvas');
    sheet.width=sheet.height=size;
    const g=sheet.getContext('2d');
    g.textAlign='center';g.textBaseline='middle';
    const cells=new Map();
    const texture=new T.CanvasTexture(sheet);
    texture.anisotropy=4;texture.encoding=T.sRGBEncoding;
    const material=new T.MeshBasicMaterial({map:texture,vertexColors:true});
    // Blue-tinted shop windows, lit shelves, frames, glass doors and handles.
    for(let k=0;k<8;k++){
      g.save();g.translate(k*sw,0);
      g.fillStyle='#13202a';g.fillRect(0,0,sw,64);
      for(let row=0;row<3;row++)for(let i=0;i<32;i++){
        if((i+row+k)%6===0)continue;
        g.fillStyle=['#c9976a','#a85d4b','#e3d5ac','#6b9a8e','#de8f30'][(i*7+row+3*k)%5];
        g.fillRect(i*8,22+row*11,6,6+((i+k)%4));
      }
      const glass=g.createLinearGradient(0,0,14,64);
      glass.addColorStop(0,'#bbdce7b0');glass.addColorStop(.47,'#4b818ca1');glass.addColorStop(1,'#121e31cb');
      g.fillStyle=glass;g.fillRect(0,0,sw,64);
      g.fillStyle='#11252f';
      for(const x of [0,41,82,126,170,211,252])g.fillRect(x,0,4,64);
      g.fillRect(0,3,sw,5);g.fillRect(0,55,sw,9);
      g.fillStyle='#fadf9c';
      for(let x=10;x<sw;x+=43)g.fillRect(x,11,23,2);
      g.fillStyle='#eef1ed';g.fillRect(119,31,2,13);g.fillRect(135,31,2,13);
      g.restore();
    }
    // White swatch for solid-colour trim.
    g.fillStyle='white'; g.fillRect(0,2032,16,16);
    const flat=[8,2040,8,2040];
    for(let i=0;i<perSheet && first+i<signs.length;i++){
      const {x,z,nx,nz,name,kind,b,width,large}=signs[first+i];
      const col=i%8, sx=sw*col, sy=64+sh*Math.floor(i/8);
      const seed=Math.abs(Math.floor(x*3+z*7));
      const medical=/pharmacy|medical|hospital/i.test(kind+' '+name);
      const [bg,fg]=palettes[medical?2:large?1:seed%palettes.length];
      g.fillStyle=bg;g.fillRect(sx,sy,sw,sh);
      g.fillStyle=fg;
      if(medical){
        g.fillRect(sx+9,sy+20,24,8);g.fillRect(sx+17,sy+12,8,24);
      }
      const label=name.replace(/\s+/g,' ').trim();
      const lines=[label];
      if(label.length>21 && label.includes(' ')){
        const split=label.split(' ').slice(0,-1).reduce((best,w,j)=>{
          const n=label.split(' ').slice(0,j+1).join(' ').length;
          return Math.abs(n-label.length/2)<Math.abs(best-label.length/2)?n:best;
        },0);
        lines.splice(0,1,label.slice(0,split),label.slice(split+1));
      }
      const title=lines.length===1;
      g.font='bold '+(title?32:18)+'px "Nirmala UI",Arial,sans-serif';
      lines.forEach((line,j)=>g.fillText(line,sx+(medical?142:128),sy+(title?23:14+19*j),medical?198:234));
      if(title)g.fillRect(sx+7,sy+42,242,1.5);

      const tile=tileKey(signs[first+i]);
      if(!cells.has(tile))cells.set(tile,{pos:[],uv:[],rgb:[],indices:[]});
      const {pos,uv,rgb,indices}=cells.get(tile);
      function quad(l,r,low,high,d1,d2,color,rect=flat) {
        const n=pos.length/3,c=new T.Color(color).convertSRGBToLinear();
        for(const [u,y,d] of [[l,low,d1],[r,low,d1],[r,high,d2],[l,high,d2]]) {
          pos.push(x+nz*u+nx*d,y,z-nx*u+nz*d);rgb.push(c.r,c.g,c.b);
        }
        const [a,b,cx,cy]=rect;
        uv.push(a/size,1-cy/size,cx/size,1-cy/size,cx/size,1-b/size,a/size,1-b/size);
        indices.push(n,n+1,n+2,n,n+2,n+3);
      }
      const bottom=Math.max(b.base,ground(x,z));
      const h=Math.min(width*.19,large?5:1.75,b.height*.28);
      const half=width/2;
      const low=large?b.base+.69*b.height:Math.min(bottom+3.2,b.base+b.height-h-.1);
      if(low<bottom+1.8)continue;
      const out=large ? .65 : .34;
      quad(-half,half,low-.1,low+h+.09,out-.03,out-.03,0x25282d);
      quad(-half,half,low+h+.09,low+h+.09,out,0,0x828582);
      quad(-half,half,low,low+h,out,out,0xffffff,[sx+2,sy+2,sx+254,sy+46]);
      if(!large) {
        quad(-half,half,bottom-.8,low,.13,.13,0x272727);
        quad(-half+.1,half-.1,bottom+.04,low-.05,.15,.15,0xffffff,[col*sw+2,1,col*sw+254,63]);
        // A cloth canopy slopes down towards the pavement.
        const deep=.75+.15*(seed%4), stripes=seed%3?1:13;
        for(let j=0;j<stripes;j++){
          const l=-half+j*width/stripes,r=-half+(j+1)*width/stripes;
          const tint=j%2?'#fff6dc':bg;
          quad(l,r,low-.39,low-.08,deep,.16,tint);
          quad(l,r,low-.53,low-.39,deep,deep,tint);
        }
        quad(-half,half,bottom+.04,bottom+.04,.56,.11,0xc2b8aa);
      }
      locations.push({x,z,nx,nz,name,width,y:low+h/2});
    }
    for(const {pos,uv,rgb,indices} of cells.values()) {
      if(!indices.length)continue;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(indices);
      group.add(new T.Mesh(geo,material));
    }
  }
  return locations;
}
