// SPDX-License-Identifier: GPL-2.0-or-later
// Car handling, collisions, traffic and police driving, damage and explosions.
import {
  BLK,
  DIRS,
  GRASS,
  GRIP,
  HANDLING,
  LIGHTS,
  HIT,
  KIND,
  LOT,
  NB,
  NOTICE,
  PAL,
  PI,
  PLAZA,
  RAM,
  ROAD,
  WALK,
} from './config.js';
import { R, angDiff, clamp, hyp, mod, pick } from './util.js';
import { decals, footClear, tileAt, wallAt, waterAt } from './world.js';
import { sfx } from './audio.js';
import { G, P, msg, onScreen, pop, ppos } from './state.js';
import { mkPed } from './entities.js';
import { crime } from './heat.js';
import { killPed } from './peds.js';
import { hurt } from './player.js';
import { failJob } from './missions.js';
import { alarmStep } from './adas.js';

export function carHits(c, x, y) {
  const h = c.kind.L / 2 - 4,
    cs = Math.cos(c.a),
    sn = Math.sin(c.a);
  for (let t = -1; t <= 1; t++) {
    const px = x + cs * h * t,
      py = y + sn * h * t;
    if (wallAt(px - 4, py - 4) || wallAt(px + 4, py - 4) || wallAt(px - 4, py + 4) || wallAt(px + 4, py + 4))
      return true;
  }
  return false;
}
const BUMP = 35; // hitting something slower than this (pixels a second) does no damage
function impact(c, spd) {
  if (spd > BUMP) {
    c.hp -= (spd - BUMP) * 0.14;
    if (onScreen(c.x, c.y, 10)) {
      sfx.crash(spd / 300);
      for (let i = 0; i < 4; i++)
        G.parts.push({ x: c.x, y: c.y, vx: (R() - 0.5) * 80, vy: (R() - 0.5) * 80, l: 0.3, col: 7 });
    }
  }
}
function skid(c, on) {
  const h = c.kind.L / 2 - 4,
    w = c.kind.W / 2 - 2,
    cs = Math.cos(c.a),
    sn = Math.sin(c.a),
    bx = c.x - cs * h,
    by = c.y - sn * h,
    p = [bx - sn * w, by + cs * w, bx + sn * w, by - cs * w];
  if (on && c.sk) {
    for (let i = 0; i < 4; i += 2) {
      const x0 = c.sk[i],
        y0 = c.sk[i + 1],
        x1 = p[i],
        y1 = p[i + 1],
        n = Math.max(1, Math.ceil(hyp(x1 - x0, y1 - y0)));
      if (n > 12) continue;
      for (let q = 1; q <= n; q++) {
        const x = Math.floor(x0 + ((x1 - x0) * q) / n),
          y = Math.floor(y0 + ((y1 - y0) * q) / n),
          t = tileAt(x, y);
        if (t === ROAD || t === LOT) decals.ctx.fillStyle = PAL[0];
        else if (t === WALK || t === PLAZA) decals.ctx.fillStyle = PAL[12];
        else if (t === GRASS) decals.ctx.fillStyle = PAL[9];
        else continue;
        decals.ctx.fillRect(x, y, 1, 1);
      }
    }
    if (R() < 0.25 && onScreen(c.x, c.y, 10))
      G.parts.push({
        x: bx + (R() - 0.5) * 6,
        y: by + (R() - 0.5) * 6,
        vx: (R() - 0.5) * 14,
        vy: (R() - 0.5) * 14 - 6,
        l: 0.4,
        col: R() < 0.5 ? 15 : 12,
        s: 2,
      });
  }
  c.sk = on ? p : null;
}
/** How much of a car is over water: 0, 1/3, 2/3 or 1, sampled at its nose, middle and tail. */
export function wetness(c) {
  const h = c.kind.L / 2 - 3,
    cs = Math.cos(c.a),
    sn = Math.sin(c.a);
  let n = 0;
  for (let t = -1; t <= 1; t++) if (waterAt(c.x + cs * h * t, c.y + sn * h * t)) n++;
  return n / 3;
}
/** A flooded car goes down over a few seconds, trailing bubbles. */
export function sinkStep(c, dt) {
  if (!c.flooded || c.sink >= 1) return;
  c.sink = Math.min(1, c.sink + dt / 4);
  if (R() < dt * 9 && onScreen(c.x, c.y, 10))
    G.parts.push({
      x: c.x + (R() - 0.5) * 14,
      y: c.y + (R() - 0.5) * 10,
      vx: 0,
      vy: -9,
      l: 0.5,
      col: R() < 0.5 ? 14 : 1,
      s: 1,
    });
}
/**
 * A car that is wholly in the water floods: the engine dies for good, it stops and starts to sink.
 * It does not catch fire or blow up from this. A driver is left swimming where it went down: the player, or
 * whoever had the wheel, a police officer from a police car, and swims for the bank as anyone in the water does.
 */
