type Props = {
  log: string[]
  winner: 'player' | 'enemy' | null
}

export function BattleLog({ log, winner }: Props) {
  return (
    <article className="panel log-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Battle feed</p>
          <h3>Recent actions</h3>
        </div>
        <span className={winner ? 'winner-badge visible' : 'winner-badge'}>
          {winner === 'player' ? 'Victory' : winner === 'enemy' ? 'Defeat' : 'Live'}
        </span>
      </div>

      <ol className="battle-log">
        {log.map((entry, index) => <li key={`${entry}-${index}`}>{entry}</li>)}
      </ol>
    </article>
  )
}
