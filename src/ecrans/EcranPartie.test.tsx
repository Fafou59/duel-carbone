import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GESTES_CALCULES } from '../donnees/index.ts'
import { plusEmetteur, moinsEmetteur } from '../domaine/duel.ts'
import { hasardReproductible } from '../domaine/hasard.ts'
import { genererPartie } from '../domaine/generateur.ts'
import { AFFILEE_MINIMUM, ALLUMAGE_MS, DERNIER_DUEL_MS } from './animations-partie.ts'
import { EcranPartie } from './EcranPartie.tsx'
import { contenant } from '../test/texte.ts'
import { toucher } from '../test/toucher.ts'

// Une Partie reproductible : toujours les mêmes 10 Duels, tirés avec la graine 3.
const DUELS = genererPartie({ gestes: GESTES_CALCULES, hasard: hasardReproductible(3) })

/** Le score de l'en-tête (« Score : 3 », le nombre à part, pour son bond). */
const score = () => screen.getByText(/^Score :/)

/** Joue un Duel comme un joueur : clique sur une carte, puis sur le bouton de suite. */
const jouerDuel = (index: number, bien: boolean) => {
  const duel = DUELS[index]
  const cible = bien ? plusEmetteur(duel) : moinsEmetteur(duel)
  fireEvent.click(screen.getByRole('button', { name: contenant(cible.titre) }))
  fireEvent.click(screen.getByRole('button', { name: index === 9 ? 'Voir mon score' : 'Duel suivant →' }))
}