export function flood(c) {
  if (c.flooded) return;
  if (c.driver && P.car !== c) G.peds.push(mkPed(c.x, c.y, c.kind === KIND.police ? 'cop' : 'civ'));
  c.flooded = true;
  c.siren = false; // under water, the lights and the siren are done for
  c.sink = 0;
  // Water puts a fire out. A wreck floods and sinks like anything else.
  c.burn = 0;
  if (c.hp <= 0) c.hp = 1;
  c.ai = null;
  c.driver = false;
  c.parked = false;
  if (onScreen(c.x, c.y, 20)) {
    sfx.splash();
    for (let i = 0; i < 26; i++) {
      const a = R() * 7,
        s = 20 + R() * 70;
      G.parts.push({
        x: c.x,
        y: c.y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        l: 0.3 + R() * 0.4,
        col: pick([1, 3, 14]),
        s: 2,
      });
    }
  }
  if (P.car === c) {
    // The driver is left in the water where the car went down, and has to swim for the bank.
    P.car = null;
    P.x = c.x;
    P.y = c.y;
    P.swim = true;
    msg('THE CAR IS GONE. SWIM FOR IT. THE WARRANTY DOES NOT COVER THIS.');
  }
  if (G.job && G.job.car === c) failJob('THE LIMO IS NOW A SUBMARINE');
}
/**
 * Move a car that overlaps a wall to the nearest spot where it fits, looking up to 24 pixels away.
 * Cars should never end up in a wall; this puts one back if something ever does. False if there is no room.
 */
function unstick(c) {
  for (let r = 1; r <= 24; r++)
    for (let i = 0; i < 16; i++) {
      const x = c.x + Math.cos((i * PI) / 8) * r,
        y = c.y + Math.sin((i * PI) / 8) * r;
      if (!carHits(c, x, y)) {
        c.x = x;
        c.y = y;
        return true;
      }
    }
  return false;
}
/**
 * A car stopped by a wall one way that only clips its corner slips up to 3 pixels the other way, past the corner,
 * instead of being held there. Without this, a car whose nose had caught a corner could hardly back away from it.
 * (ux, uy) is the way it may slip and v its speed that way, which says which side to try first.
 */
