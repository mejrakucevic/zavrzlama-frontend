import { Link } from 'react-router'
import LoginPrompt from '../components/LoginPrompt'
import TargetGame from '../components/games/TargetGame'
import { useAuth } from '../hooks/useAuth'

function TargetGamePage() {
  const { user, isLoading } = useAuth()

  return (
    <section className="redje-page" aria-labelledby="target-title">
      <Link to="/games" className="text-link">← Nazad na igre</Link>
      <header className="word-game-header">
        <p className="eyebrow">ŠEST BROJEVA / DVA MINUTA</p>
        <h1 id="target-title">Ciljni broj</h1>
        <p>Sabiraj, oduzimaj, množi i deli. Ko stigne najbliže cilju?</p>
      </header>

      {isLoading && <p className="redje-message">Učitavamo…</p>}
      {!isLoading && !user && <LoginPrompt />}
      {!isLoading && user && <TargetGame key={user.id} />}
    </section>
  )
}

export default TargetGamePage
