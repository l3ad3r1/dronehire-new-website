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
  for (const [x,z,name,kind,local] of shops) {
    if (name && name.length > 1) insert(shopGrid,x,z,{x,z,name,kind,local});
  }
  for (const r of roads) {
    if (r.bridge || r.width<2.5 || /motorway|trunk/.test(r.kind)) continue;
    for (let i=0;i<r.points.length;i++) {
      const [x,,z]=r.points[i], [u,,v]=r.points[i+1]||r.points[i];
      insert(roadGrid,x,z,{x,z,width:r.width,dx:u-x,dz:v-z});
    }
  }

  const candidates = [];
  const shopName = /cafe|coffee|mart|market|store|restaurant|restaurent|pharmacy|biryani|bakery|fashion|salon|bank|sweets|jewell|bistro|kitchen|tiffin|dental|clinic|pizza|showroom/i;
  const landmark = /mall|hospital|hotel|^trident$|cyber pearl|knowledge city|knowledge park|t[- ]?hub|deloitte|deccan park|ilabs|wells fargo|mindspace|tech mahindra|infosys|expo center/i;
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
      if(s.name===v.name && s.local)v.local=s.local;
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
    s.name=p.name; s.kind=p.kind; s.local=p.local;
    if(place(s)){p.used=true; signs.push(s);}
  }
  if(!signs.length)return [];

  // Sort by tile so nearby facades usually share one draw call.
  const tileKey = s => Math.floor(s.x/420)+Math.floor(s.z/420)*32;
  signs.sort((a,b)=>tileKey(a)-tileKey(b));
  // Each sheet shares eight shop interiors across up to 240 signs. Blank
  // padding protects lettering and painted metal at lower mip levels.
  const sw=256, sh=64, perSheet=240, size=2048;
  const palettes=[
    ['#ad2827','#fff8de'],['#103953','#fbeac9'],['#086458','#fffdf2'],
    ['#f5b736','#291e1b'],['#503426','#ffddb2'],['#eceae2','#172e47'],
    ['#662a45','#f8dfa6'],['#154e99','#ffffff'],['#e47522','#fffcef']
  ];
  // Hand-painted approximations for mapped Madhapur and HITEC City names.
  // Preserve local-script labels and avoid stamping the generic trim on these.
  const serif='Georgia,serif', sans='Arial,sans-serif';
  const signStyles=[
    [/^Macho Tattoos Hyderabad$/i,'#191819','#f4eee1',serif,'#aa9060'],
    [/^Balaji Hyderabad Mithai Bhandar$/i,'#a52018','#fff0b5',serif,'#ffb623'],
    [/^Brickwood( Pizza)?$/i,'#44241e','#fff1cf',serif,'#db572f'],
    [/^Mahavir Isuzu( Showroom)?$/i,'#f6f6f4','#c61d29',sans,'#555862'],
    [/^Himalaya$/i,'#ffffff','#006b61',sans,'#f48731'],
    [/^Dunkin['\u2019]?$/i,'#fffaf4','#e96209',sans,'#e61978'],
    [/^State Bank of India$/i,'#123781','#ffffff',sans,'#27b9ef'],
    [/^ICICI Bank$/i,'#a72b14','#ffffff',sans,'#ff9032'],
    [/^Westin Hotel$/i,'#343839','#fcfbf6',serif,'#b9c5be'],
    [/^Trident$/i,'#ece9df','#b51d26',serif,'#ccc6b9'],
    [/^Cyber Pearl (I|II)$/i,'#143a4b','#ffffff',sans,'#55c5c2']
  ];
  const doorCenters=[42,84,126,168,210,126,84,168];
  const group=new T.Group();
  group.name='Hyderabad retail and landmark facades';
  scene.add(group);
  const locations=[];
  for(let first=0;first<signs.length;first+=perSheet){
    const sheet=document.createElement('canvas');
    sheet.width=size;
    const rows=Math.ceil(Math.min(perSheet,signs.length-first)/8);
    sheet.height=2**Math.ceil(Math.log2(128+rows*sh));
    const g=sheet.getContext('2d');
    g.textAlign='center';g.textBaseline='middle';
    const cells=new Map();
    const texture=new T.CanvasTexture(sheet);
    texture.anisotropy=4;texture.encoding=T.sRGBEncoding;
    const material=new T.MeshBasicMaterial({map:texture,vertexColors:true});
    // Textured interiors share one atlas and no extra draw calls.
    for(let k=0;k<8;k++){
      g.save();g.translate(k*sw,0);
      g.fillStyle=['#2a1813','#102635','#41332e','#22252c'][k%4];
      g.fillRect(0,0,sw,64);
      g.fillStyle='#fff1c8';
      for(let x=9;x<sw;x+=43)g.fillRect(x,5,24,2);
      const wares=['#d09054','#b55238','#fff2be','#579995','#ebbd41','#b9cbce'];
      if(k<3){
        // Stacked grocery packs, medicine boxes or bakery shelves.
        for(let row=0;row<3;row++){
          const bottom=25+row*13;
          for(let i=0;i<32;i++){
            if((i+row+k)%6===0)continue;
            g.fillStyle=k===1&&i%3?'#d4e8db':wares[(i*7+row+3*k)%6];
            const h=5+((i+row+k)%5);
            g.fillRect(i*8,bottom-h,6,h);
          }
          g.fillStyle='#937457';g.fillRect(0,bottom,sw,2);
        }
      }else if(k===3||k===4){
        // Fabric displays and hanging garments.
        g.fillStyle='#c79967';g.fillRect(0,16,sw,1);
        for(let i=0;i<14;i++){
          g.fillStyle=wares[(5*i+k)%6];
          g.fillRect(i*18+3,19,13,5);g.fillRect(i*18+5,23,9,13+(i%3)*5);
        }
      }else{
        // Counter seats and pendant lamps in a cafe or office lobby.
        for(let x=22;x<sw;x+=41){
          g.fillStyle='#54382c';g.fillRect(x,0,1,16);
          g.fillStyle='#ffcf8a';g.fillRect(x-4,15,10,4);
          g.fillStyle='#cb8453';g.fillRect(x-6,37,15,4);g.fillRect(x,41,3,14);
        }
        g.fillStyle='#956d4a';g.fillRect(0,30,sw,3);
      }
      const glass=g.createLinearGradient(0,0,14,64);
      glass.addColorStop(0,'#b4deed99');glass.addColorStop(.5,'#416a792c');glass.addColorStop(1,'#0b20338f');
      g.fillStyle=glass;g.fillRect(0,0,sw,64);
      const door=doorCenters[k];
      g.fillStyle='#14232b';
      for(let x=0;x<sw;x+=42)g.fillRect(x,0,3,64);
      g.fillRect(0,0,sw,3);g.fillRect(0,58,sw,6);
      g.fillStyle='#1a2e3caa';g.fillRect(door-20,10,42,48);
      g.fillStyle='#b4c6ca';g.fillRect(door-20,9,42,2);
      for(const x of [door-20,door+20])g.fillRect(x,10,2,48);
      g.fillStyle='#eef1ed';g.fillRect(door-4,31,2,13);g.fillRect(door+5,31,2,13);
      g.restore();
    }
    // White swatch for solid-colour trim.
    const base=sheet.height-16;
    g.fillStyle='white';g.fillRect(0,base,16,16);
    const flat=[8,base+8,8,base+8];
    for(let i=0;i<perSheet && first+i<signs.length;i++){
      const {x,z,nx,nz,name,kind,b,width,large,local}=signs[first+i];
      const col=i%8, sx=sw*col, sy=64+sh*Math.floor(i/8);
      const seed=Math.abs(Math.floor(x*3+z*7));
      const category=kind+' '+name;
      const medical=/pharmacy|medical|hospital|clinic|dentist/i.test(category);
      const textile=/clothes|shoes|jewelry|fashion|boutique|silks|saree/i.test(category);
      const food=/restaurant|cafe|tiffin|biryani|pizza|bakery|coffee|fast_food/i.test(category);
      const corporate=large||/bank|office|electronics|showroom/i.test(category);
      const interior=medical?1:textile?3+seed%2:food?5+seed%2:corporate?7:seed%2*2;
      const palette=medical?2:textile?[6,4,5][seed%3]:food?[0,3,4,8][seed%4]:
        corporate?[1,5,7][seed%3]:seed%palettes.length;
      const label=name.replace(/\s+/g,' ').trim();
      const style=signStyles.find(([pattern])=>pattern.test(label));
      const [bg,fg]=style?style.slice(1,3):palettes[palette];
      g.save();g.translate(sx,sy);
      g.fillStyle=bg;g.fillRect(0,0,sw,sh);
      g.fillStyle=fg;
      const lines=[style && large?label.toUpperCase():label];
      if(local?.te||local?.ur){
        lines.push([local.te,local.ur].filter(Boolean).join('  ·  '));
      }else if(label.length>21 && label.includes(' ')){
        const words=label.split(' ');
        let cut=1;
        for(let j=2;j<words.length;j++){
          if(Math.abs(words.slice(0,j).join(' ').length-label.length/2)<
             Math.abs(words.slice(0,cut).join(' ').length-label.length/2))cut=j;
        }
        lines.splice(0,1,words.slice(0,cut).join(' '),words.slice(cut).join(' '));
      }
      const title=lines.length===1;
      if(style){
        g.fillStyle=style[4];g.fillRect(0,57,sw,5);g.fillStyle=fg;
      }else if(medical){
        g.fillRect(8,28,24,8);g.fillRect(16,20,8,24);
      }else if(textile||food&&seed%3===1){
        g.strokeStyle=fg;g.lineWidth=1.5;g.strokeRect(5,5,246,54);
      }else if(!corporate){
        g.fillRect(3,56,250,4);g.fillRect(3,4,250,2);
      }
      const font=style?style[3]:textile||food&&seed%2?serif:sans;
      lines.forEach((line,j)=>{
        const native=/[\u0c00-\u0c7f\u0600-\u06ff]/.test(line);
        const family=native?'"Nirmala UI","Noto Sans Telugu","Noto Sans Arabic",sans-serif':font;
        g.font=(native?'600 ':corporate?'bold ':'800 ')+(title?34:j?20:23)+'px '+family;
        g.fillText(line,medical?142:128,title?32:20+24*j,medical?200:234);
      });
      g.restore();

      const tile=tileKey(signs[first+i]);
      if(!cells.has(tile))cells.set(tile,{pos:[],uv:[],rgb:[],indices:[]});
      const {pos,uv,rgb,indices}=cells.get(tile);
      // Reserve pedestrian space between the full frontage and road edge.
      // Sample along the wall so even an angled kerb limits the canopy ends.
      let reach=1.32;
      if(!large)nearby(roadGrid,x,z,r=>{
        const len2=r.dx*r.dx+r.dz*r.dz;
        const count=Math.ceil(width*2);
        for(let j=0;j<=count;j++){
          const u=width*(j/count-.5),a=x+nz*u-r.x,c=z-nx*u-r.z;
          const t=len2?Math.max(0,Math.min(1,(a*r.dx+c*r.dz)/len2)):0;
          const dx=t*r.dx-a,dz=t*r.dz-c;
          if(dx*nx+dz*nz<0)continue;
          reach=Math.min(reach,Math.hypot(dx,dz)-r.width/2-.65);
        }
      });
      // Keep the sign legible on tight lots with a shallow fascia.
      const scale=Math.max(.06,reach)/1.32;
      function quad(l,r,low,high,d1,d2,color,rect=flat) {
        const n=pos.length/3,c=new T.Color(color).convertSRGBToLinear();
        for(const [u,y,d] of [[l,low,d1],[r,low,d1],[r,high,d2],[l,high,d2]]) {
          pos.push(x+nz*u+nx*d*scale,y,z-nx*u+nz*d*scale);rgb.push(c.r,c.g,c.b);
        }
        const [a,b,cx,cy]=rect;
        uv.push(a/size,1-cy/sheet.height,cx/size,1-cy/sheet.height,cx/size,1-b/sheet.height,a/size,1-b/sheet.height);
        indices.push(n,n+1,n+2,n,n+2,n+3);
      }
      // Return the side faces to the facade. Local +u is the viewer's right.
      function reveal(u,low,high,near,far,color){
        const n=pos.length/3,c=new T.Color(color).convertSRGBToLinear();
        for(const [y,d] of [[low,far],[low,near],[high,near],[high,far]]){
          pos.push(x+nz*u+nx*d*scale,y,z-nx*u+nz*d*scale);
          rgb.push(c.r,c.g,c.b);uv.push(8/size,8/sheet.height);
        }
        indices.push(n,n+1,n+2,n,n+2,n+3);
      }
      const bottom=Math.max(b.base,ground(x,z));
      const h=Math.min(width*((local?.te||local?.ur) ? .25 : .20),large?5:1.85,b.height*.29);
      const half=width/2;
      const low=large?b.base+.69*b.height:Math.min(bottom+3.2,b.base+b.height-h-.1);
      if(low<bottom+1.8)continue;
      const out=large ? .65 : .34;
      quad(-half,half,low-.1,low+h+.09,out-.03,out-.03,0x25282d);
      quad(-half,half,low+h+.09,low+h+.09,out,0,0x828582);
      reveal(-half,low-.1,low+h+.09,out,0,0x383a3a);
      reveal(half,low-.1,low+h+.09,0,out,0x4d5050);
      quad(-half,half,low-.1,low-.1,0,out,0x292826);
      quad(-half,half,low,low+h,out,out,0xffffff,[sx+2,sy+2,sx+254,sy+62]);
      if(!large) {
        b.hasShop=true;
        quad(-half,half,bottom-.8,low,.13,.13,0x272727);
        quad(-half+.1,half-.1,bottom+.04,low-.05,.15,.15,0xffffff,[interior*sw+2,1,interior*sw+254,63]);
        // Keep the projecting entrance aligned with the door painted in the atlas.
        const door=(doorCenters[interior]-2)/252*(width-.2)-half+.1;
        const opening=(width-.2)*21/252;
        const metal=corporate||medical;
        const pier=metal?.15:Math.min(.34,width*.045);
        const stone=metal?0xc7d0ce:food?0x82513c:textile?0xdbc8a7:0xaca395;
        for(const side of [-1,1]){
          const u=side*half,inner=u-side*pier;
          quad(Math.min(u,inner),Math.max(u,inner),bottom-.15,low,.31,.31,stone);
          reveal(u,bottom-.15,low,side<0?.31:0,side<0?0:.31,0x524d47);
          reveal(inner,bottom,low,side<0?.15:.31,side<0?.31:.15,0x736257);
          if(!metal){
            for(let y=bottom+.45;y<low-.2;y+=.46)
              quad(Math.min(u,inner),Math.max(u,inner),y,y+.017,.32,.32,0x54493f);
          }
          const jamb=door+side*opening;
          quad(jamb-.035,jamb+.035,bottom,low-.26,.19,.19,metal?0xdce3e2:0x453124);
        }
        const step=metal?.72:.54;
        quad(-half,half,bottom+.04,bottom+.04,step,.11,0xc2b8aa);
        quad(-half,half,bottom-.16,bottom+.04,step,step,0x786f61);
        if(metal){
          // Brushed aluminium fascia and tinted glass over bank and clinic entries.
          const l=Math.max(-half,door-opening-.6),r=Math.min(half,door+opening+.6);
          quad(l,r,low-.16,low-.08,1.04,.16,0x819ea3);
          quad(l,r,low-.19,low-.16,1.04,1.04,0xd1dfde);
          for(const u of [l,r-.055])
            quad(u,u+.055,low-.12,low-.04,1.05,.15,0x454f52);
          quad(-half,half,low-.27,low-.22,.17,.17,0xb9c9ce);
        }else{
          const deep=Math.min(.8+.17*(seed%4),width*.25);
          const stripes=(food||textile)&&seed%3!==0?11:1;
          const drop=Math.min(.34,(low-bottom)*.12);
          for(let j=0;j<stripes;j++){
            const l=-half+j*width/stripes,r=-half+(j+1)*width/stripes;
            const tint=j%2?'#fff6dc':bg;
            quad(l,r,low-drop,low-.06,deep,.16,tint);
            quad(l,r,low-drop-.13,low-drop,deep,deep,tint);
          }
          // Dark underside and recessed warm lights under cafe awnings.
          quad(-half,half,low-.09,low-drop-.04,.17,deep,food?0x553426:0x464543);
          if(food)for(let u=-half+.6;u<half-.3;u+=1.4)
            quad(u-.14,u+.14,low-drop-.16,low-drop-.11,deep-.06,deep-.06,0xffdda4);
        }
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
