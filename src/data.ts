import type { ElementType } from './types'
import gen1Roster from './data/gen1'

export const creatures = gen1Roster

export const typeChart: Record<ElementType, Partial<Record<ElementType, number>>> = {
  normal: { rock: 0.5, ghost: 0 },
  fire: { grass: 2, ice: 2, bug: 2, water: 0.5, fire: 0.5, rock: 0.5, dragon: 0.5 },
  water: { fire: 2, ground: 2, rock: 2, water: 0.5, grass: 0.5, dragon: 0.5 },
  electric: { water: 2, flying: 2, grass: 0.5, electric: 0.5, dragon: 0, ground: 0 },
  grass: {
    water: 2,
    ground: 2,
    rock: 2,
    fire: 0.5,
    grass: 0.5,
    poison: 0.5,
    flying: 0.5,
    bug: 0.5,
    dragon: 0.5,
  },
  ice: { grass: 2, ground: 2, flying: 2, dragon: 2, water: 0.5, fire: 0.5, ice: 0.5 },
  fighting: { normal: 2, ice: 2, rock: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5 },
  poison: { grass: 2, bug: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5 },
  ground: { fire: 2, electric: 2, grass: 0.5, poison: 0.5, flying: 0, bug: 0.5, rock: 2 },
  flying: { electric: 0.5, rock: 0.5, fighting: 2, bug: 2, grass: 2 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5 },
  bug: { fire: 0.5, fighting: 0.5, flying: 0.5, ghost: 0.5, grass: 2, psychic: 2, poison: 0.5 },
  rock: { normal: 0.5, fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2 },
  ghost: { normal: 0, ghost: 2, psychic: 0 },
  dragon: { dragon: 2, ice: 0.5 },
}

export const typeColors: Record<ElementType, string> = {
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
