// SPDX-License-Identifier: GPL-2.0-or-later
// mselin/gta-c64#132: an officer the player kills where another officer sees it is OFFICER DOWN, radioed to every
// unit: a banner, the radio line, the heat up to at least OFFICER_DOWN.heat and every manned police car chasing.
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { HT, KIND, NOTICE, OFFICER_DOWN } from '../../js/config.js';
import { genMap } from '../../js/world.js';
import { G, P, resetState } from '../../js/state.js';
import { mkCar, mkPed } from '../../js/entities.js';
import { killPed } from '../../js/peds.js';

before(() => genMap());
beforeEach(() => {
  resetState();
  G.screen = 'play';
  Object.assign(P, { x: 400, y: 112 });
});

const AT = { x: 420, y: 112 };
function officer(dx = 0) {
  const q = mkPed(AT.x + dx, AT.y, 'cop');
  G.peds.push(q);
  return q;
}
function patrol(far) {
  const c = Object.assign(mkCar(KIND.police, AT.x + far, AT.y, 0), { ai: 'traffic', driver: true, dir: 0, sp: 40 });
  G.cars.push(c);
  return c;
}

test('seen by an officer on foot: the banner, the radio, the heat, and every unit on the way', () => {
  const victim = officer();
  officer(NOTICE.foot - 5);
  const away = patrol(3000); // far across the city: it hears the radio, not the shot
  killPed(victim, true, P);
  assert.equal(G.banner && G.banner.t, 'OFFICER DOWN');
  assert.match(G.msgTxt, /^RADIO: OFFICER DOWN IN /);
  assert.ok(G.heat >= OFFICER_DOWN.heat, `heat ${G.heat}`);
  assert.ok(G.heatPts >= HT[OFFICER_DOWN.heat]);
  assert.equal(away.ai, 'cop', 'the far patrol comes for the player');
});

test('seen from a police car with an officer at the wheel', () => {
  const victim = officer();
  patrol(NOTICE.car - 5);
  killPed(victim, true, P);
  assert.equal(G.banner && G.banner.t, 'OFFICER DOWN');
});

test('unseen, it is the crime and no more', () => {
  const victim = officer();
  officer(NOTICE.foot + 20); // too far to see
  const empty = patrol(10);
  empty.driver = false; // nobody in it
  const away = patrol(3000);
  killPed(victim, true, P);
  assert.equal(G.banner, null);
  assert.doesNotMatch(G.msgTxt, /OFFICER DOWN/);
  assert.ok(G.heat < OFFICER_DOWN.heat, `heat ${G.heat}`);
  assert.equal(away.ai, 'traffic');
});

test('a knocked-down officer sees nothing', () => {
  const victim = officer();
  officer(5).ko = 3;
  killPed(victim, true, P);
  assert.equal(G.banner, null);
});

test('an officer killed by someone else is no officer down for the player', () => {
  const victim = officer();
  officer(5);
  killPed(victim, false, null);
  assert.equal(G.banner, null);
  assert.equal(G.heat, 0);
});
