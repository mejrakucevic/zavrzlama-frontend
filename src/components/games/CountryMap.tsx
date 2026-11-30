import { geoEqualEarth, geoPath } from 'd3-geo'
import type { Feature, Geometry } from 'geojson'
import { useEffect, useMemo, useState } from 'react'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import type { CountryGuess, CountryInfo } from '../../services/api'

const WIDTH = 800
const HEIGHT = 420
const ANTARCTICA = '010' // ne crtamo: zauzima mnogo mesta, a nije u igri

type CountryFeature = Feature<Geometry, { name: string }>

// Projekcija Equal Earth: ceo svet na ravnoj slici, sa tačnim odnosom veličina država
// (za razliku od Merkatora, gde su Rusija i Grenland "naduvani").
// "Oblast" kaže šta mora da stane na sliku: ceo svet, ili samo deo oko pokušaja.
// area = null znači ceo svet ("Sphere" = cela lopta, uključujući i najširi deo kod ekvatora)
function createProjection(area: [number, number][] | null) {
  return geoEqualEarth().fitExtent(
    [
      [8, 8],
      [WIDTH - 8, HEIGHT - 8],
    ],
    area ? { type: 'MultiPoint', coordinates: area } : { type: 'Sphere' },
  )
}

// Oblast oko pokušanih država, sa marginom od 12° da bi se video i okolni prostor
function areaAround(points: CountryInfo[]): [number, number][] {
  const margin = 12
  return points.flatMap((p) => [
    [Math.max(-180, p.lon - margin), Math.min(85, p.lat + margin)],
    [Math.min(180, p.lon + margin), Math.max(-60, p.lat - margin)],
  ])
}

// Blizina 0–100 % → boja od "hladne" plave do "tople" koralne
function proximityColor(proximity: number) {
  return `color-mix(in srgb, #dc6048 ${proximity}%, #9cb6d1)`
}

interface CountryMapProps {
  countries: CountryInfo[]
  guesses: CountryGuess[]
  answer?: string // poznato samo kad je igra gotova
}

function CountryMap({ countries, guesses, answer }: CountryMapProps) {
  const [shapes, setShapes] = useState<CountryFeature[] | null>(null)
  const [isZoomed, setIsZoomed] = useState(false)

  // Granice država (~750 KB) učitavamo tek kad je mapa potrebna, kao poseban fajl.
  // Zato import() unutar funkcije: Vite od toga pravi odvojen deo koda (code splitting).
  useEffect(() => {
    let isCancelled = false

    import('world-atlas/countries-50m.json').then((module) => {
      const topology = module.default as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>
      const collection = feature(topology, topology.objects.countries)
      const withoutAntarctica = (collection.features as CountryFeature[]).filter((f) => f.id !== ANTARCTICA)
      if (!isCancelled) setShapes(withoutAntarctica)
    })

    return () => {
      isCancelled = true
    }
  }, [])

  // ISO kod → podaci o državi u igri (i obrnuto, ime → podaci)
  const byIso = useMemo(() => new Map(countries.map((country) => [country.iso, country])), [countries])
  const byName = useMemo(() => new Map(countries.map((country) => [country.name, country])), [countries])

  const guessed = guesses
    .map((guess) => byName.get(guess.country))
    .filter((country): country is CountryInfo => Boolean(country))
  const answerCountry = answer ? byName.get(answer) : undefined

  // Uvećanje: prikaži samo oblast oko pokušaja (i tražene države na kraju igre)
  const zoomPoints = answerCountry ? [...guessed, answerCountry] : guessed
  const canZoom = zoomPoints.length > 0
  // Projekcija se računa za delić milisekunde, pa je pravimo pri svakom crtanju
  const projection = createProjection(isZoomed && canZoom ? areaAround(zoomPoints) : null)
  const pathGenerator = geoPath(projection)

  // Koju boju dobija koja država
  const fills = new Map<string, string>()
  for (const guess of guesses) {
    const iso = byName.get(guess.country)?.iso
    if (iso) fills.set(iso, guess.direction === null ? '#7fa874' : proximityColor(guess.proximity))
  }

  if (!shapes) return <div className="country-map country-map-loading">Učitavamo mapu…</div>

  return (
    <div className="country-map-wrap">
      <svg className="country-map" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Mapa sveta sa obojenim pokušajima">
        <rect width={WIDTH} height={HEIGHT} className="country-map-sea" />

        {shapes.map((shape, index) => {
          const iso = String(shape.id ?? '')
          const inGame = byIso.get(iso)
          const d = pathGenerator(shape)
          if (!d) return null

          return (
            <path
              key={`${iso}-${index}`}
              d={d}
              className="country-shape"
              data-in-game={inGame ? true : undefined}
              data-answer={iso === answerCountry?.iso ? true : undefined}
              style={fills.has(iso) ? { fill: fills.get(iso) } : undefined}
            >
              {/* title = oblačić sa imenom kad se pređe mišem */}
              {inGame && <title>{inGame.name}</title>}
            </path>
          )
        })}

        {/* Na mapi sveta su mnoge države sitne, pa pokušane označavamo i tačkom sa imenom */}
        {guessed.map((country) => {
          const point = projection([country.lon, country.lat])
          if (!point) return null
          return (
            <g key={country.iso} className="country-marker">
              <circle cx={point[0]} cy={point[1]} r={3.5} />
              <text x={point[0] + 6} y={point[1] + 4}>{country.name}</text>
            </g>
          )
        })}
      </svg>

      {canZoom && (
        <button type="button" className="country-zoom" onClick={() => setIsZoomed(!isZoomed)}>
          {isZoomed ? 'Ceo svet' : 'Uvećaj oko pokušaja'}
        </button>
      )}
    </div>
  )
}

export default CountryMap
