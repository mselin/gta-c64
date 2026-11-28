// SPDX-License-Identifier: GPL-2.0-or-later
// mselin/gta-c64#138: an officer on foot with the player in sight radios for backup. The nearest BACKUP.cars manned
// police cars that are not chasing already come, and no officer calls again for BACKUP.every seconds.
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BACKUP, KIND, NOTICE } from '../../js/config.js';
import { genMap, waterAt } from '../../js/world.js';
import { G, P, resetState } from '../../js/state.js';
import { mkCar, mkPed } from '../../js/entities.js';
import { updPeds } from '../../js/peds.js';

const DT = 1 / 60;
const AT = { x: 420, y: 112 };
before(() => genMap());
beforeEach(() => {
  resetState();
  G.screen = 'play';
  G.heat = 1;
  Object.assign(P, { x: 400, y: 112 });
});

function officer(dx = 0) {
  const q = mkPed(AT.x + dx, AT.y, 'cop');
  G.peds.push(q);
  return q;
}
function patrol(far, more = {}) {
  const c = Object.assign(mkCar(KIND.police, AT.x + far, AT.y, 0), {
    ai: 'traffic',
    driver: true,
    dir: 0,
    sp: 40,
    ...more,
  });
  G.cars.push(c);
  return c;
}

test('the spot is dry land, and the player is in sight of the officer', () => {
  assert.equal(waterAt(AT.x, AT.y), false);
  assert.ok(Math.hypot(AT.x - P.x, AT.y - P.y) < NOTICE.foot);
});

test('an officer on foot in sight of the player calls the nearest patrols, and the radio says so', () => {
  officer();
  const cars = [patrol(300), patrol(900), patrol(150), patrol(2000)];
  updPeds(DT);
  assert.match(G.msgTxt, /^RADIO: FOOT PURSUIT IN [A-Z ]+\. REQUESTING BACKUP\.$/);
  assert.equal(BACKUP.cars, 2);
  assert.deepEqual(
    cars.map((c) => c.ai),
    ['cop', 'traffic', 'cop', 'traffic'],
    'the two nearest come',
  );
  assert.ok(cars[0].vx > 0, 'they set off at the speed they were going');
  assert.equal(G.backupT, BACKUP.every);
});

test('the radio stays quiet until the cooldown ends, then the next call goes out', () => {
  officer().spd = 0; // stands where it is, rather than walk up and arrest the player while the time passes
  patrol(150);
  updPeds(DT);
  const second = patrol(300);
  G.msgTxt = '';
  for (let t = 0; t < BACKUP.every - 1; t += DT) updPeds(DT);
  assert.equal(second.ai, 'traffic', 'not called during the cooldown');
  assert.equal(G.msgTxt, '');
  for (let t = 0; t < 2; t += DT) updPeds(DT);
  assert.equal(second.ai, 'cop', 'called once it is over');
  assert.match(G.msgTxt, /REQUESTING BACKUP/);
});

test('cars that cannot come are not called: chasing already, empty, wrecked, flooded, or the player’s', () => {
  officer();
  const chasing = patrol(100, { ai: 'cop' });
  patrol(110, { driver: false, ai: null });
  patrol(120, { dead: true });
  patrol(130, { flooded: true });
  const mine = patrol(140);
  P.car = mine;
  updPeds(DT);
  assert.equal(G.msgTxt, '', 'nobody to send, so no call');
  assert.equal(G.backupT, 0);
  assert.equal(mine.ai, 'traffic');
  assert.equal(chasing.ai, 'cop');
});

test('no call with the heat at 0, the player out of sight, or the officer knocked down', () => {
  const q = officer();
  const c = patrol(150);
  G.heat = 0;
  updPeds(DT);
  G.heat = 1;
  Object.assign(P, { x: AT.x - NOTICE.foot - 10 });
  updPeds(DT);
  Object.assign(P, { x: 400 });
  q.ko = 3;
  updPeds(DT);
  assert.equal(c.ai, 'traffic');
  assert.equal(G.msgTxt, '');
});

test('a swimming officer has no hand free for the radio', () => {
  const q = mkPed(880, 112, 'cop'); // the middle of the canal
  assert.ok(waterAt(q.x, q.y));
  G.peds.push(q);
  Object.assign(P, { x: 860, y: 112 });
  const c = patrol(150);
  updPeds(DT);
  assert.equal(c.ai, 'traffic');
  assert.equal(G.msgTxt, '');
});
