import React, {useCallback, useEffect, useRef, useState} from 'react';
import Arena, {opening} from './components/Arena';
import HandDetector from './components/HandDetector';
import {Gesture, SKILLS, Skill} from './types';
import {audioService} from './services/audioService';
import './components/Arena.css';

const titles=['离火诀','引雷诀','斗星诀','太阴诀','巽风诀','镇岳诀'];
const signs=['双手合十 2 秒，再用双手围成三角','握拳半秒，再将食指与中指并拢伸直','握拳 2 秒，再一手握拳、一手出剑指','张掌 1.5 秒，再双手合十','握拳 1.25 秒，再张掌','张掌 1 秒，再握拳'];
const colors=['#ff9969','#a1dbff','#ffe29b','#d6aeff','#97f9cb','#ffbe8f'];
type Phase='idle'|'charging'|'ready'|'casting'|'stunned';

function DuelGame({restart}:{restart:()=>void}){
  const [duel,setDuel]=useState(opening);
  const [trackedSeal,setTrackedSeal]=useState(Gesture.NONE);
  const [cameraCast,setCameraCast]=useState(false);
  const [castId,setCastId]=useState(0);
  const [selected,setSelected]=useState(0);
  const [phase,setPhase]=useState<Phase>('idle');
  const [skill,setSkill]=useState<Skill|null>(null);
  const [charging,setCharging]=useState<Skill|null>(null);
  const [progress,setProgress]=useState(0);
  const [guide,setGuide]=useState(false);
  const candidates=useRef<Skill[]>([]);
  const chargeStart=useRef(0);
  const lastStartSeen=useRef(0);
  const releaseDeadline=useRef(0);
  const recovery=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const castLock=useRef(false);

  const clearCharge=useCallback(()=>{
    candidates.current=[];setCharging(null);setProgress(0);
    audioService.stopChargingSound();
  },[]);
  useEffect(()=>()=>{clearTimeout(recovery.current);audioService.stopChargingSound();},[]);
  useEffect(()=>{
    if(guide||duel.result){
      setTrackedSeal(Gesture.NONE);clearCharge();
      setPhase(current=>current==='charging'||current==='ready'?'idle':current);
    }
  },[guide,duel.result,clearCharge]);

  const cast=useCallback((attack:Skill,fromCamera=false)=>{
    if(duel.result||guide||castLock.current)return;
    clearCharge();clearTimeout(recovery.current);
    castLock.current=true;setCameraCast(fromCamera);setPhase('casting');setSkill(attack);setCastId(id=>id+1);

    recovery.current=setTimeout(()=>{
      castLock.current=false;setPhase('idle');setSkill(null);
    },2000);
  },[duel.result,guide,clearCharge]);

  const gesture=useCallback((sign:Gesture,hasHands:boolean)=>{
    if(duel.result||guide)return;
    setTrackedSeal(hasHands?sign:Gesture.NONE);
    if(castLock.current||phase==='stunned')return;
    const now=performance.now();
    if(!hasHands){
      if(candidates.current.length){clearCharge();setPhase('idle');}
      return;
    }
    if(candidates.current.length===0){
      if(sign===Gesture.NONE)return;
      const matches=SKILLS.filter(s=>s.startGesture===sign);
      if(!matches.length)return;
      candidates.current=matches;chargeStart.current=now;lastStartSeen.current=now;releaseDeadline.current=0;
      setCharging(matches.reduce((a,b)=>a.chargeTime>b.chargeTime?a:b));
      setPhase('charging');audioService.startChargingSound();return;
    }
    const matches=candidates.current;
    if(sign===matches[0].startGesture)lastStartSeen.current=now;
    const elapsed=(lastStartSeen.current-chargeStart.current)/1000;
    const attack=matches.find(s=>s.releaseGesture===sign && elapsed>=s.chargeTime);
    if(attack){cast(attack,true);return;}
    if(!releaseDeadline.current && now-lastStartSeen.current>550){
      clearCharge();setPhase('idle');return;
    }
    const longest=Math.max(...matches.map(s=>s.chargeTime));
    setProgress(Math.min(100,Math.round(elapsed/longest*100)));
    if(elapsed>=longest && !releaseDeadline.current){
      releaseDeadline.current=now+3000;setPhase('ready');
      audioService.stopChargingSound();audioService.playChargeComplete();
    }else if(releaseDeadline.current && now>releaseDeadline.current){
      clearCharge();setPhase('stunned');audioService.playFizzle();
      recovery.current=setTimeout(()=>setPhase('idle'),1000);
    }
  },[duel.result,guide,phase,cast,clearCharge]);

  useEffect(()=>{
    function shortcut(event:KeyboardEvent){
      if(event.ctrlKey||event.altKey||event.metaKey||event.repeat)return;
      if(event.code==='Escape'){setGuide(false);return;}
      if(guide||duel.result)return;
      if(/^Digit[1-6]$/.test(event.code))setSelected(Number(event.code.slice(-1))-1);
      if(event.code==='Space' && !(event.target instanceof HTMLButtonElement)){
        event.preventDefault();if(phase==='idle')cast(SKILLS[selected]);
      }
    }
    window.addEventListener('keydown',shortcut);return()=>window.removeEventListener('keydown',shortcut);
  },[selected,guide,phase,cast,duel.result]);

  const signal=duel.result || duel.notice || (skill?titles[SKILLS.indexOf(skill)]:
    phase==='charging'?'蓄势 '+progress+'%':phase==='ready'?'可以结印':phase==='stunned'?'结印中断':'');
  return <main className="duel">
    <Arena skill={skill} charge={charging} seal={trackedSeal} cameraCast={cameraCast} castId={castId} paused={guide} onChange={setDuel}/>
    <header className="mast"><span>栖云观</span><h1>两仪演武坪</h1></header>
    <section className="vitals" aria-label="双方生命值">
      {[[duel.hp,'青岚道人'],[duel.enemy,'赤霞道人']].map(([hp,name])=><div key={name}>
        <label>{name}<b>{hp}</b></label><meter min="0" max="100" value={hp}/></div>)}
    </section>
    <aside className="vision"><HandDetector onGestureUpdate={gesture} isPaused={guide||!!duel.result}/></aside>
    <div className={'signal'+(duel.warning?' warning':'')} role="status">{signal}</div>
    <footer className="command">
      <div className="loadout" aria-label="选择法术">{SKILLS.map((s,i)=><button key={s.id}
        style={{'--ink':colors[i]} as React.CSSProperties} aria-pressed={selected===i}
        onClick={e=>{setSelected(i);if(e.detail)e.currentTarget.blur();}} title={signs[i]}>
        <kbd>{i+1}</kbd>{titles[i]}</button>)}</div>
      <div className="actions">
        {duel.result?<button onClick={restart}>再决一场</button>:<button disabled={phase!=='idle'||guide}
          onClick={e=>{cast(SKILLS[selected]);if(e.detail)e.currentTarget.blur();}}>释放法术 <kbd>Space</kbd></button>}
        <button onClick={()=>setGuide(!guide)} aria-expanded={guide}>印诀谱</button>
      </div>
      {guide&&<section className="guide"><h2>青岚道人的印诀谱</h2><p>在摄像头前保持起手式，再换印出招。看见对手结印时，可发出法术在半途截击。</p>
        <p>滚轮向下可低头看手，向上可抬眼看对手。触屏可在场景中上下拖动。</p>
        {titles.map((n,i)=><p key={n}><b>{n}</b>{signs[i]}</p>)}
        <button onClick={()=>setGuide(false)}>合上</button></section>}
    </footer>
  </main>;
}
export default function App(){
  const [round,setRound]=useState(0);
  return <DuelGame key={round} restart={()=>setRound(n=>n+1)}/>;
}
