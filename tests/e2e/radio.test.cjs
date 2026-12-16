// SPDX-License-Identifier: GPL-2.0-or-later
const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { ENGINE, onlyIn, openGame, testTune } = require('./helpers.cjs');
const stations = require('../../radio/stations.json');

let game;
beforeEach(async () => {
  game = await openGame();
  // Start from the default every time; the choice is otherwise remembered between visits.
  await game.page.evaluate(() => localStorage.clear());
  await game.press('Space');
  await game.until((s) => s.G.screen === 'title');
});
afterEach(async () => {
  const errors = game.errors;
  await game.close();
  assert.deepEqual(errors, [], 'the page logged errors');
});

const radio = () => game.read((s) => s.radioState());

test('music is off by default and nothing is fetched from HVSC', async () => {
  await game.until((s) => s.radio.length > 2);
  await game.wait(500);
  const r = await radio();
  assert.equal(await game.read((s) => s.G.musicOn), false);
  assert.equal(r.audible, false);
  assert.equal(r.station, stations.stations[0].name);
  assert.deepEqual(game.hvscRequests, []);
});

test('M turns the radio on at the title screen, with credits from the playlist', async () => {
  await game.press('KeyM');
  await game.until((s) => s.radioState().playing && s.radioState().timeMs > 300, 15000);
  const r = await radio();
  assert.equal(game.hvscRequests.length, 1);
  const listed = stations.stations[0].tracks.find((t) => t.id === r.track.id);
  assert.ok(listed, 'the playing track is from the first station');
  assert.equal(r.track.title, listed.title);
  assert.equal(r.track.author, listed.author);
  assert.equal(r.track.released, listed.released);
  assert.ok(game.hvscRequests[0].endsWith(listed.hvsc), game.hvscRequests[0]);
  // Sound comes out: some time in the next few seconds, as a tune can open with a moment of silence.
  await game.until((s) => s.radioState().level > 0.01, 5000);

  await game.press('KeyM');
  await game.until((s) => !s.radioState().playing);
});

test('N moves to another tune and R to another station', async () => {
  await game.press('KeyM');
  await game.until((s) => s.radioState().playing, 15000);
  const first = await radio();

  await game.press('KeyN');
  await game.until(`(s) => s.radioState().playing && s.radioState().track.id !== ${first.track.id}`, 15000);
  assert.equal((await radio()).station, first.station);

  await game.press('KeyR');
  await game.until(
    `(s) => s.radioState().playing && s.radioState().station !== ${JSON.stringify(first.station)}`,
    15000,
  );
  const second = await radio();
  assert.equal(second.station, stations.stations[1].name);
  assert.ok(stations.stations[1].tracks.some((t) => t.id === second.track.id));
});

test('a station holds every listed tune exactly once, whatever the shuffle', async () => {
  await game.until((s) => s.radio.length > 2);
  const want = stations.stations[0].tracks.map((t) => t.id).sort();
  const order = await game.read((s) => s.radio[1].tracks.map((t) => t.id));
  assert.deepEqual([...order].sort(), want);
});

test('a track that reaches its length gives way to the next', async () => {
  await game.press('KeyM');
  await game.until((s) => s.radioState().playing, 15000);
  const first = await radio();
  await game.read((s) => (s.G.nowPlaying.secs = 1));
  await game.until(`(s) => s.radioState().playing && s.radioState().track.id !== ${first.track.id}`, 15000);
});

test('in the game the radio plays in a car and stops on foot', async () => {
  await game.press('KeyM');
  await game.until((s) => s.radioState().playing, 15000);
  await game.press('Space');
  await game.until((s) => s.G.screen === 'play' && !s.radioState().playing);
  // Walk right to the car parked there: about 25 pixels, however fast or slow this browser draws.
  const x0 = await game.read((s) => s.P.x);
  await game.page.keyboard.down('ArrowRight');
  await game.until(`(s) => s.P.x > ${x0} + 25`);
  await game.page.keyboard.up('ArrowRight');
  await game.press('KeyE');
  await game.until((s) => s.P.car && s.radioState().playing);
  await game.press('KeyE');
  await game.until((s) => !s.P.car && !s.radioState().playing);
});

