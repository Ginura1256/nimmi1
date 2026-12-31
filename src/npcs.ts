import type { Player } from './types';

type Ctx = CanvasRenderingContext2D;
export type NpcKind = 'storyteller' | 'gardener' | 'fisher' | 'kid' | 'dog';

export interface Npc {
  kind: NpcKind;
  x: number;
  y: number;
  /** Button / prompt text */
  action: string;
  /** What they say while the boy is crying, and after he has cheered up */
  before: string[];
  after: string[];
  /** Points to stroll between; leave out to stay in place */
  path?: Array<{ x: number; y: number }>;
  speed: number;
  faceLeft: boolean;
  moving: boolean;
  walkTime: number;
  nextPoint: number;
  pause: number;
  speech: string | null;
  speechLeft: number;
  speechCount: number;
}

export const NPC_RADIUS = 11;
export const NPC_TALK_DIST = 58;
const SPEECH_SECONDS = 5;

type NpcSetup = Pick<Npc, 'kind' | 'x' | 'y' | 'action' | 'before' | 'after'> &
  Partial<Pick<Npc, 'path' | 'speed' | 'faceLeft'>>;

// Edit positions and lines here
const SETUPS: NpcSetup[] = [
  {
    kind: 'storyteller',
    x: 738,
    y: 362,
    faceLeft: true,
    action: 'Talk',
    before: [
      'Come, warm your hands. Every photo out there has a story, you know.',
      'Ginura is in the middle of the map… he misses those days so much.',
      'Read every note, dear. Memories are what will bring his smile back.',
    ],
    after: ['Did you hear that? Ginura is laughing again!', 'Some stories have the loveliest endings.'],
  },
  {
    kind: 'gardener',
    x: 720,
    y: 1010,
    path: [
      { x: 720, y: 1010 },
      { x: 800, y: 1030 },
      { x: 760, y: 970 },
    ],
    speed: 32,
    action: 'Talk',
    before: [
      'Flowers and memories both need a little care every day.',
      'Yellow frames still have a note to read. The green ones you have already found!',
    ],
    after: ['The flowers look brighter today. So does Ginura!', 'Go on, he has something for you.'],
  },
  {
    kind: 'fisher',
    x: 2112,
    y: 1266,
    action: 'Talk',
    before: [
      'Shhh… the fish are listening.',
      'I come here to remember. The sea never forgets anything.',
    ],
    after: ['Caught nothing all day, but I saw Ginura smile. Good enough for me!'],
  },
  {
    kind: 'kid',
    x: 1240,
    y: 1090,
    path: [
      { x: 1240, y: 1090 },
      { x: 1340, y: 1060 },
      { x: 1390, y: 1110 },
      { x: 1300, y: 1130 },
    ],
    speed: 62,
    action: 'Talk',
    before: [
      'I offered Ginura my balloon, but he is still crying…',
      'Did you look in the album? It shows what you have not found yet!',
    ],
    after: ['Yay! Ginura is smiling! Ginura is smiling!', 'He is holding a letter. Is it for YOU?'],
  },
  {
    kind: 'dog',
    x: 480,
    y: 1060,
    path: [
      { x: 480, y: 1060 },
      { x: 540, y: 1010 },
      { x: 530, y: 1110 },
      { x: 450, y: 1140 },
    ],
    speed: 54,
    action: 'Pet',
    before: ['Woof!', '*wags tail*', '*looks at Ginura and whimpers*'],
    after: ['Woof woof! ♥', '*spins in happy circles*'],
  },
];

export function createNpcs(): Npc[] {
  return SETUPS.map((setup) => ({
    speed: 0,
    faceLeft: false,
    ...setup,
    moving: false,
    walkTime: 0,
    nextPoint: 1,
    pause: 1,
    speech: null,
    speechLeft: 0,
    speechCount: 0,
  }));
}

export function talkToNpc(npc: Npc, player: Player, boyIsHappy: boolean): void {
  const lines = boyIsHappy ? npc.after : npc.before;
  npc.speech = lines[npc.speechCount % lines.length];
  npc.speechLeft = SPEECH_SECONDS;
  npc.speechCount++;
  // Seated and fishing characters keep facing the fire / the water
  if (npc.path) npc.faceLeft = player.x < npc.x;
}

