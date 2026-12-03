import React, {useState} from 'react';
import type {useBattleRoom} from '../services/useBattleRoom';
import {GameScreen, PlaqueButton} from './GameScreen';

export function RoomScreen({creating, battle, cameraReady, onHome}: {
  creating: boolean; battle: ReturnType<typeof useBattleRoom>; cameraReady: boolean; onHome: () => void;
}) {
  const [code, setCode] = useState('');
  const {room, playerId, closed, notice, connected} = battle;
  const mine = room?.players.find(player => player.id === playerId);
  const peer = room?.players.find(player => player.id !== playerId);
  return <GameScreen>
    <span className="panel-caption">栖云观</span>
    <h1 className="room-title">{closed ? '房间已关闭' : room ? '演武房间' : creating ? '创建房间' : '加入房间'}</h1>
    {room ? <>
      <p className="room-code"><span>房间码</span><strong>{room.code}</strong></p>
      <p className="room-status" role="status">{!peer ? '等待对手加入…' : peer.ready ? '对手已准备' : '对手已加入'}</p>
      <PlaqueButton primary disabled={!cameraReady || mine?.ready} onClick={battle.ready}>
        {mine?.ready ? '已准备' : cameraReady ? '准备' : '等待摄像头就绪'}
      </PlaqueButton>
    </> : !closed && !creating && <form className="join-form" onSubmit={event => {
      event.preventDefault();
      if (connected && code.length === 6) battle.join(code);
    }}>
      <label htmlFor="room-code">房间码</label>
      <input id="room-code" autoFocus autoComplete="off" inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
        placeholder="输入六位房间码" value={code} onChange={event => setCode(event.target.value.replace(/\D/g,''))}/>
      <PlaqueButton primary type="submit" disabled={!connected || code.length !== 6}>加入房间</PlaqueButton>
    </form>}
    {(!room && (notice || !connected || creating)) && <p className="room-status" role="status">
      {notice || (connected ? '正在创建房间…' : '正在连接…')}
    </p>}
    <PlaqueButton onClick={onHome}>返回主界面</PlaqueButton>
  </GameScreen>;
}