function slip(c, x, y, ux, uy, v) {
  const s = v < 0 ? -1 : 1;
  for (let d = 1; d <= 3; d++)
    for (const t of [s * d, -s * d])
      if (!carHits(c, x + ux * t, y + uy * t)) {
        c.x = x + ux * t;
        c.y = y + uy * t;
        return true;
      }
  return false;
}
export function carPhys(c, thr, steer, dt, hb) {
  // Walls are never passed through. A car found overlapping one is moved out first; if there is no room nearby
  // it stays where it is rather than being let through.
  if (carHits(c, c.x, c.y) && !unstick(c)) {
    c.vx = c.vy = 0;
    return;
  }
  if (c.flooded) {
    // Dead in the water: no engine, no steering, just the last of its momentum.
    const drag = Math.max(0, 1 - 4 * dt);
    c.vx *= drag;
    c.vy *= drag;
    if (!carHits(c, c.x + c.vx * dt, c.y + c.vy * dt)) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
    }
    c.slide = 0;
    c.w = 0;
    skid(c, false);
    return;
  }
  const k = c.kind,
    oa = c.a;
  let fx = Math.cos(c.a),
    fy = Math.sin(c.a);
  const f0 = c.vx * fx + c.vy * fy,
    // Wading: the more of the car is in the water, the more it drags, and the less the tyres can do.
    wet = wetness(c),
    grass = tileAt(c.x, c.y) === GRASS,
    // What the tyres can hold sideways, in pixels a second each second.
    grip =
      GRIP[k.n] *
      (hb ? 0.28 : thr < 0 && f0 > 5 ? 0.6 : 1) *
      (c.hp < 40 ? 0.85 : 1) *
      (1 - 0.5 * wet) *
      (grass ? HANDLING.grassGrip : 1);
  // Steering. Slowly, the car turns on its tightest circle, a radius of about 18; from 55 px/s at most 3 radians a
  // second. But never sharper than the tyres can hold: turning at w radians a second at speed v asks them for v·w
  // sideways, so the turn is kept to grip / v, and a fast car takes a wider line. The handbrake lets the back
  // go: then the car turns faster than that, and slides.
  let yaw = 3 * clamp(f0 / 55, -1, 1) * (hb ? 1.3 : 1);
  if (!hb) {
    const most = grip / Math.max(1, Math.abs(f0));
    yaw = clamp(yaw, -most, most);
  }
  // Settling on a straight line: a car someone is driving, with the wheel straight and not spinning, within
  // HANDLING.snap of one of the eight ways (the axes and the diagonals), eases onto it and keeps exactly to it.
  // Otherwise a car let go of a little off a street's line would drift across the street for ever. It eases on,
  // quick at first and gentler as it lines up, so it looks like the car straightening up, not a lock.
  if (!steer && !hb && !c.w && (c === P.car || c.ai === 'cop') && Math.abs(f0) > 5) {
    const to = Math.round(c.a / (PI / 4)) * (PI / 4),
      off = angDiff(to, c.a);
    if (Math.abs(off) < HANDLING.snap) {
      const most =
        Math.min(
          Math.abs(yaw),
          clamp(HANDLING.settle * Math.abs(off), HANDLING.settleMin, HANDLING.settleMax),
        ) * dt;
      c.a = Math.abs(off) <= most ? to : c.a + Math.sign(off) * most;
    }
  }
  // A spin from a knock turns the car too, and the tyres stop it.
  c.a += (steer * yaw + c.w) * dt;
  if (c.w) {
    const stop = grip * HANDLING.spinGrip * dt;
    c.w = Math.abs(c.w) <= stop ? 0 : c.w - Math.sign(c.w) * stop;
  }
  // A turn that would swing the car into a wall does not happen. (Checking for a wall only after turning used to
  // count the car as already stuck in it, which let it drive straight through.)
  if (c.a !== oa && carHits(c, c.x, c.y)) {
    c.a = oa;
    c.w = 0;
  }
  fx = Math.cos(c.a);
  fy = Math.sin(c.a);
  let fwd = c.vx * fx + c.vy * fy,
    lat = -c.vx * fy + c.vy * fx;
  const braking = thr < 0 && fwd > 5,
    wheelspin = thr > 0 && fwd < 45 && fwd > -5 && k.acc > 150;
  if (thr > 0) fwd += k.acc * thr * (1 - 0.6 * wet) * dt;
  else if (thr < 0) fwd -= (fwd > 5 ? k.acc * 2.2 : k.acc * 0.6) * -thr * dt;
  if (hb) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), k.acc * 1.2 * dt);
  fwd -= fwd * 0.5 * dt;
  if (!thr) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), 45 * dt);
  fwd -= fwd * 4 * wet * dt;
  // Grass is hard going as well as slippery.
  if (grass) fwd -= fwd * HANDLING.grassDrag * dt;
  const mx = k.max * (c.hp < 40 ? 0.7 : 1) * (1 - 0.7 * wet);
  fwd = clamp(fwd, -mx * 0.4, mx);
  lat -= Math.sign(lat) * Math.min(Math.abs(lat), grip * dt);
  lat *= Math.max(0, 1 - 1.2 * dt);
  c.slide = Math.abs(lat);
  skid(
    c,
    c.slide > 26 || (braking && fwd > 75) || (hb && Math.abs(fwd) > 30) || wheelspin || Math.abs(c.w) > 2,
  );
  c.vx = fx * fwd - fy * lat;
  c.vy = fy * fwd + fx * lat;
  // Each way separately, so a car that hits a wall at an angle bounces off it and slides along it.
  const nx = c.x + c.vx * dt;
  if (!carHits(c, nx, c.y)) c.x = nx;
  else if (!slip(c, nx, c.y, 0, 1, c.vy)) {
    impact(c, Math.abs(c.vx));
    c.vx *= -0.3;
  }
  const ny = c.y + c.vy * dt;
  if (!carHits(c, c.x, ny)) c.y = ny;
  else if (!slip(c, c.x, ny, 1, 0, c.vx)) {
    impact(c, Math.abs(c.vy));
    c.vy *= -0.3;
  }
  if (wet > 0 && Math.abs(fwd) > 20 && R() < dt * 30 && onScreen(c.x, c.y, 10))
    G.parts.push({
      x: c.x + (R() - 0.5) * 10,
      y: c.y + (R() - 0.5) * 10,
      vx: -c.vx * 0.2,
      vy: -c.vy * 0.2,
      l: 0.3,
      col: R() < 0.5 ? 1 : 14,
      s: 2,
    });
  if (wetness(c) >= 1) flood(c);
}
/**
 * A knock: the change of speed (dvx, dvy) from a crash at the point (px, py). A knock off the car's middle
 * spins it as well, the more the further off the middle and the shorter the car.
 */
