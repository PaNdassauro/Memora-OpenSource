import type { ClusterMarker } from '@/hooks/useGeoClusters'

export interface CountryInfo {
  name: string
  isoCode: string | null
  count: number
  center: [number, number]
}

export interface MapStats {
  totalWithLocation: number
  totalCountries: number
  totalCities: number
  countries: CountryInfo[]
}

const countryIsoCodes = new Map<string, string>([
  // ── Americas ──
  ['Argentina', 'ar'], ['Bahamas', 'bs'], ['Barbados', 'bb'], ['Belize', 'bz'],
  ['Bolivia', 'bo'], ['Brazil', 'br'], ['Canada', 'ca'], ['Chile', 'cl'],
  ['Colombia', 'co'], ['Costa Rica', 'cr'], ['Cuba', 'cu'], ['Dominica', 'dm'],
  ['Dominican Republic', 'do'], ['Ecuador', 'ec'], ['El Salvador', 'sv'],
  ['Grenada', 'gd'], ['Guatemala', 'gt'], ['Guyana', 'gy'], ['Haiti', 'ht'],
  ['Honduras', 'hn'], ['Jamaica', 'jm'], ['Mexico', 'mx'], ['Nicaragua', 'ni'],
  ['Panama', 'pa'], ['Paraguay', 'py'], ['Peru', 'pe'], ['Suriname', 'sr'],
  ['Trinidad and Tobago', 'tt'], ['United States of America', 'us'],
  ['United States', 'us'], ['Uruguay', 'uy'], ['Venezuela', 've'],
  // Caribbean & territories
  ['Aruba', 'aw'], ['Bermuda', 'bm'], ['Cayman Islands', 'ky'], ['Curaçao', 'cw'],
  ['Guadeloupe', 'gp'], ['Martinique', 'mq'], ['Puerto Rico', 'pr'],
  ['Saint Kitts and Nevis', 'kn'], ['Saint Lucia', 'lc'],
  ['Saint Vincent and the Grenadines', 'vc'], ['Sint Maarten', 'sx'],
  ['Turks and Caicos Islands', 'tc'], ['US Virgin Islands', 'vi'],
  ['British Virgin Islands', 'vg'], ['Antigua and Barbuda', 'ag'],
  ['Saint Martin', 'mf'], ['Saint Barthélemy', 'bl'],
  // ── Europe ──
  ['Albania', 'al'], ['Andorra', 'ad'], ['Austria', 'at'], ['Belarus', 'by'],
  ['Belgium', 'be'], ['Bosnia and Herzegovina', 'ba'], ['Bulgaria', 'bg'],
  ['Croatia', 'hr'], ['Cyprus', 'cy'], ['Czech Republic', 'cz'], ['Czechia', 'cz'],
  ['Denmark', 'dk'], ['Estonia', 'ee'], ['Finland', 'fi'], ['France', 'fr'],
  ['Germany', 'de'], ['Greece', 'gr'], ['Hungary', 'hu'], ['Iceland', 'is'],
  ['Ireland', 'ie'], ['Italy', 'it'], ['Kosovo', 'xk'], ['Latvia', 'lv'],
  ['Liechtenstein', 'li'], ['Lithuania', 'lt'], ['Luxembourg', 'lu'],
  ['Malta', 'mt'], ['Moldova', 'md'], ['Monaco', 'mc'], ['Montenegro', 'me'],
  ['Netherlands', 'nl'], ['North Macedonia', 'mk'], ['Norway', 'no'],
  ['Poland', 'pl'], ['Portugal', 'pt'], ['Romania', 'ro'], ['Russia', 'ru'],
  ['San Marino', 'sm'], ['Serbia', 'rs'], ['Slovakia', 'sk'], ['Slovenia', 'si'],
  ['Spain', 'es'], ['Sweden', 'se'], ['Switzerland', 'ch'], ['Ukraine', 'ua'],
  ['United Kingdom', 'gb'], ['Vatican City', 'va'],
  // European territories
  ['Faroe Islands', 'fo'], ['Gibraltar', 'gi'], ['Greenland', 'gl'],
  ['Isle of Man', 'im'], ['Jersey', 'je'], ['Guernsey', 'gg'],
  // ── Asia ──
  ['Afghanistan', 'af'], ['Armenia', 'am'], ['Azerbaijan', 'az'],
  ['Bahrain', 'bh'], ['Bangladesh', 'bd'], ['Bhutan', 'bt'], ['Brunei', 'bn'],
  ['Cambodia', 'kh'], ['China', 'cn'], ['Georgia', 'ge'], ['Hong Kong', 'hk'],
  ['India', 'in'], ['Indonesia', 'id'], ['Iran', 'ir'], ['Iraq', 'iq'],
  ['Israel', 'il'], ['Japan', 'jp'], ['Jordan', 'jo'], ['Kazakhstan', 'kz'],
  ['Kuwait', 'kw'], ['Kyrgyzstan', 'kg'], ['Laos', 'la'], ['Lebanon', 'lb'],
  ['Macau', 'mo'], ['Malaysia', 'my'], ['Maldives', 'mv'], ['Mongolia', 'mn'],
  ['Myanmar', 'mm'], ['Nepal', 'np'], ['North Korea', 'kp'], ['Oman', 'om'],
  ['Pakistan', 'pk'], ['Palestine', 'ps'], ['Philippines', 'ph'], ['Qatar', 'qa'],
  ['Saudi Arabia', 'sa'], ['Singapore', 'sg'], ['South Korea', 'kr'],
  ['Sri Lanka', 'lk'], ['Syria', 'sy'], ['Taiwan', 'tw'], ['Tajikistan', 'tj'],
  ['Thailand', 'th'], ['Timor-Leste', 'tl'], ['Turkey', 'tr'], ['Türkiye', 'tr'],
  ['Turkmenistan', 'tm'], ['United Arab Emirates', 'ae'], ['Uzbekistan', 'uz'],
  ['Vietnam', 'vn'], ['Yemen', 'ye'], ['Dubai', 'ae'],
  // ── Africa ──
  ['Algeria', 'dz'], ['Angola', 'ao'], ['Benin', 'bj'], ['Botswana', 'bw'],
  ['Burkina Faso', 'bf'], ['Burundi', 'bi'], ['Cameroon', 'cm'],
  ['Cape Verde', 'cv'], ['Cabo Verde', 'cv'],
  ['Central African Republic', 'cf'], ['Chad', 'td'], ['Comoros', 'km'],
  ['Congo', 'cg'], ['Democratic Republic of the Congo', 'cd'],
  ['Djibouti', 'dj'], ['Egypt', 'eg'], ['Equatorial Guinea', 'gq'],
  ['Eritrea', 'er'], ['Eswatini', 'sz'], ['Ethiopia', 'et'], ['Gabon', 'ga'],
  ['Gambia', 'gm'], ['Ghana', 'gh'], ['Guinea', 'gn'], ['Guinea-Bissau', 'gw'],
  ['Ivory Coast', 'ci'], ["Côte d'Ivoire", 'ci'], ['Kenya', 'ke'],
  ['Lesotho', 'ls'], ['Liberia', 'lr'], ['Libya', 'ly'], ['Madagascar', 'mg'],
  ['Malawi', 'mw'], ['Mali', 'ml'], ['Mauritania', 'mr'], ['Mauritius', 'mu'],
  ['Morocco', 'ma'], ['Mozambique', 'mz'], ['Namibia', 'na'], ['Niger', 'ne'],
  ['Nigeria', 'ng'], ['Rwanda', 'rw'], ['São Tomé and Príncipe', 'st'],
  ['Senegal', 'sn'], ['Seychelles', 'sc'], ['Sierra Leone', 'sl'],
  ['Somalia', 'so'], ['South Africa', 'za'], ['South Sudan', 'ss'],
  ['Sudan', 'sd'], ['Tanzania', 'tz'], ['Togo', 'tg'], ['Tunisia', 'tn'],
  ['Uganda', 'ug'], ['Zambia', 'zm'], ['Zimbabwe', 'zw'],
  // African territories
  ['Réunion', 're'], ['Reunion', 're'], ['Mayotte', 'yt'],
  // ── Oceania ──
  ['Australia', 'au'], ['Fiji', 'fj'], ['Kiribati', 'ki'],
  ['Marshall Islands', 'mh'], ['Micronesia', 'fm'], ['Nauru', 'nr'],
  ['New Zealand', 'nz'], ['Palau', 'pw'], ['Papua New Guinea', 'pg'],
  ['Samoa', 'ws'], ['Solomon Islands', 'sb'], ['Tonga', 'to'],
  ['Tuvalu', 'tv'], ['Vanuatu', 'vu'],
  // Oceania territories
  ['French Polynesia', 'pf'], ['New Caledonia', 'nc'], ['Guam', 'gu'],
  ['Cook Islands', 'ck'], ['Tahiti', 'pf'],
  // ── Português ──
  ['Brasil', 'br'], ['Estados Unidos', 'us'], ['Estados Unidos da América', 'us'],
  ['México', 'mx'], ['Colômbia', 'co'], ['Bolívia', 'bo'], ['Equador', 'ec'],
  ['Paraguai', 'py'], ['Uruguai', 'uy'], ['Panamá', 'pa'],
  ['República Dominicana', 'do'], ['Porto Rico', 'pr'],
  ['Nicarágua', 'ni'],
  ['Trinidad e Tobago', 'tt'], ['Guiana', 'gy'],
  ['São Martinho', 'sx'],
  ['Antígua e Barbuda', 'ag'], ['São Cristóvão e Nevis', 'kn'],
  ['São Vicente e Granadinas', 'vc'], ['Santa Lúcia', 'lc'],
  ['Ilhas Cayman', 'ky'], ['Ilhas Virgens', 'vi'], ['Ilhas Turcas e Caicos', 'tc'],
  ['Espanha', 'es'], ['França', 'fr'], ['Alemanha', 'de'], ['Itália', 'it'],
  ['Reino Unido', 'gb'], ['Países Baixos', 'nl'], ['Holanda', 'nl'],
  ['Suíça', 'ch'], ['Áustria', 'at'], ['Polônia', 'pl'], ['Bélgica', 'be'],
  ['República Tcheca', 'cz'], ['Tchéquia', 'cz'],
  ['Romênia', 'ro'], ['Grécia', 'gr'], ['Croácia', 'hr'], ['Sérvia', 'rs'],
  ['Dinamarca', 'dk'], ['Suécia', 'se'], ['Noruega', 'no'], ['Finlândia', 'fi'],
  ['Rússia', 'ru'], ['Ucrânia', 'ua'], ['Irlanda', 'ie'], ['Islândia', 'is'],
  ['Hungria', 'hu'], ['Bulgária', 'bg'], ['Eslováquia', 'sk'], ['Eslovênia', 'si'],
  ['Estônia', 'ee'], ['Letônia', 'lv'], ['Lituânia', 'lt'], ['Luxemburgo', 'lu'],
  ['Albânia', 'al'], ['Macedônia do Norte', 'mk'],
  ['Bósnia e Herzegovina', 'ba'], ['Moldávia', 'md'],
  ['Mônaco', 'mc'], ['Chipre', 'cy'], ['Groenlândia', 'gl'],
  ['Japão', 'jp'], ['Coreia do Sul', 'kr'], ['Coreia do Norte', 'kp'],
  ['Índia', 'in'], ['Tailândia', 'th'], ['Vietnã', 'vn'],
  ['Indonésia', 'id'], ['Filipinas', 'ph'], ['Malásia', 'my'],
  ['Singapura', 'sg'], ['Turquia', 'tr'], ['Arábia Saudita', 'sa'],
  ['Emirados Árabes Unidos', 'ae'], ['Emirados Arabes Unidos', 'ae'],
  ['Catar', 'qa'], ['Barein', 'bh'], ['Iraque', 'iq'], ['Irã', 'ir'],
  ['Jordânia', 'jo'], ['Líbano', 'lb'], ['Palestina', 'ps'], ['Síria', 'sy'],
  ['Iêmen', 'ye'], ['Paquistão', 'pk'],
  ['Maldivas', 'mv'], ['Camboja', 'kh'],
  ['Mianmar', 'mm'], ['Mongólia', 'mn'], ['Cazaquistão', 'kz'],
  ['Afeganistão', 'af'], ['Armênia', 'am'], ['Azerbaijão', 'az'],
  ['Geórgia', 'ge'], ['Taiwan', 'tw'],
  ['Austrália', 'au'], ['Nova Zelândia', 'nz'],
  ['África do Sul', 'za'], ['Egito', 'eg'], ['Marrocos', 'ma'],
  ['Quênia', 'ke'], ['Nigéria', 'ng'], ['Gana', 'gh'], ['Etiópia', 'et'],
  ['Tanzânia', 'tz'], ['Moçambique', 'mz'],
  ['Namíbia', 'na'], ['Botsuana', 'bw'], ['Zimbábue', 'zw'], ['Zâmbia', 'zm'],
  ['Ruanda', 'rw'], ['Tunísia', 'tn'], ['Argélia', 'dz'],
  ['Líbia', 'ly'], ['Sudão', 'sd'], ['Sudão do Sul', 'ss'], ['Somália', 'so'],
  ['Camarões', 'cm'], ['Costa do Marfim', 'ci'],
  ['Maurício', 'mu'], ['Cabo Verde', 'cv'],
  ['Reunião', 're'], ['Maiote', 'yt'],
  ['Polinésia Francesa', 'pf'], ['Nova Caledônia', 'nc'],
  ['Ilhas Cook', 'ck'], ['Ilhas Marshall', 'mh'], ['Ilhas Salomão', 'sb'],
  ['Papua-Nova Guiné', 'pg'],
])

