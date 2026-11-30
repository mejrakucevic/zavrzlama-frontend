import { Link } from 'react-router'
import LoginPrompt from '../components/LoginPrompt'
import CountryGame from '../components/games/CountryGame'
import { useAuth } from '../hooks/useAuth'

function CountryGamePage() {
  const { user, isLoading } = useAuth()

  return (
    <section className="redje-page" aria-labelledby="country-title">
      <Link to="/games" className="text-link">← Nazad na igre</Link>
      <header className="word-game-header">
        <p className="eyebrow">CEO SVET / ŠEST POKUŠAJA</p>
        <h1 id="country-title">Pogodi državu</h1>
        <p>Pronađi skrivenu državu bilo gde na svetu. Posle svakog pokušaja dobijaš udaljenost, smer i blizinu.</p>
      </header>

      {isLoading && <p className="redje-message">Učitavamo…</p>}
      {!isLoading && !user && <LoginPrompt />}
      {!isLoading && user && <CountryGame key={user.id} />}

      <p className="word-game-note">
        U igri su sve članice UN, Vatikan i Palestina. Udaljenost i smer se mere između središta država, po površini Zemlje.
        <br />
        Poeni: pogodak iz 1. pokušaja 100, iz 2. 80, iz 3. 60, iz 4. 40, iz 5. 30, iz 6. 20.
      </p>
    </section>
  )
}

export default CountryGamePage
