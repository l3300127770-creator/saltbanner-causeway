// Saltbanner Causeway — game orchestration: state, selection, movement,
// abilities, the animated enemy turn, HUD, win/lose, and deterministic
// screenshot scenes (via URL hash) that pose the real game mid-battle.
import { MAPS, COLS, ROWS, key, manhattan, movementRange, attackTiles, terrainAt } from "./board.js";
import { makeForces } from "./units.js";
import { forecast, resolveAttack, dealDamage, addFloater, log } from "./combat.js";
import { chooseEnemyAction, enemyOrder } from "./ai.js";
import { drawBoard } from "./render.js";
import { bindInput } from "./input.js";
import { makeRng } from "./rng.js";
import { sfx, setMuted, isMuted } from "./audio.js";

const $ = (id) => document.getElementById(id);
const canvas = $("board");
const ctx = canvas.getContext("2d");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let state;
function newGame(mapIndex = 0, seed = 20261214) {
  state = {
    mapIndex, map: MAPS[mapIndex], units: makeForces(mapIndex),
    phase: "title", round: 1, selectedId: null, activeEnemyId: null,
    moveTiles: null, attackTileSet: null, abilityMode: false, abilityTiles: null,
    hover: null, cursor: { x: 3, y: 4 }, pathPreview: null, aoePreview: null,
    floaters: [], log: [], shake: 0, busy: false, rng: makeRng(seed),
    stats: { damageDealt: 0, unitsLost: 0 },
  };
  log(state, "Raiders are crossing at both bridges. Hold the causeway!");
  log(state, "Tip: Pip marks a target, then Wren shoots it. Bram's Shield Wall holds a bridge.");
  refreshSelection();
  updateHud();
}

const alive = (side) => state.units.filter((u) => u.side === side && u.hp > 0);
const selected = () => state.units.find((u) => u.id === state.selectedId) || null;
const unitAt = (x, y) => state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;

function refreshSelection() {
  const sel = selected();
  state.moveTiles = null; state.attackTileSet = null; state.abilityTiles = null;
  state.pathPreview = null; state.aoePreview = null;
  if (!sel || sel.hp <= 0 || state.phase !== "player") return;
  if (!sel.moved) state.moveTiles = movementRange(state.map, sel, state.units);
  if (!sel.acted) {
    state.attackTileSet = new Set(attackTiles(state.map, sel).map((t) => key(t.x, t.y)));
  }
  if (state.abilityMode && !sel.acted && sel.cooldown <= 0) {
    const range = sel.ability.range || 0;
    state.abilityTiles = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (Math.abs(x - sel.x) + Math.abs(y - sel.y) <= range) state.abilityTiles.push({ x, y });
    }
  }
}

function select(unit) {
  state.selectedId = unit ? unit.id : null;
  state.abilityMode = false;
  if (unit) { state.cursor = { x: unit.x, y: unit.y }; sfx.select(); }
  refreshSelection();
  updateHud();
}

async function animatePath(unit, path) {
  unit.movedTiles = Math.max(0, path.length - 1);
  for (const step of path.slice(1)) {
    unit.x = step.x; unit.y = step.y;
    sfx.move();
    await sleep(105);
  }
}

function checkEnd() {
  if (alive("enemy").length === 0) { endGame(true); return true; }
  if (alive("player").length === 0) { endGame(false); return true; }
  return false;
}

function endGame(won) {
  state.phase = "over";
  state.abilityMode = false;
  $("endtitle").textContent = won ? "⚑ Victory — the causeway holds!" : "The banner falls…";
  $("endsub").textContent = won
    ? "Captain Vex's raiders scatter into the marsh. The salt road is safe another tide."
    : "The raiders take both bridges. Regroup and try a tighter formation.";
  $("endstats").innerHTML =
    `<div><b>${state.round}</b><span>ROUNDS</span></div>` +
    `<div><b>${state.stats.damageDealt}</b><span>DAMAGE DEALT</span></div>` +
    `<div><b>${5 - state.stats.unitsLost}/5</b><span>BANNERFOLK STANDING</span></div>` +
    `<div><b>${state.map.name}</b><span>MAP</span></div>`;
  $("nextbtn").classList.toggle("hidden", !(won && state.mapIndex === 0));
  $("endoverlay").classList.remove("hidden");
  won ? sfx.victory() : sfx.defeat();
  updateHud();
}

