// SPDX-License-Identifier: GPL-2.0-or-later
// Constructors for cars and pedestrians.
import { CCOLS, DIRS, HONK, PACE } from './config.js';
import { R, pick } from './util.js';
import { COP, SKATE } from './figures.js';

export function mkCar(kind, x, y, a, col) {
  return {
    x,
    y,
    a,
    vx: 0,
    vy: 0,
    kind,
    col: col != null ? col : kind.col != null ? kind.col : pick(CCOLS),
    hp: kind.hp,
    ai: null,
    driver: false,
    dir: 0,
    sp: 0,
    cruise: 0,
    inI: false,
    nd: null,
    jam: 0,
    burn: 0,
    dead: false,
    stuck: 0,
    rev: 0,
    parked: false,
    boxedT: 0, // seconds the player has been boxed in in it, on end (updHeat)
    windowT: 0, // seconds an officer has been at its window, on end
    respond: false, // a police car answering a radio call, heard from further off while its siren is on (heat.js)
    smk: 0,
    ghost: 0,
    flooded: false,
    used: false, // the player has driven it
    idle: 0, // seconds an abandoned car has sat still
    sink: 0, // 0 afloat to 1 on the bottom, once flooded
    w: 0, // how fast it is spinning, in radians a second: from a knock off its middle
    // Cursed driver assistance (js/adas.js): null for a car without it.
    lane: null, // lane assist
    aeb: null, // emergency braking
    theft: null, // anti-theft
    alarm: 0, // seconds its alarm has still to sound
    alarmT: 0, // to its next note
    alarmHi: false, // the high note, and its lights on
  };
}
/**
 * How far under a flooded car is, as drawn: 0 not in the water, 1 awash to the sills,
 * 2 water over the bodywork, 3 on the bottom.
 */
export const sinkStage = (c) => (!c.flooded ? 0 : c.sink < 0.3 ? 1 : c.sink < 0.75 ? 2 : 3);
/**
 * What ordinary passers-by may wear. Never the police light blue (14) or navy (6), or the player's yellow (7),
 * and never a white cap: those looks are kept for the police and the player, so they stand out in a crowd.
 */
export const CIV_SHIRTS = [4, 8, 3, 2, 10, 9, 5, 1],
  CIV_HAIR = [0, 9, 8, 7, 0],
  CIV_LEGS = [11, 9, 0, 12];
/**
 * Big Honk (see HONK in config.js). A goose, so clothes do not come into it; made without any random numbers,
 * so a new game is the same with him as without.
 */
export function mkHonk() {
  return {
    x: HONK.x,
    y: HONK.y,
    dx: 0,
    dy: 1,
    type: 'honk',
    spd: HONK.spd,
    shirt: 1,
    hair: 1,
    legs: 8,
    skin: 8,
    t: 0,
    flee: 0,
    fx: 0,
    fy: 0,
    jay: false,
    anim: 0,
    arm: 0,
    armT: 0,
    cd: 1,
    ko: 0, // never knocked down: a punch only ruffles him
    flap: 0,
    swim: false,
  };
}
export function mkPed(x, y, type) {
  const d = pick(DIRS),
    // Scooter riders wear light green, skaters a dark grey hoodie and cultists purple robes with the hood up.
    // A police officer's "hair" is a white cap.
    shirt =
      type === 'cop'
        ? COP.shirt
        : type === 'scoot'
          ? 13
          : type === 'skate'
            ? SKATE.shirt
            : type === 'cult'
              ? 4
              : pick(CIV_SHIRTS);
  let hair = type === 'cop' ? COP.cap : type === 'cult' ? 14 : pick(CIV_HAIR);
  // A head the same colour as the shirt would vanish into the shoulders.
  while (hair === shirt) hair = pick(CIV_HAIR);
  return {
    x,
    y,
    dx: d[0],
    dy: d[1],
    type,
    // A scooter or a skateboard is a vehicle: its speed is its own, not its rider's pace.
    spd:
      type === 'scoot'
        ? 52
        : type === 'skate'
          ? SKATE.spd
          : type === 'cop'
            ? PACE.cop
            : type === 'cult'
              ? 0
              : PACE.civ + R() * PACE.civMore,
    shirt,
    hair,
    legs: type === 'cop' ? COP.legs : pick(CIV_LEGS),
    skin: pick([10, 10, 8]),
    t: R() * 3,
    flee: 0,
    fx: 0,
    fy: 0,
    jay: false,
    anim: R() * 9,
    arm: 0,
    armT: 0,
    ko: 0, // seconds left lying knocked down
    wait: 0, // seconds stood at a car in the way
    round: null, // stepping round a car: { dx, dy, t }
    cd: 1,
  };
}
