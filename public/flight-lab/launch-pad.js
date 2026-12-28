// Local launch surface, in metres. The fabric top is at the aircraft datum y=0.
function createLaunchPad(T, scene) {
  const group = new T.Group();
  group.name = 'Ground station';
  scene.add(group);
  const tau = Math.PI * 2;
  let seed = 2321;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const graphite = '#263139', orange = '#ff792e', ivory = '#fff6df';
  function surface(fabric) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    const c = canvas.getContext('2d');
    c.translate(512,512);
    c.fillStyle = fabric ? graphite : '#998f7f';
    c.fillRect(-512,-512,1024,1024);
    if (fabric) {
      function ring(radius, width, color, dash=[]) {
        c.beginPath();
        c.arc(0,0,radius,0,tau);
        c.strokeStyle = color;
        c.lineWidth = width;
        c.setLineDash(dash);
        c.stroke();
      }
      ring(424,128,orange);
      ring(350,6,ivory);
      ring(462,5,ivory);
      ring(498,2,'#b6afa0',[6,4]);
      ring(369,2,'#753d22',[6,4]);
      for (let i=0;i<72;i++) {
        c.rotate(tau/72);
        c.fillStyle = graphite;
        if (i%18===0) {
          c.beginPath();
          c.moveTo(-32,-392); c.lineTo(0,-449); c.lineTo(32,-392);
          c.fill();
        } else c.fillRect(-2,-451,4,i%3===0?30:14);
      }
      c.fillStyle = ivory;
      for (const x of [-175,95]) c.fillRect(x,-204,80,408);
      c.fillRect(-96,-38,192,76);
      c.font = 'bold 23px monospace';
      c.textAlign = 'center';
      c.fillText('D R O N E H I R E',0,277);
      c.fillStyle = orange;
      c.fillText('P A D   /   0 1',0,-258);
    } else {
      // Aggregate chips and trowel streaks under the fine concrete grain.
      for(let i=0;i<29000;i++) {
        const r=.5+random()**4*4;
        c.fillStyle = random()<.5 ? '#3b312c38' : '#fff5d436';
        c.fillRect(random()*1024-512,random()*1024-512,r*1.5,r);
      }
      for(let i=0;i<700;i++) {
        c.fillStyle = random()<.5 ? '#251a1010' : '#fff5dc16';
        c.fillRect(random()*1024-512,random()*1024-512,12+random()*130,1.2);
      }
    }
    const pixels=c.getImageData(0,0,1024,1024), rgb=pixels.data;
    for(let y=0,i=0;y<1024;y++) {
      for(let x=0;x<1024;x++,i+=4) {
        const grain = fabric ? ((x+y)&2 ? 4:-4)+((x-y)&2 ? 3:-3)+(random()-.5)*11 :
          (random()-.5)*47 + 6*Math.sin(tau*x/256)*Math.sin(tau*y/128);
        rgb[i]+=grain; rgb[i+1]+=grain; rgb[i+2]+=grain;
      }
    }
    c.putImageData(pixels,0,0);
    const map = new T.CanvasTexture(canvas);
    map.encoding=T.sRGBEncoding;
    map.anisotropy=4;
    if(!fabric) {
      map.wrapS=map.wrapT=T.RepeatWrapping;
      map.repeat.set(10,10);
    }
    return new T.MeshLambertMaterial({map});
  }
  function part(geometry,material,y) {
    const mesh = new T.Mesh(geometry,material);
    mesh.position.y=y;
    mesh.receiveShadow=true;
    group.add(mesh);
    return mesh;
  }
  const plain = color => new T.MeshLambertMaterial({color:new T.Color(color).convertSRGBToLinear()});
  part(new T.PlaneGeometry(16,16).rotateX(-Math.PI/2),surface(false),-.006);
  const trim=plain('#171e22');
  part(new T.CylinderGeometry(.39,.391,.006,128,1,true),trim,-.003).castShadow=true;
  part(new T.CircleGeometry(.39,128).rotateX(-Math.PI/2),surface(true),0);
  const tab = new T.BoxGeometry(.035,.003,.055), eye = new T.TorusGeometry(.006,.0018,6,24);
  const steel = plain('#93989b');
  for(let i=0;i<4;i++) {
    const a=(i+.5)*tau/4;
    const strap=part(tab,trim,-.004);
    strap.position.set(.402*Math.sin(a),-.004,.402*Math.cos(a));
    strap.rotation.y=a;
    const hole=part(eye,steel,-.002);
    hole.position.set(.416*Math.sin(a),-.002,.416*Math.cos(a));
    hole.rotation.x=-Math.PI/2;
  }
  const chips=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),plain('#ffffff'),260);
  const pose=new T.Object3D(), blades=[];
  for(let i=0;i<chips.count;i++) {
    const a=random()*tau,r=.44+random()*1.8,size=.001+random()**3*.009;
    pose.position.set(Math.sin(a)*r,-.006,Math.cos(a)*r);
    pose.rotation.y=a; pose.scale.set(size,size*.55,size*1.6); pose.updateMatrix();
    chips.setMatrixAt(i,pose.matrix);
    chips.setColorAt(i,new T.Color().setScalar(.07+random()*.33));
    if(i%6) continue;
    const {x,z}=pose.position;
    for(let j=0;j<8;j++) {
      const dx=(random()-.5)*.035,dz=(random()-.5)*.035;
      blades.push(x+dx*.5,-.006,z+dz*.5,x+dx*.5+.003,-.006,z+dz*.5,x+dx,.004+random()*.025,z+dz);
    }
  }
  chips.castShadow=chips.receiveShadow=true;
  group.add(chips);
  const grass=new T.BufferGeometry();
  grass.setAttribute('position',new T.Float32BufferAttribute(blades,3));
  grass.computeVertexNormals();
  const olive=plain('#78834b');olive.side=T.DoubleSide;
  part(grass,olive,0).castShadow=true;
  return group;
}
