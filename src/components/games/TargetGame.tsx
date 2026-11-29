import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { getErrorMessage, getTargetToday, startTargetGame, submitTargetExpression, type TargetGameState } from '../../services/api'
import { evaluateExpression } from './expression'

const GRACE_MS = 3_500 // posle isteka vremena server još malo čeka, pa tek onda zaključuje igru

// Isto kao na serveru: tačno 100, promašaj od 1 → 76, pa 4 poena manje po broju razlike
function getPoints(difference: number) {
  return difference === 0 ? 100 : Math.max(0, 80 - difference * 4)
}

// Koji ponuđeni brojevi su već upotrebljeni u tekstu (da bi se njihove pločice zatamnile)
function getUsedFlags(text: string, numbers: number[]) {
  const used = numbers.map(() => false)
  for (const match of text.match(/\d+/g) ?? []) {
    const index = numbers.findIndex((number, i) => number === Number(match) && !used[i])
    if (index !== -1) used[index] = true
  }
  return used
}

function TargetGame() {
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [game, setGame] = useState<TargetGameState>({ status: 'not-started' })
  const [timeLimitMs, setTimeLimitMs] = useState(120_000)
  const [expression, setExpression] = useState('')
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const [deadline, setDeadline] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const remainingMs = deadline === null ? 0 : Math.max(0, deadline - now)

  function applyGame(next: TargetGameState) {
    setGame(next)
    setDeadline(next.status === 'playing' ? Date.now() + next.remainingMs : null)
    setNow(Date.now())
  }

  async function loadToday() {
    try {
      const today = await getTargetToday()
      setTimeLimitMs(today.timeLimitMs)
      applyGame(today.game)
      setLoadState('ready')
    } catch {
      setLoadState('error')
    }
  }

  useEffect(() => {
    const controller = new AbortController()

    getTargetToday(controller.signal)
      .then((today) => {
        setTimeLimitMs(today.timeLimitMs)
        applyGame(today.game)
        setLoadState('ready')
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadState('error')
      })

    return () => controller.abort()
  }, [])

  async function start() {
    setIsBusy(true)
    setError('')
    try {
      applyGame(await startTargetGame())
    } catch (startError) {
      setError(getErrorMessage(startError))
    } finally {
      setIsBusy(false)
    }
  }

  async function submit(isTimeUp = false) {
    if (isBusy) return
    setIsBusy(true)
    setError('')
    try {
      applyGame(await submitTargetExpression(expression))
    } catch (submitError) {
      if (isTimeUp) {
        // Vreme je isteklo, a izraz nije ispravan: sačekaj da server zaključi igru
        setError('Vreme je isteklo.')
        setTimeout(() => void loadToday(), GRACE_MS)
      } else {
        setError(getErrorMessage(submitError))
      }
    } finally {
      setIsBusy(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit()
  }

  // Dugmad (brojevi i operatori) dodaju tekst na kraj izraza
  function insert(text: string) {
    setExpression((previous) => (previous + ' ' + text).trimStart())
    inputRef.current?.focus()
  }

  const onTimeUp = useEffectEvent(() => {
    void submit(true)
  })

  useEffect(() => {
    if (deadline === null) return
    const timer = setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= deadline) {
        clearInterval(timer)
        onTimeUp()
      }
    }, 200)
    return () => clearInterval(timer)
  }, [deadline])

  if (loadState === 'loading') return <p className="redje-message">Učitavamo današnju zagonetku…</p>
  if (loadState === 'error') return <p className="redje-message">Server trenutno nije dostupan. Osveži stranicu malo kasnije.</p>

  // ----- Pre početka -----
  if (game.status === 'not-started') {
    return (
      <div className="redje-card">
        <p className="eyebrow">PRAVILA</p>
        <ul className="redje-rules">
          <li>Dobijaš 6 brojeva i ciljni broj. Imaš {timeLimitMs / 60_000} minuta.</li>
          <li>Koristi + − × ÷ i zagrade. Svaki broj najviše jednom.</li>
          <li>Svaki međurezultat mora biti pozitivan ceo broj (deljenje bez ostatka).</li>
          <li>Tačno: 100 poena. Za svaki broj razlike sve manje, a od razlike 20 nema poena.</li>
          <li>Tajmer kreće kad klikneš „Počni“ i ne staje ako osvežiš stranicu.</li>
        </ul>
        <button type="button" className="retro-button" onClick={() => void start()} disabled={isBusy}>
          Počni <span aria-hidden="true">↗</span>
        </button>
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    )
  }

  // ----- Kraj igre -----
  if (game.status === 'finished') {
    return (
      <div className="redje-card">
        <p className="eyebrow">CILJ</p>
        <p className="target-number">{game.target}</p>

        {game.timedOut ? (
          <p className="redje-verdict" data-kind="miss">Vreme je isteklo. 0 poena.</p>
        ) : (
          <p className="redje-verdict" data-kind={game.difference === 0 ? 'hit' : 'miss'}>
            <span className="target-expression">{game.expression} = {game.result}</span>
            <br />
            {game.difference === 0 ? 'Tačno pogođeno!' : `Razlika: ${game.difference}.`}
            <span className="redje-points">+{game.score}</span>
          </p>
        )}

        <div className="redje-top">
          <p className="eyebrow">JEDNO TAČNO REŠENJE</p>
          <p className="target-expression">{game.solution} = {game.target}</p>
        </div>

        <p className="redje-next">Nova zagonetka stiže sutra.</p>
        <Link to="/rang-lista?period=day&game=ciljni-broj" className="text-link">
          Pogledaj današnju rang listu <span aria-hidden="true">↗</span>
        </Link>
      </div>
    )
  }

  // ----- Igra u toku -----
  const preview = evaluateExpression(expression, game.numbers)
  const used = getUsedFlags(expression, game.numbers)
  const secondsLeft = Math.ceil(remainingMs / 1000)
  const difference = preview.value === null ? null : Math.abs(game.target - preview.value)

  return (
    <div className="redje-card">
      <p className="eyebrow">CILJ</p>
      <p className="target-number">{game.target}</p>

      <div className="redje-timer" aria-hidden="true">
        <span style={{ width: `${(remainingMs / timeLimitMs) * 100}%` }} data-low={secondsLeft <= 15 ? true : undefined} />
      </div>
      <p className="redje-seconds">
        {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
      </p>

      <div className="target-tiles">
        {game.numbers.map((number, i) => (
          <button
            type="button"
            key={i}
            className="target-tile"
            data-used={used[i] ? true : undefined}
            onClick={() => insert(String(number))}
            disabled={used[i]}
          >
            {number}
          </button>
        ))}
      </div>

      <div className="target-operators">
        {['+', '−', '×', '÷', '(', ')'].map((operator) => (
          <button type="button" key={operator} className="word-key" onClick={() => insert(operator)}>
            {operator}
          </button>
        ))}
        <button type="button" className="word-key" data-wide onClick={() => setExpression('')}>
          Obriši
        </button>
      </div>

      <form className="redje-form" onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          autoComplete="off"
          aria-label="Tvoj izraz"
          placeholder="npr. (100 − 7) × 8"
          value={expression}
          onChange={(event) => setExpression(event.target.value)}
          disabled={isBusy}
        />
        <button type="submit" className="retro-button" disabled={isBusy || preview.value === null}>
          Predaj <span aria-hidden="true">↗</span>
        </button>
      </form>

      <p className="target-preview" aria-live="polite">
        {preview.error && <span className="target-preview-error">{preview.error}</span>}
        {difference !== null && (
          <>
            = <strong>{preview.value}</strong>{' '}
            {difference === 0 ? '— tačno!' : `(razlika ${difference}, ${getPoints(difference)} poena)`}
          </>
        )}
      </p>
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  )
}

export default TargetGame
