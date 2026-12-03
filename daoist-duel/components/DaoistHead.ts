import * as T from 'three';
import faces from './model/DaoistFaces.json';
import {addEyes,portraitSkin} from './DaoPortrait';

// MakeHuman's CC0 hm08 mesh and age morphs are cropped and subdivided for these portraits.
// The retained face UVs align the system skin maps with the sculpted eyelids and lips.
const tau=2*Math.PI;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const sq=(x:number)=>x*x;
const wave=(x:number)=>.5+.5*Math.sin(x);
const tint=(hex:number)=>new T.Color(hex);

function binary(s:string){
  const raw=atob(s);
  return Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer;
}

type Surface=(u:number,v:number)=>[number,number,number];
function surface(cols:number,rows:number,point:Surface){
  const p:number[]=[],ix:number[]=[],uv:number[]=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    p.push(...point(i/cols,j/rows));uv.push(i/cols,j/rows);
    if(i && j){const k=j*(cols+1)+i,a=k-cols-2;ix.push(a,a+1,k,a,k,k-1);}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();
  return geo;
}

function makeFace(elder:boolean){
  const raw=new Int16Array(binary(elder?faces.elder:faces.adult));
  const xyz=new Float32Array(raw.length);
  for(let k=0;k<xyz.length;k++)xyz[k]=raw[k]/faces.units;
  // Let the upper and lower lip meet at rest. Preserve the corners and philtrum.
  const mouth=elder?.071:.073;
  for(let i=0;i<xyz.length;i+=3){
    const x=xyz[i],y=xyz[i+1],z=xyz[i+2],delta=y-mouth;
    const weight=Math.exp(-sq(x/.038)-sq(delta/.017))*smooth(.125,.165,z);
    xyz[i+1]-=(elder?.0013:.0019)*Math.tanh(delta/.002)*weight;
  }
  const indices=new Uint16Array(binary(faces.triangles)),geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(xyz,3));
  geometry.setIndex(new T.BufferAttribute(indices,1));geometry.computeVertexNormals();
  // A face-space height field positions individual eyebrow and beard hairs on the skin.
  const grid=240,depth=new Float32Array(grid*grid);depth.fill(-.2);
  const toCol=(x:number)=>(x+.14)/.28*(grid-1);
  const toRow=(y:number)=>(y+.04)/.32*(grid-1);
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
    if(Math.max(xyz[a+2],xyz[b+2],xyz[c+2])<.05)continue;
    const ax=toCol(xyz[a]),ay=toRow(xyz[a+1]),bx=toCol(xyz[b]),by=toRow(xyz[b+1]);
    const cx=toCol(xyz[c]),cy=toRow(xyz[c+1]);
    const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(det)<.00001)continue;
    for(let y=Math.max(0,Math.ceil(Math.min(ay,by,cy)));y<=Math.min(grid-1,Math.max(ay,by,cy));y++){
      for(let x=Math.max(0,Math.ceil(Math.min(ax,bx,cx)));x<=Math.min(grid-1,Math.max(ax,bx,cx));x++){
        const p=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/det,q=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/det;
        if(p<0||q<0||p+q>1)continue;
        const k=y*grid+x;depth[k]=Math.max(depth[k],p*xyz[a+2]+q*xyz[b+2]+(1-p-q)*xyz[c+2]);
      }
    }
  }
  const front=(x:number,y:number)=>{
    const col=Math.max(0,Math.min(grid-1.001,toCol(x))),row=Math.max(0,Math.min(grid-1.001,toRow(y)));
    const a=Math.floor(row)*grid+Math.floor(col),s=col%1,t=row%1;
    return T.MathUtils.lerp(T.MathUtils.lerp(depth[a],depth[a+1],s),T.MathUtils.lerp(depth[a+grid],depth[a+grid+1],s),t);
  };
  const colors=new Float32Array(xyz.length);
  const grade=tint(elder?0xf3ece6:0xf2e4d7), hairTint=tint(elder?0x514f4a:0x262629);
  const paintedScalp=new T.Color(),eye=elder?faces.elderEye:faces.adultEye;
  for(let k=0;k<xyz.length;k+=3){
    const x=xyz[k],y=xyz[k+1],z=xyz[k+2],ax=Math.abs(x),polar=Math.atan2(x,z-.032);
    const hairline=.050+.196*Math.pow(.5+.5*Math.cos(polar),1.4)+.002*Math.sin(4*polar);
    const earMask=1-smooth(.101,.121,ax)*(1-smooth(.181,.204,y));
    const hair=smooth(hairline-.002,hairline+.003,y)*earMask;
    paintedScalp.copy(grade).lerp(hairTint,hair);
    const strands=wave(polar*96+7*Math.sin(polar*2+y*9)+15*y);
    paintedScalp.multiplyScalar(1+(strands-.5)*hair*.13);
    colors[k]=paintedScalp.r;colors[k+1]=paintedScalp.g;colors[k+2]=paintedScalp.b;
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  geometry.setAttribute('uv',new T.Uint16BufferAttribute(new Uint16Array(binary(faces.uv)),2,true));
  return {geometry,front,eye};
}

