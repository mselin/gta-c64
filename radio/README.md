# Sleazeburg 64 radio

The in-game radio reads `stations.json` in this folder. Each station is a list
of SID tunes. Tunes are streamed on demand from the
[High Voltage SID Collection](https://www.hvsc.de/) (HVSC).

`hvsc/` holds copies of the stations' tunes, at the same paths as in HVSC. The
radio plays them when HVSC cannot be reached (a fetch fails, times out or does
not return a SID), and from then on for the rest of the session. A unit test
checks that every station tune has its copy and that the copy is a SID.

HVSC's own names, `www.hvsc.c64.org` and `hvsc.c64.org`, are still accepted as
`hvscBase`, but since 2026-12-11 they answer with the certificate of
`www.hvsc.de`, which browsers refuse. `www.hvsc.de` is the same server.

```json
{
  "hvscBase": "https://www.hvsc.de/download/C64Music",
  "stations": [
    {
      "name": "HUBBARD FM",
      "tagline": "ROB HUBBARD AROUND THE CLOCK",
      "tracks": [
        { "hvsc": "/MUSICIANS/H/Hubbard_Rob/Sanxion.sid", "id": 104543,
          "title": "Sanxion", "author": "Rob Hubbard", "released": "1986 Thalamus",
          "subtune": 1, "seconds": 334 }
      ]
    }
  ]
}
```

## Adding a tune

1. Find it on https://www.hvsc.de/ . The number in the address
   (`search?sid=104543`) is the `id`.
2. Open `https://www.hvsc.de/api/v1/sids/<id>`. It returns `filePath`,
   `filename`, `title`, `author`, `released` and `startSong`.
3. Add a track: `hvsc` is `filePath` + `filename`, `subtune` is `startSong`.
4. Put a copy in `hvsc/` at the same path:
   `curl --create-dirs -o "radio/hvsc<hvsc>" "https://www.hvsc.de/download/C64Music<hvsc>"`.

## Fields

- `name`: station name, up to 20 characters. The game font has capitals,
  digits and basic punctuation; accents are dropped in the game but kept on
  the information page.
- `tagline`: shown when the station is selected.
- `hvsc`: path inside HVSC, starting with `/`.
- `file`: use instead of `hvsc` for a `.sid` stored in this folder.
- `id`: HVSC id. Used for the "view on HVSC" links on the information page.
- `title`, `author`, `released`: the credits shown in the game. If left out,
  the game reads them from the SID file itself.
- `subtune`: which tune in the file to play, counting from 1. Defaults to the
  file's own start tune.
- `seconds`: play time before the next track. SID files do not store their
  length; HVSC lists them in `DOCUMENTS/Songlengths.md5`. Default 180.

Stations with no tracks are hidden. Each station is shuffled when the game
loads and reshuffled every time it has played through.

`hvscBase` can point at a folder in this site instead (for example
`radio/hvsc`) if you would rather serve your own copies of the files.

## In the game

Music starts off. M turns it on, R changes station, N skips to the next tune,
I opens the information page with the credits and playlist. The radio plays on
the title screen and while driving.
