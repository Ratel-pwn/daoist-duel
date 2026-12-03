import * as T from 'three';

const TAU = 2 * Math.PI;

// The stars and the eclipsed planet sit at optical infinity while the cliffs,
// tide engine and lighthouses retain parallax when the camera follows the duel.
function makeFirmament(scene: T.Scene) {
  const sky = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: {time: {value: 0}},
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform float time;
      void main(){
        vec3 d = normalize(ray);
        vec3 horizon = vec3(.43,.38,.44);
        vec3 zenith = vec3(.027,.055,.145);
        float twist = atan(d.x,d.z);
        vec3 col = mix(horizon, zenith, smoothstep(-.012,.49,d.y));
        vec3 moon = normalize(vec3(-.41,.20,-1.));
        vec3 east = normalize(cross(moon,vec3(0.,1.,0.)));
        vec3 north = cross(east,moon);
        vec2 s = vec2(dot(d,east),dot(d,north));
        float r = length(s);
        float front = step(.7,dot(moon,d));
        col += vec3(.48,.19,.065)*exp(-r*5.8)*front;
        float auroraY = .23 + .072*sin(twist*3.+time*.035) + .025*sin(twist*8.);
        float curtain = d.y - auroraY;
        float band = exp(-abs(curtain)*22.) * (.45+.55*smoothstep(-.02,.08,curtain));
        float pleats = .72+.28*sin(twist*79.+sin(twist*17.+time*.12)*2.);
        col += band*pleats*mix(vec3(.018,.31,.28),vec3(.24,.10,.33),.5+.5*sin(twist*2.));
        float radius=.113;
        float aa=max(fwidth(r),.0002);
        float disc=(1.-smoothstep(radius-aa,radius+aa,r))*front;
        float eclipse=smoothstep(.113-aa,.113+aa,length(s-vec2(.022,.006)));
        vec3 mineral=vec3(.84,.61,.43) + .055*sin(170.*s.y+2.*sin(s.x*49.));
        col=mix(col,mix(vec3(.13,.135,.20),mineral,eclipse),disc);
        col+=front*vec3(.97,.57,.24)*exp(-abs(r-radius)*520.);
        vec2 slant=mat2(.946,-.324,.324,.946)*s;
        float ringDist=length(vec2(slant.x,slant.y*4.8));
        float orbit=exp(-abs(ringDist-.158)*690.)+.42*exp(-abs(ringDist-.168)*760.);
        col+=vec3(.99,.70,.39)*front*orbit*max(1.-disc,step(0.,slant.y));
        gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
        #include <colorspace_fragment>
      }`
  });
  const dome = new T.Mesh(new T.SphereGeometry(1, 48, 28), sky);
  dome.frustumCulled = false;
  dome.renderOrder = -50;
  scene.add(dome);

  const stars: number[] = [];
  for (let i = 0; i < 1800; i++) {
    const a = 2.39996 * i;
    const h = .028 + .967 * ((i * 193) % 1823) / 1823;
    const radial = Math.sqrt(1 - h * h);
    const x=radial*Math.cos(a), z=radial*Math.sin(a);
    if ((-.41*x+.2*h-z)/Math.sqrt(1.2081)>.991) continue;
    stars.push(x,h,z);
  }
  const points = new T.BufferGeometry();
  points.setAttribute('position', new T.Float32BufferAttribute(stars, 3));
  const field = new T.Points(points, new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:`varying float power;void main(){
      power = .23 + .77 * fract(position.x*985.14);
      gl_PointSize=1.+1.3*power;
      vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=clip.xyww;}`,
    fragmentShader:`varying float power;void main(){float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(.87,.92,1.,(1.-smoothstep(.12,.5,r))*power);}`
  }));
  field.renderOrder=-49;field.frustumCulled=false;scene.add(field);
  return sky.uniforms.time;
}

function makeOcean(scene:T.Scene) {
  const sea = new T.ShaderMaterial({
    uniforms:{time:{value:0}},
    vertexShader:`uniform float time;varying vec3 p;
    void main(){p=(modelMatrix*vec4(position,1.)).xyz;
      p.y+=.12*sin(p.z*.44+p.x*.13+time*.9)+.09*sin(p.x*.67-p.z*.21+time*.69);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform float time;varying vec3 p;
    void main(){
      float drift=p.z*2.4+p.x*.37+.9*sin(p.x*.49+time*.7)+time*.61;
      float rip=sin(drift)+.25*sin(p.z*1.9-p.x*.3+time);
      float foam=smoothstep(.96,1.24,rip)*(1.-smoothstep(.25,2.,fwidth(drift)));
      vec3 c=mix(vec3(.029,.137,.164),vec3(.09,.266,.278),.5+.46*sin(drift));
      float glint=exp(-abs(p.x+.38*abs(p.z)+2.)*.10);
      c+=foam*mix(vec3(.07,.20,.22),vec3(.80,.52,.26),glint);
      float farSea=smoothstep(25.,150.,length(p.xz));
      gl_FragColor=sRGBTransferEOTF(vec4(mix(c,vec3(.43,.38,.44),farSea*.98),1.));
      #include <colorspace_fragment>
    }`
  });
  const grid = new T.PlaneGeometry(420,420,144,144);
  grid.rotateX(-Math.PI/2);
  const water = new T.Mesh(grid, sea);water.position.y=-2.55;scene.add(water);
  return sea.uniforms.time;
}

type Instance = {x:number;y:number;z:number;sx:number;sy:number;sz:number;ry:number;rz:number};
function instance(x:number,y:number,z:number,sx:number,sy=sx,sz=sx,ry=0,rz=0):Instance {
  return {x,y,z,sx,sy,sz,ry,rz};
}

function repeat(scene:T.Scene, geometry:T.BufferGeometry, material:T.Material, placements:Instance[]){
  const group = new T.InstancedMesh(geometry,material,placements.length);
  const sample = new T.Object3D();
  placements.forEach((p,i)=>{
    sample.position.set(p.x,p.y,p.z);sample.rotation.set(0,p.ry,p.rz);sample.scale.set(p.sx,p.sy,p.sz);
    sample.updateMatrix();group.setMatrixAt(i,sample.matrix);
  });
  group.computeBoundingSphere();scene.add(group);
}

export function observatory(scene:T.Scene) {
  const skyTime=makeFirmament(scene), seaTime=makeOcean(scene);
  const basalt = new T.MeshStandardMaterial({color:0x354555,roughness:.91,flatShading:true});
  const copper = new T.MeshStandardMaterial({color:0xa97a51,metalness:.38,roughness:.48});
  const beacon = new T.MeshBasicMaterial({color:0xffc985});
  const beryl = new T.MeshStandardMaterial({color:0x4f9fa1,emissive:0x123d45,metalness:.25,roughness:.4,flatShading:true});
  const cap:Instance[]=[], pillars:Instance[]=[], arches:Instance[]=[], islands:Instance[]=[];
  const beacons:Instance[]=[], crystals:Instance[]=[], ribbon:Instance[]=[];

  // A broken tidal viaduct describes a 210 degree arc. Inward orientation keeps
  // the arches tangential to the circle, leaving the centre open for the duel.
  const radius=48, spacing=.113, archWidth=2*radius*Math.sin(spacing/2);
  for(let i=-16;i<=16;i++){
    const a=i*spacing;
    const x=radius*Math.sin(a), z=-radius*Math.cos(a);
    const height=4.4+1.7*Math.sin(a*4.7);
    pillars.push(instance(x,height/2-2.8,z,.87,height,.9,-a));
    cap.push(instance(x,height-2.8,z,.98,.35,1.16,-a));
    if(i<16 && i!==-11 && i!==1 && i!==6 && i!==12){
      const mid=a+spacing/2;
      arches.push(instance(radius*Math.sin(mid),height-2.8,-radius*Math.cos(mid),archWidth*.5,3,1.9,-mid));
    }
    if(i%3===0){
      crystals.push(instance(x,height-1.65,z,.41,1.08,.41,-a));
      beacons.push(instance(x,height-.28,z,.15,.25,.15));
    }
  }
  for(let i=0;i<74;i++){
    const a=i*2.39996, r=58+(i*31%71), h=5+(i*17%18);
    islands.push(instance(r*Math.cos(a),-1.8,r*Math.sin(a),4+i%6,h*.69,4+i%5,a,.15*Math.sin(i)));
  }
  for(const [x,z,h] of [[-23,-20,9],[27,-14,12],[21,16,8],[-26,9,10],[-44,-36,15],[38,33,13]]){
    pillars.push(instance(x,h/2-2.6,z,1.15,h,1.15));
    cap.push(instance(x,h-2.5,z,1.7,.5,1.7));
    crystals.push(instance(x,h-1.7,z,.5,1.12,.5));
    beacons.push(instance(x,h-.32,z,.19,.28,.19));
    ribbon.push(instance(x,h-1.2,z,1.4,1.4,1.4,0,.22));
  }
  repeat(scene,new T.CylinderGeometry(.70,1,1,8),basalt,pillars);
  repeat(scene,new T.CylinderGeometry(.9,1,1,8),copper,cap);
  repeat(scene,new T.TorusGeometry(1,.13,5,24,Math.PI),basalt,arches);
  repeat(scene,new T.IcosahedronGeometry(1,0),basalt,islands);
  repeat(scene,new T.OctahedronGeometry(1),beryl,crystals);
  repeat(scene,new T.SphereGeometry(1,8,6),beacon,beacons);
  repeat(scene,new T.TorusGeometry(1,.037,6,48),copper,ribbon);

  // The central tide engine is suspended between two basalt pylons. Partially
  // broken orbits expose the moving core and orient the player at a distance.
  const engine = new T.Group();engine.position.set(4.5,9,-42);scene.add(engine);
  const add=(parent:T.Object3D,g:T.BufferGeometry,m:T.Material)=>{
    const mesh=new T.Mesh(g,m);parent.add(mesh);return mesh;
  };
  const axis=add(engine,new T.TorusGeometry(8,.30,6,98,TAU*.89),copper);
  axis.rotation.z=.34;
  const tracer=add(engine,new T.TorusGeometry(8.4,.040,5,110,TAU*.82),beacon);
  tracer.rotation.z=.50;
  for(const side of [-1,1]){
    const leg=add(engine,new T.CylinderGeometry(.64,1.45,12,7),basalt);
    leg.position.set(side*7.2,-5.95,0);leg.rotation.z=side*.15;
  }
  const inner = add(engine,new T.TorusGeometry(6.5,.15,6,88),copper);
  const ecliptic=add(engine,new T.TorusGeometry(5.4,.18,6,88),beryl);
  const core = add(engine,new T.IcosahedronGeometry(1.22),beryl);
  const lantern = add(engine,new T.TorusGeometry(1.65,.07,6,64),beacon);
  const ticks:T.InstancedMesh = new T.InstancedMesh(new T.OctahedronGeometry(1),copper,36);
  const mark=new T.Object3D();
  for(let i=0;i<36;i++){
    const a=i*TAU/36;mark.position.set(7.57*Math.cos(a),7.57*Math.sin(a),0);
    mark.scale.set(.10,i%3===0?.59:.28,.12);mark.rotation.z=a-Math.PI/2;mark.updateMatrix();
    ticks.setMatrixAt(i,mark.matrix);
  }
  engine.add(ticks);
  let spin=0,lastTime=0;
  return (t:number,active:boolean)=>{
    const dt=Math.max(0,Math.min(.1,t-lastTime));lastTime=t;
    spin+=dt*(active?.9:.17);
    skyTime.value=t;seaTime.value=t;
    inner.rotation.set(.85,spin,.3);
    ecliptic.rotation.set(-.60,-spin*.76,1.14);
    core.rotation.set(spin,spin*.5,Math.sin(t*.5)*.21);
    lantern.rotation.set(.48,spin*.92,-.68);
  };
}