export function updateNpc(
  npc: Npc,
  dt: number,
  player: Player,
  isBlockedAt: (x: number, y: number) => boolean
): void {
  if (npc.speech !== null) {
    npc.speechLeft -= dt;
    if (npc.speechLeft <= 0) npc.speech = null;
  }

  npc.moving = false;
  if (!npc.path || npc.speech !== null) return;
  // Stop for her instead of walking into her
  if (Math.hypot(player.x - npc.x, player.y - npc.y) < NPC_TALK_DIST) return;
  if (npc.pause > 0) {
    npc.pause -= dt;
    return;
  }

  const target = npc.path[npc.nextPoint];
  const dx = target.x - npc.x;
  const dy = target.y - npc.y;
  const dist = Math.hypot(dx, dy);
  const step = npc.speed * dt;
  if (dist <= step) {
    npc.x = target.x;
    npc.y = target.y;
    npc.nextPoint = (npc.nextPoint + 1) % npc.path.length;
    npc.pause = 1.8;
    return;
  }
  const nextX = npc.x + (dx / dist) * step;
  const nextY = npc.y + (dy / dist) * step;
  if (isBlockedAt(nextX, nextY)) {
    // Something is in the way: wait a moment, then head for another point
    npc.nextPoint = (npc.nextPoint + 1) % npc.path.length;
    npc.pause = 0.8;
    return;
  }
  npc.x = nextX;
  npc.y = nextY;
  npc.walkTime += dt;
  npc.moving = true;
  npc.faceLeft = dx < 0;
}

// ---------------------------------------------------------------- Drawing

