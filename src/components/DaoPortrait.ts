import * as T from 'three';
import {unzlibSync} from 'three/addons/libs/fflate.module.js';
import skin from './model/DaoistSkin.json';

// The two cropped MakeHuman system atlases use the original, face-varying UVs.
// Synchronous decoding keeps the full model available for the in-game actor and GLB export.
function bytes(text:string){return Uint8Array.from(atob(text),c=>c.charCodeAt(0));}

export function portraitSkin(elder:boolean){
  const {width,height}=skin;
  const colors=bytes(elder?skin.elderPalette:skin.adultPalette);
  const pixels=unzlibSync(bytes(elder?skin.elderPixels:skin.adultPixels));
  const make=()=>{const c=document.createElement('canvas');c.width=width;c.height=height;return c;};
  const albedo=make(),relief=make(),a=albedo.getContext('2d')!,n=relief.getContext('2d')!;
  const rgba=a.createImageData(width,height),normal=n.createImageData(width,height);
  const heightAt=(i:number)=>{
    const j=pixels[i]*3;
    return colors[j]*.26+colors[j+1]*.59+colors[j+2]*.15;
  };
  for(let i=0;i<pixels.length;i++){
    const k=i*4,j=pixels[i]*3;
    const luminance=heightAt(i);
    rgba.data[k]=elder?colors[j]*.80+luminance*.20+3:colors[j];
    rgba.data[k+1]=elder?colors[j+1]*.80+luminance*.20+4:colors[j+1];
    rgba.data[k+2]=elder?colors[j+2]*.80+luminance*.20+5:colors[j+2];rgba.data[k+3]=255;
    const x=i%width;
    const dx=heightAt(x+1<width?i+1:i)-heightAt(x>0?i-1:i);
    const dy=heightAt(Math.min(pixels.length-1,i+width))-heightAt(Math.max(0,i-width));
    normal.data[k]=128-Math.min(22,Math.max(-22,dx*.40));
    normal.data[k+1]=128+Math.min(22,Math.max(-22,dy*.40));
    normal.data[k+2]=254;normal.data[k+3]=255;
  }
  a.putImageData(rgba,0,0);n.putImageData(normal,0,0);
  const map=new T.CanvasTexture(albedo),normalMap=new T.CanvasTexture(relief);
  map.name=elder?'Chixia complexion':'Qinglan complexion';map.colorSpace=T.SRGBColorSpace;
  normalMap.name='Skin microrelief';map.anisotropy=normalMap.anisotropy=4;
  return new T.MeshPhysicalMaterial({map,normalMap,normalScale:new T.Vector2(.62,.62),vertexColors:true,roughness:.66,specularIntensity:.46});
}

function irisTexture(elder:boolean){
  const size=256,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d')!,pixels=ctx.createImageData(size,size);
  let state=elder?7352:3214;
  const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const rays=Array.from({length:180},()=>random());
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=(x+.5-size/2)/(size/2),dy=(y+.5-size/2)/(size/2);
    const r=Math.hypot(dx,dy),theta=Math.atan2(dy,dx);
    const a=(theta/(2*Math.PI)+1)*180+.8*Math.sin(r*15+theta*6);
    const fiber=T.MathUtils.lerp(rays[Math.floor(a)%180],rays[(Math.floor(a)+1)%180],a%1);
    const collarette=.48+.025*Math.sin(theta*29)+.015*Math.sin(theta*52);
    const amber=12*Math.exp(-((r-collarette)**2)/.0038);
    const limbus=T.MathUtils.smoothstep(r,.84,1),pupil=1-T.MathUtils.smoothstep(r,.345,.38);
    const pigment=12*(fiber-.50)+amber+5*Math.cos(theta*16+r*22);
    const k=(y*size+x)*4;
    const red=82+pigment+(elder?3:0),green=58+pigment*.77,blue=39+pigment*.50;
    const gain=1-limbus*.53;
    pixels.data[k]=T.MathUtils.lerp(red*gain,19,pupil);
    pixels.data[k+1]=T.MathUtils.lerp(green*gain,16,pupil);
    pixels.data[k+2]=T.MathUtils.lerp(blue*gain,16,pupil);pixels.data[k+3]=255;
  }
  ctx.putImageData(pixels,0,0);const tex=new T.CanvasTexture(canvas);tex.name='Brown iris stroma';tex.colorSpace=T.SRGBColorSpace;return tex;
}

