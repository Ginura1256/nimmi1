import type { Boy, Player } from './types';

// Once the letter has been read, Ginura walks beside her hand in hand.
const HAND_GAP = 26;
const TUCKED_GAP = 9;

/** Where he walks relative to her: 0 = on her right, PI = on her left */
let angle = 0;
let gap = HAND_GAP;

/** Call when they start walking, so he eases into place from wherever he stands. */
export function joinHands(player: Player, boy: Boy): void {
  angle = boy.x >= player.x ? 0 : Math.PI;
  gap = Math.min(HAND_GAP, Math.abs(boy.x - player.x));
}

export function updateCompanion(
  boy: Boy,
  player: Player,
  dt: number,
  isFree: (x: number, y: number) => boolean
): void {
  const moving = Math.hypot(player.vx, player.vy) > 5;

  // He keeps to his side, but walks just behind her when she goes left or right
  let side = Math.cos(angle) >= 0 ? 1 : -1;
  if (moving && player.facing === 'right') side = -1;
  if (moving && player.facing === 'left') side = 1;

  // Something in the way: take the other side, or tuck in close behind her
  const fits = (s: number) => isFree(player.x + s * HAND_GAP, player.y);
  let targetGap = HAND_GAP;
  if (!fits(side)) {
    if (fits(-side)) side = -side;
    else targetGap = TUCKED_GAP;
  }

  const ease = 1 - Math.exp(-9 * dt);
  angle += ((side === 1 ? 0 : Math.PI) - angle) * ease;
  gap += (targetGap - gap) * ease;

  // Changing sides takes him around behind her
  boy.x = player.x + Math.cos(angle) * gap;
  boy.y = player.y - Math.sin(angle) * 9 - (HAND_GAP - gap) * 0.25;
  boy.facing = player.facing;
  boy.moving = moving;
  boy.walkTime = player.walkTime;

  const holding = Math.abs(Math.cos(angle)) > 0.85 && gap > HAND_GAP - 5;
  player.handSide = holding ? (Math.cos(angle) > 0 ? 1 : -1) : 0;
  boy.handSide = holding ? (Math.cos(angle) > 0 ? -1 : 1) : 0;
}
