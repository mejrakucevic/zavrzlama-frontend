import axios from 'axios'
import type { LetterStatus } from '../components/games/wordLogic'

const api = axios.create({
  baseURL: '/api',
  timeout: 5000,
})

export async function checkServerHealth(signal: AbortSignal): Promise<void> {
  const { data } = await api.get<{ status?: string; service?: string }>('/health', { signal })

  if (data?.status !== 'ok' || data?.service !== 'zavrzlama-backend') {
    throw new Error('Neočekivan odgovor servera.')
  }
}

// ----- Nalozi (autentifikacija) -----
// Token je u httpOnly kolačiću: pregledač ga sam šalje, mi ga nikad ne diramo.

export interface User {
  id: string
  username: string
  email: string
  role: 'user' | 'admin'
  createdAt: string
}

export interface RegisterData {
  username: string
  email: string
  password: string
}

export async function registerUser(input: RegisterData): Promise<User> {
  const { data } = await api.post<{ user: User }>('/auth/register', input)
  return data.user
}

export async function loginUser(email: string, password: string): Promise<User> {
  const { data } = await api.post<{ user: User }>('/auth/login', { email, password })
  return data.user
}

export async function logoutUser(): Promise<void> {
  await api.post('/auth/logout')
}

// Vrati prijavljenog korisnika, ili null ako niko nije prijavljen
export async function getCurrentUser(): Promise<User | null> {
  try {
    const { data } = await api.get<{ user: User }>('/auth/me')
    return data.user
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) return null
    throw error
  }
}

// ----- Rang lista -----

export type LeaderboardPeriod = 'day' | 'week' | 'all'

export interface LeaderboardEntry {
  rank: number
  userId: string
  username: string
  totalScore: number
  gamesPlayed: number
}

export interface Leaderboard {
  period: LeaderboardPeriod
  game: string
  entries: LeaderboardEntry[]
  // Mesto prijavljenog korisnika; null ako nije prijavljen ili nema rezultata u tom periodu
  me: { rank: number; totalScore: number; gamesPlayed: number } | null
}

export async function getLeaderboard(period: LeaderboardPeriod, game: string, signal?: AbortSignal) {
  const { data } = await api.get<Leaderboard>('/leaderboard', { params: { period, game }, signal })
  return data
}

// ----- Igra REĐE! -----

export interface RedjeAnswer {
  prompt: string
  input: string
  matched: string | null // prepoznat tačan odgovor, null = netačno
  points: number
  share: number | null // udeo igrača sa istim odgovorom (0–1)
  timedOut: boolean
}

export interface RedjeGameState {
  status: 'playing' | 'finished'
  score: number
  answers: RedjeAnswer[]
  current: { index: number; prompt: string; remainingMs: number } | null
}

export interface RedjeToday {
  date: string
  questionCount: number
  timeLimitMs: number
  game: RedjeGameState
}

export interface RedjeResult extends Omit<RedjeAnswer, 'prompt'> {
  topAnswers: { text: string; share: number }[]
}

export async function getRedjeToday(signal?: AbortSignal): Promise<RedjeToday> {
  const { data } = await api.get<RedjeToday>('/games/redje/today', { signal })
  return data
}

// Otvori sledeće pitanje (server pokreće tajmer)
export async function startNextRedjeQuestion(): Promise<RedjeGameState> {
  const { data } = await api.post<{ game: RedjeGameState }>('/games/redje/next')
  return data.game
}

export async function submitRedjeAnswer(answer: string) {
  const { data } = await api.post<{ result: RedjeResult; game: RedjeGameState }>('/games/redje/answer', { answer })
  return data
}

// ----- Igra Ciljni broj -----

export type TargetGameState =
  | { status: 'not-started' }
  | { status: 'playing'; numbers: number[]; target: number; remainingMs: number }
  | {
      status: 'finished'
      numbers: number[]
      target: number
      expression: string
      result: number | null
      difference: number | null
      timedOut: boolean
      score: number
      solution: string
    }