describe('Une Partie de 10 Duels', () => {
  it('commence au Duel 1/10, en difficulté facile', () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
    expect(screen.getByText('facile')).toBeInTheDocument()
    expect(score()).toHaveTextContent('Score : 0')
  })

  it('propose « Duel suivant » seulement après le choix', () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Duel suivant →' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: contenant(DUELS[0].a.titre) }))
    expect(screen.getByRole('button', { name: 'Duel suivant →' })).toBeInTheDocument()
  })

  it('avance au Duel suivant et met à jour le score', () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    jouerDuel(0, true)
    expect(screen.getByText('Duel 2/10')).toBeInTheDocument()
    expect(score()).toHaveTextContent('Score : 1')
    expect(screen.getByRole('button', { name: contenant(DUELS[1].a.titre) })).toBeEnabled()
  })

  it('suit la difficulté attendue : moyen au Duel 4, ultime au Duel 10', () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    for (let i = 0; i < 3; i++) jouerDuel(i, true)
    expect(screen.getByText('moyen')).toBeInTheDocument()
    for (let i = 3; i < 9; i++) jouerDuel(i, true)
    expect(screen.getByText('Duel 10/10')).toBeInTheDocument()
    expect(screen.getByText('ultime')).toBeInTheDocument()
  })

  it('se termine sur le score après 10 Duels', () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    for (let i = 0; i < 10; i++) jouerDuel(i, i < 7)
    expect(screen.getByRole('heading', { name: 'Partie terminée !' })).toBeInTheDocument()
    expect(screen.getByText('7')).toBeInTheDocument()
    expect(screen.queryByText(/Duel \d+\/10/)).not.toBeInTheDocument()
  })

  it('signale la fin de la Partie avec le score et les Gestes choisis, une seule fois', () => {
    const onTerminee = vi.fn()
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} onTerminee={onTerminee} />)
    for (let i = 0; i < 10; i++) jouerDuel(i, i < 6)
    expect(onTerminee).toHaveBeenCalledOnce()
    const [score, choix] = onTerminee.mock.calls[0]
    expect(score).toBe(6)
    // Un Geste choisi par Duel, dans l'ordre : c'est ce que le jeu envoie au serveur du Rang du jour.
    expect(choix).toHaveLength(10)
    choix.forEach((id: string, i: number) => expect([DUELS[i].a.id, DUELS[i].b.id]).toContain(id))
  })

  it("est terminée dès la dixième réponse, avant « Voir mon score », qui ne fait qu'afficher l'écran de fin (issue 223)", () => {
    const onTerminee = vi.fn()
    const onEcranDeFin = vi.fn()
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} onTerminee={onTerminee} onEcranDeFin={onEcranDeFin} />)
    for (let i = 0; i < 9; i++) jouerDuel(i, true)
    expect(onTerminee).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: contenant(plusEmetteur(DUELS[9]).titre) }))
    expect(onTerminee).toHaveBeenCalledExactlyOnceWith(10, DUELS.map((duel) => plusEmetteur(duel).id))
    expect(onEcranDeFin).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Voir mon score' }))
    expect(onEcranDeFin).toHaveBeenCalledOnce()
    expect(onTerminee).toHaveBeenCalledOnce()
  })

  it('propose de rejouer à la fin', () => {
    const onRejouer = vi.fn()
    render(<EcranPartie duels={DUELS} onRejouer={onRejouer} />)
    for (let i = 0; i < 10; i++) jouerDuel(i, true)
    fireEvent.click(screen.getByRole('button', { name: 'Rejouer' }))
    expect(onRejouer).toHaveBeenCalledOnce()
  })

  it('passe au Duel suivant avec la touche Entrée, une fois le choix fait', () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    fireEvent.keyDown(document.body, { key: 'Enter' })
    expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: contenant(DUELS[0].a.titre) }))
    fireEvent.keyDown(document.body, { key: 'Enter' })
    expect(screen.getByText('Duel 2/10')).toBeInTheDocument()
  })

  it("consomme la touche Entrée qui passe au Duel suivant : elle ne déclenche rien d'autre (Firefox)", () => {
    // Firefox active un bouton avec Entrée un instant après l'appui (événement « keypress ») :
    // sans cela, l'Entrée qui ouvre un Duel thématique « cliquait » aussitôt « Au Duel ! » et fermait l'annonce.
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: contenant(DUELS[0].a.titre) }))
    const nonAnnulee = fireEvent.keyDown(document.body, { key: 'Enter' })
    expect(screen.getByText('Duel 2/10')).toBeInTheDocument()
    expect(nonAnnulee).toBe(false)
  })

  it('mène au score avec Entrée après le dernier Duel', () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    for (let i = 0; i < 9; i++) jouerDuel(i, true)
    fireEvent.click(screen.getByRole('button', { name: contenant(DUELS[9].a.titre) }))
    fireEvent.keyDown(document.body, { key: 'Enter' })
    expect(screen.getByRole('heading', { name: 'Partie terminée !' })).toBeInTheDocument()
  })

  it('laisse Entrée à son rôle habituel sur un lien, et ignore une touche maintenue', () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: contenant(DUELS[0].a.titre) }))
    fireEvent.keyDown(screen.getAllByRole('link')[0], { key: 'Enter' })
    fireEvent.keyDown(document.body, { key: 'Enter', repeat: true })
    expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
  })

  it('place le focus sur « Duel 1/10 » dès le lancement (#236)', async () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    await waitFor(() => expect(screen.getByText('Duel 1/10')).toHaveFocus())
  })

  it('garde le focus sur la carte choisie, qui ne fait plus rien, et Entrée passe au Duel suivant (#236)', () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    const choisie = screen.getByRole('button', { name: contenant(DUELS[0].a.titre) })
    choisie.focus()
    fireEvent.click(choisie)
    expect(choisie).toHaveFocus()
    fireEvent.keyDown(choisie, { key: 'Enter' })
    expect(screen.getByText('Duel 2/10')).toHaveFocus()
  })

  it('remonte en haut de page et place le focus sur la position à chaque nouveau Duel', () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    jouerDuel(0, true)
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 })
    expect(screen.getByText('Duel 2/10')).toHaveFocus()
  })
})

describe('Les icônes du Duel suivant', () => {
  /** Les icônes que le navigateur a été invité à télécharger à l'avance (<link rel="preload">). */
  const prechargees = () =>
    [...document.head.querySelectorAll('link[rel="preload"][as="image"]')].map((l) => l.getAttribute('href'))

  it("sont téléchargées pendant le Duel en cours, pour s'afficher sans attendre", () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    expect(prechargees()).toEqual(
      expect.arrayContaining([`/icones/${DUELS[1].a.id}.svg`, `/icones/${DUELS[1].b.id}.svg`]),
    )
  })
})

