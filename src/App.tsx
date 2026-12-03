import React, {lazy, Suspense, useState} from 'react';
import './components/Arena.css';
import {GameScreen, PlaqueButton, type Mode} from './components/GameScreen';

const Match = lazy(() => import('./Match'));

export default function App() {
  const [mode, setMode] = useState<Mode | null>(null);
  return mode ? (
    <Suspense fallback={<GameScreen><p role="status">正在进入演武坪…</p></GameScreen>}>
      <Match mode={mode} onHome={() => setMode(null)} />
    </Suspense>
  ) : (
    <GameScreen home>
      <header className="game-title"><span>栖云观 · 两仪演武坪</span><h1>道法格斗</h1></header>
      <nav className="menu-actions" aria-label="选择对战方式">
        <PlaqueButton primary icon="solo" onClick={() => setMode('solo')}>电脑对战</PlaqueButton>
        <PlaqueButton icon="create" onClick={() => setMode('create')}>创建房间</PlaqueButton>
        <PlaqueButton icon="join" onClick={() => setMode('join')}>加入房间</PlaqueButton>
      </nav>
    </GameScreen>
  );
}
