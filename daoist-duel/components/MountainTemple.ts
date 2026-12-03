import * as T from 'three';

const TAU = 2*Math.PI;

// Fade foreground architecture as the chase camera passes behind a colonnade.
// The identical oblique view on the opposite side keeps its full silhouette.
function architecturalMaterial(color:number, patch:T.MeshStandardMaterialParameters={}) {
  const material=new T.MeshStandardMaterial({color,roughness:.78,...patch});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 templeWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 templeLocal=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        templeLocal=instanceMatrix*templeLocal;
      #endif
      templeWorld=(modelMatrix*templeLocal).xyz;`);
    shader.fragmentShader='varying vec3 templeWorld;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      float towardCamera=dot(normalize(templeWorld.xz+.00001),cameraPosition.xz-templeWorld.xz);
      float cover=smoothstep(-.25,2.5,towardCamera)*smoothstep(17.,22.,length(cameraPosition.xz));
      if(cover>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;`);
  };
  return material;
}

function tileMap() {
  const n=96, pixels=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n;
    const rib=Math.pow(.5+.5*Math.cos(TAU*u),5);
    const joint=Math.exp(-Math.min(v,1-v)*30);
    const grain=Math.sin(x*1.83+y*2.76)*.018;
    const l=.73+.25*rib-.20*joint+grain;
    const i=(y*n+x)*4;
    pixels.set([175*l,207*l,194*l,255],i);
  }
  const map=new T.DataTexture(pixels,n,n,T.RGBAFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;return map;
}

