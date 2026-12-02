// Ricochet Reef hand-in program.
//
// Running this file prepares the contest output in three moves:
//   1. work out where this module lives and where the output belongs
//   2. mirror the game folder and the screenshots folder into the output
//   3. ask the vendored make.fun builder for the dossier bytes and store them
//
// The grader runs it with the output pointed at /output. For a local check,
// point MAKEFUN_OUTPUT_DIR at any scratch folder instead:
//   MAKEFUN_OUTPUT_DIR=/tmp/ricochet-out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Folders are resolved relative to this file, never to the caller's cwd,
// so the program behaves the same no matter where node is invoked from.
const moduleDir = dirname(fileURLToPath(import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function makeFolder(path: string): void {
  mkdirSync(path, { recursive: true });
}

// The caps handed to the builder mirror the scorer's gate. Only the text cap
// changes the bytes that come out; the rest make this program refuse exactly
// the entries the scorer would refuse. Keeping the numbers in one named
// object means the gate values are easy to audit against the kit rules.
const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

makeFolder(destination);

// The game itself is mandatory, so it is copied without a presence check:
// a missing game folder should fail loudly here rather than later.
cpSync(join(moduleDir, 'game'), join(destination, 'game'), { recursive: true });

// Screenshots get their folder either way; the copy only happens when the
// source folder is there, and the builder judges what it finds inside.
const shotsSource = join(moduleDir, 'screenshots');
makeFolder(join(destination, 'screenshots'));
if (existsSync(shotsSource)) {
  cpSync(shotsSource, join(destination, 'screenshots'), { recursive: true });
}

try {
  const dossierBytes = buildDossier(destination, limits);
  writeFileSync(join(destination, 'dossier.json'), dossierBytes);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  // A refusal means no dossier was written. Say why on stderr and leave a
  // failing exit code behind so scripts notice.
  console.error(`dossier refused: ${error.message}`);
  process.exitCode = 1;
}
