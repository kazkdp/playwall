import { MathUtils } from 'three';

export const WALL = -1.72, STAR = -2.95, BACK = -4.85;
export const CRYSTAL = 0, JELLY = 1, ICE = 2, LAVA = 3, POP = 4, BLAST = 5, RAINBOW = 6;
const jewel = [0x03e6c9, 0x00bcff, 0x8543ff, 0xff267e, 0x285fff, 0xffb317];
const accents = 'JILPBR';
const tint = [0xef39b4, 0x91efff, 0x49243d, 0xffdf85, 0xff382a, 0xffffff];

// Each digit indexes the crystal palette. Rows read from the ceiling down.
// The last optional layer sits further back, half a column out of phase.
export const layouts = [
  [0, 0, ['0112332','1023321','4233210','2332104','5321045']],
  [-.8, 0, ['..101..','.20J02.','43J5J34','.32J23.','..434..']],
  [.9, .15, ['1111111','0II0II0','2222222','3JJ3JJ3','4445444']],
  [.28, -.4, ['4105014','12L.L21','20I.I02','31L.L13','4230324']],
  [-.7, .18, ['01..210','12P.P21','2..3..2','10I.I01','03..230'],['..55...','.4..4..','.0JJ0..','.4..4..','..55...']],
  [.55, .2, ['.33.33.','3J353J3','32PBP23','.32L23.','..333..']],
  [-1, -.35, ['II012II','1B2J2B1','20R5R02','3P1L1P3','.01B10.']],
  [.85, 0, ['50.3.05','1B...B1','2.R4R.2','3J...J3','0P.5.P0'],['..01...','.2II2..','..B3...','.4LL4..','..32...']],
];

export function makeStage(width, height, eye = 1.35) {
  const zoom = 1 - WALL / MathUtils.clamp(eye, .85, 2.6);
  const dx = width * .69 * zoom / 7, dy = height * .66 * zoom / 5;
  const size = Math.min(dx, dy);
  const s = {
    width, height, dx, dy, size, depth: Math.min(.16, size * .42),
    half: Math.max(width * .56, 4.42 * dx), roof: Math.max(height * .56, dy * 3.38),
    tiles: [], number: 0, age: 0, remaining: 0, star: { x: 0, y: 0, z: STAR, r: 0 },
  };
  advance(s);
  return s;
}

export function advance(s) {
  const [x, y, front, rear] = layouts[s.number++ % layouts.length];
  s.age = s.failed = s.shots = 0;
  s.revealed = s.wave = false;
  s.star.x = x * Math.min(s.dx,s.size*1.18);
  s.star.y = y * Math.min(s.dy,s.size*1.18);
  s.star.r = s.size * 1.26;
  s.star.z = STAR;
  s.tiles.length = 0;
  for (const rows of rear ? [front, rear] : [front]) {
    const back = rows === rear;
    rows.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === '.') return;
      const kind = accents.indexOf(c) + 1;
      s.tiles.push({
        x: (i - 3 + (back ? .5 : 0)) * s.dx, y: (2 - j) * s.dy,
        z: WALL - (back ? .48 : 0), row: j, kind,
        color: kind ? tint[kind - 1] : jewel[Number(c)],
        pattern: (i + j * 2 + s.number) % 3, delay: Infinity,
        alive: true, crack: 0, kick: 0, u: 0, v: 0, vx: 0, vy: 0, vz: 0,
        arrival: .035 * (Math.abs(i - 3) + j) + (back ? 0 : .065),
      });
    }));
  }
  s.remaining = s.tiles.length;
}

// Only untouched cells can enter the queue. An earlier wave can overtake a fuse.
export function strike(s, tile, fx, p = tile, v = null) {
  if (!tile.alive || tile.crack) return;
  tile.crack = .0001;
  tile.delay = Infinity;
  tile.u = MathUtils.clamp((p.x - tile.x) / s.dx, -.44, .44);
  tile.v = MathUtils.clamp((p.y - tile.y) / s.dy, -.44, .44);
  tile.vx = v?.x ?? 0;
  tile.vy = v?.y ?? 0;
  tile.vz = v?.z ?? -2;
  fx.sound('hit', tile.x, tile.kind);
  for (const other of s.tiles) {
    if (other === tile || !other.alive || other.crack) continue;
    const d = Math.hypot((tile.x-other.x)/s.dx, (tile.y-other.y)/s.dy, (tile.z-other.z)*3);
    if (d < 1.51) other.kick = .18;
    if (s.wave) continue;
    const chain = (tile.kind === BLAST && d < 1.85) ||
      (tile.kind === ICE && other.kind === ICE && d < 1.1) ||
      (tile.kind === RAINBOW && other.row === tile.row);
    if (chain) other.delay = Math.min(other.delay, .057 * d);
  }
}

export function sweepStage(s, p) {
  s.wave = true;
  for (const t of s.tiles) {
    const d = Math.hypot((t.x-p.x)/s.dx, (t.y-p.y)/s.dy, (t.z-p.z)*3);
    t.delay = Math.min(t.delay, .108 * d);
  }
}

export function tickStage(s, dt, fx) {
  s.age += dt;
  let visible = true;
  for (const t of s.tiles) {
    if (!t.alive) continue;
    t.kick = Math.max(0, t.kick-dt);
    if (!t.crack && (t.delay -= dt) <= 0) strike(s, t, fx);
    if (t.crack && (t.crack += dt) >= (t.kind === JELLY ? .152 : .09)) {
      t.alive = false;
      s.remaining--;
      fx.burst(t);
      fx.sound('break', t.x, t.kind);
      continue;
    }
    const scale = (1.35 - t.z) / (1.35 - s.star.z);
    if (Math.abs(t.x - s.star.x*scale) < s.dx*.52 && Math.abs(t.y - s.star.y*scale) < s.dy*.52) visible = false;
  }
  if (visible && !s.revealed && s.age > .73) {
    s.revealed = true;
    fx.sound('reveal', s.star.x);
  }
}
