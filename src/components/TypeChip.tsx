import type { ElementType } from '../types'

export function TypeChip({ type }: { type: ElementType }) {
  return <span className={`type-chip type-${type}`}>{type}</span>
}
