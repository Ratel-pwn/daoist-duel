import * as T from 'three';
import type { Skill } from '../types';

const HIT = .68;
const DURATION = 2.55;
const TAU = Math.PI * 2;
const up = new T.Vector3(0, 1, 0);
const sat = (n: number) => T.MathUtils.clamp(n, 0, 1);
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
type Element = 'phoenix' | 'arc' | 'meteor' | 'umbra' | 'gale' | 'fault';
const forms: Record<string, Element> = {
  flame_purgatory:'phoenix', thunder_flash:'arc', thunder_god_speed:'meteor',
  moon_catastrophe:'umbra', wind_typhon:'gale', stone_arcs:'fault'
};
const palette: Record<Element, [number, number, number]> = {
  phoenix:[0xff401d,0xffd95e,0x76202b], arc:[0x387dff,0xc7faff,0x314cc2],
  meteor:[0xff9229,0xffefad,0x873642], umbra:[0x9826f0,0xffa6ff,0x271952],
  gale:[0x16b4a4,0xa8ffe8,0x256075], fault:[0xdd662c,0xffc457,0x624042]
};

// A tileable, band-limited noise atlas keeps the turbulence independent of screen resolution.
// Each channel uses a separate phase, so spirals and billows never share a visible seam.
function makeNoise() {
  const size = 128, pixels = new Uint8Array(size*size*4);
  let state = 0x68d451aa;
  const random = () => { state = (Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296; };
  const lattices = [4,8,16,32,64].map(n => ({n,values:Float32Array.from({length:n*n*3},random)}));
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    for(let c=0;c<3;c++){
      let sum=0;
      lattices.forEach(({n,values},octave)=>{
        const fx=x*n/size, fy=y*n/size, ix=Math.floor(fx), iy=Math.floor(fy);
        let a=fx-ix,b=fy-iy; a=a*a*(3-2*a); b=b*b*(3-2*b);
        const sample=(i:number,j:number)=>values[((j%n)*n+i%n)*3+c];
        sum+=T.MathUtils.lerp(T.MathUtils.lerp(sample(ix,iy),sample(ix+1,iy),a),
          T.MathUtils.lerp(sample(ix,iy+1),sample(ix+1,iy+1),a),b)*(.5**(octave+1));
      });
      pixels[(y*size+x)*4+c]=Math.round(sat((sum-.485)*1.75+.5)*255);
    }
    pixels[(y*size+x)*4+3]=255;
  }
  const texture=new T.DataTexture(pixels,size,size,T.RGBAFormat);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;return texture;
}

interface Puff {
  center:T.Vector3; speed:T.Vector3; birth:number; life:number; size:number;
  heat:number; gravity:number; spin:number; offset:T.Vector3; twist:number; opacity:number;
}

