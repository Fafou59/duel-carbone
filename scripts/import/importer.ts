/**
 * L'import, étape par étape : interroger l'API pour chaque Thématique, construire l'Instantané, vérifier qu'il sert
 * encore tous les Gestes, et seulement alors l'écrire. La lecture de l'API et l'écriture du fichier sont données par
 * l'appelant (index.ts) : les tests vérifient ainsi l'ordre des étapes sans Internet et sans toucher au vrai fichier.
 */
import { validerCatalogue } from '../../src/domaine/geste.ts'
import { GESTES } from '../../src/donnees/gestes.ts'
import { THEMATIQUES, type Thematique } from '../../src/donnees/referentiel.ts'
import { construireInstantane, type ReponseEcv, type ReponseThematique } from './transformer.ts'

export type OutilsDImport = {
  /** Les Équivalents d'une Thématique ; une erreur interrompt tout l'import. */
  charger: (thematique: Thematique) => Promise<ReponseEcv[]>
  /** Écrit le contenu du nouvel Instantané. Appelée une seule fois, tout à la fin. */
  ecrire: (contenu: string) => void
  /** Le jour de l'import (AAAA-MM-JJ). */
  dateImport: string
}

export async function importer({ charger, ecrire, dateImport }: OutilsDImport): Promise<void> {
  const reponses: ReponseThematique[] = []
  for (const thematique of THEMATIQUES) {
    const donnees = await charger(thematique)
    console.log(`  ✓ ${thematique.nom} : ${donnees.length} Équivalents`)
    reponses.push({ thematique, donnees })
  }

  const { instantane, avertissements } = construireInstantane(reponses, dateImport)
  // Le nouvel Instantané doit encore servir tous les Gestes du catalogue ; sinon on n'écrit rien.
  validerCatalogue(GESTES, instantane)
  console.log(`  ✓ Les ${GESTES.length} Gestes du catalogue sont valides avec ce nouvel Instantané`)
  ecrire(JSON.stringify(instantane, null, 2) + '\n')

  console.log(`\nInstantané du ${dateImport} écrit : ${instantane.equivalents.length} Équivalents.`)
  if (avertissements.length) {
    console.log(`\n${avertissements.length} avertissement(s) à examiner :`)
    for (const a of avertissements) console.log(`  ⚠ ${a}`)
  }
}