async function playerAttack(attacker, defender) {
  state.busy = true;
  const before = defender.hp;
  const res = resolveAttack(state, attacker, defender);
  res.hit ? sfx.hit() : sfx.miss();
  if (res.hit) state.shake = 7;
  if (res.killed) sfx.death();
  attacker.acted = true;
  state.abilityMode = false;
  updateHud();
  await sleep(420);
  state.busy = false;
  if (!checkEnd()) { refreshSelection(); updateHud(); maybeAutoAdvance(attacker); }
  return before;
}

function maybeAutoAdvance(unit) {
  if (unit.moved && unit.acted) {
    const next = alive("player").find((u) => !(u.moved && u.acted));
    if (next) select(next);
  }
}

// ---- Abilities ------------------------------------------------------------
async function useAbility(unit, tx, ty) {
  const ab = unit.ability;
  const target = unitAt(tx, ty);
  state.busy = true;
  sfx.ability();
  if (unit.cls === "shield") {
    for (const u of alive("player")) {
      if (manhattan(u, unit) <= 1) { u.guarded = true; addFloater(state, u.x, u.y, "GUARDED", "#8fd07a"); }
    }
    log(state, `🛡 Bram raises the Shield Wall — adjacent allies are guarded.`);
  } else if (unit.cls === "scout") {
    if (!target || target.side !== "enemy") { state.busy = false; return; }
    target.marked = true;
    addFloater(state, target.x, target.y, "🎯 MARKED", "#ff8a75", true);
    log(state, `🦉 Pip marks ${target.name}: allies get +15% hit, +2 damage against them.`);
  } else if (unit.cls === "lancer") {
    if (!target || target.side !== "enemy") { state.busy = false; return; }
    const res = resolveAttack(state, unit, target,
      { bonus: 4, ignoreCover: true, label: `♞ Sera's Piercing Thrust → ${target.name}` });
    res.hit ? sfx.hit() : sfx.miss();
    if (res.hit) state.shake = 8;
    if (res.killed) sfx.death();
  } else if (unit.cls === "mage" || unit.cls === "archer") {
    const splash = unit.cls === "mage";
    const dmg = splash ? 6 : 5;
    addFloater(state, tx, ty, splash ? "🌊 SPLASH!" : "🏹 VOLLEY!", "#9fd3e8", true);
    log(state, splash
      ? `🌊 Nia's Tide Splash bursts at the crossing!`
      : `🏹 Wren's Pinning Volley rains down!`);
    state.shake = 6;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const u = unitAt(tx + dx, ty + dy);
      if (!u || u.side !== "enemy") continue;
      if (!splash) u.slowed = 2;
      const killed = dealDamage(state, unit, u, dmg, splash ? "Tide Splash" : "Pinning Volley");
      if (killed) sfx.death();
      if (splash && !killed) { // push away from the burst centre
        const px = u.x + Math.sign(u.x - tx), py = u.y + Math.sign(u.y - ty);
        if (px >= 0 && py >= 0 && px < COLS && py < ROWS &&
            terrainAt(state.map, px, py).pass && !unitAt(px, py)) {
          u.x = px; u.y = py;
          log(state, `🌊 ${u.name} is washed back!`);
        }
      }
    }
  }
  unit.acted = true;
  unit.cooldown = ab.cooldown;
  state.abilityMode = false;
  updateHud();
  await sleep(460);
  state.busy = false;
  if (!checkEnd()) { refreshSelection(); updateHud(); maybeAutoAdvance(unit); }
}

// ---- Tile interaction ------------------------------------------------------
async function onTile(x, y) {
  if (state.phase !== "player" || state.busy) return;
  state.cursor = { x, y };
  const clicked = unitAt(x, y);
  const sel = selected();

  if (state.abilityMode && sel) {
    const inRange = state.abilityTiles?.some((t) => t.x === x && t.y === y);
    if (sel.ability.kind === "self") return useAbility(sel, sel.x, sel.y);
    if (inRange) return useAbility(sel, x, y);
    state.abilityMode = false; refreshSelection(); updateHud();
    return;
  }
  if (clicked && clicked.side === "player") return select(clicked);
  if (!sel) return;
  if (clicked && clicked.side === "enemy" && !sel.acted &&
      state.attackTileSet?.has(key(x, y))) {
    return playerAttack(sel, clicked);
  }
  if (!sel.moved && state.moveTiles?.has(key(x, y)) && !(x === sel.x && y === sel.y)) {
    const tile = state.moveTiles.get(key(x, y));
    state.busy = true;
    state.pathPreview = null;
    await animatePath(sel, tile.path);
    sel.moved = true;
    log(state, `${sel.name} moves to the ${terrainAt(state.map, x, y).name.toLowerCase()}.`);
    state.busy = false;
    refreshSelection(); updateHud();
    maybeAutoAdvance(sel);
  }
}

