// Unit classes and the two forces. Each class has a distinct silhouette
// (glyph + colour + shape in render.js), a job, and one signature ability
// designed to combine with the others: Mark feeds the archer, Shield Wall
// holds the bridge, Tide Splash breaks a clump the lancer then charges.

export const CLASSES = {
  shield: {
    label: "Shieldbearer", glyph: "🛡", colour: "#4a90c2", hp: 30, move: 4, atk: 8, def: 4,
    minRange: 1, maxRange: 1, speed: 4,
    ability: { name: "Shield Wall", cooldown: 3, kind: "self",
      text: "Guard self and adjacent allies: −3 damage taken until next round." },
  },
  lancer: {
    label: "Lancer", glyph: "♞", colour: "#c27a3a", hp: 24, move: 6, atk: 11, def: 2,
    minRange: 1, maxRange: 1, speed: 7,
    ability: { name: "Piercing Thrust", cooldown: 3, kind: "enemy", range: 2,
      text: "Strike within 2 tiles for +4 damage, ignoring cover." },
  },
  archer: {
    label: "Causeway Archer", glyph: "🏹", colour: "#58a05a", hp: 19, move: 5, atk: 10, def: 1,
    minRange: 2, maxRange: 3, speed: 6,
    ability: { name: "Pinning Volley", cooldown: 3, kind: "tile", range: 3,
      text: "Arrows rain on a 3×3 patch: 5 damage, units there lose 2 move next turn." },
  },
  mage: {
    label: "Tide-Mage", glyph: "🌊", colour: "#7a5fc0", hp: 18, move: 4, atk: 9, def: 1,
    minRange: 1, maxRange: 2, speed: 5,
    ability: { name: "Tide Splash", cooldown: 3, kind: "tile", range: 3,
      text: "A wave bursts on a tile: 6 damage to it and neighbours, pushing them back." },
  },
  scout: {
    label: "Salt Scout", glyph: "🦉", colour: "#c2b04a", hp: 20, move: 7, atk: 7, def: 1,
    minRange: 1, maxRange: 2, speed: 9,
    ability: { name: "Mark Prey", cooldown: 2, kind: "enemy", range: 3,
      text: "Mark an enemy: every ally gets +15% hit and +2 damage against it." },
  },
  brute: {
    label: "Raider Brute", glyph: "🪓", colour: "#b04a3a", hp: 28, move: 4, atk: 11, def: 2,
    minRange: 1, maxRange: 1, speed: 3,
    ability: { name: "Heavy Swing", cooldown: 3, kind: "enemy", range: 1, text: "+4 damage." },
  },
  skirmisher: {
    label: "Skirmisher", glyph: "🗡", colour: "#c25a7a", hp: 20, move: 6, atk: 9, def: 1,
    minRange: 1, maxRange: 1, speed: 8,
    ability: { name: "Hamstring", cooldown: 3, kind: "enemy", range: 1, text: "Damage and −2 move." },
  },
  hexer: {
    label: "Hexer", glyph: "🔮", colour: "#8a4a9e", hp: 17, move: 4, atk: 9, def: 0,
    minRange: 1, maxRange: 2, speed: 5,
    ability: { name: "Salt Hex", cooldown: 3, kind: "enemy", range: 3, text: "Damage, ignoring defence." },
  },
  raiderArcher: {
    label: "Raider Archer", glyph: "🎯", colour: "#a05a3a", hp: 18, move: 5, atk: 9, def: 1,
    minRange: 2, maxRange: 3, speed: 6,
    ability: { name: "Volley", cooldown: 3, kind: "tile", range: 3, text: "Area damage." },
  },
  leader: {
    label: "Raider Captain", glyph: "👑", colour: "#d43a2e", hp: 36, move: 5, atk: 12, def: 3,
    minRange: 1, maxRange: 1, speed: 6,
    ability: { name: "Rallying Roar", cooldown: 3, kind: "self",
      text: "Heals nearby raiders for 5 and steels them (+1 defence)." },
  },
};

let nextId = 1;
export function makeUnit(cls, name, side, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name, side, x, y,
    label: c.label, glyph: c.glyph, colour: c.colour,
    maxHp: c.hp, hp: c.hp, move: c.move, atk: c.atk, def: c.def,
    minRange: c.minRange, maxRange: c.maxRange, speed: c.speed,
    ability: c.ability, cooldown: 0,
    moved: false, acted: false, movedTiles: 0,
    marked: false, guarded: false, slowed: 0, steeled: 0,
    flash: 0, shakeX: 0, dying: 0, bobSeed: Math.random() * 6.28,
  };
}

export function makeForces(mapIndex) {
  nextId = 1;
  const harder = mapIndex > 0;
  const player = [
    makeUnit("shield", "Bram", "player", 3, 4),
    makeUnit("lancer", "Sera", "player", 2, 6),
    makeUnit("archer", "Wren", "player", 1, 2),
    makeUnit("mage", "Nia", "player", 2, 3),
    makeUnit("scout", "Pip", "player", 3, 1),
  ];
  const enemy = [
    makeUnit("leader", "Captain Vex", "enemy", 9, 4),
    makeUnit("brute", "Ghor", "enemy", 8, 2),
    makeUnit("brute", "Madda", "enemy", 8, 6),
    makeUnit("skirmisher", "Fen", "enemy", 7, 3),
    makeUnit("skirmisher", "Rook", "enemy", 7, 5),
    makeUnit("hexer", "Old Silt", "enemy", 10, 3),
    makeUnit("raiderArcher", "Tamsin", "enemy", 10, 6),
  ];
  if (harder) for (const u of enemy) { u.maxHp += 4; u.hp += 4; u.atk += 1; }
  return [...player, ...enemy];
}
