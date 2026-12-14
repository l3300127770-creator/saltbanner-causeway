// The battlefield: terrain definitions, the two causeway maps, movement
// ranges (Dijkstra over terrain costs) and attack-range geometry.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 64;

export const TERRAIN = {
  ".": { name: "Salt flat", cost: 1, cover: 0, def: 0, pass: true },
  F: { name: "Reedwood", cost: 2, cover: 20, def: 1, pass: true },
  H: { name: "Hill", cost: 2, cover: 0, def: 1, pass: true, high: true },
  R: { name: "Ruin", cost: 1, cover: 20, def: 2, pass: true },
  M: { name: "Marsh", cost: 3, cover: -10, def: -1, pass: true },
  B: { name: "Bridge", cost: 1, cover: 0, def: 0, pass: true },
  "~": { name: "Tidal channel", cost: 99, cover: 0, def: 0, pass: false },
};

export const MAPS = [
  {
    name: "The Saltbanner Causeway",
    rows: [
      "..F...~~..F.",
      ".H....~~.H..",
      "....F.BB..F.",
      ".F....~~...H",
      "..R.M.~~.R..",
      "....F.~~.F..",
      ".H....BB..H.",
      "..F.M.~~..F.",
      "...H..~~.H..",
    ],
  },
  {
    name: "The Sunken Toll",
    rows: [
      ".F..H.~~.F..",
      "...F..~~..H.",
      ".R....BB....",
      "..M.F.~~.F.M",
      ".H....~~..R.",
      "....F.BB.F..",
      "..F...~~...H",
      ".M..R.~~.M..",
      "..H...~~.F..",
    ],
  },
];

export const key = (x, y) => x + "," + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(map, x, y) {
  return TERRAIN[map.rows[y][x]];
}
export function terrainChar(map, x, y) {
  return map.rows[y][x];
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Every tile a unit can reach this turn, with the cheapest path to each.
// Enemies block passage; allies may be passed but not stopped upon.
export function movementRange(map, unit, units) {
  const occupied = new Map();
  for (const u of units) if (u.hp > 0 && u !== unit) occupied.set(key(u.x, u.y), u);
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, d: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.d - b.d);
    const cur = queue.shift();
    if (cur.d > dist.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(map, nx, ny);
      if (!t.pass) continue;
      const blocker = occupied.get(key(nx, ny));
      if (blocker && blocker.side !== unit.side) continue;
      const nd = cur.d + t.cost;
      if (nd > (unit.moveEff ?? unit.move)) continue; // slowed units move less
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        queue.push({ x: nx, y: ny, d: nd });
      }
    }
  }
  const tiles = new Map();
  for (const [k, d] of dist) {
    const [x, y] = k.split(",").map(Number);
    if (occupied.has(k)) continue;
    const path = [];
    let ck = k;
    while (ck) {
      const [px, py] = ck.split(",").map(Number);
      path.unshift({ x: px, y: py });
      ck = prev.get(ck);
    }
    tiles.set(k, { x, y, cost: d, path });
  }
  return tiles;
}

// Tiles a unit could attack from where it stands (min/max range, hill bonus).
export function attackTiles(map, unit, from = unit) {
  const bonus = terrainAt(map, from.x, from.y).high && unit.maxRange > 1 ? 1 : 0;
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= unit.minRange && d <= unit.maxRange + bonus) tiles.push({ x, y });
  }
  return tiles;
}

export function effectiveMaxRange(map, unit, from = unit) {
  return unit.maxRange + (terrainAt(map, from.x, from.y).high && unit.maxRange > 1 ? 1 : 0);
}