function onHover(tile) {
  state.hover = tile;
  state.pathPreview = null;
  state.aoePreview = null;
  const sel = selected();
  if (tile && sel && state.phase === "player" && !state.busy) {
    if (state.abilityMode && (sel.cls === "mage" || sel.cls === "archer") &&
        state.abilityTiles?.some((t) => t.x === tile.x && t.y === tile.y)) {
      state.aoePreview = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = tile.x + dx, y = tile.y + dy;
        if (x >= 0 && y >= 0 && x < COLS && y < ROWS) state.aoePreview.push({ x, y });
      }
    } else if (!sel.moved && state.moveTiles?.has(key(tile.x, tile.y))) {
      state.pathPreview = state.moveTiles.get(key(tile.x, tile.y)).path;
    }
  }
  updatePreview(tile);
  updateUnitCard(tile ? unitAt(tile.x, tile.y) : null);
}

// ---- Enemy turn -------------------------------------------------------------
async function runEnemyTurn() {
  state.phase = "enemy";
  state.selectedId = null;
  state.abilityMode = false;
  showBanner("⚔ Enemy turn");
  sfx.turn();
  refreshSelection(); updateHud();
  await sleep(750);
  for (const unit of enemyOrder(state)) {
    if (unit.hp <= 0 || state.phase !== "enemy") continue;
    state.activeEnemyId = unit.id;
    updateHud();
    await sleep(260);
    const plan = chooseEnemyAction(state, unit);
    if (plan) {
      if (plan.path && plan.path.length > 1) {
        await animatePath(unit, plan.path);
        unit.moved = true;
      }
      if (plan.kind === "rally") {
        sfx.heal();
        for (const u of alive("enemy")) {
          if (manhattan(u, unit) <= 2) {
            u.hp = Math.min(u.maxHp, u.hp + 5);
            u.steeled = 1;
            addFloater(state, u.x, u.y, "+5", "#8fd07a");
          }
        }
        log(state, `👑 Captain Vex roars — nearby raiders heal and steel themselves!`);
        unit.cooldown = unit.ability.cooldown;
        await sleep(500);
      } else if (plan.kind === "attack" && plan.target.hp > 0) {
        const res = resolveAttack(state, unit, plan.target);
        res.hit ? sfx.hit() : sfx.miss();
        if (res.hit) state.shake = 7;
        if (res.killed) sfx.death();
        updateHud();
        await sleep(520);
      } else {
        log(state, `${unit.name} advances toward the banner.`);
        await sleep(180);
      }
    }
    unit.acted = true;
    state.activeEnemyId = null;
    updateHud();
    if (checkEnd()) return;
  }
  startPlayerRound();
}

function startPlayerRound() {
  state.round++;
  state.phase = "player";
  for (const u of state.units) {
    u.moved = false; u.acted = false; u.movedTiles = 0;
    u.cooldown = Math.max(0, u.cooldown - 1);
    if (u.side === "player") { u.guarded = false; }
    if (u.side === "enemy") { u.marked = false; u.steeled = 0; }
    u.moveEff = Math.max(2, u.move - (u.slowed || 0));
    u.slowed = 0;
  }
  showBanner(`⚑ Your turn — Round ${state.round}`);
  sfx.turn();
  log(state, `— Round ${state.round}: your move. —`);
  const first = alive("player")[0];
  if (first) select(first);
  updateHud();
}

function showBanner(text) {
  const b = $("banner");
  b.textContent = text;
  b.classList.remove("hidden");
  clearTimeout(showBanner.timer);
  showBanner.timer = setTimeout(() => b.classList.add("hidden"), 1150);
}

