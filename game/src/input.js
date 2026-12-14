// Mouse and keyboard input, translated into game intents. Both paths work:
// click/hover with the mouse, or arrow-key cursor + Enter, Tab to cycle
// unacted units, Q ability, W wait, Space end turn, Esc cancel.
import { TILE, COLS, ROWS } from "./board.js";

export function bindInput(canvas, handlers) {
  const tileFromEvent = (ev) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((ev.clientX - rect.left) / rect.width * COLS);
    const y = Math.floor((ev.clientY - rect.top) / rect.height * ROWS);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
    return { x, y };
  };
  canvas.addEventListener("mousemove", (ev) => handlers.onHover(tileFromEvent(ev)));
  canvas.addEventListener("mouseleave", () => handlers.onHover(null));
  canvas.addEventListener("click", (ev) => {
    const t = tileFromEvent(ev);
    if (t) handlers.onTile(t.x, t.y);
  });
  window.addEventListener("keydown", (ev) => {
    const k = ev.key;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Tab"].includes(k)) ev.preventDefault();
    handlers.onKey(k);
  });
  return { tileSize: TILE };
}
