// SPDX-License-Identifier: GPL-2.0-or-later
// Wasted with less than the hospital's bill, by anyone: the hospital hands the player to the police, and they are
// busted. With no cash at all, the game is over: the jail ending.
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { PENALTY } from '../../js/config.js';
import { genMap, COPS, HOSP } from '../../js/world.js';
import { G, P, resetState } from '../../js/state.js';
import { down, fine, hurt, lastDown, respawn } from '../../js/player.js';

before(() => genMap());
beforeEach(() => {
  resetState();
  G.screen = 'play';
  G.cars = [];
  G.peds = [];
  Object.assign(P, { x: 226, y: 304, ammo: 9, knife: true });
});

test('enough for the bill: the hospital, billed in full', () => {
  G.cash = PENALTY.bill;
  down('dead');
  respawn();
  assert.deepEqual([P.x, P.y, G.cash], [HOSP.x, HOSP.y, 0]);
  assert.match(G.msgTxt, /^ST\. INVOICE HOSPITAL: AMBULANCE RIDE -\$500/);
  assert.ok(P.knife && P.ammo === 9, 'no police about: armed still');
});

test('short of the bill: busted, at the police station, fined, disarmed', () => {
  G.cash = PENALTY.bill - 1;
  hurt(999, 'A PEDESTRIAN. IN THIS ECONOMY?');
  assert.equal(G.screen, 'down');
  assert.equal(lastDown(), 'dead', 'the banner, and the presence, still say flatlined');
  assert.ok(!P.knife && P.ammo === 0, 'the police take the weapons');
  respawn();
  assert.equal(G.screen, 'play');
  assert.deepEqual([P.x, P.y], [COPS.x, COPS.y]);
  assert.equal(G.cash, 499 - fine(0));
  assert.match(G.msgTxt, /^CAN'T PAY ST\. INVOICE\? THE POLICE CAN\. CIVIL ASSET FORFEITURE: -\$100\./);
});

test('no cash at all: busted and broke, the game is over', () => {
  G.cash = 0;
  down('dead', null, true);
  respawn();
  assert.equal(G.screen, 'over');
});

test('the next time, with the bill to hand, it is the hospital again', () => {
  G.cash = 0;
  down('dead');
  G.cash = 1000;
  down('dead');
  respawn();
  assert.deepEqual([P.x, P.y], [HOSP.x, HOSP.y]);
});

// mselin/gta-c64#144: the more heat at the bust, the more it costs, in dollars, so the money can run out.
test('the fine is $100 at heat 0 or 1, up to $1000 at heat 5', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((h) => fine(h)),
    [100, 100, 250, 500, 750, 1000],
  );
  for (const [heat, left] of [
    [1, 4900],
    [3, 4500],
    [5, 4000],
  ]) {
    resetState();
    G.screen = 'play';
    G.cash = 5000;
    G.heat = heat;
    down('busted');
    respawn();
    assert.equal(G.cash, left, `busted at heat ${heat}`);
    assert.equal(G.heat, 0);
    assert.ok(G.msgTxt.includes(`CIVIL ASSET FORFEITURE: -$${5000 - left}.`), G.msgTxt);
  }
});

test('short of the fine: busted and broke, the game is over', () => {
  for (const [cash, heat, over] of [
    [999, 5, true],
    [1000, 5, false],
    [99, 1, true],
    [100, 1, false],
  ]) {
    resetState();
    G.screen = 'play';
    G.cash = cash;
    G.heat = heat;
    down('busted');
    respawn();
    assert.equal(G.screen, over ? 'over' : 'play', `$${cash} at heat ${heat}`);
    if (!over) assert.equal(G.cash, 0, 'paid in full, down to the last dollar');
  }
  resetState();
  G.screen = 'play';
  G.cash = 450;
  down('dead');
  respawn();
  assert.equal([G.screen, G.cash].join(), 'play,350', 'short of the bill, but not of the fine: the game goes on');
});
