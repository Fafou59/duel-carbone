// @vitest-environment node
//
// L'ordre des étapes de l'import : rien n'est écrit tant que tout n'est pas chargé et validé. Ni Internet, ni le vrai
// fichier : l'API rejoue l'Instantané actuel, et l'écriture est une doublure.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GESTES } from '../../src/donnees/gestes.ts'
import instantaneJson from '../../src/donnees/instantane.json' with { type: 'json' }
import { THEMATIQUES, type Instantane, type Thematique } from '../../src/donnees/referentiel.ts'
import { importer } from './importer.ts'
import type { ReponseEcv } from './transformer.ts'

const ACTUEL = instantaneJson as Instantane

/** Ce que l'API répondrait pour redonner l'Instantané actuel : la transformation de transformer.ts, à l'envers. */
const reponseDeLApi = (thematique: Thematique): ReponseEcv[] =>
  ACTUEL.equivalents
    .filter((e) => e.thematique === thematique.slug)
    .map((e) => ({
      name: e.nom,
      slug: e.slug,
      ecv: e.valeur,
      footprint: e.valeur,
      footprintDetail: e.etapes.map(({ id, valeur }) => ({ id, value: valeur })),
      ...(e.usage && { usage: { peryear: e.usage.parAn, defaultyears: e.usage.dureeAns } }),
      ...(e.finDeVie !== undefined && { endOfLife: e.finDeVie }),
    }))

describe("L'import de l'Instantané", () => {
  const ecrire = vi.fn<(contenu: string) => void>()

  beforeEach(() => {
    ecrire.mockClear()
    vi.spyOn(console, 'log').mockImplementation(() => {})
  })

  it("écrit une seule fois, quand toutes les Thématiques sont chargées et le catalogue valide", async () => {
    const charger = vi.fn(async (thematique: Thematique) => {
      expect(ecrire).not.toHaveBeenCalled()
      return reponseDeLApi(thematique)
    })
    await importer({ charger, ecrire, dateImport: '2027-01-15' })
    expect(charger).toHaveBeenCalledTimes(THEMATIQUES.length)
    expect(ecrire).toHaveBeenCalledTimes(1)
    const contenu = ecrire.mock.calls[0][0]
    expect(JSON.parse(contenu)).toEqual({ ...ACTUEL, dateImport: '2027-01-15' })
    expect(contenu.endsWith('}\n')).toBe(true)
  })

  it("n'écrit rien si un Geste du catalogue n'a plus son Équivalent", async () => {
    const disparu = GESTES[0].equivalent
    const charger = async (thematique: Thematique) => reponseDeLApi(thematique).filter((e) => e.slug !== disparu)
    await expect(importer({ charger, ecrire, dateImport: '2027-01-15' })).rejects.toThrow(`Équivalent « ${disparu} » inconnu`)
    expect(ecrire).not.toHaveBeenCalled()
  })

  it("n'écrit rien si la dernière requête échoue", async () => {
    const derniere = THEMATIQUES[THEMATIQUES.length - 1]
    const charger = async (thematique: Thematique) => {
      if (thematique === derniere) throw new Error('API injoignable')
      return reponseDeLApi(thematique)
    }
    await expect(importer({ charger, ecrire, dateImport: '2027-01-15' })).rejects.toThrow('API injoignable')
    expect(ecrire).not.toHaveBeenCalled()
  })
})
