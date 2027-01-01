import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DUELS_THEMATIQUES } from '../../donnees/duels-thematiques.ts'
import { CALIBRAGE, GESTES_CALCULES } from '../../donnees/index.ts'
import { moinsEmetteur, plusEmetteur } from '../../domaine/duel.ts'
import { hasardReproductible } from '../../domaine/hasard.ts'
import { tirerDuelDeSurvie, type DuelDeSurvie, type TourDesBoss } from '../../domaine/survie.ts'
import { PHRASES_DE_PALIER } from '../../domaine/survie-phrases.ts'
import { contenant } from '../../test/texte.ts'
import { toucher } from '../../test/toucher.ts'
import { EcranSurvie } from './EcranSurvie.tsx'
import { DUREE_DU_PASSAGE_MS } from './PassagePalier.tsx'

/**
 * Une Survie reproductible de 40 Duels, tirée d'avance avec le vrai tirage (graine 5) : le faux `tirerSuivant` les
 * rend l'un après l'autre, comme l'application les tirerait. `bossThematique` : le Boss du Palier 1 est thématique.
 */
function survieDeTest(bossThematique = false) {
  const hasard = hasardReproductible(5)
  const duels: DuelDeSurvie[] = []
  let tour: TourDesBoss = {}
  for (let index = 0; index < 40; index++) {
    const tire = tirerDuelDeSurvie({
      index,
      precedents: duels,
      gestes: GESTES_CALCULES,
      thematiques: DUELS_THEMATIQUES,
      coefficients: CALIBRAGE.coefficients,
      tourDesBoss: tour,
      probabiliteBossThematique: bossThematique ? 1 : 0,
      hasard,
    })
    duels.push(tire.duel)
    tour = tire.tourDesBoss
  }
  const tirerSuivant = vi.fn((index: number) => duels[index])
  return { duels, tirerSuivant }
}

/** Joue le Duel affiché comme un joueur : clique sur une carte, puis sur le bouton de suite. */
function jouer(duel: DuelDeSurvie, bien: boolean) {
  const cible = bien ? plusEmetteur(duel) : moinsEmetteur(duel)
  fireEvent.click(screen.getByRole('button', { name: contenant(cible.titre) }))
  fireEvent.click(screen.getByRole('button', { name: bien ? 'Duel suivant →' : 'Voir ma Survie' }))
}

/** Ferme l'annonce du Boss, comme le bouton « Affronter le Boss ». */
const affronterLeBoss = () => fireEvent.click(screen.getByRole('button', { name: 'Affronter le boss' }))

