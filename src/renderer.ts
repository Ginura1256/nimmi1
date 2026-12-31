import type { Celebration } from './celebration';
import type { Fireworks } from './fireworks';
import { drawNpc, drawNpcSpeech, type Npc } from './npcs';
import { drawBench, drawCampfire, drawPine, drawTree, ForestSprites } from './scenery';
import type { Boy, Particle, PhotoMemory, Player, Pose, WorldProp } from './types';
import {
  getOceanStartX,
  getSandStartX,
  PATH_ROUTES,
  PIER_RECT,
  PLAZA,
  ROAD_WIDTH,
  createForest,
  distanceToRoad,
  FOREST_DEPTH,
  TERRACE_RECT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './world';

interface Renderable {
  y: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

interface RoadArt {
  trails: Path2D;
  edges: Path2D;
  darkStones: Path2D;
  lightStones: Path2D;
  tufts: Path2D;
}

/** Builds the trail shapes once; they are only re-stroked each frame. */
function buildRoadArt(): RoadArt {
  const art: RoadArt = {
    trails: new Path2D(),
    edges: new Path2D(),
    darkStones: new Path2D(),
    lightStones: new Path2D(),
    tufts: new Path2D(),
  };
  let seed = 7;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const half = ROAD_WIDTH / 2;

  for (const route of PATH_ROUTES) {
    route.forEach((p, i) => (i === 0 ? art.trails.moveTo(p.x, p.y) : art.trails.lineTo(p.x, p.y)));

    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1];
      const b = route[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = -(b.y - a.y) / len;
      const ny = (b.x - a.x) / len;

      for (const side of [-1, 1]) {
        // Uneven, worn edge
        const r = 5 + rand() * 5;
        const ex = b.x + nx * side * (half - 3);
        const ey = b.y + ny * side * (half - 3);
        art.edges.moveTo(ex + r, ey);
        art.edges.arc(ex, ey, r, 0, Math.PI * 2);

        // Grass tufts just outside the trail (skipped where another trail joins)
        const off = half + 5 + rand() * 6;
        const tx = b.x + nx * side * off;
        const ty = b.y + ny * side * off;
        if (rand() < 0.45 && distanceToRoad(tx, ty) > half + 2) {
          art.tufts.moveTo(tx - 3, ty - 6);
          art.tufts.lineTo(tx, ty);
          art.tufts.lineTo(tx + 3, ty - 5);
          art.tufts.moveTo(tx, ty);
          art.tufts.lineTo(tx, ty - 8);
        }
      }

      // Small stones embedded in the trail
      if (rand() < 0.5) {
        const off = (rand() * 2 - 1) * (half - 7);
        const sx = b.x + nx * off;
        const sy = b.y + ny * off;
        const w = 2.5 + rand() * 3.5;
        const stones = rand() < 0.5 ? art.darkStones : art.lightStones;
        stones.moveTo(sx + w, sy);
        stones.ellipse(sx, sy, w, w * 0.7, 0, 0, Math.PI * 2);
      }
    }
  }
  return art;
}

/** Shaded forest floor under the tree wall, one closed shape per side. */
function buildForestFloor(): Path2D[] {
  const reach = 6;
  const left = new Path2D();
  const top = new Path2D();
  const bottom = new Path2D();
  left.moveTo(0, 0);
  for (let y = 0; y <= WORLD_HEIGHT; y += 20) left.lineTo(FOREST_DEPTH.left(y) + reach, y);
  left.lineTo(0, WORLD_HEIGHT);
  top.moveTo(0, 0);
  bottom.moveTo(0, WORLD_HEIGHT);
  for (let x = 0; x <= WORLD_WIDTH; x += 20) {
    top.lineTo(x, FOREST_DEPTH.top(x) + reach);
    bottom.lineTo(x, WORLD_HEIGHT - FOREST_DEPTH.bottom(x) - reach);
  }
  top.lineTo(WORLD_WIDTH, 0);
  bottom.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
  return [left, top, bottom];
}

export class GameRenderer {
  private readonly forest = createForest();
  private readonly forestSprites = new ForestSprites();
  private readonly forestFloor = buildForestFloor();
  private readonly roads = buildRoadArt();
  private grassPattern: CanvasPattern | null = null;
  private dirtPattern: CanvasPattern | null = null;
  private sandPattern: CanvasPattern | null = null;
  private stonePattern: CanvasPattern | null = null;
  private woodPattern: CanvasPattern | null = null;
  private patternsInitialized = false;

  private ensurePatterns(ctx: CanvasRenderingContext2D): void {
    if (this.patternsInitialized) return;
    this.patternsInitialized = true;

    // Unified 256x256 seamless grass tile (toroidal-wrapped so edges never show seams)
    const size = 256;
    const grass = document.createElement('canvas');
    grass.width = size;
    grass.height = size;
    const gctx = grass.getContext('2d')!;
    gctx.fillStyle = '#3b6643';
    gctx.fillRect(0, 0, size, size);

    // Subtle organic tonal variation (wrapped across all 4 edges)
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < 40; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const r = 18 + rand() * 24;
      const color = i % 2 === 0 ? 'rgba(95, 148, 86, 0.08)' : 'rgba(22, 48, 28, 0.07)';
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          gctx.fillStyle = color;
          gctx.beginPath();
          gctx.arc(px + ox, py + oy, r, 0, Math.PI * 2);
          gctx.fill();
        }
      }
    }

    // Fine grass blades & tiny clover dots (wrapped toroidally)
    for (let i = 0; i < 160; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      const light = i % 3 === 0;
      gctx.strokeStyle = light ? 'rgba(130, 185, 105, 0.22)' : 'rgba(24, 52, 28, 0.22)';
      gctx.lineWidth = 1.2;
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          const x = gx + ox;
          const y = gy + oy;
          if (x < -10 || x > size + 10 || y < -10 || y > size + 10) continue;
          gctx.beginPath();
          gctx.moveTo(x, y);
          gctx.lineTo(x - 1.5, y - 4.5);
          gctx.moveTo(x + 2, y);
          gctx.lineTo(x + 3.5, y - 4);
          gctx.stroke();
        }
      }
    }
    this.grassPattern = ctx.createPattern(grass, 'repeat');

    // Seamless warm beach sand tile
    const sand = document.createElement('canvas');
    sand.width = 160;
    sand.height = 160;
    const snd = sand.getContext('2d')!;
    snd.fillStyle = '#e5cd99';
    snd.fillRect(0, 0, 160, 160);
    for (let i = 0; i < 95; i++) {
      const sx = rand() * 160;
      const sy = rand() * 160;
      snd.fillStyle = i % 2 === 0 ? 'rgba(255, 248, 225, 0.35)' : 'rgba(175, 140, 88, 0.28)';
      snd.fillRect(sx, sy, 2, 2);
    }
    this.sandPattern = ctx.createPattern(sand, 'repeat');

    // Seamless dirt trail pattern
    const dirt = document.createElement('canvas');
    dirt.width = 160;
    dirt.height = 160;
    const dctx = dirt.getContext('2d')!;
    dctx.fillStyle = '#9a7f5e';
    dctx.fillRect(0, 0, 160, 160);
    for (let i = 0; i < 65; i++) {
      const dx = rand() * 160;
      const dy = rand() * 160;
      dctx.fillStyle = i % 2 === 0 ? 'rgba(215, 190, 152, 0.22)' : 'rgba(68, 48, 30, 0.2)';
      dctx.beginPath();
      dctx.ellipse(dx, dy, 2 + rand() * 3, 1.5 + rand() * 2, rand() * Math.PI, 0, Math.PI * 2);
      dctx.fill();
    }
    this.dirtPattern = ctx.createPattern(dirt, 'repeat');

    // Warm rustic sandstone / courtyard pattern
    const stone = document.createElement('canvas');
    stone.width = 96;
    stone.height = 96;
    const sctx = stone.getContext('2d')!;
    sctx.fillStyle = '#6c5f55';
    sctx.fillRect(0, 0, 96, 96);
    const stones = [
      [2, 2, 44, 44, '#8a7a6c'],
      [50, 2, 44, 28, '#7d6e61'],
      [50, 34, 44, 60, '#938374'],
      [2, 50, 44, 44, '#827366'],
    ] as const;
    for (const [x, y, w, h, color] of stones) {
      sctx.fillStyle = color;
      sctx.beginPath();
      sctx.roundRect(x, y, w, h, 6);
      sctx.fill();
      sctx.strokeStyle = 'rgba(255, 245, 230, 0.14)';
      sctx.lineWidth = 1;
      sctx.stroke();
    }
    this.stonePattern = ctx.createPattern(stone, 'repeat');

    // Wood plank pattern for Pier
    const wood = document.createElement('canvas');
    wood.width = 48;
    wood.height = 96;
    const wctx = wood.getContext('2d')!;
    wctx.fillStyle = '#7c5338';
    wctx.fillRect(0, 0, 48, 96);
    for (let x = 0; x < 48; x += 24) {
      wctx.fillStyle = x === 0 ? '#84593d' : '#744c32';
      wctx.fillRect(x, 0, 22, 96);
      wctx.fillStyle = 'rgba(0,0,0,0.16)';
      wctx.fillRect(x + 22, 0, 2, 96);
      // Wood grain lines
      wctx.fillStyle = 'rgba(52, 30, 18, 0.2)';
      wctx.fillRect(x + 6, 8, 2, 32);
      wctx.fillRect(x + 14, 48, 2, 36);
      // Nail heads
      wctx.fillStyle = '#3a2416';
      wctx.fillRect(x + 4, 6, 2, 2);
      wctx.fillRect(x + 16, 6, 2, 2);
      wctx.fillRect(x + 4, 86, 2, 2);
      wctx.fillRect(x + 16, 86, 2, 2);
    }
    this.woodPattern = ctx.createPattern(wood, 'repeat');
  }

  render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    camX: number,
    camY: number,
    time: number,
    player: Player,
    boy: Boy,
    celebration: Celebration | null,
    fireworks: Fireworks,
    npcs: Npc[],
    props: WorldProp[],
    memories: PhotoMemory[],
    nearestMemory: PhotoMemory | null,
    particles: Particle[]
  ): void {
    this.ensurePatterns(ctx);
    ctx.clearRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(-Math.round(camX), -Math.round(camY));

    this.drawGround(ctx, camX, camY, viewW, viewH, time);
    this.drawPaths(ctx);
    this.drawLakeAndPier(ctx, time, player, props, memories);
    this.drawTerrace(ctx);

    // Collect Y-sorted entities
    const renderables: Renderable[] = [];

    for (const prop of props) {
      if (
        prop.x < camX - 160 ||
        prop.x > camX + viewW + 160 ||
        prop.y < camY - 160 ||
        prop.y > camY + viewH + 160
      ) {
        continue;
      }
      renderables.push({
        y: prop.y,
        draw: (c) => this.drawProp(c, prop, time),
      });
    }

    for (const plant of this.forest) {
      if (
        plant.x < camX - 80 ||
        plant.x > camX + viewW + 80 ||
        plant.y < camY - 30 ||
        plant.y > camY + viewH + 150
      ) {
        continue;
      }
      renderables.push({ y: plant.y, draw: (c) => this.forestSprites.draw(c, plant) });
    }

    for (const memory of memories) {
      renderables.push({
        y: memory.y,
        draw: (c) => this.drawPhotoEasel(c, memory, memory.id === nearestMemory?.id, time),
      });
    }

    renderables.push({
      y: player.y,
      draw: (c) => {
        c.save();
        this.applyPose(c, player.x, player.y, player.pose);
        this.drawPlayer(c, player, time);
        c.restore();
      },
    });

    renderables.push({
      y: boy.y,
      draw: (c) => this.drawBoy(c, boy, time),
    });

    for (const npc of npcs) {
      renderables.push({ y: npc.y, draw: (c) => drawNpc(c, npc, time) });
    }

    renderables.sort((a, b) => a.y - b.y);
    for (const item of renderables) {
      item.draw(ctx);
    }

    if (celebration) this.drawCelebrationHearts(ctx, celebration);
    if (boy.state === 'giving') this.drawLetterHandover(ctx, boy, player);

    // Target click indicator
    if (player.targetPoint) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 8);
      ctx.strokeStyle = `rgba(244, 184, 96, ${0.4 + pulse * 0.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.targetPoint.x, player.targetPoint.y, 8 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ambient fireflies with warm glowing halos
    for (const p of particles) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.5 + p.x * 0.05);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 5);
      glow.addColorStop(0, `rgba(255, 232, 145, ${0.45 * pulse})`);
      glow.addColorStop(1, 'rgba(255, 232, 145, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = p.alpha * (0.65 + 0.35 * pulse);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const npc of npcs) drawNpcSpeech(ctx, npc, camX, camX + viewW);

    ctx.restore();

    // Soft dusk atmospheric tint
    ctx.fillStyle = 'rgba(24, 30, 54, 0.16)';
    ctx.fillRect(0, 0, viewW, viewH);

    // Warm sunlit/dusk glow from upper-left
    const sunBloom = ctx.createRadialGradient(viewW * 0.12, viewH * 0.1, 10, viewW * 0.12, viewH * 0.1, Math.max(viewW, viewH) * 0.65);
    sunBloom.addColorStop(0, 'rgba(255, 212, 145, 0.14)');
    sunBloom.addColorStop(1, 'rgba(255, 212, 145, 0)');
    ctx.fillStyle = sunBloom;
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle vignette
    const vignette = ctx.createRadialGradient(
      viewW / 2,
      viewH / 2,
      Math.min(viewW, viewH) * 0.35,
      viewW / 2,
      viewH / 2,
      Math.max(viewW, viewH) * 0.78
    );
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(6,10,14,0.42)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, viewW, viewH);

    fireworks.draw(ctx, camX, camY, viewW, viewH);

    this.drawMiniMap(ctx, viewW, viewH, player, boy, memories, time);
  }

  private drawGround(
    ctx: CanvasRenderingContext2D,
    _camX: number,
    _camY: number,
    _viewW: number,
    _viewH: number,
    _time: number
  ): void {
    ctx.fillStyle = this.grassPattern ?? '#3b6643';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.fillStyle = '#1b3a24';
    for (const side of this.forestFloor) ctx.fill(side);
  }

  private drawPaths(ctx: CanvasRenderingContext2D): void {
    const { trails, edges, darkStones, lightStones, tufts } = this.roads;
    const dirt = this.dirtPattern ?? '#9a7f5e';
    const strokeTrails = (style: string | CanvasPattern, width: number) => {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.stroke(trails);
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Every layer covers the whole network at once, so junctions blend without seams
    strokeTrails('rgba(104, 98, 60, 0.2)', ROAD_WIDTH + 24);
    strokeTrails('rgba(74, 58, 38, 0.4)', ROAD_WIDTH + 7);
    ctx.fillStyle = dirt;
    ctx.fill(edges);
    strokeTrails(dirt, ROAD_WIDTH);
    strokeTrails('rgba(226, 202, 164, 0.13)', ROAD_WIDTH * 0.62);
    strokeTrails('rgba(226, 202, 164, 0.15)', ROAD_WIDTH * 0.32);

    ctx.fillStyle = 'rgba(92, 76, 58, 0.55)';
    ctx.fill(darkStones);
    ctx.fillStyle = 'rgba(198, 182, 156, 0.6)';
    ctx.fill(lightStones);

    ctx.strokeStyle = 'rgba(96, 152, 82, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.stroke(tufts);

    this.drawPlaza(ctx);
    ctx.restore();
  }

  /** Round stone clearing where the main trails meet. */
  private drawPlaza(ctx: CanvasRenderingContext2D): void {
    const { x, y, radius } = PLAZA;
    const disc = (r: number, style: string | CanvasPattern) => {
      ctx.fillStyle = style;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    disc(radius + 5, 'rgba(74, 58, 38, 0.4)');
    disc(radius, this.dirtPattern ?? '#9a7f5e');

    // Two rings of paving stones around a sandy centre
    const colors = ['#8a7a6c', '#938374', '#7d6e61'];
    for (const [inner, outer, count] of [
      [44, 58, 18],
      [28, 41, 12],
    ]) {
      const step = (Math.PI * 2) / count;
      for (let i = 0; i < count; i++) {
        const from = i * step + 0.035;
        const to = (i + 1) * step - 0.035;
        ctx.fillStyle = colors[(i * 2 + count) % colors.length];
        ctx.beginPath();
        ctx.arc(x, y, outer, from, to);
        ctx.arc(x, y, inner, to, from, true);
        ctx.closePath();
        ctx.fill();
      }
    }
    disc(25, 'rgba(226, 202, 164, 0.25)');
  }

  private drawTerrace(ctx: CanvasRenderingContext2D): void {
    const { x, y, width: w, height: h } = TERRACE_RECT;

    // Directional bottom-right shadow under courtyard
    ctx.fillStyle = 'rgba(12, 16, 20, 0.28)';
    ctx.beginPath();
    ctx.roundRect(x + 8, y + 8, w, h, 24);
    ctx.fill();

    // Main rustic stone courtyard with rounded organic shape
    ctx.fillStyle = this.stonePattern ?? '#7d6e61';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 24);
    ctx.fill();

    // Uneven protruding flagstones along all 4 edges so it never looks like a flat box
    const edgeStones: Array<[number, number, number, number, string]> = [
      // Top edge
      [x + 42, y - 8, 48, 22, '#8a7a6c'],
      [x + 135, y - 6, 56, 20, '#7d6e61'],
      [x + 245, y - 9, 44, 22, '#938374'],
      [x + 345, y - 6, 52, 20, '#827366'],
      // Bottom edge
      [x + 54, y + h - 12, 52, 22, '#827366'],
      [x + 165, y + h - 10, 48, 20, '#938374'],
      [x + 275, y + h - 13, 56, 22, '#7d6e61'],
      [x + 368, y + h - 11, 44, 20, '#8a7a6c'],
      // Left edge (leaving gap at y+120 for path entrance)
      [x - 8, y + 40, 22, 46, '#8a7a6c'],
      [x - 7, y + 210, 20, 52, '#938374'],
      [x - 9, y + 300, 22, 44, '#7d6e61'],
      // Right edge
      [x + w - 12, y + 48, 22, 48, '#938374'],
      [x + w - 10, y + 145, 20, 54, '#827366'],
      [x + w - 13, y + 255, 22, 48, '#8a7a6c'],
    ];
    for (const [sx, sy, sw, sh, col] of edgeStones) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, sh, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(45, 36, 28, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Lush plants, bushes & flowers around the courtyard edges
    const plants: Array<[number, number, number, boolean]> = [
      [x + 12, y + 16, 15, true],
      [x + 32, y + 8, 11, false],
      [x + w - 14, y + 14, 16, true],
      [x + w - 34, y + 8, 11, false],
      [x + 14, y + h - 14, 16, true],
      [x + 36, y + h - 6, 11, false],
      [x + w - 16, y + h - 14, 15, true],
      [x + w + 4, y + 210, 12, true],
      [x + 215, y - 6, 12, true],
      [x + 225, y + h + 2, 13, true],
    ];
    for (const [px, py, pr, bloom] of plants) {
      ctx.fillStyle = 'rgba(12, 18, 14, 0.24)';
      ctx.beginPath();
      ctx.ellipse(px + 4, py + 4, pr, pr * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2d5a36';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#46824e';
      ctx.beginPath();
      ctx.arc(px - 2, py - 2, pr * 0.7, 0, Math.PI * 2);
      ctx.fill();

      if (bloom) {
        ctx.fillStyle = '#f8cdd0';
        ctx.beginPath();
        ctx.arc(px + 3, py - 3, 2.8, 0, Math.PI * 2);
        ctx.arc(px - 4, py + 2, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private buildCoastPath(
    ctx: CanvasRenderingContext2D,
    xFn: (y: number) => number,
    offsetX = 0
  ): void {
    ctx.beginPath();
    ctx.moveTo(WORLD_WIDTH, 0);
    for (let y = 0; y <= WORLD_HEIGHT; y += 24) {
      ctx.lineTo(xFn(y) + offsetX, y);
    }
    ctx.lineTo(xFn(WORLD_HEIGHT) + offsetX, WORLD_HEIGHT);
    ctx.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
    ctx.closePath();
  }

  private drawLakeAndPier(
    ctx: CanvasRenderingContext2D,
    time: number,
    player: Player,
    props: WorldProp[],
    memories: PhotoMemory[]
  ): void {
    // Soft grassy-sand transition edge
    ctx.fillStyle = 'rgba(210, 188, 135, 0.45)';
    this.buildCoastPath(ctx, getSandStartX, -14);
    ctx.fill();

    // Warm golden sandy beach
    ctx.fillStyle = this.sandPattern ?? '#e5cd99';
    this.buildCoastPath(ctx, getSandStartX, 0);
    ctx.fill();

    // Wet sand strip where waves wash up
    ctx.fillStyle = '#c8aa74';
    this.buildCoastPath(ctx, getOceanStartX, -28);
    ctx.fill();

    // Ocean water gradient (open to the right & bottom)
    const oceanGrad = ctx.createLinearGradient(1780, 900, WORLD_WIDTH, WORLD_HEIGHT);
    oceanGrad.addColorStop(0, '#3da1be');
    oceanGrad.addColorStop(0.45, '#246f96');
    oceanGrad.addColorStop(1, '#144463');
    ctx.fillStyle = oceanGrad;
    this.buildCoastPath(ctx, getOceanStartX, 0);
    ctx.fill();

    // Clip animated ocean surf, fish & reflections inside the ocean curve
    ctx.save();
    this.buildCoastPath(ctx, getOceanStartX, 0);
    ctx.clip();

    // Rolling animated seafoam surf along the curved beach
    const waveShift = Math.sin(time * 2.1) * 10;
    ctx.strokeStyle = 'rgba(240, 252, 255, 0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let y = 0; y <= WORLD_HEIGHT; y += 24) {
      const wx = getOceanStartX(y) + 6 + waveShift + Math.sin(y * 0.03 + time * 2.6) * 4;
      if (y === 0) ctx.moveTo(wx, y);
      else ctx.lineTo(wx, y);
    }
    ctx.stroke();

    // Secondary softer receding foam line
    ctx.strokeStyle = 'rgba(215, 245, 255, 0.28)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let y = 0; y <= WORLD_HEIGHT; y += 24) {
      const wx = getOceanStartX(y) + 26 + Math.cos(time * 1.8 + y * 0.025) * 6;
      if (y === 0) ctx.moveTo(wx, y);
      else ctx.lineTo(wx, y);
    }
    ctx.stroke();

    // Swimming fish beneath the clear shallow water
    for (let f = 0; f < 5; f++) {
      const fy = 180 + ((f * 290) % 1350) + Math.cos(time * 0.45 + f * 1.7) * 28;
      const fx = getOceanStartX(fy) + 80 + ((f * 45) % 110) + Math.sin(time * 0.6 + f * 2) * 32;
      const angle = Math.atan2(
        -Math.sin(time * 0.45 + f * 1.7) * 0.45 * 28,
        Math.cos(time * 0.6 + f * 2) * 0.6 * 45
      );
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(angle);
      ctx.fillStyle = f % 2 === 0 ? 'rgba(240, 140, 95, 0.35)' : 'rgba(12, 34, 52, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      const wag = Math.sin(time * 8 + f) * 2.5;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(-13, -3 + wag);
      ctx.lineTo(-13, 3 + wag);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Pier reflection in ocean water
    ctx.save();
    for (let s = 0; s < 5; s++) {
      const waveX = Math.sin(time * 3 + s * 1.1) * 3.5;
      ctx.fillStyle = `rgba(92, 58, 36, ${0.22 - s * 0.03})`;
      ctx.fillRect(
        PIER_RECT.x + waveX,
        PIER_RECT.y + PIER_RECT.height + s * 7,
        PIER_RECT.width,
        6
      );
    }
    ctx.restore();

    // Lantern & Easel warm light reflections on ocean
    for (const prop of props) {
      if (prop.kind !== 'lantern') continue;
      if (prop.x < 1700 || prop.y < 800) continue;
      const shimmer = 0.65 + 0.35 * Math.sin(time * 4 + prop.x);
      for (let i = 0; i < 4; i++) {
        const rx = prop.x + Math.sin(time * 3.5 + i) * 3;
        const ry = prop.y + 18 + i * 9;
        ctx.fillStyle = `rgba(255, 210, 120, ${(0.24 - i * 0.04) * shimmer})`;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 10 - i * 1.5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const mem of memories) {
      if (mem.x > 1750 && mem.y > 820) {
        const glow = mem.discovered ? 'rgba(125, 211, 168, 0.22)' : 'rgba(244, 184, 96, 0.26)';
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.ellipse(mem.x + Math.sin(time * 3 + mem.y) * 2, mem.y + 22, 14, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player reflection when on the pier or near the water
    if (player.x > 1700 && player.y > 820) {
      const waveOffset = Math.sin(time * 4.5 + player.x * 0.05) * 2.5;
      ctx.save();
      ctx.translate(player.x + waveOffset, player.y + 18);
      ctx.scale(1, -0.65);
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = '#e5738a';
      ctx.beginPath();
      ctx.moveTo(-7, -23);
      ctx.lineTo(7, -23);
      ctx.lineTo(12, -8);
      ctx.lineTo(-12, -8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4a2c2a';
      ctx.beginPath();
      ctx.arc(0, -31, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Animated ocean swells & sun sparkles
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const ry = 60 + ((i * 71) % (WORLD_HEIGHT - 120));
      const rx = getOceanStartX(ry) + 55 + ((i * 83) % 240);
      const len = 24 + Math.sin(time * 2.4 + i) * 10;
      ctx.beginPath();
      ctx.moveTo(rx - len / 2, ry);
      ctx.lineTo(rx + len / 2, ry);
      ctx.stroke();

      if (i % 3 === 0) {
        const spark = Math.max(0, Math.sin(time * 3.5 + i * 1.7));
        ctx.fillStyle = `rgba(255, 255, 255, ${0.55 * spark})`;
        ctx.fillRect(rx - 1, ry - 4, 2.5, 2.5);
      }
    }

    ctx.restore();

    // Seashells & starfish scattered along the dry beach sand
    const shells: Array<[number, number, string]> = [
      [1820, 960, '#f4a261'],
      [1790, 1110, '#fff1e6'],
      [1715, 1380, '#f28482'],
      [1745, 1520, '#fff1e6'],
      [1805, 1600, '#f4a261'],
    ];
    for (const [sx, sy, color] of shells) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft AO shadow cast by pier onto sand & ocean
    const pierAO = ctx.createLinearGradient(
      0,
      PIER_RECT.y + PIER_RECT.height,
      0,
      PIER_RECT.y + PIER_RECT.height + 18
    );
    pierAO.addColorStop(0, 'rgba(6, 16, 26, 0.45)');
    pierAO.addColorStop(1, 'rgba(6, 16, 26, 0)');
    ctx.fillStyle = pierAO;
    ctx.fillRect(PIER_RECT.x, PIER_RECT.y + PIER_RECT.height, PIER_RECT.width, 18);

    // Textured Wooden Pier
    ctx.fillStyle = this.woodPattern ?? '#7c5338';
    ctx.fillRect(PIER_RECT.x, PIER_RECT.y, PIER_RECT.width, PIER_RECT.height);

    // Pier side rails & wooden pilings
    ctx.fillStyle = '#5c3c27';
    ctx.fillRect(PIER_RECT.x, PIER_RECT.y, PIER_RECT.width, 5);
    ctx.fillRect(PIER_RECT.x, PIER_RECT.y + PIER_RECT.height - 5, PIER_RECT.width, 5);

    for (let px = PIER_RECT.x + 24; px <= PIER_RECT.x + PIER_RECT.width - 12; px += 92) {
      ctx.fillStyle = '#4a2e1c';
      ctx.beginPath();
      ctx.arc(px, PIER_RECT.y + 2, 6, 0, Math.PI * 2);
      ctx.arc(px, PIER_RECT.y + PIER_RECT.height - 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8b5e3c';
      ctx.beginPath();
      ctx.arc(px, PIER_RECT.y + 1, 3.5, 0, Math.PI * 2);
      ctx.arc(px, PIER_RECT.y + PIER_RECT.height - 3, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawProp(ctx: CanvasRenderingContext2D, prop: WorldProp, time: number): void {
    const s = prop.scale ?? 1;
    ctx.save();
    ctx.translate(prop.x, prop.y);

    switch (prop.kind) {
      case 'tree':
        drawTree(ctx, s, time, prop.x, prop.y);
        break;
      case 'pine':
        drawPine(ctx, s, time, prop.x);
        break;
      case 'rock': {
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 21 * s, 9 * s, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#5c6670';
        ctx.beginPath();
        ctx.ellipse(0, -5 * s, 19 * s, 13 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7e8a97';
        ctx.beginPath();
        ctx.ellipse(-4 * s, -9 * s, 12 * s, 7 * s, -0.2, 0, Math.PI * 2);
        ctx.fill();
        // Moss accent
        ctx.fillStyle = '#52796f';
        ctx.beginPath();
        ctx.ellipse(7 * s, -3 * s, 6 * s, 3.5 * s, 0.3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'bench':
        drawBench(ctx);
        break;
      case 'lantern': {
        const glow = 0.75 + 0.25 * Math.sin(time * 4 + prop.x);
        const rad = ctx.createRadialGradient(0, -26, 2, 0, -26, 54);
        rad.addColorStop(0, `rgba(255, 208, 118, ${0.42 * glow})`);
        rad.addColorStop(1, 'rgba(255, 208, 118, 0)');
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(0, -26, 54, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#2b2d42';
        ctx.fillRect(-3, -24, 6, 26);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(-5, -32, 10, 10);
        break;
      }
      case 'campfire':
        drawCampfire(ctx, time);
        break;
      case 'cabin': {
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(-58, -8, 116, 24);
        // Chimney
        ctx.fillStyle = '#5c6670';
        ctx.fillRect(26, -88, 14, 30);
        // Log cabin walls with horizontal plank lines
        ctx.fillStyle = '#6f4528';
        ctx.fillRect(-50, -56, 100, 56);
        ctx.strokeStyle = 'rgba(40, 22, 10, 0.35)';
        ctx.lineWidth = 1.5;
        for (let ly = -48; ly < 0; ly += 8) {
          ctx.beginPath();
          ctx.moveTo(-50, ly);
          ctx.lineTo(50, ly);
          ctx.stroke();
        }
        // Shingled roof
        ctx.fillStyle = '#3d2415';
        ctx.beginPath();
        ctx.moveTo(-62, -52);
        ctx.lineTo(0, -94);
        ctx.lineTo(62, -52);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#5a3622';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Warm glowing windows with mullions
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(-35, -40, 20, 18);
        ctx.fillRect(15, -40, 20, 18);
        ctx.strokeStyle = '#4a2e1c';
        ctx.lineWidth = 2;
        ctx.strokeRect(-35, -40, 20, 18);
        ctx.strokeRect(15, -40, 20, 18);
        // Door
        ctx.fillStyle = '#3a2214';
        ctx.fillRect(-8, -32, 16, 32);
        ctx.fillStyle = '#f4b860';
        ctx.beginPath();
        ctx.arc(4, -16, 2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'flower': {
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(0, -2, 3.5 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(4 * s, 1, 2.5 * s, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'reed': {
        ctx.strokeStyle = '#6b8f4e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.lineTo(-6, -18);
        ctx.moveTo(3, 0);
        ctx.lineTo(5, -22);
        ctx.stroke();
        break;
      }
      case 'signpost': {
        ctx.fillStyle = '#5c3c27';
        ctx.fillRect(-3, -24, 6, 26);
        ctx.fillStyle = '#a47148';
        ctx.fillRect(-20, -34, 40, 14);
        break;
      }
    }

    ctx.restore();
  }

  private drawPhotoEasel(
    ctx: CanvasRenderingContext2D,
    memory: PhotoMemory,
    isNearest: boolean,
    time: number
  ): void {
    ctx.save();
    ctx.translate(memory.x, memory.y);

    // Aura glow
    const pulse = 0.65 + 0.35 * Math.sin(time * 3.5 + memory.x * 0.01);
    const auraColor = memory.discovered
      ? `rgba(125, 211, 168, ${0.28 + (isNearest ? 0.25 : 0)})`
      : `rgba(244, 184, 96, ${0.35 * pulse + (isNearest ? 0.25 : 0)})`;

    const rad = ctx.createRadialGradient(0, -20, 4, 0, -20, isNearest ? 46 : 34);
    rad.addColorStop(0, auraColor);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(0, -20, isNearest ? 46 : 34, 0, Math.PI * 2);
    ctx.fill();

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wooden easel legs
    ctx.strokeStyle = '#6c4930';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-12, 2);
    ctx.lineTo(0, -40);
    ctx.lineTo(12, 2);
    ctx.stroke();

    // Polaroid frame on easel (clean icon badge without tiny blurry preview)
    const bob = memory.discovered ? 0 : Math.sin(time * 3 + memory.y) * 2.5;
    ctx.fillStyle = '#f5f2eb';
    ctx.fillRect(-16, -42 + bob, 32, 28);

    ctx.fillStyle = memory.discovered ? '#7dd3a8' : '#f4b860';
    ctx.fillRect(-13, -39 + bob, 26, 18);
    ctx.fillStyle = '#18202a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const icon = memory.mediaType === 'video' ? '▶' : memory.discovered ? '✓' : '?';
    ctx.fillText(icon, 0, -25 + bob);

    if (isNearest) {
      ctx.strokeStyle = '#ffcf86';
      ctx.lineWidth = 2;
      ctx.strokeRect(-18, -44 + bob, 36, 32);
    }

    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, player: Player, time: number): void {
    const moving = Math.hypot(player.vx, player.vy) > 5;
    const walkPhase = player.walkTime * 12;
    const bob = moving
      ? Math.abs(Math.sin(walkPhase)) * 4.2
      : Math.sin(time * 2.6) * 0.9;
    const lean = moving ? Math.sin(walkPhase) * 0.045 : 0;
    const breeze = Math.sin(time * 2.2) * 1.2;

    // Periodic natural eye blink
    const blinkCycle = time % 3.6;
    const blinking = player.pose?.eyesClosed || blinkCycle > 3.45;

    ctx.save();
    ctx.translate(player.x, player.y);

    // Shadow (pulses slightly with hop)
    const shadowScale = moving ? 1 - bob * 0.03 : 1;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 14 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Little dust puffs when walking
    if (moving) {
      const puffAlpha = Math.max(0, Math.sin(walkPhase * 2)) * 0.35;
      ctx.fillStyle = `rgba(255, 248, 235, ${puffAlpha})`;
      ctx.beginPath();
      ctx.arc(-6, 2, 3, 0, Math.PI * 2);
      ctx.arc(5, 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(lean);

    // Long flowing hair (back layer with breeze & walk sway)
    const hairSway = moving ? Math.sin(walkPhase) * 2.6 : breeze * 0.7;
    ctx.fillStyle = '#4a2c2a';
    ctx.beginPath();
    ctx.roundRect(-10.5 + hairSway * 0.5, -37 - bob, 21, 22, 9);
    ctx.fill();

    // Legs & boots (alternating stride)
    const stride = moving ? Math.sin(walkPhase) * 4.8 : 0;
    ctx.fillStyle = '#f6d5b8';
    ctx.fillRect(-5, -10 + stride * 0.45, 3.5, 8);
    ctx.fillRect(1.5, -10 - stride * 0.45, 3.5, 8);
    ctx.fillStyle = '#3d2c2e';
    ctx.fillRect(-5.5, -4 + stride * 0.45, 4.5, 5);
    ctx.fillRect(1, -4 - stride * 0.45, 4.5, 5);

    // Helper to draw shoulder-pivoted arm + hand
    const drawArm = (sx: number, sy: number, angle: number) => {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(angle);
      ctx.fillStyle = '#fff1e6';
      ctx.beginPath();
      ctx.roundRect(-2.5, 0, 5, 9, 2.5);
      ctx.fill();
      ctx.fillStyle = '#f6d5b8';
      ctx.beginPath();
      ctx.arc(0, 10, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const armAngle = moving ? Math.sin(walkPhase) * 0.65 : Math.sin(time * 2.4) * 0.12 + (player.pose?.arms ?? 0);

    // Back arm (swings opposite to front arm)
    // The arm on Ginura's side reaches out to hold his hand
    drawArm(-8.5, -22 - bob, player.handSide === -1 ? 0.5 : 0.22 + armAngle);

    // Flared dress / skirt (subtle hem sway)
    const skirtSway = moving ? Math.cos(walkPhase) * 1.8 : breeze * 0.4;
    ctx.fillStyle = '#e5738a';
    ctx.beginPath();
    ctx.moveTo(-7, -23 - bob);
    ctx.lineTo(7, -23 - bob);
    ctx.lineTo(12.5 + skirtSway, -8 - bob);
    ctx.lineTo(-12.5 + skirtSway, -8 - bob);
    ctx.closePath();
    ctx.fill();

    // Cream cardigan collar
    ctx.fillStyle = '#fff1e6';
    ctx.beginPath();
    ctx.roundRect(-8, -24 - bob, 16, 7, 3);
    ctx.fill();

    // Front arm
    drawArm(8.5, -22 - bob, player.handSide === 1 ? -0.5 : -0.22 - armAngle);

    // Head
    ctx.fillStyle = '#f6d5b8';
    ctx.beginPath();
    ctx.arc(0, -31 - bob, 8.8, 0, Math.PI * 2);
    ctx.fill();

    // Hair top & bangs (or full back hair when facing up)
    ctx.fillStyle = '#4a2c2a';
    if (player.facing === 'up') {
      ctx.beginPath();
      ctx.arc(0, -31 - bob, 9.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, -34 - bob, 9, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-9, -34 - bob);
      ctx.quadraticCurveTo(-2, -31 - bob, 1, -37 - bob);
      ctx.lineTo(-9, -37 - bob);
      ctx.closePath();
      ctx.fill();
    }

    // Bouncing golden hair ribbon / bow
    const ribbonBob = moving ? Math.sin(walkPhase - 0.8) * 1.4 : breeze * 0.3;
    ctx.fillStyle = '#f4b860';
    ctx.beginPath();
    ctx.arc(5.5, -39 - bob + ribbonBob, 3.1, 0, Math.PI * 2);
    ctx.fill();

    // Eyes (with blink!), rosy blush & gentle smile based on facing
    if (player.facing !== 'up') {
      const ex = player.facing === 'left' ? -2.8 : player.facing === 'right' ? 2.8 : 0;
      ctx.fillStyle = 'rgba(229, 115, 138, 0.48)';
      ctx.beginPath();
      ctx.arc(-4.5 + ex, -28.5 - bob, 2, 0, Math.PI * 2);
      ctx.arc(4.5 + ex, -28.5 - bob, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#18202a';
      if (blinking) {
        ctx.fillRect(-3.8 + ex, -30 - bob, 2.4, 1);
        ctx.fillRect(1.4 + ex, -30 - bob, 2.4, 1);
      } else {
        ctx.fillRect(-3.5 + ex, -31.5 - bob, 2, 2.6);
        ctx.fillRect(1.5 + ex, -31.5 - bob, 2, 2.6);
      }

      // Cute subtle smile
      ctx.strokeStyle = '#6b3b3b';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(ex, -28.2 - bob, 1.8, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
    ctx.fillStyle = '#ff6b8a';
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.8);
    ctx.bezierCurveTo(x - size * 1.5, y - size * 0.2, x - size * 0.7, y - size * 1.2, x, y - size * 0.4);
    ctx.bezierCurveTo(x + size * 0.7, y - size * 1.2, x + size * 1.5, y - size * 0.2, x, y + size * 0.8);
    ctx.fill();
  }

  private drawEnvelope(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(x - 8, y - 5.5, 16, 11);
    ctx.strokeStyle = '#c9a27e';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 8, y - 5.5, 16, 11);
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 5.5);
    ctx.lineTo(x, y + 1);
    ctx.lineTo(x + 8, y - 5.5);
    ctx.stroke();
    this.drawHeart(ctx, x, y + 0.5, 2.6);
  }

  private drawLetterHandover(ctx: CanvasRenderingContext2D, boy: Boy, player: Player): void {
    const t = boy.giveProgress * boy.giveProgress * (3 - 2 * boy.giveProgress);
    const x = boy.x + 13 + (player.x - boy.x - 13) * t;
    const y = boy.y - 18 + (player.y - boy.y) * t - Math.sin(t * Math.PI) * 16;
    this.drawEnvelope(ctx, x, y);
  }

  /** Tilts, lifts or twirls whatever is drawn next, around its feet at (x, y). */
  private applyPose(ctx: CanvasRenderingContext2D, x: number, y: number, pose?: Pose | null): void {
    if (!pose) return;
    ctx.translate(x, y - pose.hop);
    ctx.rotate(pose.lean);
    ctx.scale(Math.max(0.18, Math.abs(pose.turn)), 1);
    ctx.translate(-x, -y);
  }

  private drawCelebrationHearts(ctx: CanvasRenderingContext2D, c: Celebration): void {
    ctx.save();
    // Small hearts and notes drifting upwards
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 8; i++) {
      const t = (c.time * 0.38 + i / 8) % 1;
      const x = c.x + Math.sin(i * 2.4 + c.time * 0.9) * (16 + t * 26);
      const y = c.y - 34 - t * 62;
      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.9;
      if (i % 3 === 2 && c.kiss === 0) {
        ctx.fillStyle = '#ffe08a';
        ctx.fillText(i % 2 === 0 ? '♪' : '♫', x, y);
      } else {
        this.drawHeart(ctx, x, y, 3 + (i % 3));
      }
    }
    // One big heart over the kiss
    if (c.kiss > 0) {
      ctx.globalAlpha = c.kiss;
      this.drawHeart(ctx, c.x, c.y - 62 - c.kiss * 6, 11 * c.kiss + Math.sin(c.time * 7));
    }
    ctx.restore();
  }

  private drawBoy(ctx: CanvasRenderingContext2D, boy: Boy, time: number): void {
    ctx.save();
    ctx.translate(boy.x, boy.y);
    if (boy.state === 'crying') {
      this.drawCryingBoy(ctx, time);
    } else {
      ctx.save();
      this.applyPose(ctx, 0, 0, boy.pose);
      this.drawSmilingBoy(ctx, boy, time);
      ctx.restore();
    }

    // Name tag below his feet
    ctx.font = '700 11px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tagWidth = ctx.measureText('Ginura').width + 14;
    ctx.fillStyle = 'rgba(255, 250, 246, 0.92)';
    ctx.beginPath();
    ctx.roundRect(-tagWidth / 2, 14, tagWidth, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#c94e69';
    ctx.fillText('Ginura', 0, 22.5);
    ctx.restore();
  }

  /** Sitting on the ground hugging his knees, sobbing. */
  private drawCryingBoy(ctx: CanvasRenderingContext2D, time: number): void {
    const sob = Math.abs(Math.sin(time * 5)) * 1.4;

    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 17, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Puddle of tears
    ctx.fillStyle = 'rgba(124, 196, 245, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 7, 14 + Math.sin(time * 2), 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hunched back
    ctx.fillStyle = '#4a7fb5';
    ctx.beginPath();
    ctx.roundRect(-10, -17 - sob, 20, 19 + sob, 8);
    ctx.fill();

    // Bowed head
    ctx.fillStyle = '#f0c8a4';
    ctx.beginPath();
    ctx.arc(0, -21 - sob, 8.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f211d';
    ctx.beginPath();
    ctx.arc(0, -23.5 - sob, 9.2, Math.PI * 0.95, Math.PI * 0.05);
    ctx.fill();

    // Squeezed-shut eyes, sad brows & trembling mouth
    ctx.strokeStyle = '#18202a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-3.6, -20.5 - sob, 1.8, 0.1, Math.PI - 0.1);
    ctx.moveTo(5.4, -20.5 - sob);
    ctx.arc(3.6, -20.5 - sob, 1.8, 0.1, Math.PI - 0.1);
    ctx.stroke();
    ctx.strokeStyle = '#6b3b3b';
    ctx.beginPath();
    ctx.arc(0, -13.8 - sob, 2, Math.PI + 0.2, -0.2);
    ctx.stroke();

    // Knees pulled up to his chest, shoes, and arms wrapped around them
    ctx.fillStyle = '#3b4a63';
    ctx.beginPath();
    ctx.roundRect(-9, -10, 8.5, 13, 4);
    ctx.roundRect(0.5, -10, 8.5, 13, 4);
    ctx.fill();
    ctx.fillStyle = '#f5f2eb';
    ctx.fillRect(-9, 1, 8, 4);
    ctx.fillRect(1, 1, 8, 4);
    ctx.fillStyle = '#5b92c9';
    ctx.beginPath();
    ctx.roundRect(-12, -8 - sob * 0.5, 24, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#f0c8a4';
    ctx.beginPath();
    ctx.arc(0, -5.5 - sob * 0.5, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Falling tears
    for (let i = 0; i < 4; i++) {
      const t = (time * 0.9 + i * 0.25) % 1;
      const side = i % 2 === 0 ? -1 : 1;
      ctx.fillStyle = `rgba(140, 210, 255, ${1 - t * 0.6})`;
      ctx.beginPath();
      ctx.ellipse(side * (4.5 + t * 7), -18 + t * 23 - Math.sin(t * Math.PI) * 4, 1.5, 2.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Standing and smiling, letter in hand until it has been delivered. */
  private drawSmilingBoy(ctx: CanvasRenderingContext2D, boy: Boy, time: number): void {
    const pose = boy.pose;
    const walkPhase = (boy.walkTime ?? 0) * 12;
    const moving = !pose && boy.moving === true;
    const stride = moving ? Math.sin(walkPhase + Math.PI) * 4 : 0;
    const bob = pose ? 0 : moving ? Math.abs(Math.sin(walkPhase)) * 4.2 : Math.abs(Math.sin(time * 3)) * 1.6;
    const facingLook = boy.facing === 'left' ? -2.4 : boy.facing === 'right' ? 2.4 : 0;
    const look = pose?.look ?? facingLook;

    const glow = ctx.createRadialGradient(0, -20, 4, 0, -20, 50);
    glow.addColorStop(0, `rgba(255, 190, 170, ${0.38 + 0.12 * Math.sin(time * 3)})`);
    glow.addColorStop(1, 'rgba(255, 190, 170, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -20, 50, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trousers & shoes
    ctx.fillStyle = '#3b4a63';
    ctx.fillRect(-6, -13 - bob, 5.2, 13 + bob + Math.min(0, stride));
    ctx.fillRect(0.8, -13 - bob, 5.2, 13 + bob + Math.min(0, -stride));
    ctx.fillStyle = '#f5f2eb';
    ctx.fillRect(-7, -2 + Math.min(0, stride), 6.4, 4);
    ctx.fillRect(0.6, -2 + Math.min(0, -stride), 6.4, 4);

    const drawArm = (sx: number, angle: number) => {
      ctx.save();
      ctx.translate(sx, -23 - bob);
      ctx.rotate(angle);
      ctx.fillStyle = '#5b92c9';
      ctx.beginPath();
      ctx.roundRect(-2.6, 0, 5.2, 9, 2.6);
      ctx.fill();
      ctx.fillStyle = '#f0c8a4';
      ctx.beginPath();
      ctx.arc(0, 10, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // Waves while waiting, relaxes afterwards; the other arm holds out the letter
    const swing = 0.25 + (pose?.arms ?? 0) + (moving ? Math.sin(walkPhase) * 0.5 : 0);
    const leftArm = boy.state === 'waiting' ? 2.5 + Math.sin(time * 9) * 0.35 : swing;
    drawArm(-8, boy.handSide === -1 ? 0.52 : leftArm);

    // Shirt
    ctx.fillStyle = '#4a7fb5';
    ctx.beginPath();
    ctx.roundRect(-8.5, -25 - bob, 17, 14, 4);
    ctx.fill();

    drawArm(8, boy.handSide === 1 ? -0.52 : boy.state === 'done' ? -swing : -1.1);

    // Head & short hair
    ctx.fillStyle = '#f0c8a4';
    ctx.beginPath();
    ctx.arc(0, -33 - bob, 8.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f211d';
    ctx.beginPath();
    ctx.arc(0, -35.5 - bob, 9.2, Math.PI * 0.97, Math.PI * 0.03);
    ctx.fill();

    if (!pose) this.drawHeart(ctx, 0, -54 + Math.sin(time * 2.5) * 2.5, 5);
    if (!pose && boy.facing === 'up') {
      // Walking away from us: only the back of his head shows
      ctx.fillStyle = '#2f211d';
      ctx.beginPath();
      ctx.arc(0, -33.5 - bob, 9, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // Blush, happy eyes & big smile
    ctx.fillStyle = 'rgba(229, 115, 138, 0.5)';
    ctx.beginPath();
    ctx.arc(-5.5 + look, -30 - bob, 2, 0, Math.PI * 2);
    ctx.arc(5.5 + look, -30 - bob, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#18202a';
    if (pose?.eyesClosed || time % 3.2 > 3.05) {
      ctx.fillRect(-4.4 + look, -32 - bob, 2.6, 1);
      ctx.fillRect(1.8 + look, -32 - bob, 2.6, 1);
    } else {
      ctx.fillRect(-4.1 + look, -33.5 - bob, 2, 2.8);
      ctx.fillRect(2.1 + look, -33.5 - bob, 2, 2.8);
    }
    ctx.strokeStyle = '#6b3b3b';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(look, -29.5 - bob, 3, 0.15, Math.PI - 0.15);
    ctx.stroke();

    if (boy.state === 'waiting') this.drawEnvelope(ctx, 18, -18 - bob);
  }

  private drawMiniMap(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    player: Player,
    boy: Boy,
    memories: PhotoMemory[],
    time: number
  ): void {
    const isMobile = viewW <= 768;
    const mapW = isMobile ? 116 : 168;
    const mapH = isMobile ? 82 : 118;
    const pad = isMobile ? 12 : 16;
    const mx = viewW - mapW - pad;
    const my = isMobile ? 64 : viewH - mapH - pad;
    const sx = mapW / WORLD_WIDTH;
    const sy = mapH / WORLD_HEIGHT;

    ctx.save();
    ctx.fillStyle = 'rgba(18, 24, 32, 0.84)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(mx, my, mapW, mapH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(mx + 4, my + 4, mapW - 8, mapH - 8, 8);
    ctx.clip();

    // Unified grass on minimap
    ctx.fillStyle = '#3b6643';
    ctx.fillRect(mx, my, mapW, mapH);

    // Forest wall and trails on minimap
    ctx.save();
    ctx.translate(mx, my);
    ctx.scale(sx, sy);
    ctx.fillStyle = '#1f4228';
    for (const side of this.forestFloor) ctx.fill(side);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#a58a66';
    ctx.lineWidth = 26;
    ctx.stroke(this.roads.trails);
    ctx.restore();

    // Beach sand & ocean on minimap
    ctx.fillStyle = '#e5cd99';
    ctx.beginPath();
    ctx.moveTo(mx + mapW, my);
    for (let y = 0; y <= WORLD_HEIGHT; y += 80) {
      ctx.lineTo(mx + getSandStartX(y) * sx, my + y * sy);
    }
    ctx.lineTo(mx + mapW, my + mapH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#246f96';
    ctx.beginPath();
    ctx.moveTo(mx + mapW, my);
    for (let y = 0; y <= WORLD_HEIGHT; y += 80) {
      ctx.lineTo(mx + getOceanStartX(y) * sx, my + y * sy);
    }
    ctx.lineTo(mx + mapW, my + mapH);
    ctx.closePath();
    ctx.fill();

    // Photo pins
    for (const m of memories) {
      ctx.fillStyle = m.discovered ? '#7dd3a8' : '#f4b860';
      ctx.beginPath();
      ctx.arc(mx + m.x * sx, my + m.y * sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Boy marker: a blue dot while crying, a pulsing heart once he is waiting
    const bx = mx + boy.x * sx;
    const by = my + boy.y * sy;
    if (boy.state === 'crying') {
      ctx.fillStyle = '#7cc4f5';
      ctx.beginPath();
      ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      this.drawHeart(ctx, bx, by, 5 + Math.sin(time * 5));
    }

    // Player dot
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx + player.x * sx, my + player.y * sy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#18202a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }
}
