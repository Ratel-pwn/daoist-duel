import { Server } from 'socket.io';
import { randomInt } from 'node:crypto';

export function attachBattle(server, SKILLS) {
  const io = new Server(server);
  const rooms = new Map();
  io.on('connection', socket => {
    let room;
    const notice = msg => socket.emit('notice',msg);
    const publish = () => io.to(room.code).emit('state',room);
    const enter = r => {
      room = r;
      socket.join(r.code);
      r.players.push({id:socket.id, hp:100, ready:false, next:0});
      publish();
    };
    socket.on('create', () => {
      if(room) return;
      let code;
      do {code = String(randomInt(100000,1000000));} while(rooms.has(code));
      const r = {code, phase:'waiting', players:[], round:0};
      rooms.set(code,r);
      enter(r);
    });
    socket.on('join', code => {
      if(room) return;
      const r = rooms.get(code);
      if(!r) return notice('房间不存在');
      if(r.players.length >= 2) return notice('房间已满');
      enter(r);
    });
    socket.on('ready', () => {
      if(!room || room.phase === 'active') return;
      room.players.find(p=>p.id===socket.id).ready=true;
      if(room.players.length===2 && room.players.every(p=>p.ready)){
        room.phase='active';
        room.round++;
        room.hit=null;
        room.winner=null;
        for(const p of room.players) Object.assign(p,{hp:100,next:0,ready:false});
      }
      publish();
    });
    const seen = new Set();
    socket.on('cast', data => {
      if(room?.phase!=='active') return notice('当前无法施法');
      const player=room.players.find(p=>p.id===socket.id);
      if(!player || !SKILLS.some(s=>s.id===data?.skillId) || typeof data.castId!=='string' || !/^[\w-]{1,80}$/.test(data.castId)) return notice('无效施法');
      if(seen.has(data.castId)) return notice('重复施法');
      if(Date.now()<player.next) return notice('技能冷却中');
      seen.add(data.castId);
      player.next=Date.now()+1000;
      const target=room.players.find(p=>p!==player);
      target.hp-=25;
      room.hit={skillId:data.skillId,castId:data.castId,from:player.id};
      if(target.hp===0){room.phase='ended';room.winner=player.id;}
      publish();
    });
    function leave(){
      if(!room) return;
      const closing=room;
      rooms.delete(closing.code);
      for(const p of closing.players){
        const peer=io.sockets.sockets.get(p.id);
        if(peer){
          peer.emit('left',p.id===socket.id?'已退出房间':'对手已退出或断线，房间已关闭');
          peer.leave(closing.code);
          peer.data.clear();
        }
      }
    }
    socket.data.clear=()=>{room=null;seen.clear();};
    socket.on('leave',leave);
    socket.on('disconnect',leave);
  });
}
