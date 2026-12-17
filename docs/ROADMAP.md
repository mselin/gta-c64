# Roadmap

What is open and what is done in the browser game and its desktop app. The work itself is tracked as
[issues](https://github.com/mselin/gta-c64/issues): every item here links to its issue, and a new item gets an
issue first (the **Feature** or **Implementation** form). The rules and the look are in
[`specs/design.md`](../specs/design.md); the Commodore 64 version has its own
[roadmap](https://github.com/mselin/Sleazeburg64/blob/main/docs/ROADMAP.md).

Started on 16 December 2026 (#156). The "Done" lists go back to the move into this repository on
20 November 2026.

## Open

### The game and its design

- **Lights and siren on a C64** (#136). The C64 version can't show a light bar's two colours or a per-car
  switch, and simplifies; the design could say what is essential.

### Releases and the desktop app

- **Release the presence bridge 0.2.0** (#4): the Safari helper window and the security fixes, with provenance.
- **Try the desktop app on real machines** (#5): macOS, Linux and Windows, music, sound and Discord.
- **Desktop app downloads and signing** (#6), once #5 is done.
- **A Discord game page** (#7): new cover art without "GTA", IGDB, later Steam.

### The repository and security

- **Repository settings to match the homepage's** (#3). Only the owner can change these.
- **The private-details guard is off** (#114) until the owner adds the `PRIVATE_TERMS` secret.
- **`SECURITY.md` and private vulnerability reporting** (#8), once the bridge's fixes are released (#4).

## Done

### December 2026

- **A Jobs section in the design** (#117, by #158): where and how a job starts, the order and the pay, every
  job, how each type is done and fails, and the markers and the arrow. It describes the game as it was.
- **This roadmap** (#156, by #157).
- **The radio plays its own copies of the tunes** when HVSC cannot be reached, and reaches HVSC at www.hvsc.de,
  since its c64.org addresses answer with another site's certificate (#154).
- **Cars facing west, north or south** no longer have a step along one side (#148).
- **CI re-runs a job that never got a runner**, on `main` (#150) and on pull requests (#152).

### November 2026

- **The police:**
  - fines scale with heat, $100 at heat 1 to at least $1,000 at heat 5 (#144);
  - officers on foot radio for backup (#138), and backup cars are heard from further off (#140);
  - a witnessed police kill is radioed to every unit: OFFICER DOWN (#132);
  - police cars flash their lights when chasing, and all of them from heat 3 (#122); the player can switch a
    police car's lights and siren (#130);
  - they ram hard from heat 3 (#119);
  - taking a police car from its officer puts the heat up to 2 (#126);
  - they react to driving on the pavement (#106);
  - a helicopter at heat 5 (#82);
  - every police car has anti-theft: CAR ALARM: WHAT DID YOU EXPECT? (#51);
  - they take the weapons only when they are about (#75), and shoot while swimming (#73).
- **Wasted and busted:** flatlined and unable to pay the hospital means busted (#118).
- **Cars and water:**
  - drivers get out of a car that floods and swim for the bank (#128), and a car flooding at speed no longer
    runs over its own driver (#137);
  - people no longer walk through cars (#109);
  - carjacking throws the driver to the ground (#65);
  - cars settle onto an axis or diagonal, gently and in finer steps (#54, #86);
  - emergency braking stops close to what it brakes for (#71).
- **Modern and classic:**
  - a difficulty setting on the title screen (#84);
  - skaters on classic and scooter riders on modern, with jobs and texts to match (#88, #90);
  - GAGGLE cameras report crimes to the police (#52).
- **The look:**
  - banners at the top, clear of the player (#142);
  - the sunset with a supercar on the title and while loading (#57, #104), the boot picture held 5 seconds
    (#77), and the title's text no longer jumps (#124);
  - an arrow to the paint shop (#79);
  - the goose as the favicon and the desktop app's icon (#61, #67).
- **Controls:** starting the game with fire no longer fires a shot (#69); on touch screens the return-to-title
  dialog names the right button (#102).
- **The design:** police on patrol (#111), officers on foot's pace and the on-foot arrest (#108).
- **Code review and security audit** (#92, #94, #96, #98).
- **Tests and tooling:** e2e tests that waited on the clock (#59, #63, #134); handover docs (#112).
