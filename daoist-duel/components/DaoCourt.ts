import * as T from 'three';

const TAU = Math.PI * 2;
const radius = 18;

// Clockwise from north, Later Heaven arrangement. Each triple is read from
// the line closest to the Taiji outward (bottom line to top line).
const trigrams = [
  [0,1,0], [0,0,1], [1,0,0], [0,1,1],
  [1,0,1], [0,0,0], [1,1,0], [1,1,1]
] as const;

function paving() {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 2048;
  const c = sheet.getContext('2d')!;
  const px = sheet.width / (radius*2);
  c.translate(sheet.width/2, sheet.height/2);
  c.scale(px,px);
  let seed=75427;
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  function disc(x:number,y:number,r:number,color:string){
    c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();
  }
  function circle(r:number,color:string,width:number){
    c.beginPath();c.arc(0,0,r,0,TAU);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function octagon(r:number,color:string,width:number,fill=false){
    c.beginPath();
    for(let i=0;i<8;i++){
      const a=(i+.5)*TAU/8;
      const x=r*Math.sin(a),y=-r*Math.cos(a);
      if(i)c.lineTo(x,y);else c.moveTo(x,y);
    }
    c.closePath();
    if(fill){c.fillStyle=color;c.fill();}else{c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  }
  // Stagger the long stone courses, with lightly chipped edges and slate veins.
  c.fillStyle='#394944';c.fillRect(-18,-18,36,36);
  for(let j=-12;j<=12;j++){
    for(let i=-7;i<=7;i++){
      const w=3.10,h=1.62, x=(i+(j%2)*.5)*w, y=j*h;
      const tone=Math.floor(78+random()*14),green=Math.floor(tone+10+random()*4);
      const slab=c.createLinearGradient(x,y,x+w,y+h);
      slab.addColorStop(0,`rgb(${tone+5},${green+5},${green+1})`);
      slab.addColorStop(1,`rgb(${tone-1},${green-4},${green-6})`);
      c.fillStyle=slab;c.fillRect(x+.012,y+.012,w-.024,h-.024);
      c.strokeStyle='rgba(207,203,169,.22)';c.lineWidth=.012;c.beginPath();
      c.moveTo(x+.055,y+h-.04);c.lineTo(x+.034,y+.035);c.lineTo(x+w-.08,y+.035);c.stroke();
      if(random()>.64){
        const u=random()*.65,v=random()*.55;
        c.beginPath();c.moveTo(x+u*w,y+v*h);
        c.bezierCurveTo(x+(u+.12)*w,y+(v+.15)*h,x+(u+.10)*w,y+(v+.24)*h,x+(u+.23)*w,y+(v+.28)*h);
        c.lineWidth=.009+random()*.015;c.strokeStyle='rgba(186,187,155,.16)';c.stroke();
      }
    }
  }
  // Two concentric processional borders outline the permitted duelling space.
  circle(16.9,'#414c47',1.55);circle(16.0,'#aa9d79',.04);circle(17.75,'#a19572',.05);
  for(let i=0;i<96;i++){
    c.save();c.rotate(i*TAU/96);
    c.fillStyle=i%4===0?'#b0a078':'#78847a';
    c.fillRect(-.029,-17.5,.058,i%4===0?.70:.37);
    c.restore();
  }
  // Shallow-cut cloud scrolls at the four cardinal points retain passages of bare stone.
  for(let i=0;i<4;i++){
    c.save();c.rotate(i*TAU/4);c.translate(0,-10.5);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);c.strokeStyle='#849082';c.lineWidth=.048;
      c.beginPath();c.moveTo(.13,1.32);c.bezierCurveTo(.55,.44,1.70,.50,2.27,.18);
      c.bezierCurveTo(3.15,-.25,2.84,-1.13,2.02,-1.27);
      c.bezierCurveTo(1.25,-1.42,.93,-.65,1.53,-.46);
      c.bezierCurveTo(1.94,-.35,2.14,-.69,1.91,-.83);c.stroke();
      c.beginPath();c.moveTo(.22,1.55);c.bezierCurveTo(1.11,.78,2.26,.99,3.04,.36);
      c.bezierCurveTo(3.38,.09,3.54,.02,3.93,.01);c.stroke();c.restore();
    }
    c.restore();
  }
  octagon(6.36,'#404e4b',0,true);
  octagon(6.31,'#b7a277',.075);
  octagon(6.08,'#899083',.04);
  disc(0,0,3.53,'#313d3c');circle(3.47,'#bda97f',.09);
  const r=3.21;
  disc(0,0,r,'#30403e');
  c.beginPath();c.moveTo(0,-r);c.arc(0,0,r,-Math.PI/2,Math.PI/2);
  c.arc(0,r/2,r/2,Math.PI/2,-Math.PI/2,true);
  c.arc(0,-r/2,r/2,Math.PI/2,3*Math.PI/2);c.closePath();
  c.fillStyle='#b7b9a4';c.fill();
  disc(0,-r/2,.33,'#30403e');disc(0,r/2,.33,'#b7b9a4');
  circle(r,'#888e7a',.036);
  for(const [i,lines] of trigrams.entries()){
    c.save();c.rotate(i*TAU/8);
    c.fillStyle='#bbac85';
    lines.forEach((solid,row)=>{
      const y=-4.02-row*.39;
      if(solid)c.fillRect(-.99,y,1.98,.16);
      else{c.fillRect(-.99,y,.81,.16);c.fillRect(.18,y,.81,.16);}
    });
    c.fillStyle='#7e8878';c.translate(0,-5.37);c.rotate(Math.PI/4);c.fillRect(-.075,-.075,.15,.15);
    c.restore();
  }
  // Surface patina covers the inlaid stone as well as the outer paving.
  for(let i=0;i<33000;i++){
    const x=random()*36-18,y=random()*36-18,w=.009+random()*.046;
    c.fillStyle=i%3?'rgba(218,211,171,.11)':'rgba(20,34,34,.17)';
    c.fillRect(x,y,w,.009+random()*.014);
  }
  const texture=new T.CanvasTexture(sheet);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

export function buildDaoCourt(scene:T.Scene) {
  const court=new T.Group();court.name='Mountain temple martial court';scene.add(court);
  const surface=new T.MeshStandardMaterial({map:paving(),roughness:.83,metalness:.035});
  const floor=new T.Mesh(new T.CircleGeometry(radius,144),surface);
  floor.rotation.x=-Math.PI/2;floor.name='Taiji flagstone pavement';floor.receiveShadow=true;court.add(floor);
  const stone=new T.MeshStandardMaterial({color:0x747b73,roughness:.87});
  const slate=new T.MeshStandardMaterial({color:0x405052,roughness:.79});
  const lacquer=new T.MeshStandardMaterial({color:0x9b3f32,roughness:.51});
  const bronze=new T.MeshStandardMaterial({color:0x706a49,roughness:.48,metalness:.50});
  const gilt=new T.MeshStandardMaterial({color:0xbb9457,roughness:.44,metalness:.43});
  const ash=new T.MeshStandardMaterial({color:0x7b7870,roughness:1});
  const silk=new T.MeshStandardMaterial({color:0xaf3122,emissive:0xd4491c,emissiveIntensity:.55,roughness:.85});
  const wick=new T.MeshBasicMaterial({color:0xffbe72});
  const terrace=new T.Mesh(new T.CylinderGeometry(19.50,19.02,1.42,8),stone);
  terrace.rotation.y=Math.PI/8;terrace.position.y=-.75;court.add(terrace);
  const base=new T.Mesh(new T.CylinderGeometry(19.58,19.45,.14,8),slate);
  base.rotation.y=Math.PI/8;base.position.y=-.21;court.add(base);

  // Stamp repeated components by shared geometry and material to keep the court inexpensive to draw.
  type Batch={geo:T.BufferGeometry;mat:T.Material;matrices:T.Matrix4[]};
  const batches=new Map<string,Batch>(),pose=new T.Object3D();
  const box=new T.BoxGeometry(),pole=new T.CylinderGeometry(1,1,1,12),bulb=new T.SphereGeometry(1,16,12);
  const lotus=new T.CylinderGeometry(.66,1,1,8),floorRing=new T.TorusGeometry(1,.05,6,40);
  function stamp(geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number,ry=0,rx=0,rz=0){
    const key=geo.uuid+mat.uuid;
    let batch=batches.get(key);
    if(!batch){batch={geo,mat,matrices:[]};batches.set(key,batch);}
    pose.position.set(x,y,z);pose.scale.set(sx,sy,sz);pose.rotation.set(rx,ry,rz,'YXZ');pose.updateMatrix();
    batch.matrices.push(pose.matrix.clone());
  }
  // Four broad flights descend from the platform. Cinnabar gateposts frame the landings.
  for(let arm=0;arm<4;arm++){
    const angle=arm*Math.PI/2, sn=Math.sin(angle),cs=Math.cos(angle);
    const xz=(d:number,side:number)=>[d*sn+side*cs,d*cs-side*sn];
    for(let step=0;step<7;step++){
      const d=18.12+step*.57,top=-.12-step*.215;
      const [x,z]=xz(d+.30,0);
      stamp(box,stone,x,top-.14,z,4.05,.28,.62,angle);
      for(const side of [-1,1]){
        const [xx,zz]=xz(d+.30,side*2.17);
        stamp(box,slate,xx,top+.08,zz,.25,.54,.62,angle);
      }
    }
    for(const side of [-1,1]){
      const [x,z]=xz(19.3,side*2.65);
      // Side landings tie both gateposts into the top of the broad stair.
      const [tx,tz]=xz(18.90,side*2.65);
      stamp(box,slate,tx,-.92,tz,1.44,1.65,2.44,angle);
      stamp(box,stone,x,-.03,z,.92,.28,.92,angle);
      stamp(lotus,slate,x,.19,z,.53,.24,.53,angle);
      stamp(pole,lacquer,x,1.62,z,.19,2.60,.19);
      stamp(pole,gilt,x,.42,z,.218,.10,.218);
      stamp(pole,gilt,x,2.74,z,.23,.08,.23);
      stamp(box,lacquer,x,2.99,z,1.20,.17,.24,angle);
      stamp(lotus,slate,x,3.15,z,.31,.21,.31,angle);
      const [lx,lz]=xz(19.3,side*2.16);
      stamp(pole,bronze,lx,2.81,lz,.018,.23,.018);
      stamp(bulb,silk,lx,2.36,lz,.32,.41,.32);
      for(const y of [2.05,2.66])stamp(pole,gilt,lx,y,lz,.205,.064,.205);
      for(let j=0;j<6;j++){
        const b=j*TAU/6;
        stamp(bulb,lacquer,lx+.285*Math.sin(b),2.36,lz+.285*Math.cos(b),.022,.30,.022);
      }
      stamp(pole,gilt,lx,1.91,lz,.021,.24,.021);
      stamp(lotus,silk,lx,1.71,lz,.049,.15,.049);
    }
  }

  // Three-legged bronze incense vessels at the diagonal corners.
  const bowl=new T.LatheGeometry([[.34,.0],[.55,.05],[.75,.23],[.80,.52],[.85,.56],[.85,.65],[.70,.65]]
    .map(([x,y])=>new T.Vector2(x,y)),32);
  const handle=new T.TorusGeometry(.235,.065,6,18,Math.PI*1.65);
  const smokePositions:number[]=[],smokeLocal:number[]=[];
  for(let k=0;k<4;k++){
    const a=Math.PI/4+k*Math.PI/2, x=20.35*Math.sin(a),z=20.35*Math.cos(a), y=-1.31;
    const pier=19.50;
    stamp(box,slate,pier*Math.sin(a),-2.10,pier*Math.cos(a),2.30,1.44,4.2,a);
    stamp(box,stone,x,y+.05,z,2.2,.42,2.2,a);
    stamp(lotus,slate,x,y+.32,z,1.05,.17,1.05,a);
    for(let n=0;n<3;n++){
      const b=n*TAU/3+a;
      stamp(lotus,bronze,x+.47*Math.sin(b),y+.68,z+.47*Math.cos(b),.13,.62,.13,b,0,.12);
    }
    stamp(bowl,bronze,x,y+.91,z,1,1,1);
    stamp(floorRing,gilt,x,y+1.35,z,.79,.79,.79,0,Math.PI/2);
    stamp(pole,ash,x,y+1.48,z,.73,.045,.73);
    for(const sign of [-1,1])
      stamp(handle,bronze,x+.78*sign*Math.cos(a),y+1.61,z-.78*sign*Math.sin(a),1,1,1,a,0,sign*.35);
    for(let n=-1;n<=1;n++){
      const px=x+n*.11*Math.cos(a),pz=z-n*.11*Math.sin(a);
      stamp(pole,lacquer,px,y+1.83,pz,.015,.68,.015);
      stamp(pole,wick,px,y+2.18,pz,.018,.028,.018);
    }
    for(let strand=0;strand<2;strand++){
      for(let n=0;n<20;n++){
        const t0=n/20,t1=(n+1)/20;
        for(const [t,s] of [[t0,-1],[t0,1],[t1,-1],[t1,-1],[t0,1],[t1,1]]){
          smokePositions.push(x+(strand-.5)*.16,y+2.16+t*2.5,z);
          smokeLocal.push(t,s,k*1.71+strand*2.0);
        }
      }
    }
  }
  for(const {geo,mat,matrices} of batches.values()){
    const items=new T.InstancedMesh(geo,mat,matrices.length);
    matrices.forEach((matrix,i)=>items.setMatrixAt(i,matrix));
    items.computeBoundingSphere();court.add(items);
  }
  const vapor=new T.BufferGeometry();
  vapor.setAttribute('position',new T.Float32BufferAttribute(smokePositions,3));
  vapor.setAttribute('strand',new T.Float32BufferAttribute(smokeLocal,3));
  const clock={value:0};
  const smoke=new T.ShaderMaterial({
    uniforms:{time:clock},side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 strand;uniform float time;varying vec2 ribbon;
      void main(){float h=strand.x;float phase=strand.z-time*.69;
        vec3 p=position;p.x+=h*(.18+.23*sin(h*8.+phase));p.z+=h*.19*cos(h*7.+phase);
        vec4 mv=modelViewMatrix*vec4(p,1.);mv.x+=strand.y*(.014+h*.105);
        ribbon=strand.xy;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying vec2 ribbon;
      void main(){float a=(1.-ribbon.x)*(1.-ribbon.y*ribbon.y)*smoothstep(0.,.06,ribbon.x);
        gl_FragColor=vec4(.61,.66,.61,a*.28);
        #include <colorspace_fragment>
      }`
  });
  const wisps=new T.Mesh(vapor,smoke);court.add(wisps);
  return (t:number)=>{clock.value=t;};
}
