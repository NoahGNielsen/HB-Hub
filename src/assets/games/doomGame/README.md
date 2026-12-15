# Doom (shareware) on HB Hub

This folder is the game behind `games/doom/`: the shareware version of Doom (1993, by id Software, Episode 1:
Knee-Deep in the Dead), played in mrdoob's three-doom, a port of Doom's original C source to JavaScript and Three.js.

- `src/` - three-doom's code, from https://github.com/mrdoob/three-doom at commit
  `445dbf41f2fcf032c6dfce2a630851e00b9c6634` (14 August 2026). GPL v2 (see `COPYING`), like id Software's Doom source
  it's ported from (https://github.com/id-Software/DOOM).
- `doom1.wad` - the shareware game data, bundled in three-doom as id Software released it to be shared freely.
- `M_CONT.png` - three-doom's "Continue" picture for its menu.
- `three/` - Three.js r184 (`three.module.js` + `three.core.js`, from the `three@0.184.0` npm package), MIT (see
  `three/LICENSE`). three-doom loads it from a CDN through an import map, but HB Hub's CSP allows neither, so it's
  served from here.

## What HB Hub changed

Every change is marked with an `HB Hub:` comment.

- `src/i_video.js`, `src/r_main.js`, `src/r_plane.js`, `src/r_segs.js`, `src/r_shader.js`, `src/r_sky.js`,
  `src/r_things.js`: `import * as THREE from 'three'` imports `../three/three.module.js` instead (no import map).
- `src/d_asset_fetch.js`: files the game fetches (the WAD) are read from this folder instead of from the page's address.
- `src/d_main.js`: only `doom1.wad` is looked for, instead of trying the full games' WADs first (each would be a 404,
  and HB Hub's 404 page is PHP).
- `src/m_menu.js`: `M_CONT.png` is read from this folder too, and confirming Quit goes to the Games home in the same tab.
- `src/m_menu_quit_logic.js`: the Quit link is `/games/` instead of the port's announcement on x.com.
- `src/i_video.js`: the game is as big as its box on the page (`#container`, sized by `assets/css/doom.css`) instead of
  the whole window.

The rest is three-doom's code as it is. To update it, copy a newer `src/` over this one and make the changes above
again.