function push(c, dvx, dvy, px, py) {
  c.vx += dvx;
  c.vy += dvy;
  const rx = px - c.x,
    ry = py - c.y,
    inertia = (HANDLING.spinInertia * (c.kind.L * c.kind.L + c.kind.W * c.kind.W)) / 12;
  c.w += (rx * dvy - ry * dvx) / inertia;
}
function trafficAI(c, dt) {
  const D = DIRS[c.dir];
  let want = c.cruise;
  c.ghost -= dt;
  if (c.ghost <= 0) {
    for (const o of G.cars) {
      if (o === c) continue;
      const rx = o.x - c.x,
        ry = o.y - c.y,
        f = rx * D[0] + ry * D[1];
      if (f > 4 && f < 36 && Math.abs(rx * D[1] - ry * D[0]) < 9) {
        want = 0;
        break;
      }
    }
    if (want) {
      // Someone on foot ahead, near enough to the car's line that it would hit them.
      const inPath = (x, y) => {
        const rx = x - c.x,
          ry = y - c.y,
          f = rx * D[0] + ry * D[1];
        return f > 4 && f < HIT.ahead && Math.abs(rx * D[1] - ry * D[0]) < HIT.lane;
      };
      if (G.peds.some((p) => inPath(p.x, p.y)) || (!P.car && inPath(P.x, P.y))) want = 0;
    }
  }
  c.sp += clamp(want - c.sp, -220 * dt, 70 * dt);
  c.x += D[0] * c.sp * dt;
  c.y += D[1] * c.sp * dt;
  if (c.sp < 3) {
    c.jam += dt;
    if (c.jam > 3.5) {
      c.ghost = 1.6;
      c.jam = 0;
      if (onScreen(c.x, c.y, 0) && R() < 0.5) sfx.horn();
    }
  } else c.jam = 0;
  const ix = Math.floor(c.x / BLK),
    iy = Math.floor(c.y / BLK),
    inI = c.x - ix * BLK < 32 && c.y - iy * BLK < 32;
  if (inI && !c.inI) {
    const ok = (d) => (d === 0 ? ix < NB : d === 2 ? ix > 0 : d === 1 ? iy < NB : iy > 0);
    const o = [0, 1, 2, 3].filter((d) => d !== (c.dir + 2) % 4 && ok(d));
    c.nd = o.includes(c.dir) && R() < 0.5 ? c.dir : o.length ? pick(o) : (c.dir + 2) % 4;
  }
  if (inI && c.nd != null && c.nd !== c.dir) {
    const X0 = ix * BLK,
      Y0 = iy * BLK;
    if (c.nd === 0 || c.nd === 2) {
      const ty = Y0 + (c.nd === 0 ? 24 : 8);
      if ((c.dir === 1 && c.y >= ty) || (c.dir === 3 && c.y <= ty)) {
        c.y = ty;
        c.dir = c.nd;
      }
    } else {
      const tx = X0 + (c.nd === 1 ? 8 : 24);
      if ((c.dir === 0 && c.x >= tx) || (c.dir === 2 && c.x <= tx)) {
        c.x = tx;
        c.dir = c.nd;
      }
    }
  }
  c.inI = inI;
  c.a += angDiff((c.dir * PI) / 2, c.a) * Math.min(1, 9 * dt);
  c.vx = DIRS[c.dir][0] * c.sp;
  c.vy = DIRS[c.dir][1] * c.sp;
}
function copTarget(c) {
  const p = ppos(),
    dx = p.x - c.x,
    dy = p.y - c.y,
    d = hyp(dx, dy),
    onV = mod(c.x, BLK) < 32,
    onH = mod(c.y, BLK) < 32,
    n = (k) => clamp(k, 0, NB) * BLK + 16;
  if (d < 90 || (!onV && !onH)) return p;
  if (onH && Math.abs(dy) < 28) return p;
  if (onV && Math.abs(dx) < 28) return p;
  const ix = Math.floor(c.x / BLK),
    iy = Math.floor(c.y / BLK);
  if (onV && onH)
    return Math.abs(dx) > Math.abs(dy)
      ? { x: n(ix + Math.sign(dx)), y: n(iy) }
      : { x: n(ix), y: n(iy + Math.sign(dy)) };
  if (onH) {
    const q = (c.x - 16) / BLK;
    return { x: n(Math.abs(dx) < 32 ? Math.round(q) : dx > 0 ? Math.ceil(q) : Math.floor(q)), y: n(iy) };
  }
  const q = (c.y - 16) / BLK;
  return { x: n(ix), y: n(Math.abs(dy) < 32 ? Math.round(q) : dy > 0 ? Math.ceil(q) : Math.floor(q)) };
}
function copAI(c, dt) {
  if (G.heat === 0 || G.screen !== 'play') {
    carPhys(c, 0, 0, dt);
    return;
  }
  const p = ppos(),
    d = hyp(p.x - c.x, p.y - c.y),
    spd = hyp(c.vx, c.vy);
  let t = copTarget(c),
    df = angDiff(Math.atan2(t.y - c.y, t.x - c.x), c.a);
  // From RAM.heat, with the player at the wheel, the car drives into the player's car rather than up to it.
  const ram = G.heat >= RAM.heat && !!P.car;
  if (ram && t.x === p.x && t.y === p.y) {
    // Where the player's car will be by the time this one gets there, as near as a straight run can say.
    const k = Math.min(RAM.lead, d / (spd + 60));
    t = { x: p.x + P.car.vx * k, y: p.y + P.car.vy * k };
    df = angDiff(Math.atan2(t.y - c.y, t.x - c.x), c.a);
  }
  // Backing off for another run at the player's car: straight back until there is room to build up speed.
  if (c.ramBack > 0 && (!ram || d > RAM.runup)) c.ramBack = 0;
  if (c.ramBack > 0) {
    c.ramBack -= dt;
    // Behind a moving car it drops back by braking to RAM.drop slower than the player; behind one standing still
    // that means reversing, straight back.
    const go = hyp(P.car.vx, P.car.vy);
    carPhys(c, spd > go - RAM.drop ? -1 : 0, go > 30 ? clamp(df * 2.5, -1, 1) : 0, dt);
    return;
  }
  if (c.rev > 0) {
    c.rev -= dt;
    carPhys(c, -1, -Math.sign(df) || 1, dt);
    return;
  }
  // Stalled against the player's car: back off, and come again.
  // (Pressed against it, its speed can still read high: what counts is that it gets no nearer.)
  const closing = c.ramD === undefined ? 0 : (c.ramD - d) / Math.max(dt, 1e-6);
  c.ramD = d;
  if (ram && d < 28 && closing < 20) {
    c.ramT = (c.ramT || 0) + dt;
    if (c.ramT > RAM.stall) {
      c.ramT = 0;
      c.ramBack = RAM.back;
    }
  } else c.ramT = 0;
  if (spd < 8 && d > 26) {
    c.stuck += dt;
    if (c.stuck > 1) {
      c.rev = 0.8;
      c.stuck = 0;
    }
  } else c.stuck = 0;
  let thr = Math.abs(df) > 1.3 && !ram ? 0.45 : 1;
  if (d < 24 && !ram) thr = 0;
  if (G.heat < 3 && d < 60 && spd > 90) thr = 0;
  carPhys(c, thr, clamp(df * 2.5, -1, 1), dt);
  const pspd = P.car ? hyp(P.car.vx, P.car.vy) : 0;
  if (d < 36 && spd < 30 && pspd < 30 && G.peds.filter((q) => q.type === 'cop').length < 4) {
    const s = sidePos(c);
    if (s) {
      G.peds.push(mkPed(s.x, s.y, 'cop'));
      c.ai = null;
      c.driver = false;
      sfx.door();
    }
  }
}
/**
 * Where someone getting out of a car ends up: beside a door if there is room to stand there,
 * otherwise the nearest clear spot round the car. Null if the car is completely boxed in.
 */
