import * as T from 'three';

const TAU = Math.PI * 2;
const radius = 18;

function engravedChart() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048;
  const ctx = canvas.getContext('2d')!;
  const half = canvas.width / 2;
  const px = half / radius;
  ctx.translate(half, half);
  ctx.scale(px, px);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  function circle(r: number, ink: string, width: number, x = 0, z = 0) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, z, r, 0, TAU);
    ctx.stroke();
  }

  function line(path: number[][], ink: string, width: number) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.beginPath();
    path.forEach(([x, z], i) => i ? ctx.lineTo(x, z) : ctx.moveTo(x, z));
    ctx.stroke();
  }

  function tile(path: number[][], ink: string) {
    ctx.fillStyle = ink;
    ctx.beginPath();
    path.forEach(([x,z], i) => i ? ctx.lineTo(x,z) : ctx.moveTo(x,z));
    ctx.closePath();
    ctx.fill();
  }

  const patina = ctx.createRadialGradient(-3,-4,1,0,0,18);
  patina.addColorStop(0,'#426465');
  patina.addColorStop(.62,'#304d53');
  patina.addColorStop(1,'#243f48');
  ctx.fillStyle = patina;
  ctx.fillRect(-18,-18,36,36);

  // Individual radial flagstones keep the scale legible under a moving camera.
  for (let tier=0; tier<8; tier++) {
    const inner = tier * 2.25;
    const outer = inner + 2.25;
    const count = Math.max(8, tier * 7);
    for (let k=0; k<count; k++) {
      const a = (k + (tier%2)*.44) * TAU/count;
      const b = a + TAU/count;
      ctx.beginPath();
      ctx.arc(0,0,outer,a,b);
      ctx.arc(0,0,inner,b,a,true);
      ctx.closePath();
      ctx.fillStyle = 'rgba(180,203,186,' + (.044+.038*Math.sin(k*24+tier*13)) + ')';
      ctx.fill();
      ctx.strokeStyle='#1d353e';
      ctx.lineWidth=.025;
      ctx.stroke();
    }
  }

  // Contours climb toward four imaginary shoals, like soundings on an old sea chart.
  [[-10,5,1.2],[8,-7,.78],[-6,-10,.64],[7.5,8,.92]].forEach(([x,z,scale],n)=>{
    ctx.save(); ctx.translate(x,z); ctx.rotate(n*1.8+.32);
    for (let j=0;j<9;j++) {
      const r=(.65+j*.31)*scale;
      const path:number[][]=[];
      for (let s=0;s<=96;s++){
        const a=s*TAU/96;
        const relief=1+.16*Math.sin(3*a+.12*j)+.11*Math.cos(2*a-.08*j);
        path.push([1.30*r*relief*Math.cos(a),.77*r*relief*Math.sin(a)]);
      }
      line(path, j%3===0?'#6d8781':'#546e70', j%3===0?.031:.017);
    }
    ctx.restore();
  });

  // Angular dial with fine ticks, four bridges' bearings and inlaid brass corners.
  for (const [r,ink,width] of [
    [3.35,'#a19574',.043],[3.5,'#71877e',.024],[9.35,'#7f8772',.038],
    [15.10,'#778c84',.033],[16.10,'#bdac7b',.048],[16.86,'#d1b37c',.085],
    [17.02,'#71887d',.025],[17.68,'#d3ad71',.105]
  ] as const) circle(r,ink,width);
  for(let i=0;i<180;i++){
    const a=TAU*i/180, major=i%5===0;
    ctx.save();ctx.rotate(a);
    line([[0,-16.81],[0,major?-16.23:-16.58]],major?'#d8c197':'#93a293',major?.052:.024);
    ctx.restore();
  }

  for(let i=0;i<8;i++){
    ctx.save(); ctx.rotate(i*Math.PI/4);
    const reach=i%2===0?5.25:3.02;
    tile([[0,-.34],[-.41,-1.05],[0,-reach]],'#b0a17b');
    tile([[0,-.34],[.41,-1.05],[0,-reach]],'#678985');
    line([[0,-reach-.35],[0,-8.65]],'#69807b',.028);
    line([[0,-10.05],[0,-14.55]],'#69807b',.028);
    tile([[0,-15.93],[-.22,-15.39],[0,-15.64],[.22,-15.39]],'#d3bd87');
    ctx.restore();
  }

  // Four distinct constellations mark the quadrants without covering enemies' targeting rings.
  const stars=[
    [[-4.9,-6.8],[-6.0,-7.2],[-7.8,-6.8],[-8.65,-5.5],[-7.1,-4.9]],
    [[4.4,-7.1],[5.0,-8.4],[7.1,-8.7],[7.5,-7.4],[5.8,-6.25]],
    [[6.1,4.7],[7.6,4.3],[8.9,5.3],[8.1,6.45],[6.35,7.20]],
    [[-7.1,4.9],[-6.0,5.55],[-5.6,6.8],[-6.9,8.5],[-8.2,8.05]]
  ];
  stars.forEach(constellation=>{
    line(constellation,'#9daba0',.029);
    constellation.forEach(([x,z],i)=>{
      const r=i===0?.13:.08;
      tile([[x,z-r],[x+.72*r,z],[x,z+r],[x-.72*r,z]],'#e3c58d');
      if(i===0) circle(.21,'#afab88',.021,x,z);
    });
  });
  circle(.63,'#d5b580',.057);
  tile([[0,-.49],[.18,-.10],[.44,0],[.18,.10],[0,.49],[-.18,.10],[-.44,0],[-.18,-.1]],'#d0b482');

  // A restrained grain breaks up smooth facets. It is baked once rather than evaluated every frame.
  let seed=1711;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  ctx.fillStyle='rgba(228,220,191,.075)';
  for(let i=0;i<16000;i++){
    const x=rand()*36-18,z=rand()*36-18;
    ctx.fillRect(x,z,.02+rand()*.04,.012+rand()*.027);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

export function buildTidalCourt(scene: T.Scene) {
  const court = new T.Group();
  court.name='Tidal chart and causeways';
  scene.add(court);
  const basalt=new T.MeshStandardMaterial({color:0x30464c,roughness:.86});
  const brass=new T.MeshStandardMaterial({color:0xb39460,roughness:.43,metalness:.40});
  const agedStone=new T.MeshStandardMaterial({color:0x617073,roughness:.83});
  const lantern=new T.MeshBasicMaterial({color:0xf6d796});
  const map=engravedChart();
  const mosaic=new T.MeshStandardMaterial({map,color:0xa4c3cf,roughness:.64,metalness:.16});
  const tideTime={value:0};
  mosaic.onBeforeCompile=shader=>{
    shader.uniforms.tideTime=tideTime;
    shader.vertexShader='varying vec2 chartPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nchartPosition=position.xy;');
    shader.fragmentShader='uniform float tideTime; varying vec2 chartPosition;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 q=chartPosition*.51;
      float tide=sin(q.x+sin(q.y*.84+tideTime*.14))+cos(q.y*1.42-q.x*.32+tideTime*.18);
      float caustic=1.-smoothstep(.012,.14,abs(tide+.13*sin(q.y*4.1+q.x)));
      float sunbeam=smoothstep(-.76,.93,cos(q.x*.79+q.y*.5+.33*sin(q.y*.43-tideTime*.08)));
      diffuseColor.rgb*=.67+.36*sunbeam;
      diffuseColor.rgb+=vec3(.003,.023,.026)*caustic*sunbeam;
    `);
  };


  function layer(top:number,bottom:number,height:number,y:number,material:T.Material) {
    const disc=new T.Mesh(new T.CylinderGeometry(top,bottom,height,144),material);
    disc.position.y=y;
    court.add(disc);
  }
  layer(18.05,17.66,1.55,-.90,basalt);
  layer(18.02,18.11,.17,-.205,brass);
  layer(18.12,18.04,.095,-.098,basalt);
  const chart=new T.Mesh(new T.CircleGeometry(radius,144),mosaic);
  chart.rotation.x=-Math.PI/2;
  court.add(chart);

  // A few tiers beneath the waterline suggest the scale of the submerged drum.
  const transforms: T.Matrix4[]=[];
  const pose=new T.Object3D();
  function stamp(x:number,y:number,z:number,angle:number,w:number,h:number,d:number) {
    pose.position.set(x,y,z);pose.rotation.set(0,angle,0);pose.scale.set(w,h,d);pose.updateMatrix();
    transforms.push(pose.matrix.clone());
  }
  function batch(material:T.Material,geometry:T.BufferGeometry) {
    const instances=new T.InstancedMesh(geometry,material,transforms.length);
    transforms.forEach((m,i)=>instances.setMatrixAt(i,m));
    instances.computeBoundingSphere();
    court.add(instances);transforms.length=0;
  }
  for(let i=0;i<56;i++){
    const a=i*TAU/56;
    stamp(18.12*Math.sin(a),-.82,18.12*Math.cos(a),a,.46,1.42,.31);
  }
  batch(agedStone,new T.BoxGeometry());

  // Radial procession bridges end outside the playable disc. Their lamps frame the horizon.
  const bearings=[-.82,2.70,-2.30];
  for(const a of bearings) {
    for(let i=0;i<7;i++) {
      const d=19.0+i*2.1;
      stamp(d*Math.sin(a),-.54,d*Math.cos(a),a,2.08,.34,2.04);
      if(i%2===0) stamp(d*Math.sin(a),-2.0,d*Math.cos(a),a,1.36,2.7,1.09);
    }
  }
  batch(basalt,new T.BoxGeometry());
  for(const a of bearings) {
    for(let i=0;i<4;i++) {
      const d=20+i*3.7;
      for(const side of [-1,1]){
        const x=d*Math.sin(a)+side*1.09*Math.cos(a);
        const z=d*Math.cos(a)-side*1.09*Math.sin(a);
        stamp(x,.08,z,a,.19,.99,.19);
      }
    }
  }
  batch(brass,new T.BoxGeometry());
  for(const a of bearings) {
    for(let i=0;i<4;i++) {
      const d=20+i*3.7;
      for(const side of [-1,1]){
        stamp(d*Math.sin(a)+side*1.09*Math.cos(a),.76,d*Math.cos(a)-side*1.09*Math.sin(a),a,.14,.24,.14);
      }
    }
  }
  batch(lantern,new T.OctahedronGeometry(1));
  return (time:number)=>{tideTime.value=time;};
}