test('a .sid file from disk plays on the tape deck with its own credits', async () => {
  await game.page.setInputFiles('#sidfile', {
    name: 'mine.sid',
    mimeType: 'application/octet-stream',
    buffer: testTune('My Tune', 'Me', '2026 Home'),
  });
  await game.until(
    (s) => s.radioState().station === 'TAPE DECK' && s.radioState().playing && !s.radioState().busy,
    15000,
  );
  const r = await radio();
  assert.equal(await game.read((s) => s.G.musicOn), true, 'loading a file turns music on');
  assert.deepEqual(
    [r.track.title, r.track.author, r.track.released, r.songs],
    ['My Tune', 'Me', '2026 Home', 2],
  );
  await game.press('KeyN');
  await game.until((s) => s.radioState().song === 2 && s.radioState().playing);
});

test('the tape deck refuses a file that is not a SID file, or is far too big for one', async () => {
  await game.page.setInputFiles('#sidfile', {
    name: 'fake.sid',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('<html>not a tune</html>'),
  });
  await game.until((s) => /ONLY PLAYS .SID FILES/.test(s.G.msgTxt));
  await game.page.setInputFiles('#sidfile', {
    name: 'huge.sid',
    mimeType: 'application/octet-stream',
    buffer: Buffer.concat([Buffer.from('PSID'), Buffer.alloc(200000)]),
  });
  await game.until((s) => /SID FILE AND A HALF/.test(s.G.msgTxt));
  assert.notEqual((await radio()).station, 'TAPE DECK', 'no tape deck for either');
});

test('the information page credits the music and links each tune to HVSC', async () => {
  await game.press('KeyI');
  await game.until((s) => s.G.infoOpen);
  // The playlist arrives a moment after the first key press; the page fills in when it does.
  await game.page.waitForFunction(() => document.querySelectorAll('#plist a').length > 0);
  const info = await game.page.evaluate(() => ({
    text: document.querySelector('#ibox').innerText,
    tuneLinks: [...document.querySelectorAll('#plist a')].map((a) => a.href),
    hvsc: !!document.querySelector('#ibox a[href="https://www.hvsc.de/"]'),
  }));
  const total = stations.stations.reduce((n, s) => n + s.tracks.length, 0);
  assert.equal(info.tuneLinks.length, total);
  assert.ok(info.tuneLinks.every((h) => /^https:\/\/www\.hvsc\.de\/search\?sid=\d+$/.test(h)));
  assert.ok(info.hvsc, 'links to the HVSC home page');
  assert.match(info.text, /Rob Hubbard/);
  assert.match(info.text, /USBSID-Player/);
  await game.press('Escape');
  await game.until((s) => !s.G.infoOpen);
});

test('when HVSC cannot be reached, the radio plays its own copies and stops asking HVSC', async () => {
  await game.page.unroute('https://www.hvsc.de/**');
  let asked = 0;
  const copies = [];
  await game.page.route('https://www.hvsc.de/**', (route) => {
    asked++;
    route.abort('failed');
  });
  await game.page.route('**/radio/hvsc/**', (route) => {
    copies.push(decodeURI(new URL(route.request().url()).pathname));
    route.continue();
  });
  game.errors = { push() {} }; // the browser logs the failed download from HVSC; that is the point of this test
  await game.press('KeyM');
  await game.until((s) => s.radioState().playing && s.radioState().timeMs > 300, 15000);
  const first = (await radio()).track;
  const listed = stations.stations[0].tracks.find((t) => t.id === first.id);
  assert.equal(asked, 1, 'HVSC was asked once');
  assert.deepEqual(copies, ['/radio/hvsc' + listed.hvsc], 'and the copy of the same tune played instead');
  await game.page.evaluate((id) => (window.firstTune = id), first.id);
  await game.press('KeyN');
  await game.until((s) => s.radioState().playing && s.radioState().track.id !== window.firstTune, 15000);
  assert.equal(asked, 1, 'the next tune comes straight from the copies');
  assert.equal(copies.length, 2);
  game.errors = [];
});

