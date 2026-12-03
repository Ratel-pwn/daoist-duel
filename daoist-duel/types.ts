
export enum Gesture {
  NONE = 'NONE',
  HANDS_PRAYER = 'hands_prayer',       // Moon Release, Flame Start
  TRIANGLE = 'triangle_window',        // Flame Release
  FIST = 'fist',                       // Thunder Start, Wind Start, Earth Start
  SWORD = 'sword_fingers',             // Thunder Flash Release, Thunder God Start
  FIST_SWORD = 'fist_plus_sword',      // Thunder God Release
  PALM = 'palm',                       // Wind Release, Moon Start, Stone Start
}

export enum ElementType {
  FLAME = 'flame',
  THUNDER = 'thunder',
  MOON = 'moon',
  WIND = 'wind',
  EARTH = 'earth',     // Retained for consistency, though not in YAML generic list, mapped to Stone
  NONE = 'none'
}

export interface SkillPhase {
  name: 'start' | 'release';
  gesture: Gesture;
  minDuration: number;
}

export interface SkillEffect {
  type: 'damage' | 'dot' | 'confuse' | 'wind_wall';
  value?: number;
  damageType?: 'magic' | 'physical';
  duration?: number;
  tags?: string[];
}

export interface Skill {
  id: string;
  name: string;
  element: ElementType;
  japaneseName: string;
  description: string;
  
  // Cast Sequence
  startGesture: Gesture;
  releaseGesture: Gesture;
  chargeTime: number; // Seconds
  
  // Visuals
  color: string;
  icon: string;

  // Mechanics
  effects: SkillEffect[];
}

export const SKILLS: Skill[] = [
  {
    id: 'flame_purgatory',
    name: "Purgatory",
    japaneseName: "Rengoku",
    element: ElementType.FLAME,
    description: "Start: Prayer (2s) -> Release: Triangle",
    startGesture: Gesture.HANDS_PRAYER,
    releaseGesture: Gesture.TRIANGLE,
    chargeTime: 2.0,
    color: "#e74c3c",
    icon: "🔥",
    effects: [
      { type: 'damage', value: 1400, damageType: 'magic' },
      { type: 'dot', value: 200, duration: 3.0 }
    ]
  },
  {
    id: 'thunder_flash',
    name: "Flash",
    japaneseName: "Hekireki Issen",
    element: ElementType.THUNDER,
    description: "Start: Fist (0.5s) -> Release: Sword Finger",
    startGesture: Gesture.FIST,
    releaseGesture: Gesture.SWORD,
    chargeTime: 0.5,
    color: "#f1c40f",
    icon: "⚡",
    effects: [
      { type: 'damage', value: 900, damageType: 'magic' }
    ]
  },
  {
    id: 'thunder_god_speed',
    name: "God Speed",
    japaneseName: "Shinsoku",
    element: ElementType.THUNDER,
    description: "Start: Fist (2s) -> Release: Fist + Sword",
    startGesture: Gesture.FIST, // Shared start with Flash, but release is different
    releaseGesture: Gesture.FIST_SWORD,
    chargeTime: 2.0,
    color: "#fff700",
    icon: "🌩️",
    effects: [
      { type: 'damage', value: 1200, damageType: 'magic' }
    ]
  },
  {
    id: 'moon_catastrophe',
    name: "Catastrophe",
    japaneseName: "Gekka",
    element: ElementType.MOON,
    description: "Start: Palm (1.5s) -> Release: Prayer",
    startGesture: Gesture.PALM,
    releaseGesture: Gesture.HANDS_PRAYER,
    chargeTime: 1.5,
    color: "#9b59b6",
    icon: "🌙",
    effects: [
      { type: 'confuse', value: 600 }
    ]
  },
  {
    id: 'wind_typhon',
    name: "Typhon",
    japaneseName: "Iddaten",
    element: ElementType.WIND,
    description: "Start: Fist (1.25s) -> Release: Palm",
    startGesture: Gesture.FIST,
    releaseGesture: Gesture.PALM,
    chargeTime: 1.25,
    color: "#2ecc71",
    icon: "🌪️",
    effects: [
      { type: 'damage', value: 500, damageType: 'physical' },
      { type: 'wind_wall' }
    ]
  },
  {
    id: 'stone_arcs',
    name: "Stone Arcs",
    japaneseName: "Iwa no Kokyu",
    element: ElementType.EARTH,
    description: "Start: Palm (1.0s) -> Release: Fist",
    startGesture: Gesture.PALM,
    releaseGesture: Gesture.FIST,
    chargeTime: 1.0,
    color: "#e67e22",
    icon: "🪨",
    effects: [
      { type: 'damage', value: 1000, damageType: 'physical' }
    ]
  }
];

export interface CombatLog {
  id: string;
  text: string;
  type: 'info' | 'damage' | 'error' | 'cast';
  timestamp: number;
}
