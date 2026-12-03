import React, {useState} from 'react';
import type {useBattleRoom} from '../services/useBattleRoom';
import './RoomControls.css';

interface Props {
  battle:ReturnType<typeof useBattleRoom>;
  cameraReady:boolean;
}

export default function RoomControls({battle,cameraReady}:Props){
  const [code,setCode]=useState('');
  const {room,connected,playerId}=battle;
  if(!room)return <section className="room-controls" aria-label="联机大厅">
    <button disabled={!connected} onClick={battle.create}>创建房间</button>
    <form onSubmit={e=>{e.preventDefault();if(connected && code.length===6)battle.join(code);}}>
      <input aria-label="房间码" placeholder="六位房间码" inputMode="numeric" maxLength={6}
        value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/>
      <button disabled={!connected||code.length!==6}>加入房间</button>
    </form>
    <button onClick={()=>battle.switchMode(false)}>返回单机</button>
    {!connected && !battle.notice && <span role="status">正在连接…</span>}
  </section>;
  const mine=room.players.find(p=>p.id===playerId);
  const peer=room.players.find(p=>p.id!==playerId);
  const active=room.phase==='active',ended=room.phase==='ended';
  let status=ended?'本局结束':'等待双方准备';
  if(active)status='对决中';
  else if(!peer)status='等待对手加入';
  else if(peer.ready)status='对方已准备';
  else if(mine?.ready)status='等待对手准备';
  return <section className="room-controls" aria-label="联机房间">
    <div className="room-info"><strong>房间 {room.code}</strong>
      <span>{room.round>0 && `第 ${room.round} 局 · `}{status}</span></div>
    {!active && <button disabled={!connected||!cameraReady||mine?.ready}
      onClick={battle.ready}>{mine?.ready?'已准备':!cameraReady?'等待摄像头就绪':ended?'再来一局':'准备'}</button>}
    <button onClick={battle.leave}>返回大厅</button>
  </section>;
}
