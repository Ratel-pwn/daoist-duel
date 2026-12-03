import * as T from 'three';
import {robeJacquard} from './DaoEmbroidery';

const turn = Math.PI * 2;
const v = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
type Point = (u:number,t:number) => T.Vector3;
function sheet(name:string,parent:T.Object3D,material:T.Material,cols:number,rows:number,point:Point){
  const pos:number[]=[], uv:number[]=[], index:number[]=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,t=j/rows,p=point(u,t);
    pos.push(p.x,p.y,p.z);uv.push(u,t);
    if(i&&j){const d=j*(cols+1)+i;index.push(d-cols-2,d-cols-1,d-1,d-1,d-cols-1,d);}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();
  const m=new T.Mesh(g,material);m.name=name;parent.add(m);return m;
}
function cord(parent:T.Object3D,name:string,pts:T.Vector3[],rad:number,material:T.Material){
  const path=new T.CatmullRomCurve3(pts);
  const m=new T.Mesh(new T.TubeGeometry(path,Math.max(16,pts.length*2),rad,7,false),material);
  m.name=name;parent.add(m);return m;
}
function strip(parent:T.Object3D,name:string,material:T.Material,left:T.Vector3[],right:T.Vector3[],lift=.004){
  const a=new T.CatmullRomCurve3(left),b=new T.CatmullRomCurve3(right);
  const lapel=name.includes('facing')||name.includes('lapel');
  return sheet(name,parent,material,7,36,(u,t)=>{
    const p=a.getPoint(t).lerp(b.getPoint(t),u);
    if(lapel&&p.y<2.072&&p.z>.08)fitToChest(p,name.startsWith('Inner')?.004:.010);
    p.z+=lift*Math.sin(u*Math.PI);return p;
  });
}

// A tile of woven twill with broken diagonal ribs, dyed warp and slub in the weft.
function twill() {
  const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d')!;
  const image=ctx.createImageData(128,128);let seed=9471;
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    seed=(1664525*seed+1013904223)>>>0;
    const grain=(seed/4294967296-.5)*8,diagonal=((x+y)%8)<3?5:-2;
    const value=221+diagonal+grain+(x%3===0?-7:0)+(y%8===0?3:0)+2*Math.cos((y%32)*turn/32);
    const i=(y*128+x)*4;image.data[i]=value;image.data[i+1]=value+1;image.data[i+2]=value+2;image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(7,7);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.name='Diagonal twill weave';return tex;
}
function fabric(color:number,map:T.Texture,sheen=.23){
  return new T.MeshPhysicalMaterial({color,map,roughness:.90,sheen,sheenColor:new T.Color(0xc2ced2),
    sheenRoughness:.84,side:T.DoubleSide});
}
function plain(color:number){return new T.MeshStandardMaterial({color,roughness:.82,side:T.DoubleSide});}

// Half-width, depth and centre of the horizontal sections of the loose outer garment.
const cuts=[
  [.19,.48,.328,-.012],[.26,.477,.318,-.014],[.48,.448,.292,-.021],[.76,.391,.257,-.021],
  [1.03,.338,.227,-.022],[1.25,.295,.211,-.014],[1.42,.258,.202,0],[1.49,.252,.199,0],
  [1.56,.272,.219,.007],[1.71,.300,.230,.012],[1.87,.326,.238,.013],
  [1.984,.344,.213,.002],[2.03,.285,.175,-.006],[2.084,.125,.122,-.012]
];
// Use the cut heights as spline knots, so shoulder and belt blends remain well behaved.
function section(y:number,k:number){
  let i=0;while(i<cuts.length-2&&y>cuts[i+1][0])i++;
  const a=cuts[i],b=cuts[i+1],prev=cuts[Math.max(0,i-1)],next=cuts[Math.min(cuts.length-1,i+2)];
  const t=T.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1), t2=t*t,t3=t2*t;
  const len=b[0]-a[0],ma=len*(b[k]-prev[k])/(b[0]-prev[0]),mb=len*(next[k]-a[k])/(next[0]-a[0]);
  return (2*t3-3*t2+1)*a[k]+(t3-2*t2+t)*ma+(-2*t3+3*t2)*b[k]+(t3-t2)*mb;
}
function drape(a:number,y:number,lift=0) {
  const low=T.MathUtils.clamp((1.52-y)/1.28,0,1),upper=Math.max(0,(y-1.47)/.61);
  const sweep=a+.10*Math.sin(a*3+y*2)+.12*Math.sin(a*2-y*2)*low;
  const long=.53*Math.cos(11*sweep+.45*Math.sin(3*a))+.34*Math.cos(7*sweep-.65)+.18*Math.cos(17*sweep+.2);
  const flute=(.011+.042*low)*long;
  const back=Math.max(0,-Math.cos(a));
  const dart=Math.acos(Math.cos(a-Math.PI));
  const upperDrape=Math.exp(-Math.pow((y-1.72)/.24,2));
  const shoulder=(upper*.012*Math.cos(7*a+7*y)+.015*upperDrape*Math.cos(28*y-7*dart))*back;
  const bunch=.010*Math.cos(30*y+2*Math.sin(3*a))*Math.exp(-Math.pow((y-1.53)/.14,2));
  const hem=.033*(.45*Math.cos(5*a)+.36*Math.sin(8*a)+.2*Math.cos(11*a))*(1-T.MathUtils.smoothstep(y,.19,.62));
  const w=section(y,1)+flute+bunch+lift,d=section(y,2)+flute+shoulder+bunch+lift;
  return v(w*Math.sin(a),y+hem,d*Math.cos(a)+section(y,3));
}
function fitToChest(p:T.Vector3,clearance:number){
  let lo=-Math.PI/2,hi=Math.PI/2;
  for(let i=0;i<10;i++){const a=(lo+hi)*.5;if(drape(a,p.y).x<p.x)lo=a;else hi=a;}
  p.z=Math.max(p.z,drape((lo+hi)*.5,p.y).z+clearance);return p;
}
const curve=(points:number[][])=>points.map(([x,y,z])=>v(x,y,z));

