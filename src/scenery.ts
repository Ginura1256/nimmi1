// Artwork for trees, pines, benches and campfires. Each function draws around (0, 0),
// the point where the object touches the ground.
import type { ForestPlant } from './world';

type Ctx = CanvasRenderingContext2D;

function disc(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function groundShadow(ctx: Ctx, x: number, y: number, rx: number, ry: number): void {
  ctx.fillStyle = 'rgba(8, 18, 12, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

interface Foliage {
  dark: string;
  mid: string;
  light: string;
  glint: string;
  dots?: string;
}

const FOREST_FOLIAGE = {
  oak: { dark: '#17381f', mid: '#25552d', light: '#38733c', glint: '#5b9a50' },
  elm: { dark: '#1d4023', mid: '#306331', light: '#4a8540', glint: '#79ad55' },
  blossom: { dark: '#7d4259', mid: '#b36480', light: '#d88ca5', glint: '#f5c6d3', dots: '#fff0f4' },
} satisfies Record<string, Foliage>;

const FOLIAGE: Foliage[] = [
  { dark: '#234a2c', mid: '#34703f', light: '#4d9355', glint: '#7dbb6c' },
  { dark: '#8a4a63', mid: '#c06f8c', light: '#e39ab1', glint: '#fbd3dd', dots: '#fff0f4' },
  { dark: '#2b5230', mid: '#417a40', light: '#5f9d4e', glint: '#93c764', dots: '#e4574f' },
];

// Leaf clumps as [x, y, radius], back to front
const CLUMPS: Array<[number, number, number]> = [
  [-24, -42, 17],
  [24, -42, 17],
  [0, -38, 20],
  [-17, -58, 18],
  [17, -58, 18],
  [0, -70, 17],
  [0, -54, 20],
];

const LEAF_DOTS: Array<[number, number]> = [
  [-26, -40], [-13, -34], [4, -30], [20, -38], [29, -46], [-18, -60], [-4, -50], [11, -56], [22, -64], [-6, -74], [7, -76],
];

export function drawTree(
  ctx: Ctx,
  s: number,
  time: number,
  x: number,
  y: number,
  leaves: Foliage = FOLIAGE[Math.round(x + y) % FOLIAGE.length]
): void {
  const sway = Math.sin(time * 1.1 + x * 0.02) * 1.6;

  ctx.save();
  ctx.scale(s, s);
  groundShadow(ctx, 5, 5, 35, 13);

  // Trunk flaring into roots, with two branches
  ctx.fillStyle = '#4e3523';
  ctx.beginPath();
  ctx.moveTo(-6, -34);
  ctx.quadraticCurveTo(-5, -8, -15, 5);
  ctx.quadraticCurveTo(-5, 2, 0, 6);
  ctx.quadraticCurveTo(6, 2, 15, 5);
  ctx.quadraticCurveTo(5, -8, 6, -34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#74523a';
  ctx.beginPath();
  ctx.moveTo(-5, -34);
  ctx.quadraticCurveTo(-4, -8, -11, 3);
  ctx.quadraticCurveTo(-2, -4, 0, -34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(38, 24, 14, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(2, -26);
  ctx.quadraticCurveTo(1, -14, 5, -4);
  ctx.moveTo(-2, -20);
  ctx.quadraticCurveTo(-2, -10, -6, -2);
  ctx.stroke();

  // Canopy: dark rim, body, then sunlit upper-left faces
  const lift = (cy: number) => sway * (-cy / 60);
  ctx.fillStyle = leaves.dark;
  for (const [cx, cy, r] of CLUMPS) disc(ctx, cx + lift(cy), cy + 3, r + 1.5);
  ctx.fillStyle = leaves.mid;
  for (const [cx, cy, r] of CLUMPS) disc(ctx, cx + lift(cy) - 1.5, cy - 1.5, r - 1.5);
  ctx.fillStyle = leaves.light;
  for (const [cx, cy, r] of CLUMPS) disc(ctx, cx + lift(cy) - 4, cy - 5, r * 0.58);

  // Leafy texture
  ctx.strokeStyle = leaves.glint;
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [dx, dy] of LEAF_DOTS) {
    const lx = dx + lift(dy) - 3;
    ctx.moveTo(lx - 3, dy + 1);
    ctx.quadraticCurveTo(lx, dy - 3, lx + 3, dy);
  }
  ctx.stroke();

  // Blossoms or fruit
  if (leaves.dots) {
    ctx.fillStyle = leaves.dots;
    for (const [dx, dy] of LEAF_DOTS) disc(ctx, dx * 0.9 + lift(dy) + 3, dy + 5, 2.3);
  }
  ctx.restore();
}

// Pine tiers as [baseY, halfWidth, height], bottom to top
const TIERS: Array<[number, number, number]> = [
  [-10, 31, 34],
  [-28, 26, 32],
  [-46, 20, 29],
  [-63, 14, 25],
];
const PINE_SHADES: Array<[string, string]> = [
  ['#17352a', '#22493a'],
  ['#1b3f30', '#2a5843'],
  ['#214a38', '#33684e'],
  ['#28573f', '#3f7a59'],
];

export function drawPine(ctx: Ctx, s: number, time: number, x: number): void {
  const sway = Math.sin(time * 0.9 + x * 0.03) * 1.5;

  ctx.save();
  ctx.scale(s, s);
  groundShadow(ctx, 4, 5, 29, 11);

  ctx.fillStyle = '#432c1d';
  ctx.beginPath();
  ctx.moveTo(-5, -18);
  ctx.lineTo(-8, 4);
  ctx.quadraticCurveTo(0, 7, 8, 4);
  ctx.lineTo(5, -18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#664732';
  ctx.fillRect(-4, -18, 3, 21);

  TIERS.forEach(([base, w, h], i) => {
    const off = (sway * (i + 1)) / TIERS.length;
    const tipX = off * 1.3;
    const tipY = base - h;

    // Drooping boughs with a jagged needle hem
    ctx.fillStyle = PINE_SHADES[i][0];
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(w * 0.35 + off, base - h * 0.4, w + off, base);
    const teeth = 6;
    for (let k = 0; k < teeth; k++) {
      const from = w - (k * 2 * w) / teeth;
      const step = (2 * w) / teeth;
      ctx.lineTo(from - step * 0.5 + off, base + 6 - Math.abs(from - step / 2) * 0.12);
      ctx.lineTo(from - step + off, base);
    }
    ctx.quadraticCurveTo(-w * 0.35 + off, base - h * 0.4, tipX, tipY);
    ctx.fill();

    // Sunlit left side
    ctx.fillStyle = PINE_SHADES[i][1];
    ctx.beginPath();
    ctx.moveTo(tipX, tipY + 1);
    ctx.quadraticCurveTo(-w * 0.35 + off, base - h * 0.4, -w + 3 + off, base - 0.5);
    ctx.lineTo(-w * 0.62 + off, base + 1.5);
    ctx.lineTo(-w * 0.4 + off, base - 3);
    ctx.quadraticCurveTo(-w * 0.08 + off, base - h * 0.45, tipX, tipY + 1);
    ctx.fill();

    // Needle strokes
    ctx.strokeStyle = 'rgba(140, 196, 150, 0.3)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (const k of [-0.45, -0.1, 0.3]) {
      ctx.moveTo(k * w + off, base - h * 0.28);
      ctx.lineTo(k * w * 1.25 + off, base - h * 0.1);
    }
    ctx.stroke();
  });
  ctx.restore();
}

function drawBush(ctx: Ctx): void {
  const lobes: Array<[number, number, number]> = [
    [-13, -6, 9],
    [13, -6, 9],
    [-6, -13, 10],
    [7, -13, 10],
    [0, -6, 11],
  ];
  groundShadow(ctx, 2, 2, 23, 7);
  ctx.fillStyle = '#1f4727';
  for (const [x, y, r] of lobes) disc(ctx, x, y + 1.5, r + 1.2);
  ctx.fillStyle = '#356b38';
  for (const [x, y, r] of lobes) disc(ctx, x - 1, y - 1, r - 1);
  ctx.fillStyle = '#558f48';
  for (const [x, y, r] of lobes) disc(ctx, x - 3, y - 3.5, r * 0.5);
}

const SPRITE = { width: 120, height: 134, originX: 60, originY: 116, resolution: 2 };

/**
 * Draws a forest plant from a pre-rendered sprite. The wall holds hundreds of plants, so
 * drawing each one from shapes every frame would be slow.
 */
export class ForestSprites {
  private readonly sprites: Record<ForestPlant['kind'], HTMLCanvasElement> = {
    oak: this.make((c) => drawTree(c, 1, 0, 0, 0, FOREST_FOLIAGE.oak)),
    elm: this.make((c) => drawTree(c, 1, 0, 0, 0, FOREST_FOLIAGE.elm)),
    blossom: this.make((c) => drawTree(c, 1, 0, 0, 0, FOREST_FOLIAGE.blossom)),
    pine: this.make((c) => drawPine(c, 1.08, 0, 0)),
    bush: this.make(drawBush),
  };

  private make(draw: (ctx: Ctx) => void): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = SPRITE.width * SPRITE.resolution;
    canvas.height = SPRITE.height * SPRITE.resolution;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(SPRITE.resolution, SPRITE.resolution);
    ctx.translate(SPRITE.originX, SPRITE.originY);
    draw(ctx);
    return canvas;
  }

  draw(ctx: Ctx, plant: ForestPlant): void {
    const s = plant.scale;
    ctx.drawImage(
      this.sprites[plant.kind],
      plant.x - SPRITE.originX * s,
      plant.y - SPRITE.originY * s,
      SPRITE.width * s,
      SPRITE.height * s
    );
  }
}

export function drawBench(ctx: Ctx): void {
  groundShadow(ctx, 2, 3, 33, 7);

  const plank = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 1.6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 226, 180, 0.28)';
    ctx.fillRect(x + 1.5, y + 0.6, w - 3, 1);
  };

  // Rear posts and backrest slats
  ctx.fillStyle = '#23262f';
  ctx.fillRect(-23, -36, 3.5, 30);
  ctx.fillRect(19.5, -36, 3.5, 30);
  plank(-28, -36, 56, 5, '#a86f48');
  plank(-28, -29.5, 56, 5, '#9a6340');
  plank(-28, -23, 56, 4.5, '#8c5838');

  // Seat, seen slightly from above, with its front edge
  plank(-29, -17, 58, 4, '#b67a50');
  plank(-29, -12.5, 58, 4, '#a86f48');
  ctx.fillStyle = '#6b422a';
  ctx.fillRect(-29, -8.5, 58, 2.8);

  // Front legs with feet and a cross-bar
  ctx.fillStyle = '#23262f';
  for (const x of [-25, 21.5]) {
    ctx.fillRect(x, -6, 3.5, 9);
    ctx.fillRect(x - 1.5, 1.5, 6.5, 2.2);
  }
  ctx.fillRect(-22, -3, 44, 1.6);

  // Curved iron armrests
  ctx.strokeStyle = '#343947';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 27, -26);
    ctx.quadraticCurveTo(side * 34, -25, side * 30, -9);
    ctx.stroke();
  }
}

