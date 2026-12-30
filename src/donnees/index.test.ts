// Le jeu ne télécharge que l'Instantané du jeu (#118) : il doit afficher les mêmes chiffres qu'avec l'Instantané entier.
import { describe, expect, it } from 'vitest'
import { conseilAffiche, valeursDe } from '../domaine/conseils.ts'
import { calculerGeste } from '../domaine/geste.ts'
import { CONSEILS } from './conseils.ts'
import { GESTE_CREATION_IA } from './geste-ia.ts'
import { GESTES } from './gestes.ts'
import { GESTES_CALCULES, INSTANTANE, REPERES_CLIMAT } from './index.ts'
import instantaneJson from './instantane.json'
import type { Instantane } from './referentiel.ts'

const entier = instantaneJson as Instantane

describe("Le jeu affiche les mêmes chiffres qu'avec l'Instantané entier", () => {
  it('pour chaque Geste', () => {
    expect(GESTES_CALCULES).toEqual([...GESTES.map((g) => calculerGeste(g, entier)), GESTE_CREATION_IA])
  })

  it('pour chaque Conseil', () => {
    const affiches = (instantane: Instantane) => CONSEILS.map((c) => conseilAffiche(c, valeursDe(instantane)))
    expect(affiches(INSTANTANE)).toEqual(affiches(entier))
  })

  it("pour les repères de l'accueil et la date de l'import", () => {
    const valeur = (slug: string) => entier.equivalents.find((e) => e.slug === slug)?.valeur
    expect(REPERES_CLIMAT).toEqual({ francais: valeur('francais'), objectif2050: valeur('2050') })
    expect(INSTANTANE.dateImport).toBe(entier.dateImport)
  })
})
