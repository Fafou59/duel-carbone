/**
 * L'Instantané du jeu (#118) : l'Instantané de l'ADEME, réduit aux seuls Équivalents que le jeu lit. L'Instantané entier
 * en compte plus de 300, dont moins de la moitié sert ; chaque joueur téléchargeait le reste pour rien.
 *
 * Chaque Équivalent gardé l'est tel quel : le jeu calcule donc exactement les mêmes chiffres. L'Instantané entier reste
 * dans le projet (src/donnees/instantane.json) : l'import l'écrit, et les vérifications du catalogue le lisent.
 *
 * Fonctions pures : npm run reduire écrit le fichier (scripts/reduire-instantane.ts), et un test vérifie qu'il est à jour
 * (src/donnees/instantane-du-jeu.test.ts).
 */
import type { Instantane } from '../donnees/referentiel.ts'
import { chiffresDuConseil, valeursDe, type Conseil, type Valeurs } from './conseils.ts'
import type { Geste } from './geste.ts'

/** Les Équivalents dont un Conseil a besoin. Ses chiffres sont des calculs : on les fait, en notant ce qu'ils lisent. */
function equivalentsDesConseils(conseils: Conseil[], instantane: Instantane): string[] {
  const lus: string[] = []
  const valeurs = valeursDe(instantane)
  const quiNotent: Valeurs = {
    valeur: (slug) => (lus.push(slug), valeurs.valeur(slug)),
    etape: (slug, libelle) => (lus.push(slug), valeurs.etape(slug, libelle)),
    fabrication: (slug) => (lus.push(slug), valeurs.fabrication(slug)),
  }
  for (const conseil of conseils) chiffresDuConseil(conseil, quiNotent)
  return lus
}

/** Garde les Équivalents des Gestes, des Conseils et des repères. Un Équivalent inconnu de l'ADEME lève une erreur. */
export function reduireInstantane(
  instantane: Instantane,
  { gestes, conseils, reperes }: { gestes: Geste[]; conseils: Conseil[]; reperes: string[] },
): Instantane {
  const lus = new Set([...gestes.map((g) => g.equivalent), ...equivalentsDesConseils(conseils, instantane), ...reperes])
  const connus = new Set(instantane.equivalents.map((e) => e.slug))
  const inconnus = [...lus].filter((slug) => !connus.has(slug))
  if (inconnus.length > 0) throw new Error(`Équivalents absents de l'Instantané : ${inconnus.join(', ')}.`)
  return { ...instantane, equivalents: instantane.equivalents.filter((e) => lus.has(e.slug)) }
}
