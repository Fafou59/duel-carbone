/**
 * PROTOTYPE JETABLE : de faux joueurs et un faux Classement, sans serveur. Toujours les mêmes d'un affichage à l'autre.
 * Le Tournoi va du lundi 4 au dimanche 10 janvier 2027 ; le jour 0 est la veille du départ, le jour 8 celui du résultat.
 */
export const NOM = 'Les cousins'
export const CODE = 'K7RM4P'
export const MOI = 'Sam'
export const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'] as const
/** La date (AAAA-MM-JJ) du jour n du Tournoi. */
export const dateDuJour = (n: number) => `2027-01-${String(3 + n).padStart(2, '0')}`

const PSEUDOS = [
  'Léa', 'Paul', 'Inès', 'Hugo', 'Nadia', 'Tom', 'Mamie Jo', 'Yanis', 'Jeanne', 'Karim', 'Le grand Jacques', 'Manon', 'Lucas', 'Chloé',
  'Mehdi', 'Alice', 'Bruno', 'Zoé', 'Antoine', 'Fatou', 'Simon', 'Clara', 'Théo', 'Louise', 'Omar', 'Emma', 'Jules', 'Tata Sylvie', 'Victor',
]

/** Des pseudos de 18 à 20 caractères (20 est le maximum), avec et sans espace : le pire cas pour le podium. */
const PSEUDOS_LONGS = [
  'Marie-Charlotte 2000', 'Le grand Jacques 1er', 'xXCarboneKiller974Xx', 'Anne-Sophie et Louis', 'Mamie Jo du Finistère'.slice(0, 20), 'Jean-Christophe Duc',
  'MAXIMILIENNEDUBOURG', 'Tata Sylvie la vraie',
]
const MOI_LONG = 'Samuel-Alexandre 75'

export type PlaceVoulue = 'premier' | 'egalite' | 'podium' | 'milieu' | 'manque'
export type Medaille = 'or' | 'argent' | 'bronze'
export type Case = { sorte: 'compte' | 'libre'; score: number } | { sorte: 'manque' | 'cache' | 'avenir' | 'attente' }
export type Ligne = {
  id: number
  pseudo: string
  moi: boolean
  rang: number
  total: number
  exAequo: boolean
  medaille: Medaille | null
  /** A joué le Duel du jour (ce que l'on voit même quand le score est caché). */
  aJoue: boolean
  cases: Case[]
  parti: boolean
}

function hasard(graine: number) {
  let x = graine
  return () => {
    x = (x * 48271) % 2147483647
    return x / 2147483647
  }
}

const cinqMeilleurs = (scores: (number | null)[]) =>
  scores
    .map((score, i) => ({ score, i }))
    .filter((s): s is { score: number; i: number } => s.score !== null)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, 5)
const somme = (scores: (number | null)[]) => cinqMeilleurs(scores).reduce((s, x) => s + x.score, 0)

/** Sept scores dont les 5 meilleurs font ce total. */
function scoresPour(total: number): number[] {
  const t = Math.max(5, Math.min(50, total))
  const base = Math.floor(t / 5)
  const retenus = Array.from({ length: 5 }, (_, i) => base + (i < t % 5 ? 1 : 0))
  // Un peu de relief : on prend un point à l'un pour le donner à l'autre.
  if (retenus[0] < 10 && retenus[4] > 1) {
    retenus[0] += 1
    retenus[4] -= 1
  }
  const bas = Math.max(0, Math.min(...retenus) - 1)
  return [retenus[3], bas, retenus[0], retenus[4], bas, retenus[1], retenus[2]]
}

/** Un total du milieu de tableau, toujours derrière les trois premiers quand il y a assez de monde. */
function totalDuMilieu(totaux: number[]): number {
  let total = totaux[Math.floor(totaux.length / 2)] ?? 30
  while (totaux.filter((t) => t > total).length < Math.min(3, totaux.length)) total -= 1
  return total
}

