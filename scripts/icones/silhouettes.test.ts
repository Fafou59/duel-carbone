// @vitest-environment node
// (les fichiers de public/ se lisent sur le disque : pas besoin du faux navigateur jsdom)
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { GESTE_CREATION_IA } from '../../src/donnees/geste-ia.ts'
import { GESTES } from '../../src/donnees/gestes.ts'
import { nomDeSilhouette } from '../../src/donnees/nom-de-silhouette.ts'
import { silhouette } from './silhouettes.ts'

const ICONES = fileURLToPath(new URL('../../public/icones/', import.meta.url))
const SILHOUETTES = `${ICONES}silhouettes/`
/** Tous les Gestes du jeu : le catalogue et l'Easter Egg. */
const GESTES_CALCULES = [...GESTES, GESTE_CREATION_IA]

describe('Les silhouettes du Carnet des Gestes', () => {
  it("ne garde que la forme d'une icône : une seule couleur, sans transparence", () => {
    const icone =
      '<svg fill="none"><path d="M0 0" fill="#D3D3D3"/><path fill-opacity="0.7" fill="white" stroke="#212121"/><stop stop-color="#F00" opacity="0.6"/></svg>'
    expect(silhouette(icone)).toBe(
      '<svg fill="none"><path d="M0 0" fill="#000"/><path fill="#000" stroke="#000"/><stop stop-color="#000"/></svg>',
    )
  })

  it('cache le nom du Geste : le nom du fichier ne le contient pas', () => {
    expect(nomDeSilhouette('creation-ia')).toMatch(/^[0-9a-f]{8}\.svg$/)
    expect(nomDeSilhouette('creation-ia')).not.toBe(nomDeSilhouette('steak-boeuf'))
  })

  it('existe pour chaque Geste du catalogue, et à jour (sinon : npm run icones, ou node scripts/icones/silhouettes.ts)', () => {
    const manquantes = GESTES_CALCULES.filter((g) => !existsSync(SILHOUETTES + nomDeSilhouette(g.id))).map((g) => g.id)
    expect(manquantes).toEqual([])
    const perimees = GESTES_CALCULES.filter(
      (g) =>
        readFileSync(SILHOUETTES + nomDeSilhouette(g.id), 'utf8') !==
        silhouette(readFileSync(`${ICONES}${g.id}.svg`, 'utf8')),
    ).map((g) => g.id)
    expect(perimees).toEqual([])
  })

  it("n'en garde aucune de trop (celle d'un Geste supprimé disparaît)", () => {
    const attendues = new Set(GESTES_CALCULES.map((g) => nomDeSilhouette(g.id)))
    expect(readdirSync(SILHOUETTES).filter((f) => !attendues.has(f))).toEqual([])
  })
})
