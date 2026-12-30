import type { PhotoMemory, ZoneId } from './types';

function makeIllustratedPhoto(
  topColor: string,
  bottomColor: string,
  sunColor: string,
  silhouette: 'mountains' | 'lake' | 'trees' | 'stars' | 'cabin' | 'flowers',
  label: string
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 440;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, topColor);
  grad.addColorStop(1, bottomColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Sun / Moon
  ctx.fillStyle = sunColor;
  ctx.beginPath();
  ctx.arc(470, 115, 48, 0, Math.PI * 2);
  ctx.fill();

  if (silhouette === 'stars') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 45; i++) {
      const sx = ((i * 137) % 600) + 20;
      const sy = ((i * 89) % 210) + 18;
      ctx.fillRect(sx, sy, (i % 3) + 1, (i % 3) + 1);
    }
  }

  // Horizon hills
  ctx.fillStyle = 'rgba(18, 24, 34, 0.45)';
  ctx.beginPath();
  ctx.moveTo(0, 310);
  ctx.quadraticCurveTo(160, 230, 330, 290);
  ctx.quadraticCurveTo(490, 235, 640, 285);
  ctx.lineTo(640, 440);
  ctx.lineTo(0, 440);
  ctx.closePath();
  ctx.fill();

  if (silhouette === 'mountains') {
    ctx.fillStyle = '#202b3a';
    ctx.beginPath();
    ctx.moveTo(0, 360);
    ctx.lineTo(130, 210);
    ctx.lineTo(250, 320);
    ctx.lineTo(390, 180);
    ctx.lineTo(540, 330);
    ctx.lineTo(640, 250);
    ctx.lineTo(640, 440);
    ctx.lineTo(0, 440);
    ctx.closePath();
    ctx.fill();
  } else if (silhouette === 'lake') {
    ctx.fillStyle = 'rgba(255, 224, 166, 0.35)';
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(425 - i * 10, 295 + i * 14, 90 + i * 20, 4);
    }
    ctx.fillStyle = '#19222d';
    ctx.fillRect(0, 330, 230, 16);
    ctx.fillRect(195, 346, 12, 50);
  } else if (silhouette === 'trees' || silhouette === 'cabin') {
    ctx.fillStyle = '#14201b';
    for (let x = 30; x < 620; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 380);
      ctx.lineTo(x + 26, 235 + (x % 40));
      ctx.lineTo(x + 52, 380);
      ctx.closePath();
      ctx.fill();
    }
    if (silhouette === 'cabin') {
      ctx.fillStyle = '#2f2119';
      ctx.fillRect(250, 290, 140, 95);
      ctx.fillStyle = '#f8c56b';
      ctx.fillRect(275, 320, 34, 34);
      ctx.fillRect(330, 320, 34, 34);
    }
  } else if (silhouette === 'flowers') {
    const colors = ['#ffd166', '#ef476f', '#ffffff', '#ff9f1c'];
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.arc((i * 53) % 620 + 10, 320 + ((i * 29) % 100), 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle film grain / label stamp
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(label, 24, 412);

  return canvas.toDataURL('image/png');
}

export function createInitialMemories(): PhotoMemory[] {
  return [
    {
      id: 'mem-1',
      title: 'Golden Meadow Afternoon',
      caption: 'Where our walk began — warm breeze, wildflowers, and nowhere to rush.',
      date: 'Spring 2024',
      zoneId: 'meadow',
      zoneName: 'Sunlit Meadow',
      x: 520,
      y: 820,
      imageUrl: makeIllustratedPhoto('#ff9a62', '#fce38a', '#fff6cc', 'flowers', 'MEADOW • 01'),
      discovered: false,
    },
    {
      id: 'mem-2',
      title: 'The Old Wooden Bench',
      caption: 'We sat here for an hour just watching the clouds drift across the valley.',
      date: 'May 2024',
      zoneId: 'meadow',
      zoneName: 'Sunlit Meadow',
      x: 910,
      y: 1090,
      imageUrl: makeIllustratedPhoto('#6ec3f4', '#d8f3dc', '#fff3b0', 'trees', 'MEADOW • 02'),
      discovered: false,
    },
    {
      id: 'mem-3',
      title: 'Sunset on the Pier',
      caption: 'The lake turned to copper and gold right before the streetlights came on.',
      date: 'July 2024',
      zoneId: 'lakeside',
      zoneName: 'Lakeside Pier',
      x: 1620,
      y: 1320,
      imageUrl: makeIllustratedPhoto('#ff6b6b', '#feca57', '#fff5d6', 'lake', 'LAKESIDE • 03'),
      discovered: false,
    },
    {
      id: 'mem-4',
      title: 'Ripples & Quiet Water',
      caption: 'Skipping stones at the edge of the dock until the sky faded to indigo.',
      date: 'August 2024',
      zoneId: 'lakeside',
      zoneName: 'Lakeside Pier',
      x: 2040,
      y: 1120,
      imageUrl: makeIllustratedPhoto('#355c7d', '#f67280', '#ffdfb3', 'lake', 'LAKESIDE • 04'),
      discovered: false,
    },
    {
      id: 'mem-5',
      title: 'Campfire in the Pines',
      caption: 'Cedar smoke, warm mugs, and sparks rising into the tall evergreens.',
      date: 'October 2024',
      zoneId: 'pinewood',
      zoneName: 'Pinewood Trail',
      x: 640,
      y: 340,
      imageUrl: makeIllustratedPhoto('#2c3e50', '#d35400', '#f9ca24', 'cabin', 'PINEWOOD • 05'),
      discovered: false,
    },
    {
      id: 'mem-6',
      title: 'Misty Ridge Morning',
      caption: 'Early hike above the treeline while the fog was still asleep.',
      date: 'November 2024',
      zoneId: 'pinewood',
      zoneName: 'Pinewood Trail',
      x: 1150,
      y: 260,
      imageUrl: makeIllustratedPhoto('#4b6584', '#a5b1c2', '#fed330', 'mountains', 'PINEWOOD • 06'),
      discovered: false,
    },
    {
      id: 'mem-7',
      title: 'Lanterns at the Overlook',
      caption: 'Warm amber light at the stone terrace overlooking the whole map.',
      date: 'December 2024',
      zoneId: 'overlook',
      zoneName: 'Starlight Overlook',
      x: 1850,
      y: 320,
      imageUrl: makeIllustratedPhoto('#141e30', '#243b55', '#f8e9a1', 'stars', 'OVERLOOK • 07'),
      discovered: false,
    },
    {
      id: 'mem-8',
      title: 'Midnight Constellations',
      caption: 'Our favorite spot to look up and count shooting stars.',
      date: 'Winter 2024',
      zoneId: 'overlook',
      zoneName: 'Starlight Overlook',
      x: 2120,
      y: 560,
      imageUrl: makeIllustratedPhoto('#0f0c29', '#302b63', '#ffffff', 'stars', 'OVERLOOK • 08'),
      discovered: false,
    },
  ];
}

export function pickSpotForCustomPhoto(
  index: number,
  worldWidth: number,
  worldHeight: number
): { x: number; y: number; zoneId: ZoneId; zoneName: string } {
  const spots: Array<{ x: number; y: number; zoneId: ZoneId; zoneName: string }> = [
    { x: 740, y: 920, zoneId: 'meadow', zoneName: 'Sunlit Meadow' },
    { x: 1380, y: 1180, zoneId: 'lakeside', zoneName: 'Lakeside Pier' },
    { x: 890, y: 440, zoneId: 'pinewood', zoneName: 'Pinewood Trail' },
    { x: 1700, y: 460, zoneId: 'overlook', zoneName: 'Starlight Overlook' },
    { x: 460, y: 1180, zoneId: 'meadow', zoneName: 'Sunlit Meadow' },
    { x: 1880, y: 1380, zoneId: 'lakeside', zoneName: 'Lakeside Pier' },
  ];
  const base = spots[index % spots.length];
  const ring = Math.floor(index / spots.length);
  const offsetX = ((index % 3) - 1) * 75 * (ring + 1);
  const offsetY = (ring % 2 === 0 ? 1 : -1) * 55 * ring;
  return {
    x: Math.max(120, Math.min(worldWidth - 120, base.x + offsetX)),
    y: Math.max(120, Math.min(worldHeight - 120, base.y + offsetY)),
    zoneId: base.zoneId,
    zoneName: base.zoneName,
  };
}

interface ManifestEntry {
  file?: string;
  title?: string;
  caption?: string;
  date?: string;
  zone?: ZoneId;
}

const ZONE_NAMES: Record<ZoneId, string> = {
  meadow: 'Sunlit Meadow',
  lakeside: 'Lakeside Pier',
  pinewood: 'Pinewood Trail',
  overlook: 'Starlight Overlook',
};

const ZONE_SPOTS: Record<ZoneId, Array<{ x: number; y: number }>> = {
  meadow: [
    { x: 520, y: 820 },
    { x: 910, y: 1090 },
    { x: 340, y: 920 },
    { x: 640, y: 1120 },
    { x: 460, y: 1280 },
    { x: 820, y: 1340 },
    { x: 1060, y: 980 },
    { x: 760, y: 800 },
  ],
  lakeside: [
    { x: 1620, y: 1320 },
    { x: 1920, y: 1290 },
    { x: 1540, y: 1040 },
    { x: 1660, y: 1460 },
    { x: 1760, y: 860 },
    { x: 1780, y: 1080 },
    { x: 1420, y: 1280 },
    { x: 2040, y: 1290 },
  ],
  pinewood: [
    { x: 640, y: 340 },
    { x: 1150, y: 260 },
    { x: 360, y: 360 },
    { x: 880, y: 420 },
    { x: 540, y: 500 },
    { x: 1060, y: 440 },
    { x: 300, y: 600 },
    { x: 720, y: 180 },
  ],
  overlook: [
    { x: 1620, y: 320 },
    { x: 1890, y: 560 },
    { x: 1590, y: 540 },
    { x: 1850, y: 330 },
    { x: 1380, y: 420 },
    { x: 1730, y: 450 },
    { x: 1360, y: 560 },
    { x: 1790, y: 270 },
  ],
};

function isVideoFile(name: string): boolean {
  return /\.(mp4|webm|mov|m4v)$/i.test(name);
}

export async function loadManifestMemories(
  worldWidth: number,
  worldHeight: number
): Promise<PhotoMemory[]> {
  const defaults = createInitialMemories();
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}photos/manifest.json`, {
      cache: 'no-cache',
    });
    if (!res.ok) return defaults;
    const entries = (await res.json()) as ManifestEntry[];
    if (!Array.isArray(entries) || entries.length === 0) return defaults;

    const zoneCounters: Record<ZoneId, number> = {
      meadow: 0,
      lakeside: 0,
      pinewood: 0,
      overlook: 0,
    };

    return entries.map((entry, idx) => {
      const base = defaults[idx];
      const file = entry.file?.trim();
      const imageUrl = file
        ? `${import.meta.env.BASE_URL}photos/${encodeURIComponent(file)}`
        : base?.imageUrl ?? defaults[idx % defaults.length].imageUrl;
      const mediaType: 'image' | 'video' = file && isVideoFile(file) ? 'video' : 'image';

      const fallbackZone = base?.zoneId ?? (['meadow', 'lakeside', 'pinewood', 'overlook'][idx % 4] as ZoneId);
      const zoneId: ZoneId = entry.zone && ZONE_NAMES[entry.zone] ? entry.zone : fallbackZone;
      const spots = ZONE_SPOTS[zoneId];
      const spotIdx = zoneCounters[zoneId]++;
      const spot = spots[spotIdx] ?? pickSpotForCustomPhoto(idx, worldWidth, worldHeight);

      return {
        id: `manifest-${idx}`,
        title: entry.title || base?.title || `Memory #${idx + 1}`,
        caption: entry.caption || base?.caption || '',
        date: entry.date || base?.date || '',
        zoneId,
        zoneName: ZONE_NAMES[zoneId],
        x: spot.x,
        y: spot.y,
        imageUrl,
        mediaType,
        discovered: false,
      };
    });
  } catch {
    return defaults;
  }
}