test('when no tune can be fetched, a station goes quiet after trying each one once', async () => {
  await game.page.unroute('https://www.hvsc.de/**');
  let asked = 0,
    copies = 0;
  await game.page.route('https://www.hvsc.de/**', (route) => {
    asked++;
    route.fulfill({ status: 404, body: 'gone', headers: { 'access-control-allow-origin': '*' } });
  });
  // The game's own copies are gone too.
  await game.page.route('**/radio/hvsc/**', (route) => {
    copies++;
    route.fulfill({ status: 404, body: 'gone' });
  });
  game.errors = { push() {} }; // the browser logs each 404; that is the point of this test
  await game.press('KeyM');
  await game.until((s) => /DEAD AIR/.test(s.G.msgTxt), 20000);
  await game.wait(1000);
  const settled = asked + copies;
  assert.equal(asked, 1, 'HVSC was asked once, and after that only the copies');
  assert.equal(
    copies,
    stations.stations[0].tracks.length,
    'the copy of each tune of the station was tried once',
  );
  await game.wait(1500);
  assert.equal(asked + copies, settled, 'and then it stopped asking');
  assert.equal((await radio()).playing, false);
  game.errors = [];
});

test('a browser that cannot start any tune falls back to the built-in station instead of looping', async () => {
  await game.press('KeyM');
  await game.until((s) => s.radioState().playing && !s.radioState().busy, 15000);
  // Swap in a player whose tunes load but never start, as on a browser without the audio features needed.
  await game.read((s) => {
    window.playAttempts = 0;
    s.G.sidPlayer = {
      load: async () => ({ title: '', author: '', released: '', song: 1, songs: 1 }),
      play: async () => {
        window.playAttempts++;
        throw new Error('no audio');
      },
      pause: async () => {},
      halt: async () => {},
      setSong: async () => {},
      setVolume() {},
      unlock() {},
      timeMs: () => 0,
      level: () => 0,
      tend: () => 'ok',
      health: () => null,
    };
  });
  await game.press('KeyN');
  await game.until((s) => s.radioState().station === 'SID FM', 15000);
  const attempts = await game.page.evaluate(() => window.playAttempts);
  assert.equal(attempts, 3);
  assert.match(await game.read((s) => s.G.msgTxt), /CANNOT PLAY SID TUNES/);
  await game.wait(1000);
  assert.equal(await game.page.evaluate(() => window.playAttempts), 3, 'no further attempts');
});

test('a browser without WebAssembly is told so at once, and no tunes are downloaded', async () => {
  await game.close();
  // V8's jitless mode switches WebAssembly off altogether in Chromium. The other engines have no such switch, so
  // there it is taken away in the page before the game loads.
  game = await openGame(
    ENGINE === 'chromium'
      ? { browserArgs: ['--js-flags=--jitless'] }
      : { init: () => delete window.WebAssembly },
  );
  assert.equal(await game.page.evaluate(() => typeof WebAssembly), 'undefined');
  await game.press('Space');
  await game.until((s) => s.G.screen === 'title');
  await game.press('KeyM');
  await game.until((s) => /CANNOT PLAY SID TUNES/.test(s.G.msgTxt), 20000);
  assert.equal((await radio()).station, 'SID FM');
  assert.deepEqual(game.hvscRequests, []);
  // The emulator's loader logs its own failure to the console; that is expected here.
  game.errors.length = 0;
});

test(
  'a device too slow for the emulator gets economy mode, then an explanation',
  { skip: onlyIn(['chromium'], 'it slows the CPU with the Chrome DevTools Protocol') },
  async () => {
    await game.press('KeyM');
    await game.until((s) => s.radioState().playing && !s.radioState().busy, 15000);
    assert.equal((await radio()).health.economy, false);
    // Make this machine forty times slower, far past what any setting can rescue.
    const cdp = await game.page.context().newCDPSession(game.page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 40 });
    await game.until((s) => s.radioState().health.economy, 60000);
    await game.until((s) => s.radioState().health.struggling, 60000);
    assert.match(await game.read((s) => s.G.msgTxt), /CANNOT KEEP UP/);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    assert.equal(
      (await radio()).station,
      stations.stations[0].name,
      "it keeps playing; the choice is the listener's",
    );
  },
);
