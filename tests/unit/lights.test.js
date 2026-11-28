// SPDX-License-Identifier: GPL-2.0-or-later
// A police car's red and blue light bar and its siren (mselin/gta-c64#122, #130). The police switch them on: a
// chasing car while there is any heat, and from heat LIGHTS.heat every police car with an officer at the wheel.
// Once on they stay on, the officer out of the car too, until the car floods, or the heat is below LIGHTS.heat
// and the player is more than NOTICE.car away from it.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { KIND, LIGHTS, NOTICE } from '../../js/config.js';
import { G, P, resetState } from '../../js/state.js';
import { mkCar } from '../../js/entities.js';
import { copLights, copLightsStep, flood } from '../../js/cars.js';

beforeEach(() => {
  resetState();
  Object.assign(P, { x: 100, y: 100 });
});
const cop = (o = {}) => Object.assign(mkCar(KIND.police, 100, 100, 0), { driver: true }, o);
const step = (c) => (copLightsStep(c), copLights(c));

test('a chasing police car switches on with any heat, and not with none', () => {
  G.heat = 0;
  assert.equal(step(cop({ ai: 'cop' })), false);
  G.heat = 1;
  assert.equal(step(cop({ ai: 'cop' })), true);
});

test('a patrol switches on only from heat LIGHTS.heat', () => {
  G.heat = LIGHTS.heat - 1;
  assert.equal(step(cop()), false);
  G.heat = LIGHTS.heat;
  assert.equal(step(cop()), true);
});

test('the lights stay on when the officer gets out', () => {
  G.heat = 1;
  const c = cop({ ai: 'cop' });
  step(c);
  Object.assign(c, { ai: null, driver: false });
  assert.equal(step(c), true);
});

test('they cool down: heat below LIGHTS.heat and the player out of sight', () => {
  G.heat = LIGHTS.heat;
  const c = cop({ driver: false });
  c.siren = true;
  Object.assign(P, { x: 100 + NOTICE.car + 10 });
  assert.equal(step(c), true, 'the heat is still high');
  G.heat = LIGHTS.heat - 1;
  Object.assign(P, { x: 100 + NOTICE.car - 10 });
  assert.equal(step(c), true, 'the player is still in sight');
  Object.assign(P, { x: 100 + NOTICE.car + 10 });
  assert.equal(step(c), false, 'cooled down');
});

test('with the heat gone they go off, in sight or not', () => {
  const c = cop({ driver: false, siren: true });
  G.heat = 0;
  assert.equal(step(c), false);
});

test('a police car that floods goes dark for good', () => {
  G.heat = 5;
  const c = cop({ ai: 'cop' });
  step(c);
  G.cars.push(c);
  flood(c);
  assert.equal(step(c), false);
});

test('no lights on a wreck or another kind of car', () => {
  G.heat = 5;
  assert.equal(step(cop({ dead: true, ai: 'cop' })), false);
  assert.equal(step(Object.assign(mkCar(KIND.sedan, 0, 0, 0), { driver: true, ai: 'cop' })), false);
});

test("the police do not switch the player's police car", () => {
  G.heat = 5;
  const mine = cop({ ai: 'cop' });
  P.car = mine;
  assert.equal(step(mine), false);
});
