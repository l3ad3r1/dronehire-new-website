// District buildings use the supplied map outlines. Finishes and roof equipment
// are procedural, seeded by position so the same block survives every reload.
(function (root) {
  'use strict';

  function facadeTexture(T, style) {
    const n = 512, bytes = new Uint8Array(n * n * 4);
    let seed = 12636;
    const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
    function rect(x, y, width, height, rgb, brightness = 1) {
      const r = Math.min(255, (rgb >> 16) * brightness);
      const g = Math.min(255, ((rgb >> 8) & 255) * brightness);
      const b = Math.min(255, (rgb & 255) * brightness);
      for (let row = y; row < y + height; row++) {
        let i = (row * n + x) * 4;
        for (let col = 0; col < width; col++) {
          bytes[i++] = r; bytes[i++] = g; bytes[i++] = b; bytes[i++] = 255;
        }
      }
    }
    // Texture rows start at the bottom of each floor.
    if (style === 'roof') {
      for (let y = 0; y < n; y += 64) for (let x = 0; x < n; x += 64) {
        // Recessed expansion joints, with a sunlit lip on the opposite edge.
        const tone = .91 + random() * .09;
        rect(x, y, 64, 64, 0x958d81, tone);
        rect(x + 1, y + 1, 63, 63, 0xfff9ed, tone);
        rect(x + 2, y + 2, 62, 62, 0xe9e5d9, tone);
      }
      // Wrapped value noise keeps weathered concrete continuous across repeats.
      for (const size of [64, 16, 4]) {
        const count = n / size;
        const field = Array.from({length:count*count}, () => random() - .5);
        for (let y=0; y<n; y++) {
          const a = Math.floor(y/size)*count, b = (a+count)%field.length;
          const fy = y%size/size;
          for (let x=0; x<n; x++) {
            const left = Math.floor(x/size), right = (left+1)%count, fx = x%size/size;
            const low = field[a+left]*(1-fx) + field[a+right]*fx;
            const high = field[b+left]*(1-fx) + field[b+right]*fx;
            const shade = 1 + (low*(1-fy)+high*fy) * (size === 64 ? .16 : .08);
            const i = (y*n+x)*4;
            for (let c=i; c<i+3; c++) bytes[c] = Math.min(255,bytes[c]*shade);
          }
        }
      }
    } else if (style === 'glass') {
      // Adjacent panes share reflected silhouettes and vary in blind height.
      const skyline = Array.from({length:8}, () => 19 + Math.floor(random()*20));
      for (let y = 0; y < n; y += 64) for (let x = 0; x < n; x += 32) {
        const brightness = .82 + random() * .25;
        rect(x, y, 32, 64, 0x273846);
        rect(x + 1, y + 1, 30, 12, 0x455966, brightness);
        for (let j = 14; j < 63; j++) {
          rect(x + 1, y + j, 30, 1, 0x88b0c7, brightness * (.78 + j * .005));
        }
        const horizon = skyline[x >> 6] - (y >> 6)*3;
        if (horizon > 14) rect(x+1,y+14,30,horizon-14,0x56788a,brightness);
        if (random() < .26) {
          const blind = 28 + Math.floor(random()*24);
          rect(x+2,y+blind,28,62-blind,0xa4afb0,brightness);
          for (let j=blind; j<62; j+=3) rect(x+2,y+j,28,1,0x829092,brightness);
        }
        rect(x+1,y+14,1,48,0xcee4e6,brightness);
        rect(x+2,y+60,28,3,0x374e5a,brightness);
        rect(x, y, 1, 64, 0xb2c5c8);
        rect(x, y + 13, 32, 1, 0xb8c5c8);
        if (x % 128 === 0) rect(x, y, 3, 64, 0xcfd8d6);
      }
    } else {
      // Each row is a different elevation. Eight bays vary blinds, vents and shutters.
      for (let y = 0; y < n; y += 64) for (let x = 0; x < n; x += 64) {
        const row = style === 'ribbon' ? -1 : y / 64;
        const fill = (u,v,w,h,c,b=1) => rect(x+u,y+v,w,h,c,b);
        fill(0,0,64,64,0xfffcf5,.9 + random()*.1);
        if (row === 6 || row === 7) {
          // Ground floor parking bays or corrugated metal shop shutters.
          fill(3,0,58,52,0x67645e);
          fill(5,0,54,48,0x22282c);
          if (row === 7) {
            const raised = random() < .42 ? 19 : 0;
            for (let v=raised; v<47; v+=3) {
              fill(6,v,52,2,0x9ba1a0);
              fill(6,v+2,52,1,0x697779);
            }
            fill(0,51,64,6,0x8a6854);
          } else {
            fill(8,0,3,39,0x605f57);
            fill(11,0,47,11,0x424343);
            fill(13,36,21,1,0xbdbca9);
          }
          continue;
        }
        if (row === 3 || row === 4) {
          const stone = row === 4, step = stone ? 8 : 4;
          fill(0,0,64,64,0xb5ada1);
          for(let y=0;y<64;y+=step) for(let u=-step*(y/step%2);u<64;u+=2*step) {
            const start=Math.max(0,u), end=Math.min(64,u+step*2-1);
            fill(start,y,end-start,step-1,stone?0xf1eae1:0xffebd8,.73+random()*.27);
          }
        }
        fill(0,57,64,4,0xc8c2b5);
        fill(0,61,64,1,0x867d70);
        const left = [12,5,8,16,15,10][row] || 0, width = 64-2*left;
        const low = row === 1 ? 4 : 14, high = row === 3 ? 44 : 51;
        fill(left,low,width,high-low,0x303b41);
        const light = .48 + random()*.62;
        for (let v=low+2; v<high-3; v++) {
          fill(left+2,v,width-4,1,0x7597a6,light*(.72+.48*(v-low)/(high-low)));
        }
        if (random()<.35) {
          const fabric = .55+random()*.4;
          fill(left+3,low+2,11,high-low-6,0xd9c8ab,fabric);
          for (let i=4;i<14;i+=3) fill(left+i,low+2,1,high-low-6,0xa79983,fabric);
        }
        fill(left+2,high-6,width-4,3,0x34434a,light);
        fill(left+2,low+2,1,high-low-5,0xcbd3ce);
        fill(left,low-4,width,2,0x69635b);
        fill(left,low-2,width,1,0xfff6dc);
        fill(31,low,2,high-low,0xa8aeaa);
        fill(left,low-1,width,1,0x968b7c);
        if (row === 4) {
          // Recessed arched openings and a contrasting surround.
          for(let i=0;i<12;i++){
            const w=Math.round(17*Math.sqrt(1-i*i/144));
            fill(32-w,40+i,w*2,1,0x3c4544);
            fill(30-w,40+i,2,1,0xfff4df);fill(32+w,40+i,2,1,0xfff4df);
          }
          for(let i=20;i<49;i+=6)fill(i,14,1,26,0x252e2b);
        } else if (row === 1 || row === 2) {
          fill(0,0,64,6,0x756f66);
          fill(0,5,64,5,0xfffcf6);
          if (row === 2) fill(2,10,60,13,0x587983);
          for(let i=2;i<62;i+=row===1?5:20)fill(i,10,1,14,0x403d39);
          fill(1,23,62,2,0x343d3d);
          fill(0,52,64,5,0x7c7a71);
        } else if (row === 5) {
          for(let i=0;i<5;i++)fill(51,7+i*10,9,6,0x75695e);
          fill(6,50,44,5,0xfffbeb);fill(6,46,44,4,0x6c6e68);
        } else if (row >= 0 && random() < .42) {
          fill(42,3,18,10,0x736e6a);fill(43,6,17,9,0xe0deda);
          for(let j=0;j<4;j++)fill(51,7+2*j,8,1,0x666d6b);
        }
      }
    }
    // Rain marks collect below sills and at roof joints. Precompute the
    // column profiles so this stays a single texture upload per finish.
    const runoff = Array.from({length:n}, () => 0);
    if (style !== 'glass') {
      for (let x=0; x<n; x+=64) {
        for (let k=0; k<9; k++) {
          const center=x+Math.floor(random()*64), width=1+Math.floor(random()*4);
          const strength=.025+random()*.085;
          for (let d=-width; d<=width; d++) runoff[(center+d+n)%n] += strength*(1-Math.abs(d)/(width+1));
        }
      }
    }
    for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
      const i=(y*n+x)*4, floorY=y%64;
      let noise=.93+random()*.07;
      if (style === 'roof') {
        const joint=Math.min(x%64,63-x%64,floorY,63-floorY);
        noise *= 1 - runoff[x] * Math.exp(-joint/7);
      } else if (style !== 'glass') {
        // Streaks taper into plaster beneath the sill, with cleaner lintels.
        noise *= 1 - runoff[x] * (floorY<14 ? .35+.65*floorY/14 : .16);
      }
      bytes[i] *= noise; bytes[i+1] *= noise; bytes[i+2] *= noise;
    }
    const map = new T.DataTexture(bytes, n, n, T.RGBAFormat);
    map.encoding = T.sRGBEncoding;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.generateMipmaps = true;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.magFilter = T.LinearFilter;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return map;
  }

  root.createDistrictBuildings = function (T, scene, buildings) {
    const group = new T.Group(), batches = new Map();
    group.name = 'Hyderabad • building footprints';
    const materials = { skyline: new T.MeshLambertMaterial({ vertexColors: true }) };
    const cells = new Map();
    for (const style of ['glass', 'ribbon', 'residential', 'roof']) {
      const glass = style === 'glass';
      materials[style] = new T.MeshPhongMaterial({
        map: facadeTexture(T, style), vertexColors: true,
        specular: glass ? 0x7393a3 : 0x101010, shininess: glass ? 65 : 7,
      });
    }
    // Keep all masonry styles in a single draw batch. The vertical UV stores
    // a row number and a continuous count of floors within that row.
    materials.residential.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        float row = floor(vUv.y / 128.);
        vec2 panel = vec2(vUv.x + floor(vUv.y) * .375, (row + .02 + fract(vUv.y)*.96)/8.);
        diffuseColor *= mapTexelToLinear(texture2D(map,panel));
      `);
    };
    // Slightly uneven curtain-wall glass bends the reflected sky per pane.
    const daylight=scene.userData.daylight;
    if(daylight)materials.glass.defines={REFLECT_CLOUDS:1};
    materials.glass.onBeforeCompile = shader => {
      if(daylight){
        shader.uniforms.clouds=daylight.clouds;
        shader.uniforms.drift=daylight.drift;
        shader.uniforms.heightShift=daylight.heightShift;
        shader.fragmentShader='uniform sampler2D clouds; uniform float drift, heightShift;\n'+shader.fragmentShader;
      }
      shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_fragment>', `
        vec3 reflected = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
        vec2 pane = vUv * vec2(16., 8.);
        vec2 local = fract(pane) - 0.5;
        float bend = sin(dot(mod(floor(pane), 16.), vec2(2.17, 1.31)));
        float elevation = reflected.y + 0.025 * bend + 0.018 * local.x * local.y;
        float sky = smoothstep(-0.28, 0.16, elevation);
        float glancing = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
        float cloud=1.;
        #ifdef REFLECT_CLOUDS
          vec2 cloudUV=reflected.xz/(max(elevation,0.)+.045)*.19+vec2(drift,heightShift);
          float density=texture2D(clouds,cloudUV).r;
          cloud=.84+.57*smoothstep(.445,.655,density)*smoothstep(.055,.22,elevation);
          vec3 skyTint=mix(vec3(.72,.78,.82),vec3(.24,.52,.85),smoothstep(0.,.52,elevation));
          float paneMask=1.-smoothstep(.41,.49,max(abs(local.x),abs(local.y)));
          outgoingLight+=skyTint*sky*cloud*paneMask*(.045+.17*glancing);
        #endif
        outgoingLight += diffuseColor.rgb * (0.12 + sky * 0.58 * cloud + glancing * 0.7);
      `);
    };
    // Match the distant silhouette to the exact roof ring. Use the average
    // cladding colour instead of resolving subpixel windows on distant walls.
    const averages = new Map();
    function finishTone(style, pattern=0) {
      const key=style+pattern;
      if(!averages.has(key)){
        const bytes=materials[style].map.image.data;
        const rows=style==='residential'?8:1;
        const span=bytes.length/rows;
        const offset=rows===1?0:pattern*span;
        let r=0,g=0,b=0;
        for(let i=offset;i<offset+span;i+=16){
          r+=bytes[i];g+=bytes[i+1];b+=bytes[i+2];
        }
        const scale=16/(span*255);
        const tone=new T.Color(r*scale,g*scale,b*scale).convertSRGBToLinear();
        if(style==='glass')tone.multiplyScalar(1.5);
        averages.set(key,tone);
      }
      return averages.get(key);
    }
    function batch(cell, style) {
      const key = cell + '/' + style;
      if (!batches.has(key)) batches.set(key, { cell, style, points: [], colors: [], uv: [], indices: [] });
      return batches.get(key);
    }
    function vertex(b, x, y, z, u, v, color, shade) {
      b.points.push(x, y, z);
      if (b.style !== 'skyline') b.uv.push(u, v);
      b.colors.push(color.r * shade, color.g * shade, color.b * shade);
    }
    function side(b, a, c, bottom, top, color, u, v, shade, upperA = a, upperC = c, u0 = 0, v0 = 0) {
      const i = b.points.length / 3;
      vertex(b, a.x, bottom, a.y, u0, v0, color, shade);
      vertex(b, c.x, bottom, c.y, u0+u, v0, color, shade);
      vertex(b, upperC.x, top, upperC.y, u0+u, v0+v, color, 1);
      vertex(b, upperA.x, top, upperA.y, u0, v0+v, color, 1);
      b.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    // Sample only the building sections of the original Commons photographs.
    // Corners in source pixels, bottom left clockwise in UV space. Keep the
    // underlying wall visible until its local photo has decoded.
    const crops = {
      cyber: [640, 388,297, 608,295, 608,171, 388,171],
      ikea: [640, 321,383, 497,405, 497,348, 321,294],
      inorbit: [720, 83,565, 606,719, 599,498, 98,286]
    };
    function photo(id, a, c, bottom, top, start, end, u0=0, u1=1) {
      if (!materials[id]) {
        const mat = materials[id] = new T.MeshBasicMaterial({visible:false});
        mat.map = new T.TextureLoader().load('photos/'+id+'.jpg', () => { mat.visible=true; });
        mat.map.encoding=T.sRGBEncoding;
        mat.map.anisotropy=4;
      }
      const [h,lx,ly,rx,ry,tx,ty,sx,sy] = crops[id];
      const b=batch('photo',id), i=b.points.length/3;
      const outward=new T.Vector2(a.y-c.y,c.x-a.x).normalize().multiplyScalar(.24);
      for (const [t,y,u,upper] of [[start,bottom,u0,false],[end,bottom,u1,false],[end,top,u1,true],[start,top,u0,true]]) {
        const p=a.clone().lerp(c,t).add(outward);
        const x=upper?sx+(tx-sx)*u:lx+(rx-lx)*u;
        const v=upper?sy+(ty-sy)*u:ly+(ry-ly)*u;
        vertex(b,p.x,y,p.y,x/960,1-v/h,silver,1);
      }
      b.indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    function surface(b, ring, triangles, top, color) {
      const first = b.points.length / 3;
      for (const p of ring) vertex(b, p.x, top, p.y, p.x / 12, p.y / 12, color, 1);
      // Almost collinear survey points can invert at GPU (float32) precision.
      for (const [a, c, d] of triangles) {
        const p = ring[a], q = ring[c], r = ring[d];
        const x = Math.fround(p.x), y = Math.fround(p.y);
        const area = (Math.fround(q.x)-x)*(Math.fround(r.y)-y) - (Math.fround(q.y)-y)*(Math.fround(r.x)-x);
        if (area > 0) b.indices.push(first + a, first + d, first + c);
      }
    }
    const palette = colors => colors.map(c => new T.Color(c).convertSRGBToLinear());
    const plaster = palette([0xfffef8, 0xffedd4, 0xf3d1be, 0xe3e5de, 0xeae3cb, 0xdbe5e9, 0xe9bcc1]);
    const glazing = palette([0xd5ebff, 0xa8ffdb, 0x82929d, 0xfffcef, 0x8cceed,
      0xeec489, 0xffdbb8, 0xbdecbe, 0xa6a8c8, 0xf8f8df]);
    glazing[5].r *= 2;
    glazing[6].r *= 1.65;
    const concrete = palette([0xd3ccc1, 0xe5dfd5, 0xb3b4b1, 0xf4ede2, 0xb8b0a9]);
    const [blue, yellow, sandstone, copper, teal, silver] =
      palette([0x0064be, 0xffdb15, 0xffcb90, 0xca633f, 0x9ae8df, 0xffffff]);
    const [slate, steel, bronze, stone] = palette([0x32434b, 0x869496, 0xa06a48, 0xd5b18c]);
    const trims = [silver, slate, sandstone, steel, bronze, stone];
    function towerWall(walls, roof, a, c, base, top, tint, trim, floors, length, pattern) {
      const height = top - base;
      if (pattern === 0 || pattern === 1) {
        const bays = Math.max(1, Math.round(length / (pattern ? 22 : 12)));
        for (let i = 0; i < bays; i++) {
          const left = a.clone().lerp(c,i/bays);
          const right = a.clone().lerp(c,(i+1)/bays);
          const split = left.clone().lerp(right,pattern ? .82 : .92);
          side(walls,left,split,base,top,tint,length/bays/30,floors/8,.47);
          side(roof,split,right,base,top,trim,.125,height/12,.68);
        }
      } else {
        const tiers = pattern === 2 ? Math.ceil(floors/2) : 3;
        const band = Math.min(height/tiers*.2,pattern===2 ? .85 : 1.9);
        for (let i = 0; i < tiers; i++) {
          const lo = base + height*i/tiers, hi = base + height*(i+1)/tiers;
          side(walls,a,c,lo,hi-band,tint,length/27,Math.max(1,Math.round(floors/tiers))/8,.62);
          side(roof,a,c,hi-band,hi,trim,length/12,.1,.75);
        }
      }
    }
    function rooftopPlant(roof, center, direction, top, radius, id) {
      const size = Math.min(radius*.7, 16);
      const point = (x,z) => new T.Vector2(center.x + size*(x*direction.x-z*direction.y),
        center.y + size*(x*direction.y+z*direction.x));
      function block(x,z,w,d,lo,hi,wall,cap) {
        const corners = [point(x-w,z-d),point(x-w,z+d),point(x+w,z+d),point(x+w,z-d)];
        for (let j=0;j<4;j++) side(roof,corners[j],corners[(j+1)%4],top+lo,top+hi,wall,1,.25,.45);
        surface(roof,corners,[[0,2,1],[0,3,2]],top+hi,cap);
      }
      if (size > 7 && id % 11 === 0) {
        block(0,0,1,1,0,.25,steel,slate);
        for (const x of [-.3,.3]) block(x,0,.09,.53,.25,.35,silver,silver);
        block(0,0,.21,.08,.25,.35,silver,silver);
        for (const sign of [-1,1]) {
          block(0,sign*.9,.92,.025,.25,.34,yellow,yellow);
          block(sign*.9,0,.025,.87,.25,.34,yellow,yellow);
        }
      } else {
        block(-.61,0,.31,.91,0,2.35,steel,concrete[0]);
        block(.38,0,.56,.95,0,.22,slate,steel);
        for (const x of [.13,.62]) for (const z of [-.64,0,.64]) {
          block(x,z,.19,.25,.22,1.34,concrete[3],slate);
          block(x,z,.08,.12,1.34,1.49,steel,steel);
        }
      }
    }
    // Landmark panels reuse the district's cladding and glazing batches.
    function ikeaFront(a,c,length) {
      return length>70 && length<80 && a.x>-1080 && c.x>-1080;
    }
    function landmarkWall(landmark, walls, roof, a, c, base, height, length) {
      const panel = (from, to, color, start = 0, end = 1) => {
        const glass = color === teal || color === glazing[0];
        const span = (end - start) * length;
        side(glass ? walls : roof, a.clone().lerp(c, start), a.clone().lerp(c, end),
          base + height * from, base + height * to, color,
          span / (glass ? 28 : 12), glass ? Math.max(1, Math.round(height * (to - from) / 4)) / 8 : 1, .73);
      };
      if (landmark === 'deccan') {
        // The mapped ring opens into two long, glazed courtyard walls.
        const court=length>45;
        const count=Math.max(1,Math.round(length/(court?5.2:3.5)));
        panel(0,.08,bronze);
        panel(.94,1,copper);
        const inset=new T.Vector2(c.y-a.y,a.x-c.x).multiplyScalar(.42/length);
        for(let i=0;i<count;i++){
          const start=i/count,end=(i+1)/count;
          const gap=(court?.10:.31)/count;
          panel(.08,.94,copper,start,start+gap);
          panel(.08,.94,copper,end-gap,end);
          const l=a.clone().lerp(c,start+gap),r=a.clone().lerp(c,end-gap);
          const u=l.clone().add(inset),v=r.clone().add(inset);
          const lo=base+.08*height,hi=base+.94*height;
          side(roof,l,u,lo,hi,bronze,.06,2,.5);
          side(roof,v,r,lo,hi,bronze,.06,2,.5);
          side(walls,u,v,lo,hi,glazing[2],court?.21:.07,1,.65);
          for(let row=1;row<8;row++){
            const y=lo+(hi-lo)*row/8;
            side(roof,l,r,y-.12,y+.12,court?steel:copper,.3,.04,.8);
          }
        }
      } else if (landmark === 'ikea') {
        panel(0, .26, glazing[0]);
        panel(.26, .32, yellow);
        panel(.32, 1, blue);
        if (length > 32 && !ikeaFront(a,c,length)) {
          // Plain yellow block lettering on the broad blue elevations.
          const letters = ['11101100101111001110','01001101001100011011','01001110001110011111',
            '01001101001100011011','11101100101111011011'];
          const size = Math.min(length / 27, height * .082);
          const offset = new T.Vector2(a.y - c.y, c.x - a.x).multiplyScalar(.14 / length);
          const edge = x => a.clone().lerp(c, .5 + (x - 10) * size / length).add(offset);
          letters.forEach((row, y) => {
            const bottom = base + height * .66 + (1.5 - y) * size;
            for (let x = 0; x < row.length; x++) {
              if (row[x] === '1') side(roof, edge(x), edge(x + 1), bottom, bottom + size, yellow, .1, .1, 1);
            }
          });
        }
      } else if (landmark === 'inorbit') {
        panel(0, .26, teal);
        panel(.26, .31, silver);
        const spans = Math.max(1, Math.round(length / 21));
        for (let i = 0; i < spans; i++) {
          panel(.31, .94, i % 2 ? copper : sandstone, i / spans, (i + .73) / spans);
          panel(.31, .94, glazing[0], (i + .73) / spans, (i + 1) / spans);
        }
        panel(.94, 1, copper);
      } else if (landmark === 'pearl') {
        // Cyber Pearl I and II share red stone piers and broad reflective bays.
        const bays = Math.max(1, Math.round(length / 15));
        panel(0, .14, glazing[0]);
        for (let i = 0; i < bays; i++) {
          panel(.14, .95, copper, i/bays, (i+.18)/bays);
          panel(.14, .95, teal, (i+.18)/bays, (i+.92)/bays);
          panel(.14, .95, copper, (i+.92)/bays, (i+1)/bays);
        }
        panel(.95, 1, copper);
      } else if (landmark === 'westin') {
        const rooms = Math.max(1, Math.round(length / 4.4));
        panel(0, .12, teal);
        for (let i = 0; i < rooms; i++) {
          panel(.12, .93, stone, i/rooms, (i+.24)/rooms);
          panel(.12, .93, glazing[0], (i+.24)/rooms, (i+1)/rooms);
        }
        panel(.93, .95, concrete[3]);
        panel(.95, 1, stone);
      } else if (landmark === 'trident') {
        const levels = Math.max(1, Math.round(height / 4));
        for (let i = 0; i < levels; i++) {
          panel(i/levels, (i+.89)/levels, glazing[0], 0, .76);
          panel((i+.89)/levels, (i+1)/levels, concrete[3], 0, .76);
        }
        panel(0, 1, concrete[1], .76, 1);
      } else if (landmark === 'sattva') {
        const spans = Math.max(1, Math.round(length / 14));
        for (let i = 0; i < spans; i++) {
          panel(0, .96, teal, i / spans, (i + .93) / spans);
          panel(0, .96, silver, (i + .93) / spans, (i + 1) / spans);
        }
        panel(.96, 1, silver);
      } else {
        // T-Hub: shift each glazed tier as a whole so the corners meet.
        const shift = Math.min(height * .06, 1.6);
        const levels = [[0,0],[.3,shift],[.33,shift],[.66,-shift],[.69,-shift],[1,0]];
        const moved = (p, dx) => new T.Vector2(p.x + dx, p.y - dx * .6);
        for (let i = 1; i < levels.length; i++) {
          const [lo, dx] = levels[i-1], [hi, dx2] = levels[i];
          side(i % 2 ? walls : roof, moved(a, dx), moved(c, dx), base + height*lo, base + height*hi,
            i % 2 ? glazing[0] : silver, length / 28, Math.max(1, Math.round(height * (hi-lo) / 3.7)) / 8,
            .68, moved(a, dx2), moved(c, dx2));
        }
      }
    }
    const panelBlue = palette([0x224664,0x295373]);
    const tanks = palette([0x313538, 0x3c4141, 0x294863, 0xe6e4d7]);
    const tankFaces = [[0,2,1],[0,3,2],[0,4,3],[0,5,4],[0,6,5],[0,7,6]];
    function waterTank(roof, center, top, radius, tint) {
      const ring = [];
      for (let j = 0; j < 8; j++) {
        const angle = -j * Math.PI / 4;
        ring.push(new T.Vector2(center.x + Math.cos(angle) * radius, center.y + Math.sin(angle) * radius));
      }
      const cap = top + radius * 2.1;
      for (let j = 0; j < 8; j++) side(roof, ring[j], ring[(j+1)%8], top, cap, tint, .08, .12, .56);
      surface(roof, ring, tankFaces, cap, tint);
    }
    const aged = palette([0xbca38c,0xf0c58f,0xd7b694,0xcbad88,0xd5cbba,0xe3a68c,0xbaa7a3,0xf2e4c9]);
    const apartments = palette([0xfcefdc,0xe4dbd0,0xc5d7ce,0xf1d4b6,0xe2e7ed,0xf7f3e3,0xd7b1a0,0xe3d5b9]);
    const brick = palette([0xbf704e,0xcd8065,0xb3836e,0xb86e53]);
    const heritage = palette([0xd5be9c,0xb7a389,0xd3bb93,0xf2dfb3]);
    const painted = new Map();
    function recorded(value, fallback) {
      if (!value) return fallback;
      if (!painted.has(value)) painted.set(value,new T.Color(value).convertSRGBToLinear());
      return painted.get(value);
    }
    // Pair the upper face with a darker soffit so the overhang works from
    // both a drone and a street camera. Reuse the concrete batch throughout.
    function ledge(roof,l,r,u,v,y,depth,tint){
      side(roof,u,v,y-depth,y,tint,1,.04,.54);
      side(roof,l,u,y-depth,y,tint,.1,.04,.54);
      side(roof,v,r,y-depth,y,tint,.1,.04,.54);
      side(roof,u,v,y,y,tint,1,.1,.94,l,r);
      side(roof,l,r,y-depth,y-depth,slate,1,.1,.55,u,v);
    }
    // A short projected stack along the broad elevation. Rail patterns on the
    // remaining elevations stay in the atlas to bound geometry on dense tiles.
    function balconies(roof,a,c,length,base,step,floors,trim,tint,id,shop){
      const normal=new T.Vector2(a.y-c.y,c.x-a.x).multiplyScalar(.82/length);
      const span=Math.min(.79,6.8/length);
      const start=.08+(1-span-.16)*((id>>>9)%3)/2;
      const l=a.clone().lerp(c,start), r=a.clone().lerp(c,start+span);
      const u=l.clone().add(normal),v=r.clone().add(normal);
      for(let k=1;k<Math.min(7,floors);k++){
        const y=base+k*step;
        if(shop&&y-base<4.5)continue;
        ledge(roof,l,r,u,v,y+.1,.24,tint);
        const rail=(id&1) ? .68 : .92;
        side(roof,u,v,y+.1,y+rail,trim,1,.09,.7);
        side(roof,l,u,y+.1,y+1,trim,.1,.09,.7);
        side(roof,v,r,y+.1,y+1,trim,.1,.09,.7);
        side(roof,u,v,y+.92,y+1,tint,1,.02,.7);
      }
    }
    function pitchedRoof(roof,ring,top,rise,tint,shape){
      const middle=new T.Vector2();
      for(const p of ring)middle.add(p);
      middle.multiplyScalar(.25);
      const ridge=ring.map(p=>middle.clone());
      if(shape==='skillion'){
        // Split the sloping cap into two faces with matching edge heights.
        const heights=[top-rise,top-rise,top,top];
        for(let i=0;i<4;i++){
          const j=(i+1)%4, first=roof.points.length/3;
          for(const k of [i,j])vertex(roof,ring[k].x,top-rise,ring[k].y,k,0,tint,.7);
          for(const k of [j,i])vertex(roof,ring[k].x,heights[k],ring[k].y,k,1,tint,1);
          roof.indices.push(first,first+1,first+2,first,first+2,first+3);
        }
        const first=roof.points.length/3;
        ring.forEach((p,i)=>vertex(roof,p.x,heights[i],p.y,p.x/10,p.y/10,tint,1));
        roof.indices.push(first,first+1,first+2,first,first+2,first+3);
        return;
      }
      if(shape==='gabled'||shape==='half-hipped'){
        const start=ring[0].distanceToSquared(ring[1])<ring[1].distanceToSquared(ring[2])?0:1;
        for(const i of [start,start+2]){
          const next=(i+1)%4;
          ridge[i].copy(ring[i]).lerp(ring[next],.5).lerp(middle,shape==='gabled'?0:.25);
          ridge[next].copy(ridge[i]);
        }
      }
      for(let i=0;i<4;i++){
        const next=(i+1)%4;
        side(roof,ring[i],ring[next],top-rise,top,tint,ring[i].distanceTo(ring[next])/7,.7,.86,ridge[i],ridge[next]);
      }
    }
    // Mapped footprints supply the outer walls. Arcade proportions and roof
    // ornaments are visual estimates, in the original tile-local metre frame.
    function civicBuilding(building,ring,triangles,roof){
      const {name,base,height}=building;
      const mosque=name==='Mecca Masjid', museum=name==='Salarjung Museum';
      const [wall,trim,shadow,metal]=palette(mosque?
        [0xa99781,0xcfc0a6,0x322f2a,0x968063]:[0xfff7e6,0xdacbad,0x344d5b,0xb18d48]);
      const top=base+height;
      const crowns=building.crowns=[];
      function dome(x,z,r,drum){
        const point=(angle,d)=>new T.Vector2(x+Math.cos(angle)*d,z-Math.sin(angle)*d);
        const profile=[[0,r],[drum,r],[drum+.12*r,1.1*r],[drum+.2*r,r],
          [drum+.5*r,.96*r],[drum+.78*r,.82*r],[drum+1.03*r,.55*r],
          [drum+1.22*r,.16*r],[drum+1.28*r,.13*r],[drum+1.62*r,0]];
        crowns.push({x,z,r:r*1.1,top:top+profile.at(-1)[0]});
        for(let i=0;i<24;i++){
          const a=i*Math.PI/12,b=(i+1)*Math.PI/12;
          for(let j=1;j<profile.length;j++){
            const [y,d]=profile[j-1],[h,e]=profile[j];
            side(roof,point(a,d),point(b,d),top+y,top+h,j>=8?metal:j===2?trim:wall,
              .2,.3,.8,point(a,e),point(b,e));
          }
        }
      }
      for(let j=0;j<ring.length;j++){
        const a=ring[j],b=ring[(j+1)%ring.length],len=a.distanceTo(b);
        if(len<.01)continue;
        const out=new T.Vector2(a.y-b.y,b.x-a.x).normalize();
        const pt=(t,d)=>a.clone().lerp(b,t).addScaledVector(out,d);
        side(roof,a,b,base-5,top,wall,len/10,height/12,.72);
        const front=mosque&&out.x>.95&&len>55;
        const rows=front?1:mosque?2:museum?3:7;
        const bays=front?5:Math.floor(len/(museum?5.2:4.1));
        for(let row=0;row<rows;row++){
          const step=height*.88/rows,lo=base+height*.035+row*step;
          side(roof,pt(0,.14),pt(1,.14),lo+step*.92,lo+step,trim,len/8,.1,.65);
          for(let k=0;k<bays;k++){
            const mid=(k+.5)/bays,w=(front?.42:.31)/bays;
            const h=lo+step*(front?.65:.61);
            side(roof,pt(mid-w,.09),pt(mid+w,.09),lo,h,shadow,.3,.4,.38);
            for(let m=0;m<6;m++){
              const span=t=>w*(mosque?1-t*t:Math.sqrt(1-t*t));
              const u=span(m/6),v=span((m+1)/6);
              side(roof,pt(mid-u,.09),pt(mid+u,.09),h+step*.26*m/6,h+step*.26*(m+1)/6,
                shadow,.2,.05,.86,pt(mid-v,.09),pt(mid+v,.09));
            }
            if(!front)side(roof,pt(mid-.014/bays,.11),pt(mid+.014/bays,.11),lo,h,trim,.04,.2,.75);
          }
        }
        side(roof,pt(0,.23),pt(1,.23),top-.85,top,trim,len/9,.1,.75);
      }
      surface(roof,ring,triangles,top,trim);
      if(mosque){
        for(const [x,z] of [[-717,952],[-722,1010]])dome(x,z,2.7,5);
      }else if(museum){
        dome(27,-239,9,3);
        for(const [x,z] of [[-23,-232],[72,-254]])dome(x,z,4,2);
      }else{
        dome(-1141,513,13,6);
        for(const x of [-1194,-1120])for(const z of [431,461,565,595])dome(x,z,5,2);
      }
    }
    for (const building of buildings) {
      const { points, base, height, kind, name, areaName } = building;
      const profile = building.profile || {};
      if (points.length < 3 || height <= 0) continue;
      const ring = points.map(([x,z]) => new T.Vector2(x,z));
      if (ring[0].equals(ring[ring.length - 1])) ring.pop();
      if (!T.ShapeUtils.isClockWise(ring)) ring.reverse();
      const triangles = T.ShapeUtils.triangulateShape(ring, []);
      if (!triangles.length) continue;
      const first = ring[0], top = base + height;
      const cell = Math.floor((first.x+1250)/500) + ',' + Math.floor((first.y+1250)/500);
      const seed = Math.imul(Math.round(first.x * 10), 73856093) ^ Math.imul(Math.round(first.y * 10), 19349663);
      const id = (building.styleSeed ?? (seed ^ (seed >>> 16))) >>> 0;
      const area = Math.abs(T.ShapeUtils.area(ring));
      const office = /office|commercial|tech park|business|t-hub|corporate|cyber|mindspace/i.test(kind + ' ' + name + ' ' + (profile.style || ''));
      const housing = /apartment|residential|house|hostel|dormitory/i.test(kind);
      const landmark = name && (name==='TCS Deccan Park' ? 'deccan' : /\bikea\b/i.test(name) ? 'ikea' : /inorbit/i.test(name) ? 'inorbit'
        : /^Cyber Pearl II?$/i.test(name) ? 'pearl' : /^Westin Hotel$/i.test(name) ? 'westin'
        : /^Trident$/i.test(name) ? 'trident' : /sattva knowledge|knowledge city/i.test(name) ? 'sattva' : /\bt[- ]?hub\b/i.test(name) ? 'thub' : '');
      // This footprint is labelled with a Cyber Towers tenant in the source tile.
      const cyber = name === 'PeopleLink Unified Communications Pvt.Ltd' && ring.length===25;
      const old = areaName==='old'||areaName==='fort';
      const material = profile.material || '';
      const retail = building.hasShop || /retail|shop|market/.test(kind+' '+profile.style);
      const style = landmark || material==='glass' ? 'glass' :
        !material && !housing && (office || (!old && height>22 && area>500)) && height>8
          ? (id%4 ? 'glass' : 'ribbon') : 'residential';
      const domestic=style==='residential';
      const pattern = material==='brick' ? 3 : /stone|limestone/.test(material) ? 4 :
        material ? 0 : old ? [0,3,4,5,0,5,1][id%7] : height>9
          ? [1,2,2,5,0,1][id%6] : [0,0,3,5,1,5,0][id%7];
      const tints = style==='glass' ? glazing : pattern===3 ? brick : pattern===4 ? heritage :
        old ? aged : areaName==='west' ? apartments : plaster;
      const civic=name==='Telangana Secretariat'||name==='Salarjung Museum'||name==='Mecca Masjid';
      // Preserve distinctive features, photographed panels and non-flat roofs.
      const fixed=landmark||cyber||civic||profile.roofShape;
      const key=fixed?'landmarks':cell;
      const walls = batch(key, style), roof = batch(key, 'roof');
      if(civic){
        civicBuilding(building,ring,triangles,roof);
        continue;
      }
      const tint = recorded(profile.color,tints[(id >>> 5) % tints.length]);
      const large = area > 740 && height > 12;
      const roofTint = recorded(profile.roofColor,large ? [steel,stone,concrete[2],concrete[4]][(id >>> 6) % 4] : concrete[(id >>> 3) % concrete.length]);
      if(!fixed){
        if(!cells.has(cell))cells.set(cell,{bounds:new T.Box2(),near:[],detailed:true});
        const bounds=cells.get(cell).bounds;
        const shell=batch(cell,'skyline');
        const wallColor=tint.clone().multiply(finishTone(style,domestic?pattern:0));
        for(let j=0;j<ring.length;j++){
          const a=ring[j],b=ring[(j+1)%ring.length];
          bounds.expandByPoint(a);
          side(shell,a,b,base-5,top,wallColor,0,0,.53);
        }
        surface(shell,ring,triangles,top,roofTint.clone().multiply(finishTone('roof')));
      }
      const trim = trims[(id >>> 9) % trims.length];
      const floorCount = Math.max(1, Math.min(110, Math.round(Number(profile.levels) || height/(domestic?3.15:3.85))));
      // Keep dense satellite blocks in the existing facade batches. A single
      // wall quad per edge avoids multiplying balcony and utility geometry.
      if(profile.compact){
        for(let j=0;j<ring.length;j++){
          const a=ring[j],c=ring[(j+1)%ring.length],len=a.distanceTo(c);
          const bays=Math.max(1,Math.round(len/3.3));
          side(walls,a,c,base,top,tint,bays/(domestic?8:16),floorCount/(domestic?1:8),
            .55,a,c,((id+j)%8)/8,domestic?pattern*128:0);
          side(roof,a,c,base-4,base,roofTint,len/12,.33,.33);
        }
        surface(roof,ring,triangles,top,roofTint);
        continue;
      }
      const pitch=!landmark && ring.length===4 && /^(gabled|pyramidal|half-hipped|skillion)$/.test(profile.roofShape)
        ? Math.min(height*.29,Math.sqrt(area)*.18,4) : 0;
      const crown = pitch || (domestic ? height>4 && id%4!==0 ? .4 + (id%5)*.08 : 0 :
        Math.min(height*.12,.6+(id%5)*.95));
      const parking = domestic && !retail && !old && height>9 && area>120 && id%3!==0;
      const podium = (parking || retail) && floorCount>1 && height>5;
      let longest=0, front=0;
      for(let j=0;j<ring.length;j++){
        const len=ring[j].distanceTo(ring[(j+1)%ring.length]);
        if(len>longest){longest=len;front=j;}
      }
      for (let j = 0; j < ring.length; j++) {
        const a = ring[j], c = ring[(j + 1) % ring.length];
        const length = a.distanceTo(c);
        if (length < .02) continue;
        if (cyber) {
          side(roof,a,c,base,top,copper,length/12,height/12,.75);
          // Leave the two recessed entrances clear. Each three-storey band
          // wraps continuously across three adjacent sections of the curve.
          if ((j<5 || j>7) && (j<17 || j>19)) {
            const u=(j%3)/3;
            for(let row=0;row<2;row++){
              photo('cyber',a,c,base+height*(.08+.445*row),base+height*(.525+.445*row),0,1,u,u+1/3);
            }
          }
          continue;
        }
        if (landmark==='inorbit' && length>145) {
          photo('inorbit',a,c,base+height*.42,base+height*.73,.395,.565);
        }
        if (landmark==='ikea' && ikeaFront(a,c,length)) {
          photo('ikea',a,c,base+height*.56,top,.446,.554);
        }
        if (landmark) {
          landmarkWall(landmark, walls, roof, a, c, base, height, length);
        } else if (style === 'glass' && large) {
          towerWall(walls,roof,a,c,base,top-crown,tint,trim,floorCount,length,(id >>> 12) % 4);
          side(roof,a,c,top-crown,top-.36,slate,length/12,crown/12,.55);
          side(roof,a,c,top-.36,top,silver,length/12,.05,.89);
        } else {
          const bayWidth = style==='glass'?1.7:2.7+((id>>>15)%7)*.27;
          const bays = Math.max(1,Math.round(length/bayWidth));
          const finish = length<1.2 || height<2.3 || /metal/.test(material) ? roof : walls;
          if(domestic && finish===walls){
            const step=(height-crown)/floorCount;
            const phase=((id+j)%8)/8;
            const skirt=podium ? base+step : base;
            if(podium)side(walls,a,c,base,skirt,tint,bays/8,1,.72,a,c,phase,(retail?7:6)*128);
            side(walls,a,c,skirt,top-crown,tint,bays/8,floorCount-Number(podium),.56,a,c,phase,pattern*128);
            if(front===j && (pattern===1||pattern===2) && length>6 && area>=95 && !pitch)
              balconies(roof,a,c,length,base,step,floorCount,pattern===1 ? stone : steel,tint,id,retail);
            // A shallow sunshade over the front window bays, clear of signs.
            if(j===front && length>7 && (pattern===0||pattern===5) && step>2.4 && !pitch && area>85){
              const l=a.clone().lerp(c,.06), r=a.clone().lerp(c,.94);
              const out=new T.Vector2(a.y-c.y,c.x-a.x).multiplyScalar(.54/length);
              const u=l.clone().add(out),v=r.clone().add(out);
              for(let k=Number(podium);k<Math.min(4,floorCount);k++){
                const y=base+(k+.87)*step;
                if(!retail||y-base>4.5)ledge(roof,l,r,u,v,y,.15,trim);
              }
            }
            if(j===front && length>7 && pattern===5){
              const end=a.clone().lerp(c,.14);
              const out=new T.Vector2(a.y-c.y,c.x-a.x).multiplyScalar(.13/length);
              side(roof,a.clone().add(out),end.add(out),skirt,top-crown,trim,.17,height/12,.76);
            }
          } else side(finish,a,c,base,top-crown,tint,bays/(style==='glass'?16:8),floorCount/8,.49);
          if(crown&&!pitch)side(roof,a,c,top-crown,top,domestic?trim:concrete[3],length/12,crown/12,.69);
        }
        // A skirt meets the ground on the downhill side of sloping lots.
        side(roof, a, c, base - 5, base, roofTint, length / 12, .4, .25);
      }
      if(pitch){
        pitchedRoof(roof,ring,top,pitch,recorded(profile.roofColor,brick[id%4]),profile.roofShape);
        continue;
      }
      surface(roof, ring, triangles, top, roofTint);
      if (!profile.roofShape && (area < 50 || height < 4 || (!office && !large && id % 4 === 0))) continue;
      // A service enclosure inside the widest roof triangle, aligned to its
      // longest edge. The inradius also keeps concave lots clear of overhangs.
      let best = 0, center, direction;
      for (const [i,j,k] of triangles) {
        const a = ring[i], b = ring[j], c = ring[k];
        const u = b.distanceTo(c), v = c.distanceTo(a), w = a.distanceTo(b);
        const perimeter = u + v + w;
        const radius = Math.abs((b.x-a.x)*(c.y-a.y) - (c.x-a.x)*(b.y-a.y)) / perimeter;
        if (radius > best) {
          best = radius;
          center = a.clone().multiplyScalar(u).addScaledVector(b,v).addScaledVector(c,w).divideScalar(perimeter);
          direction = (u > v && u > w ? b.clone().sub(c) : v > w ? c.clone().sub(a) : a.clone().sub(b)).normalize();
        }
      }
      if (best < 1.15) continue;
      if (profile.roofShape==='round'||profile.roofShape==='dome'){
        const tint=recorded(profile.roofColor,roofTint);
        const center=ring.reduce((v,p)=>v.add(p),new T.Vector2()).multiplyScalar(1/ring.length);
        const rise=Math.min(2.4,Math.sqrt(area)*.22);
        for(let i=0;i<ring.length;i++){
          const a=ring[i],c=ring[(i+1)%ring.length];
          let lo=a,hi=c,y=top;
          for(let k=1;k<=5;k++){
            const angle=k*Math.PI/10, f=1-Math.cos(angle);
            const u=a.clone().lerp(center,f),v=c.clone().lerp(center,f);
            const end=top+Math.sin(angle)*rise;
            side(roof,lo,hi,y,end,tint,.25,.2,.89,u,v);
            lo=u;hi=v;y=end;
          }
        }
        continue;
      }
      if (large && best > 4) {
        rooftopPlant(roof, center, direction, top, best, id);
        continue;
      }
      if (domestic && (id >>> 4) % 3 === 0) {
        const r=.68+(id%3)*.1, tint=tanks[(id>>>7)%4];
        if(best>2.4 && id%2===0){
          for(const sign of [-1,1])waterTank(roof,center.clone().addScaledVector(direction,sign),top,r,tint);
        }else waterTank(roof,center,top,r,tint);
        continue;
      }
      const w = Math.min(best * .78, 6), d = w * .65;
      const corners = [[-w,-d],[-w,d],[w,d],[w,-d]].map(([u,v]) =>
        new T.Vector2(center.x + u*direction.x - v*direction.y, center.y + u*direction.y + v*direction.x));
      const solar=w>=1.7 && !old && (id>>>6)%4===0;
      const cap = top + Math.min(w, solar?2.1:2.5);
      for (let i = 0; i < 4; i++) side(roof, corners[i], corners[(i+1)%4], top, cap, concrete[2], 1, .25, .48);
      surface(roof, corners, [[0,2,1],[0,3,2]], cap, concrete[3]);
      // Small solar racks on selected flat service roofs. Stay inside the
      // cap and below the obstacle allowance already used by the city.
      if(solar){
        const left=corners[1].clone().lerp(corners[0],.1);
        const right=corners[2].clone().lerp(corners[3],.1);
        const backLeft=corners[1].clone().lerp(corners[0],.86);
        const backRight=corners[2].clone().lerp(corners[3],.86);
        const count=Math.min(6,Math.floor(1.8*w));
        side(roof,backRight,backLeft,cap,cap+.36,steel,1,.04,.56);
        for(let j=0;j<count;j++){
          const a=(j+.022)/count,b=(j+.978)/count;
          side(roof,left.clone().lerp(right,a),left.clone().lerp(right,b),cap+.05,cap+.36,
            panelBlue[j%2],.12,.24,.76,backLeft.clone().lerp(backRight,a),backLeft.clone().lerp(backRight,b));
        }
      }
    }
    for (const b of batches.values()) {
      if (!b.indices.length) continue;
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(b.points, 3));
      geometry.setAttribute('color', new T.Float32BufferAttribute(b.colors, 3));
      if(b.uv.length)geometry.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
      geometry.setIndex(b.indices);
      geometry.computeVertexNormals();
      const mesh = new T.Mesh(geometry, materials[b.style]);
      mesh.name = b.style; mesh.castShadow = mesh.receiveShadow = true;
      const cell=cells.get(b.cell);
      if(cell){
        if(b.style==='skyline'){
          cell.far=mesh;
          mesh.visible=false;
        }else cell.near.push(mesh);
      }
      group.add(mesh);
    }
    batches.clear(); // The LOD callback only needs the finished meshes.
    // A cell swaps atomically. Measure from the actual bounds, including
    // footprints crossing the cell edge, and use a dead band on the return.
    group.userData.updateLOD=(x,z)=>{
      for(const cell of cells.values()){
        const {min,max}=cell.bounds;
        const dx=Math.max(0,min.x-x,x-max.x), dz=Math.max(0,min.y-z,z-max.y);
        const radius=cell.detailed?550:475;
        const detailed=dx*dx+dz*dz<radius*radius;
        if(detailed===cell.detailed)continue;
        cell.detailed=detailed;
        cell.far.visible=!detailed;
        for(const mesh of cell.near)mesh.visible=detailed;
      }
    };
    scene.add(group);
    return group;
  };
})(typeof window === 'undefined' ? globalThis : window);
