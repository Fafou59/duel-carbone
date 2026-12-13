import { describe, expect, it } from 'vitest'
import { CLE_VISITE_DU_CARNET, gestesNouveaux, noterLaVisite } from './carnet-visite.ts'
import type { Stockage } from './memoire.ts'

/** Un stockage en mémoire, comme le localStorage d'un appareil. */
const stockageVide = (): Stockage & { valeurs: Map<string, string> } => {
  const valeurs = new Map<string, string>()
  return {
    valeurs,
    getItem: (cle) => valeurs.get(cle) ?? null,
    setItem: (cle, valeur) => void valeurs.set(cle, valeur),
  }
}

describe('Le point vert du Carnet (les Gestes découverts depuis la dernière visite sur cet appareil)', () => {
  it("n'en montre aucun à la toute première visite : le Carnet de départ arrive entier", () => {
    expect([...gestesNouveaux(['pates', 'riz', 'tgv-100km'], stockageVide())]).toEqual([])
  })

  it('montre ceux découverts depuis, et les efface à la visite suivante', () => {
    const stockage = stockageVide()
    noterLaVisite(['pates', 'riz'], stockage)
    expect([...gestesNouveaux(['pates', 'riz', 'tgv-100km', 'steak-boeuf'], stockage)]).toEqual([
      'tgv-100km',
      'steak-boeuf',
    ])
    noterLaVisite(['pates', 'riz', 'tgv-100km', 'steak-boeuf'], stockage)
    expect([...gestesNouveaux(['pates', 'riz', 'tgv-100km', 'steak-boeuf'], stockage)]).toEqual([])
  })

  it('fait comme pour une première visite si la marque est illisible, et tient sans stockage', () => {
    const stockage = stockageVide()
    stockage.setItem(CLE_VISITE_DU_CARNET, '{abîmé')
    expect([...gestesNouveaux(['pates'], stockage)]).toEqual([])
    expect([...gestesNouveaux(['pates'], null)]).toEqual([])
    expect(() => noterLaVisite(['pates'], null)).not.toThrow()
  })

  it("ne s'arrête pas si l'appareil refuse d'écrire (stockage plein, navigation privée)", () => {
    const plein: Stockage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    expect(() => noterLaVisite(['pates'], plein)).not.toThrow()
  })
})
