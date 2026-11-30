import { useEffect, useEffectEvent, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import {
  getErrorMessage,
  getLongestWordToday,
  startLongestWordGame,
  submitLongestWord,
  type LongestWordState,
} from '../../services/api'

const GRACE_MS = 3_500

// Koja slova su već upotrebljena u reči (da bi se njihove pločice zatamnile)
function getUsedFlags(word: string, letters: string[]) {
  const used = letters.map(() => false)
  for (const char of word.toLowerCase()) {
    const index = letters.findIndex((letter, i) => letter === char && !used[i])
    if (index !== -1) used[index] = true
  }
  return used
}

function LongestWordGame() {
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [game, setGame] = useState<LongestWordState>({ status: 'not-started' })
  const [timeLimitMs, setTimeLimitMs] = useState(90_000)
  const [word, setWord] = useState('')
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)

  const [deadline, setDeadline] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const remainingMs = deadline === null ? 0 : Math.max(0, deadline - now)

  function applyGame(next: LongestWordState) {
    setGame(next)
    setDeadline(next.status === 'playing' ? Date.now() + next.remainingMs : null)
    setNow(Date.now())
  }

  async function loadToday() {
    try {
      const today = await getLongestWordToday()
      setTimeLimitMs(today.timeLimitMs)
      applyGame(today.game)
      setLoadState('ready')
    } catch {
      setLoadState('error')
    }
  }

  useEffect(() => {
    const controller = new AbortController()

    getLongestWordToday(controller.signal)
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
      applyGame(await startLongestWordGame())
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
      applyGame(await submitLongestWord(word))
    } catch (submitError) {
      if (isTimeUp) {
        setError('Vreme je isteklo.')
        setTimeout(() => void loadToday(), GRACE_MS)
      } else {
        setError(getErrorMessage(submitError)) // npr. "nije u rečniku": igrač može da pokuša drugu reč
      }
    } finally {
      setIsBusy(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit()
  }

  // Dozvoljeni su samo znakovi koji postoje među ponuđenim slovima
  function handleChange(value: string) {
    if (game.status !== 'playing') return
    const cleaned = value.toLowerCase().replace(/[^a-zčćđšž]/g, '')
    const used = getUsedFlags(cleaned, game.letters)
    const usedCount = used.filter(Boolean).length
    if (usedCount === cleaned.length) setWord(cleaned) // svako slovo je pronađeno među ponuđenima
    setError('')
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

  if (loadState === 'loading') return <p className="redje-message">Učitavamo današnja slova…</p>
  if (loadState === 'error') return <p className="redje-message">Server trenutno nije dostupan. Osveži stranicu malo kasnije.</p>

  // ----- Pre početka -----
  if (game.status === 'not-started') {
    return (
      <div className="redje-card">
        <p className="eyebrow">PRAVILA</p>
        <ul className="redje-rules">
          <li>Dobijaš 12 slova. Imaš {timeLimitMs / 1000} sekundi da složiš što dužu reč.</li>
          <li>Svako slovo možeš iskoristiti onoliko puta koliko se pojavljuje.</li>
          <li>Važe samo osnovni oblici reči (npr. „prijatelj“, ali ne „prijatelja“).</li>
          <li>Ako reč nije u rečniku, možeš da probaš drugu dok traje vreme.</li>
          <li>Najduža moguća reč donosi 100 poena, upola kraća 50.</li>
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
        <div className="letter-tiles" aria-label="Današnja slova">
          {game.letters.map((letter, i) => (
            <span key={i} className="letter-tile">{letter.toUpperCase()}</span>
          ))}
        </div>

        {game.timedOut ? (
          <p className="redje-verdict" data-kind="miss">Vreme je isteklo. 0 poena.</p>
        ) : (
          <p className="redje-verdict" data-kind={game.word.length === game.maxLength ? 'hit' : 'miss'}>
            <strong>{game.word.toUpperCase()}</strong>: {game.word.length} slova
            {game.word.length === game.maxLength && ', najduža moguća!'}
            <span className="redje-points">+{game.score}</span>
          </p>
        )}

        <div className="redje-top">
          <p className="eyebrow">NAJDUŽE MOGUĆE REČI ({game.maxLength} SLOVA)</p>
          <ol>
            {game.bestWords.map((best) => (
              <li key={best}><span>{best.toUpperCase()}</span></li>
            ))}
          </ol>
        </div>

        <p className="redje-next">Nova slova stižu sutra.</p>
        <Link to="/rang-lista?period=day&game=najduza-rec" className="text-link">
          Pogledaj današnju rang listu <span aria-hidden="true">↗</span>
        </Link>
      </div>
    )
  }

  // ----- Igra u toku -----
  const used = getUsedFlags(word, game.letters)
  const secondsLeft = Math.ceil(remainingMs / 1000)

  return (
    <div className="redje-card">
      <div className="redje-timer" aria-hidden="true">
        <span style={{ width: `${(remainingMs / timeLimitMs) * 100}%` }} data-low={secondsLeft <= 15 ? true : undefined} />
      </div>
      <p className="redje-seconds">{secondsLeft} s</p>

      <div className="letter-tiles">
        {game.letters.map((letter, i) => (
          <button
            type="button"
            key={i}
            className="letter-tile"
            data-used={used[i] ? true : undefined}
            disabled={used[i] || isBusy}
            onClick={() => handleChange(word + letter)}
          >
            {letter.toUpperCase()}
          </button>
        ))}
      </div>

      <form className="redje-form" onSubmit={handleSubmit}>
        <input
          autoFocus
          autoComplete="off"
          aria-label="Tvoja reč"
          placeholder="Složi reč…"
          className="longest-word-input"
          value={word.toUpperCase()}
          onChange={(event) => handleChange(event.target.value)}
          disabled={isBusy}
        />
        <button type="submit" className="retro-button" disabled={isBusy || word.length < 3}>
          Predaj <span aria-hidden="true">↗</span>
        </button>
      </form>

      <div className="target-operators">
        <button type="button" className="word-key" data-wide onClick={() => setWord(word.slice(0, -1))}>
          ⌫ Obriši slovo
        </button>
        <button type="button" className="word-key" data-wide onClick={() => setWord('')}>
          Obriši sve
        </button>
      </div>

      <p className="target-preview">{word.length > 0 && `${word.length} slova`}</p>
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  )
}

export default LongestWordGame
