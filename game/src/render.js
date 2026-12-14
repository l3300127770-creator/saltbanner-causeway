// Canvas rendering: patterned terrain, translucent range overlays that
// never hide the board, distinct unit silhouettes with name plates and HP
// bars, path preview, and floating combat feedback.
import { COLS, ROWS, TILE, terrainChar, key } from "./board.js";

const TERRAIN_FILL = {
  ".": ["#b3a37c", "#a99a72"], F: ["#35663f", "#2f5c38"], H: ["#a68d57", "#9c834f"],
  R: ["#83867f", "#7a7d76"], M: ["#66784a", "#5e6f43"], B: ["#a4744a", "#9a6b42"],
  "~": ["#1e5a73", "#1a5068"],
};

// Stable per-tile pseudo-random for decoration that doesn't flicker.
function tileRand(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 1274126177) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function drawTerrain(ctx, state, now) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = terrainChar(state.map, x, y);
    const px = x * TILE, py = y * TILE;
    ctx.fillStyle = TERRAIN_FILL[ch][(x + y) % 2];
    ctx.fillRect(px, py, TILE, TILE);
    // salt crust speckle on the flats
    ctx.fillStyle = "rgba(255,250,230,0.16)";
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(px + 6 + tileRand(x, y, i) * 50, py + 6 + tileRand(x, y, i + 9) * 50, 3, 2);
    }
    if (ch === "F") { // reedwood: clustered reed strokes + canopy blobs
      for (let i = 0; i < 5; i++) {
        const rx = px + 10 + tileRand(x, y, i + 20) * 44;
        const ry = py + 40 + tileRand(x, y, i + 30) * 16;
        ctx.strokeStyle = "#24482c"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + 3, ry - 26); ctx.stroke();
        ctx.fillStyle = "#2e5d3a";
        ctx.beginPath(); ctx.arc(rx + 3, ry - 30, 9, 0, 6.29); ctx.fill();
        ctx.fillStyle = "#47784e";
        ctx.beginPath(); ctx.arc(rx, ry - 34, 6, 0, 6.29); ctx.fill();
      }
    } else if (ch === "H") { // hill chevrons
      ctx.strokeStyle = "rgba(70,56,30,0.65)"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
      for (const off of [0, 15]) {
        ctx.beginPath();
        ctx.moveTo(px + 14, py + 42 - off); ctx.lineTo(px + 32, py + 24 - off); ctx.lineTo(px + 50, py + 42 - off);
        ctx.stroke();
      }
      ctx.fillStyle = "#f2d492"; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("▲", px + 32, py + 16);
    } else if (ch === "R") { // broken ruin walls
      ctx.fillStyle = "#5c5f5a";
      ctx.fillRect(px + 8, py + 34, 30, 20); ctx.fillRect(px + 36, py + 14, 18, 30);
      ctx.fillStyle = "#8b8e88";
      ctx.fillRect(px + 8, py + 34, 30, 5); ctx.fillRect(px + 36, py + 14, 18, 5);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fillRect(px + 16, py + 42, 8, 12); ctx.fillRect(px + 42, py + 24, 6, 10);
    } else if (ch === "M") { // marsh pools + reeds
      ctx.fillStyle = "rgba(30,80,95,0.55)";
      ctx.beginPath(); ctx.ellipse(px + 22, py + 42, 16, 7, 0, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(px + 44, py + 20, 12, 6, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "#42522f"; ctx.lineWidth = 2.5;
      for (let i = 0; i < 4; i++) {
        const rx = px + 12 + tileRand(x, y, i + 40) * 40;
        ctx.beginPath(); ctx.moveTo(rx, py + 52); ctx.lineTo(rx - 4, py + 30); ctx.stroke();
      }
    } else if (ch === "~") { // animated tidal water
      ctx.strokeStyle = "rgba(160,220,240,0.5)"; ctx.lineWidth = 2.5; ctx.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        const wy = py + 14 + i * 18 + Math.sin(now / 700 + x + i) * 2;
        ctx.beginPath();
        ctx.moveTo(px + 8, wy);
        ctx.quadraticCurveTo(px + 22, wy - 6, px + 36, wy);
        ctx.quadraticCurveTo(px + 48, wy + 5, px + 57, wy);
        ctx.stroke();
      }
    } else if (ch === "B") { // bridge planks + rails
      ctx.fillStyle = "rgba(60,38,20,0.55)";
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 4 + i * 16, py + 3, 3, TILE - 6);
      ctx.fillStyle = "#6e4a2c";
      ctx.fillRect(px, py + 2, TILE, 6); ctx.fillRect(px, py + TILE - 8, TILE, 6);
      ctx.fillStyle = "#c99a63";
      ctx.fillRect(px, py + 2, TILE, 2); ctx.fillRect(px, py + TILE - 8, TILE, 2);
    }
    ctx.strokeStyle = "rgba(20,30,26,0.28)"; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
}