function semaine(n: number, place: PlaceVoulue, longs: boolean) {
  const tirer = hasard(4242)
  const autres = (longs ? [...PSEUDOS_LONGS, ...PSEUDOS] : PSEUDOS).slice(0, n - 1).map((pseudo, i) => {
    const niveau = 3.6 + tirer() * 4.6
    const scores = JOURS.map(() => (tirer() < 0.14 ? null : Math.max(2, Math.min(9, Math.round(niveau + (tirer() - 0.5) * 4)))))
    return { id: i + 1, pseudo, scores: scores as (number | null)[] }
  })
  const totaux = autres.map((j) => somme(j.scores)).sort((a, b) => b - a)
  const premier = totaux[0] ?? 36
  const miens: (number | null)[] =
    place === 'premier'
      ? scoresPour(premier + 3)
      : place === 'egalite'
        ? scoresPour(premier)
        : place === 'podium'
          ? scoresPour(Math.max(premier - 1, totaux[1] ?? 0))
          : place === 'milieu'
            ? scoresPour(totalDuMilieu(totaux))
            : [7, null, 8, 6, null, null, 7]
  return [...autres.slice(0, 1), { id: 0, pseudo: longs ? MOI_LONG : MOI, scores: miens }, ...autres.slice(1)]
}

export type Vue = { lignes: Ligne[]; moi: Ligne; n: number; jour: number; joue: boolean; sansRang: boolean; ontJoue: number }

/** Ce que voit Sam, au jour `jour`, selon que Sam a joué ou non. */
export function vue({ n, place, jour, joue, parti = false, longs = false }: { n: number; place: PlaceVoulue; jour: number; joue: boolean; parti?: boolean; longs?: boolean }): Vue {
  const fini = jour >= 8
  const scoresDuJourVisibles = fini || (joue && jour < 7)
  const brut = semaine(n, place, longs).map((joueur) => {
    const moi = joueur.id === 0
    // Un joueur sur quatre n'a pas encore joué aujourd'hui ; un jour manqué ne se sait qu'à minuit.
    const scoreDuJour = jour >= 1 && jour <= 7 ? joueur.scores[jour - 1] : null
    const aJoue = jour >= 1 && jour <= 7 && (moi ? joue : scoreDuJour !== null && joueur.id % 4 !== 3)
    const visibles = joueur.scores.map((s, i) => {
      if (fini || i < jour - 1) return s
      if (i === jour - 1 && aJoue) return scoresDuJourVisibles ? (s ?? 7) : null
      return null
    })
    const retenus = new Set(cinqMeilleurs(visibles).map((x) => x.i))
    const cases = visibles.map((s, i): Case => {
      if (s !== null) return { sorte: retenus.has(i) ? 'compte' : 'libre', score: s }
      if (fini || i < jour - 1) return { sorte: 'manque' }
      if (i > jour - 1) return { sorte: 'avenir' }
      return { sorte: aJoue ? 'cache' : 'attente' }
    })
    return { id: joueur.id, pseudo: joueur.pseudo, moi, total: somme(visibles), aJoue, cases }
  })
  const sansRang = n === 1 || jour === 0 || (jour === 1 && !joue)
  const ranges = sansRang ? brut : [...brut].sort((a, b) => b.total - a.total || a.pseudo.localeCompare(b.pseudo, 'fr'))
  const lignes = ranges.map((l, i): Ligne => {
    const rang = ranges.findIndex((x) => x.total === l.total) + 1
    const medaille = fini && l.total > 0 ? ((['or', 'argent', 'bronze'] as const)[rang - 1] ?? null) : null
    return { ...l, rang, medaille, exAequo: ranges.filter((x) => x.total === l.total).length > 1, parti: parti && fini && !l.moi && i === (ranges[1]?.moi ? 2 : 1) }
  })
  return { lignes, moi: lignes.find((l) => l.moi)!, n, jour, joue, sansRang, ontJoue: lignes.filter((l) => l.aJoue).length }
}

export const MEDAILLES: Record<Medaille, string> = { or: '🥇', argent: '🥈', bronze: '🥉' }
export const enOrdinal = (rang: number) => (rang === 1 ? '1er' : `${rang}e`)
export const rangDe = (l: Ligne) => `${enOrdinal(l.rang)}${l.exAequo ? ' ex aequo' : ''}`

/** La phrase de fin qui va avec une place. « Podium » pour le 2e dès 3 joueurs, pour le 3e dès 4 : jamais pour le dernier (Fabien, 01/01). */
export function phraseDeFin(v: Vue): 'seulEnTete' | 'enTeteAEgalite' | 'podium' | 'manque' | 'milieu' {
  const { moi, n } = v
  if (moi.rang === 1) return moi.exAequo ? 'enTeteAEgalite' : 'seulEnTete'
  if (moi.rang <= 3 && n > moi.rang) return 'podium'
  return moi.cases.filter((c) => 'score' in c).length < 5 ? 'manque' : 'milieu'
}
