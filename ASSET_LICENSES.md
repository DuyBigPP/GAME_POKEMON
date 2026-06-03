# Asset Licenses

This project ships assets from community-maintained sources that aggregate content
from the official Pokemon games (Red/Blue/Yellow era). All Pokemon names, sprites,
and cries are the property of Nintendo, Game Freak, and The Pokemon Company. This
project is a non-commercial fan project and is not affiliated with or endorsed by
the rights holders.

## Pokemon Sprites (Generation V black/white style)

- Source: PokeAPI sprites repository
- URL: https://github.com/PokeAPI/sprites
- Source files: `sprites/pokemon/versions/generation-v/black-white/{id}.png` and
  `sprites/pokemon/versions/generation-v/black-white/back/{id}.png`
- Author / Rights: Nintendo / Game Freak (art from Pokemon Black and White, 2010)
- Local copies: `src/assets/creatures/gen1/{1..151}.png` and `{1..151}_back.png`

## Pokemon Cries (legacy Gen I-V sounds)

- Source: PokeAPI cries repository
- URL: https://github.com/PokeAPI/cries
- Source files: `cries/pokemon/legacy/{id}.ogg`
- Author / Rights: Nintendo / Game Freak (sounds from Pokemon Red and Blue, 1996)
- Local copies: `src/assets/audio/cries/{1..151}.ogg`

## Pokemon Data

- Source: PokeAPI v2
- URL: https://pokeapi.co/
- Data: names, types, base stats, and Gen I level-up moves for Pokemon 1..151
- Pokemon data is property of Nintendo / Game Freak / The Pokemon Company.

## Type Chart

- Source: community reference for the Generation I type matchup table
- Notes: hardcoded in `src/data.ts`; covers all 15 types that exist in Gen I
  (Normal, Fire, Water, Electric, Grass, Ice, Fighting, Poison, Ground, Flying,
  Psychic, Bug, Rock, Ghost, Dragon).

## Battle VFX (element sprites)

- Source: Pokemon Showdown public asset directory
- URL: https://play.pokemonshowdown.com/fx/
- Local copies: `src/assets/vfx/fx/*.png` (fireball, lightning, leaf1, shadowball,
  mistball, iceball, etc.)
- Author / Rights: Pokemon Showdown / Smogon. Element sprites in the Pokemon
  Showdown client are derivative works of in-game visual effects from the
  official Pokemon titles; the underlying game assets are Nintendo / Game Freak
  property.
- Usage: each Gen I type is mapped to 2-3 element sprites composited via CSS
  pseudo-elements with staggered keyframe animations.

## How to Re-fetch

Run `node scripts/fetchGen1.mjs` to re-download all assets and regenerate
`src/data/gen1.ts`. The script respects previously-downloaded files in
`src/assets/creatures/gen1/` and `src/assets/audio/cries/`.