// ---- HUD --------------------------------------------------------------------
function updateHud() {
  const enemyTurn = state.phase === "enemy";
  $("phase").textContent = state.phase === "title" ? "Ready"
    : state.phase === "over" ? "Battle over"
    : enemyTurn ? "⚔ Enemy turn" : "⚑ Your turn";
  $("round").textContent = `Round ${state.round} · ${alive("enemy").length} raiders left`;
  $("roundbox").classList.toggle("enemyturn", enemyTurn);
  // turn-order bar: everyone, fastest first
  const order = [...state.units].sort((a, b) => b.speed - a.speed || a.id - b.id);
  $("orderbar").innerHTML = order.map((u) => {
    const acted = u.side === "player" ? (u.moved && u.acted) : u.acted;
    const current = state.selectedId === u.id || state.activeEnemyId === u.id;
    return `<div class="chip ${u.side}${acted ? " acted" : ""}${current ? " current" : ""}${u.hp <= 0 ? " dead" : ""}" title="${u.name} — ${u.label}">
      <span class="glyph">${u.glyph}</span>${u.name.split(" ").pop()}</div>`;
  }).join("");
  $("log").innerHTML = state.log.map((l) => `<li>${l}</li>`).join("");
  const sel = selected();
  $("endbtn").disabled = state.phase !== "player" || state.busy;
  $("abilitybtn").disabled = !(sel && state.phase === "player" && !sel.acted && sel.cooldown <= 0 && !state.busy);
  $("abilitybtn").textContent = sel
    ? (sel.cooldown > 0 ? `${sel.ability.name} (${sel.cooldown}⏳)` : `${sel.ability.name} (Q)`)
    : "Ability (Q)";
  $("waitbtn").disabled = !(sel && state.phase === "player" && !state.busy);
  updateUnitCard(null);
}

function updateUnitCard(hovered) {
  const u = hovered || selected() || alive("player")[0];
  if (!u) { $("unitcard").innerHTML = ""; return; }
  const terr = terrainAt(state.map, u.x, u.y);
  const pills = [
    u.marked ? `<span class="pill mark">🎯 MARKED</span>` : "",
    u.guarded ? `<span class="pill guard">🛡 GUARDED</span>` : "",
    u.slowed ? `<span class="pill">🐌 SLOWED</span>` : "",
    u.side === "player" && u.moved && u.acted ? `<span class="pill done">DONE</span>` : "",
    u.side === "player" && !u.moved && !u.acted ? `<span class="pill">READY</span>` : "",
  ].join("");
  $("unitcard").innerHTML = `
    <div class="uname">${u.glyph} ${u.name}</div>
    <div class="uclass">${u.label} · ${u.side === "player" ? "Saltbanner" : "Raider"} · on ${terr.name}</div>
    <div class="hpbar${u.hp / u.maxHp < 0.35 ? " low" : ""}"><i style="width:${100 * u.hp / u.maxHp}%"></i></div>
    <div class="statgrid">
      <div><b>${u.hp}/${u.maxHp}</b><span>HP</span></div>
      <div><b>${u.moveEff ?? u.move}</b><span>MOVE</span></div>
      <div><b>${u.minRange === u.maxRange ? u.maxRange : u.minRange + "–" + u.maxRange}</b><span>RANGE</span></div>
      <div><b>${u.atk}</b><span>ATTACK</span></div>
    </div>
    <div class="abilityline"><b>${u.ability.name}</b>${u.cooldown > 0 ? ` (ready in ${u.cooldown})` : ""} — ${u.ability.text}</div>
    <div class="tagrow">${pills}</div>`;
}

function updatePreview(tile) {
  const box = $("preview");
  const sel = selected();
  const target = tile ? unitAt(tile.x, tile.y) : null;
  if (!sel || !target || target.side !== "enemy" || state.phase !== "player" ||
      sel.acted || !state.attackTileSet?.has(key(tile.x, tile.y))) {
    box.classList.add("hidden");
    return;
  }
  const f = forecast(state, sel, target);
  const modRows = f.mods.map(([n, v]) =>
    `<tr><td>${n}</td><td>${v > 0 ? "+" : ""}${v}${Math.abs(v) <= 20 && n !== "Charge (moved 3+)" && n !== "Mark bonus" ? "%" : ""}</td></tr>`).join("");
  box.innerHTML = `
    <div class="ptitle">⚔ ${sel.name} → ${target.name} (${target.hp} HP)</div>
    <table>
      <tr><td>Hit chance</td><td>${f.hit}%</td></tr>
      <tr><td>Damage</td><td>${f.dmgMin}–${f.dmgMax}${f.lethal ? ' <span class="kill">☠ KILL</span>' : f.maybeLethal ? ' <span class="kill">☠ maybe kill</span>' : ""}</td></tr>
      ${modRows}
      <tr><td>Counterattack</td><td>${f.canCounter ? f.counterDmg + " dmg (75%)" : "none"}</td></tr>
    </table>
    <div style="font-size:11.5px;color:#e8c9c2;margin-top:4px">Click to attack · Esc to cancel</div>`;
  box.classList.remove("hidden");
}

