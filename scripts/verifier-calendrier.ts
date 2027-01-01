/**
 * node scripts/verifier-calendrier.ts : contrôle src/donnees/calendrier.json. Lancé par la CI, de deux façons :
 *
 *   --reference <fichier>  compare avec une autre version du calendrier (celle de main), et échoue si un jour déjà
 *                          joué, celui d'aujourd'hui ou celui de demain a changé ;
 *   --jours-restants <n>   échoue si le calendrier couvre moins de n jours après aujourd'hui (l'exécution mensuelle).
 *
 * Pourquoi, alors que « npm run calendrier » garde déjà les mêmes jours ? Parce qu'il les garde à la date
 * où on le lance, pas à celle où sa PR est fusionnée. Une PR qui attend trois jours contient de nouveaux Duels pour des
 * jours arrivés entre-temps. Demain est compris : une PR vérifiée le soir peut être publiée après minuit.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { codesDuCalendrier, dernierJourFixe, joursRestants, type Calendrier } from '../src/domaine/calendrier.ts'
import { decalerJour, jourDeParis, joursEntre } from '../src/domaine/jour.ts'

/**
 * Les jours, du premier de la référence jusqu'à demain, dont les Duels ne sont plus les mêmes (ordre compris : il est
 * celui de l'affichage). On compare par date, et non par position dans le fichier : un calendrier qui commencerait un
 * autre jour décalerait tout. Un jour que la référence ne couvre pas n'est pas un changement ; un jour qu'elle couvre
 * et qui a disparu en est un.
 */
export function joursModifies(reference: Calendrier, propose: Calendrier, aujourdhui: string): string[] {
  const dernier = dernierJourFixe(aujourdhui)
  return reference.jours
    .map((_, i) => decalerJour(reference.debut, i))
    .filter((jour) => joursEntre(jour, dernier) >= 0)
    .filter((jour) => JSON.stringify(codesDuCalendrier(reference, jour)) !== JSON.stringify(codesDuCalendrier(propose, jour)))
}

const lire = (fichier: string) => JSON.parse(readFileSync(fichier, 'utf8')) as Calendrier

function verifier(): void {
  const { values } = parseArgs({ options: { reference: { type: 'string' }, 'jours-restants': { type: 'string' } } })
  const minimum = values['jours-restants'] === undefined ? undefined : Number(values['jours-restants'])
  // Sans rien à vérifier, ou avec un nombre illisible, on échoue : un contrôle qui ne contrôle rien serait toujours vert.
  if ((!values.reference && minimum === undefined) || (minimum !== undefined && !Number.isInteger(minimum))) {
    throw new Error('Usage : node scripts/verifier-calendrier.ts [--reference <fichier>] [--jours-restants <nombre>]')
  }
  const calendrier = lire(fileURLToPath(new URL('../src/donnees/calendrier.json', import.meta.url)))
  const aujourdhui = jourDeParis(new Date())

  if (values.reference) {
    const modifies = joursModifies(lire(values.reference), calendrier, aujourdhui)
    if (modifies.length > 0) {
      console.error(`✗ Des Duels du jour déjà fixés ont changé (${modifies.length} jour(s)) : ${modifies.join(', ')}.`)
      console.error('  Reprends src/donnees/calendrier.json de main, puis lance npm run calendrier.')
      process.exitCode = 1
    } else {
      console.log("✓ Aucun Duel du jour n'a changé jusqu'à demain compris.")
    }
  }

  if (minimum !== undefined) {
    const restants = joursRestants(calendrier, aujourdhui)
    if (restants < minimum) {
      console.error(`✗ Le calendrier ne couvre plus que ${restants} jours (minimum : ${minimum}) : lance npm run calendrier.`)
      process.exitCode = 1
    } else {
      console.log(`✓ Le calendrier couvre encore ${restants} jours.`)
    }
  }
}

// Seulement quand le fichier est lancé directement, pas quand son test l'importe.
if (import.meta.main) verifier()
