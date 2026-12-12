import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GESTES_CALCULES } from '../donnees/index.ts'
import { plusEmetteur } from '../domaine/duel.ts'
import { genererPartie } from '../domaine/generateur.ts'
import { hasardReproductible } from '../domaine/hasard.ts'
import { avancer, demarrerPartie } from '../domaine/partie.ts'
import { recapitulatif } from '../domaine/recapitulatif.ts'
import { Recapitulatif } from './Recapitulatif.tsx'

// Une Partie reproductible, toute en bonnes réponses.
const DUELS = genererPartie({ gestes: GESTES_CALCULES, hasard: hasardReproductible(3) })
let etat = demarrerPartie(DUELS)
for (const duel of DUELS)
  etat = avancer(avancer(etat, { type: 'choisir', idGeste: plusEmetteur(duel).id }), { type: 'suivant' })
const LIGNES = recapitulatif(etat)

/** Un faux IntersectionObserver : le test dit quand la liste arrive à l'écran. */
function observateurDeTest() {
  let prevenir: (entrees: { isIntersecting: boolean }[]) => void = () => {}
  class Observateur {
    constructor(rappel: typeof prevenir) {
      prevenir = rappel
    }
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal('IntersectionObserver', Observateur)
  return { arriver: () => act(() => prevenir([{ isIntersecting: true }])) }
}

describe("Le Récapitulatif : les cases se retournent en arrivant à l'écran", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("attend que la liste arrive à l'écran, puis retourne ses cases", () => {
    const { arriver } = observateurDeTest()
    const { container } = render(<Recapitulatif lignes={LIGNES} />)
    const liste = container.querySelector('.recap')
    expect(liste).toHaveClass('recap--attend')
    arriver()
    expect(liste).toHaveClass('recap--joue')
  })

  it("ne cache jamais les cases si le navigateur ne sait pas dire quand elle arrive, ni sans animations", () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const sansObservateur = render(<Recapitulatif lignes={LIGNES} />).container.querySelector('.recap')
    expect(sansObservateur?.className).toBe('recap')
    vi.unstubAllGlobals()

    observateurDeTest()
    vi.stubGlobal('matchMedia', (requete: string) => ({ matches: requete.includes('reduce') }))
    const reduit = render(<Recapitulatif lignes={LIGNES} />).container.querySelectorAll('.recap')[0]
    expect(reduit?.className).toBe('recap')
  })
})
