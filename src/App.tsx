import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { creatures } from './data'
import { buildPpMap, clamp, resolveMove, selectAiMove } from './battleEngine'
import type { BattleState, Move } from './types'
import { CombatantPanel } from './components/CombatantPanel'
import { MovePanel } from './components/MovePanel'
import { PixelCreature } from './components/PixelCreature'

const STARTER_IDS = ['1', '4', '7', '25', '133', '143']

const ANNOUNCE_DELAY = 900
const RESULT_DELAY = 800
const FAINT_DELAY = 1500

function pickEnemyIndex(playerIndex: number) {
  const options = creatures.map((_, index) => index).filter((index) => index !== playerIndex)
  return options[Math.floor(Math.random() * options.length)] ?? 0
}

function findIndexById(id: string) {
  const idx = creatures.findIndex((c) => c.id === id)
  return idx >= 0 ? idx : 0
}

function computeMaxHp(creature: { stats: { hp: number } }, level: number) {
  return Math.floor(((2 * creature.stats.hp + 31) * level) / 100) + level + 10
}

function createBattleState(playerIndex: number, enemyIndex: number): BattleState {
  const player = creatures[playerIndex]
  const enemy = creatures[enemyIndex]
  const message = `A wild ${enemy.name} appeared!`
  return {
    playerHp: computeMaxHp(player, player.level),
    enemyHp: computeMaxHp(enemy, enemy.level),
    playerPp: buildPpMap(player),
    enemyPp: buildPpMap(enemy),
    log: [message],
    winner: null,
    turn: 1,
    lastMoveType: null,
    lastTarget: null,
    currentMessage: message,
    previousMessage: `Go! ${player.name}!`,
  }
}

type StepKind = 'announce' | 'result' | 'faint'

type Step = {
  kind: StepKind
  message: string
  cry?: string
  apply: () => void
}

