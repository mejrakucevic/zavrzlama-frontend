import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import {
  getCountries,
  getCountryToday,
  getErrorMessage,
  submitCountryGuess,
  type CompassDirection,
  type CountryGameState,
  type CountryInfo,
} from '../../services/api'
import CountryMap from './CountryMap'

// Smer → strelica i ime za čitače ekrana
const DIRECTIONS: Record<CompassDirection, { arrow: string; label: string }> = {
  S: { arrow: '↑', label: 'sever' },
  SI: { arrow: '↗', label: 'severoistok' },
  I: { arrow: '→', label: 'istok' },
  JI: { arrow: '↘', label: 'jugoistok' },
  J: { arrow: '↓', label: 'jug' },
  JZ: { arrow: '↙', label: 'jugozapad' },
  Z: { arrow: '←', label: 'zapad' },
  SZ: { arrow: '↖', label: 'severozapad' },
}

function CountryGame() {
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [countries, setCountries] = useState<CountryInfo[]>([])
  const [maxAttempts, setMaxAttempts] = useState(6)
  const [game, setGame] = useState<CountryGameState>({ guesses: [], status: 'playing', score: 0 })
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)

  // Spisak država i današnja igra se učitavaju istovremeno (Promise.all)
  useEffect(() => {
    const controller = new AbortController()

    Promise.all([getCountries(controller.signal), getCountryToday(controller.signal)])
      .then(([list, today]) => {
        setCountries(list)
        setMaxAttempts(today.maxAttempts)
        setGame(today.game)
        setLoadState('ready')
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadState('error')
      })

    return () => controller.abort()
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!input.trim()) return

    setIsBusy(true)
    setError('')
    try {
      setGame(await submitCountryGuess(input))
      setInput('')
    } catch (submitError) {
      setError(getErrorMessage(submitError)) // npr. "već pokušana" ili "nije na spisku"
    } finally {
      setIsBusy(false)
    }
  }

  if (loadState === 'loading') return <p className="redje-message">Učitavamo današnju državu…</p>
  if (loadState === 'error') return <p className="redje-message">Server trenutno nije dostupan. Osveži stranicu malo kasnije.</p>

  const isOver = game.status !== 'playing'
  const tried = new Set(game.guesses.map((guess) => guess.country))

  return (
    <div className="redje-card">
      <CountryMap countries={countries} guesses={game.guesses} answer={game.answer} />
      <p className="country-legend">
        <span className="country-legend-scale" aria-hidden="true" /> daleko → blizu
      </p>

      <table className="country-guesses">
        <thead>
          <tr>
            <th scope="col">Država</th>
            <th scope="col">Udaljenost</th>
            <th scope="col">Smer</th>
            <th scope="col">Blizina</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: maxAttempts }, (_, i) => {
            const guess = game.guesses[i]
            if (!guess) {
              return (
                <tr key={i} className="country-empty">
                  <td colSpan={4}>{i + 1}. pokušaj</td>
                </tr>
              )
            }
            const direction = guess.direction ? DIRECTIONS[guess.direction] : null
            return (
              <tr key={i} data-correct={guess.direction === null ? true : undefined}>
                <td>{guess.country}</td>
                <td>{guess.distanceKm.toLocaleString('sr-Latn')} km</td>
                <td className="country-arrow">
                  {direction ? <span aria-label={direction.label} title={direction.label}>{direction.arrow}</span> : '🎉'}
                </td>
                <td>
                  <span className="country-proximity">
                    <span style={{ width: `${guess.proximity}%` }} />
                  </span>
                  {guess.proximity}%
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {!isOver && (
        <form className="redje-form" onSubmit={handleSubmit}>
          {/* datalist = predlozi dok se kuca, bez ikakve biblioteke */}
          <input
            list="country-options"
            autoComplete="off"
            aria-label="Država"
            placeholder="Upiši evropsku državu…"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            disabled={isBusy}
          />
          <datalist id="country-options">
            {countries
              .filter((country) => !tried.has(country.name))
              .map((country) => (
                <option key={country.name} value={country.name} />
              ))}
          </datalist>
          <button type="submit" className="retro-button" disabled={isBusy || !input.trim()}>
            Pogodi <span aria-hidden="true">↗</span>
          </button>
        </form>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}

      {game.status === 'won' && (
        <p className="redje-verdict" data-kind="hit">
          Bravo! <strong>{game.answer}</strong> (glavni grad: {game.capital}) iz {game.guesses.length}. pokušaja.
          <span className="redje-points">+{game.score}</span>
        </p>
      )}
      {game.status === 'lost' && (
        <p className="redje-verdict" data-kind="miss">
          Tražena država je bila <strong>{game.answer}</strong> (glavni grad: {game.capital}). 0 poena.
        </p>
      )}
      {isOver && (
        <>
          <p className="redje-next">Nova država stiže sutra.</p>
          <Link to="/rang-lista?period=day&game=pogodi-drzavu" className="text-link">
            Pogledaj današnju rang listu <span aria-hidden="true">↗</span>
          </Link>
        </>
      )}
    </div>
  )
}

export default CountryGame