/**
 * Whether a police car's lights flash, and its siren wails: its switch, `c.siren` (mselin/gta-c64#122, #130). Not
 * on a wreck, nor once it has flooded.
 */
export function copLights(c) {
  return c.kind === KIND.police && !c.dead && !c.flooded && !!c.siren;
}
/**
 * The police switch a police car's lights and siren on: a chasing car while there is any heat, and from
 * LIGHTS.heat every police car an officer drives. Once on they stay on, with the officer out of the car too,
 * until it floods or they cool down: the heat below LIGHTS.heat and the player more than NOTICE.car away from it.
 * The car the player drives is theirs to switch (updPlayer in js/player.js).
 */
export function copLightsStep(c) {
  // Answering a radio call lasts as long as the siren does, and ends when the player takes the car (#140).
  if (!c.siren || c === P.car) c.respond = false;
  if (c.kind !== KIND.police || c.dead || c.flooded || c === P.car) return;
  if (G.heat > 0 && (c.ai === 'cop' || (c.driver && G.heat >= LIGHTS.heat))) c.siren = true;
  else if (c.siren && G.heat < LIGHTS.heat) {
    const p = ppos();
    if (G.heat <= 0 || hyp(c.x - p.x, c.y - p.y) > NOTICE.car) c.siren = false;
  }
}