// ---- Controls -----------------------------------------------------------------
function cycleUnit() {
  const ready = alive("player").filter((u) => !(u.moved && u.acted));
  if (!ready.length) return;
  const idx = ready.findIndex((u) => u.id === state.selectedId);
  select(ready[(idx + 1) % ready.length]);
}

function triggerAbility() {
  const sel = selected();
  if (!sel || state.phase !== "player" || state.busy || sel.acted || sel.cooldown > 0) return;
  if (sel.ability.kind === "self") { useAbility(sel, sel.x, sel.y); return; }
  state.abilityMode = !state.abilityMode;
  log(state, state.abilityMode
    ? `${sel.ability.name}: choose a target (purple tiles).`
    : "Ability cancelled.");
  refreshSelection(); updateHud();
}

function onKey(k) {
  if (state.phase === "title" && (k === "Enter" || k === " ")) return startBattle();
  if (state.phase !== "player" || state.busy) return;
  const c = state.cursor;
  if (k === "ArrowUp") c.y = Math.max(0, c.y - 1);
  else if (k === "ArrowDown") c.y = Math.min(ROWS - 1, c.y + 1);
  else if (k === "ArrowLeft") c.x = Math.max(0, c.x - 1);
  else if (k === "ArrowRight") c.x = Math.min(COLS - 1, c.x + 1);
  else if (k === "Enter") return onTile(c.x, c.y);
  else if (k === "Tab") return cycleUnit();
  else if (k === " ") return endTurn();
  else if (k === "q" || k === "Q") return triggerAbility();
  else if (k === "w" || k === "W") return waitUnit();
  else if (k === "Escape") { state.abilityMode = false; select(null); return; }
  else return;
  onHover({ ...c });
}

function waitUnit() {
  const sel = selected();
  if (!sel || state.phase !== "player" || state.busy) return;
  sel.moved = true; sel.acted = true;
  log(state, `${sel.name} holds position.`);
  refreshSelection(); updateHud();
  maybeAutoAdvance(sel);
}

function endTurn() {
  if (state.phase !== "player" || state.busy) return;
  for (const u of alive("player")) { u.moved = true; u.acted = true; }
  runEnemyTurn();
}

function startBattle() {
  $("overlay").classList.add("hidden");
  state.phase = "player";
  showBanner("⚑ Your turn — Round 1");
  sfx.turn();
  const first = alive("player")[0];
  if (first) select(first);
  updateHud();
}

$("startbtn").addEventListener("click", startBattle);
$("endbtn").addEventListener("click", endTurn);
$("abilitybtn").addEventListener("click", triggerAbility);
$("waitbtn").addEventListener("click", waitUnit);
$("restartbtn").addEventListener("click", () => {
  $("endoverlay").classList.add("hidden");
  $("overlay").classList.add("hidden");
  newGame(state.mapIndex);
  state.phase = "player";
  select(alive("player")[0]);
  updateHud();
});
$("againbtn").addEventListener("click", () => {
  $("endoverlay").classList.add("hidden");
  newGame(state.mapIndex);
  state.phase = "player";
  select(alive("player")[0]);
  updateHud();
});
$("nextbtn").addEventListener("click", () => {
  $("endoverlay").classList.add("hidden");
  newGame(1);
  state.phase = "player";
  log(state, "The Sunken Toll: tougher raiders, same two bridges. Hold them.");
  select(alive("player")[0]);
  updateHud();
});
$("mutebtn").addEventListener("click", () => {
  setMuted(!isMuted());
  $("mutebtn").textContent = isMuted() ? "Sound: off" : "Sound: on";
});
bindInput(canvas, { onTile, onHover, onKey });

