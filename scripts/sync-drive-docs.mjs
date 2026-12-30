// Mirrors the live repo into Google Docs in the PlayWall-Live Drive folder,
// through Kas's Apps Script webhook. Run by .github/workflows/sync-drive-docs.yml.
//
//   node scripts/sync-drive-docs.mjs --full         every doc
//   node scripts/sync-drive-docs.mjs --base <sha>   the brain, plus the docs whose files changed since <sha>
//
// Docs: 00_PLAYWALL_BRAIN (always), 01_PLAYWALL_CORE, 02_PLAYWALL_DOCS (docs/*.md,
// apart so their long history doesn't fill the brain), one GAME_<slug> per folder in src/games/.
// A game that was there at <sha> and is gone now gets its doc deleted.
// Without a usable --base, or when this script itself changed, it does a full sync. Needs DRIVE_SYNC_URL and
// DRIVE_SYNC_SECRET; neither is ever printed.
import { execFileSync } from 'node:child_process';
import { appendFileSync, lstatSync, readFileSync } from 'node:fs';
import { basename, dirname, extname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';

const FOLDER = 'PlayWall-Live';
const MAX_DOC_CHARS = 450_000;
const MAX_JSON_BYTES = 50 * 1024;
const POST_GAP_MS = 400;
const POST_TIMEOUT_MS = 5 * 60_000;

const NOISE_DIRS = new Set(['node_modules', '.git', 'dist', 'graveyard', 'blender', 'inspection', '_nb3_staging']);
const BINARY = /\.(glb|gltf|bin|webp|png|jpe?g|gif|ico|avif|ktx2|hdr|exr|mp3|wav|ogg|m4a|mp4|webm|blend\d?|woff2?|ttf|otf|zip|wasm)$/i;
const TEXT_SOURCE = new Set(['.js', '.mjs', '.ts', '.glsl', '.vert', '.frag', '.css', '.html', '.md', '.json']);
const DOCS_FILE = /^docs\/[^/]+\.md$/;
const SELF = 'scripts/sync-drive-docs.mjs';
const TEST_FILE = /\.test\.m?js$/;
const GAME_FILE = /^src\/games\/([^/]+)\//;

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const gitPaths = (...args) => git(...args).split('\0').filter(Boolean);
const isNoise = path => path.split('/').some(part => NOISE_DIRS.has(part)) || BINARY.test(path);
const isCore = path => path === 'index.html' || (path.startsWith('src/') && !GAME_FILE.test(path));

const { values: args } = parseArgs({ options: { full: { type: 'boolean', default: false }, base: { type: 'string', default: '' } } });
const { DRIVE_SYNC_URL: url, DRIVE_SYNC_SECRET: secret } = process.env;

if (!url || !secret) {
  console.log('Drive sync skipped: add the DRIVE_SYNC_URL and DRIVE_SYNC_SECRET repo secrets to turn it on.');
} else {
  await main();
}

async function main() {
  process.chdir(git('rev-parse', '--show-toplevel').trim());
  const head = git('rev-parse', 'HEAD').trim();
  const base = resolveCommit(args.base);
  const files = gitPaths('ls-files', '-z').filter(path => lstatSync(path, { throwIfNoEntry: false })?.isFile());
  const games = gameSlugs(files);
  const changed = base ? gitPaths('diff', '--name-only', '--no-renames', '-z', base, head) : [];
  const full = args.full || !base || changed.includes(SELF);
  const changedGames = new Set(changed.map(path => GAME_FILE.exec(path)?.[1]));
  const retired = base ? gameSlugs(gitPaths('ls-tree', '-r', '-z', '--name-only', base)).filter(slug => !games.includes(slug)) : [];

  const jobs = [{ action: 'upsert', title: '00_PLAYWALL_BRAIN', build: () => brainDoc(files, games, head) }];
  if (full || changed.some(isCore)) jobs.push({ action: 'upsert', title: '01_PLAYWALL_CORE', build: () => coreDoc(files, head) });
  if (full || changed.some(path => DOCS_FILE.test(path))) jobs.push({ action: 'upsert', title: '02_PLAYWALL_DOCS', build: () => docsDoc(files, head) });
  for (const slug of games) {
    if (full || changedGames.has(slug)) jobs.push({ action: 'upsert', title: `GAME_${slug}`, build: () => gameDoc(files, slug, head) });
  }
  for (const slug of retired) jobs.push({ action: 'delete', title: `GAME_${slug}` });

  console.log(`${full ? 'Full sync' : `Changes since ${base.slice(0, 7)}`} at ${head.slice(0, 7)}: ${jobs.length} request(s) to ${FOLDER}.`);
  for (const [i, { action, title, build }] of jobs.entries()) {
    if (i) await sleep(POST_GAP_MS);
    const content = build?.();
    await post({ action, title, content });
    console.log(action === 'delete' ? `deleted ${title}` : `updated ${title} (${content.length} characters)`);
  }
  // The workflow keeps this commit as the starting point of the next sync.
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `synced=${head}\n`);
}

function resolveCommit(ref) {
  if (!/^[0-9a-f]{40}$/.test(ref) || /^0+$/.test(ref)) return '';
  try { return git('rev-parse', '--verify', `${ref}^{commit}`).trim(); } catch { return ''; }
}

