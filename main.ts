// Saltbanner Causeway — hand-in program (Node 22, standard library only).
// The game itself is the static site in game/ (offline, no network): a
// turn-based tactics battle on a tidal causeway. This program copies game/
// and screenshots/ next to the output directory and writes dossier.json
// there with the vendored make.fun library, which is what the judge reads.
// MAKEFUN_OUTPUT_DIR overrides the default /output for local runs:
//   MAKEFUN_OUTPUT_DIR=/tmp/tactics-out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Caps mirroring the scorer's limits (4 screenshots, 256 KiB each, and the
// game tree bounds), so a local run refuses exactly what grading would.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
console.log(`Saltbanner Causeway handed in: game/, screenshots/ and dossier.json written to ${out}`);
