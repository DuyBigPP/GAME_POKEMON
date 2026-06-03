import type { Creature } from '../types'
import { hpPercent } from '../battleEngine'

type Props = {
  creature: Creature
  hp: number
  maxHp: number
  side: 'player' | 'enemy'
}

export function CombatantPanel({ creature, hp, maxHp, side }: Props) {
  const hpRatio = hpPercent(hp, maxHp)
  const hpClass = hpRatio <= 20 ? 'danger' : hpRatio <= 50 ? 'warning' : 'healthy'

  return (
    <article className={`status-card ${side}-status`}>
      <div className="status-topline">
        <strong>{creature.name}</strong>
        <span>Lv{creature.level}</span>
      </div>
      <div className="type-row">
        {creature.types.map((t) => (
          <span key={t} className={`type-chip type-${t}`}>
            {t}
          </span>
        ))}
      </div>
      <div className="hp-meter-row">
        <span>HP</span>
        <div className={`hp-meter ${hpClass}`}>
          <div style={{ width: `${hpRatio}%` }} />
        </div>
      </div>
      {side === 'player' ? <p className="hp-numbers">{hp} / {maxHp}</p> : null}
    </article>
  )
}
