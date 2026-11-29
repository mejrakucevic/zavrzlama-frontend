import { Route, Routes } from 'react-router'
import MainLayout from './layouts/MainLayout'
import CountryGamePage from './pages/CountryGamePage'
import GamesPage from './pages/GamesPage'
import HomePage from './pages/HomePage'
import LeaderboardPage from './pages/LeaderboardPage'
import LoginPage from './pages/LoginPage'
import LongestWordPage from './pages/LongestWordPage'
import NotFoundPage from './pages/NotFoundPage'
import RedjeGamePage from './pages/RedjeGamePage'
import RegisterPage from './pages/RegisterPage'
import TargetGamePage from './pages/TargetGamePage'
import WordGamePage from './pages/WordGamePage'

function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="games" element={<GamesPage />} />
        <Route path="games/pogodi-rec" element={<WordGamePage />} />
        <Route path="games/redje" element={<RedjeGamePage />} />
        <Route path="games/ciljni-broj" element={<TargetGamePage />} />
        <Route path="games/najduza-rec" element={<LongestWordPage />} />
        <Route path="games/pogodi-drzavu" element={<CountryGamePage />} />
        <Route path="rang-lista" element={<LeaderboardPage />} />
        <Route path="prijava" element={<LoginPage />} />
        <Route path="registracija" element={<RegisterPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export default App