export function sidePos(c) {
  for (const s of [1, -1]) {
    const x = c.x - Math.sin(c.a) * 12 * s,
      y = c.y + Math.cos(c.a) * 12 * s;
    if (footClear(x, y)) return { x, y };
  }
  for (let r = 14; r <= 30; r += 4)
    for (let i = 0; i < 12; i++) {
      const x = c.x + Math.cos((i / 12) * PI * 2) * r,
        y = c.y + Math.sin((i / 12) * PI * 2) * r;
      if (footClear(x, y)) return { x, y };
    }
  return null;
}
function explode(c) {
  if (c.dead) return;
  c.dead = true;
  c.ai = null;
  c.driver = false;
  c.burn = 0;
  sfx.boom();
  for (let i = 0; i < 34; i++) {
    const a = R() * 7,
      s = R() * 110;
    G.parts.push({
      x: c.x,
      y: c.y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      l: 0.4 + R() * 0.6,
      col: pick([7, 8, 2, 1, 0, 12]),
      s: R() < 0.4 ? 3 : 2,
    });
  }
  // Scorch the ground, unless it went up on the water.
  if (!waterAt(c.x, c.y)) {
    decals.ctx.fillStyle = PAL[0];
    for (let i = 0; i < 70; i++) {
      const a = R() * 7,
        r = R() * 14;
      decals.ctx.fillRect(Math.floor(c.x + Math.cos(a) * r), Math.floor(c.y + Math.sin(a) * r), 1, 1);
    }
  }
  for (const p of G.peds.slice()) if (hyp(p.x - c.x, p.y - c.y) < 30) killPed(p, false, c);
  for (const o of G.cars) if (o !== c && !o.dead && hyp(o.x - c.x, o.y - c.y) < 32) o.hp -= 55;
  if (P.car === c) {
    P.car = null;
    hurt(999, 'YOUR NO-CLAIMS BONUS IS GONE. SO ARE YOU.');
  } else if (!P.car && hyp(P.x - c.x, P.y - c.y) < 30) hurt(60);
  if (G.job && G.job.def.type === 'wreck') {
    G.job.n++;
    pop(c.x, c.y - 10, G.job.n + '/' + G.job.def.n, 7);
  }
  if (G.job && G.job.car === c) failJob('THE LIMO IS NOW ABSTRACT ART');
}
export function updCars(dt) {
  for (const c of G.cars) {
    sinkStep(c, dt);
    alarmStep(c, dt);
    copLightsStep(c);
    if (c.dead) {
      if (hyp(c.vx, c.vy) > 2) carPhys(c, 0, 0, dt);
      else c.w = 0;
      if (!c.flooded && R() < dt * 4)
        G.parts.push({ x: c.x, y: c.y, vx: (R() - 0.5) * 8, vy: -14, l: 1, col: R() < 0.5 ? 11 : 12, s: 2 });
      continue;
    }
    if (c === P.car) {
    } else if (c.ai === 'traffic') trafficAI(c, dt);
    else if (c.ai === 'cop') copAI(c, dt);
    else if (hyp(c.vx, c.vy) > 1 || c.w) carPhys(c, 0, 0, dt);
    else {
      c.vx = c.vy = 0;
    }
    if (c.hp < 45 && !(c.flooded && c.sink >= 0.3)) {
      c.smk -= dt;
      if (c.smk <= 0) {
        c.smk = 0.08;
        G.parts.push({
          x: c.x + Math.cos(c.a) * 7,
          y: c.y + Math.sin(c.a) * 7,
          vx: (R() - 0.5) * 10,
          vy: -18,
          l: 0.7,
          col: c.hp < 20 ? 0 : 12,
          s: 2,
        });
      }
    }
    if (c.hp <= 0 && !c.burn) c.burn = 2.6;
    if (c.burn > 0) {
      c.burn -= dt;
      if (R() < dt * 30)
        G.parts.push({
          x: c.x + (R() - 0.5) * 10,
          y: c.y + (R() - 0.5) * 8,
          vx: 0,
          vy: -25,
          l: 0.35,
          col: pick([7, 8, 2]),
          s: 2,
        });
      if (c.burn <= 0) explode(c);
    }
    if (c === P.car && c.ai !== null) c.ai = null;
  }
  // car-car
  for (let i = 0; i < G.cars.length; i++) {
    const a = G.cars[i];
    for (let j = i + 1; j < G.cars.length; j++) {
      const b = G.cars[j];
      if (Math.abs(a.x - b.x) > 30 || Math.abs(a.y - b.y) > 30) continue;
      // A car on the bottom is out of the way of the ones still on the surface.
      if ((a.flooded && a.sink >= 1) || (b.flooded && b.sink >= 1)) continue;
      const at = a.ai === 'traffic',
        bt = b.ai === 'traffic';
      if (at && bt) continue;
      let best = 0,
        nx = 0,
        ny = 0,
        px = 0,
        py = 0,
        weight = 0;
      for (const s of [-1, 1])
        for (const u of [-1, 1]) {
          const ax = a.x + Math.cos(a.a) * 5 * s,
            ay = a.y + Math.sin(a.a) * 5 * s,
            bx = b.x + Math.cos(b.a) * 5 * u,
            by = b.y + Math.sin(b.a) * 5 * u,
            dx = bx - ax,
            dy = by - ay,
            d = hyp(dx, dy) || 0.01,
            ov = 11 - d;
          if (ov > best) {
            best = ov;
            nx = dx / d;
            ny = dy / d;
          }
          // Where they touch: half way between each pair of ends that meet, weighted by how far they overlap.
          // (Just the nearest pair would put a knock square on a car's middle off to one end or the other.)
          if (ov > 0) {
            px += ((ax + bx) / 2) * ov;
            py += ((ay + by) / 2) * ov;
            weight += ov;
          }
        }
      if (best <= 0) continue;
      px /= weight;
      py /= weight;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny,
        hard = rv < -35,
        // How fast each was going at the other, before the knock: who rammed whom.
        goA = a.vx * nx + a.vy * ny,
        goB = -(b.vx * nx + b.vy * ny);
      const mvA = !at || hard,
        mvB = !bt || hard,
        sh = mvA && mvB ? 0.5 : 1;
      if (hard) {
        for (const c of [a, b])
          if (c.ai === 'traffic') {
            c.ai = null;
            c.vx = DIRS[c.dir][0] * c.sp;
            c.vy = DIRS[c.dir][1] * c.sp;
          }
      }
      if (mvA) {
        const x = a.x - nx * best * sh,
          y = a.y - ny * best * sh;
        if (!carHits(a, x, y)) {
          a.x = x;
          a.y = y;
        }
      }
      if (mvB) {
        const x = b.x + nx * best * sh,
          y = b.y + ny * best * sh;
        if (!carHits(b, x, y)) {
          b.x = x;
          b.y = y;
        }
      }
      if (rv < 0) {
        // Momentum: they part with HANDLING.bounce of the speed they closed at, and the heavier car is pushed
        // the less. Against traffic that stays on its rails, a car takes the push alone, as against a wall.
        const ma = a.kind.m,
          mb = b.kind.m,
          both = mvA && mvB,
          ia = both ? (1 + HANDLING.bounce) * rv * (mb / (ma + mb)) : rv * 0.65,
          ib = both ? (1 + HANDLING.bounce) * rv * (ma / (ma + mb)) : rv * 0.65;
        if (mvA) push(a, nx * ia, ny * ia, px, py);
        if (mvB) push(b, -nx * ib, -ny * ib, px, py);
        if (rv < -40) {
          // The lighter car comes off worse. A flooded car is already written off; knocks do not set it alight.
          const dm = (-rv - 40) * 0.22;
          if (!a.dead && !a.flooded) a.hp -= dm * ((2 * mb) / (ma + mb));
          if (!b.dead && !b.flooded) b.hp -= dm * ((2 * ma) / (ma + mb));
          if (onScreen(a.x, a.y, 0)) sfx.crash(-rv / 250);
          const mine = a === P.car ? b : b === P.car ? a : null;
          // A chasing police car that did the ramming is no crime of the player's.
          const copRam = mine && mine.ai === 'cop' && (mine === a ? goA > goB : goB > goA);
          if (mine) {
            if (!copRam) crime(mine.kind === KIND.police && mine.driver ? 9 : mine.driver ? 2 : 0.5);
            for (let k = 0; k < 5; k++)
              G.parts.push({
                x: (a.x + b.x) / 2,
                y: (a.y + b.y) / 2,
                vx: (R() - 0.5) * 90,
                vy: (R() - 0.5) * 90,
                l: 0.3,
                col: 7,
              });
          }
        }
      }
    }
  }
  if (P.car) {
    P.x = P.car.x;
    P.y = P.car.y;
  }
}