// ---- Deterministic screenshot scenes -------------------------------------------
// Each poses the real game in a reachable mid-battle state: real units,
// real overlays, real forecast panel. Used only when a #scene hash is present.
function pose(name, x, y, hp) {
  const u = state.units.find((v) => v.name === name);
  u.x = x; u.y = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}
function setupScene(scene) {
  newGame(0);
  $("overlay").classList.add("hidden");
  state.phase = "player";
  state.round = 3;
  state.log = [];
  // Mid-battle at both bridges, some wounds taken.
  pose("Bram", 6, 2, 24); pose("Sera", 5, 6, 19); pose("Wren", 1, 1, 19);
  pose("Nia", 4, 3, 15); pose("Pip", 4, 1, 17);
  pose("Captain Vex", 8, 4, 29); pose("Ghor", 8, 2, 21); pose("Madda", 7, 6, 24);
  pose("Fen", 7, 2, 14); pose("Rook", 8, 5, 20); pose("Old Silt", 10, 3, 17);
  pose("Tamsin", 10, 6, 13);
  log(state, "↩ Madda counters Bram for 3.");
  log(state, "♞ Sera charges Madda (rolled 41 vs 88%) — 9 damage.");
  log(state, "🏹 Wren → Ghor: rolled 97 vs 62% — missed, reedwood cover turned it aside.");
  log(state, "🛡 Bram raises the Shield Wall on the north bridge.");
  if (scene === "cover") {
    const wren = pose("Wren", 4, 2, 19); // reedwood edge, Fen in bow range across the bridge
    state.units.find((u) => u.name === "Bram").guarded = true;
    state.units.find((u) => u.name === "Captain Vex").marked = true;
    select(wren);
    onHover({ x: 5, y: 2 }); // path preview stepping toward the bridge
    state.hover = { x: 5, y: 2 };
  } else if (scene === "preview") {
    const wren = pose("Wren", 7, 2, 19); // on the north bridge
    pose("Bram", 4, 4, 24);
    pose("Fen", 7, 3, 14);
    pose("Ghor", 10, 2, 21); // in reedwood: cover in the forecast
    const pip = state.units.find((u) => u.name === "Pip");
    pip.acted = true; pip.moved = true;
    state.units.find((u) => u.name === "Ghor").marked = true;
    select(wren);
    onHover({ x: 10, y: 2 });
  } else if (scene === "ability") {
    const nia = pose("Nia", 5, 4, 15);
    pose("Fen", 7, 3, 14); pose("Rook", 8, 4, 20); pose("Captain Vex", 8, 5, 29);
    state.units.find((u) => u.name === "Captain Vex").marked = true;
    select(nia);
    state.abilityMode = true;
    refreshSelection();
    onHover({ x: 8, y: 4 });
    log(state, "🌊 Nia readies Tide Splash — three raiders clumped at the crossing!");
    log(state, "🦉 Pip marks Captain Vex: allies +15% hit, +2 damage.");
    updateHud();
  } else if (scene === "victory") {
    for (const u of alive("enemy")) { u.hp = 0; u.dying = 0; }
    pose("Bram", 7, 2, 18); pose("Sera", 8, 6, 12); pose("Wren", 6, 1, 19);
    pose("Nia", 7, 4, 15); pose("Pip", 9, 3, 17);
    state.round = 6;
    state.stats.damageDealt = 148;
    state.stats.unitsLost = 0;
    state.phase = "over";
    select(null);
    endGame(true);
  }
  updateHud();
  if (scene === "preview") updatePreview({ x: 10, y: 2 });
  if (scene === "cover") { /* keep path preview from hover */ }
}

// ---- Boot + render loop ----------------------------------------------------------
const scene = new URLSearchParams(location.hash.slice(1)).get("scene");
if (scene) setupScene(scene);
else newGame(0);

function frame(now) {
  state.shake = Math.max(0, state.shake - 0.55);
  state.floaters = state.floaters.filter((f) => now - f.born < f.life);
  for (const u of state.units) {
    u.flash = Math.max(0, u.flash - 0.06);
    if (u.hp <= 0 && u.dying > 0) u.dying = Math.max(0, u.dying - 0.02);
  }
  drawBoard(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Small handle for scripted play-testing (not used by the game itself).
window.__saltbanner = { get state() { return state; }, onTile, endTurn, triggerAbility, startBattle, select, cycleUnit };
