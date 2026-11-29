export interface Game {
  id: string
  title: string
  description: string
  category: string
  tone: 'yellow' | 'coral' | 'blue' | 'green' | 'lilac'
  mark: string
  previewPath?: string
}

export const games: Game[] = [
  {
    id: 'redje',
    previewPath: '/games/redje',
    category: 'Retki odgovori',
    tone: 'lilac',
    mark: '1%',
    title: 'REĐE!',
    description: 'Pet pitanja, 20 sekundi po pitanju. Što ređi tačan odgovor, to više poena.',
  },
  {
    id: 'ciljni-broj',
    previewPath: '/games/ciljni-broj',
    category: 'Malo matematike',
    tone: 'blue',
    mark: '= ?',
    title: 'Ciljni broj',
    description: 'Od šest brojeva i četiri računske operacije stigni što bliže ciljnom broju.',
  },
  {
    id: 'longest-word',
    previewPath: '/games/najduza-rec',
    category: 'Složi slova',
    tone: 'coral',
    mark: 'A…',
    title: 'Najduža reč',
    description: 'Od 12 ponuđenih slova sastavi najdužu važeću reč na srpskom.',
  },
  {
    id: 'globe',
    previewPath: '/games/pogodi-drzavu',
    category: 'Malo geografije',
    tone: 'green',
    mark: '◎',
    title: 'Pogodi državu',
    description: 'Pronađi skrivenu državu bilo gde na svetu pomoću udaljenosti, smera i blizine.',
  },
  {
    id: 'word',
    previewPath: '/games/pogodi-rec',
    category: 'Za ljubitelje reči',
    tone: 'yellow',
    mark: 'Aa',
    title: 'Pogodi reč',
    description: 'Pogodi skrivenu reč od pet slova u najviše šest pokušaja.',
  },
]