export function addEyes(group:T.Group,eye:number[],radii:number[],elder:boolean,front:(x:number,y:number)=>number){
  const sclera=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.24,specularIntensity:.7});
  const irisMat=new T.MeshPhysicalMaterial({map:irisTexture(elder),roughness:.22,clearcoat:.65,clearcoatRoughness:.16});
  const wax=new T.MeshStandardMaterial({vertexColors:true,roughness:.50,side:T.DoubleSide});
  const shine=new T.MeshBasicMaterial({color:0xe5decf});
  const pos:number[]=[],col:number[]=[],ix:number[]=[];
  for(const side of [-1,1]){
    const [ex,ey,ez]=eye, [rx,ry,rz]=radii;
    const x0=side*ex;
    const zOnEye=(x:number,y:number)=>ez+rz*Math.sqrt(Math.max(0,1-((x-x0)/rx)**2-((y-ey)/ry)**2));
    const globe=new T.SphereGeometry(1,40,24),attr=globe.attributes.position,colors=[];
    const white=new T.Color(elder?0xcbbaaa:0xe3d6c9),pink=new T.Color(0xbd9085),t=new T.Color();
    for(let i=0;i<attr.count;i++){
      t.copy(white).lerp(pink,.56*Math.abs(attr.getX(i))**3);
      colors.push(t.r,t.g,t.b);
    }
    globe.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const sphere=new T.Mesh(globe,sclera);sphere.name='湿润巩膜';sphere.position.set(x0,ey,ez);sphere.scale.set(rx,ry,rz);group.add(sphere);
    const r=.00945,cx=x0-side*.00020,cy=ey-.0006;
    const ip:number[]=[],uv:number[]=[],idx:number[]=[];
    for(let j=0;j<=10;j++)for(let i=0;i<=64;i++){
      const radius=j/10,a=i*Math.PI/32,dx=radius*Math.cos(a),dy=radius*Math.sin(a);
      const x=cx+dx*r,y=cy+dy*r;
      ip.push(x,y,zOnEye(x,y)+.00016+.00055*(1-radius*radius));uv.push(.5+.5*dx,.5+.5*dy);
      if(j&&i){const k=j*65+i;idx.push(k-66,k-1,k,k-66,k,k-65);}
    }
    const iris=new T.BufferGeometry();iris.setIndex(idx);iris.setAttribute('position',new T.Float32BufferAttribute(ip,3));
    iris.setAttribute('uv',new T.Float32BufferAttribute(uv,2));iris.computeVertexNormals();
    const disk=new T.Mesh(iris,irisMat);disk.name='虹膜基质与瞳孔';group.add(disk);
    const hx=cx-.0027,hy=cy+.0012;
    const reflection=new T.Mesh(new T.SphereGeometry(1,12,8),shine);reflection.name='角膜映光';
    reflection.position.set(hx,hy,zOnEye(hx,hy)+.00091);reflection.scale.set(.00113,.00080,.00029);group.add(reflection);
    // Follow the actual opening between the sculpted lids and the globe.
    const rimColor=[new T.Color(0x906c61),new T.Color(elder?0xa47a6c:0xbb8c77)];
    for(let edge=0;edge<2;edge++){
      let previous=-1;
      for(let i=0;i<=58;i++){
        const x=x0+side*(i/58*2-1)*rx*.975;const sign=edge? -1:1;
        let lastY=NaN;
        for(let j=0;j<=104;j++){
          const y=ey+sign*ry*(1-j/104)+.0005;
          const ellipse=((x-x0)/rx)**2+((y-ey)/ry)**2;
          if(ellipse<1 && zOnEye(x,y)>front(x,y)+.00008){lastY=y;break;}
        }
        if(!Number.isFinite(lastY)){previous=-1;continue;}
        const k=pos.length/3,z=zOnEye(x,lastY)+.00023;
        pos.push(x,lastY,z,x,lastY+sign*.00062,z-.00013);
        const color=rimColor[edge];col.push(color.r,color.g,color.b,color.r*.92,color.g*.92,color.b*.92);
        if(previous>=0)ix.push(previous,previous+1,k+1,previous,k+1,k);previous=k;
      }
    }
  }
  const margin=new T.BufferGeometry();margin.setIndex(ix);
  margin.setAttribute('position',new T.Float32BufferAttribute(pos,3));margin.setAttribute('color',new T.Float32BufferAttribute(col,3));margin.computeVertexNormals();
  const part=new T.Mesh(margin,wax);part.name='眼睑边缘与泪线';group.add(part);
}
