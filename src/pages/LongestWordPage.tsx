import { Link } from 'react-router'
import LoginPrompt from '../components/LoginPrompt'
import LongestWordGame from '../components/games/LongestWordGame'
import { useAuth } from '../hooks/useAuth'

function LongestWordPage() {
  const { user, isLoading } = useAuth()

  return (
    <section className="redje-page" aria-labelledby="longest-title">
      <Link to="/games" className="text-link">← Nazad na igre</Link>
      <header className="word-game-header">
        <p className="eyebrow">DVANAEST SLOVA / 90 SEKUNDI</p>
        <h1 id="longest-title">Najduža reč</h1>
        <p>Složi najdužu reč od ponuđenih slova. Svako slovo važi onoliko puta koliko ga ima.</p>
      </header>

      {isLoading && <p className="redje-message">Učitavamo…</p>}
      {!isLoading && !user && <LoginPrompt />}
      {!isLoading && user && <LongestWordGame key={user.id} />}

      <p className="word-game-note">Rečnik: srpski Hunspell rečnik (M. Smiljanić), licenca LGPL/MPL/GPL.</p>
    </section>
  )
}

export default LongestWordPage
