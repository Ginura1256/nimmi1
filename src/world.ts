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

type Point = { x: number; y: number };

export const ROAD_WIDTH = 44;

// Round clearing in the middle of the map where the boy sits; the main trails meet here
export const PLAZA = { x: 1230, y: 830, radius: 62 };

// Trail waypoints as [x, y]. Trails that share a waypoint form a junction.
const TRAILS: Array<Array<[number, number]>> = [
  // Meadow start -> plaza
  [[420, 980], [520, 905], [630, 865], [735, 850], [880, 885], [1010, 910], [1110, 925], [1180, 885], [1230, 830]],
  // Plaza -> pier
  [[1230, 830], [1340, 850], [1480, 880], [1575, 960], [1605, 1080], [1580, 1180], [1595, 1255], [1660, 1287], [1745, 1290]],
  // Plaza -> stone terrace
  [[1230, 830], [1250, 740], [1290, 645], [1300, 550], [1315, 450], [1410, 350], [1515, 370]],
  // Terrace trail -> campfire -> cabin door
  [[1315, 450], [1230, 385], [1130, 355], [1000, 345], [880, 350], [780, 385], [705, 450], [625, 420], [582, 355], [562, 290]],
  // Campfire -> meadow
  [[705, 450], [700, 560], [655, 670], [615, 770], [630, 865]],
  // Southern loop: meadow start -> lakeside
  [[420, 980], [385, 1080], [370, 1200], [385, 1320], [450, 1400], [560, 1425], [700, 1420], [820, 1415], [930, 1365], [1040, 1325], [1140, 1285], [1240, 1235], [1350, 1200], [1480, 1200], [1580, 1180]],
  // Plaza -> southern loop
  [[1180, 885], [1150, 965], [1115, 1060], [1100, 1170], [1140, 1285]],
];

/** Catmull-Rom spline through the waypoints, sampled into short segments. */
function smoothTrail(trail: Array<[number, number]>): Point[] {
  const steps = 10;
  const points: Point[] = [];
  for (let i = 0; i < trail.length - 1; i++) {
    const p0 = trail[Math.max(0, i - 1)];
    const p1 = trail[i];
    const p2 = trail[i + 1];
    const p3 = trail[Math.min(trail.length - 1, i + 2)];
    const at = (axis: 0 | 1, t: number) =>
      0.5 *
      (2 * p1[axis] +
        (p2[axis] - p0[axis]) * t +
        (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t * t +
        (3 * p1[axis] - p0[axis] - 3 * p2[axis] + p3[axis]) * t * t * t);
    for (let s = 0; s < steps; s++) points.push({ x: at(0, s / steps), y: at(1, s / steps) });
  }
  const [x, y] = trail[trail.length - 1];
  points.push({ x, y });
  return points;
}

export const PATH_ROUTES: Point[][] = TRAILS.map(smoothTrail);

export function distanceToRoad(x: number, y: number): number {
  let best = Math.hypot(x - PLAZA.x, y - PLAZA.y) - PLAZA.radius + ROAD_WIDTH / 2;
  for (const route of PATH_ROUTES) {
    for (const p of route) best = Math.min(best, Math.hypot(x - p.x, y - p.y));
  }
  return best;
}

// Ocean shoreline curve: continuous from top (y=0) to bottom (y=WORLD_HEIGHT)
export function getOceanStartX(y: number): number {
  const t = Math.max(0, Math.min(1, y / WORLD_HEIGHT));
  return 2280 - Math.pow(t, 1.35) * 410 + Math.sin(y * 0.009) * 26;
}

// Sandy beach starts ~185px inland from the ocean water edge
export function getSandStartX(y: number): number {
  return getOceanStartX(y) - 185 + Math.cos(y * 0.012) * 16;
}

// Dense forest wall along the left, top and bottom of the land. Each function returns how
// far the forest reaches in from that side; the waves keep the tree line looking natural.
export const FOREST_DEPTH = {
  left: (y: number) => 98 + Math.sin(y * 0.011) * 13 + Math.sin(y * 0.029) * 7,
  top: (x: number) => 104 + Math.sin(x * 0.009 + 1) * 13 + Math.sin(x * 0.026) * 7,
  bottom: (x: number) => 104 + Math.sin(x * 0.01 + 2) * 14 + Math.sin(x * 0.024) * 7,
};

/** True inside the forest wall. A positive margin widens it, a negative one narrows it. */
export function isInForest(x: number, y: number, margin = 0): boolean {
  if (x > getSandStartX(y) - 20 + margin) return false;
  return (
    x < FOREST_DEPTH.left(y) + margin ||
    y < FOREST_DEPTH.top(x) + margin ||
    y > WORLD_HEIGHT - FOREST_DEPTH.bottom(x) - margin
  );
}

export interface ForestPlant {
  x: number;
  y: number;
  scale: number;
  kind: 'oak' | 'elm' | 'pine' | 'blossom' | 'bush';
}

/** Tightly packed trees filling the forest wall, with bushes along its inner edge. */
export function createForest(): ForestPlant[] {
  const plants: ForestPlant[] = [];
  let seed = 11;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Rows continue below the map so the bottom edge is filled with treetops
  let row = 0;
  for (let gy = 6; gy < WORLD_HEIGHT + 80; gy += 31) {
    row++;
    for (let gx = row % 2 === 0 ? -8 : 16; gx < WORLD_WIDTH; gx += 48) {
      const x = gx + (rand() - 0.5) * 18;
      const y = gy + (rand() - 0.5) * 12;
      const pick = rand();
      const scale = 0.85 + rand() * 0.35;
      if (!isInForest(x, y, -16)) continue;
      const kind = pick < 0.42 ? 'oak' : pick < 0.7 ? 'elm' : pick < 0.95 ? 'pine' : 'blossom';
      plants.push({ x, y, scale, kind });
    }
  }

  const addBush = (x: number, y: number) => {
    // Skip the corners, where two sides of the wall overlap
    if (isInForest(x, y, 2) && !isInForest(x, y, -14)) {
      plants.push({ x, y, scale: 0.8 + rand() * 0.45, kind: 'bush' });
    }
  };
  for (let y = 0; y < WORLD_HEIGHT; y += 25) addBush(FOREST_DEPTH.left(y) - 6, y);
  for (let x = 0; x < WORLD_WIDTH; x += 27) {
    addBush(x, FOREST_DEPTH.top(x) - 5);
    addBush(x + 12, WORLD_HEIGHT - FOREST_DEPTH.bottom(x + 12) + 7);
  }
  return plants;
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
    if (isInForest(fx, fy, 14)) continue;
    if (distanceToRoad(fx, fy) < ROAD_WIDTH / 2 + 8) continue;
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

  if (isInForest(x, y, radius)) return true;
  // Stop earlier at the bottom, where the treetops would otherwise hide her
  if (isInForest(x, y + 62, radius)) return true;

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