// Normalized lookup (strip accents) for fuzzy matching
const normalizedCountryIso = new Map<string, string>()
for (const [name, iso] of countryIsoCodes) {
  normalizedCountryIso.set(
    name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(),
    iso
  )
}

export function getCountryIso(name: string): string | null {
  // Try exact match first
  const exact = countryIsoCodes.get(name)
  if (exact) return exact
  // Fallback: strip accents and compare
  const normalized = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  return normalizedCountryIso.get(normalized) ?? null
}

/**
 * Derive page-level MapStats from the server-aggregated cluster rows. Group by
 * country: sum photo counts, dedupe (country, city) pairs, average lat/lng to
 * place a country marker (weighted by cluster count for accuracy).
 */
export function deriveStats(clusters: ClusterMarker[]): MapStats {
  const byCountry = new Map<string, { latSum: number; lngSum: number; weight: number; count: number }>()
  const citySet = new Set<string>()
  let totalWithLocation = 0

  for (const c of clusters) {
    totalWithLocation += c.photo_count
    const country = c.country ?? 'Unknown'
    let entry = byCountry.get(country)
    if (!entry) {
      entry = { latSum: 0, lngSum: 0, weight: 0, count: 0 }
      byCountry.set(country, entry)
    }
    entry.latSum += c.lat * c.photo_count
    entry.lngSum += c.lng * c.photo_count
    entry.weight += c.photo_count
    entry.count += c.photo_count

    if (c.country && c.city) citySet.add(`${c.country}:${c.city}`)
  }

  const countries: CountryInfo[] = Array.from(byCountry.entries())
    .map(([name, { latSum, lngSum, weight, count }]) => ({
      name,
      isoCode: getCountryIso(name),
      count,
      center: [latSum / weight, lngSum / weight] as [number, number],
    }))
    .sort((a, b) => b.count - a.count)

  return {
    totalWithLocation,
    totalCountries: countries.length,
    totalCities: citySet.size,
    countries,
  }
}
