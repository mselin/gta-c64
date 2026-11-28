// SPDX-License-Identifier: GPL-2.0-or-later
// mselin/gta-c64#130: at the wheel of a police car the horn button switches its siren and lights on and off.
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { KIND, SIREN_OFF, SIREN_ON } from '../../js/config.js';
import { genMap } from '../../js/world.js';
import { G, K, P, edge, resetState } from '../../js/state.js';
import { mkCar } from '../../js/entities.js';
import { copLights } from '../../js/cars.js';
import { updPlayer } from '../../js/player.js';
import { updHeat } from '../../js/heat.js';

const DT = 1 / 60;
before(() => genMap());
beforeEach(() => {
  resetState();
  G.screen = 'play';
  for (const k in K) delete K[k];
});

function drive(kind) {
  const c = mkCar(kind, 400, 112, 0);
  G.cars.push(c);
  P.car = c;
  Object.assign(P, { x: c.x, y: c.y });
  return c;
}
function press() {
  edge.fire = true;
  updPlayer(DT);
  edge.fire = false;
}

test('the horn button switches a police car’s siren and lights on, then off', () => {
  const c = drive(KIND.police);
  assert.equal(copLights(c), false, 'off to start with');
  press();
  assert.equal(c.siren, true);
  assert.equal(copLights(c), true, 'the roof bar flashes');
  assert.equal(G.msgTxt, SIREN_ON);
  press();
  assert.equal(c.siren, false);
  assert.equal(copLights(c), false);
  assert.equal(G.msgTxt, SIREN_OFF);
});

test('the siren wails while it is on, with no heat and no police near', () => {
  const c = drive(KIND.police);
  G.heat = 0;
  updHeat(DT);
  assert.equal(G.sirenT, 0, 'silent while off');
  c.siren = true;
  updHeat(DT);
  assert.ok(G.sirenT > 0, 'the wail has started');
  assert.equal(G.siren, false, 'the border does not flash: that warns of the police');
});

test('any other car still sounds the horn', () => {
  const c = drive(KIND.sedan);
  press();
  assert.ok(!c.siren);
  assert.notEqual(G.msgTxt, SIREN_ON);
});

test('the lights stay on when the player gets out, and the siren goes on wailing', () => {
  const c = drive(KIND.police);
  press();
  P.car = null;
  G.sirenT = 0;
  assert.equal(copLights(c), true, 'the empty car still flashes');
  updHeat(DT);
  assert.ok(G.sirenT > 0, 'it wails beside the player');
});