export async function getTargetToday(signal?: AbortSignal) {
  const { data } = await api.get<{ date: string; timeLimitMs: number; game: TargetGameState }>(
    '/games/ciljni-broj/today',
    { signal },
  )
  return data
}

export async function startTargetGame(): Promise<TargetGameState> {
  const { data } = await api.post<{ game: TargetGameState }>('/games/ciljni-broj/start')
  return data.game
}

export async function submitTargetExpression(expression: string): Promise<TargetGameState> {
  const { data } = await api.post<{ game: TargetGameState }>('/games/ciljni-broj/submit', { expression })
  return data.game
}

// ----- Igra Pogodi državu -----

export type CompassDirection = 'S' | 'SI' | 'I' | 'JI' | 'J' | 'JZ' | 'Z' | 'SZ'

export interface CountryGuess {
  country: string
  distanceKm: number
  direction: CompassDirection | null // null = pogodak
  proximity: number // 0–100
}

export interface CountryGameState {
  guesses: CountryGuess[]
  status: 'playing' | 'won' | 'lost'
  score: number
  answer?: string // tek kad je igra gotova
  capital?: string
}

export interface CountryInfo {
  name: string
  iso: string // ISO 3166-1 brojčani kod, npr. "688" za Srbiju
  capital: string
  lat: number
  lon: number
}

export async function getCountries(signal?: AbortSignal): Promise<CountryInfo[]> {
  const { data } = await api.get<{ countries: CountryInfo[] }>('/games/pogodi-drzavu/countries', { signal })
  return data.countries
}

export async function getCountryToday(signal?: AbortSignal) {
  const { data } = await api.get<{ date: string; maxAttempts: number; game: CountryGameState }>(
    '/games/pogodi-drzavu/today',
    { signal },
  )
  return data
}

export async function submitCountryGuess(country: string): Promise<CountryGameState> {
  const { data } = await api.post<{ game: CountryGameState }>('/games/pogodi-drzavu/guess', { country })
  return data.game
}

// ----- Igra Najduža reč -----

export type LongestWordState =
  | { status: 'not-started' }
  | { status: 'playing'; letters: string[]; remainingMs: number }
  | {
      status: 'finished'
      letters: string[]
      word: string
      timedOut: boolean
      score: number
      maxLength: number
      bestWords: string[]
    }

export async function getLongestWordToday(signal?: AbortSignal) {
  const { data } = await api.get<{ date: string; timeLimitMs: number; game: LongestWordState }>(
    '/games/najduza-rec/today',
    { signal },
  )
  return data
}

export async function startLongestWordGame(): Promise<LongestWordState> {
  const { data } = await api.post<{ game: LongestWordState }>('/games/najduza-rec/start')
  return data.game
}

export async function submitLongestWord(word: string): Promise<LongestWordState> {
  const { data } = await api.post<{ game: LongestWordState }>('/games/najduza-rec/submit', { word })
  return data.game
}

// ----- Igra "Pogodi reč" -----

// Stanje današnje partije, onako kako ga čuva server
export interface WordGameState {
  guesses: { word: string; statuses: LetterStatus[] }[]
  status: 'playing' | 'won' | 'lost'
  score: number
  answer?: string // server ga šalje samo kad je igra gotova
}

export interface WordGameToday {
  date: string // npr. "2026-11-18"
  wordLength: number
  maxAttempts: number
  game: WordGameState
}

export async function getWordGameToday(signal?: AbortSignal): Promise<WordGameToday> {
  const { data } = await api.get<WordGameToday>('/games/word/today', { signal })
  return data
}

// Server sam broji pokušaje, pa šaljemo samo reč
export async function submitWordGuess(guess: string): Promise<WordGameState> {
  const { data } = await api.post<{ game: WordGameState }>('/games/word/guess', { guess })
  return data.game
}

// Izvuci poruku o grešci koju je poslao server (npr. "Ova reč nije u rečniku.")
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ message?: string }>(error) && error.response?.data?.message) {
    return error.response.data.message
  }
  return 'Server trenutno nije dostupan. Pokušaj ponovo.'
}
