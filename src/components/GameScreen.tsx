import React from 'react';
import './GameScreen.css';

export type Mode = 'solo' | 'create' | 'join';

export function GameScreen({children, home, result}: {
  children: React.ReactNode; home?: boolean; result?: boolean;
}) {
  return <section className={'game-screen ' + (home ? 'home-screen' : result ? 'result-screen' : 'room-screen')}>
    <div className="ink-panel">{children}</div>
  </section>;
}

const marks = {
  solo: <><path d="m4 3 3 1 12 13-2 2L4 6zM3 20l3-3m-2-3 6 6M13 9l5-5 3-1-1 3-5 5M14 17l4-4m0 5 3 3"/></>,
  create: <><circle cx="12" cy="8" r="3"/><path d="M6 20v-2a6 6 0 0 1 12 0v2zM4 11a3 3 0 1 1 2-5m-4 13v-2a5 5 0 0 1 3-4m15-2a3 3 0 1 0-2-5m4 13v-2a5 5 0 0 0-3-4"/></>,
  join: <><path d="M11 3h9v18h-9M2 12h13m-5-5 5 5-5 5"/></>,
};

export function PlaqueButton({primary, icon, children, ...props}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  primary?: boolean; icon?: Mode;
}) {
  return <button type="button" {...props} className={'plaque-button' + (primary ? ' primary' : '')}>
    {icon && <svg aria-hidden="true" viewBox="0 0 24 24">{marks[icon]}</svg>}
    <span>{children}</span>
  </button>;
}

export function ResultScreen({won, scores, waiting, disabled, onRematch, onHome}: {
  won: boolean; scores: [string,number][]; waiting: boolean; disabled: boolean;
  onRematch: () => void; onHome: () => void;
}) {
  return <GameScreen result>
    <header className="result-title"><span className="panel-caption">对局结算</span>
      <h1 className={won ? '' : 'loss'}>{won ? '胜利' : '落败'}</h1>
      <i className="duel-seal" aria-hidden="true">☷</i>
    </header>
    <dl className="final-scores" aria-label="最终生命值">
      {scores.map(([name,hp]) => <div key={name}><dt>{name}</dt><dd>{hp} <small>/ 100</small></dd></div>)}
    </dl>
    <div className="menu-actions">
      <PlaqueButton primary disabled={disabled || waiting} onClick={onRematch}>
        {waiting ? '等待对手再战' : disabled ? '等待摄像头就绪' : '再战一局'}
      </PlaqueButton>
      <PlaqueButton onClick={onHome}>返回主界面</PlaqueButton>
    </div>
  </GameScreen>;
}
