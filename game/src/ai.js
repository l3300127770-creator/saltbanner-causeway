// Enemy decision-making. Each raider scores every tile it can reach against
// every bannerfolk it could strike from there, using the same forecast the
// player sees: expected damage, kill bonus, focus on the wounded, cover and
// high ground for shooters, and a real reluctance to stand in the marsh.
import { movementRange, terrainAt, manhattan, effectiveMaxRange } from "./board.js";
import { forecast } from "./combat.js";

function tileScore(state, unit, tile) {
  const t = terrainAt(state.map, tile.x, tile.y);
  let s = t.cover * 0.12 + t.def * 1.6;
  if (t.high && unit.maxRange > 1) s += 5;
  if (t.name === "Marsh") s -= 6;
  if (t.name === "Bridge") s += 1.5; // raiders contest the crossings
  return s;
}

export function chooseEnemyAction(state, unit) {
  const foes = state.units.filter((u) => u.side === "player" && u.hp > 0);
  if (!foes.length) return null;

  // Captain Vex rallies instead of swinging when the line is bleeding.
  if (unit.cls === "leader" && unit.cooldown <= 0) {
    const hurt = state.units.filter((u) => u.side === "enemy" && u.hp > 0 &&
      u.hp < u.maxHp - 4 && manhattan(u, unit) <= 2);
    if (hurt.length >= 2) return { kind: "rally", path: [{ x: unit.x, y: unit.y }] };
  }

  const reach = movementRange(state.map, unit, state.units);
  let best = null;
  for (const tile of reach.values()) {
    const ghost = { ...unit, x: tile.x, y: tile.y, movedTiles: tile.path.length - 1 };
    for (const foe of foes) {
      const d = manhattan(ghost, foe);
      if (d < unit.minRange || d > effectiveMaxRange(state.map, unit, ghost)) continue;
      const f = forecast(state, ghost, foe);
      let score = (f.hit / 100) * f.dmg * 2 + tileScore(state, unit, tile);
      if (f.maybeLethal) score += 26;                 // finish them
      score += (1 - foe.hp / foe.maxHp) * 9;          // focus the wounded
      if (foe.cls === "mage" || foe.cls === "archer") score += 4; // hunt soft targets
      if (f.canCounter) score -= f.counterDmg * 0.9;  // respect the counter
      if (unit.maxRange > 1 && d === 1) score -= 8;   // shooters keep distance
      if (!best || score > best.score) best = { kind: "attack", tile, path: tile.path, target: foe, score };
    }
  }
  if (best) return best;

  // Nobody in reach: advance on the nearest bannerfolk, preferring cover,
  // and stop on a bridge rather than beside it when the crossing is open.
  let bestAdvance = null;
  for (const tile of reach.values()) {
    const nearest = Math.min(...foes.map((f) => manhattan(tile, f)));
    const score = -nearest * 3 + tileScore(state, unit, tile) - tile.cost * 0.15;
    if (!bestAdvance || score > bestAdvance.score) {
      bestAdvance = { kind: "advance", tile, path: tile.path, score };
    }
  }
  return bestAdvance;
}

// Order the raiders act in: fastest first, matching the turn-order bar.
export function enemyOrder(state) {
  return state.units
    .filter((u) => u.side === "enemy" && u.hp > 0)
    .sort((a, b) => b.speed - a.speed || a.id - b.id);
}
