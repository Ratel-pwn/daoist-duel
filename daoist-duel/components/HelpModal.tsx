
import React from 'react';
import { ElementType, SKILLS, Gesture, Skill } from '../types';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const HandDiagram: React.FC<{ type: ElementType }> = ({ type }) => {
  const getColor = (t: ElementType) => {
    switch (t) {
        case ElementType.FLAME: return '#e74c3c';
        case ElementType.THUNDER: return '#f1c40f';
        case ElementType.MOON: return '#9b59b6';
        case ElementType.WIND: return '#2ecc71';
        case ElementType.EARTH: return '#e67e22';
        default: return '#ffffff';
    }
  };
  const color = getColor(type);
  
  if (type === ElementType.FLAME) {
    return (
      <svg width="60" height="60" viewBox="0 0 100 100">
        <path d="M 20 80 L 50 20 L 80 80 Z" fill="none" stroke={color} strokeWidth="6" strokeLinejoin="round" />
        <circle cx="50" cy="50" r="12" fill={color} className="animate-pulse" />
      </svg>
    );
  }
  if (type === ElementType.THUNDER) {
    return (
      <svg width="60" height="60" viewBox="0 0 100 100">
        <rect x="20" y="40" width="30" height="30" rx="5" fill="none" stroke={color} strokeWidth="4" />
        <path d="M 60 80 L 80 20" stroke={color} strokeWidth="6" strokeLinecap="round" />
        <path d="M 70 80 L 90 20" stroke={color} strokeWidth="6" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === ElementType.MOON) {
    return (
      <svg width="60" height="60" viewBox="0 0 100 100">
         <path d="M 40 80 L 40 20 Q 50 10 60 20 L 60 80" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" />
         <line x1="40" y1="50" x2="60" y2="50" stroke={color} strokeWidth="4" />
      </svg>
    );
  }
  if (type === ElementType.WIND) {
    return (
      <svg width="60" height="60" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="30" fill="none" stroke={color} strokeWidth="4" />
        <line x1="50" y1="50" x2="50" y2="20" stroke={color} strokeWidth="4" />
        <line x1="50" y1="50" x2="80" y2="50" stroke={color} strokeWidth="4" />
        <line x1="50" y1="50" x2="50" y2="80" stroke={color} strokeWidth="4" />
        <line x1="50" y1="50" x2="20" y2="50" stroke={color} strokeWidth="4" />
      </svg>
    );
  }
  if (type === ElementType.EARTH) {
    return (
      <svg width="60" height="60" viewBox="0 0 100 100">
         <rect x="30" y="30" width="40" height="40" rx="8" fill={color} opacity="0.8" />
         <path d="M 30 50 L 70 50" stroke="black" strokeWidth="3" />
      </svg>
    );
  }
  return null;
};

const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const isTwoHanded = (s: Skill) => {
    const twoHanded = [Gesture.HANDS_PRAYER, Gesture.TRIANGLE, Gesture.FIST_SWORD];
    return twoHanded.includes(s.startGesture) || twoHanded.includes(s.releaseGesture);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-in fade-in duration-300">
      <div className="relative w-full max-w-5xl bg-paper-white text-ink-black rounded-lg shadow-2xl overflow-hidden border-y-8 border-gray-800">
        
        <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: `url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI1MCIgaGVpZ2h0PSI1MCI+CjxyZWN0IHdpZHRoPSI1MCIgaGVpZ2h0PSI1MCIgZmlsbD0iI2ZmZiIvPgo8Y2lyY2xlIGN4PSIyNSIgY3k9IjI1IiByPSIyIiBmaWxsPSIjMDAwIiBvcGFjaXR5PSIwLjEiLz4KPC9zdmc+')` }}></div>

        <div className="relative bg-ink-black py-6 text-center border-b-4 border-slayer-red">
            <h2 className="text-4xl md:text-5xl font-display text-white tracking-widest drop-shadow-md">
              HIDDEN TECHNIQUES
            </h2>
            <div className="text-slayer-red font-serif mt-2 tracking-[0.5em] uppercase text-sm">Breath Mastery Scroll</div>
        </div>

        <div className="p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-h-[60vh] overflow-y-auto custom-scrollbar bg-[#f5f5f0]">
          {SKILLS.filter(s => s.element !== ElementType.NONE).map(skill => (
            <div key={skill.id} className="relative border-2 border-gray-300 p-4 bg-white shadow-sm hover:shadow-xl hover:border-black transition-all group">
              <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-black"></div>
              <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-black"></div>
              <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-black"></div>
              <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-black"></div>

              <div className="flex items-center justify-between mb-3 border-b border-gray-200 pb-2">
                 <h3 className="font-bold text-lg font-serif">{skill.name}</h3>
                 <span className="text-2xl">{skill.icon}</span>
              </div>
              
              <p className="text-xs text-gray-500 font-serif italic mb-4">{skill.japaneseName}</p>

              <div className="flex justify-center mb-4 p-4 bg-gray-50 border border-gray-100 rounded-full w-24 h-24 mx-auto items-center">
                 <HandDiagram type={skill.element} />
              </div>

              <div className="text-sm font-sans bg-black text-white p-2 text-center mb-2 font-bold tracking-wide">
                {isTwoHanded(skill) ? "SECRET ART (2 HANDS)" : "FORM (1 HAND)"}
              </div>
              <p className="text-sm text-gray-800 leading-snug text-center font-serif">
                {skill.description}
              </p>
            </div>
          ))}
        </div>

        <div className="bg-ink-black p-4 text-center border-t-4 border-slayer-red">
          <button 
            onClick={onClose}
            className="px-10 py-3 bg-slayer-red text-white font-display text-2xl hover:bg-red-700 transition-colors shadow-lg border-2 border-white/20"
          >
            SEAL SCROLL
          </button>
        </div>
      </div>
    </div>
  );
};

export default HelpModal;
