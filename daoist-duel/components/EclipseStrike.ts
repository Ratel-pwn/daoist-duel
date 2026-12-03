import * as T from 'three';

// A dark lens opens above the marked ground. Its rim pinches shut as the bolt falls.
export function createEclipseStrike(scene:T.Scene){
  const rift=new T.Group();
  scene.add(rift);
  const shadow=new T.Mesh(new T.SphereGeometry(1,28,16),new T.MeshBasicMaterial({color:0x130d26}));
  shadow.scale.set(1,.28,1);
  rift.add(shadow);
  const corona=new T.MeshBasicMaterial({color:new T.Color(3.2,.20,.43),transparent:true,opacity:.88,
    depthWrite:false,side:T.DoubleSide});
  const traces:T.Mesh[]=[];
  for(let i=0;i<3;i++){
    const arc=new T.Mesh(new T.TorusGeometry(1+i*.13,.025+i*.008,6,60,Math.PI*(1.82-i*.18)),corona);
    arc.rotation.x=Math.PI/2+.18*i;
    rift.add(arc);traces.push(arc);
  }
  const group=new T.Group();scene.add(group);
  const shardMat=new T.MeshBasicMaterial({color:new T.Color(3.0,.48,.64),transparent:true,opacity:1,depthWrite:false});
  const shards=new T.InstancedMesh(new T.OctahedronGeometry(1),shardMat,32);
  shards.frustumCulled=false;group.add(shards);
  const pose=new T.Object3D();
  return (clock:number,warning:boolean,untilImpact:number,afterHit:number,point:T.Vector3)=>{
    rift.visible=warning;
    if(warning){
      const t=T.MathUtils.clamp(1-untilImpact/1.65,0,1);
      rift.position.copy(point);rift.position.y+=3.5+.45*Math.sin(Math.PI*t);
      const size=.2+.79*Math.sin(t*Math.PI*.88);
      rift.scale.setScalar(size);
      rift.rotation.y=clock*.8+t*1.8;
      traces.forEach((arc,i)=>{arc.rotation.z=i*2.1+clock*(i%2?-1:1);});
    }
    group.visible=afterHit<.85;
    if(!group.visible)return;
    group.position.copy(point);shardMat.opacity=Math.min(1,(.85-afterHit)*4);
    for(let i=0;i<shards.count;i++){
      const a=i*2.399963, spread=afterHit*(1.2+((i*17)%19)*.16);
      const height=afterHit*(3.4+((i*31)%17)*.22)-5.6*afterHit*afterHit;
      pose.position.set(Math.cos(a)*spread,Math.max(0,height)+.14,Math.sin(a)*spread);
      pose.rotation.set(a*.7+afterHit*6,a+afterHit*2,a+afterHit*3);
      const scale=(1-afterHit/.85)*(.09+.012*(i%6));
      pose.scale.set(scale*.3,scale*1.8,scale*.38);
      pose.updateMatrix();shards.setMatrixAt(i,pose.matrix);
    }
    shards.instanceMatrix.needsUpdate=true;
  };
}