describe("La Survie à l'écran : les Duels", () => {
  it('commence au Palier 1, en difficulté facile, sans Duel gagné', () => {
    const { duels, tirerSuivant } = survieDeTest()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
    expect(screen.getByText('Palier 1')).toBeInTheDocument()
    expect(screen.getByText('facile')).toBeInTheDocument()
    expect(screen.getByText(/0 d'affilée/)).toBeInTheDocument()
  })

  it('place le focus sur la position dès le lancement, comme à chaque nouveau Duel (#236)', async () => {
    const { duels, tirerSuivant } = survieDeTest()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
    await waitFor(() => expect(document.activeElement).toHaveTextContent(/^Palier 1/))
  })

  it("demande le Duel suivant à chaque Duel gagné, et compte les Duels d'affilée", () => {
    const { duels, tirerSuivant } = survieDeTest()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
    jouer(duels[0], true)
    expect(tirerSuivant).toHaveBeenCalledWith(1, [duels[0]])
    expect(screen.getByText(/1 d'affilée/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: contenant(duels[1].a.titre) })).toBeEnabled()
  })

  it("ne tire qu'un seul Duel suivant, même sur un double clic", () => {
    const { duels, tirerSuivant } = survieDeTest()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: contenant(plusEmetteur(duels[0]).titre) }))
    const suite = screen.getByRole('button', { name: 'Duel suivant →' })
    fireEvent.click(suite)
    fireEvent.click(suite)
    expect(tirerSuivant).toHaveBeenCalledTimes(1)
  })

  it("signale chaque réponse, avec le score, pour qu'elle soit gardée aussitôt", () => {
    const { duels, tirerSuivant } = survieDeTest()
    const onReponse = vi.fn()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onReponse={onReponse} onRejouer={() => {}} />)
    jouer(duels[0], true)
    fireEvent.click(screen.getByRole('button', { name: contenant(moinsEmetteur(duels[1]).titre) }))
    expect(onReponse).toHaveBeenNthCalledWith(1, plusEmetteur(duels[0]).id, duels[0], true, 1)
    expect(onReponse).toHaveBeenNthCalledWith(2, moinsEmetteur(duels[1]).id, duels[1], false, 1)
  })

  it('reprend une Survie interrompue au même Duel', () => {
    const { duels, tirerSuivant } = survieDeTest()
    const reponses = duels.slice(0, 3).map((d) => plusEmetteur(d).id)
    render(<EcranSurvie duels={duels.slice(0, 4)} reponsesInitiales={reponses} record={null} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
    expect(screen.getByText(/3 d'affilée/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: contenant(duels[3].a.titre) })).toBeEnabled()
    expect(tirerSuivant).not.toHaveBeenCalled()
  })

  it('montre le record à battre, puis « Record battu ! » une fois dépassé', () => {
    const { duels, tirerSuivant } = survieDeTest()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={2} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
    expect(screen.getByText(/0 d'affilée · record 2/)).toBeInTheDocument()
    for (let i = 0; i < 3; i++) jouer(duels[i], true)
    expect(screen.getByText('🏆 Record battu ! (+1)')).toBeInTheDocument()
  })
})

describe("La Survie à l'écran : le Boss et le passage de Palier", () => {
  it('annonce le Boss au hasard en plein écran, avec son enjeu', () => {
    const { duels, tirerSuivant } = survieDeTest()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
    for (let i = 0; i < 5; i++) jouer(duels[i], true)
    const annonce = screen.getByRole('dialog', { name: /Boss/ })
    expect(annonce).toHaveTextContent('Palier 1 · Duel 6')
    expect(annonce).toHaveTextContent('Plus difficile que tous les duels jusqu\'ici. Réussis-le pour passer au palier 2.')
    affronterLeBoss()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Boss')).toBeInTheDocument()
  })

  it('annonce un Boss thématique avec son titre et son accroche', () => {
    const { duels, tirerSuivant } = survieDeTest(true)
    render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
    for (let i = 0; i < 5; i++) jouer(duels[i], true)
    const annonce = screen.getByRole('dialog', { name: /Boss/ })
    expect(annonce).toHaveTextContent(duels[5].thematique!.titre)
    expect(annonce).toHaveTextContent(duels[5].thematique!.accroche)
    expect(annonce).toHaveTextContent('Réussis ce duel pour passer au palier 2.')
  })

  it("après un Boss battu, annonce le Palier suivant avec l'une de ses phrases, puis passe au Duel suivant", () => {
    const { duels, tirerSuivant } = survieDeTest()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onRejouer={() => {}} hasard={() => 0} />)
    for (let i = 0; i < 5; i++) jouer(duels[i], true)
    affronterLeBoss()
    jouer(duels[5], true)
    expect(screen.getByRole('heading', { name: 'Palier 2' })).toBeInTheDocument()
    expect(screen.getByText(PHRASES_DE_PALIER[2][0])).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: "C'est parti →" }))
    expect(screen.getByText('Palier 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: contenant(duels[6].a.titre) })).toBeEnabled()
  })

  it('Entrée passe le Palier, comme « C\'est parti → », sans attendre la fin de la barre', () => {
    const { duels, tirerSuivant } = survieDeTest()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
    for (let i = 0; i < 5; i++) jouer(duels[i], true)
    affronterLeBoss()
    jouer(duels[5], true)
    // Le focus est sur le titre « Palier 2 », comme à l'arrivée sur l'écran.
    const titre = screen.getByRole('heading', { name: 'Palier 2' })
    expect(titre).toHaveFocus()
    // Une touche tenue enfoncée (la même que celle qui a quitté la révélation) ne saute pas l'écran.
    fireEvent.keyDown(titre, { key: 'Enter', repeat: true })
    expect(screen.getByRole('heading', { name: 'Palier 2' })).toBeInTheDocument()
    fireEvent.keyDown(titre, { key: 'Enter' })
    expect(screen.queryByRole('heading', { name: 'Palier 2' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: contenant(duels[6].a.titre) })).toBeEnabled()
  })

  it('passe seul au Duel suivant au bout de 3,2 s, sauf si le joueur demande à attendre', () => {
    vi.useFakeTimers()
    try {
      const { duels, tirerSuivant } = survieDeTest()
      const premier = render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
      for (let i = 0; i < 5; i++) jouer(duels[i], true)
      affronterLeBoss()
      jouer(duels[5], true)
      act(() => vi.advanceTimersByTime(DUREE_DU_PASSAGE_MS))
      expect(screen.queryByRole('heading', { name: 'Palier 2' })).not.toBeInTheDocument()
      premier.unmount()

      render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
      for (let i = 0; i < 5; i++) jouer(duels[i], true)
      affronterLeBoss()
      jouer(duels[5], true)
      fireEvent.click(screen.getByRole('button', { name: 'Attendre' }))
      act(() => vi.advanceTimersByTime(DUREE_DU_PASSAGE_MS * 3))
      expect(screen.getByRole('heading', { name: 'Palier 2' })).toBeInTheDocument()
      // « Attendre » a disparu : le focus est sur « C'est parti → », pas perdu en haut de page.
      expect(screen.queryByRole('button', { name: 'Attendre' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: "C'est parti →" })).toHaveFocus()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe("La Survie à l'écran : la fin à la première erreur", () => {
  it('finit à la première erreur : score, message et Duel raté, sans le Palier atteint', () => {
    const { duels, tirerSuivant } = survieDeTest()
    const onTerminee = vi.fn()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onTerminee={onTerminee} onRejouer={() => {}} />)
    for (let i = 0; i < 3; i++) jouer(duels[i], true)
    jouer(duels[3], false)
    expect(screen.getByRole('heading', { name: 'Survie terminée' })).toBeInTheDocument()
    expect(screen.queryByText(/Palier \d+ atteint/)).not.toBeInTheDocument()
    expect(screen.getByText('Fin de course au duel 4, avant le premier boss. La prochaine sera la bonne !')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: "Le duel qui t'a eu" })).toBeInTheDocument()
    expect(onTerminee).toHaveBeenCalledWith(3)
    // Le Duel raté n'a pas tiré de Duel suivant.
    expect(tirerSuivant).toHaveBeenCalledTimes(3)
  })

  it('dit quand le Boss a eu raison du joueur, et compare au record', () => {
    const { duels, tirerSuivant } = survieDeTest()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={12} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
    for (let i = 0; i < 5; i++) jouer(duels[i], true)
    affronterLeBoss()
    jouer(duels[5], false)
    expect(screen.getByText('Le boss du palier 1 a eu raison de toi.')).toBeInTheDocument()
    expect(screen.getByText("Ton record : 12 duels d'affilée")).toBeInTheDocument()
  })

  it('fête un nouveau record', () => {
    const { duels, tirerSuivant } = survieDeTest()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={1} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
    for (let i = 0; i < 3; i++) jouer(duels[i], true)
    jouer(duels[3], false)
    expect(screen.getByText("🏆 Nouveau record ! (ancien : 1 duel d'affilée)")).toBeInTheDocument()
  })

  it('réduit le Récapitulatif aux 10 derniers Duels au-delà de 10, et les montre tous à la demande', () => {
    const { duels, tirerSuivant } = survieDeTest()
    const reponses = [...duels.slice(0, 13).map((d) => plusEmetteur(d).id), moinsEmetteur(duels[13]).id]
    render(<EcranSurvie duels={duels.slice(0, 14)} reponsesInitiales={reponses} record={null} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
    expect(screen.getByRole('heading', { name: 'Survie terminée' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Duel 1 ?\(/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Duel 14 ?\(raté\)/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Voir les 14 duels' }))
    expect(screen.getByRole('button', { name: /^Duel 1 ?\(réussi\)/ })).toBeInTheDocument()
  })

  it('propose de rejouer une Survie', () => {
    const { duels, tirerSuivant } = survieDeTest()
    const onRejouer = vi.fn()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onRejouer={onRejouer} />)
    jouer(duels[0], false)
    fireEvent.click(screen.getByRole('button', { name: 'Rejouer une Survie' }))
    expect(onRejouer).toHaveBeenCalled()
  })
})

describe("La Survie à l'écran : un double appui (issue 222)", () => {
  // L'heure est arrêtée : chaque toucher arrive exactement au moment dit, compté depuis le dernier changement d'écran.
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("sur « Duel suivant », ne répond pas au Duel d'après", () => {
    const { duels, tirerSuivant } = survieDeTest()
    const onReponse = vi.fn()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onReponse={onReponse} onRejouer={() => {}} />)
    jouer(duels[0], true)
    const carte = screen.getByRole('button', { name: contenant(plusEmetteur(duels[1]).titre) })
    toucher(carte, 120)
    expect(onReponse).toHaveBeenCalledTimes(1)
    toucher(carte, 500)
    expect(onReponse).toHaveBeenCalledTimes(2)
  })

  it('au passage du Palier : ni le passage, ni le Boss, ni le Duel qui suit ne sont sautés', () => {
    const { duels, tirerSuivant } = survieDeTest()
    render(<EcranSurvie duels={duels.slice(0, 1)} record={null} tirerSuivant={tirerSuivant} onRejouer={() => {}} />)
    for (let i = 0; i < 5; i++) jouer(duels[i], true)
    // « Affronter le Boss », puis un second appui sur la carte qui était dessous.
    vi.advanceTimersByTime(5000)
    affronterLeBoss()
    toucher(screen.getByRole('button', { name: contenant(plusEmetteur(duels[5]).titre) }), 120)
    expect(screen.queryByRole('button', { name: 'Duel suivant →' })).not.toBeInTheDocument()
    // « Duel suivant » après le Boss, puis un second appui sur « C'est parti → ».
    jouer(duels[5], true)
    const parti = screen.getByRole('button', { name: "C'est parti →" })
    toucher(parti, 120)
    expect(screen.getByRole('heading', { name: 'Palier 2' })).toBeInTheDocument()
    // « C'est parti → », puis un second appui sur une carte du Palier 2.
    toucher(parti, 500)
    expect(screen.queryByRole('heading', { name: 'Palier 2' })).not.toBeInTheDocument()
    toucher(screen.getByRole('button', { name: contenant(duels[6].a.titre) }), 120)
    expect(screen.queryByRole('button', { name: 'Duel suivant →' })).not.toBeInTheDocument()
  })
})