function disc(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function box(ctx: Ctx, color: string, x: number, y: number, w: number, h: number, r = 2): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

interface Look {
  skin: string;
  hair: string;
  top: string;
  bottom: string;
  shoes: string;
  /** Angle of the front arm; lower values reach further forward */
  reach: number;
  sitting?: boolean;
}

const LOOKS: Record<Exclude<NpcKind, 'dog'>, Look> = {
  storyteller: { skin: '#e0b48e', hair: '#e8e6e1', top: '#7a4b5e', bottom: '#4b4038', shoes: '#2f2622', reach: -0.9, sitting: true },
  gardener: { skin: '#c98f66', hair: '#3a241b', top: '#e8b04b', bottom: '#4f7a52', shoes: '#6b422a', reach: -0.8 },
  fisher: { skin: '#d9a479', hair: '#5b4334', top: '#3f7f8c', bottom: '#39414f', shoes: '#2b2d35', reach: -1.2 },
  kid: { skin: '#f0c8a4', hair: '#8a4b2a', top: '#f0803c', bottom: '#3f5f94', shoes: '#f5f2eb', reach: -2.3 },
};

/** Draws a character facing right. */
function drawPerson(ctx: Ctx, npc: Npc, look: Look, time: number): void {
  const phase = npc.walkTime * 11;
  const bob = npc.moving ? Math.abs(Math.sin(phase)) * 2.6 : Math.sin(time * 2.2 + npc.x) * 0.7;
  const stride = npc.moving ? Math.sin(phase) * 3 : 0;
  const drop = look.sitting ? 5 : 0;
  const top = -25 - bob + drop;

  if (look.sitting) {
    // Log seat, with legs stretched towards the fire
    box(ctx, '#4e3322', -17, -8, 30, 11, 5);
    ctx.fillStyle = '#c79a6b';
    disc(ctx, 11, -2.5, 4.6);
    ctx.fillStyle = '#9c7048';
    disc(ctx, 11, -2.5, 2.2);
    box(ctx, look.bottom, -5, -12, 16, 6, 3);
    box(ctx, look.bottom, 7, -11, 5, 11);
    box(ctx, look.shoes, 6, -2, 9, 4);
  } else {
    box(ctx, look.bottom, -6, -13, 5.2, 12 + stride * 0.4, 1);
    box(ctx, look.bottom, 0.8, -13, 5.2, 12 - stride * 0.4, 1);
    box(ctx, look.shoes, -6.5, -2 + stride * 0.4, 7, 4, 1.5);
    box(ctx, look.shoes, 0.5, -2 - stride * 0.4, 7, 4, 1.5);
  }

  const arm = (x: number, angle: number) => {
    ctx.save();
    ctx.translate(x, top + 2);
    ctx.rotate(angle);
    box(ctx, look.top, -2.6, 0, 5.2, 9, 2.6);
    ctx.fillStyle = look.skin;
    disc(ctx, 0, 10, 2.6);
    ctx.restore();
  };
  arm(-7.5, 0.25 + stride * 0.12);
  box(ctx, look.top, -8.5, top, 17, 14, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(-7, top + 11, 14, 2);

  // Clothing details
  if (npc.kind === 'gardener') {
    box(ctx, '#f3ead7', -5, top + 3, 10, 14);
  } else if (npc.kind === 'storyteller') {
    box(ctx, '#c9a24f', -8, top - 1, 16, 4.5);
  } else if (npc.kind === 'kid') {
    ctx.fillStyle = '#ffe0a8';
    ctx.fillRect(-8.5, top + 5, 17, 2.6);
  } else {
    box(ctx, '#2f6470', -8.5, top, 5, 14);
    box(ctx, '#2f6470', 3.5, top, 5, 14);
  }
  arm(7.5, look.reach);

  // Head and hair
  const hy = top - 7.5;
  ctx.fillStyle = look.hair;
  if (npc.kind === 'gardener') box(ctx, look.hair, -10, hy - 4, 11, 19, 5);
  ctx.fillStyle = look.skin;
  disc(ctx, 0, hy, 8.6);
  ctx.fillStyle = look.hair;
  ctx.beginPath();
  ctx.arc(0, hy - 1.5, 9, Math.PI * 0.86, Math.PI * 1.97);
  ctx.fill();

  // Face
  ctx.fillStyle = 'rgba(229, 115, 138, 0.42)';
  disc(ctx, -2.5, hy + 3, 1.8);
  disc(ctx, 6, hy + 3, 1.8);
  ctx.fillStyle = '#18202a';
  const blink = (time + npc.x * 0.01) % 3.8 > 3.65;
  ctx.fillRect(-1.4, hy - (blink ? 0 : 1), 2, blink ? 1 : 2.6);
  ctx.fillRect(4, hy - (blink ? 0 : 1), 2, blink ? 1 : 2.6);
  ctx.strokeStyle = '#6b3b3b';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(2.2, hy + 3.2, 1.9, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Headwear, beard and whatever they are holding
  if (npc.kind === 'storyteller') {
    ctx.fillStyle = look.hair;
    ctx.beginPath();
    ctx.moveTo(-6, hy + 4);
    ctx.quadraticCurveTo(2, hy + 7, 8, hy + 4);
    ctx.quadraticCurveTo(7, hy + 15, 2, hy + 16);
    ctx.quadraticCurveTo(-5, hy + 13, -6, hy + 4);
    ctx.fill();
    box(ctx, '#f5f2eb', 14, top + 6, 6, 6, 1.5);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.25 + 0.15 * Math.sin(time * 3)})`;
    disc(ctx, 17 + Math.sin(time * 2), top + 1, 2.2);
  } else if (npc.kind === 'gardener' || npc.kind === 'fisher') {
    const straw = npc.kind === 'gardener' ? '#ecd9a4' : '#c9ae74';
    ctx.fillStyle = straw;
    ctx.beginPath();
    ctx.ellipse(0, hy - 5, 15, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, hy - 6, 8, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = npc.kind === 'gardener' ? '#d8627f' : '#5a4632';
    ctx.fillRect(-8, hy - 8, 16, 2.6);
  }

  if (npc.kind === 'gardener') {
    // Watering can, pouring whenever she stops
    const cy = top + 10;
    box(ctx, '#7fa8b8', 13, cy, 10, 8);
    ctx.strokeStyle = '#6a93a3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(23, cy + 5);
    ctx.lineTo(30, cy);
    ctx.stroke();
    if (!npc.moving) {
      ctx.fillStyle = 'rgba(160, 220, 250, 0.85)';
      for (let i = 0; i < 5; i++) {
        const t = (time * 1.4 + i * 0.2) % 1;
        disc(ctx, 31 + t * 5 + (i % 2) * 2, cy + 1 + t * t * 15, 1.2);
      }
    }
  } else if (npc.kind === 'fisher') {
    ctx.strokeStyle = '#7a5434';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(13, top + 9);
    ctx.quadraticCurveTo(34, top - 12, 52, top - 16);
    ctx.stroke();
    const floatY = 14 + Math.sin(time * 2.4) * 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(52, top - 16);
    ctx.quadraticCurveTo(56, -8, 57, floatY);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(57, floatY + 2, 7 + Math.sin(time * 2.4) * 2, 2.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e4574f';
    disc(ctx, 57, floatY, 2.6);
  } else if (npc.kind === 'kid') {
    const bx = 17 + Math.sin(time * 1.5) * 3 - (npc.moving ? 6 : 0);
    const by = top - 42 + Math.sin(time * 2) * 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(14.5, top - 5);
    ctx.quadraticCurveTo(11, top - 18, bx, by + 13);
    ctx.stroke();
    ctx.fillStyle = '#e8506e';
    ctx.beginPath();
    ctx.ellipse(bx, by, 10, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(bx - 3.5, by - 4.5, 2.4, 4, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Draws the dog facing right. */
function drawDog(ctx: Ctx, npc: Npc, time: number): void {
  const phase = npc.walkTime * 14;
  const bob = npc.moving ? Math.abs(Math.sin(phase)) * 2 : 0;
  const stride = npc.moving ? Math.sin(phase) * 3 : 0;
  const wag = Math.sin(time * (npc.speech ? 20 : 9)) * 4;

  ctx.strokeStyle = '#c98a4b';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, -13 - bob);
  ctx.quadraticCurveTo(-18, -17 - bob, -17 + wag * 0.5, -24 - bob);
  ctx.stroke();

  for (const [x, s] of [[-9, stride], [-4, -stride], [5, -stride], [9, stride]]) {
    box(ctx, '#b87a3f', x - 1.8 + s * 0.6, -8, 3.8, 9, 1.6);
  }
  box(ctx, '#d99a58', -13, -18 - bob, 26, 12, 6);
  box(ctx, '#fbeed9', 4, -15 - bob, 8, 9, 4);

  const hy = -23 - bob;
  ctx.fillStyle = '#d99a58';
  disc(ctx, 12, hy, 7.6);
  box(ctx, '#fbeed9', 13, hy - 0.5, 9, 6, 3);
  ctx.fillStyle = '#2b1d17';
  disc(ctx, 21, hy + 0.6, 1.7);
  disc(ctx, 14, hy - 2, 1.3);
  box(ctx, '#9c6230', 5, hy - 6, 5, 11, 2.5);
  box(ctx, '#d8475f', 6, hy + 6, 9, 2.6, 1.3);
  if (!npc.moving) box(ctx, '#f0808f', 16, hy + 4.5, 3, 4, 1.5);
}

export function drawNpc(ctx: Ctx, npc: Npc, time: number): void {
  ctx.save();
  ctx.translate(npc.x, npc.y);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (npc.faceLeft) ctx.scale(-1, 1);
  if (npc.kind === 'kid') ctx.scale(0.82, 0.82);
  if (npc.kind === 'dog') drawDog(ctx, npc, time);
  else drawPerson(ctx, npc, LOOKS[npc.kind], time);
  ctx.restore();
}

/** Speech bubble above an NPC, kept inside the visible area [minX, maxX]. */
export function drawNpcSpeech(ctx: Ctx, npc: Npc, minX: number, maxX: number): void {
  if (npc.speech === null) return;
  const lineHeight = 17;
  const maxText = 200;

  ctx.save();
  ctx.font = '600 13px "Inter", "Segoe UI", system-ui, sans-serif';
  const lines: string[] = [];
  for (const word of npc.speech.split(' ')) {
    const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && ctx.measureText(joined).width <= maxText) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 24;
  const h = lines.length * lineHeight + 14;
  const tip = npc.y - (npc.kind === 'dog' ? 38 : npc.kind === 'kid' ? 78 : 54);
  const left = Math.max(minX + 8, Math.min(maxX - w - 8, npc.x - w / 2));
  const top = tip - 8 - h;

  ctx.globalAlpha = Math.min(1, npc.speechLeft * 3);
  ctx.fillStyle = '#fffaf6';
  ctx.beginPath();
  ctx.roundRect(left, top, w, h, 11);
  ctx.moveTo(npc.x + 7, top + h - 1);
  ctx.lineTo(npc.x, tip);
  ctx.lineTo(npc.x - 7, top + h - 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3b2830';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, i) => ctx.fillText(line, left + w / 2, top + 7 + lineHeight * (i + 0.5)));
  ctx.restore();
}
