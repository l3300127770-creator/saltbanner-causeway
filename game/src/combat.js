// Combat maths and resolution. The forecast shown to the player before
// committing is computed by exactly the code that resolves the attack,
// so the preview never lies: hit chance, cover, mark, charge and counter.
import { terrainAt, manhattan, effectiveMaxRange } from "./board.js";

export function isRanged(unit) { return unit.maxRange > 1; }

// Why a shot is hard/easy, as short labelled modifiers for the preview panel.
export function forecast(state, attacker, defender, opts = {}) {
  const map = state.map;
  const dTerr = terrainAt(map, defender.x, defender.y);
  const aTerr = terrainAt(map, attacker.x, attacker.y);
  const mods = [];
  let hit = isRanged(attacker) ? 82 : 88;
  if (dTerr.cover > 0) {
    const c = isRanged(attacker) ? dTerr.cover : Math.round(dTerr.cover / 2);
    hit -= c; mods.push([`${dTerr.name} cover`, -c]);
  }
  if (dTerr.cover < 0) { hit -= dTerr.cover; mods.push(["Exposed in marsh", -dTerr.cover]); }
  if (aTerr.high) { hit += 10; mods.push(["High ground", 10]); }
  if (defender.marked && attacker.side === "player") { hit += 15; mods.push(["Marked prey", 15]); }
  if (defender.guarded) { hit -= 8; mods.push(["Shield Wall", -8]); }
  if (opts.ignoreCover) { hit = Math.max(hit, 90); mods.push(["Ignores cover", 0]); }
  hit = Math.max(15, Math.min(98, hit));

  let dmg = attacker.atk + (opts.bonus || 0);
  const charge = attacker.cls === "lancer" && attacker.movedTiles >= 3;
  if (charge) { dmg += 3; mods.push(["Charge (moved 3+)", 3]); }
  if (defender.marked && attacker.side === "player") { dmg += 2; mods.push(["Mark bonus", 2]); }
  const armour = opts.ignoreDefence ? 0 : defender.def + dTerr.def + (defender.steeled || 0);
  dmg = Math.max(1, dmg - armour);
  if (defender.guarded) dmg = Math.max(1, dmg - 3);

  const dist = manhattan(attacker, defender);
  const canCounter = defender.hp > 0 && dist >= defender.minRange &&
    dist <= effectiveMaxRange(map, defender) && !opts.noCounter;
  const counterDmg = canCounter
    ? Math.max(1, Math.round((defender.atk - attacker.def) * 0.6)) : 0;
  return {
    hit, dmgMin: Math.max(1, dmg - 1), dmgMax: dmg + 1, dmg,
    mods, canCounter, counterDmg,
    lethal: dmg - 1 >= defender.hp, maybeLethal: dmg + 1 >= defender.hp,
  };
}

export function addFloater(state, x, y, text, colour, big = false) {
  state.floaters.push({ x, y, text, colour, big, born: performance.now(), life: 1300 });
}

export function log(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 7);
}

// Apply damage, handle death, stats and feedback. Returns true if killed.
export function dealDamage(state, source, target, amount, label) {
  target.hp = Math.max(0, target.hp - amount);
  target.flash = 1;
  if (source && source.side === "player") state.stats.damageDealt += amount;
  addFloater(state, target.x, target.y, `−${amount}`, target.side === "player" ? "#ff9a8a" : "#ffd76a", amount >= 10);
  log(state, `${label}: ${target.name} takes ${amount} (${target.hp}/${target.maxHp} HP).`);
  if (target.hp <= 0) {
    target.dying = 1;
    target.marked = false;
    addFloater(state, target.x, target.y - 0.4, "DOWN!", "#ffffff", true);
    log(state, `☠ ${target.name} is down!`);
    if (target.side === "player") state.stats.unitsLost++;
    return true;
  }
  return false;
}

// One attack with its hit roll shown. Misses say why, in the log.
export function resolveAttack(state, attacker, defender, opts = {}) {
  const f = forecast(state, attacker, defender, opts);
  const roll = state.rng.roll100();
  const label = opts.label || `${attacker.name} → ${defender.name}`;
  if (roll > f.hit) {
    const coverMod = f.mods.find(([n]) => n.includes("cover"));
    const reason = coverMod ? ` — ${coverMod[0].toLowerCase()} turned it aside`
      : defender.guarded ? " — the Shield Wall held" : "";
    addFloater(state, defender.x, defender.y, "MISS", "#cfd8cc");
    log(state, `${label}: rolled ${roll} vs ${f.hit}% — missed${reason}.`);
    return { hit: false, killed: false, roll, forecast: f };
  }
  const amount = Math.max(1, f.dmg + state.rng.int(-1, 1));
  const killed = dealDamage(state, attacker, defender, amount,
    `${label} (rolled ${roll} vs ${f.hit}%)`);
  let countered = false;
  if (!killed && f.canCounter && !opts.noCounter) {
    countered = true;
    const cRoll = state.rng.roll100();
    if (cRoll <= 75) {
      dealDamage(state, defender, attacker, f.counterDmg, `↩ ${defender.name} counters`);
    } else {
      addFloater(state, attacker.x, attacker.y, "MISS", "#cfd8cc");
      log(state, `↩ ${defender.name}'s counter missed (rolled ${cRoll}).`);
    }
  }
  return { hit: true, killed, roll, forecast: f, countered };
}
