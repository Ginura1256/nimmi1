// New Year fireworks. Bursts live in map coordinates and are launched all around whatever
// part of the map is on screen, so they follow her wherever she walks.
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: string;
}

interface Rocket {
  x: number;
  y: number;
  burstY: number;
  color: string;
  heart: boolean;
}

interface Flash {
  x: number;
  y: number;
  age: number;
}

const COLORS = ['#ff6b8a', '#ffd166', '#7ce0ff', '#c79bff', '#8ef0a8', '#ffa45c', '#ffffff'];
const ROCKET_SPEED = 330;
const FLASH_SECONDS = 0.45;
const MAX_SPARKS = 900;
const NIGHT = 0.26;

export class Fireworks {
  private sparks: Spark[] = [];
  private rockets: Rocket[] = [];
  private flashes: Flash[] = [];
  private nextLaunch = 0;
  private launched = 0;
  private night = 0;
  private running = false;

  start(): void {
    this.running = true;
  }

  update(dt: number, camX: number, camY: number, viewW: number, viewH: number): void {
    if (!this.running) return;
    this.night = Math.min(NIGHT, this.night + dt * 0.3);

    this.nextLaunch -= dt;
    if (this.nextLaunch <= 0) {
      this.nextLaunch = 0.16 + Math.random() * 0.26;
      this.launch(camX, camY, viewW, viewH);
    }

    this.rockets = this.rockets.filter((r) => {
      r.y -= ROCKET_SPEED * dt;
      if (r.y > r.burstY) return true;
      this.burst(r);
      return false;
    });

    const drag = Math.exp(-1.7 * dt);
    this.sparks = this.sparks.filter((s) => {
      s.age += dt;
      s.vx *= drag;
      s.vy = s.vy * drag + 42 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      return s.age < s.life;
    });
    this.flashes = this.flashes.filter((f) => (f.age += dt) < FLASH_SECONDS);
  }

  private launch(camX: number, camY: number, viewW: number, viewH: number): void {
    // Take turns between left, right and centre so the whole view is covered
    const third = [0, 2, 1][this.launched % 3];
    const x = camX + ((third + Math.random()) / 3) * viewW;
    // The middle column bursts near the top, leaving the couple in clear view
    const reach = third === 1 ? 0.22 : 0.75;
    const burstY = camY + (0.06 + Math.random() * reach) * viewH;
    this.launched++;
    const heart = this.launched % 4 === 0;
    this.rockets.push({
      x,
      y: burstY + 190,
      burstY,
      heart,
      color: heart ? '#ff6b8a' : COLORS[Math.floor(Math.random() * COLORS.length)],
    });
  }

  private burst(r: Rocket): void {
    this.flashes.push({ x: r.x, y: r.burstY, age: 0 });
    const count = Math.min(r.heart ? 56 : 78, MAX_SPARKS - this.sparks.length);
    const accent = COLORS[Math.floor(Math.random() * COLORS.length)];
    const power = 150 + Math.random() * 90;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      let vx: number;
      let vy: number;
      if (r.heart) {
        vx = 16 * Math.sin(a) ** 3 * 11;
        vy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 11;
      } else {
        // An outer ring with a smaller, second-coloured ring inside
        const speed = power * (i % 3 === 0 ? 0.35 + Math.random() * 0.2 : 0.8 + Math.random() * 0.4);
        vx = Math.cos(a) * speed;
        vy = Math.sin(a) * speed;
      }
      this.sparks.push({
        x: r.x,
        y: r.burstY,
        vx,
        vy,
        age: 0,
        life: 1.3 + Math.random() * 0.8,
        size: 2.1 + Math.random() * 1.5,
        color: !r.heart && i % 3 === 0 ? accent : r.color,
      });
    }
  }

  /** Draws in screen space, on top of the map. */
  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, viewW: number, viewH: number): void {
    if (!this.running) return;
    ctx.save();
    ctx.fillStyle = `rgba(10, 12, 44, ${this.night})`;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.translate(-Math.round(camX), -Math.round(camY));
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    // Soft light thrown by each burst
    for (const f of this.flashes) {
      const strength = 0.24 * (1 - f.age / FLASH_SECONDS);
      const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 120);
      glow.addColorStop(0, `rgba(255, 236, 200, ${strength})`);
      glow.addColorStop(1, 'rgba(255, 236, 200, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(f.x - 120, f.y - 120, 240, 240);
    }

    for (const r of this.rockets) {
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x, r.y + 20);
      ctx.stroke();
    }

    for (const s of this.sparks) {
      ctx.globalAlpha = Math.min(1, (1 - s.age / s.life) * 1.6);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.12, s.y - s.vy * 0.12);
      ctx.stroke();
    }
    ctx.restore();
  }
}
