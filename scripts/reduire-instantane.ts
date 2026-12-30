/**
 * npm run reduire : écrit l'Instantané du jeu (src/donnees/instantane-du-jeu.json), les seuls Équivalents ADEME que le jeu
 * lit, à partir de l'Instantané entier (voir src/domaine/instantane-du-jeu.ts).
 *
 * À relancer après toute modification des Gestes (gestes.ts) ou des Conseils (conseils.ts). npm run calibrer et
 * npm run import le font tout seuls. Si on l'oublie, un test le signale et la CI refuse la modification.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { reduireInstantane } from '../src/domaine/instantane-du-jeu.ts'
import { CONSEILS } from '../src/donnees/conseils.ts'
import { GESTES } from '../src/donnees/gestes.ts'
import type { Instantane } from '../src/donnees/referentiel.ts'
import { EQUIVALENTS_DES_REPERES } from '../src/donnees/reperes.ts'

const chemin = (fichier: string) => fileURLToPath(new URL(`../src/donnees/${fichier}`, import.meta.url))

const instantane = JSON.parse(readFileSync(chemin('instantane.json'), 'utf8')) as Instantane
const duJeu = reduireInstantane(instantane, {
  gestes: GESTES,
  conseils: CONSEILS,
  reperes: Object.values(EQUIVALENTS_DES_REPERES),
})
writeFileSync(chemin('instantane-du-jeu.json'), JSON.stringify(duJeu, null, 2) + '\n', 'utf8')
console.log(`Instantané du jeu : ${duJeu.equivalents.length} Équivalents gardés sur ${instantane.equivalents.length}.`)
