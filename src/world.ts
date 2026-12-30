import type { Rect, WorldProp, Zone } from './types';

export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1680;

export const ZONES: Zone[] = [
  {
    id: 'meadow',
    name: 'Sunlit Meadow',
    x: 0,
    y: 720,
    width: 1260,
    height: 960,
    groundColor: '#3f6a48',
    accentColor: '#7fb069',
  },
  {
    id: 'lakeside',
    name: 'Lakeside Pier',
    x: 1260,
    y: 720,
    width: 1140,
    height: 960,
    groundColor: '#3a624a',
    accentColor: '#4ea8de',
  },
  {
    id: 'pinewood',
    name: 'Pinewood Trail',
    x: 0,
    y: 0,
    width: 1260,
    height: 720,
    groundColor: '#2d4d3a',
    accentColor: '#52796f',
  },
  {
    id: 'overlook',
    name: 'Starlight Overlook',
    x: 1260,
    y: 0,
    width: 1140,
    height: 720,
    groundColor: '#28364a',
    accentColor: '#9fb4d6',
  },
];

// Winding path waypoints (drawn as connected rounded paths)
export const PATH_ROUTES: Array<Array<{ x: number; y: number }>> = [
  [
    { x: 420, y: 980 },
    { x: 540, y: 860 },
    { x: 760, y: 940 },
    { x: 960, y: 1080 },
    { x: 1280, y: 1180 },
    { x: 1580, y: 1290 },
  ],
  [
    { x: 760, y: 940 },
    { x: 760, y: 680 },
    { x: 660, y: 400 },
    { x: 960, y: 310 },
    { x: 1220, y: 290 },
    { x: 1510, y: 360 },
  ],
  [
    { x: 1510, y: 360 },
    { x: 1480, y: 760 },
    { x: 1580, y: 1160 },
  ],
];

// Ocean shoreline curve: continuous from top (y=0) to bottom (y=WORLD_HEIGHT)
export function getOceanStartX(y: number): number {
  const t = Math.max(0, Math.min(1, y / WORLD_HEIGHT));
  return 2280 - Math.pow(t, 1.35) * 410 + Math.sin(y * 0.009) * 26;
}

// Sandy beach starts ~185px inland from the ocean water edge
export function getSandStartX(y: number): number {
  return getOceanStartX(y) - 185 + Math.cos(y * 0.012) * 16;
}

// Kept for minimap bounds reference
export const LAKE_RECT: Rect = {
  x: 1860,
  y: 0,
  width: 540,
  height: 1680,
};

// Wooden pier extending out over the ocean (walkable!)
export const PIER_RECT: Rect = {
  x: 1730,
  y: 1245,
  width: 420,
  height: 90,
};

// Stone terrace inland at Starlight Overlook
export const TERRACE_RECT: Rect = {
  x: 1500,
  y: 240,
  width: 460,
  height: 390,
};

