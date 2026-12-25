import { describe, expect, it, vi } from 'vitest'
import { PROGRESSION_VIDE } from '../domaine/progression.ts'
import type { ReponseAuDepot } from './compte.ts'
import { CLE_MEMOIRE, creerMemoire, type Stockage } from './memoire.ts'
import { creerSynchronisation } from './synchronisation.ts'

const REPERE = 'f'.repeat(32)

function preparer(version: number) {
  let brut = JSON.stringify({ version, progression: { ...PROGRESSION_VIDE, recordEntrainement: 7 }, repereDuCompte: REPERE })
  const stockage: Stockage = { getItem: (cle) => (cle === CLE_MEMOIRE ? brut : null), setItem: (_, valeur) => void (brut = valeur) }
  const serveur = {
    deposer: vi.fn(
      async (): Promise<ReponseAuDepot> => ({ progression: { ...PROGRESSION_VIDE, recordEntrainement: 9 }, repere: REPERE, joker: null }),
    ),
    seDeconnecter: vi.fn(async () => true),
    supprimer: vi.fn(async () => 'fait' as const),
  }
  return { serveur, synchronisation: creerSynchronisation(serveur, creerMemoire(stockage)), lireLeStockage: () => brut }
}

describe("La synchronisation d'une mémoire d'un format plus récent (issue 227)", () => {
  // Le jeu n'en lit qu'une partie : le repère du Compte peut avoir changé de place, et cette Progression passerait
  // alors pour celle de personne.
  it.each(['synchroniser', 'remplacer', 'ajouter', 'seDeconnecter'] as const)(
    "« %s » échoue comme sans réseau : rien ne part, la Connexion et la mémoire ne changent pas",
    async (echange) => {
      const { serveur, synchronisation, lireLeStockage } = preparer(5)
      const avant = lireLeStockage()
      expect(await synchronisation[echange]()).toBeNull()
      expect(serveur.deposer).not.toHaveBeenCalled()
      expect(serveur.seDeconnecter).not.toHaveBeenCalled()
      expect(lireLeStockage()).toBe(avant)
    },
  )

  it('le Compte se supprime quand même', async () => {
    const { serveur, synchronisation } = preparer(5)
    expect(await synchronisation.supprimer()).toBe('fait')
    expect(serveur.supprimer).toHaveBeenCalledOnce()
  })

  it("rien ne change pour une mémoire du format actuel", async () => {
    const { serveur, synchronisation, lireLeStockage } = preparer(4)
    expect(await synchronisation.synchroniser()).toEqual({ joker: null })
    expect(serveur.deposer).toHaveBeenCalledOnce()
    expect(JSON.parse(lireLeStockage()).progression.recordEntrainement).toBe(9)
  })
})
