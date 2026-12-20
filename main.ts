// DAWNPOST v4 — make.fun browser-game root entrypoint (Node 22+ erasable TypeScript).
// Stages game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output), verifies all
// offline HTML/JS/CSS references, validates screenshot count & size caps, and emits
// canonical dossier.json via vendor/makefun-game.ts.

import { copyFileSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_SCHEMA,
  htmlFacts,
  importOrder,
  isRelativeRef,
  isRelativeSpecifier,
  readGameTree,
  resolveGamePath,
  sourceImports,
} from './vendor/makefun-game.ts';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

const ENTRY_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

function copyRegularFiles(srcDir: string, dstDir: string): void {
  mkdirSync(dstDir, { recursive: true });
  const entries = readdirSync(srcDir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0
  );
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const srcPath = join(srcDir, entry.name);
    const dstPath = join(dstDir, entry.name);
    const st = lstatSync(srcPath);
    if (st.isSymbolicLink()) {
      throw new Error(`Refusing symbolic link in entry package: ${srcPath}`);
    }
    if (st.isDirectory()) {
      copyRegularFiles(srcPath, dstPath);
    } else if (st.isFile()) {
      copyFileSync(srcPath, dstPath);
    }
  }
}

function stageCleanTree(src: string, dst: string): void {
  if (resolve(src) === resolve(dst)) return;
  rmSync(dst, { recursive: true, force: true });
  copyRegularFiles(src, dst);
}

function verifyOfflineReferences(gameDir: string, filePaths: string[]): string[] {
  const fileSet = new Set(filePaths);
  const indexHtml = readFileSync(join(gameDir, 'index.html'), 'utf8');
  const facts = htmlFacts(indexHtml);

  const refs: string[] = [
    ...facts.scripts.flatMap((s) => (s.src ? [s.src] : [])),
    ...facts.links.map((l) => l.href),
    ...facts.resources.map((r) => r.src),
  ];

  for (const ref of refs) {
    if (!isRelativeRef(ref)) {
      throw new Error(`Non-relative external reference in game/index.html: ${ref}`);
    }
    const target = resolveGamePath(ref, 'index.html');
    if (!target || !fileSet.has(target)) {
      throw new Error(`Missing local asset referenced by game/index.html: ${ref}`);
    }
  }

  const sources = filePaths
    .filter((p) => /\.(?:html|js|mjs|css)$/i.test(p))
    .map((p) => ({ path: p, bytes: new Uint8Array(readFileSync(join(gameDir, p))) }));

  for (const src of sources) {
    if (!/\.(?:js|mjs)$/i.test(src.path)) continue;
    const code = Buffer.from(src.bytes).toString('utf8');
    for (const spec of sourceImports(code)) {
      if (!isRelativeSpecifier(spec)) {
        throw new Error(`Unmapped bare module specifier "${spec}" in game/${src.path}`);
      }
      const resolved = resolveGamePath(spec, src.path);
      if (!resolved || !fileSet.has(resolved)) {
        throw new Error(`Broken relative import "${spec}" in game/${src.path}`);
      }
    }
  }

  return importOrder(sources, facts);
}

function main(): void {
  const srcGame = join(ENTRY_ROOT, 'game');
  const srcShots = join(ENTRY_ROOT, 'screenshots');
  const dstGame = join(OUTPUT_DIR, 'game');
  const dstShots = join(OUTPUT_DIR, 'screenshots');

  mkdirSync(OUTPUT_DIR, { recursive: true });
  stageCleanTree(srcGame, dstGame);
  stageCleanTree(srcShots, dstShots);

  const tree = readGameTree(dstGame, {
    game_max_files: DOSSIER_CAPS.game_max_files,
    game_max_bytes: DOSSIER_CAPS.game_max_bytes,
  });
  const orderedModules = verifyOfflineReferences(
    dstGame,
    tree.files.map((f) => f.path)
  );

  const dossierBytes = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  const dossierPath = join(OUTPUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossierBytes);

  const parsed = JSON.parse(Buffer.from(dossierBytes).toString('utf8')) as {
    schema: string;
    cover: number;
    text: string;
    images: Array<{ name: string; media_type: string; sha256: string }>;
  };
  if (parsed.schema !== DOSSIER_SCHEMA || parsed.images.length !== DOSSIER_CAPS.screenshots.max) {
    throw new Error(`Unexpected dossier payload: schema=${parsed.schema}, images=${parsed.images.length}`);
  }
  for (const img of parsed.images) {
    const sz = lstatSync(join(dstShots, img.name)).size;
    if (sz <= 0 || sz > DOSSIER_CAPS.screenshots.max_bytes) {
      throw new Error(`Screenshot ${img.name} exceeds cap (${sz} B > ${DOSSIER_CAPS.screenshots.max_bytes} B)`);
    }
  }

  const shotSummary = parsed.images
    .map((img) => `${img.name} (${lstatSync(join(dstShots, img.name)).size} B, ${img.media_type})`)
    .join(', ');

  console.log(`DAWNPOST v4 staged to ${OUTPUT_DIR}`);
  console.log(`Game tree: ${tree.files.length} files, ${tree.totalBytes} bytes (${orderedModules.length} ordered scripts verified offline)`);
  console.log(`Screenshots (${parsed.images.length}/${DOSSIER_CAPS.screenshots.max}, cover=${parsed.images[parsed.cover]?.name}): ${shotSummary}`);
  console.log(`Dossier written: ${dossierPath} (${dossierBytes.length} bytes, text=${Buffer.byteLength(parsed.text, 'utf8')} B)`);
}

main();
