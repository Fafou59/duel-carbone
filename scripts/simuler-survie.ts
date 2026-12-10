/**
 * npm run simuler:survie : la courbe de la Survie (REGLES.survie) retrouve-t-elle les jalons du calibrage ?
 * Simule des milliers de Survies avec le vrai tirage et le vrai catalogue, un joueur qui réussit chaque Duel selon
 * les Taux d'erreur de production lissés (PRD docs/prd-survie.md, section 4), et compare aux jalons attendus.
 * N'écrit rien. Sert aussi au recalage : après la mise en production, comparer la mesure survie/terminee/<score>.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Calibrage } from '../src/domaine/equilibrage.ts'
import { calculerGeste } from '../src/domaine/geste.ts'
import { jalonsDeSurvie, partDesSurviesParScore } from '../src/domaine/survie-simulation.ts'
import { DUELS_THEMATIQUES } from '../src/donnees/duels-thematiques.ts'
import { GESTE_CREATION_IA } from '../src/donnees/geste-ia.ts'
import { GESTES } from '../src/donnees/gestes.ts'
import type { Instantane } from '../src/donnees/referentiel.ts'

const lire = <T>(fichier: string) => JSON.parse(readFileSync(fileURLToPath(new URL(fichier, import.meta.url)), 'utf8')) as T
const instantane = lire<Instantane>('../src/donnees/instantane.json')
const calibrage = lire<Calibrage>('../src/donnees/coefficients.json')
const gestes = [...GESTES.map((g) => calculerGeste(g, instantane)), GESTE_CREATION_IA]

const SURVIES = 10_000
const parScore = partDesSurviesParScore({
  gestes,
  thematiques: DUELS_THEMATIQUES,
  coefficients: calibrage.coefficients,
  survies: SURVIES,
  duelsParSurvie: 31,
  graine: 2026,
})
const jalons = jalonsDeSurvie(parScore)

const pourcent = (p: number) => `${(p * 100).toFixed(1).replace('.', ',')} %`
const unSur = (p: number) => `1 sur ${Math.round(1 / p).toLocaleString('fr-FR')}`
const lignes: [string, string, string][] = [
  ['Premier Boss atteint (Duel 6)', '76 %', pourcent(jalons.premierBossAtteint)],
  ['Premier Boss battu', '58 %', pourcent(jalons.premierBossBattu)],
  ['Palier 3 atteint (Duel 13)', '21 %', pourcent(jalons.palier3Atteint)],
  ['Palier 4 atteint (Duel 19)', '1 sur 30', unSur(jalons.palier4Atteint)],
  ['Palier 5 atteint (Duel 25)', '1 sur 350', unSur(jalons.palier5Atteint)],
  ['Premier tour du Palier 5 bouclé (Duel 31)', '1 sur 5 200', unSur(jalons.premierTourDuPalier5Boucle)],
  ['Survie médiane', '7 Duels', `${jalons.scoreMedian} Duels`],
  ['1 Survie sur 10 dépasse', '15 Duels', `${jalons.scoreDu1Sur10} Duels`],
]
console.log(`${SURVIES.toLocaleString('fr-FR')} Survies simulées\n`)
console.log(`${'Jalon'.padEnd(44)}${'PRD'.padEnd(14)}Simulation`)
for (const [jalon, prd, simule] of lignes) console.log(`${jalon.padEnd(44)}${prd.padEnd(14)}${simule}`)
console.log('\nPart des Survies qui gagnent au moins n Duels :')
console.log(parScore.map((p, n) => `${n} : ${pourcent(p)}`).join(' · '))
