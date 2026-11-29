import { geoAzimuthalEqualArea, geoPath } from 'd3-geo'
import type { Feature, Geometry } from 'geojson'
import { useEffect, useMemo, useState } from 'react'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import type { CountryGuess, CountryInfo } from '../../services/api'

const WIDTH = 600
const HEIGHT = 480

type CountryFeature = Feature<Geometry, { name: string }>

// Projekcija: kako lopta (Zemlja) postaje ravna slika.
// Azimutalna projekcija jednakih površina, centrirana na Evropu: države zadržavaju
// pravu veličinu jedna u odnosu na drugu (za razliku od Merkatora, gde je sever "naduvan").
const projection = geoAzimuthalEqualArea()
  .rotate([-15, -52]) // centar mape: 15° istočno, 52° severno
  .clipAngle(60) // ne crtaj ništa dalje od 60° od centra (ostatak sveta)
  .fitExtent(
    [
      [10, 10],
      [WIDTH - 10, HEIGHT - 10],
    ],
    // Oblast koja treba da stane na mapu: od Islanda i Portugala do Kipra i Moskve
    {
      type: 'MultiPoint',
      coordinates: [
        [-24, 64],
        [-10, 36],
        [14, 33],
        [34, 33],
        [40, 58],
        [25, 71],
      ],
    },
  )
const pathGenerator = geoPath(projection)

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

  // Granice država (~750 KB) učitavamo tek kad je mapa potrebna, kao poseban fajl.
  // Zato import() unutar funkcije: Vite od toga pravi odvojen deo koda (code splitting).
  useEffect(() => {
    let isCancelled = false

    import('world-atlas/countries-50m.json').then((module) => {
      const topology = module.default as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>
      const collection = feature(topology, topology.objects.countries)
      if (!isCancelled) setShapes(collection.features as CountryFeature[])
    })

    return () => {
      isCancelled = true
    }
  }, [])

  // ISO kod → podaci o državi u igri (i obrnuto, ime → ISO)
  const byIso = useMemo(() => new Map(countries.map((country) => [country.iso, country])), [countries])
  const byName = useMemo(() => new Map(countries.map((country) => [country.name, country])), [countries])

  // Koju boju dobija koja država
  const fills = new Map<string, string>()
  for (const guess of guesses) {
    const iso = byName.get(guess.country)?.iso
    if (iso) fills.set(iso, guess.direction === null ? '#7fa874' : proximityColor(guess.proximity))
  }
  const answerIso = answer ? byName.get(answer)?.iso : undefined

  if (!shapes) return <div className="country-map country-map-loading">Učitavamo mapu…</div>

  // Male države (Monako, Vatikan...) se na mapi jedva vide, pa pokušane označavamo i tačkom
  const markers = guesses
    .map((guess) => byName.get(guess.country))
    .filter((country): country is CountryInfo => Boolean(country))
    .map((country) => ({ country, point: projection([country.lon, country.lat]) }))

  return (
    <svg className="country-map" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Mapa Evrope sa obojenim pokušajima">
      <rect width={WIDTH} height={HEIGHT} className="country-map-sea" />

      {shapes.map((shape, index) => {
        const iso = String(shape.id ?? '')
        const inGame = byIso.get(iso)
        const d = pathGenerator(shape)
        if (!d) return null

        return (
          <path
            key={iso || index}
            d={d}
            className="country-shape"
            data-in-game={inGame ? true : undefined}
            data-answer={iso === answerIso ? true : undefined}
            style={fills.has(iso) ? { fill: fills.get(iso) } : undefined}
          >
            {/* title = oblačić sa imenom kad se pređe mišem */}
            {inGame && <title>{inGame.name}</title>}
          </path>
        )
      })}

      {markers.map(({ country, point }) =>
        point ? (
          <g key={country.name} className="country-marker">
            <circle cx={point[0]} cy={point[1]} r={3.5} />
            <text x={point[0] + 6} y={point[1] + 4}>{country.name}</text>
          </g>
        ) : null,
      )}
    </svg>
  )
}

export default CountryMap
