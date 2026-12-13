/**
 * Les silhouettes des Gestes, pour le Carnet des Gestes (issue 208) : la forme de chaque icône, d'une seule couleur.
 *
 * Le Carnet montre les Gestes à découvrir « en ombre ». Le prototype assombrissait la vraie icône par un filtre CSS :
 * il suffisait alors d'ouvrir l'image pour voir le Geste en couleurs, et son nom dans l'adresse. Ici, chaque silhouette
 * est un fichier à part, sans couleur, rangé sous un nom qui ne dit pas le Geste (src/donnees/nom-de-silhouette.ts).
 *
 * Fabriquées à partir des icônes de public/icones/ : à la fin de `npm run icones`, ou seules, sans réseau, par
 * `node scripts/icones/silhouettes.ts`. Un test vérifie qu'elles sont à jour.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { nomDeSilhouette } from '../../src/donnees/nom-de-silhouette.ts'

const DOSSIER_DES_ICONES = fileURLToPath(new URL('../../public/icones/', import.meta.url))
const DOSSIER = `${DOSSIER_DES_ICONES}silhouettes/`

/**
 * La silhouette d'une icône : toute couleur (remplissage, contour, dégradé) devient du noir, et les transparences
 * disparaissent. Les reflets blancs se fondent dans la forme : il ne reste que le contour du dessin. La page du Carnet
 * l'éclaircit ensuite (et l'inverse en mode sombre) par une simple opacité.
 */
export function silhouette(svg: string): string {
  return svg
    .replace(/\s(?:fill-opacity|stroke-opacity|opacity)="[^"]*"/g, '')
    .replace(/\b(fill|stroke|stop-color)="(?!none")[^"]*"/g, '$1="#000"')
}

/** Réécrit toutes les silhouettes (le dossier repart à zéro : celle d'un Geste supprimé disparaît). */
export function ecrireLesSilhouettes(): number {
  rmSync(DOSSIER, { recursive: true, force: true })
  mkdirSync(DOSSIER, { recursive: true })
  const icones = readdirSync(DOSSIER_DES_ICONES).filter((f) => f.endsWith('.svg'))
  for (const fichier of icones) {
    const id = fichier.slice(0, -'.svg'.length)
    writeFileSync(DOSSIER + nomDeSilhouette(id), silhouette(readFileSync(DOSSIER_DES_ICONES + fichier, 'utf8')))
  }
  return icones.length
}

if (import.meta.main) console.log(`${ecrireLesSilhouettes()} silhouettes écrites dans public/icones/silhouettes/.`)
