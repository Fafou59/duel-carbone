/** Le même Duel du jour joué dans deux onglets (issue 227) : deux fois le jeu entier, sur la même mémoire. */
import { fireEvent, render, waitFor, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import App from './App.tsx'
import { duelsDepuisCodes } from './domaine/calendrier.ts'
import { scoreDesChoix } from './domaine/rang-du-jour.ts'
import { DUELS_THEMATIQUES } from './donnees/duels-thematiques.ts'
import { GESTES_CALCULES } from './donnees/index.ts'
import { creerMemoire, type Stockage } from './navigateur/memoire.ts'
import type { ReponseDeFin } from './navigateur/rang-du-jour.ts'

const JOUR = '2026-11-20'

function stockage(): Stockage {
  const donnees = new Map<string, string>()
  return { getItem: (cle) => donnees.get(cle) ?? null, setItem: (cle, valeur) => void donnees.set(cle, valeur) }
}

/** Un onglet ouvert sur l'accueil. */
async function onglet(s: Stockage) {
  const serveur = {
    envoyer: vi.fn(async (_numero: number, _choix: string[]): Promise<ReponseDeFin | null> => null),
    lire: vi.fn(async () => null),
    lireTaux: vi.fn(async () => null),
    envoyerReponses: vi.fn(async () => null),
  }
  const ecran = within(render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} serveur={serveur} />).container)
  const bouton = await ecran.findByRole('button', { name: /Jouer le Duel du jour/ })
  await waitFor(() => expect(bouton).toBeEnabled())
  const lancer = () => void fireEvent.click(bouton)
  /** Répond aux Duels `de` à `a` (exclu) en touchant toujours la même carte. */
  const jouer = (de: number, a: number, carte: 0 | 1) => {
    for (let i = de; i < a; i++) {
      const auDuel = ecran.queryByRole('button', { name: 'Au duel !' })
      if (auDuel) fireEvent.click(auDuel)
      fireEvent.click(within(ecran.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[carte])
      fireEvent.click(ecran.getByRole('button', { name: i === 9 ? 'Voir mon score' : 'Duel suivant →' }))
    }
  }
  return { serveur, lancer, jouer }
}

it('garde dix réponses, et le score enregistré et envoyé est celui de ces réponses-là', async () => {
  const s = stockage()
  const memoire = creerMemoire(s)
  // Les deux onglets lancent la Partie avant toute réponse.
  const un = await onglet(s)
  const deux = await onglet(s)
  un.lancer()
  deux.lancer()
  un.jouer(0, 5, 0)
  const duPremier = memoire.partieDuJour(JOUR)!.reponses
  expect(duPremier).toHaveLength(5)
  // Le second répond autrement à tout, et finit.
  deux.jouer(0, 10, 1)

  const { duels, reponses, score } = memoire.partieDuJour(JOUR)!
  expect(reponses).toHaveLength(10)
  expect(reponses.slice(0, 5)).toEqual(duPremier)
  expect(score).toBe(scoreDesChoix(duelsDepuisCodes(duels!, GESTES_CALCULES, DUELS_THEMATIQUES), reponses))
  expect(deux.serveur.envoyer).toHaveBeenCalledExactlyOnceWith(7, reponses)

  // Le premier finit ensuite : le Duel du jour est déjà terminé, rien ne change et rien ne repart.
  un.jouer(5, 10, 0)
  expect(memoire.partieDuJour(JOUR)).toMatchObject({ reponses, score })
  expect(un.serveur.envoyer).not.toHaveBeenCalled()
})