export function makeVestments(body:T.Group,elder:boolean){
  const fabricMap=twill();
  const cloth=fabric(elder?0x51505a:0x3c6a77,fabricMap),
    outer=fabric(elder?0x484953:0x39616d,fabricMap),edge=fabric(elder?0x323542:0x2d4b59,fabricMap),
    waist=fabric(elder?0x262936:0x243b45,fabricMap),pale=fabric(elder?0xababa0:0xc2c4b0,fabricMap);
  const piping=plain(elder?0x646563:0x667c79), dark=plain(0x272d2c),sole=plain(0x939187);
  const base=new T.Group();base.name='Cross-collared ankle-length robe';body.add(base);
  for(const side of [-1,1]){
    const foot=new T.Group();foot.position.set(side*.183,0,.02+side*.027);foot.rotation.y=side*.11;base.add(foot);
    const shoes=[[.023,.107,.196],[.030,.109,.201],[.046,.111,.202],[.060,.112,.202],[.084,.109,.199],
      [.115,.100,.179],[.151,.091,.140],[.165,.081,.095]];
    for(let j=1;j<shoes.length;j++){
      const a=shoes[j-1],b=shoes[j];
      sheet('Layered cloth shoe',foot,j<=2?sole:j===3?edge:dark,38,2,(u,t)=>{
        const q=turn*u, toe=Math.max(0,Math.cos(q)), h=T.MathUtils.lerp(a[0],b[0],t);
        return v(Math.sin(q)*T.MathUtils.lerp(a[1],b[1],t)*(1+.1*toe),h+(h>.08?.02*toe:0),
          Math.cos(q)*T.MathUtils.lerp(a[2],b[2],t)+.026-(h-.03)*.31);
      });
    }
    sheet('Trouser cuff',foot,edge,28,12,(u,t)=>{
      const a=u*turn,r=.084+.013*t+.005*Math.cos(6*a+2*t);
      return v(r*Math.sin(a),.105+t*.35,r*Math.cos(a)-.004);
    });
    cord(foot,'Vamp seam',curve([[-.081,.11,.092],[-.045,.145,.087],[0,.157,.076],[.051,.146,.065],[.092,.111,.072]]),.003,piping);
  }
  sheet('Undergown at hem',base,edge,92,14,(u,t)=>{
    const a=turn*u;const p=drape(a,.19+.25*t,-.023);p.y-=.047;return p;
  });
  const woven=fabric(0xffffff,robeJacquard(elder),.33);
  sheet('Outer robe with hanging gores',base,woven,128,89,(u,t)=>drape(turn*u,.19+1.894*t));
  const flap=(u:number,t:number,offset=.011)=>{
    const y=.21+1.34*t, finish=.50+.245*Math.sin(t*2.48)-.13*t;
    const a=T.MathUtils.lerp(-.79,finish,u);return drape(a,y,offset);
  };
  sheet('Lapped front skirt',base,outer,37,56,(u,t)=>flap(u,t));
  const overlap=Array.from({length:27},(_,i)=>flap(1,i/26,.013));
  cord(base,'Turned wrap edge',overlap,.005,edge);
  // A softly rolled hem carries only a narrow line of stitching.
  sheet('Turned hem',base,edge,128,4,(u,t)=>drape(turn*u,.192+.032*t,.0028));
  for(const a of [Math.PI,-1.62,1.62]){
    const pts=Array.from({length:40},(_,i)=>drape(a+(a===Math.PI?0:.025*Math.sin(i/13)),.226+1.81*i/39,.0025));
    cord(base,'Flat-felled seam',pts,.0025,edge);
  }
  // Under-collar, facing and topstitched edge cross at the natural chest line.
  // The shirt bridges the shoulders to the actual neck opening. The inward turn
  // of its top edge conceals the cut boundary of the facial mesh from above.
  function collarRing(a:number){
    const front=.5+.5*Math.cos(a);
    return v(.106*Math.sin(a),2.153-.022*front,.106*Math.cos(a)-.011);
  }
  sheet('Inner shirt at the throat',base,outer,80,16,(u,t)=>{
    const a=u*turn,top=collarRing(a),bottom=drape(a,2.081,.0016);
    if(t>.92){top.y+=.002;return top.multiply(new T.Vector3(1-.26*(t-.92)/.08,1,1-.26*(t-.92)/.08));}
    return bottom.lerp(top,t/.92);
  });
  sheet('Linen inner neck edge',base,pale,80,3,(u,t)=>{
    const a=u*turn,p=collarRing(a);p.y-=.008*(1-t);p.x*=1.003;p.z*=1.003;return p;
  });
  // Cut the crossing bands along their full curve from the nape over the
  // shoulders. Their inner edges stand higher than the outer folded edges.
  const collarL=curve([[-.009,2.147,-.117],[-.109,2.144,-.057],[-.127,2.128,.065],[-.114,2.068,.150],[-.062,1.984,.218],[.045,1.873,.267],[.196,1.716,.188],[.252,1.584,.090]]);
  const collarR=curve([[-.013,2.102,-.143],[-.146,2.102,-.069],[-.165,2.075,.086],[-.161,2.017,.143],[-.109,1.936,.218],[.012,1.817,.272],[.167,1.665,.211],[.243,1.554,.109]]);
  const underL=curve([[.010,2.144,-.118],[.105,2.141,-.054],[.126,2.127,.067],[.111,2.067,.151],[.053,2.001,.209],[-.059,1.916,.238]]);
  const underR=curve([[.013,2.101,-.143],[.146,2.101,-.066],[.168,2.078,.078],[.162,2.017,.139],[.101,1.958,.211],[.004,1.876,.243]]);
  strip(base,'Inner crossed facing',outer,underL,underR);
  strip(base,'Overlapping right-facing lapel',edge,collarL,collarR,.008);
  const facingEdge=new T.CatmullRomCurve3(collarL);
  cord(base,'Turned lapel piping',facingEdge.getPoints(40).map(p=>p.y<2.072&&p.z>.08?fitToChest(p,.014):p),.003,piping);
  sheet('Wrapped woven belt',base,waist,100,17,(u,t)=>{
    const a=u*turn,y=1.421+t*.119+.010*Math.sin(a-.5)+.005*Math.cos(a*2.0);
    const p=drape(a,y,.016+.005*Math.sin(t*3.5*Math.PI+1.2*Math.sin(a)));return p;
  });
  for(const t of [0,.97]){
    const pts=Array.from({length:80},(_,i)=>{
      const a=turn*i/79;return drape(a,1.426+t*.11+.012*Math.sin(a-.5),.022);
    });cord(base,'Corded belt edge',pts,.0034,edge);
  }
  // The knotted ends of the belt hang off the left hip, clear of the hand seals.
  for(let i=0;i<2;i++){
    const left=curve([[.215,1.481,.157],[.260,1.408,.131],[.279,1.301,.130],[.313,1.157,.110],[.320,1.010-i*.11,.157]]);
    left.forEach((p,j)=>{p.x+=i*.017*j;p.z-=i*.020*j;});
    const right=left.map((p,j)=>p.clone().add(v(.040-.004*j,.004*j,-.019)));
    strip(base,'Woven sash end',i?edge:waist,left,right);
  }
  const knot=curve([[.225,1.462,.171],[.27,1.453,.128],[.27,1.497,.120],[.227,1.491,.166],[.241,1.454,.171],[.267,1.438,.142]]);
  cord(base,'Flat sash knot',knot,.020,waist);
  return {cloth,outer,edge,waist,pale};
}