function gameSlugs(paths) {
  return paths.map(path => /^src\/games\/([^/]+)\/index\.js$/.exec(path)?.[1]).filter(Boolean).sort();
}

function brainDoc(files, games, head) {
  const wanted = [
    'AGENTS.md', 'CLAUDE.md', 'GEMINI.md', 'package.json', 'vite.config.js', 'iwsdk.config.json',
    ...games.flatMap(slug => ['index.js', 'HANDOFF.md', 'README.md'].map(name => `src/games/${slug}/${name}`)),
  ].filter(path => files.includes(path));
  const intro = [
    `Synced: ${new Date().toISOString()} (UTC)`,
    `Latest commit: ${head}`,
    `\nLast 20 commits:\n${git('log', '-n', '20', '--oneline').trim()}`,
    `\nRepo tree (no binaries, build output or retired games):\n${repoTree(files)}`,
  ].join('\n');
  return assemble('PlayWall brain', intro, wanted);
}

function coreDoc(files, head) {
  const wanted = files.filter(path => isCore(path) && !isNoise(path) && !TEST_FILE.test(path) && TEXT_SOURCE.has(extname(path)));
  return assemble('PlayWall core (hub, wall and play code)', `Commit: ${head}`, wanted);
}

// The guides first, the two long logs last.
function docsDoc(files, head) {
  const logs = ['docs/NEXT.md', 'docs/DEVELOPMENT.md'];
  const docs = files.filter(path => DOCS_FILE.test(path));
  return assemble('PlayWall docs', `Commit: ${head}`, [...docs.filter(path => !logs.includes(path)), ...logs.filter(path => docs.includes(path))]);
}

function gameDoc(files, slug, head) {
  const wanted = files.filter(path => path.startsWith(`src/games/${slug}/`) && !isNoise(path) && !TEST_FILE.test(path)
    && TEXT_SOURCE.has(extname(path)) && (extname(path) !== '.json' || lstatSync(path).size < MAX_JSON_BYTES));
  return assemble(`PlayWall game: ${slug}`, `Commit: ${head}`, wanted);
}

// One line per folder: "src/wall/: hex-layout.js, wall-state.js".
function repoTree(files) {
  const folders = new Map();
  for (const path of files) {
    if (isNoise(path)) continue;
    const dir = dirname(path);
    if (!folders.has(dir)) folders.set(dir, []);
    folders.get(dir).push(basename(path));
  }
  return [...folders].sort(([a], [b]) => (a < b ? -1 : 1)).map(([dir, names]) => `${dir}/: ${names.join(', ')}`).join('\n');
}

// Joins the files into one doc of at most MAX_DOC_CHARS. When they don't fit,
// only the longest files are shortened, all to the same length, so one long
// log can't push every file after it out of the doc.
function assemble(title, intro, paths) {
  const parts = paths.map(path => ({ path, text: readFileSync(path, 'utf8').replaceAll('\0', '') }));
  const render = limit => {
    const cut = [];
    const body = parts.map(({ path, text }) => {
      if (text.length > limit) cut.push(path);
      return `\n\n===== FILE: ${path} =====\n${shorten(text, limit)}`;
    }).join('');
    const banner = cut.length ? `\n*** TRUNCATED: over ${MAX_DOC_CHARS} characters. The middle was cut from: ${cut.join(', ')}. Read those in the repo. ***\n` : '';
    return `# ${title}\n${banner}\n${intro}${body}\n`.replaceAll('\0', '');
  };
  let doc = render(Infinity);
  if (doc.length <= MAX_DOC_CHARS) return doc;
  let low = 0;
  let high = MAX_DOC_CHARS;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (render(mid).length <= MAX_DOC_CHARS) low = mid; else high = mid - 1;
  }
  doc = render(low);
  // Only if the headings alone are too long.
  const tail = '\n*** TRUNCATED ***\n';
  return doc.length <= MAX_DOC_CHARS ? doc : (doc.slice(0, MAX_DOC_CHARS - tail.length) + tail).toWellFormed();
}

// Keeps the start and the end: some logs are newest first, others newest last.
function shorten(text, limit) {
  if (text.length <= limit) return text;
  const half = Math.floor(limit / 2);
  const marker = `\n\n*** TRUNCATED: ${text.length - 2 * half} characters cut here ***\n\n`;
  return (text.slice(0, half) + marker + text.slice(text.length - half)).toWellFormed();
}

async function post({ action, title, content }) {
  const fail = why => { throw new Error(`Drive sync failed on ${action} ${title}: ${hide(why)}`); };
  let res, text;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ secret, folder: FOLDER, action, title, content }),
      redirect: 'follow',
      signal: AbortSignal.timeout(POST_TIMEOUT_MS),
    });
    text = await res.text();
  } catch (error) {
    fail(`no answer from the webhook (${error.cause?.code ?? error.name})`);
  }
  if (!res.ok) fail(`HTTP ${res.status}: ${text}`);
  let json;
  try { json = JSON.parse(text); } catch { fail(`the webhook did not answer with JSON. Is the Apps Script deployed for access by "Anyone"? It sent: ${text}`); }
  if (json?.ok !== true) fail(`the webhook answered ${text}`);
}

function hide(text) {
  return text.replaceAll(secret, '[secret]').replaceAll(url, '[url]').replace(/\s+/g, ' ').slice(0, 300);
}
