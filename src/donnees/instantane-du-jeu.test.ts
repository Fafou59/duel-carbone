// L'Instantané du jeu est un fichier fabriqué (npm run reduire) : ces tests vérifient qu'il est à jour. Ils le lisent
// directement, sans passer par index.ts : s'il y manque un Équivalent, index.ts s'arrête dès son chargement, et le
// message qui donne la commande à lancer ne s'afficherait pas. (Les chiffres du jeu : index.test.ts.)
import { describe, expect, it } from 'vitest'
import { reduireInstantane } from '../domaine/instantane-du-jeu.ts'
import { CONSEILS } from './conseils.ts'
import { GESTES } from './gestes.ts'
import instantaneDuJeuJson from './instantane-du-jeu.json'
import instantaneJson from './instantane.json'
import type { Instantane } from './referentiel.ts'
import { EQUIVALENTS_DES_REPERES } from './reperes.ts'

const entier = instantaneJson as Instantane
const duJeu = instantaneDuJeuJson as Instantane
const reduire = (gestes = GESTES) =>
  reduireInstantane(entier, { gestes, conseils: CONSEILS, reperes: Object.values(EQUIVALENTS_DES_REPERES) })

describe("L'Instantané du jeu", () => {
  it('est à jour', () => {
    expect(
      duJeu,
      "L'Instantané du jeu ne suit plus les Gestes, les Conseils ou l'import : lance npm run reduire (npm run calibrer si un Geste a changé).",
    ).toEqual(reduire())
  })

  it("ne garde qu'une partie de l'Instantané entier, sans rien changer à ce qu'il garde", () => {
    expect(duJeu.equivalents.length).toBeLessThan(entier.equivalents.length)
    const fiches = new Map(entier.equivalents.map((e) => [e.slug, e]))
    for (const e of duJeu.equivalents) expect(e, e.slug).toEqual(fiches.get(e.slug))
  })
})

describe('reduireInstantane', () => {
  it("garde l'Équivalent d'un nouveau Geste : le fichier d'avant n'est alors plus à jour", () => {
    const gardes = new Set(duJeu.equivalents.map((e) => e.slug))
    const jamaisLu = entier.equivalents.find((e) => !gardes.has(e.slug))!
    const avecUnGesteDePlus = reduire([...GESTES, { ...GESTES[0], id: 'nouveau', equivalent: jamaisLu.slug }])
    expect(avecUnGesteDePlus.equivalents).toContainEqual(jamaisLu)
    expect(avecUnGesteDePlus).not.toEqual(duJeu)
  })

  it("nomme l'Équivalent qu'un Geste demande et que l'ADEME ne connaît pas", () => {
    expect(() => reduire([{ ...GESTES[0], equivalent: 'licorne' }])).toThrow(/licorne/)
  })
})
