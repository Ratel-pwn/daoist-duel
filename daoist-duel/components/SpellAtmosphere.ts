import * as T from 'three';
import type { Skill } from '../types';

const impactTime = .68;
const sourceLifetime = 1.12;
const targetLifetime = 2.58;
const signatures: Record<string, [number, number, number]> = {
  flame_purgatory: [0, 0xff6b32, 0xffcf82],
  thunder_flash: [1, 0x54cdff, 0xcc97ff],
  thunder_god_speed: [2, 0xffc258, 0x99d7ff],
  moon_catastrophe: [3, 0xb082ff, 0xa6f0ef],
  wind_typhon: [4, 0x48e5c4, 0xffdd96],
  stone_arcs: [5, 0xff9c66, 0x90e8de],
};

const vertex = `
  varying vec2 chart;
  varying vec2 floorPosition;
  void main() {
    chart = uv * 2. - 1.;
    vec4 world = modelMatrix * vec4(position, 1.);
    floorPosition = world.xz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const fragment = `
  varying vec2 chart;
  varying vec2 floorPosition;
  uniform float age, source, kind, heading;
  uniform vec3 tint, accent;
  const float TAU = 6.28318530718;
  const float HIT = 0.68;

  // Distances are in decal space, so the antialiasing remains stable on steep views.
  float stroke(float d, float width) {
    float pixel = clamp(fwidth(d), .0013, .018);
    return 1. - smoothstep(width, width + pixel, abs(d));
  }
  float fold(float a, float n) {
    return (fract(a / TAU * n + .5) - .5) * TAU / n;
  }
  float bell(float d, float width) {
    float q = d / width;
    return exp(-q * q);
  }

  // Fold each design into repeated angular sectors like an engraved navigational dial.
  float engraving(vec2 p, float r, float a, float t) {
    if (kind < .5) {
      // Flame plume: curved vanes split into glowing barbs.
      float u = fold(a + .97 * r + .075 * sin(11. * r - 3. * t), 7.);
      float spine = stroke(sin(u)*r, .009);
      float feather = stroke(abs(sin(u))*r - .092*sin(4.45*r), .006);
      float barbs = smoothstep(.25,.9,cos(53.*r + 13.*abs(u)));
      return (spine + .8*feather + .30*barbs*bell(u,.20)) * smoothstep(.07,.24,r);
    }
    if (kind < 1.5) {
      // Two angular faults per sector, one illuminated return stroke.
      float u = fold(a, 6.);
      float zig = asin(sin(r*26.))* .045 + asin(sin(r*51.))* .014;
      float trunk = stroke(r*sin(u) - zig, .012);
      float fork = stroke(r*sin(u) - zig*.55 - (r-.40)*.48, .005);
      return trunk + fork*smoothstep(.30,.44,r)*.85;
    }
    if (kind < 2.5) {
      // Eight stellar rays, crossed with a second square rotated by 45 degrees.
      float u = fold(a,8.);
      float ray = bell(r*sin(u),.012 + .012*(1.-r));
      vec2 q = abs(p);
      float diamond = stroke(q.x+q.y-.60, .007);
      float square = stroke(max(q.x,q.y)-.43, .007);
      float jewel = bell(length(vec2(r-.68,u*.60)),.028);
      return ray*.9 + diamond + square + jewel;
    }
    if (kind < 3.5) {
      // A pair of eclipsing discs whose lit rims slip past one another.
      float c = cos(t*.40), s = sin(t*.40);
      vec2 q = mat2(c,-s,s,c)*p;
      float left = length(q-vec2(.16,0.));
      float right = length(q+vec2(.16,0.));
      float rims = stroke(left-.50,.009) + stroke(right-.50,.009);
      float crescent = smoothstep(.44,.52,left)*(1.-smoothstep(.37,.50,right));
      return rims + .51*crescent + .70*stroke(length(q*vec2(.8,2.40))-.54,.008);
    }
    if (kind < 4.5) {
      // Three offset currents spiral into an open eye.
      float u = fold(a + r*4.4 - t*.85,3.);
      float main = bell(sin(u)*r,.02);
      float ribbon = bell(sin(u+.13)*r,.031);
      return (main + .60*ribbon)*smoothstep(.07,.22,r);
    }
    // Split stone plates: asymmetric radial fissures with internal crystalline facets.
    float u=fold(a + .15*sin(r*8.) + .055*sin(r*23.),7.);
    vec2 cell=vec2(r*cos(u),abs(r*sin(u)));
    float seam=stroke(cell.y,.010);
    float facet=stroke(cell.y + .60*abs(cell.x-.49)-.156,.007);
    return seam + facet + .45*stroke(cell.y+.48*abs(cell.x-.71)-.095,.005);
  }

  // Three interlocking parts of an enamel border: scalloped rails, open lozenges,
  // and a strand of beads that comes into view behind two moving engraving heads.
  float border(float r, float angle, float t, float dial) {
    float bays = 8. + kind * 2.;
    float a = angle - .20 * sin(t * .9);
    float u = fold(a, bays);
    float phase = u * bays;
    float rail = dial + .024 * cos(phase);
    float lozenge = abs(r - dial) * 1.22 + abs(u) * dial * .54;
    float jewel = stroke(lozenge - .038, .004);
    float scallop = stroke(r - rail, .0045) * smoothstep(-.46,.28,cos(phase));
    float guide = stroke(r - dial + .054, .004) * smoothstep(-.65,.43,cos(phase * 2.));
    float bead = bell(length(vec2(r-dial+.054, sin(phase)*.17)), .012);
    return max(max(jewel,.77*scallop),max(.60*guide,bead));
  }
  void main() {
    float r=length(chart);
    if(r>=1. || dot(floorPosition,floorPosition)>324.) discard;
    float a=atan(chart.y,chart.x+.00001) - heading;
    float life=source>.5 ? 1.-smoothstep(.60,1.12,age) : 1.-smoothstep(1.48,2.58,age);
    float motif=0., wave=0., aura=0., shadow=0., inlay=0., varnish=0.;
    if(source>.5) {
      float power=smoothstep(0.,.10,age);
      float dial=.42+.39*smoothstep(0.,.38,age);
      float gate=1.-smoothstep(dial-.01,dial+.04,r);
      float teeth=step(.73,cos(a*32.+age*4.)) * bell(r-dial+.07,.035);
      float petals=stroke(r-(.34+.085*cos(6.*a+age*2.)),.007);
      motif=power*gate*(petals+.52*engraving(chart,r,a,age)+teeth);
      wave=power*(stroke(r-dial,.010)+.48*stroke(r-dial+.035,.004));
      aura=power*bell(r-dial,.076)*.45;
      shadow=.22*power*gate;
      inlay=power*border(r,a,age,dial+.036)*smoothstep(.02,.25,age);
    } else {
      float t=max(0.,age-HIT);
      float focus=smoothstep(.20,HIT,age)*(1.-smoothstep(.0,.19,t));
      float contracting=.41-.24*smoothstep(.18,HIT,age);
      float reveal=1.-exp(-t*5.);
      float waveR=.08+.91*reveal;
      float wake=smoothstep(.0,.055,t)*(1.-smoothstep(.65,1.52,t));
      float etchFront=.12+.70*(1.-exp(-t*5.8));
      float gate=(1.-smoothstep(etchFront-.04,etchFront+.01,r))*smoothstep(0.,.13,t);
      float design=engraving(chart,r,a,t);
      float outer=stroke(r-.725,.005) * smoothstep(.0,.25,cos(a*6.));
      float sweep=smoothstep(-.82,1.,cos(a*3.+t*2.));
      motif=gate*(design*(.62+.38*sweep)+outer);
      wave=focus*stroke(r-contracting,.006)
        + wake*(stroke(r-waveR,.014)+.52*stroke(r-waveR+.045,.005));
      aura=focus*.36*bell(r-contracting,.06)+wake*bell(r-waveR,.07)*.78;
      aura+=bell(r,.30)*exp(-t*5.)*smoothstep(0.,.08,t);
      float dry=1.-smoothstep(.90,1.66,t);
      motif*=dry; aura*=dry;
      shadow=gate*(.34+.10*(1.-r))*dry;

      // The outer border opens behind the impact wave. Opposed sweeps reveal
      // it gradually; the two-tone edging remains while the central ink dries.
      float unfold=smoothstep(.08,.58,t);
      float dial=.56+.29*unfold;
      float sectorPhase=.5+.5*cos(a*2.-t*1.85);
      float opening=smoothstep(sectorPhase*.28+.045,sectorPhase*.28+.27,t);
      inlay=border(r,a,t,dial)*opening;
      varnish=bell(r-dial,.052)*opening*.14;
    }
    float lim=life*(1.-smoothstep(.92,1.,r));
    float edge=clamp(motif+wave,0.,1.);
    float coverage=max(edge*.94,inlay*.88);
    float alpha=clamp((coverage+max(aura*.58,varnish)+shadow)*lim,0.,.96);
    if(alpha<.004)discard;
    vec3 ink=mix(vec3(.006,.014,.026),tint*.10,.3);
    vec3 light=tint*(1.35+aura*.8);
    vec3 enamel=mix(light,vec3(1.,.97,.89),.70*smoothstep(.64,1.18,wave+.55*motif));
    enamel+=tint*2.2*pow(max(0.,wave),4.) + tint*.60*smoothstep(.94,1.20,motif);
    float tracer=clamp((edge+aura*.63)/max(.001,edge+aura*.63+shadow*.50),0.,1.);
    vec3 base=mix(ink,enamel,tracer);
    float polished=clamp((inlay+.38*varnish)/(inlay+edge*.85+aura*.40+.001),0.,1.);
    vec3 enamelAccent=mix(accent,tint,.13)*(.95+.46*inlay);
    gl_FragColor=vec4(mix(base,enamelAccent,polished),alpha);
    #include <colorspace_fragment>
  }`;

// Three pooled pairs cover a cast every two seconds with a fading previous impact.
export function createSpellAtmosphere(scene: T.Scene) {
  const geometry = new T.PlaneGeometry(2,2);
  geometry.rotateX(-Math.PI/2);
  function stamp(source: boolean) {
    const material = new T.ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment,
      uniforms: {
        age:{value:0}, source:{value:source ? 1 : 0}, kind:{value:0},
        heading:{value:0}, tint:{value:new T.Color()}, accent:{value:new T.Color()},
      },
      transparent:true, depthWrite:false, toneMapped:false,
      polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1,
    });
    const mesh = new T.Mesh(geometry,material);
    mesh.name=source ? 'Lantern seal' : 'Resonant impact';
    mesh.renderOrder=-1;
    mesh.visible=false;
    scene.add(mesh);
    return mesh;
  }
  const slots=Array.from({length:3},()=>({age:Infinity, hand:stamp(true), impact:stamp(false)}));
  let next=0;
  return {
    cast(skill:Skill,start:T.Vector3,end:T.Vector3) {
      const slot=slots[next];
      next=(next+1)%slots.length;
      slot.age=0;
      const [kind,color,accent]=signatures[skill.id] || signatures.thunder_flash;
      const heading=Math.atan2(start.z-end.z,end.x-start.x);
      function activate(mesh:typeof slot.hand,position:T.Vector3,radius:number){
        mesh.position.set(position.x,.072,position.z);
        mesh.scale.setScalar(radius);
        const u=mesh.material.uniforms;
        u.age.value=0;u.kind.value=kind;u.heading.value=heading;u.tint.value.setHex(color);u.accent.value.setHex(accent);
      }
      activate(slot.hand,start,2.1);
      activate(slot.impact,end,kind===2 ? 4.85 : 4.2);
      slot.hand.visible=true;
      slot.impact.visible=false;
    },
    update(dt:number) {
      for (const slot of slots) {
        if(slot.age>=targetLifetime)continue;
        slot.age+=Math.max(0,dt);
        slot.hand.visible=slot.age<sourceLifetime;
        slot.impact.visible=slot.age>=impactTime-.48 && slot.age<targetLifetime;
        slot.hand.material.uniforms.age.value=slot.age;
        slot.impact.material.uniforms.age.value=slot.age;
      }
    },
    dispose() {
      geometry.dispose();
      for(const slot of slots)for(const mesh of [slot.hand,slot.impact]){
        mesh.removeFromParent();mesh.material.dispose();
      }
    },
  };
}


