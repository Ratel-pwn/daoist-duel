import * as T from 'three';
import {Skill} from '../types';

// A bronze astrolabe worn between the shoulders. The outer hand opens when the lantern fires.
export function addMantle(body:T.Group, enemy:boolean){
  const brass=new T.MeshStandardMaterial({color:enemy?0xae7684:0xc5a776,metalness:.62,roughness:.32});
  const luminous=new T.MeshStandardMaterial({color:0xfef6db,emissive:enemy?0xed6689:0x5cf6e2,emissiveIntensity:1.3});
  const veil=new T.MeshStandardMaterial({color:enemy?0x4c213c:0x0a4649,side:T.DoubleSide,roughness:.68,vertexColors:true});
  const assembly=new T.Group();assembly.position.set(0,1.71,-.53);assembly.rotation.x=.28;body.add(assembly);
  function piece(parent:T.Group,geometry:T.BufferGeometry,mat:T.Material){
    const m=new T.Mesh(geometry,mat);parent.add(m);return m;
  }
  const brassWheel=piece(assembly,new T.TorusGeometry(.36,.027,6,64),brass);
  const inner=piece(assembly,new T.TorusGeometry(.29,.011,6,48,5.1),luminous);
  const needle=piece(assembly,new T.OctahedronGeometry(.22),luminous);
  needle.scale.set(.36,1,.40);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const point=piece(assembly,new T.OctahedronGeometry(.073),brass);
    point.position.set(.40*Math.sin(a),.40*Math.cos(a),0);
    point.scale.set(.36,1,.32);point.rotation.z=-a;
  }
  const tails:T.BufferGeometry[]=[];
  for(const sign of [-1,1]){
    const pos:number[]=[],colors:number[]=[],idx:number[]=[];
    for(let row=0;row<=16;row++){
      const u=row/16;
      for(let col=0;col<4;col++){
        pos.push(0,0,0);
        const edge=(col===0||col===3);
        colors.push(...(edge?[1.55,1.18,.55]:[.65,.91,1]));
      }
      if(row)for(let col=0;col<3;col++){
        const i=(row-1)*4+col;idx.push(i,i+4,i+1,i+1,i+4,i+5);
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);
    const strip=piece(body,g,veil);strip.frustumCulled=false;
    tails.push(g);strip.userData.side=sign;
  }
  let impulse=0, lastSkill:Skill|null=null;
  return (time:number,dt:number,velocity:number,charge:Skill|null,cast:Skill|null,recoil:number)=>{
    if(cast && cast!==lastSkill){impulse=1;luminous.emissive.set(cast.color);}
    else if(charge)luminous.emissive.set(charge.color);
    else if(impulse<.02)luminous.emissive.setHex(enemy?0xed6689:0x5cf6e2);
    lastSkill=cast;
    impulse=Math.max(0,impulse-dt*.94);
    luminous.emissiveIntensity=1.25+(charge?.7:0)+impulse*2.5;
    needle.rotation.z=time*(enemy?-.32:.32)+impulse*1.6;
    brassWheel.rotation.y=.32*Math.sin(time*.8)+impulse*.9;
    inner.rotation.z=-time*.55-impulse*1.9;
    assembly.position.z=-.55-.09*impulse;
    for(let side=0;side<tails.length;side++){
      const sign=side===0?-1:1,geo=tails[side],p=geo.attributes.position;
      for(let row=0;row<=16;row++){
        const u=row/16;
        const flare=Math.sin(u*Math.PI*.76);
        const width=.24*(1-.45*u)*(1-Math.pow(u,9));
        const swipe=Math.sin(time*2.7-u*6+sign*.8)*u*u;
        const x=sign*(.28+u*.47)+swipe*(.08+velocity*.015)+sign*recoil*flare*.14;
        const y=1.93-1.64*u+(.06*Math.cos(time*2-u*5)+.13*impulse)*u;
        const z=-.37-.63*u-.12*flare-(.045*velocity+impulse*.52)*u*u;
        for(let col=0;col<4;col++){
          const across=[-1,-.86,.86,1][col];
          p.setXYZ(row*4+col,x+width*across,y+.03*across*u,z-.04*(1-Math.abs(across)));
        }
      }
      p.needsUpdate=true;geo.computeVertexNormals();
    }
  };
}
