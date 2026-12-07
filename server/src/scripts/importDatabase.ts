/**
 * Copy an existing BrickLedger desktop database (and its cached set thumbnails)
 * into the web app's private data folder.
 *
 *   npm run db:import -- <path to brickledger.db> [--force]
 *
 * The source file is opened read-only and never changed. The destination is
 * gitignored, so personal data never ends up in the repository.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { loadConfig } from '../config.js';
import { openDatabase } from '../db/database.js';

const args = process.argv.slice(2);
const force = args.includes('--force');
const sourceArg = args.find((arg) => !arg.startsWith('--'));
if (!sourceArg) {
  console.error('Usage: npm run db:import -- <path to brickledger.db> [--force]');
  process.exit(1);
}

const config = loadConfig();
const source = path.resolve(sourceArg);
const destination = config.databasePath;

if (!fs.existsSync(source)) {
  console.error(`No database found at ${source}`);
  process.exit(1);
}
if (path.resolve(source) === path.resolve(destination)) {
  console.error('The source and destination are the same file.');
  process.exit(1);
}
if (fs.existsSync(destination) && !force) {
  console.error(`${destination} already exists. Re-run with --force to replace it (a .bak copy is kept).`);
  process.exit(1);
}

const sourceDb = new DatabaseSync(source, { readOnly: true });
const integrity = sourceDb.prepare('PRAGMA integrity_check').get();
if (integrity?.integrity_check !== 'ok') {
  console.error(`The source database failed its integrity check: ${String(integrity?.integrity_check)}`);
  process.exit(1);
}

fs.mkdirSync(path.dirname(destination), { recursive: true });
if (fs.existsSync(destination)) {
  fs.copyFileSync(destination, `${destination}.bak`);
  fs.rmSync(destination);
}
// VACUUM INTO writes a clean, consistent copy even if the desktop app is open.
sourceDb.prepare('VACUUM INTO ?').run(destination);
sourceDb.close();

// Opening runs the same migrations the app uses, then we compare row counts.
const sourceCheck = new DatabaseSync(source, { readOnly: true });
const copied = openDatabase(destination);
for (const table of ['collection', 'sales', 'accessories']) {
  const count = (db: DatabaseSync) => {
    try {
      return Number(db.prepare(`SELECT COUNT(*) AS total FROM ${table}`).get()?.total ?? 0);
    } catch {
      return 0;
    }
  };
  const before = count(sourceCheck);
  const after = count(copied);
  console.log(`${table.padEnd(12)} ${before} → ${after} ${before === after ? 'OK' : 'MISMATCH'}`);
  if (before !== after) process.exitCode = 1;
}
sourceCheck.close();
copied.close();

// Reuse thumbnails the desktop app already processed so they don't download again.
const desktopCache = path.join(path.dirname(source), 'image-cache');
if (fs.existsSync(desktopCache)) {
  fs.mkdirSync(config.imageCachePath, { recursive: true });
  let copiedImages = 0;
  for (const name of fs.readdirSync(desktopCache)) {
    if (!/^[A-Za-z0-9._-]+\.png$/.test(name)) continue;
    const target = path.join(config.imageCachePath, name);
    if (!fs.existsSync(target)) {
      fs.copyFileSync(path.join(desktopCache, name), target);
      copiedImages += 1;
    }
  }
  console.log(`Copied ${copiedImages} cached set thumbnails.`);
}

console.log(`Imported into ${destination}`);
