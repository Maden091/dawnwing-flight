import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_SCHEMA,
  DossierError,
  htmlFacts,
  isRelativeRef,
  readGameTree,
  resolveGamePath,
  sourceImports,
} from './vendor/makefun-game.ts';
import type { DossierCaps, GameTree } from './vendor/makefun-game.ts';

const SHOT_FILES = [
  '1-delivery-storm.jpg',
  '2-lightning-alley.jpg',
  '3-tailwind-sprint.jpg',
] as const;

const EXPECTED_WIDTH = 1280;
const EXPECTED_HEIGHT = 720;

const ENTRY_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

interface ShotReport {
  filename: string;
  width: number;
  height: number;
  bytes: number;
}

function abort(reason: string): never {
  console.error(`[STORMPOST] Build failed: ${reason}`);
  process.exit(1);
}

function parseJpegSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) {
    return null;
  }
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buf[offset + 1];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      offset += 2;
      continue;
    }
    const segLength = buf.readUInt16BE(offset + 2);
    if (segLength < 2 || offset + 2 + segLength > buf.length) break;

    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb);
    if (isSof) {
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      return { width, height };
    }
    offset += 2 + segLength;
  }
  return null;
}

function verifyOfflineAndImports(gameDir: string, tree: GameTree): void {
  const knownFiles = new Set(tree.files.map((f) => f.path));
  const indexHtmlPath = join(gameDir, 'index.html');
  const html = readFileSync(indexHtmlPath, 'utf8');
  const facts = htmlFacts(html);

  const htmlRefs: Array<{ kind: string; ref: string }> = [];
  for (const sc of facts.scripts) {
    if (sc.src !== null) htmlRefs.push({ kind: '<script src>', ref: sc.src });
  }
  for (const lk of facts.links) {
    htmlRefs.push({ kind: '<link href>', ref: lk.href });
  }
  for (const res of facts.resources) {
    htmlRefs.push({ kind: `<${res.tag} src>`, ref: res.src });
  }

  for (const item of htmlRefs) {
    if (!isRelativeRef(item.ref)) {
      abort(`Non-relative external reference "${item.ref}" in ${item.kind} of game/index.html`);
    }
    const resolved = resolveGamePath(item.ref, 'index.html');
    if (!resolved || !knownFiles.has(resolved)) {
      abort(`Unresolved reference "${item.ref}" in ${item.kind} of game/index.html`);
    }
  }

  for (const file of tree.files) {
    if (!/\.(?:js|mjs)$/i.test(file.path) || file.cls !== 'source') continue;
    const code = readFileSync(join(gameDir, file.path), 'utf8');
    for (const spec of sourceImports(code)) {
      const target = resolveGamePath(spec, file.path);
      if (!target || !knownFiles.has(target)) {
        abort(`Broken or external module import "${spec}" inside game/${file.path}`);
      }
    }
  }
}

function verifyScreenshots(shotsDir: string): ShotReport[] {
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) {
    abort(`Missing screenshots directory at ${shotsDir}`);
  }
  const limit = ENTRY_CAPS.screenshots?.max_bytes ?? 262144;
  const reports: ShotReport[] = [];

  for (const filename of SHOT_FILES) {
    const fullPath = join(shotsDir, filename);
    if (!existsSync(fullPath) || !statSync(fullPath).isFile()) {
      abort(`Required screenshot missing: ${filename}`);
    }
    const raw = readFileSync(fullPath);
    if (raw.length > limit) {
      abort(`Screenshot ${filename} is ${raw.length} bytes (limit ${limit})`);
    }
    const dims = parseJpegSize(raw);
    if (!dims) {
      abort(`Screenshot ${filename} is not a valid JPEG image`);
    }
    if (dims.width !== EXPECTED_WIDTH || dims.height !== EXPECTED_HEIGHT) {
      abort(`Screenshot ${filename} has size ${dims.width}x${dims.height}; expected ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}`);
    }
    reports.push({ filename, width: dims.width, height: dims.height, bytes: raw.length });
  }
  return reports;
}

function main(): void {
  const rootDir = dirname(fileURLToPath(import.meta.url));
  const envOut = process.env.MAKEFUN_OUTPUT_DIR?.trim();
  const outputDir = resolve(envOut && envOut.length > 0 ? envOut : '/output');

  const relOut = relative(resolve(rootDir), outputDir);
  if (relOut === '' || (!relOut.startsWith('..') && !isAbsolute(relOut))) {
    abort(`Output directory (${outputDir}) cannot be inside entry root (${rootDir})`);
  }

  const gameDir = join(rootDir, 'game');
  const indexHtml = join(gameDir, 'index.html');
  if (!existsSync(indexHtml)) {
    abort(`Missing playable entrypoint ${indexHtml}`);
  }

  const tree = readGameTree(gameDir, ENTRY_CAPS);
  verifyOfflineAndImports(gameDir, tree);

  const shotsDir = join(rootDir, 'screenshots');
  const shotReports = verifyScreenshots(shotsDir);

  mkdirSync(outputDir, { recursive: true });
  const targetGame = join(outputDir, 'game');
  const targetShots = join(outputDir, 'screenshots');
  rmSync(targetGame, { recursive: true, force: true });
  rmSync(targetShots, { recursive: true, force: true });

  cpSync(gameDir, targetGame, { recursive: true });
  mkdirSync(targetShots, { recursive: true });
  for (const s of shotReports) {
    cpSync(join(shotsDir, s.filename), join(targetShots, s.filename));
  }

  const dossierPayload = buildDossier(outputDir, ENTRY_CAPS);
  if (dossierPayload.length > DOSSIER_MAX_BYTES) {
    abort(`Generated dossier (${dossierPayload.length} bytes) exceeds ${DOSSIER_MAX_BYTES} bytes`);
  }
  const dossierFile = join(outputDir, 'dossier.json');
  writeFileSync(dossierFile, dossierPayload);

  const sourceCount = tree.files.filter((f) => f.cls === 'source').length;
  console.log(`STORMPOST entry packaged (${DOSSIER_SCHEMA})`);
  console.log(`Output: ${outputDir}`);
  console.log(`Game: ${tree.files.length} files (${sourceCount} source, ${tree.count} entries), ${tree.totalBytes} bytes (offline & module graph verified)`);
  for (const s of shotReports) {
    console.log(`Shot: ${s.filename} (${s.width}x${s.height}, ${s.bytes} bytes)`);
  }
  console.log(`Dossier: ${dossierFile} (${dossierPayload.length} bytes)`);
}

try {
  main();
} catch (err) {
  if (err instanceof DossierError) {
    abort(`${err.message}${err.limit ? ` [limit=${err.limit}]` : ''}`);
  }
  abort(err instanceof Error ? err.message : String(err));
}