export function createWorldProps(): WorldProp[] {
  const props: WorldProp[] = [];

  // Meadow trees & flowers
  const meadowTrees: Array<[number, number, number]> = [
    [180, 820, 1.1],
    [240, 1150, 1.0],
    [320, 1460, 1.2],
    [620, 1340, 1.05],
    [1040, 1440, 1.15],
    [1140, 860, 1.0],
    [400, 740, 0.95],
  ];
  for (const [x, y, scale] of meadowTrees) {
    props.push({ kind: 'tree', x, y, scale, collides: true, colliderRadius: 24 * scale });
  }

  // Wildflowers in Meadow
  for (let i = 0; i < 38; i++) {
    const fx = 140 + ((i * 193) % 1050);
    const fy = 780 + ((i * 137) % 800);
    props.push({ kind: 'flower', x: fx, y: fy, scale: 0.8 + (i % 3) * 0.2 });
  }

  // Benches & signposts
  props.push({ kind: 'bench', x: 870, y: 1090, collides: true, colliderRadius: 22 });
  props.push({ kind: 'signpost', x: 700, y: 900, collides: true, colliderRadius: 14, label: 'Trail Hub' });
  props.push({ kind: 'lantern', x: 640, y: 940, collides: true, colliderRadius: 10 });
  props.push({ kind: 'lantern', x: 1730, y: 1235, collides: true, colliderRadius: 10 });
  props.push({ kind: 'lantern', x: 1730, y: 1345, collides: true, colliderRadius: 10 });

  // Pinewood Trail pines, cabin & campfire
  const pines: Array<[number, number, number]> = [
    [150, 160, 1.15],
    [310, 210, 1.0],
    [220, 480, 1.2],
    [460, 180, 1.1],
    [820, 150, 1.25],
    [1040, 170, 1.05],
    [1250, 480, 1.1],
    [480, 560, 1.0],
    [980, 550, 1.15],
  ];
  for (const [x, y, scale] of pines) {
    props.push({ kind: 'pine', x, y, scale, collides: true, colliderRadius: 22 * scale });
  }

  props.push({ kind: 'cabin', x: 560, y: 260, collides: true, colliderRadius: 54 });
  props.push({ kind: 'campfire', x: 690, y: 390, collides: true, colliderRadius: 18 });
  props.push({ kind: 'rock', x: 1090, y: 290, scale: 1.1, collides: true, colliderRadius: 20 });
  props.push({ kind: 'rock', x: 1220, y: 230, scale: 0.9, collides: true, colliderRadius: 16 });

  // Coastal reeds & beach lanterns
  const reeds: Array<[number, number]> = [
    [1690, 960],
    [1665, 1120],
    [1680, 1410],
    [1720, 1540],
  ];
  for (const [x, y] of reeds) {
    props.push({ kind: 'reed', x, y });
  }
  props.push({ kind: 'bench', x: 1640, y: 1200, collides: true, colliderRadius: 22 });

  // Overlook lanterns & rocks (on inland terrace)
  props.push({ kind: 'lantern', x: 1520, y: 265, collides: true, colliderRadius: 10 });
  props.push({ kind: 'lantern', x: 1940, y: 265, collides: true, colliderRadius: 10 });
  props.push({ kind: 'lantern', x: 1520, y: 605, collides: true, colliderRadius: 10 });
  props.push({ kind: 'lantern', x: 1940, y: 605, collides: true, colliderRadius: 10 });
  props.push({ kind: 'bench', x: 1730, y: 280, collides: true, colliderRadius: 22 });
  props.push({ kind: 'rock', x: 1360, y: 220, scale: 1.2, collides: true, colliderRadius: 22 });

  return props;
}

export function getZoneAt(x: number, y: number): Zone {
  for (const zone of ZONES) {
    if (x >= zone.x && x < zone.x + zone.width && y >= zone.y && y < zone.y + zone.height) {
      return zone;
    }
  }
  return ZONES[0];
}

export function isPointInRect(x: number, y: number, rect: Rect, padding = 0): boolean {
  return (
    x >= rect.x - padding &&
    x <= rect.x + rect.width + padding &&
    y >= rect.y - padding &&
    y <= rect.y + rect.height + padding
  );
}

export function isBlocked(x: number, y: number, radius: number, props: WorldProp[]): boolean {
  if (x - radius < 24 || x + radius > WORLD_WIDTH - 24) return true;
  if (y - radius < 24 || y + radius > WORLD_HEIGHT - 24) return true;

  // Ocean water collision (unless standing on the wooden pier)
  if (x + radius * 0.4 > getOceanStartX(y) && !isPointInRect(x, y, PIER_RECT, -4)) {
    return true;
  }

  for (const prop of props) {
    if (!prop.collides || !prop.colliderRadius) continue;
    const dx = x - prop.x;
    const dy = y - prop.y;
    const minDist = radius + prop.colliderRadius;
    if (dx * dx + dy * dy < minDist * minDist) {
      return true;
    }
  }

  return false;
}
