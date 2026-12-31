export type ZoneId = 'meadow' | 'lakeside' | 'pinewood' | 'overlook';

export interface Zone {
  id: ZoneId;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  groundColor: string;
  accentColor: string;
}

export type PropKind =
  | 'tree'
  | 'pine'
  | 'rock'
  | 'bench'
  | 'lantern'
  | 'flower'
  | 'reed'
  | 'campfire'
  | 'cabin'
  | 'signpost';

export interface WorldProp {
  kind: PropKind;
  x: number;
  y: number;
  scale?: number;
  collides?: boolean;
  colliderRadius?: number;
  label?: string;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PhotoMemory {
  id: string;
  title: string;
  caption: string;
  date: string;
  zoneId: ZoneId;
  zoneName: string;
  x: number;
  y: number;
  imageUrl: string;
  mediaType?: 'image' | 'video';
  discovered: boolean;
}

export type Facing = 'down' | 'up' | 'left' | 'right';

/** Body language while kissing and dancing */
export interface Pose {
  /** Tilt in radians */
  lean: number;
  hop: number;
  /** 1 = facing us, -1 = facing away, in between = mid-twirl */
  turn: number;
  /** How far both arms are raised, in radians */
  arms: number;
  /** Sideways shift of the eyes */
  look: number;
  eyesClosed: boolean;
}

export interface Player {
  /** Side on which she holds his hand: 1 = right, -1 = left, 0 = not holding */
  handSide?: -1 | 0 | 1;
  pose?: Pose | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  radius: number;
  facing: Facing;
  walkTime: number;
  targetPoint: { x: number; y: number } | null;
}

// crying: memories still unread · waiting: standing and smiling until she arrives
// giving: handing the letter over · done: letter delivered (can be re-read)
export type BoyState = 'crying' | 'waiting' | 'giving' | 'done';

export interface Boy {
  handSide?: -1 | 0 | 1;
  facing?: Facing;
  moving?: boolean;
  walkTime?: number;
  pose?: Pose | null;
  x: number;
  y: number;
  radius: number;
  state: BoyState;
  /** 0 → 1 progress of the letter hand-over */
  giveProgress: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
}
