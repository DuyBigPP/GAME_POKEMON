import { typeChart } from './data'
import type { Creature, ElementType, Move } from './types'

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function hpPercent(current: number, max: number) {
  return Math.max(0, (current / max) * 100)
}

export function getTypeMultiplier(moveType: ElementType, defenderTypes: ElementType[]) {
  return defenderTypes.reduce((total, defenderType) => total * (typeChart[moveType][defenderType] ?? 1), 1)
}

export function describeEffectiveness(multiplier: number) {
  if (multiplier >= 2) return 'It is super effective!'
  if (multiplier <= 0.5 && multiplier > 0) return 'It is not very effective.'
  if (multiplier === 0) return "It doesn't affect the foe..."
  return ''
}

export function buildPpMap(creature: Creature) {
  return Object.fromEntries(creature.moves.map((move) => [move.id, move.pp]))
}

export function scoreMove(move: Move, attacker: Creature, defender: Creature, defenderHp: number) {
  if (move.effect === 'heal') {
    return attacker.stats.hp - defenderHp > 0 ? 14 : 6
  }
  const multiplier = getTypeMultiplier(move.type, defender.types)
  if (multiplier === 0) return -10
  const attackStat = move.class === 'physical' ? attacker.stats.attack : attacker.stats.specialAttack
  return (move.power ?? 0) * multiplier * attackStat
}

export function selectAiMove(enemy: Creature, player: Creature, enemyHp: number, enemyPp: Record<string, number>) {
  const usableMoves = enemy.moves.filter((move) => (enemyPp[move.id] ?? 0) > 0)
  const movePool = usableMoves.length > 0 ? usableMoves : enemy.moves
  const healingMove = movePool.find((move) => move.effect === 'heal' && enemyHp <= enemy.stats.hp * 0.35)
  if (healingMove) return healingMove

  const ranked = [...movePool].sort((a, b) => scoreMove(b, enemy, player, enemyHp) - scoreMove(a, enemy, player, enemyHp))
  return Math.random() < 0.2 && ranked[1] ? ranked[1] : ranked[0]
}

export type MoveOutcome = {
  announcement: string
  result: string
  nextHp: number
  selfHeal?: number
  crit?: boolean
  missed?: boolean
  healed?: boolean
  immune?: boolean
}

export function resolveMove(attacker: Creature, defender: Creature, move: Move, defenderHp: number): MoveOutcome {
  const announcement = `${attacker.name} used ${move.name}!`

  if (Math.random() * 100 > move.accuracy) {
    return { announcement, result: 'It missed!', nextHp: defenderHp, missed: true }
  }

  if (move.effect === 'heal') {
    return {
      announcement,
      result: 'HP was restored.',
      nextHp: defenderHp,
      selfHeal: move.amount ?? 0,
      healed: true,
    }
  }

  const multiplier = getTypeMultiplier(move.type, defender.types)
  if (multiplier === 0) {
    return { announcement, result: describeEffectiveness(multiplier), nextHp: defenderHp, immune: true }
  }

  const offense = move.class === 'physical' ? attacker.stats.attack : attacker.stats.specialAttack
  const defense = move.class === 'physical' ? defender.stats.defense : defender.stats.specialDefense
  const stab = attacker.types.includes(move.type) ? 1.5 : 1
  const variance = (85 + Math.floor(Math.random() * 16)) / 100
  const crit = Math.random() < 1 / 16 ? 2 : 1
  const levelScale = ((2 * attacker.level) / 5) + 2
  const baseDamage = (((levelScale * (move.power ?? 0) * offense) / Math.max(1, defense)) / 50) + 2
  const damage = Math.max(1, Math.floor(baseDamage * stab * multiplier * variance * crit))
  const parts: string[] = []
  if (crit > 1) parts.push('Critical hit!')
  const eff = describeEffectiveness(multiplier)
  if (eff) parts.push(eff)
  parts.push(`${damage} damage.`)
  const result = parts.join(' ')

  return {
    announcement,
    result,
    nextHp: clamp(defenderHp - damage, 0, defender.stats.hp),
    crit: crit > 1,
  }
}
