import * as T from 'three';
import type {Skill} from '../types';

const glasses:Record<string,[number,number,number]> = {
  flame_purgatory:[7,0xff663c,0xffd786],
  thunder_flash:[5,0x638dff,0xa2fffa],
  thunder_god_speed:[8,0xffaa51,0xffedba],
  moon_catastrophe:[6,0xa168ff,0xf6b7ef],
  wind_typhon:[3,0x38c8ba,0xd0ffae],
  stone_arcs:[4,0xf18e5c,0x96f2d8]
};

// Two engraved wheels open just beyond the fingertips, leaving the centre clear.
export function createSpellIris(scene:T.Scene) {
  const geometry=new T.BufferGeometry();
  const vertices:number[]=[], layers:number[]=[], indices:number[]=[];
  for(let i=0;i<2;i++){
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      vertices.push(x,y,0);layers.push(i);
    }
    const n=i*4;indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('layer',new T.Float32BufferAttribute(layers,1));
  geometry.setIndex(indices);
  const uniforms={age:{value:0},petals:{value:6},enamel:{value:new T.Color()},gold:{value:new T.Color()}};
  const material=new T.ShaderMaterial({
    uniforms, transparent:true, side:T.DoubleSide, depthWrite:false, toneMapped:false,
    vertexShader:`
      attribute float layer; varying vec2 chart; varying float wheel;
      uniform float age;
      void main(){
        chart=position.xy;wheel=layer;
        float open=smoothstep(layer*.065,.19+layer*.065,age);
        float relax=smoothstep(.25,.67,age);
        float scale=(.24+open*.81+relax*.13)*(1.-layer*.30);
        vec3 p=vec3(position.xy*scale,.52*layer+open*.17);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 chart; varying float wheel;uniform float age,petals;
      uniform vec3 enamel,gold;
      const float TAU=6.2831853;
      float line(float d,float width){
        float aa=clamp(fwidth(d),.001,.025);return 1.-smoothstep(width,width+aa,abs(d));
      }
      void main(){
        float r=length(chart);
        if(r<.34 || r>.99)discard;
        float phase=age*(wheel>.5?-1.9:1.24);
        float a=atan(chart.y,chart.x+.00001)+phase;
        float bladeAngle=TAU/petals;
        float sector=fract(a/bladeAngle+.5);
        float blade=abs(sector-.5)*2.;
        float inner=.43+.27*blade*blade;
        float outer=.85-.12*blade;
        float cut=smoothstep(.025,.09,sector)*(1.-smoothstep(.91,.975,sector));
        float pane=smoothstep(inner,inner+.018,r)*(1.-smoothstep(outer-.014,outer,r))*cut;
        float bezel=(line(r-inner,.010)+line(r-outer,.012))*cut;
        float vein=line(r-mix(inner,outer,sector),.0055)*pane;
        float dial=line(r-.91,.008)*smoothstep(.12,.34,cos(a*petals*2.));
        float glints=line(r-.946,.016)*smoothstep(.93,.99,cos((a+age*.5)*petals));
        float fire=smoothstep(0.,.095,age-wheel*.04)*(1.-smoothstep(.37+wheel*.08,.76,age));
        float enamelMix=.23+.62*sector;
        vec3 glass=mix(enamel,gold,enamelMix)*(.32+.25*r);
        vec3 trim=mix(enamel,gold,.62)*2.35;
        float edge=clamp(bezel+vein+dial+glints,0.,1.);
        float opacity=fire*(pane*.32+edge*.88);
        if(opacity<.008)discard;
        gl_FragColor=vec4(mix(glass,trim,edge),clamp(opacity,0.,1.));
        #include <colorspace_fragment>
      }`
  });
  const iris=new T.Mesh(geometry,material);
  iris.scale.setScalar(.27);iris.frustumCulled=false;iris.visible=false;iris.renderOrder=6;scene.add(iris);
  const normal=new T.Vector3(), face=new T.Vector3(0,0,1);
  return {
    cast(skill:Skill,origin:T.Vector3,target:T.Vector3){
      const [count,base,accent]=glasses[skill.id]??glasses.thunder_flash;
      uniforms.petals.value=count;uniforms.enamel.value.setHex(base);uniforms.gold.value.setHex(accent);
      normal.subVectors(target,origin).normalize();
      iris.position.copy(origin).addScaledVector(normal,.22);
      iris.quaternion.setFromUnitVectors(face,normal);
      uniforms.age.value=0;iris.visible=true;
    },
    update(dt:number){
      if(!iris.visible)return;
      uniforms.age.value+=dt;iris.visible=uniforms.age.value<.76;
    },
    dispose(){iris.removeFromParent();geometry.dispose();material.dispose();}
  };
}