type Fabrics=ReturnType<typeof makeVestments>;
// The sleeve is a continuous tube with a hanging underarm. Its cuff turns inward,
// so raised hands reveal the darker inside and a separate close-fitting undersleeve.
export function makeSleeve(body:T.Group,fabrics:Fabrics){
  const {cloth,edge,pale,waist}=fabrics;
  const sides=40,rows=38;
  const p=new Float32Array((sides+1)*(rows+1)*3),uv:number[]=[],idx:number[]=[];
  const geo=new T.BufferGeometry();
  for(let j=0;j<=rows;j++){
    for(let i=0;i<=sides;i++){
      uv.push(i/sides,j/rows);
      if(i&&j){const d=j*(sides+1)+i;idx.push(d-1,d-sides-1,d-sides-2,d-1,d,d-sides-1);}
    }
    if(j)geo.addGroup((j-1)*sides*6,sides*6,j<=29?0:j===30?1:j<=33?2:3);
  }
  // Coalesce adjacent bands using the same material into one draw call.
  const bands=geo.groups;geo.clearGroups();
  for(const group of bands){
    const prev=geo.groups[geo.groups.length-1];
    if(prev&&prev.materialIndex===group.materialIndex)prev.count+=group.count;
    else geo.addGroup(group.start,group.count,group.materialIndex);
  }
  geo.setIndex(idx);geo.setAttribute('position',new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const sleeve=new T.Mesh(geo,[cloth,edge,waist,pale]);sleeve.frustumCulled=false;sleeve.name='Hanging wide sleeve and inset cuff';body.add(sleeve);
  const center=v(),axis=v(),across=v(),vertical=v(),end=v(),start=v(),handle=v(),first=v(),second=v();
  const up=v(0,1,0);
  return (shoulder:T.Vector3,elbow:T.Vector3,wrist:T.Vector3)=>{
    // Extend the shoulder cap inside the garment to avoid cracks as the elbow lifts.
    start.copy(shoulder);start.x*=.63;start.y-=.005;end.copy(wrist).lerp(elbow,.115);
    handle.copy(elbow).multiplyScalar(2).addScaledVector(start,-.5).addScaledVector(end,-.5);
    for(let j=0;j<=rows;j++){
      const t=j<=30?j/30:[.997,.975,.918,.926,.975,.993,1,1][j-31];
      first.copy(start).lerp(handle,t);second.copy(handle).lerp(end,t);center.copy(first).lerp(second,t);
      axis.subVectors(second,first).normalize();across.crossVectors(up,axis);
      if(across.lengthSq()<.0001)across.set(1,0,0);else across.normalize();
      vertical.crossVectors(axis,across).normalize();
      let radius=.122+.032*Math.sin(Math.PI*t)+.031*t;
      let hanging=.055+.128*Math.sin(t*Math.PI*.67)+.06*t;
      if(j===0){radius*=.69;hanging*=.40;}
      if(j===31){radius-=.005;hanging-=.004;}
      if(j===32){radius-=.012;hanging-=.024;}
      if(j===33){radius*=.78;hanging*=.62;}
      if(j>=34){radius=[.091,.082,.069,.057,.032][j-34];hanging=[.025,.014,.006,0,0][j-34];center.lerp(wrist,[.15,.68,.95,1,1][j-34]);}
      for(let i=0;i<=sides;i++){
        const a=turn*i/sides,c=Math.cos(a),s=Math.sin(a),low=(1-s)*.5;
        const gathered=.066*Math.cos(t*23+1.4*Math.sin(a))*Math.exp(-Math.pow((t-.45)/.24,2));
        const flute=1+gathered+(.05+.023*t)*Math.cos(7*a+t*3)+.033*Math.sin(5*a-4*t);
        const dx=radius*flute*c,dy=(radius*.95)*s*flute-hanging*low*low;
        const k=(j*(sides+1)+i)*3;
        p[k]=center.x+across.x*dx+vertical.x*dy;
        p[k+1]=center.y+across.y*dx+vertical.y*dy;
        p[k+2]=center.z+across.z*dx+vertical.z*dy;
      }
    }
    geo.attributes.position.needsUpdate=true;geo.computeVertexNormals();
  };
}




