// SPDX-License-Identifier: GPL-2.0-or-later
// Car, pedestrian and arrow sprites, pre-rotated from small pixel grids.
import { CAR_DIRS, PI, RGB } from './config.js';
import { hash } from './util.js';
import { sinkStage } from './entities.js';
import { FRAME, frame, lookOf } from './figures.js';

/**
 * Turn a w x h grid of palette indexes (-1 for empty) into NA frames, S pixels square, each turned a step further
 * round. Each frame is drawn the first time it is asked for: a car seen in one colour for the first time does not
 * draw all its directions at once, in one frame of the game.
 */
function mkSprite(src, w, h, NA, S) {
  const fr = new Array(NA);
  for (let a = 0; a < NA; a++)
    Object.defineProperty(fr, a, {
      configurable: true,
      enumerable: true,
      get() {
        const c = turned(src, w, h, (a / NA) * PI * 2, S);
        Object.defineProperty(fr, a, { value: c, enumerable: true });
        return c;
      },
    });
  return fr;
}
/**
 * The grid turned by `an` onto S x S pixels: each pixel's palette index, -1 for empty. Each pixel's centre is
 * turned back into the grid and the pixel it lands in is taken. A grid an odd number of pixels across puts those
 * points exactly on its pixels' edges when turned a quarter, half or three quarters of the way round, so the
 * cosine and sine are rounded there: Math.sin(PI) is 1.2e-16, not 0, and would tip half the car's edge one pixel
 * over and the other half not, an uneven step along a car facing west, north or south.
 */
export function turnGrid(src, w, h, an, S) {
  const snap = (v) => Math.round(v * 1e9) / 1e9 || 0,
    cs = snap(Math.cos(an)),
    sn = snap(Math.sin(an)),
    out = new Int8Array(S * S).fill(-1);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - S / 2,
        dy = y + 0.5 - S / 2,
        sx = Math.floor(cs * dx + sn * dy + w / 2),
        sy = Math.floor(-sn * dx + cs * dy + h / 2);
      if (sx >= 0 && sy >= 0 && sx < w && sy < h) out[y * S + x] = src[sy * w + sx];
    }
  return out;
}
/** One frame of mkSprite: the grid turned by `an`, on a canvas S pixels square. */
function turned(src, w, h, an, S) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const q = c.getContext('2d'),
    id = q.createImageData(S, S),
    grid = turnGrid(src, w, h, an, S);
  grid.forEach((p, i) => {
    if (p < 0) return;
    const o = i * 4,
      c3 = RGB[p];
    id.data[o] = c3[0];
    id.data[o + 1] = c3[1];
    id.data[o + 2] = c3[2];
    id.data[o + 3] = 255;
  });
  q.putImageData(id, 0, 0);
  return c;
}
function carSrc(k, col) {
  const L = k.L,
    W = k.W,
    wr = col < 0,
    body = wr ? 11 : col,
    a = new Int8Array(L * W).fill(body),
    m = W >> 1;
  const set = (x, y, c) => {
    if (x >= 0 && y >= 0 && x < L && y < W) a[y * L + x] = c;
  };
  for (let x = 0; x < L; x++) {
    set(x, 0, 0);
    set(x, W - 1, 0);
  }
  for (let y = 0; y < W; y++) {
    set(0, y, 0);
    set(L - 1, y, 0);
  }
  [
    [0, 0],
    [L - 1, 0],
    [0, W - 1],
    [L - 1, W - 1],
  ].forEach((p) => set(p[0], p[1], -1));
  const gl = wr ? 0 : 3;
  for (let y = 2; y < W - 2; y++) {
    for (let x = L - 9; x < L - 6; x++) set(x, y, gl);
    if (k.n !== 'van') {
      set(3, y, gl);
      set(4, y, gl);
    }
  }
  if (k.n === 'limo')
    for (let x = 7; x < L - 10; x += 3) {
      set(x, 1, gl);
      set(x, W - 2, gl);
    }
  if (!wr) {
    if (k.n === 'sports') for (let x = 1; x < L - 1; x++) if (a[m * L + x] === body) set(x, m, 1);
    if (k.n === 'taxi') for (let x = 6; x < L - 9; x++) set(x, m, x & 1 ? 0 : 1);
    if (k.n === 'police') {
      for (let y = 1; y < W - 1; y++) {
        for (let x = L - 5; x < L - 1; x++) set(x, y, 6);
        for (let x = 1; x < 3; x++) set(x, y, 6);
      }
    }
    if (k.n === 'limo')
      for (let x = 1; x < L - 1; x++) {
        if (a[2 * L + x] === body) set(x, 2, 4);
        if (a[(W - 3) * L + x] === body) set(x, W - 3, 4);
      }
    set(L - 1, 2, 7);
    set(L - 1, W - 3, 7);
    set(0, 2, 2);
    set(0, W - 3, 2);
  } else for (let i = 0; i < a.length; i++) if (a[i] === 11 && hash(i, 7) % 3 === 0) a[i] = 0;
  return a;
}
/**
 * Redraw a car's pixels as seen through water. Stage 1: the waterline laps round the edge.
 * Stage 2: water over the bodywork, so every other pixel is water and the rim is gone.
 * Stage 3: on the bottom, a dark shape with only the glass catching the light, and ripples across the top.
 */
