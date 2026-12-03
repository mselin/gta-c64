// SPDX-License-Identifier: GPL-2.0-or-later
// The cars' frames (js/sprites.js): facing east, south, west or north, a car is its grid turned exactly, with no
// uneven step along an edge, whatever its size (a car an odd number of pixels wide once came out with half of one
// side a pixel further out than the other facing west, north or south).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KIND, PI } from '../../js/config.js';
import { turnGrid } from '../../js/sprites.js';

const S = 34; // as carSpr draws them

/** The pixels set in an S x S frame, cut down to the box round them: rows of palette indices. */
function box(grid) {
  const at = [];
  grid.forEach((p, i) => p >= 0 && at.push([i % S, Math.floor(i / S)]));
  const xs = at.map((p) => p[0]),
    ys = at.map((p) => p[1]),
    [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const rows = [];
  for (let y = y0; y <= y1; y++) {
    const r = [];
    for (let x = x0; x <= x1; x++) r.push(grid[y * S + x]);
    rows.push(r);
  }
  return rows;
}
const halfTurn = (rows) => rows.map((r) => [...r].reverse()).reverse();
const quarter = (q) => (q / 4) * PI * 2;

for (const k of Object.values(KIND)) {
  test(`a ${k.n}, ${k.L} x ${k.W}, is a whole rectangle facing each of the four ways`, () => {
    const filled = new Int8Array(k.L * k.W).fill(1);
    for (let q = 0; q < 4; q++) {
      const rows = box(turnGrid(filled, k.L, k.W, quarter(q), S));
      const [w, h] = q & 1 ? [k.W, k.L] : [k.L, k.W];
      assert.deepEqual([rows[0].length, rows.length], [w, h], `its size, turned ${q} quarters`);
      assert.ok(
        rows.every((r) => r.every((p) => p === 1)),
        `no step along an edge, turned ${q} quarters`,
      );
    }
  });
  test(`a ${k.n} facing west is the one facing east turned round, and north is south turned round`, () => {
    const src = Int8Array.from({ length: k.L * k.W }, (_, i) => i % 97);
    const turn = (q) => box(turnGrid(src, k.L, k.W, quarter(q), S));
    assert.deepEqual(turn(2), halfTurn(turn(0)), 'west');
    assert.deepEqual(turn(3), halfTurn(turn(1)), 'north');
  });
}