// One instanced draw for every moving eddy. Large sprites have rounded, eroded edges;
// hot gas gains a thin incandescent edge inside a cooler translucent body.
function makePlumes(puffs:Puff[], noise:T.Texture, age:{value:number}, colors:[number,number,number]){
  const quad=new T.PlaneGeometry(1,1);
  const geo=new T.InstancedBufferGeometry();
  geo.index=quad.index;geo.setAttribute('position',quad.attributes.position);geo.setAttribute('uv',quad.attributes.uv);
  const attr=(name:string,n:number,values:number[])=>geo.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(values),n));
  attr('origin',3,puffs.flatMap(p=>p.center.toArray()));
  attr('motion',3,puffs.flatMap(p=>p.speed.toArray()));
  attr('arm',3,puffs.flatMap(p=>p.offset.toArray()));
  attr('timing',4,puffs.flatMap(p=>[p.birth,p.life,p.size,p.heat]));
  attr('eddy',4,puffs.flatMap(p=>[p.gravity,p.spin,p.twist,p.opacity]));
  attr('seed',1,puffs.map((_,i)=>(i*.618034)%1));
  geo.instanceCount=puffs.length;
  const material=new T.ShaderMaterial({
    uniforms:{age,noise:{value:noise},fire:{value:new T.Color(colors[0])},
      core:{value:new T.Color(colors[1])},ash:{value:new T.Color(colors[2])}},
    transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 origin,motion,arm; attribute vec4 timing,eddy; attribute float seed;
      uniform float age; varying vec2 tile; varying vec4 info; varying float alpha;
      void main(){
        float t=age-timing.x; float life=clamp(t/timing.y,0.,1.);
        float a=t*eddy.z; vec3 offset=vec3(arm.x*cos(a)-arm.z*sin(a),arm.y,arm.x*sin(a)+arm.z*cos(a));
        vec3 p=origin+motion*t+offset; p.y+=.5*eddy.x*t*t;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float rot=seed*6.283+eddy.y*t; mat2 spin=mat2(cos(rot),sin(rot),-sin(rot),cos(rot));
        float depthFade=smoothstep(.30,1.55,-mv.z);
        mv.xy+=spin*position.xy*timing.z*(.48+1.16*sqrt(life))*mix(.20,1.,depthFade);
        gl_Position=projectionMatrix*mv; tile=uv;
        info=vec4(life,seed,timing.w,t);
        alpha=smoothstep(0.,.085,life)*(1.-smoothstep(.38,1.,life))*eddy.w*depthFade;
        if(t<0. || life>=1.)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`uniform sampler2D noise;uniform vec3 fire,core,ash;varying vec2 tile;varying vec4 info;varying float alpha;
      void main(){
        vec2 u=tile-.5; vec2 flow=texture2D(noise,tile*.65+info.y*5.+vec2(0.,-info.w*.11)).rg-.5;
        float field=texture2D(noise,tile*.72+flow*.40+vec2(info.y*3.7,info.w*.14)).r;
        float density=1.-length(u)*2.+(field-.50)*.83;
        float mass=smoothstep(.04,.47,density);
        float burn=clamp(info.z+field*.68-.43-info.x*.52,0.,1.);
        float fibers=texture2D(noise,tile*1.55+flow*.32-info.w*.08).g;
        vec3 col=mix(ash*.72,fire*1.05,smoothstep(.09,.65,burn));
        col=mix(col,core*2.35,smoothstep(.61,.98,burn)*(.42+.58*fibers));
        float opacity=mass*alpha*(.69+.31*fibers);
        if(opacity<.012)discard; gl_FragColor=vec4(col,opacity);
      }`
  });
  const object=new T.Mesh(geo,material);object.frustumCulled=false;object.renderOrder=5;
  return object;
}