function submerge(src, L, W, stage) {
  const at = (x, y) => (x < 0 || y < 0 || x >= L || y >= W ? -1 : src[y * L + x]);
  const out = src.slice();
  for (let y = 0; y < W; y++)
    for (let x = 0; x < L; x++) {
      const i = y * L + x,
        p = src[i];
      if (p < 0) continue;
      const edge = at(x - 1, y) < 0 || at(x + 1, y) < 0 || at(x, y - 1) < 0 || at(x, y + 1) < 0,
        rim = x < 2 || y < 2 || x >= L - 2 || y >= W - 2,
        light = [1, 3, 7, 13, 15].includes(p),
        odd = (x + y) & 1;
      if (stage === 1) {
        if (edge) out[i] = 14;
      } else if (stage === 2) {
        if (edge) out[i] = 6;
        else if (rim) out[i] = odd ? 14 : 6;
        else if (odd) out[i] = 6;
        else if (light) out[i] = 14;
      } else {
        if (rim) out[i] = edge ? -1 : 6;
        else out[i] = p === 3 ? 14 : odd ? 0 : 6; // only the glass still catches the light
      }
    }
  if (stage === 3) {
    const m = W >> 1;
    for (const [x0, y, n] of [
      [3, 2, 4],
      [L - 9, W - 3, 5],
      [7, m, 3],
    ])
      for (let x = x0; x < x0 + n; x++) out[y * L + x] = 14;
  }
  return out;
}
const sprC = {};
export function carSpr(c) {
  const stage = sinkStage(c),
    key = c.kind.n + (c.dead ? 'w' : c.col) + (stage ? 'f' + stage : '');
  if (sprC[key]) return sprC[key];
  let src = carSrc(c.kind, c.dead ? -2 : c.col);
  if (stage) src = submerge(src, c.kind.L, c.kind.W, stage);
  // 64 directions, a step of under 6°: turning, and settling onto a street's line, look smooth.
  return (sprC[key] = mkSprite(src, c.kind.L, c.kind.W, CAR_DIRS, 34));
}
const pedC = {};
/** Someone on foot facing 16 ways round, in pose `pose` (see figures.js, which draws them). */
export function pedSpr(p, pose) {
  const key = [lookOf(p), p.shirt, p.hair, p.skin, p.legs, pose].join('_');
  if (pedC[key]) return pedC[key];
  const fr = [];
  for (let a = 0; a < 16; a++) {
    const px = frame(p, pose, (a / 16) * PI * 2),
      c = document.createElement('canvas');
    c.width = c.height = FRAME;
    const q = c.getContext('2d'),
      id = q.createImageData(FRAME, FRAME);
    px.forEach((col, i) => {
      if (col >= 0) id.data.set([...RGB[col], 255], i * 4);
    });
    q.putImageData(id, 0, 0);
    fr.push(c);
  }
  return (pedC[key] = fr);
}
export const ARW = (() => {
  const rows = ['...#...', '...##..', '######.', '#######', '######.', '...##..', '...#...'];
  // White and yellow, the job arrow's two flashes; cyan, the paint shop's.
  return [1, 7, 3].map((col) => {
    const a = new Int8Array(49);
    rows.forEach((r, y) => [...r].forEach((ch, x) => (a[y * 7 + x] = ch === '#' ? col : -1)));
    return mkSprite(a, 7, 7, 16, 11);
  });
})();
/**
 * The police helicopter, facing east: a dark blue cabin with a white stripe and a light blue windscreen, its tail on a
 * thin boom with a fin at the end (HELI_BODY); and its rotor, two blades crossing, light grey (HELI_ROTOR).
 */
const grid = (rows, cols) => {
  const w = rows[0].length,
    a = new Int8Array(w * rows.length);
  rows.forEach((r, y) => [...r].forEach((ch, x) => (a[y * w + x] = ch in cols ? cols[ch] : -1)));
  return [a, w, rows.length];
};
export const HELI_BODY = (() => {
  const [a, w, h] = grid(
    [
      '.........6666...',
      '6.......66666ee.',
      '6.......666666ee',
      '66666666wwwwwwee',
      '6.......666666ee',
      '6.......66666ee.',
      '.........6666...',
    ],
    { 6: 6, e: 14, w: 1 },
  );
  return mkSprite(a, w, h, 32, 18);
})();
export const HELI_ROTOR = (() => {
  const n = 19,
    a = new Int8Array(n * n).fill(-1);
  for (let i = 0; i < n; i++) {
    a[9 * n + i] = 15;
    a[i * n + 9] = 15;
  }
  return mkSprite(a, n, n, 16, 28);
})();