function facialHair(elder:boolean,front:(x:number,y:number)=>number,eyeY:number){
  const p:number[]=[],rgb:number[]=[],ix:number[]=[];
  const deep=tint(elder?0x524b46:0x402f28),light=tint(elder?0xbfb4a6:0x6e5645);
  const c=new T.Color();
  let seed=elder?27:103;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  function strand(x:number,y:number,z:number,dx:number,dy:number,dz:number,width:number,bright:number,loose=false){
    const offset=p.length/3,len=Math.hypot(dx,dy)||1,phase=6*rand(),segments=loose?7:3;
    const curl=loose?.0011+.0010*rand():.00025;
    c.copy(deep).lerp(light,bright);
    for(let j=0;j<=segments;j++){
      const t=j/segments,bend=Math.sin(Math.PI*t),w=width*(.63+.44*bend)*(1-.97*t**3);
      const qx=x+dx*t+curl*Math.sin(phase+t*4.1)*bend,qy=y+dy*t+.00045*bend;
      const qz=z+dz*t+(loose?.0040:.00085)*bend;
      p.push(qx-dy/len*w,qy+dx/len*w,qz,qx+dy/len*w,qy-dx/len*w,qz);
      const shade=.67+.37*smooth(.05,.89,t);
      rgb.push(c.r*shade,c.g*shade,c.b*shade,c.r*shade*.90,c.g*shade*.90,c.b*shade*.90);
      const a=offset+j*2;if(j)ix.push(a-2,a-1,a,a-1,a+1,a);
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<420;i++){
      const t=rand(),jitter=(rand()+rand()-1),sweep=Math.sin(.17+2.90*t);
      const x=side*(.017+.068*t),y=eyeY+.022+.009*Math.sin(Math.PI*t)-(elder?.009:.006)*t+jitter*.0062*sweep;
      const dx=side*(.0016+.0058*t+.0014*rand()),dy=.0046-.0076*t+.0016*(rand()-.5);
      const z=front(x,y)+.00165;
      strand(x,y,z,dx,dy,front(x+dx,y+dy)+.00180-z,.00036*(1-.62*t),rand()*.88);
    }
    if(!elder)continue;
    for(let i=0;i<510;i++){
      const t=rand(),x=side*(.0025+.048*t),y=.093-.012*t+(rand()+rand()-1)*.0068;
      const dx=side*(.0025+.009*t+.004*rand()),dy=-.0035-.013*t-.004*rand(),z=front(x,y)+.0011;
      const dz=Math.max(front(x+dx,y+dy)+.0016-z,-.004);
      strand(x,y,z,dx,dy,dz,.00032+.00027*rand(),rand()*.92,true);
    }
    // Short hairs on the cheek gradually lengthen towards the jaw and chin.
    for(let i=0;i<1350;i++){
      const x=side*(.082*rand()),ax=Math.abs(x),t=ax/.09;
      const upper=.047+.032*t*t-.010*Math.exp(-sq((ax-.046)/.015));
      const y=upper-.030*rand();
      const tuft=.017+.045*(1-t)**.8;
      const dy=-tuft*(.38+.97*rand());
      const dx=-side*(.001+.014*t)*(.35+rand())+.0017*Math.sin(x*110);
      const z=front(x,y)+.0014;
      if(z<.104)continue;
      const dz=T.MathUtils.clamp(front(x+dx,Math.max(.003,y+dy))+.003-z,-.011,.002);
      strand(x,y,z,dx,dy,dz,.00027+.00039*rand(),rand()*.93,true);
    }
    for(let i=0;i<240;i++){
      const x=side*(.002+.018*rand()),y=.050-.010*rand()-.006*Math.abs(x)/.02;
      const dx=-.09*x,dy=-.014-.025*rand(),z=front(x,y)+.0011;
      strand(x,y,z,dx,dy,.002,.00024+.00024*rand(),rand()*.90,true);
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(ix);geo.computeVertexNormals();return geo;
}


function cotton(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d')!,pixels=ctx.createImageData(128,128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const k=(y*128+x)*4,warp=Math.cos(x*Math.PI/2),weft=Math.cos(y*Math.PI);
    const v=223+9*warp+7*weft+5*warp*weft+4*Math.sin((x+y)*Math.PI/8);
    pixels.data[k]=pixels.data[k+1]=pixels.data[k+2]=v;pixels.data[k+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(12,3);texture.anisotropy=4;
  return texture;
}

export function createDaoistHead(elder=false):T.Group{
  const head=new T.Group();head.name=elder?'赤霞道人 · 老年面貌与混元巾':'青岚道人 · 面貌与混元巾';
  const named=(name:string,g:T.BufferGeometry,m:T.Material)=>{
    const part=new T.Mesh(g,m);part.name=name;head.add(part);return part;
  };
  const mat=(color:number,roughness=.8)=>new T.MeshStandardMaterial({color,roughness});
  const {geometry,front,eye}=makeFace(elder);
  named('颌面、颈部与耳廓',geometry,portraitSkin(elder));
  addEyes(head,eye,elder?faces.elderEyeRadii:faces.adultEyeRadii,elder,front);
  const brows=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94});
  named('眉与须',facialHair(elder,front,eye[1]),brows);

  const woven=new T.MeshStandardMaterial({map:cotton(),color:elder?0x343034:0x293133,roughness:.89,side:T.DoubleSide});
  const welt=mat(elder?0x4b4541:0x434648,.79),binding=mat(elder?0x282427:0x222729);
  const hair=new T.MeshStandardMaterial({roughness:.50,vertexColors:true,side:T.DoubleSide});
  const knotBase=elder?.354:.350;
  // Crown is an annulus: six soft panels rise from a deep folded band to a real bun opening.
  const sections=[
    [0,.133,.161],[.07,.134,.162],[.31,.136,.161],[.50,.133,.155],
    [.69,.118,.138],[.83,.094,.109],[.93,.075,.087],[1,.046,.056]
  ];
  function cap(u:number,v:number):[number,number,number]{
    const a=u*tau,co=Math.cos(a),si=Math.sin(a);
    const brim=.183+.043*co+.004*Math.cos(2*a+.4),high=knotBase+.005;
    let j=1;while(j<sections.length-1&&sections[j][0]<v)j++;
    const lo=sections[j-1],hi=sections[j],t=(v-lo[0])/(hi[0]-lo[0]);
    const folds=.0020*Math.sin(6*a+v*1.1)+.0013*Math.cos(10*a-v*1.5);
    const creases=.0018*Math.pow(.5+.5*Math.cos(6*a-.42),8);
    const drape=(folds-creases)*Math.sin(Math.PI*v);
    const rx=T.MathUtils.lerp(lo[1],hi[1],t)+drape+.004*(1-v),rz=T.MathUtils.lerp(lo[2],hi[2],t)+drape+.012*(1-v);
    return [si*rx,brim+(high-brim)*v-.0018*Math.cos(3*a)*Math.sin(Math.PI*v),.031-.009*v+co*rz];
  }
  named('六瓣混元巾',surface(96,36,cap),woven);
  const band=surface(96,12,(u,v)=>{
    const t=.028+.239*v,a=u*tau,[x,y,z]=cap(u,t);
    const roll=.0016+.0025*Math.sin(Math.PI*v);
    return [x+roll*Math.sin(a),y+.003*Math.sin(a+.8)*v,z+roll*Math.cos(a)];
  });named('叠布巾沿',band,binding);
  const path=(positions:T.Vector3[],width:number,material:T.Material,name:string,closed=false)=>{
    const curve=new T.CatmullRomCurve3(positions,closed,'centripetal');
    named(name,new T.TubeGeometry(curve,closed?96:Math.max(18,positions.length*3),width,5,closed),material);
  };
  for(const v of [.023,.274,.995]){
    const ring=Array.from({length:64},(_,i)=>{
      const a=i*tau/64,[x,y,z]=cap(i/64,v);
      return new T.Vector3(x+.0015*Math.sin(a),y,z+.0015*Math.cos(a));
    });
    path(ring,v>.9?.0028:.00145,welt,'巾口滚边',true);
  }
  for(let i=0;i<6;i++){
    const pts=Array.from({length:12},(_,j)=>{
      const v=.293+j/11*.676,u=(i+.04*Math.sin(v*2.2))/6,[x,y,z]=cap(u,v);
      return new T.Vector3(x+.0006*Math.sin(u*tau),y,z+.0006*Math.cos(u*tau));
    });
    path(pts,.0009,welt,'巾片接缝');
  }
  const bunGeo=surface(112,48,(u,v)=>{
    const a=u*tau,phi=v*Math.PI,axis=Math.sin(phi);
    const whorl=a*3+v*11+.34*Math.sin(a*2+v*8);
    const bundle=.0026*Math.cos(whorl*3)+.0012*Math.sin(whorl*9);
    const taper=.90+.1*Math.cos(phi);
    return [axis*Math.sin(a)*(.069*taper+bundle),knotBase+.034-.053*Math.cos(phi),
      .020+axis*Math.cos(a)*(.061+bundle)-v*.009];
  });
  const bunColors:number[]=[],uv=bunGeo.getAttribute('uv');
  const root=tint(elder?0x5b5756:0x222324),shine=tint(elder?0xaaa298:0x4b4540),tone=new T.Color();
  for(let i=0;i<uv.count;i++){
    const a=uv.getX(i)*tau,v=uv.getY(i),flow=a*3+v*11+.34*Math.sin(a*2+v*8);
    const val=(.45+.5*wave(flow*3))*(.30+.7*wave(flow*33));
    tone.copy(root).lerp(shine,val*.68);bunColors.push(tone.r,tone.g,tone.b);
  }
  bunGeo.setAttribute('color',new T.Float32BufferAttribute(bunColors,3));named('盘髻发束',bunGeo,hair);
  const wood=mat(elder?0x68523d:0x9b7546,.47),antique=mat(elder?0x8a7150:0x654431,.48);
  // Cross-pin runs horizontally through the tied hair. Its carved head flares on one end.
  const pins:[number,number][]=[[-.122,.0005],[-.096,.0028],[-.061,.0032],[.039,.0040],[.074,.0046],[.08,.0064],[.084,.0048],[.095,.0082],[.104,.0088],[.114,.0058],[.122,.002]];
  const pin=surface(32,pins.length-1,(u,v)=>{
    const [x,r]=pins[Math.round(v*(pins.length-1))],a=u*tau;
    return [x,knotBase+.045+.058*x+r*Math.sin(a),.012+.045*x+r*Math.cos(a)];
  });const hairpin=named('横贯发髻的木簪',pin,wood);hairpin.material.side=T.DoubleSide;
  for(const x of [.078,.084]){
    const collar=new T.Mesh(new T.TorusGeometry(.0054,.001,6,24),antique);
    collar.name='簪柄环线';collar.rotation.y=Math.PI/2;collar.position.set(x,knotBase+.045+.058*x,.012+.045*x);head.add(collar);
  }
  return head;
}


