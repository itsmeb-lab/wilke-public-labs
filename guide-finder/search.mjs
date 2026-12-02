const filler = new Set(['a', 'about', 'an', 'and', 'are', 'at', 'being', 'can', 'do', 'for', 'from', 'get', 'how', 'i', 'in', 'into', 'is', 'it', 'me', 'my', 'near', 'nearby', 'need', 'of', 'old', 'rules', 'the', 'there', 'this', 'to', 'use', 'want', 'what', 'where', 'who', 'with', 'you']);
// Function words only: keep negation, quantities and same/other qualifiers searchable.
// Keep "los" because it is also part of named routes such as Los Angeles.
const spanishFiller = new Set(['al', 'como', 'con', 'de', 'del', 'donde', 'el', 'en', 'es', 'hay', 'la', 'las', 'mi', 'mis', 'para', 'podemos', 'podria', 'podrian', 'por', 'puede', 'pueden', 'puedes', 'puedo', 'que', 'quiero', 'su', 'sus', 'tu', 'tus', 'un', 'una', 'unas', 'unos', 'y', 'yo']);
// Do not treat English/location wording such as "in LA" as Spanish articles.
// These cues cover the Spanish questions supported by the existing catalog aliases.
const spanishCues = new Set(['biblioteca', 'conservar', 'devolver', 'devolucion', 'donacion', 'donar', 'donde', 'pedir', 'podemos', 'podria', 'podrian', 'prestado', 'prestamo', 'puede', 'pueden', 'puedes', 'puedo', 'quiero', 'renovacion', 'renovar', 'reserva', 'reservar']);
const aliases = new Map(Object.entries({
  eyeglasses: 'glasses',
  eyeglass: 'glasses',
  cases: 'case',
  aids: 'aid',
  spectacles: 'glasses',
  lenses: 'lens',
  frames: 'frame',
  sofas: 'couch',
  sofa: 'couch',
  couches: 'couch',
  mattresses: 'mattress',
  carpeting: 'carpet',
  seeds: 'seed',
  tools: 'tool',
  bags: 'bag',
  cafes: 'cafe',
  cards: 'card',
  reservations: 'reservation',
  booking: 'reservation',
  bookings: 'reservation',
  documents: 'document',
  towels: 'towel',
  scanners: 'scan',
  scanning: 'scan',
  dropoff: 'drop',
  bulk: 'bulky',
  donations: 'donate',
  donation: 'donate',
  papers: 'document',
  paper: 'document',
  paperwork: 'document',
  shredded: 'shred',
  shredding: 'shred',
  takes: 'take',
  tapes: 'tape',
  puntos: 'punto',
  bibliotecas: 'biblioteca',
  prestamos: 'prestamo',
  renovaciones: 'renovacion',
  // "Same/current" must match the renewal qualifier, not disappear like an article.
  mismo: 'current',
  misma: 'current',
  actual: 'current',
}));

function words(text, spanish = false) {
  // Keep uppercase location-like words after "en", wherever that phrase appears.
  // A determiner directly before a library/branch noun is ordinary Spanish grammar.
  const locationAbbreviations = new Set(spanish
    ? [...text.matchAll(/\b[Ee][Nn]\s+([A-Z]{2})\b/gu)]
      .filter((match) => !(/^(?:EL|LA|MI|SU|TU|UN)$/u.test(match[1])
        && /^\s+(?:bibliotecas?|sucursal(?:es)?)\b/iu.test(text.slice(match.index + match[0].length))))
      .map((match) => match[1].toLowerCase())
    : []);
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/\bwi[\s\p{Pd}]+fi\b/gu, 'wifi')
    .replace(/\b(\d+)\s*[xx]\s*(\d+)\b/g, '$1x$2')
    .replace(/\bget\s+into\b/g, 'enter')
    .replace(/\bal\s+menos\b/g, 'at least')
    .replace(/'s\b|'s\b/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word && (locationAbbreviations.has(word)
      || (!filler.has(word) && !(spanish && spanishFiller.has(word)))))
    .map((word) => aliases.get(word) ?? word);
}

const tokens = (text, spanish = false) => new Set(words(text, spanish));

export function buildSearchIndex(guides) {
  return guides.map((guide) => ({
    ...guide,
    tasks: guide.tasks.map((task) => ({
      ...task,
      intent: tokens([task.label, ...task.aliases].join(' ')),
      context: tokens(guide.title),
      routes: task.routes.map((route) => ({ ...route, terms: tokens(route.name + ' ' + route.area) })),
    })),
  }));
}

export function searchGuides(index, { query = '', region = '', limit = 8 } = {}) {
  const boundedQuery = query.slice(0, 120);
  const queryTokens = [...tokens(boundedQuery)];
  const needle = queryTokens.some((word) => spanishCues.has(word))
    ? [...tokens(boundedQuery, true)] : queryTokens;
  const results = [];
  if (!needle.length && !region) return results;

  for (const guide of index) {
    for (const task of guide.tasks) {
      const routes = [];
      let score = 0;
      for (const route of task.routes) {
        if (region && route.region !== region) continue;
        const weights = needle.map((word) => task.intent.has(word) ? 8 : route.terms.has(word) ? 3 : task.context.has(word) ? 2 : 0);
        if (weights.includes(0)) continue;
        const total = weights.reduce((sum, weight) => sum + weight, 0);
        routes.push(route);
        score = Math.max(score, total);
      }
      if (routes.length) results.push({ slug: guide.slug, title: guide.title, id: task.id, label: task.label, score, routes });
    }
  }
  return results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title) || a.label.localeCompare(b.label)).slice(0, limit);
}

