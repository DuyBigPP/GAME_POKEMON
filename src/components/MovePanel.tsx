import type { Move } from '../types'

type Props = {
  moves: Move[]
  pp: Record<string, number>
  winner: 'player' | 'enemy' | null
  promptName: string
  currentMessage: string
  previousMessage: string
  turnRunning: boolean
  commandMode: 'main' | 'fight'
  selectedMoveId: string | null
  onMove: (move: Move) => void
  onReset: () => void
  onCommandMode: (mode: 'main' | 'fight') => void
  onSelectMove: (moveId: string) => void
  onBag: () => void
  onParty: () => void
  onRun: () => void
  onSkip: () => void
}

export function MovePanel({
  moves,
  pp,
  winner,
  promptName,
  currentMessage,
  previousMessage,
  turnRunning,
  commandMode,
  selectedMoveId,
  onMove,
  onReset,
  onCommandMode,
  onSelectMove,
  onBag,
  onParty,
  onRun,
  onSkip,
}: Props) {
  if (winner) {
    return (
      <section className="command-box result-box">
        <button
          type="button"
          className="dialogue-box clickable"
          onClick={onSkip}
        >
          <p className="current-message">{currentMessage}</p>
          <p className="previous-message">{previousMessage}</p>
        </button>
        <div className="menu-box single-action">
          <button type="button" onClick={onReset}>PLAY AGAIN</button>
        </div>
      </section>
    )
  }

  if (turnRunning) {
    return (
      <section className="command-box animating-box">
        <button
          type="button"
          className="dialogue-box clickable"
          onClick={onSkip}
          aria-label="Skip current message"
        >
          <p className="current-message">{currentMessage}</p>
          {previousMessage ? <p className="previous-message">{previousMessage}</p> : null}
          <span className="next-arrow" aria-hidden="true">▼</span>
        </button>
        <aside className="skip-box">
          <button type="button" className="skip-button" onClick={onSkip}>
            NEXT
          </button>
          <p className="skip-hint">Click dialogue or press NEXT to speed up.</p>
        </aside>
      </section>
    )
  }

  if (commandMode === 'fight') {
    const selectedMove = moves.find((move) => move.id === selectedMoveId) ?? moves[0]

    return (
      <section className="command-box fight-box">
        <div className="move-grid">
          {moves.map((move) => {
            const remainingPp = pp[move.id] ?? 0

            return (
              <button
                key={move.id}
                type="button"
                className={`menu-move move-${move.type}`}
                disabled={remainingPp <= 0}
                onFocus={() => onSelectMove(move.id)}
                onMouseEnter={() => onSelectMove(move.id)}
                onClick={() => onMove(move)}
              >
                <span>{move.name}</span>
              </button>
            )
          })}
        </div>
        <aside className="move-summary">
          <button type="button" className="back-command" onClick={() => onCommandMode('main')}>BACK</button>
          <p>PP {pp[selectedMove.id] ?? 0}/{selectedMove.pp}</p>
          <p>TYPE/{selectedMove.type.toUpperCase()}</p>
        </aside>
      </section>
    )
  }

  return (
    <section className="command-box">
      <div className="dialogue-box">
        <p className="current-message">What will {promptName.toUpperCase()} do?</p>
        {previousMessage ? <p className="previous-message">{previousMessage}</p> : null}
      </div>
      <div className="main-menu-box">
        <button type="button" onClick={() => onCommandMode('fight')}>FIGHT</button>
        <button type="button" onClick={onBag}>BAG</button>
        <button type="button" onClick={onParty}>POKEMON</button>
        <button type="button" onClick={onRun}>RUN</button>
      </div>
    </section>
  )
}
