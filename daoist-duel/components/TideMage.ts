import * as T from 'three';

export function tideMage(enemy=false) {
  const body=new T.Group();
  const metal=new T.MeshStandardMaterial({color:enemy?0x9f708e:0xe5b66f,metalness:.38,roughness:.32});
  const fabric=new T.MeshStandardMaterial({color:enemy?0x67283f:0x115653,side:T.DoubleSide,flatShading:true});
  const trim=new T.MeshStandardMaterial({color:enemy?0xe48473:0xe6c49d,side:T.DoubleSide});
  const core=new T.MeshBasicMaterial({color:enemy?0xff5368:0xffdf94});
  const ink=new T.MeshStandardMaterial({color:0x15242e});
  function part(geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number) {
    const m=new T.Mesh(geo,mat); m.position.set(x,y,z); body.add(m); return m;
  }
  function arc(points:number[][],width:number,mat:T.Material){
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
    return part(new T.TubeGeometry(curve,24,width,7,false),mat,0,0,0);
  }
  const profile=[[.91,.13],[.78,.45],[.53,1.15],[.37,1.58],[.58,1.86],[.35,2.04],[.18,2.09]];
  const cloak=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),64);
  const pts=cloak.attributes.position;
  for(let i=0;i<pts.count;i++){
    const x=pts.getX(i),z=pts.getZ(i),y=pts.getY(i),a=Math.atan2(x,z);
    const fold=(1-y/2.2)*.12*Math.cos(10*a);
    pts.setXYZ(i,x*(1+fold),y+.07*Math.cos(6*a)*(1-y/2.2),z*(1+fold)-.18*(1-y/2.2));
  }
  cloak.computeVertexNormals();part(cloak,fabric,0,0,0);
  const castingArm = new T.Group();
  castingArm.position.set(.35,1.84,.02);
  body.add(castingArm);
  for(const side of [-1,1]){
    arc([[side*.31,1.90,.27],[side*.10,1.52,.39],[side*.31,.83,.54],[side*.51,.18,.58]],.027,metal);
    const sleeve=part(new T.ConeGeometry(.28,.86,8),fabric,side*.49,1.55,.02);
    sleeve.rotation.z=side*.74;
    const hand=part(new T.IcosahedronGeometry(.14),trim,side*.74,1.29,.1);
    if(side===1){castingArm.attach(sleeve);castingArm.attach(hand);}
    arc([[side*.20,2.28,.2],[side*.46,2.51,.16],[side*.52,2.80,.03],[side*.40,3.00,-.03]],.061,metal);
  }
  part(new T.IcosahedronGeometry(.42,1),ink,0,2.22,0).scale.set(.93,1.18,.87);
  // An asymmetric crescent cut from a single piece of metal.
  const mask=new T.Shape();mask.moveTo(-.30,.28);
  mask.quadraticCurveTo(-.37,-.13,.03,-.38);mask.quadraticCurveTo(.34,-.22,.34,.20);
  mask.quadraticCurveTo(.04,-.14,-.30,.28);
  part(new T.ExtrudeGeometry(mask,{depth:.05,bevelEnabled:false}),metal,0,2.27,.32);
  for(const x of [-.13,.13]) part(new T.OctahedronGeometry(.07),core,x,2.3,.34).scale.set(1,.42,.5);
  const crown=part(new T.TorusGeometry(.59,.018,8,72),metal,0,2.36,-.19);
  for(let i=0;i<9;i++){
    const a=i*Math.PI/8;
    const ray=part(new T.OctahedronGeometry(.15),metal,.65*Math.cos(a),2.36+.65*Math.sin(a),-.19);
    ray.scale.set(.23,1,.25);ray.rotation.z=a-Math.PI/2;
  }
  const staffStart=body.children.length;
  arc([[.74,.15,.09],[.79,1.3,.13],[.91,2.34,.12],[.80,2.66,.11],[.55,2.50,.11]],.043,metal);
  const light=part(new T.OctahedronGeometry(.16),core,.57,2.19,.12);
  part(new T.TorusGeometry(.22,.028,8,4),metal,.57,2.19,.12);
  arc([[.55,2.49,.11],[.57,2.39,.12]],.016,metal);
  for(const item of body.children.slice(staffStart)) castingArm.attach(item);
  // A navigational rose sewn onto the back of the mantle.
  for(const side of [-1,1]){
    arc([[0,1.86,-.58],[side*.31,1.41,-.43],[0,.82,-.69],[side*.42,.27,-.86]],.017,metal);
  }
  const brooch=part(new T.OctahedronGeometry(.12),core,0,1.48,-.49);
  brooch.scale.set(.75,1.35,.38);
  return {body,light,crown,castingArm};
}

