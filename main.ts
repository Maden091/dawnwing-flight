import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_SCHEMA } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const REQUIRED_SHOTS = ['1-flight.jpg', '2-title.jpg', '3-storm.jpg'] as const;

const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

function fail(message: string): never {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

function isInsideDir(parentDir: string, candidateDir: string): boolean {
  const rel = relative(resolve(parentDir), resolve(candidateDir));
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function isValidJpeg(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

function readJpegDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = bytes[i + 1];
    if (marker === 0xd9 || marker === 0xda) break;
    const segLen = (bytes[i + 2] << 8) | bytes[i + 3];
    if (segLen < 2 || i + 2 + segLen > bytes.length) break;
    if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7)) {
      const height = (bytes[i + 5] << 8) | bytes[i + 6];
      const width = (bytes[i + 7] << 8) | bytes[i + 8];
      return { width, height };
    }
    i += 2 + segLen;
  }
  return null;
}

function walkTreeStats(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = walkTreeStats(full);
      files += sub.files;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      files += 1;
      bytes += statSync(full).size;
    }
  }
  return { files, bytes };
}

function assertOfflineHtml(indexPath: string): void {
  const html = readFileSync(indexPath, 'utf8');
  if (/(?:src|href)\s*=\s*["'](?:https?:)?\/\//i.test(html)) {
    fail(`game/index.html references an external URL; game must be 100% offline`);
  }
}

function run(): void {
  const entryDir = dirname(fileURLToPath(import.meta.url));
  const rawOut = process.env.MAKEFUN_OUTPUT_DIR?.trim();
  const outputDir = resolve(rawOut && rawOut.length > 0 ? rawOut : '/output');

  if (isInsideDir(entryDir, outputDir)) {
    fail(`MAKEFUN_OUTPUT_DIR (${outputDir}) must not be inside the entry folder (${entryDir})`);
  }

  const srcGameDir = join(entryDir, 'game');
  const srcIndexHtml = join(srcGameDir, 'index.html');
  if (!existsSync(srcGameDir) || !statSync(srcGameDir).isDirectory()) {
    fail(`Missing game/ directory at ${srcGameDir}`);
  }
  if (!existsSync(srcIndexHtml) || !statSync(srcIndexHtml).isFile()) {
    fail(`Missing game/index.html at ${srcIndexHtml}`);
  }
  assertOfflineHtml(srcIndexHtml);

  const gameStats = walkTreeStats(srcGameDir);
  if (gameStats.files > (CAPS.game_max_files ?? 993)) {
    fail(`game/ has ${gameStats.files} files, exceeding cap of ${CAPS.game_max_files}`);
  }
  if (gameStats.bytes > (CAPS.game_max_bytes ?? 50331648)) {
    fail(`game/ is ${gameStats.bytes} bytes, exceeding cap of ${CAPS.game_max_bytes}`);
  }

  const srcShotsDir = join(entryDir, 'screenshots');
  if (!existsSync(srcShotsDir) || !statSync(srcShotsDir).isDirectory()) {
    fail(`Missing screenshots/ directory at ${srcShotsDir}`);
  }

  const maxShotBytes = CAPS.screenshots?.max_bytes ?? 262144;
  const shotStats: Array<{ name: string; bytes: number; dims: string }> = [];

  for (const name of REQUIRED_SHOTS) {
    const shotPath = join(srcShotsDir, name);
    if (!existsSync(shotPath) || !statSync(shotPath).isFile()) {
      fail(`Missing required screenshot: ${shotPath}`);
    }
    const data = readFileSync(shotPath);
    if (!isValidJpeg(data)) {
      fail(`Screenshot ${name} is not a valid JPEG (invalid magic bytes)`);
    }
    if (data.length > maxShotBytes) {
      fail(`Screenshot ${name} is ${data.length} bytes, exceeding cap of ${maxShotBytes} bytes`);
    }
    const parsedDims = readJpegDimensions(data);
    if (!parsedDims || parsedDims.width < 640 || parsedDims.height < 360) {
      fail(`Screenshot ${name} has invalid or unreadable JPEG dimensions`);
    }
    shotStats.push({
      name,
      bytes: data.length,
      dims: `${parsedDims.width}x${parsedDims.height}`,
    });
  }

  // Prepare output directory and copy game/ + screenshots/
  mkdirSync(outputDir, { recursive: true });
  const outGameDir = join(outputDir, 'game');
  const outShotsDir = join(outputDir, 'screenshots');

  rmSync(outGameDir, { recursive: true, force: true });
  rmSync(outShotsDir, { recursive: true, force: true });

  cpSync(srcGameDir, outGameDir, { recursive: true });
  mkdirSync(outShotsDir, { recursive: true });
  for (const { name } of shotStats) {
    cpSync(join(srcShotsDir, name), join(outShotsDir, name));
  }

  // Build dossier using vendored kit
  const dossierBytes = buildDossier(outputDir, CAPS);
  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, dossierBytes);

  const summary = [
    `Dawnwing package built successfully (${DOSSIER_SCHEMA})`,
    `Output dir: ${outputDir}`,
    `Game tree: ${gameStats.files} files, ${gameStats.bytes} B (offline verified)`,
    `Screenshots: ${shotStats.map((s) => `${s.name} [${s.dims}, ${s.bytes} B]`).join(', ')}`,
    `Dossier: ${dossierPath} (${dossierBytes.length} B)`,
  ];
  console.log(summary.join('\n'));
}

try {
  run();
} catch (err) {
  fail(err instanceof Error ? err.message : String(err));
}
