import React, {useEffect, useRef} from 'react';
import * as T from 'three';
import {Gesture, SKILLS, Skill} from '../types';
import {mountainTemple} from './MountainTemple';
import {createDaoist} from './Daoist';
import {buildDaoCourt} from './DaoCourt';
import {createDuelSpells} from './DuelSpells';
import {createSpellIris} from './SpellIris';
import {createSpellFiligree} from './SpellFiligree';
import {createSpellAtmosphere} from './SpellAtmosphere';
import {createDuelRenderer} from './DuelRenderer';
import {createEyeCamera} from './EyeCamera';
import {sealNames} from './handSeals';
import type {HandFrame} from './handTracking';
import {lightDuel} from './DuelLighting';
import {audioService} from '../services/audioService';
import type {BattleCast} from '../services/useBattleRoom';

export interface Duel { hp:number; enemy:number; warning:boolean; notice:string; result:string }
export const opening:Duel={hp:100,enemy:100,warning:false,notice:'',result:''};
const travelTime=.68; // flight time of the six player spell animations
const rivalArts=[
  {name:'离火符',character:'火',skill:SKILLS[0],color:0xff773e},
  {name:'青霆符',character:'雷',skill:SKILLS[1],color:0x7ecbff},
  {name:'太阴符',character:'月',skill:SKILLS[3],color:0xdba5ff}
];

// Each flying seal has its own inscription. Both the windup and the flight use
// the same object, so its path starts exactly between the opponent's wrists.
function createFlyingSeal(scene:T.Scene) {
  const group=new T.Group();
  const paper=new T.PlaneGeometry(.30,.70), mapSize=256;
  const maps=rivalArts.map(art=>{
    const sheet=document.createElement('canvas');sheet.width=mapSize/2;sheet.height=mapSize;
    const brush=sheet.getContext('2d')!;
    brush.fillStyle='#f8d986';brush.fillRect(0,0,sheet.width,sheet.height);
    brush.strokeStyle='#ad3627';brush.lineWidth=4;brush.strokeRect(9,9,110,238);
    brush.fillStyle='#9f3029';brush.font='bold 66px SimSun, serif';
    brush.textAlign='center';brush.fillText(art.character,64,105);
    brush.beginPath();brush.moveTo(40,139);brush.lineTo(87,139);brush.lineTo(53,164);
    brush.lineTo(84,164);brush.lineTo(45,211);brush.moveTo(64,127);brush.lineTo(64,215);brush.stroke();
    const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;return map;
  });
  const paperInk=new T.MeshBasicMaterial({map:maps[0],side:T.DoubleSide});
  const glow=new T.MeshBasicMaterial({color:0xffc98c,toneMapped:false});
  const core=new T.Mesh(new T.OctahedronGeometry(.27,1),glow);
  group.add(core);
  for(let i=0;i<3;i++){
    const orbit=new T.Group();orbit.rotation.z=i*Math.PI*2/3;
    const leaf=new T.Mesh(paper,paperInk);
    leaf.position.set(.41,0,0);leaf.rotation.set(.16,-.42,.34);orbit.add(leaf);
    const strand:T.Vector3[]=[];
    for(let j=0;j<=24;j++){
      const u=j/24,angle=u*3.7;
      strand.push(new T.Vector3((.39-.20*u)*Math.cos(angle),(.39-.20*u)*Math.sin(angle),-.09-1.05*u));
    }
    const thread=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(strand),24,.022,5,false),glow);
    orbit.add(thread);group.add(orbit);
  }
  group.visible=false;scene.add(group);
  function color(index:number){
    glow.color.setHex(rivalArts[index].color).multiplyScalar(3.7);
    paperInk.map=maps[index];
  }
  return {group,color,dispose(){maps.forEach(map=>map.dispose());paperInk.map=null;}};
}