function drawOverlays(ctx, state) {
  const sel = state.units.find((u) => u.id === state.selectedId);
  if (state.phase === "player" && sel && sel.side === "player" && sel.hp > 0) {
    if (!sel.moved && state.moveTiles) {
      for (const t of state.moveTiles.values()) {
        if (t.x === sel.x && t.y === sel.y) continue;
        ctx.fillStyle = "rgba(60,150,255,0.36)";
        ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = "rgba(140,205,255,0.75)"; ctx.lineWidth = 1.5;
        ctx.strokeRect(t.x * TILE + 2.5, t.y * TILE + 2.5, TILE - 5, TILE - 5);
      }
    }
    if (!sel.acted && state.attackTileSet) {
      for (const k of state.attackTileSet) {
        const [x, y] = k.split(",").map(Number);
        const foe = state.units.find((u) => u.hp > 0 && u.x === x && u.y === y && u.side === "enemy");
        ctx.fillStyle = foe ? "rgba(255,70,50,0.45)" : "rgba(255,70,50,0.13)";
        ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = "rgba(255,90,70,0.85)"; ctx.lineWidth = 2;
        ctx.strokeRect(x * TILE + 4.5, y * TILE + 4.5, TILE - 9, TILE - 9);
        if (foe) { // crosshair corners on targetable enemies
          ctx.strokeStyle = "#ff5040"; ctx.lineWidth = 3; ctx.lineCap = "round";
          const px = x * TILE, py = y * TILE, c = 13;
          for (const [cx, cy, dx, dy] of [[px + 3, py + 3, 1, 1], [px + 61, py + 3, -1, 1], [px + 3, py + 61, 1, -1], [px + 61, py + 61, -1, -1]]) {
            ctx.beginPath(); ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c); ctx.stroke();
          }
        }
      }
    }
    if (state.abilityMode && state.abilityTiles) {
      for (const t of state.abilityTiles) {
        ctx.fillStyle = "rgba(190,120,255,0.34)";
        ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = "rgba(220,180,255,0.9)"; ctx.lineWidth = 1.5;
        ctx.strokeRect(t.x * TILE + 2.5, t.y * TILE + 2.5, TILE - 5, TILE - 5);
      }
    }
  }
  // path preview line with step dots
  if (state.pathPreview && state.pathPreview.length > 1) {
    ctx.strokeStyle = "#ffe9b0"; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.setLineDash([2, 9]);
    ctx.beginPath();
    state.pathPreview.forEach((p, i) => {
      const cx = p.x * TILE + 32, cy = p.y * TILE + 32;
      i === 0 ? ctx.moveTo(cx, cy) : ctx.lineTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
    const end = state.pathPreview[state.pathPreview.length - 1];
    ctx.fillStyle = "#ffe9b0";
    ctx.beginPath(); ctx.arc(end.x * TILE + 32, end.y * TILE + 32, 6, 0, 6.29); ctx.fill();
  }
  // hover + keyboard cursor
  if (state.hover) {
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 2.5;
    ctx.strokeRect(state.hover.x * TILE + 1.5, state.hover.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
  if (state.cursor) {
    ctx.strokeStyle = "#f2d492"; ctx.lineWidth = 3;
    const px = state.cursor.x * TILE, py = state.cursor.y * TILE;
    ctx.beginPath();
    ctx.moveTo(px + 4, py + 16); ctx.lineTo(px + 4, py + 4); ctx.lineTo(px + 16, py + 4);
    ctx.moveTo(px + 48, py + 4); ctx.lineTo(px + 60, py + 4); ctx.lineTo(px + 60, py + 16);
    ctx.moveTo(px + 60, py + 48); ctx.lineTo(px + 60, py + 60); ctx.lineTo(px + 48, py + 60);
    ctx.moveTo(px + 16, py + 60); ctx.lineTo(px + 4, py + 60); ctx.lineTo(px + 4, py + 48);
    ctx.stroke();
  }
  // AoE splash preview under the cursor while aiming an ability
  if (state.aoePreview) {
    for (const t of state.aoePreview) {
      ctx.fillStyle = "rgba(255,170,60,0.45)";
      ctx.fillRect(t.x * TILE + 1, t.y * TILE + 1, TILE - 2, TILE - 2);
    }
  }
}

// One silhouette per class: shape first, glyph on top, so classes read at a glance.
function drawSilhouette(ctx, u, cx, cy) {
  ctx.fillStyle = u.colour;
  ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.lineWidth = 2;
  const s = u.cls === "leader" || u.cls === "brute" ? 1.14 : 1;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.beginPath();
  if (u.cls === "shield") { // tower shield
    ctx.moveTo(-13, -16); ctx.lineTo(13, -16); ctx.lineTo(13, 6); ctx.quadraticCurveTo(0, 20, -13, 6);
  } else if (u.cls === "lancer" || u.cls === "skirmisher") { // spearhead triangle
    ctx.moveTo(0, -20); ctx.lineTo(14, 14); ctx.lineTo(-14, 14);
  } else if (u.cls === "archer" || u.cls === "raiderArcher") { // bow crescent
    ctx.arc(0, 0, 16, -1.25, 1.25); ctx.arc(7, 0, 13, 1.1, -1.1, true);
  } else if (u.cls === "mage" || u.cls === "hexer") { // hooded teardrop
    ctx.moveTo(0, -20); ctx.quadraticCurveTo(15, -4, 12, 12); ctx.quadraticCurveTo(0, 19, -12, 12);
    ctx.quadraticCurveTo(-15, -4, 0, -20);
  } else if (u.cls === "scout") { // owl-ear diamond
    ctx.moveTo(-12, -14); ctx.lineTo(-4, -8); ctx.lineTo(4, -8); ctx.lineTo(12, -14);
    ctx.lineTo(13, 8); ctx.lineTo(0, 17); ctx.lineTo(-13, 8);
  } else { // brute / leader: broad hexagon
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.52;
      const vx = Math.cos(a) * 17, vy = Math.sin(a) * 17;
      i === 0 ? ctx.moveTo(vx, vy) : ctx.lineTo(vx, vy);
    }
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawUnit(ctx, state, u, now) {
  if (u.hp <= 0 && u.dying <= 0) return;
  const bob = Math.sin(now / 480 + u.bobSeed) * 1.6;
  const cx = u.x * TILE + 32 + (u.shakeX || 0);
  const cy = u.y * TILE + 30 + bob;
  const done = u.side === "player" && u.moved && u.acted;
  ctx.save();
  if (u.hp <= 0) ctx.globalAlpha = Math.max(0, u.dying);
  if (done) ctx.globalAlpha *= 0.55;
  // ground shadow + side ring
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath(); ctx.ellipse(cx, u.y * TILE + 53, 19, 6, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = u.side === "player" ? "#57b6e8" : "#e8574a";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, u.y * TILE + 53, 20, 7, 0, 0, 6.29); ctx.stroke();
  if (state.selectedId === u.id) {
    ctx.strokeStyle = "#ffe9b0"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy, 25 + Math.sin(now / 200) * 2, 0, 6.29); ctx.stroke();
  }
  if (state.activeEnemyId === u.id) {
    ctx.strokeStyle = "#ff5040"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy, 26, 0, 6.29); ctx.stroke();
  }
  drawSilhouette(ctx, u, cx, cy);
  if (u.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${u.flash * 0.75})`;
    ctx.beginPath(); ctx.arc(cx, cy, 19, 0, 6.29); ctx.fill();
  }
  ctx.font = "22px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(u.glyph, cx, cy + 1);
  if (u.guarded) { ctx.font = "13px sans-serif"; ctx.fillText("🛡", cx + 17, cy - 15); }
  if (u.marked) {
    ctx.strokeStyle = "#ff5040"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, 23, 0, 6.29); ctx.stroke();
    ctx.font = "bold 15px sans-serif"; ctx.fillStyle = "#ff5040";
    ctx.fillText("◎", cx - 18, cy - 16);
  }
  ctx.restore();
  if (u.hp <= 0) return;
  // name plate + HP bar
  ctx.font = "bold 11.5px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  const w = ctx.measureText(u.name).width + 10;
  ctx.fillStyle = "rgba(12,20,24,0.78)";
  ctx.beginPath(); ctx.roundRect(cx - w / 2, u.y * TILE + 1, w, 15, 4); ctx.fill();
  ctx.fillStyle = u.side === "player" ? "#bfe6ff" : "#ffc4ba";
  ctx.fillText(u.name, cx, u.y * TILE + 12.5);
  const frac = u.hp / u.maxHp;
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(cx - 20, u.y * TILE + 56, 40, 6);
  ctx.fillStyle = frac > 0.5 ? "#58b06a" : frac > 0.25 ? "#e8a33a" : "#d43a2e";
  ctx.fillRect(cx - 19, u.y * TILE + 57, 38 * frac, 4);
  ctx.font = "bold 10px sans-serif"; ctx.fillStyle = "#fff";
  ctx.strokeStyle = "rgba(0,0,0,0.8)"; ctx.lineWidth = 3;
  const hpText = `${u.hp}`;
  ctx.strokeText(hpText, cx + 26, u.y * TILE + 62);
  ctx.fillText(hpText, cx + 26, u.y * TILE + 62);
}

export function drawBoard(ctx, state, now) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawTerrain(ctx, state, now);
  drawOverlays(ctx, state);
  const sorted = [...state.units].sort((a, b) => a.y - b.y || a.id - b.id);
  for (const u of sorted) drawUnit(ctx, state, u, now);
  // floating combat text
  for (const f of state.floaters) {
    const age = (now - f.born) / f.life;
    if (age > 1) continue;
    ctx.globalAlpha = 1 - age * age;
    ctx.font = `800 ${f.big ? 27 : 20}px sans-serif`;
    ctx.textAlign = "center";
    const fx = f.x * TILE + 32, fy = f.y * TILE + 18 - age * 34;
    ctx.strokeStyle = "rgba(0,0,0,0.85)"; ctx.lineWidth = 4;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
