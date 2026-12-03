import * as T from 'three';

// A dyer's pattern in the UVs of the outer robe. The crane and plum branch are
// drawn as rows of silk stitches, so they share the same folds as the garment.
export function robeJacquard(elder:boolean){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
  const c=canvas.getContext('2d')!;
  c.fillStyle=elder?'#494750':'#375e6d';c.fillRect(0,0,1024,1024);
  const shade=c.createLinearGradient(0,0,0,1024);
  shade.addColorStop(0,'rgba(149,168,170,.11)');shade.addColorStop(.24,'rgba(10,24,32,.03)');
  shade.addColorStop(.74,'rgba(22,45,48,.04)');shade.addColorStop(1,'rgba(20,37,44,.22)');
  c.fillStyle=shade;c.fillRect(0,0,1024,1024);
  c.lineCap='round';c.lineJoin='round';
  const thread=(ink:string,width:number,d:string)=>{
    c.strokeStyle=ink;c.lineWidth=width;c.stroke(new Path2D(d));
  };
  // Continuous water-and-cloud border woven along the lower selvedge.
  for(let col=-1;col<9;col++){
    c.save();c.translate(col*128,985);
    const ink=elder?'rgba(193,166,145,.23)':'rgba(177,196,191,.30)';
    for(let j=0;j<4;j++){
      c.save();c.translate(0,j*2.5);
      thread(ink,1.2,'M-12,-6 C10,-4 14,-15 28,-17 C36,-40 66,-38 65,-23 C65,-14 48,-15 51,-24 C57,-30 65,-22 58,-20 M65,-19 C84,-1 88,-28 103,-23 C112,-21 115,-12 128,-11');
      c.restore();
    }
    for(let k=0;k<3;k++){
      c.save();c.translate(39*k,-4*k);
      thread(ink,1.2,'M0,16 Q12,1 26,14');
      c.restore();
    }
    c.restore();
  }
  for(const y of [998,1002,1009]){
    c.strokeStyle=elder?'#77716f':'#70878a';c.lineWidth=y===1002?1.8:.8;
    c.beginPath();c.moveTo(0,y);c.lineTo(1024,y);c.stroke();
  }
  c.save();c.translate(513,118);c.scale(.84,1.03);c.rotate(-.08);
  const mid=elder?'#777276':'#8aa0a1', light=elder?'#928788':'#b3c1b5',dark=elder?'#58515d':'#476872';
  if(!elder){
    // Rounded back, narrow neck, long trailing legs and both layered wings.
    c.fillStyle=mid;
    c.fill(new Path2D('M-21,9 Q-4,17 20,4 C33,-4 30,-17 42,-25 C51,-31 56,-31 60,-27 C58,-24 54,-23 50,-22 C40,-15 41,-3 30,7 Q7,25 -19,21 Z'));
    for(let i=0;i<12;i++){
      const f=i/11,x=-91+i*5.6,y=-64+34*Math.sin(f*1.52)+i*1.15;
      const feather=new Path2D();feather.moveTo(-4+i*.9,9-i*.8);
      feather.bezierCurveTo(-29,-2,x+12,y+18,x,y);
      feather.quadraticCurveTo(x+1,y+22,-49+i*3.6,-3+i*1.35);
      feather.quadraticCurveTo(-27+i*1.6,23,-4+i*.9,9-i*.8);
      c.fillStyle=i%3===0?mid:'#a2b4ad';c.fill(feather);
      c.strokeStyle=dark;c.lineWidth=.95;c.stroke(feather);
    }
    for(let i=0;i<10;i++){
      const f=i/9,x=9+i*5.5,y=-68+Math.sin(f*1.37)*29;
      const feather=new Path2D();feather.moveTo(3+i*.6,9-i*.9);
      feather.quadraticCurveTo(10+i*2,-14,x,y);
      feather.quadraticCurveTo(x+5,y+15,24+i*.5,-4+i*.55);
      feather.quadraticCurveTo(16,8,3+i*.6,9-i*.9);
      c.fillStyle=i%3===0?mid:'#94aba7';c.fill(feather);
      c.strokeStyle=dark;c.lineWidth=.85;c.stroke(feather);
    }
    thread(light,1.4,'M-18,14 Q6,19 23,8 C36,-1 32,-15 46,-24');
    thread('#a59980',1.7,'M57,-27 L75,-26 L61,-24 M-18,18 Q-38,27 -59,37 L-75,40 M-15,21 L-50,39 L-67,47');
    thread(dark,1,'M56,-27 L57,-27');
    thread('#946a59',2.5,'M51,-29 Q54,-31 56,-29');
  }else{
    thread(mid,3,'M-76,50 C-42,33 -55,10 -25,2 Q7,-6 26,-29 L57,-48 M-22,0 Q-13,-17 -16,-44 M4,-13 Q23,-9 52,-28');
    for(const [x,y] of [[-49,27],[-22,-1],[-16,-31],[6,-12],[30,-33],[48,-44],[46,-24]]){
      c.save();c.translate(x,y);
      for(let i=0;i<5;i++){c.rotate(Math.PI*2/5);c.fillStyle=light;c.beginPath();c.ellipse(0,-3.9,2.7,4.1,.2,0,Math.PI*2);c.fill();}
      c.fillStyle='#a18c73';c.beginPath();c.arc(0,0,2,0,Math.PI*2);c.fill();c.restore();
    }
  }
  for(const [x,y,s] of [[-75,24,.48],[22,28,.58],[-10,-53,.45]]){
    c.save();c.translate(x,y);c.scale(s,s);
    thread(mid,2,'M-40,0 C-20,2 -21,-7 -11,-8 C-5,-21 17,-21 16,-11 C14,0 2,-4 5,-10 Q9,-13 11,-9 M17,-6 Q27,1 43,-8');
    c.restore();
  }
  c.restore();
  // Faint yarn irregularities over both the field and embroidery.
  for(let y=0;y<1024;y+=3){
    c.fillStyle=y%9?'rgba(229,228,214,.035)':'rgba(22,31,40,.085)';c.fillRect(0,y,1024,1);
  }
  for(let x=0;x<1024;x+=4){c.fillStyle='rgba(229,228,214,.027)';c.fillRect(x,0,1,1024);}
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
  texture.name=elder?'Plum and woven cloud hem':'Embroidered crane and woven cloud hem';return texture;
}
