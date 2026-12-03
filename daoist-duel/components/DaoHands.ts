import * as T from 'three';
import {unzlibSync} from 'three/addons/libs/fflate.module.js';
import atlas from './model/DaoHand.json';

export type HandShape='relaxed'|'palm'|'fist'|'sword'|'triangle'|'prayer';

const bytes=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const floats=(s:string,scale:number)=>Float32Array.from(new Int16Array(bytes(s).buffer),v=>v/scale);
const shorts=(s:string)=>new Uint16Array(bytes(s).buffer);
const base=floats(atlas.positions,45000);
const triangles=shorts(atlas.triangles),renderIndex=shorts(atlas.renderIndex),remap=shorts(atlas.remap);
const uv=Float32Array.from(shorts(atlas.uv),n=>n/65535);
const bone=bytes(atlas.bone), weight=bytes(atlas.weight);
const joints=atlas.joints.map(chain=>chain.map(p=>new T.Vector3(...p as [number,number,number])));
const origins=[[-.080,-.032,.017],[-.082,.079,.001],[-.025,.093,.001],[.033,.078,.001],[.082,.060,.001]];
const lengths=[.172,.239,.257,.238,.185];
const fractions=[.415,.32,.265];
const bind:T.Matrix4[]=[], stretch:number[]=[];
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

for(let f=0;f<5;f++){
  const towardsPalm=f===0?V(.82,0,.57):V(0,0,1);
  for(let j=0;j<3;j++){
    const direction=joints[f][j+1].clone().sub(joints[f][j]);
    stretch.push(lengths[f]*fractions[j]/direction.length());
    direction.normalize();
    const blade=V().crossVectors(direction,towardsPalm).normalize();
    const normal=V().crossVectors(blade,direction).normalize();
    bind.push(new T.Matrix4().makeBasis(blade,direction,normal).setPosition(joints[f][j]).invert());
  }
}

// Both atlas images use the anatomical hand's original UVs. Nail gloss and skin relief
// therefore stay attached to each phalanx through the whole sealing sequence.
let images:{skin:HTMLCanvasElement;detail:HTMLCanvasElement}|undefined;
function skinMaterial(elder:boolean){
  if(!images){
    const decode=(s:string,channels:number)=>{
      const src=unzlibSync(bytes(s)),c=document.createElement('canvas');c.width=c.height=512;
      const ctx=c.getContext('2d')!,p=ctx.createImageData(512,512);
      for(let i=0,j=0;j<p.data.length;i+=channels,j+=4){
        p.data[j]=src[i];p.data[j+1]=src[i+1];p.data[j+2]=channels===3?src[i+2]:0;p.data[j+3]=255;
      }
      ctx.putImageData(p,0,0);return c;
    };
    images={skin:decode(atlas.diffuse,3),detail:decode(atlas.detail,2)};
  }
  const map=new T.CanvasTexture(images.skin),detail=new T.CanvasTexture(images.detail);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;detail.anisotropy=4;
  map.name='Hand · skin, nail beds and lunulae';detail.name='Hand · creases and nail roughness';
  return new T.MeshStandardMaterial({map,roughness:1,roughnessMap:detail,bumpMap:detail,bumpScale:elder?.00072:.00053,
    color:elder?0xf0ebe7:0xffffff,side:T.FrontSide});
}

const opposingThumb=[V(-.37,.64,.67).normalize(),V(.46,.34,.82).normalize(),V(.89,.22,.40).normalize()];
const openThumb=[V(-.73,.49,.46).normalize(),V(-.74,.61,.26).normalize(),V(-.65,.75,.14).normalize()];