function App() {
  const initialPlayerIndex = findIndexById(STARTER_IDS[0])
  const initialEnemyIndex = useMemo(
    () => pickEnemyIndex(findIndexById(STARTER_IDS[1])),
    [],
  )
  const [playerIndex, setPlayerIndex] = useState(initialPlayerIndex)
  const [enemyIndex, setEnemyIndex] = useState(initialEnemyIndex)
  const [battle, setBattle] = useState<BattleState>(() =>
    createBattleState(initialPlayerIndex, initialEnemyIndex),
  )
  const [commandMode, setCommandMode] = useState<'main' | 'fight'>('main')
  const [selectedMoveId, setSelectedMoveId] = useState(creatures[0].moves[0]?.id ?? null)
  const [showcase, setShowcase] = useState(false)
  const [turnRunning, setTurnRunning] = useState(false)

  const player = creatures[playerIndex]
  const enemy = creatures[enemyIndex]
  const playerMaxHp = computeMaxHp(player, player.level)
  const enemyMaxHp = computeMaxHp(enemy, enemy.level)
  const vfxClass = battle.lastMoveType
    ? `vfx-burst vfx-${battle.lastMoveType} hit-${battle.lastTarget}`
    : 'vfx-burst'

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const queueRef = useRef<string[]>([])
  const playingRef = useRef(false)
  const turnTimerRef = useRef<number | null>(null)
  const stepsRef = useRef<Step[]>([])
  const stepIndexRef = useRef(0)

  const starterRoster = useMemo(
    () => STARTER_IDS.map((id) => creatures[findIndexById(id)]),
    [],
  )
  const extendedRoster = useMemo(
    () => creatures.filter((c) => !STARTER_IDS.includes(c.id)),
    [],
  )

  const drainCryQueueRef = useRef<() => void>(() => {})

  useEffect(() => {
    drainCryQueueRef.current = () => {
      const next = queueRef.current.shift()
      if (!next) {
        playingRef.current = false
        return
      }
      playingRef.current = true
      const audio = audioRef.current ?? new Audio()
      audioRef.current = audio
      audio.src = next
      audio.volume = 0.6
      audio.onended = () => drainCryQueueRef.current()
      audio.onerror = () => drainCryQueueRef.current()
      audio.play().catch(() => drainCryQueueRef.current())
    }
  }, [])

  const playCry = useCallback((url: string | undefined) => {
    if (!url) return
    queueRef.current.push(url)
    if (playingRef.current) return
    drainCryQueueRef.current()
  }, [])

  useEffect(() => {
    const t = window.setTimeout(() => playCry(enemy.cry), 250)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enemy.cry, enemyIndex])

  useEffect(() => {
    return () => {
      if (turnTimerRef.current !== null) {
        window.clearTimeout(turnTimerRef.current)
      }
    }
  }, [])

  function clearTurnTimer() {
    if (turnTimerRef.current !== null) {
      window.clearTimeout(turnTimerRef.current)
      turnTimerRef.current = null
    }
  }

  function setMessage(current: string, previous?: string) {
    setBattle((b) =>
      previous !== undefined
        ? { ...b, currentMessage: current, previousMessage: previous }
        : { ...b, currentMessage: current },
    )
  }

  function appendLog(entry: string) {
    setBattle((b) => ({ ...b, log: [entry, ...b.log].slice(0, 20) }))
  }

  function resetBattle(nextPlayerId = player.id) {
    clearTurnTimer()
    stepsRef.current = []
    stepIndexRef.current = 0
    setTurnRunning(false)
    const nextPlayerIndex = findIndexById(nextPlayerId)
    const nextEnemyIndex = pickEnemyIndex(nextPlayerIndex)
    setPlayerIndex(nextPlayerIndex)
    setEnemyIndex(nextEnemyIndex)
    setBattle(createBattleState(nextPlayerIndex, nextEnemyIndex))
    setCommandMode('main')
    setSelectedMoveId(creatures[nextPlayerIndex].moves[0]?.id ?? null)
  }

  function pushInfoMessage(text: string) {
    setBattle((b) => ({ ...b, currentMessage: text, previousMessage: b.currentMessage }))
  }

  function buildTurnSteps(playerMove: Move) {
    const enemyMove = selectAiMove(enemy, player, battle.enemyHp, battle.enemyPp)
    const order = [
      { side: 'player' as const, speed: player.stats.speed, move: playerMove, attacker: player, defender: enemy },
      { side: 'enemy' as const, speed: enemy.stats.speed, move: enemyMove, attacker: enemy, defender: player },
    ].sort((a, b) => b.speed - a.speed)

    const steps: Step[] = []
    let nextPlayerHp = battle.playerHp
    let nextEnemyHp = battle.enemyHp
    const nextPlayerPp = {
      ...battle.playerPp,
      [playerMove.id]: Math.max(0, (battle.playerPp[playerMove.id] ?? playerMove.pp) - 1),
    }
    const nextEnemyPp = {
      ...battle.enemyPp,
      [enemyMove.id]: Math.max(0, (battle.enemyPp[enemyMove.id] ?? enemyMove.pp) - 1),
    }

    for (const action of order) {
      const defenderHp = action.side === 'player' ? nextEnemyHp : nextPlayerHp
      const outcome = resolveMove(action.attacker, action.defender, action.move, defenderHp)

      steps.push({
        kind: 'announce',
        message: outcome.announcement,
        cry: action.attacker.cry,
        apply: () => {
          setBattle((b) => ({
            ...b,
            playerPp: action.side === 'player' ? nextPlayerPp : b.playerPp,
            enemyPp: action.side === 'enemy' ? nextEnemyPp : b.enemyPp,
            lastMoveType: action.move.type,
            lastTarget:
              action.move.effect === 'heal'
                ? action.side
                : action.side === 'player'
                  ? 'enemy'
                  : 'player',
            lastMoveName: action.move.name,
            lastAttackerSide: action.side,
            currentMessage: outcome.announcement,
            log: [outcome.announcement, ...b.log].slice(0, 20),
          }))
        },
      })

      if (outcome.immune) {
        steps.push({
          kind: 'result',
          message: outcome.result,
          apply: () => {
            setMessage(outcome.result)
            appendLog(outcome.result)
          },
        })
        continue
      }

      if (outcome.healed) {
        steps.push({
          kind: 'result',
          message: outcome.result,
          apply: () => {
            if (action.side === 'player') {
              nextPlayerHp = clamp(nextPlayerHp + (outcome.selfHeal ?? 0), 0, playerMaxHp)
            } else {
              nextEnemyHp = clamp(nextEnemyHp + (outcome.selfHeal ?? 0), 0, enemyMaxHp)
            }
            setBattle((b) => ({
              ...b,
              playerHp: nextPlayerHp,
              enemyHp: nextEnemyHp,
              currentMessage: outcome.result,
              log: [outcome.result, ...b.log].slice(0, 20),
            }))
          },
        })
        continue
      }

      steps.push({
        kind: 'result',
        message: outcome.result,
        apply: () => {
          if (action.side === 'player') {
            nextEnemyHp = outcome.nextHp
          } else {
            nextPlayerHp = outcome.nextHp
          }
          setBattle((b) => ({
            ...b,
            playerHp: nextPlayerHp,
            enemyHp: nextEnemyHp,
            currentMessage: outcome.result,
            log: [outcome.result, ...b.log].slice(0, 20),
          }))
        },
      })
    }

    const faintedSide: 'player' | 'enemy' | null =
      nextEnemyHp <= 0 ? 'enemy' : nextPlayerHp <= 0 ? 'player' : null
    if (faintedSide) {
      const faintedPokemon = faintedSide === 'enemy' ? enemy : player
      const winner: 'player' | 'enemy' = faintedSide === 'enemy' ? 'player' : 'enemy'
      const faintText = `${faintedPokemon.name} fainted!`
      const resultText =
        winner === 'player' ? 'You win!' : 'You blacked out!'
      steps.push({
        kind: 'faint',
        message: faintText,
        cry: faintedPokemon.cry,
        apply: () => {
          setBattle((b) => ({
            ...b,
            currentMessage: faintText,
            log: [faintText, ...b.log].slice(0, 20),
          }))
        },
      })
      steps.push({
        kind: 'faint',
        message: resultText,
        apply: () => {
          setBattle((b) => ({
            ...b,
            winner,
            currentMessage: resultText,
            previousMessage: faintText,
            log: [resultText, ...b.log].slice(0, 20),
          }))
        },
      })
    }

    return steps
  }

  function runStep() {
    if (stepIndexRef.current >= stepsRef.current.length) {
      clearTurnTimer()
      turnTimerRef.current = null
      setTurnRunning(false)
      setBattle((b) =>
        battle.winner
          ? b
          : {
              ...b,
              turn: b.turn + 1,
              previousMessage: b.currentMessage,
              currentMessage: `What will ${player.name.toUpperCase()} do?`,
            },
      )
      return
    }
    const step = stepsRef.current[stepIndexRef.current++]
    step.apply()
    if (step.cry) playCry(step.cry)
    const delay =
      step.kind === 'announce' ? ANNOUNCE_DELAY : step.kind === 'result' ? RESULT_DELAY : FAINT_DELAY
    turnTimerRef.current = window.setTimeout(runStep, delay)
  }

  function startTurn(playerMove: Move) {
    if (turnRunning || battle.winner) return
    if ((battle.playerPp[playerMove.id] ?? 0) <= 0) {
      pushInfoMessage(`No PP left for ${playerMove.name}!`)
      return
    }
    setCommandMode('main')
    const steps = buildTurnSteps(playerMove)
    if (steps.length === 0) return
    stepsRef.current = steps
    stepIndexRef.current = 0
    setTurnRunning(true)
    runStep()
  }

  function skipToNextStep() {
    if (!turnRunning) return
    clearTurnTimer()
    runStep()
  }

  function handlePlayerMove(move: Move) {
    startTurn(move)
  }

  function handleRun() {
    if (turnRunning) return
    pushInfoMessage('Got away safely!')
    setTimeout(() => resetBattle(player.id), 600)
  }

  return (
    <main className="game-shell">
      <section className="battle-screen" aria-label="Pokemon battle screen">
        <header className="screen-header">
          <h1>Gen 1 Battle</h1>
          <div className="header-meta">
            <span>Roster: {creatures.length}</span>
            <span>Types: 15</span>
            <span>Region: Kanto</span>
          </div>
          <button
            type="button"
            className="showcase-toggle"
            onClick={() => setShowcase((value) => !value)}
            aria-pressed={showcase}
          >
            {showcase ? 'Hide Pokedex' : 'Show Pokedex'}
          </button>
        </header>

        <div className="lead-picker">
          <span className="lead-label">Choose Lead</span>
          {starterRoster.map((creature) => (
            <button
              key={creature.id}
              type="button"
              className={creature.id === player.id ? 'lead-button active' : 'lead-button'}
              onClick={() => resetBattle(creature.id)}
            >
              {creature.name}
            </button>
          ))}
          <button
            type="button"
            className="lead-button random-button"
            onClick={() => resetBattle(player.id)}
          >
            Random foe
          </button>
        </div>

        <div className="field-window">
          <div className="scanlines" />
          <div className="enemy-platform" />
          <div className="player-platform" />
          <CombatantPanel creature={enemy} hp={battle.enemyHp} maxHp={enemyMaxHp} side="enemy" />
          <CombatantPanel creature={player} hp={battle.playerHp} maxHp={playerMaxHp} side="player" />
          <PixelCreature creature={enemy} side="enemy" />
          <PixelCreature creature={player} side="player" />
          <div key={`${battle.turn}-${battle.lastMoveName ?? 'init'}-${battle.lastAttackerSide ?? 'none'}`} className={vfxClass} />
        </div>

        <MovePanel
          moves={player.moves}
          pp={battle.playerPp}
          winner={battle.winner}
          promptName={player.name}
          currentMessage={battle.currentMessage}
          previousMessage={battle.previousMessage}
          turnRunning={turnRunning}
          commandMode={commandMode}
          selectedMoveId={selectedMoveId}
          onMove={handlePlayerMove}
          onReset={() => resetBattle(player.id)}
          onCommandMode={setCommandMode}
          onSelectMove={setSelectedMoveId}
          onBag={() => pushInfoMessage('No items can be used in this battle.')}
          onParty={() => pushInfoMessage('Party switching is not available in this duel.')}
          onRun={handleRun}
          onSkip={skipToNextStep}
        />

        {showcase ? (
          <section className="pokedex">
            <div className="pokedex-section">
              <h2>Starter Roster</h2>
              <div className="pokedex-grid">
                {starterRoster.map((creature) => (
                  <PokedexCard
                    key={creature.id}
                    creature={creature}
                    active={creature.id === player.id}
                    onSelect={() => resetBattle(creature.id)}
                  />
                ))}
              </div>
            </div>
            <div className="pokedex-section">
              <h2>Random Encounter Pool</h2>
              <div className="pokedex-grid">
                {extendedRoster.map((creature) => (
                  <PokedexCard
                    key={creature.id}
                    creature={creature}
                    active={creature.id === player.id}
                    onSelect={() => resetBattle(creature.id)}
                  />
                ))}
              </div>
            </div>
          </section>
        ) : null}
      </section>
    </main>
  )
}

function PokedexCard({
  creature,
  active,
  onSelect,
}: {
  creature: import('./types').Creature
  active: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      className={active ? 'pokedex-card active' : 'pokedex-card'}
      onClick={onSelect}
    >
      <span className="dex-number">#{String(creature.id).padStart(3, '0')}</span>
      <img className="dex-sprite" src={creature.sprites.front} alt={creature.name} draggable="false" />
      <strong>{creature.name}</strong>
      <div className="type-row">
        {creature.types.map((t) => (
          <span key={t} className={`type-chip type-${t}`}>
            {t}
          </span>
        ))}
      </div>
    </button>
  )
}

export default App
