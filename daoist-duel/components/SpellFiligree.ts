import * as T from 'three';
import type {Skill} from '../types';

const TAU = Math.PI * 2;
const HIT = .68;
const LIFE = 2;
const sat = (x:number) => T.MathUtils.clamp(x,0,1);
const rand = (i:number) => ((i * 7919 + 1367) % 9973) / 9973;
type Form = 'feather'|'surge'|'star'|'moon'|'leaf'|'crystal';
const style:Record<string,Form> = {
  flame_purgatory:'feather', thunder_flash:'surge', thunder_god_speed:'star',
  moon_catastrophe:'moon', wind_typhon:'leaf', stone_arcs:'crystal'
};
const colors:Record<Form,[number,number,number]> = {
  feather:[0xd73350,0xff8b28,0xffeaa5], surge:[0x6041ff,0x31abff,0xebffff],
  star:[0xff545b,0xffa830,0xfffbc4], moon:[0x7250f3,0xef8ce9,0xffe6ff],
  leaf:[0x138aaa,0x35dfc0,0xe6ffc5], crystal:[0x75365c,0xff9060,0xffe9a2]
};

function jewel(form:Form) {
  const xyz:number[] = [], rgb:number[] = [];
  const tones = colors[form].map((hex,i)=>new T.Color(hex).multiplyScalar([.9,1.32,2.1][i]));
  type Point=[number,number,number];
  function tri(a:Point,b:Point,c:Point,tints:number[]) {
    xyz.push(...a,...b,...c);
    for(const i of tints){const color=tones[i];rgb.push(color.r,color.g,color.b);}
  }
  if(form==='crystal'){
    // Each shard has an asymmetric crown, a dark bevel and a hot fracture up its face.
    const lip:Point[]=[], foot:Point[]=[];
    for(let k=0;k<5;k++){
      const a=k*TAU/5;
      lip.push([.30*Math.cos(a),.18+.10*Math.sin(2*a),.30*Math.sin(a)]);
      foot.push([.21*Math.cos(a),-.51,.21*Math.sin(a)]);
    }
    for(let i=0;i<5;i++){
      const j=(i+1)%5;
      tri(lip[i],lip[j],[.13,1.06,-.05],[1,0,2]);
      tri(foot[i],lip[j],lip[i],[0,1,1]);tri(foot[i],foot[j],lip[j],[0,0,1]);
      tri([-.12,-.89,0],foot[j],foot[i],[1,0,0]);
    }
  } else if(form==='moon'){
    // Two nested crescent strokes with pointed horns and a warm silver inner rim.
    for(let i=0;i<28;i++){
      const node=(u:number,inner:boolean):Point=>{
        const a=(-.71 + 1.42*u)*Math.PI;
        const gap=inner ? .34*Math.pow(Math.sin(u*Math.PI),.8) : 0;
        return [(1-gap)*Math.cos(a),Math.sin(a)*(1-gap*.42),(inner?.10:0)];
      };
      const a=i/28,b=(i+1)/28;
      tri(node(a,false),node(b,false),node(b,true),[0,1,2]);
      tri(node(a,false),node(b,true),node(a,true),[0,2,2]);
    }
  } else if(form==='star'){
    const border:Point[]=[];
    for(let k=0;k<8;k++){const a=k*Math.PI/4,r=k%2?.21:1;
      border.push([Math.cos(a)*r*.70,Math.sin(a)*r,0]);}
    for(let k=0;k<8;k++)tri([0,0,.22],border[k],border[(k+1)%8],[2,k%2?0:2,1]);
  } else {
    // Fold the two sides onto a luminous spine. Notches cut separate barbs into each feather.
    const feather=form==='feather';
    const rows=feather?24:16;
    function strip(i:number,edge:number):Point{
      const u=i/rows, taper=Math.pow(Math.sin(Math.PI*u),.73);
      const notch=feather && i%4===2 && i>3 && i<rows-2 ? .36 : 1;
      return [.28*u*u + edge*taper*(feather?.34:.48)*notch,1.8*u-.9,
        (edge===0?.19:0)*taper+.21*u*u];
    }
    for(let i=0;i<rows;i++)for(const side of [-1,1]){
      tri(strip(i,0),strip(i,side),strip(i+1,side),[2,side===1?0:1,0]);
      tri(strip(i,0),strip(i+1,side),strip(i+1,0),[2,0,2]);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  return geo;
}

interface Live {
  tick:(time:number)=>void;
  dispose:()=>void;
}

// Ground forks stay narrow and occupy the outside of the electrical strike.
// A second return current runs back from the terminal nodes along the etched channels.
function lightning(scene:T.Scene,from:T.Vector3,to:T.Vector3):Live {
  const xyz:number[]=[], clocks:number[]=[], hues:number[]=[];
  const center = new T.Vector3(to.x,.095,to.z);
  const heading = Math.atan2(to.z-from.z,to.x-from.x);
  function stroke(a:T.Vector3,b:T.Vector3,t0:number,t1:number,w:number,branch:number){
    const dx=b.x-a.x,dz=b.z-a.z,l=Math.max(.001,Math.hypot(dx,dz));
    const nx=-dz*w/l,nz=dx*w/l;
    for(const [point,side,t] of [[a,1,t0],[a,-1,t0],[b,-1,t1],[a,1,t0],[b,-1,t1],[b,1,t1]] as const){
      xyz.push(point.x+side*nx,point.y,point.z+side*nz);clocks.push(t);hues.push(branch);
    }
  }
  for(let i=0;i<12;i++){
    const angle=heading+i*TAU/12+.18*(rand(i)-.5), distance=2.65+rand(i+9)*1.9;
    let previous=center.clone();
    for(let k=1;k<=7;k++){
      const u=k/7, a=angle+.19*Math.sin(i*14.1+k*12.8)*Math.sin(Math.PI*u);
      const next=center.clone().add(new T.Vector3(Math.cos(a)*distance*u,0,Math.sin(a)*distance*u));
      const t0=HIT+.045*(i%3)+(k-1)*.037;
      stroke(previous,next,t0,t0+.037,.042*(1-.67*u),0);
      if(k===3||k===5){
        const a2=a+(k===3?1:-1)*(.65+.35*rand(i+34));
        const joint=next.clone().add(new T.Vector3(.51*Math.cos(a2),.01,.51*Math.sin(a2)));
        const tip=joint.clone().add(new T.Vector3(.53*Math.cos(a2+.52),0,.53*Math.sin(a2+.52)));
        stroke(next,joint,t0+.032,t0+.066,.031,1);
        stroke(joint,tip,t0+.066,t0+.105,.018,1);
      }
      previous=next;
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('timeCode',new T.Float32BufferAttribute(clocks,1));g.setAttribute('fork',new T.Float32BufferAttribute(hues,1));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.AdditiveBlending,uniforms:{age:{value:0}},
    vertexShader:'attribute float timeCode,fork;varying float phase,branch;void main(){phase=timeCode;branch=fork;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float age;varying float phase,branch;void main(){
      float t=age-phase;if(t<0.)discard;
      float discharge=exp(-9.*t);
      float returnT=age-(2.38-phase);
      float reflash=exp(-16.*max(0.,returnT))*step(0.,returnT);
      vec3 c=mix(vec3(.17,1.09,2.9),vec3(1.03,.33,2.6),branch);
      float power=discharge+.9*reflash+.13*exp(-2.7*t);
      gl_FragColor=vec4(c+vec3(discharge*.7),power);
      #include <colorspace_fragment>
    }`});
  const mesh=new T.Mesh(g,mat);mesh.name='Branching return currents';scene.add(mesh);
  return {tick:t=>{mesh.visible=t>=HIT;mat.uniforms.age.value=t;},dispose:()=>{mesh.removeFromParent();g.dispose();mat.dispose();}};
}

function ornaments(scene:T.Scene,form:Form,start:T.Vector3,end:T.Vector3):Live {
  const count=form==='moon'?9:form==='star'?12:form==='crystal'?14:22;
  const rigid=jewel(form), enamel=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const pieces=new T.InstancedMesh(rigid,enamel,count);pieces.frustumCulled=false;
  pieces.name=form+' satellites';pieces.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(pieces);
  const ribbon=new T.BufferGeometry(), samples=12;
  const vertices=new Float32Array(count*samples*6), chroma=new Float32Array(vertices.length), indices:number[]=[];
  const low=new T.Color(colors[form][0]), high=new T.Color(colors[form][2]);
  const rgb=new T.Color();
  for(let i=0;i<count;i++)for(let k=0;k<samples;k++){
    const u=k/(samples-1), j=(i*samples+k)*2;
    rgb.copy(high).lerp(low,u).multiplyScalar((1-u)*1.24);
    for(let side=0;side<=1;side++)rgb.toArray(chroma,(j+side)*3);
    if(k)indices.push(j-2,j-1,j+1,j-2,j+1,j);
  }
  ribbon.setAttribute('position',new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage));
  ribbon.setAttribute('color',new T.BufferAttribute(chroma,3));ribbon.setIndex(indices);
  const silk=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.74,
    depthWrite:false,blending:T.AdditiveBlending});
  const trails=new T.Mesh(ribbon,silk);trails.frustumCulled=false;scene.add(trails);
  const src=start.clone(), dst=end.clone(), ground=dst.clone().setY(.12);
  const theta=Math.atan2(dst.z-src.z,dst.x-src.x);
  const dir=new T.Vector3(Math.cos(theta),0,Math.sin(theta)), across=new T.Vector3(-dir.z,0,dir.x);
  const seeds=Array.from({length:count},(_,i)=>({
    a:i*2.399963, q:rand(i+25), j:rand(i+87), sign:i%2?-1:1,
    born:(form==='crystal'?HIT-.12:form==='moon'?.22:.14)+.36*rand(i+12)
  }));
  function locate(i:number,t:number,out:T.Vector3){
    const {a,q,j,sign,born}=seeds[i];
    const age=Math.max(0,t-born);
    const u=sat(age/(LIFE-born));
    const pre=sat(t/HIT), post=Math.max(0,t-HIT);
    let x=0,y=0,z=0;
    switch(form){
      case 'feather': {
        // Wing-tip pinions peel off in two fans and settle in independent arcs.
        out.copy(src).lerp(dst,sat(born/HIT));
        x=sign*(.62+q*1.1+age*(1.1+q)+.27*Math.sin(5*age+a));
        y=.5+(2.6+j)*age-2.45*age*age;
        z=age*(1.9+q*1.6);
        break;
      }
      case 'star': {
        out.lerpVectors(src,dst,pre);const radius=.44+.65*q+post*2.2;
        x=radius*Math.cos(a+t*4.6);z=radius*.78*Math.sin(a+t*4.6);
        y=1.65*Math.sin(pre*Math.PI)+.43+q*.48+Math.sin(t*4.6+a)*.65+Math.sin(Math.min(1,post/.72)*Math.PI)*1.3;
        break;
      }
      case 'moon': {
        out.copy(dst);const angle=a+age*(.89+q*.55);
        const radius=(3.55+.48*q)-1.9*u;
        x=radius*Math.cos(angle);z=radius*.91*Math.sin(angle);
        y=.54+1.02*Math.sin(angle+.50)+.29*Math.cos(t*2+i);
        break;
      }
      case 'leaf': {
        out.lerpVectors(src,dst,pre);const angle=a+age*(3.3+j*2.3),radius=.65+2.5*u+q*.7;
        x=radius*Math.cos(angle);z=radius*Math.sin(angle);
        y=-.45+age*(.9+j*1.15)+.45*Math.sin(angle);
        break;
      }
      case 'crystal': {
        out.copy(ground);const angle=a+post*.66;const radius=1.72+1.2*q+.75*u;
        x=radius*Math.cos(angle);z=radius*Math.sin(angle);
        y=(1.6+2.1*j)*Math.sin(u*Math.PI)+.27;
        break;
      }
    }
    out.addScaledVector(across,x).addScaledVector(dir,z);out.y=Math.max(.16,out.y+y);return out;
  }
  const scratch=new T.Object3D(),p=new T.Vector3(),last=new T.Vector3(),tangent=new T.Vector3();
  return {tick(t){
    for(let i=0;i<count;i++){
      const {a,q,born,sign}=seeds[i], age=t-born;
      const fade=sat(age/.15)*sat((LIFE-t)/.42);
      locate(i,t,p);
      scratch.position.copy(p);scratch.rotation.set(.36+a*.08,theta+.8*Math.sin(t*2+a),sign*(.55+.6*Math.sin(a+age*2.8)));
      if(form==='moon')scratch.rotation.set(-.67,theta+.3*Math.sin(i),a+age*.9);
      if(form==='crystal')scratch.rotation.set(.56*Math.sin(a+t),a+age,.48*Math.cos(a+t));
      if(form==='leaf')scratch.rotation.y+=age*3.3;
      const size=(form==='crystal'?.66:form==='feather'?.44:form==='star'?.39:.35)*(.73+q*.49);
      scratch.scale.setScalar(fade*size);scratch.updateMatrix();pieces.setMatrixAt(i,scratch.matrix);
      last.copy(p);
      for(let k=0;k<samples;k++){
        const u=k/(samples-1),time=Math.max(born,t-u*(form==='crystal'?.13:.28));
        locate(i,time,p);
        if(k===0){locate(i,time+.015,tangent);tangent.sub(p);}
        else tangent.subVectors(last,p);
        const norm=Math.max(.001,Math.hypot(tangent.x,tangent.z));
        const width=(1-u)*fade*(form==='star'?.048:.032);
        const dx=tangent.z/norm*width,dz=-tangent.x/norm*width, base=(i*samples+k)*6;
        vertices[base]=p.x-dx;vertices[base+1]=p.y;vertices[base+2]=p.z-dz;
        vertices[base+3]=p.x+dx;vertices[base+4]=p.y;vertices[base+5]=p.z+dz;
        last.copy(p);
      }
    }
    pieces.instanceMatrix.needsUpdate=true;ribbon.attributes.position.needsUpdate=true;
  },dispose(){
    pieces.removeFromParent();trails.removeFromParent();pieces.dispose();
    rigid.dispose();enamel.dispose();ribbon.dispose();silk.dispose();
  }};
}

export function createSpellFiligree(scene:T.Scene){
  const active:{age:number; visual:Live}[]=[];
  return {
    cast(skill:Skill,start:T.Vector3,end:T.Vector3){
      const form=style[skill.id];if(!form)return;
      const visual=form==='surge'?lightning(scene,start,end):ornaments(scene,form,start,end);
      visual.tick(0);active.push({age:0,visual});
    },
    update(dt:number){
      for(let i=active.length-1;i>=0;i--){
        const entry=active[i];entry.age+=Math.max(0,dt);
        if(entry.age>=LIFE){entry.visual.dispose();active.splice(i,1);}
        else entry.visual.tick(entry.age);
      }
    },
    dispose(){for(const entry of active)entry.visual.dispose();active.length=0;}
  };
}
