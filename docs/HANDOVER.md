# Handover

The working state for sessions on mselin/gta-c64. Read `docs/HANDOVER-PROTOCOL.md` for how to keep it. Where this
file and a conversation summary disagree, this file wins.

**What never goes in a handover file** (`docs/HANDOVER.md`, `docs/handover/*.md`): secrets, tokens and keys; the
owner's or anyone's personal details (email, real name beyond the `mselin` handle, addresses); session or chat
links; local paths of a session's machine or scratch space. They are committed and public. Name a secret by where
it lives (for example "the PRIVATE_TERMS Actions secret"), never by its value.

## Task

Officer down, Job etc texts shouln't be in the middle of screen, since they make gameplay way too hard.

## Plan

1. Issue #142 (Feature): banners move from the middle of the view to a strip along its top. **Done.**
2. `bannerBox` and `hudNoteY` in `js/state.js`, drawn in `js/render.js`; the district and radio notes go below the box. Check: a test in `tests/unit/banner.test.js`, and a screenshot. **Done.**
3. Design "Banners". **Done.**
4. One PR closing #142, merged when green. Roadmap note in Sleazeburg64 only if the owner asks.

## Established

- **#142, read as:** "etc" = every banner (job start, JOB DONE, JOB BOTCHED, BUSTED, FLATLINED, OFFICER DOWN), all drawn by one box. The camera keeps the player near the middle of the view (`js/game.js`, look-ahead at most half the view less 16), and the old box covered rows 58 to 101+ of 176. The new box ends at row 41 (61 with three lines). The HUD notes (district, radio) were at row 6 and move below the box while it is up.
- **#140, read as:** "use their sirens" was already true (`respond` in #138 sets `siren`), but a car is heard only within `NOTICE.car`, the same distance as it is seen, so the siren told the player nothing. A responding car is now heard from `BACKUP.hear` (2) × `NOTICE.car`. Answering ends with the siren (cooled down) or when the player takes the car.
- **#137, the cause:** `flood()` leaves the driver at the car's middle, and the car still drifts on at its last speed. At 30 px/s or more the car-and-people loop at the end of `updPeds` ran them over in the next frame. A simulation of 60 police cars chasing a swimmer into the canal: 59 flooded and 1 officer was left; after the fix, 60 of 60. Civilians were hit the same way. A flooded car now runs nobody over and shoves nobody.
- **#138, read as:** "chasing" = an officer on foot with heat above 0 and the player within `NOTICE.foot`. The call sends the 2 nearest manned police cars that are not already chasing (the same filter as `officerDown`), with a 15 s cooldown for all officers together (`G.backupT`). With no car to send, there is no call, so the radio does not chatter. A swimming officer cannot radio, matching "no hand free to shoot".
- **#118, read as:** "go to jail" = the bust rules. Short of $500: the police station and the fifth; with $0, the jail ending (BUSTED AND BROKE, `js/endings.js`). `lastDown()` stays 'dead' so the banner and Discord presence say flatlined.
- **#119, ramming:** before it, a chasing car already coasted into a stopped car (about 10 hp), but eased off within 24 px and at wide angles. The fix: from heat 3 full throttle, aim ahead, and when pressed against the car with the gap not closing (speed reads high while pinned, so it watches the gap) drop back to 70 px and charge. Behind a moving car it brakes rather than reverses. Measured on a straight road, player at 40 px/s: 4 knocks (~20 hp each) in 6 s against 1 on main. A police ram is no longer the player's crime (it cost 9 points before).
- **#134, the cause:** a frame counts at most 0.05 s of game time (`js/main.js`), so on a slow CI runner (WebKit on macOS) game time runs slower than the clock. The Big Honk test waited 1.5 s on the clock for the camera, which eases in game time; the game-over test waited 8 s for a 3.2 s game-time pause. Both failed once on #133 and passed on rerun.
- **#132, read as:** "shown" = a banner, OFFICER DOWN; "radioed" = the message line names the district and every manned police car chases. The witness distances are the ones the police notice the player at (`NOTICE.foot`, `NOTICE.car`). Heat floor 3, the level where patrols switch their lights on and ram. Shot, run over and knifed all reach `killPed(p, true)`; kills by others (`byPlayer` false) do not count.
- **#128:** `flood()` used to clear `c.driver` and the driver vanished. Swimming peds already head for `nearestLand` (`js/peds.js`), so the new ped only needs pushing into `G.peds`. A wreck's driver is already gone (`driver` false), so it leaves nobody.
- **#130, read as:** one switch for lights and siren together; the horn button is the switch in a police car (keeps the touch pad as it is). "Low enough" = below `LIGHTS.heat` (3), the level that turns patrols on; "not in sight" = farther than `NOTICE.car`. A wreck stays dark (it was already). The border flash still means only the police close.
- **#126, read as:** "carjack" is taking a police car from its officer (`c.driver`); an empty cruiser is no crime and keeps the noticed-by-police rule. The 16 points stay (cameras report on them); the level is a floor. Before, a carjack gave heat 1 and the cruiser rule raised it to 2 only once police noticed, and the thrown-out officer lies KO for a while first.
- **#124, the cause:** the text page drew the call to start and the greetings at y 176 and 188, the picture page at 184 and 192 (under the 180-pixel picture). Both now use the picture's places; the text page's music line ends at 174, so there is room.
- **#122, read as:** "when chasing or heat is on" plus "heat =>3": chasing cars flash with any heat (as the old two-square flasher did); from heat 3 patrols with an officer flash too. The old flasher was two axis-aligned squares and easy to miss, so it became a rotated roof bar.
- **Test note:** `updCars` does not move the player's car (`js/player.js` does), so a unit test of a moving player car moves it by hand.
- **The project.** "Sleazeburg 64", a top-down C64-styled crime satire.
  - The browser game is this repository (live at https://mselin.github.io/gta-c64/).
  - The desktop app (`desktop/`, Tauri 2) runs the same code.
  - The Commodore 64 version is in mselin/Sleazeburg64 and follows `specs/design.md` (872 lines). Its intro says it is the one place for the rules and the look.
- **Working agreements** (`.claude/CLAUDE.md`):
  - Every change goes on a branch with a PR, which is merged (merge commit) once all checks pass. Never push to main.
  - Features are tracked as issues, and a PR says which issue it closes.
  - A change to the rules or look updates `specs/design.md` in the same PR.
  - No code or spec changes in mselin/Sleazeburg64. Only issues are allowed there, plus short notes in its `docs/ROADMAP.md` when the owner asks ("add to roadmap"). The notes link to the design and the PR, and say nothing about how the C64 should do it.
- **Code layout.**
  - The game: ES modules in `js/*.js`, with the state in `G` and `P` (`js/state.js`) and tunables in `js/config.js`.
  - Tests: `tests/unit` (node:test) and `tests/e2e` (Playwright: `helpers.cjs` `openGame`, `game.read` / `until` / `press`).
  - The presence bridge: `tools/presence-bridge` (Go).
  - The desktop app's Rust: `desktop/src-tauri`.
- **Checks** (`.github/workflows/ci.yml`; "All checks passed" gates merges and the Pages deploy):
  - site (HTML);
  - repo (`python3 .github/scripts/check_repo.py`);
  - game: `npm run -s lint`, `npm run -s test:unit` (350 tests), `npm run -s test:e2e` (62 pass and 4 skip locally);
  - browser engines (Firefox, WebKit);
  - bridge on Linux, Windows and macOS (`go vet`, `go test`, race detector on Linux), with reproducible builds;
  - Homebrew;
  - desktop on Windows, Linux and macOS (`cargo fmt --check`, `cargo clippy --locked --all-targets -D warnings`, `cargo test --locked`; `node desktop/stage.mjs` stages `desktop/dist` first).
- **The web build's CSP** is a meta tag in `index.html`. `desktop/stage.mjs` strips it from the app's copy, allowing CRLF line ends on Windows (#93). e2e waits poll from Node, because `waitForFunction` with a string is `eval` and the CSP forbids it.
- **Recent features**, each with its section in the design doc:
  - **Difficulty:** CLASSIC (the default) or MODERN, changed with D on the title (#85). Modern-only: cursed driver assistance, alarms and GAGGLE cameras. Riders are skaters on classic and scooters on modern (#89, #91).
  - **Police:**
    - helicopter at heat 5 (#83, #95);
    - weapons taken when busted, or when wasted near the police (#76);
    - sidewalk driving seen by the police is a crime (#107);
    - separate arrest counts (#95).
  - **Cars and people:**
    - cars run people over by their whole body, and slow cars push people aside (#110);
    - gentle settle onto axes, and 64 car directions (#87).
  - **Title:**
    - the supercar picture (#105);
    - a 5 s pause on the loaded boot picture (#78);
    - the paint-shop arrow (#80).
- **Review and audit of 2026-11-26.** Fixed in #93, #95, #97, #100 and #101; tracking issue #98 is closed. Accepted risks:
  - the shared mselin.github.io origin;
  - other local users can reach the bridge on 127.0.0.1;
  - the page can be framed;
  - `blob:` in the desktop CSP, which the SID player's AudioWorklet and worker need.
- **The private-details guard is off in this repository.** `check_repo.py` fails a build on any term in the
  `PRIVATE_TERMS` Actions secret, but the secret is not set here: CI says "PRIVATE_TERMS not set" on main and on
  PRs (the Repository checks job of #113, and main after it). Only the owner can add it, under the repository's
  Settings, Secrets and variables, Actions. Until then, check by hand before committing anything about people.
  Checked 2026-11-27: the owner's email and name appear nowhere in the repository or these files.
- **The C64 roadmap** (mselin/Sleazeburg64 `docs/ROADMAP.md`) has notes on every browser change above, the latest in Sleazeburg64#102 (#110). That repository's ruleset wants branches up to date with main: merge main in rather than rebase.

## Changes

- gta-c64, branch `banner-top` (#142): `bannerBox`, `hudNoteY` in `js/state.js`; the banner and HUD notes in `js/render.js`; a test in `tests/unit/banner.test.js`; design "Banners".
- gta-c64 #141 (merged, #140): `respond` in `js/entities.js`, `js/peds.js`, `js/cars.js`, `js/heat.js`; `BACKUP.hear`; four tests in `tests/unit/backup.test.js`; design.
- gta-c64 #139 (merged, #137, #138): the flooded-car skip in `updPeds` and `callBackup` in `js/peds.js`; `BACKUP` in `js/config.js`; `G.backupT` in `js/state.js`; `tests/unit/backup.test.js` and two tests in `tests/unit/swimming.test.js`; design "Flooding" and "Officers on foot".
- gta-c64 #135 (merged, #134): two tests in `tests/e2e/game.test.cjs`.
- gta-c64 #120 (merged, #118): `PENALTY` in `js/config.js`; `unpaid` in `js/player.js`; `tests/unit/unpaid.test.js`; design "Wasted or busted".
- gta-c64 #121 (merged, #119): `RAM` in `js/config.js`; ramming and back-off in `copAI`, and no crime for a police ram in `updCars` (`js/cars.js`); `tests/unit/ram.test.js`; design "The response" and the crime table.
- gta-c64 #133 (merged, #132): `officerDown` in `js/peds.js`; `OFFICER_DOWN` in `js/config.js`; `tests/unit/officer-down.test.js`; design.
- gta-c64 #129 (merged, #128): `flood()` in `js/cars.js`; three tests in `tests/unit/swimming.test.js`; design "Flooding".
- gta-c64 #131 (merged, #130): `copLights`, `copLightsStep`, `flood` in `js/cars.js`; the switch in `js/player.js`; `sirenNear` in `js/heat.js`; `SIREN_ON`/`SIREN_OFF` in `js/config.js`; help and `index.html`; tests `lights`, `siren-switch`; design and touch spec.
- gta-c64 #127 (merged, #126) (#126): `crime(n, atLeast)` in `js/heat.js`, `enterCar` in `js/player.js`, `STOLEN_CRUISER_HEAT` doc in `js/config.js`, tests in `tests/unit/carjack.test.js`, design.
- gta-c64 #125 (merged, #124): `TITLE_START_Y`, `TITLE_SCROLL_Y` in `js/render.js`; design "The two pages".
- gta-c64 #123 (merged, #122): `LIGHTS`, `copLights`, the bar in `js/render.js`, `tests/unit/lights.test.js`, design "The response".
- Sleazeburg64 #122 (merged): roadmap notes for #120 and #121. Sleazeburg64 #124: the classic-only note (issue Sleazeburg64#123).

## Verification

- `banner-top`: lint clean; unit 350 pass; e2e 62 pass and 4 skip. A Chromium screenshot shows the box at the top and the district note under it. WebKit and Firefox are checked by CI only.


## Dead ends

- `gh issue create` and `gh pr create` use GraphQL, which these sessions cannot reach. Use REST: `gh api repos/mselin/gta-c64/issues` and `gh api repos/mselin/gta-c64/pulls`.
- A merge refused with "Required status check … is expected" can also mean the branch is behind main under a strict ruleset (Sleazeburg64), not that a check is pending. Merge main in.
- WebKit e2e flakes happen when a check races a frame or reads one moment of audio. Wait on state with margin, not on a single frame (#95).

## Next

Merge the `banner-top` PR once green. A roadmap note in Sleazeburg64 only if the owner asks.

## Subagent files

None.
