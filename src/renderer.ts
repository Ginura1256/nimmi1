import type { Particle, PhotoMemory, Player, WorldProp } from './types';
import {
  getOceanStartX,
  getSandStartX,
  PATH_ROUTES,
  PIER_RECT,
  TERRACE_RECT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './world';

interface Renderable {
  y: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

export class GameRenderer {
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

    for (const memory of memories) {
      renderables.push({
        y: memory.y,
        draw: (c) => this.drawPhotoEasel(c, memory, memory.id === nearestMemory?.id, time),
      });
    }

    renderables.push({
      y: player.y,
      draw: (c) => this.drawPlayer(c, player, time),
    });

    renderables.sort((a, b) => a.y - b.y);
    for (const item of renderables) {
      item.draw(ctx);
    }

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

    this.drawMiniMap(ctx, viewW, viewH, player, memories);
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
  }

  private drawPaths(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const route of PATH_ROUTES) {
      // Wide outer grass-to-dirt blend
      ctx.strokeStyle = 'rgba(104, 88, 60, 0.22)';
      ctx.lineWidth = 78;
      ctx.beginPath();
      route.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      // Inner feathered dirt edge
      ctx.strokeStyle = 'rgba(130, 108, 78, 0.42)';
      ctx.lineWidth = 60;
      ctx.beginPath();
      route.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      // Seamless textured dirt trail
      ctx.strokeStyle = this.dirtPattern ?? '#9a7f5e';
      ctx.lineWidth = 48;
      ctx.beginPath();
      route.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      // Subtle worn center track
      ctx.strokeStyle = 'rgba(222, 198, 160, 0.24)';
      ctx.lineWidth = 18;
      ctx.beginPath();
      route.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      // Scattered pebbles, stepping stones & edge grass tufts
      for (let i = 0; i < route.length - 1; i++) {
        const a = route[i];
        const b = route[i + 1];
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const steps = Math.floor(dist / 34);
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          const bx = a.x + (b.x - a.x) * t;
          const by = a.y + (b.y - a.y) * t;
          const sx = bx + ((s % 3) - 1) * 9;
          const sy = by + (s % 2 === 0 ? 1 : -1) * 7;
          ctx.fillStyle = s % 2 === 0 ? 'rgba(128, 115, 98, 0.6)' : 'rgba(182, 166, 142, 0.5)';
          ctx.beginPath();
          ctx.ellipse(sx, sy, 5.5, 4, (s * 0.7) % Math.PI, 0, Math.PI * 2);
          ctx.fill();

          // Grass tuft along path edge
          if (s % 2 === 0) {
            const side = s % 4 === 0 ? 1 : -1;
            const tx = bx + side * 29;
            const ty = by + ((s % 3) - 1) * 8;
            ctx.strokeStyle = 'rgba(84, 138, 72, 0.65)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(tx - 3, ty - 6);
            ctx.moveTo(tx, ty);
            ctx.lineTo(tx + 3, ty - 5);
            ctx.stroke();
          }
        }
      }
    }
    ctx.restore();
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
      case 'tree': {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(0, 6, 28 * s, 13 * s, 0, 0, Math.PI * 2);
        ctx.fill();

        // Trunk with bark shading
        ctx.fillStyle = '#4e3523';
        ctx.fillRect(-7 * s, -24 * s, 14 * s, 28 * s);
        ctx.fillStyle = '#6b4a33';
        ctx.fillRect(-4 * s, -24 * s, 5 * s, 28 * s);

        // Layered leafy canopy
        ctx.fillStyle = '#244a2c';
        ctx.beginPath();
        ctx.arc(0, -38 * s, 31 * s, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#32663c';
        ctx.beginPath();
        ctx.arc(-4 * s, -44 * s, 25 * s, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#4a8b54';
        ctx.beginPath();
        ctx.arc(-9 * s, -50 * s, 15 * s, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'pine': {
        ctx.fillStyle = 'rgba(0,0,0,0.26)';
        ctx.beginPath();
        ctx.ellipse(0, 6, 24 * s, 11 * s, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#4a3222';
        ctx.fillRect(-5 * s, -16 * s, 10 * s, 20 * s);

        const layers = [
          { y: -12, w: 30, h: 34, color: '#183526', hi: '#214834' },
          { y: -32, w: 23, h: 30, color: '#1f4431', hi: '#2a5a41' },
          { y: -50, w: 17, h: 26, color: '#28563f', hi: '#367254' },
        ];
        for (const l of layers) {
          ctx.fillStyle = l.color;
          ctx.beginPath();
          ctx.moveTo(0, (l.y - l.h) * s);
          ctx.lineTo(l.w * s, l.y * s);
          ctx.lineTo(-l.w * s, l.y * s);
          ctx.closePath();
          ctx.fill();

          // Left sunlit highlight
          ctx.fillStyle = l.hi;
          ctx.beginPath();
          ctx.moveTo(0, (l.y - l.h) * s);
          ctx.lineTo(0, l.y * s);
          ctx.lineTo(-l.w * s, l.y * s);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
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
      case 'bench': {
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.fillRect(-26, -2, 52, 10);
        // Iron legs
        ctx.fillStyle = '#2b2d42';
        ctx.fillRect(-22, -10, 4, 12);
        ctx.fillRect(18, -10, 4, 12);
        // Wooden slats
        ctx.fillStyle = '#7f5539';
        ctx.fillRect(-24, -14, 48, 10);
        ctx.fillStyle = '#9c6644';
        ctx.fillRect(-24, -22, 48, 7);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-24, -18);
        ctx.lineTo(24, -18);
        ctx.stroke();
        break;
      }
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
      case 'campfire': {
        const flicker = 0.8 + 0.2 * Math.sin(time * 12);
        const rad = ctx.createRadialGradient(0, -8, 4, 0, -8, 70);
        rad.addColorStop(0, `rgba(255, 145, 50, ${0.45 * flicker})`);
        rad.addColorStop(1, 'rgba(255, 145, 50, 0)');
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(0, -8, 70, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#4a3222';
        ctx.fillRect(-14, -4, 28, 6);
        ctx.fillStyle = '#ff6b35';
        ctx.beginPath();
        ctx.moveTo(0, -24 * flicker);
        ctx.lineTo(9, -2);
        ctx.lineTo(-9, -2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(0, -16 * flicker);
        ctx.lineTo(5, -2);
        ctx.lineTo(-5, -2);
        ctx.closePath();
        ctx.fill();
        break;
      }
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
    const blinking = blinkCycle > 3.45;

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

    const armAngle = moving ? Math.sin(walkPhase) * 0.65 : Math.sin(time * 2.4) * 0.12;

    // Back arm (swings opposite to front arm)
    drawArm(-8.5, -22 - bob, 0.22 + armAngle);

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
    drawArm(8.5, -22 - bob, -0.22 - armAngle);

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

  private drawMiniMap(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    player: Player,
    memories: PhotoMemory[]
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