describe('Un Duel thématique dans la Partie', () => {
  // La même Partie, où le Duel 3 devient un Duel thématique (il a ses textes rédigés à la main).
  const TEXTES = {
    titre: 'Le match des mangues',
    accroche: 'Même fruit, même poids… mais pas le même voyage.',
    texte: 'Tout se joue pendant le voyage.',
  }
  const AVEC_THEMATIQUE = DUELS.map((duel, i) => (i === 2 ? { ...duel, thematique: TEXTES } : duel))
  const segmentsThematiques = (conteneur: HTMLElement) =>
    conteneur.querySelectorAll('.progression__segment--thematique').length

  it("ne se devine pas avant d'y arriver", () => {
    const { container } = render(<EcranPartie duels={AVEC_THEMATIQUE} onRejouer={() => {}} />)
    jouerDuel(0, true)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(segmentsThematiques(container)).toBe(0)
  })

  it("s'annonce en arrivant dessus, avec son étiquette et sa case dans la barre", () => {
    const { container } = render(<EcranPartie duels={AVEC_THEMATIQUE} onRejouer={() => {}} />)
    jouerDuel(0, true)
    jouerDuel(1, true)
    expect(screen.getByRole('dialog', { name: 'Duel thématique' })).toBeInTheDocument()
    expect(screen.getByText('thématique')).toBeInTheDocument()
    expect(segmentsThematiques(container)).toBe(1)
  })

  it('annonce son titre et son accroche, sans donner la réponse', () => {
    render(<EcranPartie duels={AVEC_THEMATIQUE} onRejouer={() => {}} />)
    jouerDuel(0, true)
    jouerDuel(1, true)
    const annonce = within(screen.getByRole('dialog', { name: 'Duel thématique' }))
    expect(annonce.getByText(TEXTES.titre)).toBeInTheDocument()
    expect(annonce.getByText(TEXTES.accroche)).toBeInTheDocument()
    expect(annonce.queryByText(TEXTES.texte)).not.toBeInTheDocument()
  })

  it("prend tout l'écran, comme le Boss : un toucher ne la ferme pas (un doigt encore en route vers les cartes)", () => {
    render(<EcranPartie duels={AVEC_THEMATIQUE} onRejouer={() => {}} />)
    jouerDuel(0, true)
    jouerDuel(1, true)
    const annonce = screen.getByRole('dialog', { name: 'Duel thématique' })
    fireEvent.click(annonce)
    expect(annonce).toHaveAttribute('open')
    fireEvent.click(screen.getByRole('button', { name: 'Au duel !' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('explique le piège après la réponse, avec son texte rédigé à la main', () => {
    render(<EcranPartie duels={AVEC_THEMATIQUE} onRejouer={() => {}} />)
    jouerDuel(0, true)
    jouerDuel(1, true)
    fireEvent.click(screen.getByRole('button', { name: 'Au duel !' }))
    expect(screen.queryByText(TEXTES.texte)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: contenant(plusEmetteur(DUELS[2]).titre) }))
    expect(within(screen.getByRole('region', { name: 'Explication' })).getByText(TEXTES.texte)).toBeInTheDocument()
  })

  it("garde les touches 1 et 2 pour l'annonce tant qu'elle est ouverte", () => {
    render(<EcranPartie duels={AVEC_THEMATIQUE} onRejouer={() => {}} />)
    jouerDuel(0, true)
    jouerDuel(1, true)
    fireEvent.keyDown(screen.getByRole('button', { name: 'Au duel !' }), { key: '1' })
    expect(screen.queryByRole('button', { name: 'Duel suivant →' })).not.toBeInTheDocument()
  })

  it("se joue une fois l'annonce fermée, et garde sa case bleue ensuite", () => {
    const { container } = render(<EcranPartie duels={AVEC_THEMATIQUE} onRejouer={() => {}} />)
    jouerDuel(0, true)
    jouerDuel(1, true)
    fireEvent.click(screen.getByRole('button', { name: 'Au duel !' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Duel 3/10')).toHaveFocus()
    jouerDuel(2, true)
    expect(screen.getByText('Duel 4/10')).toBeInTheDocument()
    expect(screen.getByText('moyen')).toBeInTheDocument()
    expect(segmentsThematiques(container)).toBe(1)
  })
})

describe('La Partie du jour : reprise, mémoire de chaque réponse, fin sans « Rejouer »', () => {
  it('reprend une Partie interrompue au Duel suivant, avec le score déjà acquis', () => {
    const dejaDonnees = [plusEmetteur(DUELS[0]).id, moinsEmetteur(DUELS[1]).id, plusEmetteur(DUELS[2]).id]
    render(<EcranPartie duels={DUELS} reponsesInitiales={dejaDonnees} onRejouer={() => {}} />)
    expect(screen.getByText('Duel 4/10')).toBeInTheDocument()
    expect(score()).toHaveTextContent('Score : 2')
  })

  it("signale chaque réponse dès qu'elle est donnée, pour pouvoir reprendre plus tard", () => {
    const onReponse = vi.fn()
    render(<EcranPartie duels={DUELS} onReponse={onReponse} onRejouer={() => {}} />)
    jouerDuel(0, true)
    jouerDuel(1, false)
    expect(onReponse.mock.calls.map(([id]) => id)).toEqual([plusEmetteur(DUELS[0]).id, moinsEmetteur(DUELS[1]).id])
  })

  it("ne signale pas à nouveau les réponses d'une Partie reprise", () => {
    const onReponse = vi.fn()
    render(<EcranPartie duels={DUELS} reponsesInitiales={[plusEmetteur(DUELS[0]).id]} onReponse={onReponse} onRejouer={() => {}} />)
    expect(onReponse).not.toHaveBeenCalled()
  })

  it('termine sur son propre titre et propose la Partie libre plutôt que « Rejouer »', () => {
    const toutes = DUELS.map((d) => plusEmetteur(d).id)
    render(
      <EcranPartie
        duels={DUELS}
        reponsesInitiales={toutes}
        fin={{ partieDuJour: { numero: 12, serie: 3 } }}
        onRejouer={() => {}}
      />,
    )
    expect(screen.getByRole('heading', { name: 'Duel du jour n° 12' })).toBeInTheDocument()
    expect(screen.getByText(/Série : 3 jours/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: "S'entraîner" })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rejouer' })).not.toBeInTheDocument()
  })
})

describe('Les animations de la Partie', () => {
  const choisirBien = (index: number) =>
    fireEvent.click(screen.getByRole('button', { name: contenant(plusEmetteur(DUELS[index]).titre) }))
  const reduireLesAnimations = () =>
    vi.stubGlobal('matchMedia', (requete: string) => ({ matches: requete.includes('reduce') }))

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("compte le point dans l'en-tête quand le bon Geste s'allume, pas avant : il ne trahit pas la réponse", () => {
    vi.useFakeTimers()
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    choisirBien(0)
    expect(score()).toHaveTextContent('Score : 0')
    act(() => vi.advanceTimersByTime(ALLUMAGE_MS))
    expect(score()).toHaveTextContent('Score : 1')
  })

  it('compte le point tout de suite si le joueur a demandé à réduire les animations', () => {
    reduireLesAnimations()
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    choisirBien(0)
    expect(score()).toHaveTextContent('Score : 1')
  })

  it(`encourage à partir de ${AFFILEE_MINIMUM} bonnes réponses d'affilée`, () => {
    vi.useFakeTimers()
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    jouerDuel(0, true)
    choisirBien(1)
    act(() => vi.advanceTimersByTime(ALLUMAGE_MS))
    expect(screen.queryByText(/d'affilée/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Duel suivant →' }))
    choisirBien(2)
    expect(screen.queryByText(/d'affilée/)).not.toBeInTheDocument()
    act(() => vi.advanceTimersByTime(ALLUMAGE_MS))
    expect(screen.getByText("🔥 3 d'affilée !")).toBeInTheDocument()
    // Une erreur remet le compte à zéro.
    fireEvent.click(screen.getByRole('button', { name: 'Duel suivant →' }))
    fireEvent.click(screen.getByRole('button', { name: contenant(moinsEmetteur(DUELS[3]).titre) }))
    act(() => vi.advanceTimersByTime(ALLUMAGE_MS))
    expect(screen.queryByText(/d'affilée/)).not.toBeInTheDocument()
  })

  it('annonce le dernier duel en arrivant au 10e, le temps de son animation', () => {
    vi.useFakeTimers()
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    for (let i = 0; i < 8; i++) jouerDuel(i, true)
    expect(screen.queryByText('Dernier duel')).not.toBeInTheDocument()
    jouerDuel(8, true)
    expect(screen.getByText('Dernier duel')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(DERNIER_DUEL_MS))
    expect(screen.queryByText('Dernier duel')).not.toBeInTheDocument()
  })

  it("n'annonce pas le dernier duel s'il est thématique (il a déjà son annonce), ni sans animations", () => {
    const avecDernierThematique = DUELS.map((duel, i) =>
      i === 9 ? { ...duel, thematique: { titre: 'Un titre', accroche: 'Une accroche', texte: 'Un texte' } } : duel,
    )
    const { unmount } = render(<EcranPartie duels={avecDernierThematique} onRejouer={() => {}} />)
    for (let i = 0; i < 9; i++) jouerDuel(i, true)
    expect(screen.getByRole('dialog', { name: 'Duel thématique' })).toBeInTheDocument()
    expect(screen.queryByText('Dernier duel')).not.toBeInTheDocument()
    unmount()

    reduireLesAnimations()
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    for (let i = 0; i < 9; i++) jouerDuel(i, true)
    expect(screen.getByText('Duel 10/10')).toBeInTheDocument()
    expect(screen.queryByText('Dernier duel')).not.toBeInTheDocument()
  })
})

describe('Un double appui sur « Duel suivant » (issue 222)', () => {
  // L'heure est arrêtée : chaque toucher arrive exactement au moment dit, compté depuis le dernier changement d'écran.
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  const carte = (index: number) => screen.getByRole('button', { name: contenant(DUELS[index].a.titre) })

  it("ne répond pas au Duel d'après, mais laisse passer un toucher voulu une demi-seconde plus tard", () => {
    const onReponse = vi.fn()
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} onReponse={onReponse} />)
    jouerDuel(0, true)
    toucher(carte(1), 120)
    toucher(carte(1), 250)
    expect(onReponse).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Duel suivant →' })).not.toBeInTheDocument()
    toucher(carte(1), 500)
    expect(onReponse).toHaveBeenCalledTimes(2)
  })

  it("n'ouvre pas un lien du pied de page", () => {
    render(
      <>
        <EcranPartie duels={DUELS} onRejouer={() => {}} />
        <footer>
          <a href="#en-savoir-plus">En savoir plus</a>
        </footer>
      </>,
    )
    jouerDuel(0, true)
    const lien = screen.getByRole('link', { name: 'En savoir plus' })
    expect(toucher(lien, 120)).toBe(false)
    expect(toucher(lien, 500)).toBe(true)
  })

  it("ne freine pas l'arrivée dans la Partie : un toucher y répond tout de suite", () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    toucher(carte(0), 0)
    expect(screen.getByRole('button', { name: 'Duel suivant →' })).toBeInTheDocument()
  })

  it('ne freine jamais le clavier : ni 1 et 2, ni Entrée sur une carte', () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    jouerDuel(0, true)
    fireEvent.keyDown(window, { key: '1' })
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(screen.getByText('Duel 3/10')).toBeInTheDocument()
    // Entrée sur une carte : le navigateur envoie un clic sans appui (detail: 0).
    toucher(carte(2), 0, { detail: 0 })
    expect(screen.getByRole('button', { name: 'Duel suivant →' })).toBeInTheDocument()
  })

  it('« Au duel ! » : le second appui ne répond pas au Duel thématique qui était dessous', () => {
    const duels = DUELS.map((d, i) => (i === 0 ? { ...d, thematique: { titre: 'Un titre', accroche: 'Une accroche', texte: 'Un texte' } } : d))
    render(<EcranPartie duels={duels} onRejouer={() => {}} />)
    vi.advanceTimersByTime(5000)
    fireEvent.click(screen.getByRole('button', { name: 'Au duel !' }))
    toucher(carte(0), 120)
    expect(screen.queryByRole('button', { name: 'Duel suivant →' })).not.toBeInTheDocument()
    toucher(carte(0), 500)
    expect(screen.getByRole('button', { name: 'Duel suivant →' })).toBeInTheDocument()
  })
})