function createImpact(scene:T.Scene){
  const material=new T.MeshBasicMaterial({color:0xffecab,transparent:true,depthWrite:false,toneMapped:false});
  const root=new T.Group(),geometry=new T.TorusGeometry(1,.026,8,72);
  for(const rotation of [[-.48,.17,0],[.53,.68,0],[Math.PI/2,0,0]]){
    const ring=new T.Mesh(geometry,material);ring.rotation.set(rotation[0],rotation[1],rotation[2]);
    root.add(ring);
  }
  root.visible=false;scene.add(root);
  let birth=-Infinity;
  return {
    clear(){birth=-Infinity;root.visible=false;},
    burst(now:number,position:T.Vector3,color:number){
      root.position.copy(position);material.color.setHex(color).multiplyScalar(3);birth=now;
    },
    update(now:number){
      const progress=(now-birth)/.56;root.visible=progress<1;
      if(!root.visible)return;
      root.scale.setScalar(.10+1.55*(1-(1-progress)**2));material.opacity=(1-progress)**1.6;
    }
  };
}

type RivalPhase='waiting'|'charging'|'flying'|'countered';
interface ArenaProps {
  hands:React.RefObject<HandFrame|null>;
  skill:Skill|null; charge:Skill|null; seal:Gesture; cameraCast:boolean; castId?:number; paused?:boolean;
  matchKey:string; battleCasts?:BattleCast[]; enemyDefeated?:boolean;
  onChange:(duel:Duel)=>void;
}

