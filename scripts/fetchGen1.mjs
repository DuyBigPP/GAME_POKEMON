import { mkdir, writeFile, access } from 'node:fs/promises'
import { constants } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(fileURLToPath(import.meta.url))
const PROJECT_ROOT = join(ROOT, '..')
const ASSET_ROOT = join(PROJECT_ROOT, 'src', 'assets')
const CREATURE_DIR = join(ASSET_ROOT, 'creatures', 'gen1')
const CRY_DIR = join(ASSET_ROOT, 'audio', 'cries')
const DATA_FILE = join(PROJECT_ROOT, 'src', 'data', 'gen1.ts')

const SPRITE_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white'
const CRY_BASE = 'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/legacy'
const POKEAPI = 'https://pokeapi.co/api/v2'

const CONCURRENCY = 12

async function pool(items, limit, worker) {
  const results = new Array(items.length)
  let next = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const idx = next++
      if (idx >= items.length) return
      results[idx] = await worker(items[idx], idx)
    }
  })
  await Promise.all(runners)
  return results
}

async function exists(path) {
  try {
    await access(path, constants.F_OK)
    return true
  } catch {
    return false
  }
}

async function downloadTo(url, dest) {
  if (await exists(dest)) return 'cached'
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Download failed ${res.status} for ${url}`)
  await mkdir(dirname(dest), { recursive: true })
  const buf = Buffer.from(await res.arrayBuffer())
  await writeFile(dest, buf)
  return `downloaded ${buf.length} bytes`
}

async function fetchJson(url, retries = 4) {
  let lastErr
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(20000),
      })
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)))
        continue
      }
      if (!res.ok) throw new Error(`PokeAPI ${res.status} for ${url}`)
      return res.json()
    } catch (err) {
      lastErr = err
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)))
    }
  }
  throw lastErr ?? new Error(`PokeAPI failed for ${url}`)
}

const GEN1_TYPES = new Set([
  'normal', 'fire', 'water', 'electric', 'grass', 'ice',
  'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug',
  'rock', 'ghost', 'dragon',
])

function pickGen1Moves(pokemon, moveTypeByUrl) {
  const redBlue = pokemon.moves
    .map((m) => ({
      name: m.move.name,
      url: m.move.url,
      details: m.version_group_details.filter((d) => d.version_group.name === 'red-blue'),
    }))
    .filter((m) => {
      if (m.details.length === 0) return false
      const type = moveTypeByUrl.get(m.url)
      return type !== undefined && GEN1_TYPES.has(type)
    })

  const byMethod = (method) =>
    redBlue
      .map((m) => {
        const d = m.details.find((x) => x.move_learn_method.name === method)
        return d ? { name: m.name, url: m.url, level: d.level_learned_at } : null
      })
      .filter(Boolean)
      .sort((a, b) => a.level - b.level)
      .map(({ name, url }) => ({ name, url }))

  const levelUp = byMethod('level-up')
  const machine = byMethod('machine')
  const egg = byMethod('egg')
  const tutor = byMethod('tutor')

  const chosen = []
  const seen = new Set()
  const push = (arr) => {
    for (const m of arr) {
      if (chosen.length >= 4) break
      if (seen.has(m.name)) continue
      chosen.push(m)
      seen.add(m.name)
    }
  }
  push(levelUp)
  if (chosen.length < 4) push(machine)
  if (chosen.length < 4) push(egg)
  if (chosen.length < 4) push(tutor)
  if (chosen.length < 4) {
    for (const m of redBlue) {
      if (chosen.length >= 4) break
      if (seen.has(m.name)) continue
      chosen.push({ name: m.name, url: m.url })
      seen.add(m.name)
    }
  }
  return chosen.slice(0, 4)
}

const TYPE_COLORS = {
  normal: '#a8a878',
  fire: '#f08030',
  water: '#6890f0',
  electric: '#f8d030',
  grass: '#78c850',
  ice: '#98d8d8',
  fighting: '#c03028',
  poison: '#a040a0',
  ground: '#e0c068',
  flying: '#a890f0',
  psychic: '#f85888',
  bug: '#a8b820',
  rock: '#b8a038',
  ghost: '#705898',
  dragon: '#7038f8',
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '')
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function paletteFor(types) {
  const body = TYPE_COLORS[types[0]] ?? '#888888'
  return {
    body,
    accent: '#ffffff',
    aura: hexToRgba(body, 0.35),
  }
}

const GEN1_DAMAGE_CLASS = {
  normal: 'physical',
  fighting: 'physical',
  flying: 'physical',
  poison: 'poison',
  ground: 'physical',
  rock: 'physical',
  bug: 'physical',
  ghost: 'special',
  fire: 'special',
  water: 'special',
  grass: 'special',
  electric: 'special',
  psychic: 'special',
  ice: 'special',
  dragon: 'special',
}

function normalizeDamageClass(move) {
  const api = move.damage_class?.name
  if (api === 'physical' || api === 'special' || api === 'status') return api
  return GEN1_DAMAGE_CLASS[move.type?.name] ?? 'physical'
}

const FALLBACK_POKEDEX_TITLES = {
  1: 'Seed', 2: 'Seed', 3: 'Seed',
  4: 'Lizard', 5: 'Flame', 6: 'Flame',
  7: 'Tiny Turtle', 8: 'Turtle', 9: 'Shellfish',
  10: 'Worm', 11: 'Cocoon', 12: 'Butterfly',
  13: 'Hairy Bug', 14: 'Cocoon', 15: 'Hornet',
  16: 'Tiny Bird', 17: 'Bird', 18: 'Bird',
  19: 'Mouse', 20: 'Mouse',
  21: 'Tiny Bird', 22: 'Bird', 23: 'Snake', 24: 'Cobra',
  25: 'Mouse', 26: 'Mouse', 27: 'Mouse', 28: 'Mouse',
  29: 'Poison Pin', 30: 'Poison Pin', 31: 'Drill',
  32: 'Poison Pin', 33: 'Poison Pin', 34: 'Drill',
  35: 'Fairy',
  36: 'Fairy',
  37: 'Fox',
  38: 'Fox',
  39: 'Balloon', 40: 'Balloon',
  41: 'Bat', 42: 'Bat',
  43: 'Weed', 44: 'Weed', 45: 'Vine', 46: 'Mushroom',
  47: 'Mushroom',
  48: 'Insect', 49: 'Poison Moth', 50: 'Mole',
  51: 'Mole',
  52: 'Scratch Cat', 53: 'Classy Cat',
  54: 'Duck', 55: 'Duck',
  56: 'Pig Monkey', 57: 'Pig Monkey',
  58: 'Puppy', 59: 'Legendary',
  60: 'Tiny Frog', 61: 'Tadpole', 62: 'Tadpole', 63: 'Psi',
  64: 'Psi', 65: 'Psi',
  66: 'Superpower', 67: 'Superpower', 68: 'Superpower',
  69: 'Vine', 70: 'Vine', 71: 'Vine',
  72: 'Jellyfish', 73: 'Jellyfish',
  74: 'Rock', 75: 'Rock', 76: 'Rock', 77: 'Fire Horse', 78: 'Fire Horse',
  79: 'Twin', 80: 'Hermit Crab',
  81: 'Magnet', 82: 'Magnet',
  83: 'Wild Duck',
  84: 'Twin Bird', 85: 'Triple Bird',
  86: 'Sea Lion',
  87: 'River Crab', 88: 'Sludge', 89: 'Sludge', 90: 'Bivalve',
  91: 'Bivalve',
  92: 'Gas', 93: 'Gas', 94: 'Shadow', 95: 'Rock Snake',
  96: 'Hypnosis',
  97: 'Hypnosis',
  98: 'River Crab', 99: 'River Crab',
  100: 'Ball',
  101: 'Ball',
  102: 'Egg',
  103: 'Coconut',
  104: 'Lonely', 105: 'Bone Keeper', 106: 'Kicking', 107: 'Punching',
  108: 'Licking',
  109: 'Poison Gas', 110: 'Poison Gas',
  111: 'Spikes', 112: 'Spikes', 113: 'Egg',
  114: 'Vine',
  115: 'Parent', 116: 'Goldfish', 117: 'Goldfish', 118: 'Goldfish', 119: 'Goldfish',
  120: 'Star Shape', 121: 'Mysterious', 122: 'Barrier',
  123: 'Mantis', 124: 'Kicking', 125: 'Electric',
  126: 'Spitfire', 127: 'Stag Beetle', 128: 'Wild Bull',
  129: 'Fish', 130: 'Atrocious', 131: 'Transport',
  132: 'Tadpole',
  133: 'Evolution', 134: 'Bubble Jet', 135: 'Lightning', 136: 'Fire',
  137: 'Virtual',
  138: 'Spiral', 139: 'Spiral', 140: 'Shellfish', 141: 'Shellfish',
  142: 'Fossil', 143: 'Sleeping', 144: 'Freeze', 145: 'Electric', 146: 'Flame',
  147: 'Dragon', 148: 'Dragon', 149: 'Dragon', 150: 'Genetic', 151: 'New Species',
}

const GEN1_TYPE_OVERRIDES = {
  35: ['normal'],
  36: ['normal'],
  39: ['normal'],
  40: ['normal'],
  81: ['electric'],
  82: ['electric'],
  122: ['psychic'],
}

function titleFor(id, name, types) {
  const known = FALLBACK_POKEDEX_TITLES[id]
  if (known) return `${known} Pokemon`
  return `${types[0].charAt(0).toUpperCase() + types[0].slice(1)} Pokemon`
}

function pickLevel(id) {
  if (id <= 9) return 12
  if (id <= 20) return 14
  if (id <= 30) return 18
  if (id <= 50) return 24
  if (id <= 80) return 32
  if (id <= 110) return 40
  if (id <= 140) return 50
  return 60
}

function splitName(slug) {
  return slug
    .split('-')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ')
}

async function main() {
  await mkdir(CREATURE_DIR, { recursive: true })
  await mkdir(CRY_DIR, { recursive: true })
  await mkdir(dirname(DATA_FILE), { recursive: true })

  console.log('Fetching Pokemon 1..151 from PokeAPI...')
  const pokemons = await pool(
    Array.from({ length: 151 }, (_, i) => i + 1),
    CONCURRENCY,
    async (id) => fetchJson(`${POKEAPI}/pokemon/${id}`),
  )

  console.log('Downloading sprites and cries...')
  const assetResults = await pool(pokemons, CONCURRENCY, async (p) => {
    const id = p.id
    const frontPath = join(CREATURE_DIR, `${id}.png`)
    const backPath = join(CREATURE_DIR, `${id}_back.png`)
    const cryPath = join(CRY_DIR, `${id}.ogg`)
    const [a, b, c] = await Promise.all([
      downloadTo(`${SPRITE_BASE}/${id}.png`, frontPath),
      downloadTo(`${SPRITE_BASE}/back/${id}.png`, backPath),
      downloadTo(`${CRY_BASE}/${id}.ogg`, cryPath),
    ])
    return { id, a, b, c }
  })

  let downloaded = 0
  let cached = 0
  let failed = 0
  for (const r of assetResults) {
    for (const v of [r.a, r.b, r.c]) {
      if (v === 'cached') cached++
      else if (v.startsWith('Error')) failed++
      else downloaded++
    }
  }
  console.log(`Assets: ${downloaded} downloaded, ${cached} cached, ${failed} failed`)

  console.log('Collecting move IDs (red-blue moveset)...')
  const candidateUrls = new Set()
  for (const p of pokemons) {
    for (const m of p.moves) {
      const inGen1 = m.version_group_details.some((d) => d.version_group.name === 'red-blue')
      if (inGen1) candidateUrls.add(m.move.url)
    }
  }
  console.log(`Unique candidate moves: ${candidateUrls.size}`)

  console.log('Fetching move details...')
  const moveData = await pool(
    Array.from(candidateUrls),
    CONCURRENCY,
    async (url) => {
      const id = url.split('/').filter(Boolean).pop()
      const data = await fetchJson(`${POKEAPI}/move/${id}`)
      return { url, data }
    },
  )
  const moveByUrl = new Map(moveData.map((m) => [m.url, m.data]))
  const moveTypeByUrl = new Map(
    moveData.map((m) => [m.url, m.data.type?.name ?? 'normal']),
  )
  console.log(`Fetched ${moveByUrl.size} move records`)

  console.log('Building data file...')
  const records = pokemons.map((p) => {
    const id = p.id
    const types = GEN1_TYPE_OVERRIDES[id] ?? p.types
      .slice()
      .sort((a, b) => a.slot - b.slot)
      .map((t) => t.type.name)
    const stats = { hp: 0, attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 }
    for (const s of p.stats) {
      const v = s.base_stat
      if (s.stat.name === 'hp') stats.hp = v
      else if (s.stat.name === 'attack') stats.attack = v
      else if (s.stat.name === 'defense') stats.defense = v
      else if (s.stat.name === 'special-attack') stats.specialAttack = v
      else if (s.stat.name === 'special-defense') stats.specialDefense = v
      else if (s.stat.name === 'speed') stats.speed = v
    }
    const picks = pickGen1Moves(p, moveTypeByUrl)
    const moves = picks.map((m, idx) => {
      const detail = moveByUrl.get(m.url)
      const type = detail?.type?.name ?? 'normal'
      const klass = normalizeDamageClass(detail ?? {})
      const power = detail?.power ?? null
      const accuracy = detail?.accuracy ?? null
      const pp = detail?.pp ?? 10
      return {
        id: `${m.name}-${id}-${idx}`.replace(/[^a-z0-9-]/gi, '-'),
        name: splitName(m.name),
        type,
        class: klass,
        power,
        accuracy,
        pp,
      }
    })
    return {
      id: String(id),
      name: splitName(p.name),
      types,
      stats,
      moves,
      level: pickLevel(id),
      title: titleFor(id, p.name, types),
      palette: paletteFor(types),
    }
  })

  const ts = renderDataFile(records)
  await writeFile(DATA_FILE, ts, 'utf8')
  console.log(`Wrote ${DATA_FILE}`)
  console.log(`Total Pokemon: ${records.length}`)
}

function renderDataFile(records) {
  const lines = []
  lines.push('// Auto-generated by scripts/fetchGen1.mjs - do not edit by hand.')
  lines.push("import type { Creature } from '../types'")
  lines.push('')
  lines.push('const spriteModules = import.meta.glob<{ default: string }>(')
  lines.push("  '../assets/creatures/gen1/*.png',")
  lines.push('  { eager: true },')
  lines.push(')')
  lines.push('')
  lines.push('const spriteMap: Record<string, { front: string; back: string }> = {}')
  lines.push('for (const [path, mod] of Object.entries(spriteModules)) {')
  lines.push("  const front = path.match(/gen1\\/(\\d+)\\.png$/)")
  lines.push("  const back = path.match(/gen1\\/(\\d+)_back\\.png$/)")
  lines.push('  if (front) {')
  lines.push('    spriteMap[front[1]] = { ...(spriteMap[front[1]] ?? {}), front: mod.default }')
  lines.push('  } else if (back) {')
  lines.push('    spriteMap[back[1]] = { ...(spriteMap[back[1]] ?? {}), back: mod.default }')
  lines.push('  }')
  lines.push('}')
  lines.push('')
  lines.push('const cryModules = import.meta.glob<{ default: string }>(')
  lines.push("  '../assets/audio/cries/*.ogg',")
  lines.push('  { eager: true },')
  lines.push(')')
  lines.push('const cryMap: Record<string, string> = {}')
  lines.push('for (const [path, mod] of Object.entries(cryModules)) {')
  lines.push("  const match = path.match(/cries\\/(\\d+)\\.ogg$/)")
  lines.push('  if (match) cryMap[match[1]] = mod.default')
  lines.push('}')
  lines.push('')
  lines.push('const gen1Data: Creature[] = [')
  for (const r of records) {
    const statExpr = `hp: ${r.stats.hp}, attack: ${r.stats.attack}, defense: ${r.stats.defense}, specialAttack: ${r.stats.specialAttack}, specialDefense: ${r.stats.specialDefense}, speed: ${r.stats.speed}`
    const paletteExpr = `body: '${r.palette.body}', accent: '${r.palette.accent}', aura: '${r.palette.aura}'`
    const moveExprs = r.moves
      .map((m) => {
        const fields = [
          `id: '${m.id}'`,
          `name: '${m.name}'`,
          `type: '${m.type}'`,
          `class: '${m.class}'`,
        ]
        if (m.power !== null && m.power !== undefined) fields.push(`power: ${m.power}`)
        fields.push(`accuracy: ${m.accuracy ?? 100}`)
        fields.push(`pp: ${m.pp}`)
        return `      { ${fields.join(', ')} }`
      })
      .join(',\n')
    lines.push('  {')
    lines.push(`    id: '${r.id}',`)
    lines.push(`    name: '${r.name}',`)
    lines.push(`    title: '${r.title}',`)
    lines.push(`    level: ${r.level},`)
    lines.push(`    types: [${r.types.map((t) => `'${t}'`).join(', ')}],`)
    lines.push(`    stats: { ${statExpr} },`)
    lines.push(`    palette: { ${paletteExpr} },`)
    lines.push(`    sprites: { front: spriteMap['${r.id}']?.front ?? '', back: spriteMap['${r.id}']?.back ?? '' },`)
    lines.push(`    cry: cryMap['${r.id}'],`)
    lines.push('    moves: [')
    lines.push(moveExprs)
    lines.push('    ],')
    lines.push('  },')
  }
  lines.push(']')
  lines.push('')
  lines.push('export default gen1Data')
  lines.push('')
  return lines.join('\n')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