function createCast(skill:Skill, origin:T.Vector3, target:T.Vector3, noise:T.Texture){
  const form=forms[skill.id]??'arc', colors=palette[form];
  const start=origin.clone(),end=target.clone(),floor=end.clone().setY(.12);
  const span=Math.hypot(target.x-origin.x,target.z-origin.z);
  const ahead=end.clone().sub(start).setY(0).normalize();
  if(!ahead.lengthSq())ahead.set(0,0,-1);
  const across=v(ahead.z,0,-ahead.x);
  const root=new T.Group();root.name='spell-'+skill.id;
  const age={value:0}, puffs:Puff[]=[];
  const frames:Array<(t:number)=>void>=[];
  const materials=new Set<T.Material>(), geometries=new Set<T.BufferGeometry>();
  const own=<M extends T.Material>(m:M)=>{materials.add(m);return m;};
  function mesh<G extends T.BufferGeometry,M extends T.Material>(g:G,m:M,parent:T.Object3D=root){
    geometries.add(g);own(m);const item=new T.Mesh(g,m);parent.add(item);return item;
  }
  const focus=v();
  const hot=own(new T.MeshBasicMaterial({color:colors[1],toneMapped:false}));hot.color.multiplyScalar(3.2);
  const gem=own(new T.MeshStandardMaterial({color:colors[2],emissive:colors[0],emissiveIntensity:.29,flatShading:true,roughness:.32,metalness:.27}));
  let state=7169+skill.id.length;
  const rand=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
  function puff(center:T.Vector3,speed:T.Vector3,birth:number,life:number,size:number,heat:number,
    opacity=.72,gravity=0,offset=v(),twist=0){
    puffs.push({center:center.clone(),speed,birth,life,size,heat,gravity,offset,twist,opacity,spin:(rand()-.5)*2.5});
  }
  function local(base:T.Vector3,x:number,y:number,z:number){
    return base.clone().addScaledVector(across,x).addScaledVector(up,y).addScaledVector(ahead,z);
  }
  function path(u:number){
    const arc=Math.sin(Math.PI*u);
    const p=start.clone().lerp(end,u);
    if(form==='meteor')return p.addScaledVector(up,Math.min(1.35,span*.24)*arc).addScaledVector(across,Math.min(.85,span*.13)*arc);
    if(form==='umbra')return p.addScaledVector(across,Math.min(1.35,span*.22)*arc).addScaledVector(up,.46*arc);
    if(form==='fault')return p.addScaledVector(up,-1.45*arc);
    return p.addScaledVector(up,(form==='phoenix'?Math.min(.58,span*.12):.32)*arc);
  }

  // A continuous screen-facing strip has a hot spine, turbulent outer fringe,
  // tapered tips and a moving reveal. It retains its width from overhead.
  function stream(points:T.Vector3[],width:number,birth:number,arrival:number,tail:number, tint=colors[0],
    parent:T.Object3D=root,persist=false){
    const pos:number[]=[],tan:number[]=[],uv:number[]=[],indices:number[]=[];
    for(let i=0;i<points.length;i++){
      const tang=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      for(let s=0;s<2;s++){pos.push(...points[i].toArray());tan.push(...tang.toArray());uv.push(i/(points.length-1),s);}
      if(i){const k=2*i;indices.push(k-2,k-1,k,k,k-1,k+1);}
    }
    const geo=new T.BufferGeometry();geo.setIndex(indices);
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('tangentDir',new T.Float32BufferAttribute(tan,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const m=own(new T.ShaderMaterial({uniforms:{age,clock:{value:new T.Vector4(birth,arrival,tail,width)},
      hue:{value:new T.Color(tint)},hot:{value:new T.Color(colors[1])},noise:{value:noise},persistent:{value:persist?1.:0.}},
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      vertexShader:`attribute vec3 tangentDir; uniform vec4 clock; varying vec2 tile;
        void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec2 axis=(mat3(modelViewMatrix)*tangentDir).xy;
        axis/=max(length(axis),.0001);
        float width=clock.w*mix(.16,1.,smoothstep(.45,2.0,-p.z));
        p.xy+=vec2(-axis.y,axis.x)*(uv.y*2.-1.)*width;
        tile=uv;gl_Position=projectionMatrix*p;}`,
      fragmentShader:`uniform vec4 clock;uniform vec3 hue,hot;uniform float age,persistent;uniform sampler2D noise;varying vec2 tile;
        void main(){float span=max(.001,clock.y-clock.x);
        float elapsed=age-clock.x;float front=clamp(elapsed/span,0.,1.);
        float rear=clamp((elapsed-clock.z)/span,0.,1.)*(1.-persistent);
        if(elapsed<0.||tile.x>front||tile.x<rear)discard;
        float tight=min(1.,.16+8.*min(tile.x-rear,front-tile.x));
        float n=texture2D(noise,vec2(tile.x*2.5-age*.7,tile.y*.45+age*.13)).r;
        float y=abs(tile.y*2.-1.)/max(.03,tight);
        float sheath=exp(-y*y*4.)*smoothstep(.16,.9,n);
        float center=exp(-y*y*58.);float fade=1.-smoothstep(clock.y+clock.z*.38,clock.y+clock.z,age);
        float energy=fade*(.76+.24*sin(13.*tile.x-age*15.));
        gl_FragColor=vec4(hue*(sheath*.97)+mix(hue,hot,.8)*center*3.5,energy*(1.-smoothstep(.76,1.,y)));}`
    }));
    const line=mesh(geo,m,parent);line.frustumCulled=false;line.renderOrder=7;
    frames.push(t=>{line.visible=t>=birth&&t<arrival+tail;});
    return line;
  }
  const sample=(n:number,fn:(u:number,i:number)=>T.Vector3)=>Array.from({length:n},(_,i)=>fn(i/(n-1),i));
  const head=new T.Group();head.rotation.y=Math.atan2(ahead.x,ahead.z);root.add(head);
  frames.push(t=>{
    const u=sat(t/HIT);
    head.visible=t<HIT;focus.copy(path(u));head.position.copy(focus);
    head.scale.setScalar(.10+.90*T.MathUtils.smoothstep(u,0,.72));
  });
  // A palm-sized spiral precedes the full projectile as it unfurls downrange.
  for(let i=0;i<3;i++){
    const a=i*TAU/3;
    stream(sample(24,u=>local(start,Math.cos(a+u*2.3)*(1-u)*.17,
      Math.sin(a+u*2.3)*(1-u)*.17,u*.16)),.018,0,.13,.21);
  }

  if(form==='phoenix'){
    // A fan of curved, individually tapered flight feathers. The outline banks
    // and flaps while the trailing flame is shed from the tips in world space.
    const enamel=own(new T.MeshStandardMaterial({color:0xce2410,emissive:0xff4612,emissiveIntensity:1.15,side:T.DoubleSide}));
    const sunlit=own(new T.MeshBasicMaterial({color:0xffa631,side:T.DoubleSide}));sunlit.color.multiplyScalar(1.7);
    for(const sign of [-1,1]){
      const wing=new T.Group();head.add(wing);
      for(let j=0;j<8;j++){
        const u=j/7, span=1.6+u*.82, tipZ=-1.42+u*2.04;
        const coords:number[]=[], indices:number[]=[];
        for(let k=0;k<13;k++){
          const s=k/12;
          const x=sign*(.08+span*s), y=.64*Math.sin(s*Math.PI*.87)+u*.20;
          const z=tipZ*s-.28*Math.sin(Math.PI*s)+.13;
          const w=Math.pow(Math.sin(Math.PI*s),.72)*(.16+.10*u);
          coords.push(x,y,z+w,x,y+.08*Math.sin(Math.PI*s),z,x,y,z-w);
          if(k){const n=k*3;indices.push(n-3,n,n-2,n-2,n,n+1,n-2,n+1,n-1,n-1,n+1,n+2);}
        }
        const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
        geo.setIndex(indices);geo.computeVertexNormals();mesh(geo,j%3===1?sunlit:enamel,wing);
      }
      frames.push(t=>{wing.rotation.z=sign*(.20+.48*Math.sin(t*13-.5));wing.rotation.y=-sign*.14;});
      for(let i=0;i<48;i++){
        const u=i/48,a=sign*(.55+1.65*rand());
        const spread=.10+.90*T.MathUtils.smoothstep(u,0,.72);
        puff(local(path(u),a*spread,(.2+.4*rand())*spread,(-.28-rand()*.5)*spread),
          v(sign*.42,.25+rand(),-.2),u*HIT,.35+rand()*.37,(.52+rand()*.98)*spread,.96-u*.12,.48);
      }
    }
    mesh(new T.IcosahedronGeometry(.28,1),hot,head).scale.set(.76,1.18,3.6);
    // A crown of fire flowers outwards and then curls upward.
    for(let i=0;i<7;i++){
      const a=i*TAU/7;
      const petal=(u:number)=>{
        const reach=Math.sin(u*Math.PI*.78)*3.25;
        return local(floor,Math.cos(a+.48*u)*reach,.22+3.5*u**1.4,Math.sin(a+.48*u)*reach);
      };
      stream(sample(30,petal),.24,HIT+i*.012,HIT+.37+i*.012,.47);
      for(let j=0;j<18;j++){
        const u=j/17;
        puff(petal(u),v(.15*Math.cos(a),.42+rand()*.8,.15*Math.sin(a)),HIT+u*.32,.49+rand()*.65,
          .88+1.24*Math.sin(Math.PI*u),.75+.22*(1-u),.54);
      }
    }
  }else if(form==='arc'){
    const tip=mesh(new T.OctahedronGeometry(.33),hot,head);tip.scale.set(.6,.6,4.5);
    const jag=(a:T.Vector3,b:T.Vector3,n:number,amp:number)=>sample(n,u=>{
      const p=a.clone().lerp(b,u), spread=Math.sin(Math.PI*u)*amp;
      return p.add(v((rand()-.5)*spread,(rand()-.5)*spread,(rand()-.5)*spread));
    });
    for(let i=0;i<3;i++){
      const center=jag(start,end,22,1.04+.3*i);
      stream(center,i===0?.27:.15,i*.045,HIT,.30,i===0?0x9fdcff:0x3049ff);
      for(let k=0;k<4;k++){
        const index=4+k*4, p=center[index], fork=p.clone().addScaledVector(across,(k%2?1:-1)*(1+rand()*1.3)).addScaledVector(ahead,.7);
        stream(jag(p,fork,7,.70),.11,i*.045+index/22*HIT,index/22*HIT+.15+i*.045,.20);
      }
    }
    // A split discharge lands, recoils, then joins the same ion channel again.
    const top=local(floor,.7,8.6,-.8);
    for(let pulse=0;pulse<2;pulse++){
      const when=HIT+pulse*.29, channel=jag(top,floor,19,1.9);
      stream(channel,pulse===0?.41:.29,when-.09,when+.035,.21,0x80ccff);
      for(let j=0;j<5;j++){
        const p=channel[3+j*2], land=local(floor,(rand()-.5)*6,rand()*.7,(rand()-.5)*5);
        stream(jag(p,land,12,1.2),.14,when+.01,when+.13,.18);
      }
    }
    for(let i=0;i<58;i++){
      const a=rand()*TAU,r=.30+rand()*2.9;
      puff(local(floor,r*Math.cos(a),.24,r*Math.sin(a)),v(Math.cos(a)*.4,1+rand()*2,Math.sin(a)*.4),
        HIT+rand()*.30,.42+rand()*.45,.7+rand()*.65,.43,.46);
    }
  }else if(form==='meteor'){
    const rock=mesh(new T.IcosahedronGeometry(.54,0),gem,head);
    const vein=mesh(new T.OctahedronGeometry(.58),hot,head);vein.scale.set(.45,1.2,.64);
    frames.push(t=>{rock.rotation.set(t*6,t*8,0);});
    for(let j=0;j<66;j++){
      const u=j/66, pos=path(u);
      puff(pos,v((rand()-.5)*1.2,.55,(rand()-.5)*1.2),u*HIT,.42+rand()*.6,1.25+rand(),.96,.64);
    }
    // Every meteor has a molten leading edge, a broad luminous tail and an afterimage of rolling smoke.
    for(let i=0;i<7;i++){
      const a=TAU*i/7, r=i===0?0:1.0+rand()*1.5;
      const land=local(floor,Math.cos(a)*r,.20,Math.sin(a)*r);
      const top=local(land,-2-rand()*1.5,5.8+rand()*2.4,-.9-rand()*1.1);
      const delay=i*.09,begin=.32+delay,arrive=HIT+delay;
      const trail=(u:number)=>top.clone().lerp(land,u).addScaledVector(across,.48*Math.sin(Math.PI*u));
      stream(sample(21,trail),i===0?.46:.32,begin,arrive,.19);
      const shard=mesh(new T.DodecahedronGeometry(i===0?.40:.25),hot);
      frames.push(t=>{shard.visible=t>=begin&&t<arrive;
        if(shard.visible){shard.position.copy(trail(sat((t-begin)/(arrive-begin))));shard.rotation.y=t*8;}});
      for(let j=0;j<18;j++){
        const u=j/17;
        puff(trail(u),v((rand()-.5)*.52,.40,(rand()-.5)*.52),begin+u*(arrive-begin),
          .38+rand()*.55,.90+rand()*.8,.69+rand()*.30,.55);
      }
      for(let j=0;j<10;j++){
        const ang=rand()*TAU, speed=1.5+rand()*3.4;
        puff(land,v(Math.cos(ang)*speed,1.4+rand()*2.7,Math.sin(ang)*speed),arrive,.48+rand()*.44,1.6,.89,.61,-2.1);
      }
    }
  }else if(form==='umbra'){
    // Backlit event horizon. Its edge and the warped accretion disc are world
    // geometry, so the dark core naturally occults the far side of the disc.
    const voidMat=own(new T.ShaderMaterial({
      vertexShader:`varying vec3 eye,n;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);
        eye=-mv.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*mv;}`,
      fragmentShader:`varying vec3 eye,n;void main(){float f=1.-max(0.,dot(normalize(n),normalize(eye)));
        vec3 c=vec3(.010,.003,.024)+pow(f,2.4)*vec3(.62,.055,1.28)+pow(f,7.)*vec3(2.4,.68,2.1);
        gl_FragColor=vec4(c,1.);}`
    }));
    const discMat=own(new T.ShaderMaterial({uniforms:{age,noise:{value:noise}},side:T.DoubleSide,transparent:true,
      depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float age;uniform sampler2D noise;varying vec3 p;
        void main(){float r=length(p.xy),a=atan(p.y,p.x);float u=clamp((r-.76)/1.55,0.,1.);
          vec2 coord=vec2(cos(a),sin(a))*(1.+4.*u);float n=texture2D(noise,coord*.24+age*.17).r;
          float arm=.5+.5*cos(3.*a-10.*u+age*6.+n*3.);
          float bands=pow(.5+.5*sin(53.*u+n*6.+age*3.),2.);
          float body=smoothstep(.01,.13,u)*(1.-smoothstep(.53,1.,u));
          vec3 c=mix(vec3(.52,.023,1.25),vec3(2.15,.56,1.8),arm*bands);
          gl_FragColor=vec4(c,body*(.28+.72*arm)*(.42+.58*bands));}`
    }));
    const blackSun=new T.Group();root.add(blackSun);
    mesh(new T.SphereGeometry(.95,48,28),voidMat,blackSun);
    const halo=mesh(new T.RingGeometry(.76,2.32,100,12),discMat,blackSun);halo.rotation.set(-1.03,.20,.15);
    const crescent=mesh(new T.TorusGeometry(1.09,.042,8,72,Math.PI*1.50),hot,blackSun);
    crescent.rotation.set(-.36,.51,.56);
    frames.push(t=>{
      blackSun.position.copy(t<HIT?focus:end);
      const life=sat((t-HIT)/1.38);
      const size=t<HIT?.14+.58*sat(t/.15):Math.max(.001,(.72+.74*Math.sin(life*Math.PI))*(1-sat((life-.75)/.25)));
      blackSun.scale.setScalar(size);blackSun.visible=t<HIT+1.38;
      crescent.rotation.z=t*2.75;halo.rotation.y=.20+.20*Math.sin(t*3.8);
    });
    for(let j=0;j<3;j++){
      const a=j*TAU/3;
      const spiral=(u:number)=>local(end,(3.9-3.45*u)*Math.cos(a+u*3.7),-.48+u*.75,
        (3.9-3.45*u)*Math.sin(a+u*3.7));
      stream(sample(42,spiral),.19,HIT+j*.065,HIT+.50+j*.065,.54,0xc97aff);
      for(let i=0;i<26;i++){const u=i/25;
        puff(spiral(u),v(0,.25,0),HIT+u*.49,.55+rand()*.26,1+.4*rand(),.42,.45);}
    }
  }else if(form==='gale'){
    const spool=new T.Group();root.add(spool);
    const funnel=own(new T.ShaderMaterial({
      uniforms:{age,noise:{value:noise}},transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`uniform float age;varying vec2 tile;void main(){tile=uv;vec3 p=position;
        p.x+=.28*sin(uv.y*4.+age*4.)*uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader:`varying vec2 tile;uniform float age;uniform sampler2D noise;
        void main(){float a=tile.x*6.283;float h=tile.y;
          float t=a*3.-h*15.+age*9.;float n=texture2D(noise,vec2(cos(a),sin(a))*.4+vec2(h*.8,-age*.18)).r;
          float stripe=pow(.5+.5*cos(t+n*3.7),2.3);
          float strands=pow(.5+.5*sin(t*3.+n*5.),2.);
          float edge=smoothstep(.00,.10,h)*(1.-smoothstep(.81,1.,h));
          vec3 c=mix(vec3(.015,.25,.25),vec3(.27,1.54,1.03),stripe*strands);
          gl_FragColor=vec4(c,edge*(.08+.86*stripe)*(.35+.65*n));}`
    }));
    const funnelGeo=new T.CylinderGeometry(1.87,.24,4.5,72,24,true);
    const sleeve=mesh(funnelGeo,funnel,spool);sleeve.position.y=2.25;
    for(let j=0;j<3;j++){
      const a=j*TAU/3;
      stream(sample(44,u=>v((.36+1.6*u)*Math.cos(a+u*7.5),.35+3.7*u,(.36+1.6*u)*Math.sin(a+u*7.5))),
        .15,0,.34,1.94,0x9bffd8,spool,true);
    }
    frames.push(t=>{
      const life=sat((t-HIT)/1.46);
      spool.position.copy(t<HIT?focus:floor);
      const size=t<HIT?.19+.27*sat(t/.20):(.45+.86*Math.sin(Math.PI*life))*(1-sat((life-.75)/.25));
      spool.scale.setScalar(Math.max(.001,size));spool.rotation.y=t*4.3;spool.visible=t<HIT+1.46;
    });
    for(let i=0;i<105;i++){
      const a=i*2.39996, r=.5+rand()*1.52;
      puff(floor,v(0,1.1+rand()*3.2,0),HIT+rand()*.82,.54+rand()*.75,1.0+rand()*.88,.35+rand()*.47,.51,
        .85,v(Math.cos(a)*r,.05+rand()*.65,Math.sin(a)*r),3.8+rand()*2.2);
    }
  }else{
    // A cascading subterranean fault: hexagonal shards arrive in a line before
    // the outer crown punches up at the victim's feet.
    const splinter=new T.CylinderGeometry(.16,.40,1,6,1);
    const cap=new T.ConeGeometry(.16,.34,6);cap.translate(0,.66,0);
    const shardMat=own(new T.MeshPhysicalMaterial({color:0x63334a,emissive:0xb54016,emissiveIntensity:.19,
      roughness:.2,metalness:.5,clearcoat:.68,flatShading:true}));
    const cut=own(new T.MeshBasicMaterial({color:0xf69038}));cut.color.multiplyScalar(1.5);
    const buildShard=(p:T.Vector3,h:number,a:number,birth:number,life:number)=>{
      const cluster=new T.Group();root.add(cluster);cluster.position.copy(p);
      const blade=mesh(splinter,shardMat,cluster);blade.position.y=.5;
      const peak=mesh(cap,cut,cluster);peak.position.y=.50;
      const seam=mesh(new T.BoxGeometry(.019,.79,.04),hot,cluster);seam.position.set(.04,.47,.28);
      frames.push(t=>{const u=sat((t-birth)/life);cluster.visible=u>0&&u<1;
        const scale=Math.min(1,u*8)*Math.pow(1-sat((u-.58)/.42),2);
        cluster.scale.set(.90,h*scale,.90);cluster.rotation.set(.24*Math.cos(a),a,.37*Math.sin(a));});
    };
    for(let i=0;i<12;i++){
      const u=i/11, p=path(u);p.y=.04;p.addScaledVector(across,(i%2?1:-1)*(.28+.4*u));
      buildShard(p,.70+u*1.14,i*2.4,u*HIT,.69);
      for(let j=0;j<4;j++)puff(p,v((rand()-.5)*2,1.1+rand(),(rand()-.5)*1.5),HIT*u,.65,
        .89+rand()*.70,.42,.65,-.3);
    }
    for(let i=0;i<14;i++){
      const a=i*2.39996,r=1.00+1.35*rand();
      buildShard(local(floor,Math.cos(a)*r,0,Math.sin(a)*r),1.45+rand()*2.55,a,HIT+i*.020,1.22+rand()*.27);
    }
    for(let i=0;i<70;i++){
      const a=rand()*TAU,r=.65+rand()*1.24;
      puff(local(floor,r*Math.cos(a),.13,r*Math.sin(a)),v(Math.cos(a)*2.2,1.6+rand()*2,Math.sin(a)*2.2),
        HIT+rand()*.33,.63+rand()*.69,1.55+rand(),.31+rand()*.34,.65,-2.5);
    }
  }


  // Shed incandescent fragments on contact. A single instanced draw renders
  // each spark as a tapered streak aligned to its projected ballistic velocity.
  const count=form==='umbra'?84:132;
  const sparkGeo=new T.InstancedBufferGeometry(), quad=new T.PlaneGeometry(1,1);
  sparkGeo.index=quad.index;sparkGeo.setAttribute('position',quad.attributes.position);sparkGeo.setAttribute('uv',quad.attributes.uv);
  const kicks:number[]=[], params:number[]=[];
  for(let i=0;i<count;i++){
    const a=i*2.39996, r=1+rand()*5.8, y=(form==='fault'?2.1:.8)+rand()*5.8;
    kicks.push(r*Math.cos(a),y,r*Math.sin(a));params.push(rand()*.19,.42+rand()*1.02,.02+rand()*.047,rand());
  }
  sparkGeo.setAttribute('kick',new T.InstancedBufferAttribute(new Float32Array(kicks),3));
  sparkGeo.setAttribute('data',new T.InstancedBufferAttribute(new Float32Array(params),4));sparkGeo.instanceCount=count;
  const sparks=mesh(sparkGeo,new T.ShaderMaterial({uniforms:{age,tint:{value:new T.Color(colors[0])},hot:{value:new T.Color(colors[1])}},
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`uniform float age;attribute vec3 kick;attribute vec4 data;varying vec2 tile;varying float glow;
      void main(){float t=age-.68-data.x;float u=clamp(t/data.y,0.,1.);vec3 p=kick*t;p.y-=4.4*t*t;
        vec4 mv=modelViewMatrix*vec4(p,1.);vec2 speed=(mat3(modelViewMatrix)*(kick-vec3(0.,8.8*t,0.))).xy;
        vec2 dir=speed/max(length(speed),.001);vec2 side=vec2(-dir.y,dir.x);
        mv.xy+=dir*position.x*(.065+min(.65,length(speed)*.045))+side*position.y*data.z*2.;
        gl_Position=projectionMatrix*mv;tile=uv;glow=(1.-u)*(.5+data.w*.5);
        if(t<0.||u>=1.)gl_Position=vec4(2.,2.,2.,1.);}`,
    fragmentShader:`uniform vec3 tint,hot;varying vec2 tile;varying float glow;
      void main(){float a=max(0.,1.-length(tile*2.-1.));gl_FragColor=vec4(mix(tint,hot,glow)*2.8,glow*a);}`
  }));
  sparks.position.copy(end);sparks.frustumCulled=false;sparks.renderOrder=8;
  for(let i=0;i<24;i++){
    const a=i*2.39996;const drift=v(Math.cos(a)*.46,.40+rand()*.55,Math.sin(a)*.46);
    puff(local(start,.095*Math.cos(a),rand()*.09,.095*Math.sin(a)),drift,rand()*.10,.23+rand()*.20,
      .12+rand()*.18,.74+rand()*.24,.56);
  }
  if(form==='arc'||form==='umbra'||form==='gale'){
    for(let i=0;i<48;i++){
      const u=i/47,pos=path(u);
      puff(pos,v((rand()-.5)*.65,.38+rand()*.32,(rand()-.5)*.65),u*HIT,.32+rand()*.41,
        form==='umbra'?1.5:1.05,.45+rand()*.40,.56);
    }
  }
  const clouds=makePlumes(puffs,noise,age,colors);
  geometries.add(clouds.geometry);own(clouds.material);root.add(clouds);
  return {root,focus,end,tint:colors[0],elapsed:0,
    draw(t:number){age.value=t;sparks.visible=t>=HIT;for(const update of frames)update(t);},
    dispose(){root.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}
  };
}

export function createDuelSpells(scene:T.Scene){
  const noise=makeNoise(), lamp=new T.PointLight(0xffffff,0,15,2);
  scene.add(lamp);
  const active:ReturnType<typeof createCast>[]=[];
  return {
    cast(skill:Skill,start:T.Vector3,end:T.Vector3){
      const spell=createCast(skill,start,end,noise);
      spell.draw(0);scene.add(spell.root);active.push(spell);
    },
    update(dt:number){
      for(let i=active.length-1;i>=0;i--){
        const spell=active[i];spell.elapsed+=dt;
        if(spell.elapsed>=DURATION){spell.dispose();active.splice(i,1);}
        else spell.draw(spell.elapsed);
      }
      const last=active[active.length-1];
      if(last){
        lamp.color.setHex(last.tint);lamp.position.copy(last.elapsed<HIT?last.focus:last.end);
        lamp.intensity=last.elapsed<HIT
          ?.08+15*T.MathUtils.smoothstep(last.elapsed,0,HIT)
          :38*Math.exp(-3.9*(last.elapsed-HIT));
      }else lamp.intensity=0;
    },
    dispose(){active.forEach(s=>s.dispose());active.length=0;scene.remove(lamp);lamp.dispose();noise.dispose();}
  };
}


