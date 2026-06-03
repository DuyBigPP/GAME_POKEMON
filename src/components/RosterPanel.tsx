import type { Creature } from '../types'
import { TypeChip } from './TypeChip'

export function RosterPanel({ creatures }: { creatures: Creature[] }) {
  return (
    <article className="panel roster-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Roster seeds</p>
          <h3>Next creatures to build</h3>
        </div>
      </div>
      <div className="roster-list">
        {creatures.map((creature) => (
          <div key={creature.id} className="roster-card">
            <strong>{creature.name}</strong>
            <span>{creature.title}</span>
            <div className="type-row">
              {creature.types.map((type) => <TypeChip key={type} type={type} />)}
            </div>
          </div>
        ))}
      </div>
    </article>
  )
}
