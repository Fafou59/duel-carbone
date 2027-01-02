/**
 * npm run analyse:paires : le catalogue offre-t-il assez de paires à chaque Duel, et tous les Gestes sortent-ils ?
 * 1. Compte les paires de chaque tranche de la courbe de difficulté (et celles que le tirage écarte).
 * 2. Simule 1 000 Parties d'un joueur régulier pour voir combien de fois le générateur assouplit les règles.
 * 3. Mesure la diversité : à quelle fréquence chaque Geste apparaît, avec les Coefficients d'équilibrage.
 * 4. Simule un an de Parties du jour : Gestes déjà vus dans la semaine, jours avec un Duel thématique, passages de chacun.
 * Outil d'aide pour enrichir le catalogue ou retoucher les règles.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { prolongerCalendrier } from '../src/domaine/calendrier.ts'
import { difficulteAttendue } from '../src/domaine/difficulte.ts'
import { cleDuCode, gestesDuCode, rapport } from '../src/domaine/duel.ts'
import {
  empreinteDuTirage,
  frequencesDApparition,
  indicateursDeDiversite,
  type Calibrage,
} from '../src/domaine/equilibrage.ts'
import {
  cleDePaire,
  estCombinaisonInterdite,
  genererPartie,
  pairesJouables,
  estPaireInterdite,
  sontDeParcoursDifferents,
  type NiveauDeTirage,
} from '../src/domaine/generateur.ts'
import { calculerGeste } from '../src/domaine/geste.ts'
import { hasardReproductible } from '../src/domaine/hasard.ts'
import { REGLES } from '../src/domaine/regles.ts'
import { doitForcerUnDuelThematique } from '../src/domaine/thematiques.ts'
import { DUELS_THEMATIQUES } from '../src/donnees/duels-thematiques.ts'
import { GESTE_CREATION_IA } from '../src/donnees/geste-ia.ts'
import { GESTES } from '../src/donnees/gestes.ts'
import type { Instantane } from '../src/donnees/referentiel.ts'
import { PARTIES_MEMORISEES } from '../src/navigateur/taille-memoire.ts'

const lire = <T>(fichier: string) => JSON.parse(readFileSync(fileURLToPath(new URL(fichier, import.meta.url)), 'utf8')) as T
const instantane = lire<Instantane>('../src/donnees/instantane.json')
const calibrage = lire<Calibrage>('../src/donnees/coefficients.json')
// Le catalogue ADEME, plus l'Easter Egg (estimé hors ADEME), comme GESTES_CALCULES dans le jeu.
const gestes = [...GESTES.map((g) => calculerGeste(g, instantane)), GESTE_CREATION_IA]
const nombre = (n: number) => String(n).padStart(5)

// 1. Paires par Duel, telles que le générateur les voit (mêmes fonctions : les deux ne peuvent pas diverger)
const jouables = pairesJouables(gestes)
const tirables = gestes.filter((g) => !g.seulementEnDuelThematique)
let interdites = 0
let pairesInterdites = 0
let parcoursDifferents = 0
let sousLePlancher = 0
for (let i = 0; i < tirables.length; i++) {
  for (let j = i + 1; j < tirables.length; j++) {
    const duel = { a: tirables[i], b: tirables[j] }
    if (estCombinaisonInterdite(duel)) interdites++
    else if (estPaireInterdite(duel)) pairesInterdites++
    else if (sontDeParcoursDifferents(duel)) parcoursDifferents++
    else if (rapport(duel) < REGLES.plancher) sousLePlancher++
  }
}
const total = (gestes.length * (gestes.length - 1)) / 2
console.log(`${gestes.length} Gestes (dont ${gestes.length - tirables.length} réservé(s) aux Duels thématiques), ${total} paires possibles :`)
REGLES.tranchesParDuel.forEach(({ min, max }, i) => {
  const n = jouables.filter((c) => c.rapport >= min && c.rapport < max).length
  console.log(`  Duel ${String(i + 1).padStart(2)} (${difficulteAttendue(i).padEnd(9)}) ×${min} à ×${max}`.padEnd(42) + `${nombre(n)} paires`)
})
console.log(`  ${`au-delà du plafond (×${REGLES.plafond})`.padEnd(40)}${nombre(jouables.filter((c) => c.rapport >= REGLES.plafond).length)} paires`)
console.log(`  ${'combinaisons interdites'.padEnd(40)}${nombre(interdites)} paires`)
console.log(`  ${'paires interdites'.padEnd(40)}${nombre(pairesInterdites)} paires`)
console.log(`  ${'parcours différents'.padEnd(40)}${nombre(parcoursDifferents)} paires`)
console.log(`  ${'sous le plancher'.padEnd(40)}${nombre(sousLePlancher)} paires`)

// 2. Simulation de 1 000 Parties d'un joueur régulier (qui garde en mémoire ses dernières Parties)
const PARTIES = 1000
const niveaux: Record<NiveauDeTirage, number[]> = {
  regle: Array(REGLES.nombreDeDuels).fill(0),
  'tranche-voisine': Array(REGLES.nombreDeDuels).fill(0),
  'paire-recente': Array(REGLES.nombreDeDuels).fill(0),
  thematique: Array(REGLES.nombreDeDuels).fill(0),
}
const hasard = hasardReproductible(1)
const historique: string[][] = []
let serieSansThematique = 0
let pireSerie = 0
for (let p = 0; p < PARTIES; p++) {
  const recentes = historique.slice(-PARTIES_MEMORISEES)
  const duels = genererPartie({
    gestes,
    thematiques: DUELS_THEMATIQUES,
    pairesRecentes: new Set(recentes.flat()),
    forcerThematique: doitForcerUnDuelThematique(recentes, DUELS_THEMATIQUES),
    coefficients: calibrage.coefficients,
    hasard,
  })
  historique.push(duels.map((d) => cleDePaire(d.a.id, d.b.id)))
  duels.forEach((d, i) => niveaux[d.niveau][i]++)
  serieSansThematique = duels.some((d) => d.thematique) ? 0 : serieSansThematique + 1
  pireSerie = Math.max(pireSerie, serieSansThematique)
}
const part = (n: number) => `${String(Math.round((n / PARTIES) * 100)).padStart(3)} %`
console.log(`\nSur ${PARTIES} Parties simulées : Duels thématiques, Duels tirés hors de leur tranche (« tranche voisine ») ou parmi des paires récentes :`)
for (let i = 0; i < REGLES.nombreDeDuels; i++) {
  console.log(
    `  Duel ${String(i + 1).padStart(2)} : thématique ${part(niveaux.thematique[i])} · hors tranche ${part(niveaux['tranche-voisine'][i])} · paire récente ${part(niveaux['paire-recente'][i])}`,
  )
}
const avecThematique = niveaux.thematique.reduce((s, n) => s + n, 0)
console.log(`  Parties avec un Duel thématique : ${part(avecThematique)} (règle : ${REGLES.probabiliteDuelThematique * 100} %)`)
console.log(
  `  Plus longue série sans Duel thématique : ${pireSerie} Parties (garantie : ${REGLES.partiesMaxSansDuelThematique} au plus)`,
)

// 3. Diversité des Gestes
const aJour = calibrage.empreinte === empreinteDuTirage(gestes, DUELS_THEMATIQUES)
console.log(`\nDiversité (2 000 Parties simulées) — coefficients ${aJour ? 'à jour' : 'PÉRIMÉS : lance npm run calibrer'} :`)
const pourcent = (x: number) => `${(x * 100).toFixed(1)} %`
for (const [nom, coefficients] of [
  ['sans coefficient', {}],
  ['avec coefficients', calibrage.coefficients],
] as const) {
  const d = indicateursDeDiversite(
    frequencesDApparition(gestes, {
      coefficients,
      parties: 2000,
      partiesMemorisees: PARTIES_MEMORISEES,
      graine: 2026,
      thematiques: DUELS_THEMATIQUES,
    }),
  )
  console.log(
    `  ${nom.padEnd(18)} moins vu : ${d.moinsVu.id} ${pourcent(d.moinsVu.frequence)} (${Math.round((d.moinsVu.frequence / d.moyenne) * 100)} % de la moyenne, seuil 80 %)` +
      ` · plus vu : ${d.plusVu.id} ${pourcent(d.plusVu.frequence)} · moyenne ${pourcent(d.moyenne)} · écart-type ${(d.ecartType * 100).toFixed(1)}`,
  )
}

// 4. La Partie du jour : un an de calendrier tiré comme par npm run calendrier (sans jour figé)
const JOURS = 365
const calendrier = prolongerCalendrier(null, '2027-01-01', {
  gestes,
  thematiques: DUELS_THEMATIQUES,
  coefficients: calibrage.coefficients,
  empreinte: '',
  horizon: JOURS - 1,
})
const parCle = new Map(DUELS_THEMATIQUES.map((t) => [cleDePaire(t.a, t.b), t]))
const gestesDuJour = calendrier.jours.map((jour) => new Set(jour.flatMap(gestesDuCode)))
const thematiqueDuJour = calendrier.jours.map((jour) =>
  jour.map((code) => parCle.get(cleDuCode(code))).find((t) => t !== undefined),
)
let dejaVus = 0
let vus = 0
for (let j = 6; j < JOURS; j++) {
  const semaine = new Set(gestesDuJour.slice(j - 6, j).flatMap((s) => [...s]))
  for (const id of gestesDuJour[j]) {
    vus++
    if (semaine.has(id)) dejaVus++
  }
}
let sansThematique = 0
let pireSerieDuJour = 0
for (const t of thematiqueDuJour) {
  sansThematique = t ? 0 : sansThematique + 1
  pireSerieDuJour = Math.max(pireSerieDuJour, sansThematique)
}
const passages = new Map(DUELS_THEMATIQUES.map((t) => [t, 0]))
for (const t of thematiqueDuJour) if (t) passages.set(t, passages.get(t)! + 1)
const nombres = [...passages.values()]
const joursAvec = thematiqueDuJour.filter(Boolean).length
console.log(`\nPartie du jour (${JOURS} jours simulés) :`)
console.log(`  Gestes d'une Partie déjà vus dans les 6 jours précédents : ${Math.round((dejaVus / vus) * 100)} %`)
console.log(`  Gestes différents par jour : ${(vus / (JOURS - 6)).toFixed(1)} · Gestes tirables : ${tirables.length}`)
console.log(`  Jours avec un Duel thématique : ${Math.round((joursAvec / JOURS) * 100)} % (${joursAvec} jours) · plus longue série sans : ${pireSerieDuJour} jours`)
console.log(
  `  Passages de chaque Duel thématique sur l'année : ${Math.min(...nombres)} à ${Math.max(...nombres)} (moyenne ${(joursAvec / DUELS_THEMATIQUES.length).toFixed(1)}), jamais : ${nombres.filter((n) => n === 0).length}`,
)
for (const [t, n] of [...passages].sort((x, y) => y[1] - x[1])) console.log(`    ${String(n).padStart(3)}  ${t.titre}`)