export function makeHand(body:T.Group,side:number,elder:boolean){
  const wrist=new T.Group();wrist.name=side===1?'Left hand':'Right hand';
  wrist.scale.set(.70*side,.70,.70);body.add(wrist);
  const topology=new T.BufferGeometry(),deformed=new Float32Array(base.length);
  topology.setAttribute('position',new T.BufferAttribute(deformed,3));topology.setIndex(new T.BufferAttribute(triangles,1));
  const geometry=new T.BufferGeometry(),position=new T.BufferAttribute(new Float32Array(remap.length*3),3);
  const normal=new T.BufferAttribute(new Float32Array(remap.length*3),3);
  position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
  geometry.setIndex(new T.BufferAttribute(renderIndex,1));geometry.setAttribute('position',position);
  geometry.setAttribute('normal',normal);geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
  const hand=new T.Mesh(geometry,skinMaterial(elder));hand.name='Sculpted hand and nail beds';hand.frustumCulled=false;wrist.add(hand);
  const transforms=Array.from({length:16},()=>new T.Matrix4()),rotations=Array.from({length:15},()=>new T.Quaternion());
  const aim=new T.Quaternion(),frame=new T.Matrix4(),dir=V(),axis=V(),surface=V(),p=V(),size=V(1,1,1);
  let last:HandShape|undefined,remaining=0,posed=false;
  function shape(which:HandShape,blend:number){
    if(last!==which){last=which;remaining=1;}
    if(remaining<.00035)return;
    if(!posed){blend=1;posed=true;}
    for(let f=0;f<5;f++){
      const thumb=f===0,folded=which==='fist'||(which==='sword'&&(thumb||f>=3))||(which==='triangle'&&f>=2);
      let fan=.112*(2.3-f);
      if(thumb)fan=which==='triangle'?1.94:1.0;
      else if(which==='prayer')fan=.012*(2-f);
      else if(which==='triangle')fan=f===1?.06:0;
      else if(which==='sword')fan=f===1?-.084:f===2?.05:0;
      const sn=Math.sin(fan),cs=Math.cos(fan);p.fromArray(origins[f]);
      let sum=0;
      for(let j=0;j<3;j++){
        const k=f*3+j;
        let bend=folded?[1.41+(f-2)*.028,1.68,1.12][j]:which==='relaxed'?[.35,.46,.18][j]:.021;
        if(which==='prayer')bend=[.12,.045,.015][j];
        sum+=bend;dir.set(-sn*Math.cos(sum),cs*Math.cos(sum),Math.sin(sum));axis.set(cs,sn,0);
        if(thumb){
          if(folded)dir.copy(opposingThumb[j]);
          else if(which==='palm'||which==='relaxed')dir.copy(openThumb[j]);
          surface.set(.82,0,.57);axis.crossVectors(dir,surface).normalize();
        }
        surface.crossVectors(axis,dir).normalize();frame.makeBasis(axis,dir,surface);
        aim.setFromRotationMatrix(frame);rotations[k].slerp(aim,blend);
        size.y=stretch[k];transforms[k+1].compose(p,rotations[k],size).multiply(bind[k]);
        dir.set(0,1,0).applyQuaternion(rotations[k]);p.addScaledVector(dir,lengths[f]*fractions[j]);
      }
    }
    // Four-weight linear blend skinning evaluated only while the seal changes. The
    // shared topological surface keeps fingertip, nail and interdigital webbing continuous.
    for(let j=0,v=0;j<base.length;j+=3,v+=4){
      const x=base[j],y=base[j+1],z=base[j+2];
      let a=0,b=0,c=0,total=0;
      for(let h=0;h<4;h++){
        const w=weight[v+h];if(!w)continue;const m=transforms[bone[v+h]].elements;
        a+=w*(m[0]*x+m[4]*y+m[8]*z+m[12]);b+=w*(m[1]*x+m[5]*y+m[9]*z+m[13]);
        c+=w*(m[2]*x+m[6]*y+m[10]*z+m[14]);total+=w;
      }
      deformed[j]=a/total;deformed[j+1]=b/total;deformed[j+2]=c/total;
    }
    topology.computeVertexNormals();const n=topology.attributes.normal.array;
    for(let i=0;i<remap.length;i++){
      const k=remap[i]*3;
      position.setXYZ(i,deformed[k],deformed[k+1],deformed[k+2]);normal.setXYZ(i,n[k],n[k+1],n[k+2]);
    }
    position.needsUpdate=true;normal.needsUpdate=true;remaining*=1-blend;
  }
  return {wrist,shape};
}