export function drawCampfire(ctx: Ctx, time: number): void {
  const flicker = 0.85 + 0.1 * Math.sin(time * 11) + 0.05 * Math.sin(time * 23);

  // Warm light on the ground
  const glow = ctx.createRadialGradient(0, -6, 4, 0, -6, 95);
  glow.addColorStop(0, `rgba(255, 160, 70, ${0.5 * flicker})`);
  glow.addColorStop(0.5, `rgba(255, 130, 50, ${0.18 * flicker})`);
  glow.addColorStop(1, 'rgba(255, 130, 50, 0)');
  ctx.fillStyle = glow;
  disc(ctx, 0, -6, 95);

  // Ash bed; the rear stones sit behind the flames and the front ones before them
  ctx.fillStyle = '#2a211d';
  ctx.beginPath();
  ctx.ellipse(0, 0, 21, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  const stones = (from: number, to: number) => {
    for (let i = from; i < to; i++) {
      const a = Math.PI + ((i + 0.5) * Math.PI * 2) / 12;
      const sx = Math.cos(a) * 21;
      const sy = Math.sin(a) * 10;
      ctx.fillStyle = i % 2 === 0 ? '#5d6067' : '#6f7178';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 6, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 196, 140, 0.35)';
      ctx.beginPath();
      ctx.ellipse(sx - sx * 0.07, sy - 1.6, 3.4, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  stones(0, 6);

  // Crossed logs with pale cut ends
  for (const angle of [0.38, -0.38]) {
    ctx.save();
    ctx.translate(0, -2);
    ctx.rotate(angle);
    ctx.fillStyle = '#4a3020';
    ctx.beginPath();
    ctx.roundRect(-17, -3, 34, 6.5, 3);
    ctx.fill();
    ctx.fillStyle = '#c79a6b';
    disc(ctx, angle > 0 ? 15 : -15, 0.2, 2.7);
    ctx.restore();
  }

  // Layered flame tongues
  const flame = (color: string, w: number, h: number, phase: number, x = 0) => {
    const tip = Math.sin(time * 7 + phase) * w * 0.35;
    const height = h * (0.88 + 0.14 * Math.sin(time * 13 + phase * 2));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + tip, -4 - height);
    ctx.bezierCurveTo(x + w * 0.3 + tip, -height * 0.6, x + w * 1.2, -height * 0.45, x + w * 0.7, -3);
    ctx.quadraticCurveTo(x, 3, x - w * 0.7, -3);
    ctx.bezierCurveTo(x - w * 1.2, -height * 0.45, x - w * 0.2 + tip, -height * 0.55, x + tip, -4 - height);
    ctx.fill();
  };
  flame('#e2481f', 10, 25, 1.4, -5);
  flame('#e2481f', 10, 22, 3.1, 6);
  flame('#f2701f', 12, 35, 0);
  flame('#ffab36', 8, 24, 0.9);
  flame('#ffe9a0', 4.5, 13, 2.2);
  stones(6, 12);

  // Smoke and rising sparks
  for (let i = 0; i < 3; i++) {
    const t = (time * 0.28 + i / 3) % 1;
    ctx.fillStyle = `rgba(205, 205, 210, ${0.16 * Math.sin(t * Math.PI)})`;
    disc(ctx, Math.sin(time + i * 2) * 5 + t * 12, -36 - t * 52, 4 + t * 9);
  }
  for (let i = 0; i < 7; i++) {
    const t = (time * 0.6 + i * 0.143) % 1;
    ctx.fillStyle = `rgba(255, ${200 - Math.round(t * 80)}, 90, ${1 - t})`;
    disc(ctx, Math.sin(i * 2.4 + t * 5) * (4 + t * 12), -14 - t * 52, 1.5 - t * 0.7);
  }
}
