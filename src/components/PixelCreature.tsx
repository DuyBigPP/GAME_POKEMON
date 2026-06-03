import type { Creature } from '../types'

type Props = {
  creature: Creature
  side: 'player' | 'enemy'
}

export function PixelCreature({ creature, side }: Props) {
  const sprite = side === 'player' ? creature.sprites.back : creature.sprites.front

  return (
    <div className={`sprite ${side}-sprite`} aria-label={creature.name}>
      <img src={sprite} alt="" draggable="false" />
    </div>
  )
}
