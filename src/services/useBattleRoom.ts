import {useCallback, useEffect, useRef, useState} from 'react';
import {io, type Socket} from 'socket.io-client';
import {SKILLS, type Skill} from '../types';

export interface BattleRoom {
  code:string;
  round:number;
  phase:'waiting'|'active'|'ended';
  players:{id:string; hp:number; ready:boolean}[];
  winner?:string|null;
  hit?:{from:string; castId:string; skillId:string}|null;
}

export interface BattleCast {
  from:string;
  castId:string;
  skill:Skill;
  local:boolean;
}

interface Snapshot {
  room:BattleRoom|null;
  casts:BattleCast[];
}
const lobby:Snapshot={room:null,casts:[]};

export function useBattleRoom() {
  const [online,setOnline]=useState(false);
  const [playerId,setPlayerId]=useState<string>();
  const [notice,setNotice]=useState('');
  const [snapshot,setSnapshot]=useState<Snapshot>(lobby);
  const socket=useRef<Socket|null>(null);
  const sequence=useRef(0);

  useEffect(()=>{
    if(!online)return;
    const client=io({autoConnect:false,reconnection:false});
    socket.current=client;
    client.on('connect',()=>{setPlayerId(client.id);setNotice('');});
    client.on('connect_error',()=>setNotice('连接失败，请返回单机后重试'));
    client.on('disconnect',()=>{
      setPlayerId(undefined);setSnapshot(lobby);setNotice('连接已断开，请返回单机后重试');
    });
    client.on('left',(message:string)=>{setSnapshot(lobby);setNotice(message);});
    client.on('notice',setNotice);
    client.on('state',(room:BattleRoom)=>{
      const playerId=client.id;
      setNotice('');
      setSnapshot(previous=>{
        const sameRound=room.code===previous.room?.code && room.round===previous.room.round;
        const casts=sameRound?previous.casts:[];
        const hit=room.hit;
        const skill=hit && SKILLS.find(candidate=>candidate.id===hit.skillId);
        if(!hit || !skill || casts.some(c=>c.from===hit.from && c.castId===hit.castId))
          return {room,casts};
        return {room,casts:[...casts,{from:hit.from,castId:hit.castId,local:hit.from===playerId,skill}]};
      });
    });
    client.connect();
    return ()=>{
      client.removeAllListeners();
      client.disconnect();
      socket.current=null;
    };
  },[online]);

  const switchMode=useCallback((enabled:boolean)=>{
    setPlayerId(undefined);setNotice('');setSnapshot(lobby);setOnline(enabled);
  },[]);
  const cast=useCallback((skill:Skill)=>{
    if(!socket.current?.connected || snapshot.room?.phase!=='active')return false;
    socket.current.emit('cast',{skillId:skill.id,castId:String(++sequence.current)});
    return true;
  },[snapshot.room?.phase]);

  return {
    online,connected:!!playerId,notice,...snapshot,playerId,switchMode,cast,
    create:()=>socket.current?.emit('create'),
    join:(code:string)=>socket.current?.emit('join',code),
    ready:()=>socket.current?.emit('ready'),
    leave:()=>socket.current?.emit('leave'),
  };
}