export default function Arena({hands,skill,charge,seal,cameraCast,castId,paused=false,matchKey,battleCasts,enemyDefeated,onChange}:ArenaProps) {
  const host=useRef<HTMLDivElement>(null);
  const sealLabel=useRef<HTMLOutputElement>(null);
  const inputs=useRef({skill,charge,seal,cameraCast,castId,paused,matchKey,battleCasts,enemyDefeated});
  React.useLayoutEffect(()=>{
    inputs.current={skill,charge,seal,cameraCast,castId,paused,matchKey,battleCasts,enemyDefeated};
  },[skill,charge,seal,cameraCast,castId,paused,matchKey,battleCasts,enemyDefeated]);
  useEffect(()=>{
    const mount=host.current!;
    const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));mount.appendChild(renderer.domElement);
    const scene=new T.Scene();scene.fog=new T.FogExp2(0x838696,.009);
    const camera=new T.PerspectiveCamera(61,1,.025,450);
    const pipeline=createDuelRenderer(renderer,scene,camera);
    const updateWorld=mountainTemple(scene),updateCourt=buildDaoCourt(scene);
    const spells=createDuelSpells(scene),iris=createSpellIris(scene);
    let rivalIris:ReturnType<typeof createSpellIris>|undefined;
    const filigree=createSpellFiligree(scene),atmosphere=createSpellAtmosphere(scene);
    const player=createDaoist(false,true),rival=createDaoist(true);
    player.body.position.set(0,0,2.725);player.body.rotation.y=Math.PI;
    rival.body.position.set(0,0,-2.725);
    scene.add(player.body,rival.body);
    const disposeLights=lightDuel(renderer,scene,player.body,rival.body);
    const view=createEyeCamera(camera,player.eyes,rival.body,mount);
    let lastSeal=Gesture.NONE;
    sealLabel.current!.hidden=true;
    const missile=createFlyingSeal(scene),impact=createImpact(scene);
    const castRing=new T.Mesh(new T.RingGeometry(.94,1.01,96),new T.MeshBasicMaterial({
      transparent:true,opacity:.65,depthWrite:false,side:T.DoubleSide
    }));
    castRing.position.y=.11;castRing.rotation.x=-Math.PI/2;player.body.add(castRing);

    const duel={...opening},publish=()=>onChange({...duel});
    let clock=0,last=performance.now(),frame=0;
    let rivalPhase:RivalPhase='waiting',artIndex=-1,nextAttack=Infinity,launchAt=Infinity;
    let flightStart=0,flightEnd=0,nextNoticeClear=Infinity;
    const flightFrom=new T.Vector3(),flightTo=new T.Vector3(),origin=new T.Vector3(),target=new T.Vector3();
    const playerChest=player.body.position.clone().setY(1.53),rivalChest=rival.body.position.clone().setY(1.53);
    let lastEnemyHit=-Infinity,lastPlayerHit=-Infinity,rivalCast=-Infinity,playerCast=-Infinity;
    let previous:Skill|null=null,lastCastId=0,sequence:Skill|null=null;
    const queuedCasts:{attack:Skill;fromCamera:boolean}[]=[];
    let begin=0,releaseOffset=0,fireAt=Infinity,impactAt=Infinity;
    let pendingAttack:Skill|null=null,intercepted=false;
    const impactPoint=new T.Vector3();
    let currentMatch=inputs.current.matchKey,consumedCasts=0;
    let localArt:Skill|null=null,remoteArt:Skill|null=null;
    const battleImpacts:{at:number;cast:BattleCast}[]=[];

    function resetMatch(key:string){
      currentMatch=key;consumedCasts=0;
      Object.assign(duel,opening);publish();
      rivalPhase='waiting';artIndex=-1;nextAttack=launchAt=nextNoticeClear=Infinity;
      fireAt=impactAt=Infinity;pendingAttack=sequence=previous=localArt=remoteArt=null;
      lastPlayerHit=lastEnemyHit=playerCast=rivalCast=-Infinity;
      queuedCasts.length=battleImpacts.length=0;
      lastCastId=0;intercepted=false;missile.group.visible=false;impact.clear();
      // Expire the old round's particles while retaining the temple and WebGL context.
      spells.update(60);iris.update(60);rivalIris?.update(60);filigree.update(60);atmosphere.update(60);
    }

    function showBattleCast(cast:BattleCast){
      const caster=cast.local?player:rival;
      caster.castOrigin.getWorldPosition(origin);
      target.copy(cast.local?rivalChest:playerChest);
      if(!cast.local)rivalIris??=createSpellIris(scene);
      audioService.playSkillSound(cast.skill.element);
      spells.cast(cast.skill,origin,target);
      (cast.local?iris:rivalIris!).cast(cast.skill,origin,target);
      filigree.cast(cast.skill,origin,target);atmosphere.cast(cast.skill,caster.body.position,target);
      battleImpacts.push({at:clock+travelTime,cast});
    }

    function announce(text:string,danger:boolean,expiry=Infinity){
      duel.notice=text;duel.warning=danger;nextNoticeClear=expiry;publish();
    }
    function hit(enemy:boolean,damage:number){
      if(enemy){duel.enemy=Math.max(0,duel.enemy-damage);lastEnemyHit=clock;}
      else{duel.hp=Math.max(0,duel.hp-damage);lastPlayerHit=clock;}
      if(!duel.enemy||!duel.hp){
        duel.result=duel.enemy===0?'青岚道人胜':'赤霞道人胜';
        duel.warning=false;duel.notice='';missile.group.visible=false;
      }
      publish();
    }
    function windUp(){
      artIndex=(artIndex+1)%rivalArts.length;
      rivalPhase='charging';launchAt=clock+2.1;nextAttack=Infinity;
      missile.color(artIndex);missile.group.visible=true;
      announce(rivalArts[artIndex].name+'将发 · 结印应招',true);
    }
    function releaseMissile(){
      rival.castOrigin.getWorldPosition(flightFrom);flightTo.copy(playerChest);
      missile.group.position.copy(flightFrom);rivalPhase='flying';rivalCast=clock;
      flightStart=clock;flightEnd=clock+.96;
      audioService.playSkillSound(rivalArts[artIndex].skill.element);
      announce(rivalArts[artIndex].name+'迎面而来',true);
    }
    function finishVolley(){
      rivalPhase='waiting';nextAttack=clock+2.15;missile.group.visible=false;
    }

    function releasePlayerSpell(attack:Skill){
      player.castOrigin.getWorldPosition(origin);
      playerCast=clock;pendingAttack=attack;
      intercepted=rivalPhase==='charging'||rivalPhase==='flying';
      if(intercepted){
        if(rivalPhase==='charging')releaseMissile();
        // Capture the current flying seal before plotting the last segment of its
        // trajectory. A late block therefore meets the seal closer to the player.
        flightFrom.copy(missile.group.position);
        target.copy(flightFrom).lerp(origin,.48);
        flightTo.copy(target);flightStart=clock;flightEnd=clock+travelTime;
        rivalPhase='countered';announce('术法相迎',false);
      }else{
        target.copy(rivalChest);
        if(nextAttack===Infinity&&rivalPhase==='waiting')nextAttack=clock+1.95;
      }
      audioService.playSkillSound(attack.element);
      spells.cast(attack,origin,target);iris.cast(attack,origin,target);
      filigree.cast(attack,origin,target);atmosphere.cast(attack,player.body.position,target);
      impactAt=clock+travelTime;impactPoint.copy(target);
    }
    function playerImpact(){
      const attack=pendingAttack!;
      impactAt=Infinity;pendingAttack=null;
      audioService.playSpellImpact(attack.element);
      if(intercepted){
        finishVolley();impact.burst(clock,impactPoint,0xffdb85);
        announce('破符 · 反震',false,clock+1.05);hit(true,10);
      }else hit(true,attack.chargeTime>=1.5?26:20);
    }

    const resize=()=>{
      const w=mount.clientWidth,h=mount.clientHeight;
      renderer.setSize(w,h);pipeline.resize(w,h);view.resize(w,h);player.fitHands(camera.aspect);
    };
    const observer=new ResizeObserver(resize);observer.observe(mount);resize();

    function recoil(time:number){return time<.48?.28*Math.sin(Math.PI*time/.48)*Math.exp(-3.8*time):0;}
    function draw(now:number){
      const input=inputs.current;
      if(currentMatch!==input.matchKey)resetMatch(input.matchKey);
      const dt=input.paused?0:Math.min(.10,Math.max(0,(now-last)/1000));last=now;clock+=dt;
      let playerSeal=input.seal,rivalSeal=Gesture.NONE;
      const received=input.battleCasts;
      if(received){
        for(let i=consumedCasts;i<received.length;i++){
          const cast=received[i];
          if(cast.local){localArt=cast.skill;playerCast=clock;}
          else{remoteArt=cast.skill;rivalCast=clock;}
        }
        if(localArt && clock-playerCast<.78)playerSeal=localArt.releaseGesture;
        if(remoteArt && clock-rivalCast<.78)rivalSeal=remoteArt.releaseGesture;
      }else if(!duel.result){
        if(clock>=nextNoticeClear)announce('',false);
        if(rivalPhase==='waiting'&&clock>=nextAttack)windUp();
        if(rivalPhase==='charging' && clock>=launchAt)releaseMissile();
        if(rivalPhase==='flying'||rivalPhase==='countered'){
          const f=T.MathUtils.clamp((clock-flightStart)/(flightEnd-flightStart),0,1);
          missile.group.position.lerpVectors(flightFrom,flightTo,f);
          if(rivalPhase==='flying'&&clock>=flightEnd){
            finishVolley();impact.burst(clock,playerChest,rivalArts[artIndex].color);
            audioService.playSpellImpact(rivalArts[artIndex].skill.element);
            announce('对手命中',false,clock+.75);hit(false,24);
          }
        }
        const newCast=input.castId===undefined ? input.skill!==previous : input.castId!==lastCastId;
        if(input.skill && newCast)queuedCasts.push({attack:input.skill,fromCamera:input.cameraCast});
        if(queuedCasts.length && fireAt===Infinity && !pendingAttack){
          const next=queuedCasts.shift()!;
          sequence=next.attack;begin=clock;releaseOffset=next.fromCamera?0:.52;fireAt=clock+releaseOffset+.23;
        }
        if(sequence && clock-begin<releaseOffset+1.05){
          playerSeal=clock-begin<releaseOffset?sequence.startGesture:sequence.releaseGesture;
        }
        if(rivalPhase==='charging'){
          const attack=rivalArts[artIndex].skill;
          rivalSeal=launchAt-clock>.45?attack.startGesture:attack.releaseGesture;
        }else if(clock-rivalCast<.78)rivalSeal=rivalArts[artIndex].skill.releaseGesture;
      }
      // Let the finished seal draw back just before its projectile leaves.
      const strokeAge=fireAt-clock<=.19 ? clock-fireAt : clock-playerCast;
      const tracked=input.paused ? undefined : hands.current ?? undefined;
      // Camera actions use the measured pose even during a spell animation.
      // Keyboard casts and the opponent keep their authored motions.
      const fallback=input.cameraCast || input.seal!==Gesture.NONE ? Gesture.NONE : playerSeal;
      player.pose(duel.result?Gesture.NONE:fallback,clock,dt,strokeAge,tracked,camera);
      rival.pose(duel.result?Gesture.NONE:rivalSeal,clock,dt,clock-rivalCast);
      previous=input.skill;lastCastId=input.castId??0;
      if(received){
        while(consumedCasts<received.length)showBattleCast(received[consumedCasts++]);
        while(battleImpacts.length && battleImpacts[0].at<=clock){
          const {cast}=battleImpacts.shift()!;
          if(cast.local)lastEnemyHit=clock;
          else lastPlayerHit=clock;
          impact.burst(clock,cast.local?rivalChest:playerChest,new T.Color(cast.skill.color).getHex());
          audioService.playSpellImpact(cast.skill.element);
        }
      }else if(!duel.result){
        if(rivalPhase==='charging'){
          rival.castOrigin.getWorldPosition(missile.group.position);
          missile.group.scale.setScalar(.25+.38*(1-(launchAt-clock)/2.1));
        }else missile.group.scale.setScalar(.92);
        missile.group.rotation.z=clock*4.8;
        if(sequence && clock>=fireAt){fireAt=Infinity;releasePlayerSpell(sequence);}
        if(pendingAttack && clock>=impactAt)playerImpact();
      }
      castRing.visible=!!input.charge&&!duel.result;
      if(castRing.visible){castRing.material.color.set(input.charge!.color);castRing.scale.setScalar(1+.07*Math.sin(clock*7));}
      rival.body.rotation.x=-recoil(clock-lastEnemyHit);
      player.body.rotation.x=.20*recoil(clock-lastPlayerHit);
      rival.body.rotation.z=(received?input.enemyDefeated:duel.enemy===0)?.65:0;
      impact.update(clock);
      spells.update(dt);iris.update(dt);rivalIris?.update(dt);filigree.update(dt);atmosphere.update(dt);
      updateCourt(clock);updateWorld(clock,rivalPhase!=='waiting'||pendingAttack!==null||battleImpacts.length>0);
      const shown=duel.result?Gesture.NONE:playerSeal;
      if(lastSeal!==shown){
        lastSeal=shown;
        sealLabel.current!.textContent=sealNames[shown];sealLabel.current!.hidden=shown===Gesture.NONE;
      }
      view.look();pipeline.render(dt);frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
    return ()=>{
      cancelAnimationFrame(frame);observer.disconnect();view.dispose();
      spells.dispose();atmosphere.dispose();iris.dispose();rivalIris?.dispose();filigree.dispose();
      pipeline.dispose();disposeLights();missile.dispose();
      const resources=new Set<{dispose:()=>void}>();
      scene.traverse(o=>{
        const drawable=o as T.Mesh;
        if(drawable.geometry)resources.add(drawable.geometry);
        if(drawable.material){
          const materials=Array.isArray(drawable.material)?drawable.material:[drawable.material];
          for(const material of materials){
            resources.add(material);
            for(const value of Object.values(material))if(value instanceof T.Texture)resources.add(value);
          }
        }
        if(o instanceof T.InstancedMesh)o.dispose();
      });
      resources.forEach(resource=>resource.dispose());renderer.dispose();renderer.domElement.remove();
    };
  },[onChange,hands]);
  return <>
    <div ref={host} className="world"/>
    <output className="hand-seal" aria-label="当前手印" ref={sealLabel} hidden/>
  </>;
}
