import type { Boy, Player } from './types';

// The kiss and dance after the letter. It loops until the player moves.
const APPROACH_SECONDS = 0.7;
const KISS_SECONDS = 2.6;
const DANCE_SECONDS = 7.5;
const KISS_GAP = 12;

export interface Celebration {
  time: number;
  /** Which side of the boy she stands on: 1 = right, -1 = left */
  side: 1 | -1;
  startX: number;
  startY: number;
  /** Middle point between the two */
  x: number;
  y: number;
  /** 0 → 1 while kissing, 0 while dancing */
  kiss: number;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

export function startCelebration(player: Player, boy: Boy): Celebration {
  return {
    time: 0,
    side: player.x < boy.x ? -1 : 1,
    startX: player.x,
    startY: player.y,
    x: boy.x,
    y: boy.y,
    kiss: 0,
  };
}

export function updateCelebration(c: Celebration, dt: number, player: Player, boy: Boy): void {
  c.time += dt;
  player.vx = 0;
  player.vy = 0;
  player.targetPoint = null;

  // She steps in close
  if (c.time < APPROACH_SECONDS) {
    const t = smooth(c.time / APPROACH_SECONDS);
    player.x = c.startX + (c.x + c.side * KISS_GAP - c.startX) * t;
    player.y = c.startY + (c.y - c.startY) * t;
    boy.x = c.x - c.side * KISS_GAP * t;
    player.facing = c.side === 1 ? 'left' : 'right';
    boy.pose = { lean: 0, hop: 0, turn: 1, arms: 0, look: c.side * 2.4 * t, eyesClosed: false };
    return;
  }

  const t = (c.time - APPROACH_SECONDS) % (KISS_SECONDS + DANCE_SECONDS);
  if (t < KISS_SECONDS) {
    const u = t / KISS_SECONDS;
    c.kiss = smooth(Math.min(1, u / 0.25, (1 - u) / 0.2));
    player.x = c.x + c.side * KISS_GAP;
    boy.x = c.x - c.side * KISS_GAP;
    player.y = boy.y = c.y;
    player.facing = c.side === 1 ? 'left' : 'right';
    const eyesClosed = c.kiss > 0.6;
    const lean = 0.17 * c.kiss;
    player.pose = { lean: -c.side * lean, hop: 0, turn: 1, arms: 0.5 * c.kiss, look: 0, eyesClosed };
    boy.pose = { lean: c.side * lean, hop: 0, turn: 1, arms: 0.5 * c.kiss, look: c.side * 2.4, eyesClosed };
    return;
  }

  // Dance: circle once around each other, with a twirl for her in the middle
  c.kiss = 0;
  const u = (t - KISS_SECONDS) / DANCE_SECONDS;
  const ease = Math.min(1, u / 0.08, (1 - u) / 0.08);
  const orbit = smooth(u) * Math.PI * 2;
  const gap = KISS_GAP + 6 * Math.sin(u * Math.PI);
  const ox = Math.cos(orbit) * gap * c.side;
  const oy = Math.sin(orbit) * gap * 0.55;
  player.x = c.x + ox;
  player.y = c.y + oy;
  boy.x = c.x - ox;
  boy.y = c.y - oy;

  const beat = t * 5.6;
  const hop = Math.abs(Math.sin(beat)) * 3.6 * ease;
  const lean = Math.sin(beat) * 0.13 * ease;
  const arms = (1.7 + Math.sin(beat * 2) * 0.35) * ease;
  const twirl = Math.max(0, Math.min(1, (u - 0.36) / 0.28));
  const turn = Math.cos(smooth(twirl) * Math.PI * 4);
  player.facing = turn < 0 ? 'up' : ox > 0 ? 'left' : 'right';
  player.pose = { lean, hop, turn, arms, look: 0, eyesClosed: false };
  boy.pose = { lean: -lean, hop, turn: 1, arms, look: Math.sign(ox) * 2.4, eyesClosed: false };
}
