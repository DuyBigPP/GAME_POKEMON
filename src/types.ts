export type ElementType =
  | 'normal'
  | 'fire'
  | 'water'
  | 'electric'
  | 'grass'
  | 'ice'
  | 'fighting'
  | 'poison'
  | 'ground'
  | 'flying'
  | 'psychic'
  | 'bug'
  | 'rock'
  | 'ghost'
  | 'dragon'

export type MoveClass = 'physical' | 'special' | 'status'

export type Move = {
  id: string
  name: string
  type: ElementType
  class: MoveClass
  power?: number
  accuracy: number
  pp: number
  effect?: 'heal'
  amount?: number
}

export type Creature = {
  id: string
  name: string
  title: string
  level: number
  types: ElementType[]
  stats: {
    hp: number
    attack: number
    defense: number
    specialAttack: number
    specialDefense: number
    speed: number
  }
  moves: Move[]
  palette: {
    body: string
    accent: string
    aura: string
  }
  sprites: {
    front: string
    back: string
  }
  cry?: string
}

export type BattlePhase = 'idle' | 'animating' | 'result'

export type BattleState = {
  playerHp: number
  enemyHp: number
  playerPp: Record<string, number>
  enemyPp: Record<string, number>
  log: string[]
  winner: 'player' | 'enemy' | null
  turn: number
  lastMoveType: ElementType | null
  lastTarget: 'player' | 'enemy' | null
  lastMoveName?: string
  lastAttackerSide?: 'player' | 'enemy'
  currentMessage: string
  previousMessage: string
}
