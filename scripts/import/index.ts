/**
 * npm run import : interroge l'API Impact CO2 de l'ADEME et écrit l'Instantané daté
 * (src/donnees/instantane.json), seule source de données lue par le jeu.
 * Voir docs/adr/0002-instantane-par-script-d-import.md.
 *
 * Si une seule requête échoue, ou si le catalogue des Gestes ne serait plus valide,
 * rien n'est écrit : l'Instantané précédent reste intact (importer.ts).
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chargerThematique } from './api.ts'
import { importer } from './importer.ts'

const FICHIER = fileURLToPath(new URL('../../src/donnees/instantane.json', import.meta.url))

const cleApi = process.env.IMPACTCO2_API_KEY || undefined
console.log(`Import du Référentiel Impact CO2 ${cleApi ? 'avec' : 'sans'} clé d'API…`)

importer({
  charger: (thematique) => chargerThematique(thematique, cleApi),
  ecrire: (contenu) => writeFileSync(FICHIER, contenu, 'utf8'),
  dateImport: new Date().toISOString().slice(0, 10),
}).catch((erreur: Error) => {
  console.error(`\n✗ Import interrompu : ${erreur.message}`)
  console.error("  L'Instantané précédent n'a pas été modifié.")
  process.exitCode = 1
})