// Curved hipped roof with short central ridge and raised corner ends. All
// four planes meet at their hips and keep the same tile pitch across tiers.
function roofShape(width:number,depth:number,rise:number) {
  const points:number[]=[],uvs:number[]=[],indices:number[]=[];
  const W=width/2,D=depth/2, ridge=Math.max(.06,W-D*.95);
  const edge=(u:number,t:number)=>{
    const lip=Math.pow(Math.abs(u),4)*Math.pow(t,2.6)*Math.min(.87,D*.21);
    return rise*Math.pow(1-t,1.58)+lip;
  };
  for(let face=0;face<4;face++){
    const side=face<2,sign=face%2===0?1:-1,offset=points.length/3;
    const steps=18, courses=8;
    for(let j=0;j<=courses;j++)for(let i=0;i<=steps;i++){
      const u=2*i/steps-1,t=j/courses;
      const x=side ? u*T.MathUtils.lerp(ridge,W,t) : sign*T.MathUtils.lerp(ridge,W,t);
      const z=side ? sign*D*t : D*u*t;
      points.push(x,edge(u,t),z);uvs.push((side?x:z)/.32,t*D/.59);
      if(i<steps&&j<courses){
        const a=offset+j*(steps+1)+i,b=a+steps+1;
        if((side&&sign===1)||(!side&&sign===-1))indices.push(a,b,a+1,b,b+1,a+1);
        else indices.push(a,a+1,b,b,a+1,b+1);
      }
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();
  return g;
}

type Stamp={matrix:T.Matrix4;color?:T.Color};
type Batch={geometry:T.BufferGeometry;material:T.Material;stamps:Stamp[]};

export function mountainTemple(scene:T.Scene) {
  const world=new T.Group();world.name='Cloud mountain monastery';scene.add(world);
  scene.fog=new T.FogExp2(0xb8c4bb,.011);
  const vermilion=architecturalMaterial(0xa73d30);
  const wood=architecturalMaterial(0x4a302c), cream=architecturalMaterial(0xdbcdb1);
  const gilding=architecturalMaterial(0xcf9b55,{metalness:.35});
  const stone=architecturalMaterial(0x81877d), bark=architecturalMaterial(0x443e35);
  const foliage=architecturalMaterial(0x486755,{flatShading:true});
  const roofMat=architecturalMaterial(0x749086,{map:tileMap(),side:T.DoubleSide});
  const lamps=architecturalMaterial(0xe9ba78,{emissive:0xbe783c,emissiveIntensity:.40});
  const batches=new Map<string,Batch>();
  const cube=new T.BoxGeometry(1,1,1),column=new T.CylinderGeometry(.5,.51,1,12);
  const unitSphere=new T.IcosahedronGeometry(1,1),sample=new T.Object3D(),up=new T.Vector3(0,1,0);
  function stamp(g:T.BufferGeometry,m:T.Material,p:T.Vector3,s:T.Vector3,q:T.Quaternion,color?:T.Color){
    const k=g.uuid+m.uuid;
    if(!batches.has(k))batches.set(k,{geometry:g,material:m,stamps:[]});
    sample.position.copy(p);sample.scale.copy(s);sample.quaternion.copy(q);sample.updateMatrix();
    batches.get(k)!.stamps.push({matrix:sample.matrix.clone(),color});
  }
  const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
  const facing=(yaw:number)=>new T.Quaternion().setFromAxisAngle(up,yaw);
  function box(p:T.Vector3,s:T.Vector3,yaw:number,m:T.Material){stamp(cube,m,p,s,facing(yaw));}
  function stick(a:T.Vector3,b:T.Vector3,w:number,m:T.Material) {
    const delta=b.clone().sub(a);
    stamp(column,m,a.clone().lerp(b,.5),vec(w,delta.length(),w),new T.Quaternion().setFromUnitVectors(up,delta.normalize()));
  }
  const crag=new T.CylinderGeometry(.89,1,1,9);
  const cliff=architecturalMaterial(0x63716c,{flatShading:true});
  // The monastery is cut into connected rock ledges above the moving cloudbank.
  stamp(crag,cliff,vec(0,-5.8,0),vec(23,8.5,23),facing(.22));
  function plaque(parent:T.Object3D,title:string,position:T.Vector3,yaw:number,width:number){
    if(typeof document==='undefined')return;
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=144;
    const ctx=canvas.getContext('2d');if(!ctx)return;
    ctx.fillStyle='#243633';ctx.fillRect(0,0,512,144);
    ctx.strokeStyle='#cbad6b';ctx.lineWidth=5;ctx.strokeRect(9,9,494,126);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#efd593';
    ctx.font='bold 92px "KaiTi","SimSun",serif';ctx.fillText(title,256,79);
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    const sign=new T.Mesh(new T.PlaneGeometry(width,width*144/512),architecturalMaterial(0xf7e8ca,{map:texture}));
    sign.position.copy(position);sign.rotation.y=yaw;parent.add(sign);
  }
  const roofCache=new Map<string,T.BufferGeometry>();
  function hall(x:number,z:number,angle:number,width:number,depth:number,height:number,type:'main'|'gallery'|'gate') {
    const origin=vec(x,0,z), rotation=facing(angle);
    const local=(x:number,y:number,z:number)=>vec(x,y,z).applyQuaternion(rotation).add(origin);
    const block=(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material)=>box(local(x,y,z),vec(w,h,d),angle,m);
    const beam=(a:number[],b:number[],w:number,m:T.Material)=>stick(local(a[0],a[1],a[2]),local(b[0],b[1],b[2]),w,m);
    function roof(w:number,d:number,h:number,y:number){
      const key=[w,d,h].join('/');
      if(!roofCache.has(key))roofCache.set(key,roofShape(w,d,h));
      stamp(roofCache.get(key)!,roofMat,local(0,y,0),vec(1,1,1),rotation);
      const crest=Math.max(.06,w/2-d*.475);
      beam([-crest,y+h+.05,0],[crest,y+h+.05,0],.18,gilding);
      for(const end of [-1,1]){
        beam([end*crest,y+h,0],[end*(crest+.28),y+h+.28,0],.13,gilding);
        for(const side of [-1,1]){
          const lip=Math.min(.87,d*.105);
          beam([end*w*.46,y+lip*.69,side*d*.50],[end*w*.51,y+lip+.20,side*d*.51],.105,gilding);
        }
      }
    }
    // The portico and the windows set back into plum-painted timber give the hall depth.
    stamp(crag,cliff,local(0,-5.8,0),vec(width*.84,8.8,depth*1.29),rotation);
    block(0,-.60,0,width+.6,2.2,depth+1.25,stone);
    block(0,.52,0,width+.68,.14,depth+1.3,cream);
    const bays=type==='main'?6:type==='gate'?2:5;
    const xs=Array.from({length:bays+1},(_,i)=>(i/bays-.5)*(width-1.15));
    const colDepth=depth*.39;
    for(const px of xs)for(const side of [-1,1]){
      const pz=side*colDepth;
      beam([px,.58,pz],[px,height,pz],type==='main'?.43:.32,vermilion);
      beam([px,.57,pz],[px,.93,pz],.54,stone);
      block(px,height-.13,pz,.71,.20,.59,gilding);
      block(px,height+.01,pz,.90,.15,.67,wood);
      block(px,height+.15,pz,.64,.15,.94,vermilion);
    }
    for(const side of [-1,1]){
      block(0,height+.23,side*colDepth,width+.38,.31,.43,vermilion);
      block(0,height+.38,side*colDepth,width+.42,.083,.46,gilding);
    }
    if(type!=='gate'){
      block(0,(height+.80)/2,-depth*.13,width-.94,height-.68,depth*.43,wood);
      for(let i=1;i<xs.length;i++){
        const px=(xs[i]+xs[i-1])/2,pw=(xs[i]-xs[i-1])*.80,pz=depth*.094;
        block(px,height*.58,pz,pw,height*.52,.055,cream);
        for(const u of [-.30,0,.30])block(px+u*pw,height*.58,pz+.043,.067,height*.54,.074,wood);
        for(const v of [-.14,.05,.23])block(px,height*(.58+v),pz+.045,pw,.07,.075,wood);
      }
    }
    if(type==='main'){
      // Recessed double leaves, a contrasting lintel and two brass door bosses.
      const doorZ=depth*.105;
      block(0,1.72,doorZ,2.53,2.51,.20,wood);
      for(const side of [-1,1]){
        block(side*.58,1.73,doorZ+.13,1.09,2.33,.12,vermilion);
        block(side*.58,2.04,doorZ+.21,.74,.86,.025,wood);
        for(let k=0;k<5;k++)
          block(side*.58+(k-2)*.14,2.04,doorZ+.24,.045,.79,.02,gilding);
        stamp(unitSphere,gilding,local(side*.21,1.49,doorZ+.24),vec(.075,.075,.075),rotation);
      }
      block(0,2.98,doorZ+.08,2.72,.18,.30,gilding);
    }
    roof(width+1.9,depth+1.7,Math.min(depth*.37,2.45),height+.42);
    if(type==='main'){
      block(0,height+1.53,0,width*.67,1.85,depth*.45,vermilion);
      roof(width*.80,depth*.73,1.95,height+2.43);
    }
    if(type==='main'||type==='gate'){
      const name=type==='main'?'三清殿':'山门';
      plaque(world,name,local(0,height+.02,colDepth+.32),angle,type==='main'?2.95:2.25);
    }
    for(const px of new Set([xs[1],xs[xs.length-2]])){
      beam([px,height+.12,colDepth+.48],[px,height-.59,colDepth+.48],.04,wood);
      stamp(unitSphere,lamps,local(px,height-.88,colDepth+.48),vec(.26,.36,.26),rotation);
      block(px,height-1.33,colDepth+.48,.042,.26,.042,vermilion);
    }
  }
  // The northern hall and eastern & western covered galleries face the court.
  hall(0,-26.1,0,18,6.2,4.15,'main');
  hall(-23.6,0,Math.PI/2,12.4,3.5,2.82,'gallery');
  hall(23.6,1,-Math.PI/2,12.4,3.5,2.82,'gallery');
  hall(0,23.5,Math.PI,7.8,3.0,3.48,'gate');
  for(const side of [-1,1]) hall(side*12.7,-25.7,0,5.2,3.1,2.58,'gallery');

  let seed=713821;
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<47;i++){
    const a=i*2.399963,r=30+random()*21, x=r*Math.cos(a),z=r*Math.sin(a);
    const h=3.9+random()*5.4, twist=random()*TAU,ground=-1.8;
    const bend=vec(Math.sin(twist)*.65,0,Math.cos(twist)*.65);
    stamp(crag,cliff,vec(x,-5.65,z),vec(3.2,8,3.1),facing(twist));
    const base=vec(x,ground,z),mid=base.clone().addScaledVector(bend,.73);mid.y+=h*.51;
    const top=base.clone().add(bend);top.y+=h;
    stick(base,mid,.32,bark);stick(mid,top,.23,bark);
    for(let k=0;k<5;k++){
      const u=k/5,branch=mid.clone().lerp(top,u);
      const reach=1.8*(1-u)+.38,heading=twist+k*2.2;
      const tip=branch.clone().add(vec(Math.cos(heading)*reach,.45,Math.sin(heading)*reach));
      stick(branch,tip,.16*(1-u)+.04,bark);
      stamp(unitSphere,foliage,tip,vec(1.7*(1-u)+.58,.40+random()*.23,1.17*(1-u)+.52),facing(heading),new T.Color().setScalar(.74+random()*.4));
    }
  }
  for(const b of batches.values()){
    const mesh=new T.InstancedMesh(b.geometry,b.material,b.stamps.length);
    b.stamps.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);if(color)mesh.setColorAt(i,color);});
    mesh.computeBoundingSphere();world.add(mesh);
  }
  // Distant ring-shaped ridgelines are continuous geometry, shaped in broad groups
  // of limestone spires and smaller ledges instead of detached identical cones.
  for(let layer=0;layer<3;layer++){
    const vertices:number[]=[],indices:number[]=[],n=240;
    const distance=62+layer*39;
    for(let i=0;i<=n;i++){
      const a=i/n*TAU;
      const crest=Math.abs(Math.sin(a*8+.8*Math.sin(a*3.0+layer)+layer*2));
      const h=6+layer*5+Math.sin(a*4+layer)*4.6+T.MathUtils.smoothstep(crest,.47,.98)*12.5+
        Math.abs(Math.cos(a*21+layer))**4*3.7;
      const radius=distance+Math.sin(6*a+layer)*7;
      for(const [r,y] of [[radius-17,-10],[radius-3,h*.70],[radius,h],[radius+5,h*.91],[radius+24,-9]]){
        vertices.push(r*Math.cos(a),y,r*Math.sin(a));
      }
      if(i<n)for(let j=0;j<4;j++){const k=i*5+j;indices.push(k,k+1,k+5,k+1,k+6,k+5);}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();
    const material=new T.MeshStandardMaterial({color:[0x465e61,0x748783,0x9facaa][layer],roughness:1,side:T.DoubleSide,flatShading:true});
    world.add(new T.Mesh(g,material));
  }
  const sky= new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 dir;void main(){dir=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader:`varying vec3 dir;
      void main(){vec3 ray=normalize(dir); vec3 sun=normalize(vec3(-.47,.22,-1.));
      float h=smoothstep(-.14,.72,ray.y),dist=length(ray-sun);
      vec3 col=mix(vec3(.76,.72,.60),vec3(.20,.43,.53),h);
      col+=vec3(.26,.16,.045)*exp(-dist*6.);
      col=mix(col,vec3(1.,.85,.56),1.-smoothstep(.046,.050,dist));
      gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
      #include <colorspace_fragment>
      }`
  });
  const dome=new T.Mesh(new T.SphereGeometry(1,32,20),sky);dome.frustumCulled=false;dome.renderOrder=-60;world.add(dome);
  const clock={value:0};
  const cloud=new T.ShaderMaterial({
    uniforms:{time:clock},depthWrite:true,
    vertexShader:'varying vec2 coord;void main(){vec4 p=modelMatrix*vec4(position,1.);coord=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:`uniform float time;varying vec2 coord;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float mist(vec2 p){vec2 c=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(c),hash(c+vec2(1,0)),f.x),mix(hash(c+vec2(0,1)),hash(c+1.),f.x),f.y);}
    void main(){vec2 p=coord*vec2(.078,.11)+vec2(time*.032,-time*.012);
      float n=.58*mist(p)+.29*mist(p*2.+5.)+.13*mist(p*4.+15.);
      vec3 col=mix(vec3(.38,.51,.52),vec3(.88,.86,.76),smoothstep(.13,.84,n));
      gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
      #include <colorspace_fragment>
    }`
  });
  const cloudbed=new T.PlaneGeometry(400,400);cloudbed.rotateX(-Math.PI/2);
  const valley=new T.Mesh(cloudbed,cloud);valley.position.y=-3.35;world.add(valley);
  return (time:number,active:boolean)=>{clock.value=time;lamps.emissiveIntensity=active ? .59 : .4;};
}


