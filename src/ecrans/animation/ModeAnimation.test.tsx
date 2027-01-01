import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CALIBRAGE, chargerCalendrier, GESTES_CALCULES } from '../../donnees/index.ts'
import { CONSEILS } from '../../donnees/conseils.ts'
import { DUELS_THEMATIQUES } from '../../donnees/duels-thematiques.ts'
import { pairesDesDerniersJours } from '../../domaine/calendrier.ts'
import { cleDuCode, moinsEmetteur, plusEmetteur } from '../../domaine/duel.ts'
import { genererPartie } from '../../domaine/generateur.ts'
import { hasardReproductible } from '../../domaine/hasard.ts'
import { ajouterParticipant, avancerSeance, creerSeance, repondre, type EtatSeance } from '../../domaine/seance.ts'
import { preparerLesVues, type MessageDuClient, type MessageDuServeur } from '../../domaine/seance-messages.ts'
import { creerMemoire } from '../../navigateur/memoire.ts'
import { creerMemoireDeSeance } from '../../navigateur/memoire-seance.ts'
import type { EtatDeConnexion, ServeurDesSeances } from '../../navigateur/seance.ts'
import { lancerEclat } from '../../composants/eclat.ts'
import { allumage, CARTE_THEMATIQUE_MS, CLASSEMENT_MS, GLISSEMENT_MS, momentsDuPodium, MONTEE_DES_SCORES_MS, PODIUM_MS, REVELATION_MS } from './animations.ts'
import { DELAI_DE_REVELATION_MS } from './EcranSeance.tsx'
import { DELAI_DU_CALENDRIER_MS, ModeAnimation } from './ModeAnimation.tsx'

// jsdom ne dessine pas : on regarde seulement quand les confettis partent.
vi.mock('../../composants/eclat.ts', () => ({ lancerEclat: vi.fn(() => () => {}) }))

const CODE = 'K7RM4P'
const JETON = 'jeton-de-l-animateur-0123456789abcdef'
const DUELS = genererPartie({
  gestes: GESTES_CALCULES,
  thematiques: DUELS_THEMATIQUES,
  forcerThematique: true,
  coefficients: CALIBRAGE.coefficients,
  hasard: hasardReproductible(5),
})

/** Un faux serveur : il enregistre les créations et les commandes, et le test lui fait envoyer des vues. */
function fauxServeur({ creation = { code: CODE, jetonAnimateur: JETON } as { code: string; jetonAnimateur: string } | null } = {}) {
  const commandes: MessageDuClient[] = []
  let ecouter: ((m: MessageDuServeur) => void) | null = null
  let etat: ((e: EtatDeConnexion) => void) | null = null
  const serveur: ServeurDesSeances = {
    creer: vi.fn(async () => creation),
    lire: vi.fn(async () => ({ code: CODE, avecClassement: true, ouverte: true })),
    connecter: vi.fn(({ bonjour, surMessage, surEtat }) => {
      commandes.push(bonjour)
      ecouter = surMessage
      etat = surEtat ?? null
      etat?.('connecte')
      return { envoyer: (m: MessageDuClient) => (commandes.push(m), true), fermer: () => {} }
    }),
  }
  /** Le serveur envoie la vue de l'Animateur pour cet état de la Séance. */
  const montrer = (seance: EtatSeance, fermee = false) =>
    act(() => ecouter?.({ type: 'etat', vue: preparerLesVues(seance, { code: CODE, fermee }).animateur }))
  /** La connexion se coupe ('reconnexion'), puis revient ('connecte'). */
  const connexion = (e: EtatDeConnexion) => act(() => etat?.(e))
  return { serveur, commandes, montrer, connexion, envoyer: (m: MessageDuServeur) => act(() => ecouter?.(m)) }
}

/** Un stockage en mémoire, comme le localStorage d'un navigateur neuf. */
function stockage() {
  const donnees = new Map<string, string>()
  return { getItem: (cle: string) => donnees.get(cle) ?? null, setItem: (cle: string, valeur: string) => void donnees.set(cle, valeur) }
}
const memoires = () => ({ memoire: creerMemoire(stockage()), memoireSeance: creerMemoireDeSeance(stockage()) })

function salle(): EtatSeance {
  let etat = creerSeance({ duels: DUELS })
  for (const pseudo of ['Camille', 'Léo', 'Inès']) {
    const arrivee = ajouterParticipant(etat, pseudo)
    if ('etat' in arrivee) etat = arrivee.etat
  }
  return etat
}
const avancer = (etat: EtatSeance, conseil: string | null = null) => avancerSeance(etat, etat.etape, conseil)

describe("l'écran de création du Mode animation", () => {
  it('crée la Séance en un clic, avec 10 Duels tirés ici, dont un Duel thématique', async () => {
    const { serveur } = fauxServeur()
    const { memoire, memoireSeance } = memoires()
    render(<ModeAnimation serveur={serveur} memoire={memoire} memoireSeance={memoireSeance} hasard={hasardReproductible(1)} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Animer une séance' })).toBeInTheDocument()
    expect(screen.getByText('Projette les duels, chacun répond sur son téléphone.')).toBeInTheDocument()
    expect(screen.getByText(/Pseudos et réponses effacés sous 24 h/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mentions légales' })).toHaveAttribute('href', '/mentions-legales')
    // Le Classement est systématique (issue 179) : plus rien à choisir.
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Créer la séance' }))

    await waitFor(() => expect(serveur.connecter).toHaveBeenCalled())
    const demande = vi.mocked(serveur.creer).mock.calls[0][0]
    expect(Object.keys(demande)).toEqual(['duels'])
    expect(demande.duels).toHaveLength(10)
    const thematiques = new Set(DUELS_THEMATIQUES.map((t) => [t.a, t.b].sort().join('|')))
    expect(demande.duels.some((code) => thematiques.has(code.split('>').sort().join('|')))).toBe(true)
    // La Séance est retenue (reprise après fermeture de l'onglet), et ses paires comptent parmi les récentes.
    expect(memoireSeance.animee()).toEqual({ code: CODE, jeton: JETON })
    expect(memoire.pairesRecentes().size).toBe(10)
  })

  describe('les Duels du jour récents (issue 226)', () => {
    const JOUR = '2027-02-01'
    /** Crée une Séance et rend les paires envoyées au serveur. */
    const pairesCreees = async (props: Partial<Parameters<typeof ModeAnimation>[0]>) => {
      const { serveur } = fauxServeur()
      const { unmount } = render(<ModeAnimation serveur={serveur} {...memoires()} aujourdhui={JOUR} {...props} />)
      fireEvent.click(screen.getByRole('button', { name: 'Créer la séance' }))
      await waitFor(() => expect(serveur.creer).toHaveBeenCalled())
      unmount()
      return vi.mocked(serveur.creer).mock.calls[0][0].duels.map(cleDuCode)
    }

    it("ne contient ni le Duel du jour ni ceux des jours récents, comme l'Entraînement", async () => {
      const duJour = new Set(pairesDesDerniersJours(await chargerCalendrier(), JOUR))
      expect(duJour.size).toBe(100)
      for (let graine = 1; graine <= 12; graine++) {
        const paires = await pairesCreees({ hasard: hasardReproductible(graine) })
        expect(paires).toHaveLength(10)
        expect(paires.filter((cle) => duJour.has(cle))).toEqual([])
      }
    })

    it("se crée même si le calendrier ne se charge pas, sans les Duels du jour joués sur l'appareil", async () => {
      const calendrier = vi.fn(() => Promise.reject(new Error('fichier absent')))
      const joues = await pairesCreees({ calendrier, hasard: hasardReproductible(1) })
      expect(joues).toHaveLength(10)

      const { memoire, memoireSeance } = memoires()
      memoire.commencerPartieDuJour(JOUR, joues.map((cle) => cle.replace('|', '>')))
      const paires = await pairesCreees({ calendrier, memoire, memoireSeance, hasard: hasardReproductible(1) })
      expect(paires).toHaveLength(10)
      expect(paires.filter((cle) => joues.includes(cle))).toEqual([])
    })

    it("n'attend pas longtemps un calendrier qui n'arrive pas", async () => {
      vi.useFakeTimers()
      try {
        const { serveur } = fauxServeur()
        render(<ModeAnimation serveur={serveur} {...memoires()} aujourdhui={JOUR} calendrier={() => new Promise(() => {})} />)
        fireEvent.click(screen.getByRole('button', { name: 'Créer la séance' }))
        await act(() => vi.advanceTimersByTimeAsync(DELAI_DU_CALENDRIER_MS - 1))
        expect(serveur.creer).not.toHaveBeenCalled()
        await act(() => vi.advanceTimersByTimeAsync(1))
        expect(serveur.creer).toHaveBeenCalledOnce()
      } finally {
        vi.useRealTimers()
      }
    })
  })

  it("dit quand la Séance n'a pas pu être créée", async () => {
    const { serveur } = fauxServeur({ creation: null })
    const mesurer = vi.fn()
    render(<ModeAnimation serveur={serveur} mesurer={mesurer} {...memoires()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Créer la séance' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/n'a pas pu être créée/)
    expect(screen.getByRole('button', { name: 'Créer la séance' })).toBeEnabled()
    // Une Séance qui n'existe pas n'est pas comptée.
    expect(mesurer).not.toHaveBeenCalled()
  })

  it("compte chaque Séance créée (mesure d'audience), sans rien d'autre", async () => {
    const { serveur } = fauxServeur()
    const mesurer = vi.fn()
    render(<ModeAnimation serveur={serveur} mesurer={mesurer} {...memoires()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Créer la séance' }))
    await waitFor(() => expect(mesurer).toHaveBeenCalledWith('seance/creee'))
    expect(mesurer).toHaveBeenCalledOnce()
  })

  it("reprend la Séance en cours après une fermeture de l'onglet, ou l'oublie si elle n'existe plus", async () => {
    const { serveur, commandes } = fauxServeur()
    const { memoire, memoireSeance } = memoires()
    memoireSeance.retenirAnimee({ code: CODE, jeton: JETON })
    const { unmount } = render(<ModeAnimation serveur={serveur} memoire={memoire} memoireSeance={memoireSeance} />)
    await waitFor(() => expect(serveur.connecter).toHaveBeenCalled())
    expect(commandes[0]).toEqual({ type: 'bonjour', role: 'animateur', jeton: JETON })
    unmount()

    vi.mocked(serveur.lire).mockResolvedValueOnce('inconnue')
    render(<ModeAnimation serveur={serveur} memoire={memoire} memoireSeance={memoireSeance} />)
    expect(await screen.findByRole('button', { name: 'Créer la séance' })).toBeInTheDocument()
    expect(memoireSeance.animee()).toBeNull()
  })
})

describe('« Comment ça marche »', () => {
  const ouvrir = () => {
    render(<ModeAnimation serveur={fauxServeur().serveur} {...memoires()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Comment ça marche' }))
    return screen.getByRole('dialog', { name: 'Comment ça marche' })
  }

  it('présente quatre vues, une image et un texte chacune', () => {
    const fenetre = ouvrir()
    expect(within(fenetre).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      "1. Affiche l'écran",
      '2. Fais entrer les participants',
      '3. Lance les duels',
      '4. Découvrez le podium',
    ])
    const vues = within(fenetre).getAllByRole('listitem')
    expect(vues).toHaveLength(4)
    for (const vue of vues) expect(vue.querySelector('svg')).not.toBeNull()
  })

  it('avance et recule avec les boutons, sans jamais sortir des bornes, puis se ferme', () => {
    const fenetre = ouvrir()
    const suivant = () => fireEvent.click(within(fenetre).getByRole('button', { name: 'Suivant →' }))
    const precedent = within(fenetre).getByRole('button', { name: '← Précédent' })
    expect(precedent).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(precedent)
    expect(within(fenetre).getByText("Étape 1 sur 4 : Affiche l'écran")).toBeInTheDocument()
    suivant()
    expect(within(fenetre).getByText('Étape 2 sur 4 : Fais entrer les participants')).toBeInTheDocument()
    suivant()
    suivant()
    expect(within(fenetre).getByText('Étape 4 sur 4 : Découvrez le podium')).toBeInTheDocument()
    fireEvent.click(within(fenetre).getByRole('button', { name: "C'est compris" }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    // Rouverte, elle repart du début.
    fireEvent.click(screen.getByRole('button', { name: 'Comment ça marche' }))
    expect(screen.getByText("Étape 1 sur 4 : Affiche l'écran")).toBeInTheDocument()
  })

  it('se parcourt avec les flèches du clavier', () => {
    const fenetre = ouvrir()
    const piste = within(fenetre).getByRole('group', { name: "Les étapes d'une séance" })
    // Dès l'ouverture : le focus est alors sur la croix, en dehors de la piste.
    fireEvent.keyDown(within(fenetre).getByRole('button', { name: 'Fermer' }), { key: 'ArrowRight' })
    expect(within(fenetre).getByText(/^Étape 2 sur 4/)).toBeInTheDocument()
    // Après un clic dans le vide, le focus n'est plus nulle part.
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(within(fenetre).getByText(/^Étape 3 sur 4/)).toBeInTheDocument()
    fireEvent.keyDown(piste, { key: 'End' })
    fireEvent.keyDown(piste, { key: 'ArrowRight' })
    expect(within(fenetre).getByText(/^Étape 4 sur 4/)).toBeInTheDocument()
    fireEvent.keyDown(piste, { key: 'ArrowLeft' })
    expect(within(fenetre).getByText(/^Étape 3 sur 4/)).toBeInTheDocument()
  })

  it("n'avance jamais toute seule", () => {
    vi.useFakeTimers()
    try {
      const fenetre = ouvrir()
      act(() => vi.advanceTimersByTime(60_000))
      expect(within(fenetre).getByText(/^Étape 1 sur 4/)).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('suit le doigt : la vue atteinte en faisant glisser la piste devient la vue affichée', async () => {
    const fenetre = ouvrir()
    const piste = within(fenetre).getByRole('group', { name: "Les étapes d'une séance" })
    // jsdom ne met rien en page : on lui dit la largeur de la piste et où le doigt l'a amenée.
    Object.defineProperty(piste, 'clientWidth', { value: 500 })
    piste.scrollLeft = 1000
    fireEvent.scroll(piste)
    expect(await within(fenetre).findByText(/^Étape 3 sur 4/)).toBeInTheDocument()
  })

  it('garde la vue demandée à la flèche quand le défilement marque une pause (appareil lent)', () => {
    vi.useFakeTimers()
    try {
      const fenetre = ouvrir()
      const piste = within(fenetre).getByRole('group', { name: "Les étapes d'une séance" })
      Object.defineProperty(piste, 'clientWidth', { value: 500 })
      fireEvent.keyDown(window, { key: 'ArrowRight' })
      // Parti vers la vue 2, le défilement s'attarde au début : la vue affichée ne revient pas à 1.
      piste.scrollLeft = 100
      fireEvent.scroll(piste)
      act(() => vi.advanceTimersByTime(500))
      fireEvent.keyDown(window, { key: 'ArrowRight' })
      expect(within(fenetre).getByText(/^Étape 3 sur 4/)).toBeInTheDocument()
      // Le doigt reprend la main en route : c'est lui qui décide.
      fireEvent.pointerDown(piste)
      piste.scrollLeft = 500
      fireEvent.scroll(piste)
      act(() => vi.advanceTimersByTime(500))
      expect(within(fenetre).getByText(/^Étape 2 sur 4/)).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe("l'écran projeté de la Séance", () => {
  async function lancer() {
    const faux = fauxServeur()
    const { memoire, memoireSeance } = memoires()
    const mesurer = vi.fn()
    memoireSeance.retenirAnimee({ code: CODE, jeton: JETON })
    render(<ModeAnimation serveur={faux.serveur} memoire={memoire} memoireSeance={memoireSeance} mesurer={mesurer} />)
    await waitFor(() => expect(faux.serveur.connecter).toHaveBeenCalled())
    // `montrer` laisse ensuite passer le temps d'un vrai Animateur ; `montrerAussitot`, non (double-clic).
    const montrer: typeof faux.montrer = (...args) => {
      faux.montrer(...args)
      plusTard()
    }
    return { ...faux, montrer, montrerAussitot: faux.montrer, memoire, memoireSeance, mesurer }
  }
  const espace = () => fireEvent.keyDown(document.body, { key: ' ' })
  // Un appui juste après un changement d'étape est ignoré : les tests laissent passer le temps d'un vrai Animateur.
  const plusTard = () => vi.setSystemTime(Date.now() + 2000)
  /** Un premier appui amène l'animation en cours à sa fin, sans changer d'étape. */
  const finirLAnimation = () => {
    espace()
    plusTard()
  }
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("montre le QR code, le code et les pseudos qui arrivent ; un pseudo se retire d'un clic", async () => {
    const { montrer, commandes } = await lancer()
    montrer(salle())
    expect(screen.getByRole('img', { name: 'QR code pour rejoindre la séance' })).toBeInTheDocument()
    expect(screen.getByText(CODE)).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retirer Léo' }))
    expect(commandes.at(-1)).toEqual({ type: 'retirer', numero: 2 })
  })

  it("copie le lien de la Séance, sur l'attente comme pendant un Duel, et le dit", async () => {
    const writeText = vi.fn(async () => {})
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }))
    try {
      const { montrer, mesurer } = await lancer()
      montrer(salle())
      fireEvent.click(screen.getByRole('button', { name: 'Copier le lien' }))
      expect(await screen.findByRole('button', { name: '✓ Lien copié' })).toBeInTheDocument()
      // L'adresse seule, sans autre texte.
      expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/rejoindre/${CODE}`)

      montrer(avancer(salle()))
      fireEvent.click(screen.getByRole('button', { name: 'Copier le lien' }))
      expect(await screen.findByRole('button', { name: '✓ Lien copié' })).toBeInTheDocument()
      expect(writeText).toHaveBeenCalledTimes(2)
      expect(mesurer).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('rend le focus à la page après un clic sur le lien : Espace lance le Duel, au lieu de recopier le lien', async () => {
    const { montrer } = await lancer()
    montrer(salle())
    const lien = screen.getByRole('button', { name: 'Copier le lien' })
    lien.focus()
    fireEvent.click(lien, { detail: 1 })
    expect(document.body).toHaveFocus()
    // Au clavier, le focus reste sur le bouton. Sans presse-papiers (jsdom), l'adresse s'affiche, à copier à la main.
    lien.focus()
    fireEvent.click(lien, { detail: 0 })
    expect(lien).toHaveFocus()
    expect(await screen.findByText(`${window.location.origin}/rejoindre/${CODE}`)).toBeInTheDocument()
  })

  it("ignore un second appui juste après un changement d'étape (double-clic, rebond de touche) : une seule étape", async () => {
    const { montrer, montrerAussitot, commandes } = await lancer()
    let etat = avancer(salle())
    montrer(etat)
    fireEvent.click(screen.getByRole('button', { name: /Révéler la réponse/ }))
    // Le serveur répond aussitôt : la révélation s'affiche, et le second clic du double-clic arrive dans la foulée.
    etat = avancer(etat)
    montrerAussitot(etat)
    fireEvent.click(screen.getByRole('button', { name: /Voir le classement/ }))
    espace()
    expect(commandes.filter((c) => c.type === 'avancer')).toEqual([{ type: 'avancer', depuis: { phase: 'duel', index: 0 }, conseil: null }])
    // Plus tard, un appui amène l'animation de la révélation à sa fin ; le suivant fait avancer.
    plusTard()
    finirLAnimation()
    expect(commandes.filter((c) => c.type === 'avancer')).toHaveLength(1)
    espace()
    expect(commandes.at(-1)).toEqual({ type: 'avancer', depuis: { phase: 'revelation', index: 0 }, conseil: null })
  })

  it('révèle tout seul quand tout le monde a répondu, après le temps de voir la jauge pleine', async () => {
    const { montrer, commandes } = await lancer()
    vi.useFakeTimers()
    let etat = avancer(salle())
    etat = repondre(repondre(etat, 1, 0, moinsEmetteur(DUELS[0]).id), 2, 0, plusEmetteur(DUELS[0]).id)
    montrer(etat)
    // Inès n'a pas encore répondu : rien ne part.
    act(() => vi.advanceTimersByTime(DELAI_DE_REVELATION_MS * 2))
    expect(commandes.filter((c) => c.type === 'avancer')).toHaveLength(0)

    montrer(repondre(etat, 3, 0, moinsEmetteur(DUELS[0]).id))
    expect(screen.getByText(/ont répondu/)).toHaveTextContent('3 / 3 ont répondu')
    act(() => vi.advanceTimersByTime(DELAI_DE_REVELATION_MS - 100))
    expect(commandes.filter((c) => c.type === 'avancer')).toHaveLength(0)
    act(() => vi.advanceTimersByTime(200))
    expect(commandes.filter((c) => c.type === 'avancer')).toEqual([{ type: 'avancer', depuis: { phase: 'duel', index: 0 }, conseil: null }])
  })

  it("n'envoie pas deux fois le même ordre si le serveur tarde à répondre", async () => {
    const { montrer, commandes } = await lancer()
    montrer(avancer(salle()))
    espace()
    plusTard()
    espace()
    expect(commandes.filter((c) => c.type === 'avancer')).toHaveLength(1)
  })

  describe("après une coupure au moment de l'appui (issue 224)", () => {
    const depuisLeDuel = { type: 'avancer', depuis: { phase: 'duel', index: 0 }, conseil: null }

    it("laisse l'Animateur redemander l'étape dont l'ordre s'est perdu, sans recharger la page", async () => {
      const { montrer, connexion, commandes } = await lancer()
      const duel = avancer(salle())
      montrer(duel)
      fireEvent.click(screen.getByRole('button', { name: /Révéler la réponse/ }))
      connexion('reconnexion')
      expect(screen.getByRole('button', { name: /Révéler la réponse/ })).toBeDisabled()
      // La connexion revient, et la Séance en est toujours au même Duel : l'ordre n'est jamais arrivé.
      connexion('connecte')
      montrer(duel)
      fireEvent.click(screen.getByRole('button', { name: /Révéler la réponse/ }))
      expect(commandes.filter((c) => c.type === 'avancer')).toEqual([depuisLeDuel, depuisLeDuel])
      // Le double appui reste ignoré, et la suite se déroule normalement.
      plusTard()
      espace()
      expect(commandes.filter((c) => c.type === 'avancer')).toHaveLength(2)
      montrer(avancer(duel))
      finirLAnimation()
      espace()
      expect(commandes.at(-1)).toEqual({ type: 'avancer', depuis: { phase: 'revelation', index: 0 }, conseil: null })
    })

    it("affiche simplement l'étape suivante si l'ordre était arrivé avant la coupure", async () => {
      const { montrer, connexion, commandes } = await lancer()
      const duel = avancer(salle())
      montrer(duel)
      espace()
      connexion('reconnexion')
      connexion('connecte')
      montrer(avancer(duel))
      expect(screen.getByRole('button', { name: /Voir le classement/ })).toBeEnabled()
      expect(commandes.filter((c) => c.type === 'avancer')).toEqual([depuisLeDuel])
    })

    it('relance la révélation automatique', async () => {
      const { montrer, connexion, commandes } = await lancer()
      vi.useFakeTimers()
      let duel = avancer(salle())
      for (const numero of [1, 2, 3]) duel = repondre(duel, numero, 0, plusEmetteur(DUELS[0]).id)
      montrer(duel)
      act(() => vi.advanceTimersByTime(DELAI_DE_REVELATION_MS + 100))
      expect(commandes.filter((c) => c.type === 'avancer')).toEqual([depuisLeDuel])
      connexion('reconnexion')
      act(() => vi.advanceTimersByTime(DELAI_DE_REVELATION_MS * 2))
      connexion('connecte')
      montrer(duel)
      act(() => vi.advanceTimersByTime(DELAI_DE_REVELATION_MS + 100))
      expect(commandes.filter((c) => c.type === 'avancer')).toEqual([depuisLeDuel, depuisLeDuel])
    })

    it("ne compte qu'une fois la fin de la Séance, même redemandée", async () => {
      const { montrer, connexion, commandes, mesurer } = await lancer()
      let etat = salle()
      while (!(etat.etape.phase === 'revelation' && etat.etape.index === 9)) etat = avancer(etat)
      montrer(etat)
      espace()
      connexion('reconnexion')
      connexion('connecte')
      montrer(etat)
      espace()
      expect(commandes.filter((c) => c.type === 'avancer')).toHaveLength(2)
      expect(mesurer.mock.calls).toEqual([['seance/terminee/3']])
    })
  })

  it("avance avec Espace, en disant au serveur l'étape qu'il voyait", async () => {
    const { montrer, commandes } = await lancer()
    montrer(salle())
    espace()
    expect(commandes.at(-1)).toEqual({ type: 'avancer', depuis: { phase: 'attente' }, conseil: null })
    expect(screen.getByRole('button', { name: /Lancer le premier duel/ })).toBeInTheDocument()
  })

  it('se lance sans aucun Participant, pour une discussion collective, et le suggère', async () => {
    const { montrer, commandes } = await lancer()
    const vide = creerSeance({ duels: DUELS })
    montrer(vide)
    expect(screen.getByText(/Pas de téléphone dans la salle \? Lance quand même les duels/)).toBeInTheDocument()
    espace()
    expect(commandes.at(-1)).toEqual({ type: 'avancer', depuis: { phase: 'attente' }, conseil: null })

    // Pendant le Duel : ni jauge « 0 / 0 », ni part de la salle à la révélation.
    montrer(avancer(vide))
    expect(screen.queryByText(/ont répondu/)).not.toBeInTheDocument()
    montrer(avancer(avancer(vide)))
    expect(screen.queryByText(/de la salle/)).not.toBeInTheDocument()
    // Pas de classement à 0 Participant : de la révélation, on passe au Duel suivant.
    expect(screen.getByRole('button', { name: /Duel 2/ })).toBeInTheDocument()
  })

  it('termine une discussion collective sans classement ni tableau des Duels ratés', async () => {
    const { montrer } = await lancer()
    let etat = creerSeance({ duels: DUELS })
    while (etat.etape.phase !== 'fin') etat = avancer(etat, CONSEILS[0].id)
    montrer(etat)
    expect(screen.getByRole('heading', { level: 1, name: 'Les 10 duels sont joués !' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByText(/bravo/)).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Un conseil/ })).toBeInTheDocument()
  })

  /** Camille a tout bon, Inès rien, Léo n'a répondu qu'au Duel 1 : l'état au classement après le Duel 2. */
  function apresDeuxDuels(): EtatSeance {
    let etat = avancer(salle())
    etat = repondre(etat, 1, 0, plusEmetteur(DUELS[0]).id)
    etat = repondre(etat, 2, 0, plusEmetteur(DUELS[0]).id)
    etat = avancer(avancer(avancer(repondre(etat, 3, 0, moinsEmetteur(DUELS[0]).id))))
    etat = repondre(etat, 1, 1, plusEmetteur(DUELS[1]).id)
    return avancer(avancer(repondre(etat, 3, 1, moinsEmetteur(DUELS[1]).id)))
  }

  it('entre deux Duels, montre le top 10 au centre et les bonnes réponses de la salle à droite', async () => {
    const { montrer } = await lancer()
    montrer(apresDeuxDuels())
    const centre = within(screen.getByRole('main'))
    expect(centre.getByRole('heading', { name: 'Le classement après 2 duels' })).toBeInTheDocument()
    const lignes = within(centre.getByRole('list', { name: 'Classement' })).getAllByRole('listitem')
    expect(lignes.map((li) => li.textContent)).toEqual(['1Camille2', '2Léo1▼', '3Inès0'])
    // La barre de chacun : ses bonnes réponses sur les Duels joués.
    expect(lignes.map((li) => li.querySelector('i')?.style.width)).toEqual(['100%', '50%', '0%'])

    const colonne = within(screen.getByRole('complementary'))
    const salleParDuel = within(colonne.getByRole('list', { name: 'Les bonnes réponses de la salle' })).getAllByRole('listitem')
    expect(salleParDuel.map((li) => li.textContent?.replace(/\s/g, ' '))).toEqual(['Duel 167 %', 'Duel 250 %'])
  })

  describe('sur un téléphone (issue 179)', () => {
    /** Un téléphone, en paysage ou debout : les réponses aux conditions de src/navigateur/taille-ecran.ts. */
    const telephone = (debout = false) =>
      vi.stubGlobal('matchMedia', (requete: string) => ({
        matches: requete.includes('portrait') ? debout : requete.includes('max-height'),
        addEventListener: () => {},
        removeEventListener: () => {},
      }))
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('remplace la colonne de droite par une ligne en haut, sans parler de la touche Espace', async () => {
      telephone()
      const { montrer } = await lancer()
      montrer(repondre(avancer(salle()), 1, 0, plusEmetteur(DUELS[0]).id))
      expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
      expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
      expect(screen.getByText((_, e) => e?.tagName === 'P' && e.textContent === '1 / 3 ont répondu')).toHaveAttribute('aria-live', 'polite')
      expect(screen.getByRole('button', { name: 'Révéler la réponse' })).toBeInTheDocument()
      expect(screen.queryByText('Espace')).not.toBeInTheDocument()
      expect(screen.queryByText(/Tourne ton téléphone/)).not.toBeInTheDocument()
    })

    it('« Inviter » ouvre le QR code, le code, le lien et les Participants', async () => {
      telephone()
      const { montrer, commandes } = await lancer()
      montrer(avancer(salle()))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Inviter' }))
      const fenetre = within(screen.getByRole('dialog', { name: 'Rejoindre la séance' }))
      expect(fenetre.getByRole('img', { name: 'QR code pour rejoindre la séance' })).toBeInTheDocument()
      expect(fenetre.getByText(CODE)).toBeInTheDocument()
      expect(fenetre.getByRole('button', { name: /lien/ })).toBeInTheDocument()
      fireEvent.click(fenetre.getByRole('button', { name: 'Retirer Léo' }))
      expect(commandes.at(-1)).toEqual({ type: 'retirer', numero: 2 })
      fireEvent.click(fenetre.getByRole('button', { name: 'Fermer' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('entre deux Duels, met les réponses de la salle sous le classement', async () => {
      telephone()
      const { montrer } = await lancer()
      montrer(apresDeuxDuels())
      expect(screen.getAllByRole('list').map((l) => l.className)).toEqual(['an-top', 'an-salle'])
    })

    it('debout, propose de tourner le téléphone, sans rien empêcher', async () => {
      telephone(true)
      const { montrer, commandes } = await lancer()
      montrer(avancer(salle()))
      expect(screen.getByText(/Tourne ton téléphone pour mieux voir/)).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Révéler la réponse' }))
      expect(commandes.at(-1)).toMatchObject({ type: 'avancer' })
    })
  })

  it("garde l'écran allumé de l'attente à la fin, puis le rend en quittant l'écran", async () => {
    const release = vi.fn(async () => {})
    const request = vi.fn(async () => ({ released: false, release }))
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { wakeLock: { request } }))
    try {
      const { montrer } = await lancer()
      montrer(salle())
      await waitFor(() => expect(request).toHaveBeenCalledWith('screen'))
      montrer(avancer(salle()))
      expect(release).not.toHaveBeenCalled()
      expect(request).toHaveBeenCalledOnce()
      cleanup()
      expect(release).toHaveBeenCalledOnce()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('ne montre pas de classement avec un seul Participant', async () => {
    const { montrer } = await lancer()
    const seul = ajouterParticipant(creerSeance({ duels: DUELS }), 'Camille')
    if (!('etat' in seul)) throw new Error('Camille refusée')
    montrer(avancer(avancer(seul.etat)))
    expect(screen.getByRole('button', { name: /Duel 2/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Voir le classement/ })).not.toBeInTheDocument()
  })

  it("pendant un Duel, montre qui a répondu sans dire ce qu'ils ont choisi ; à la révélation, la part de la salle", async () => {
    const { montrer } = await lancer()
    let etat = avancer(salle())
    etat = repondre(repondre(etat, 2, 0, moinsEmetteur(DUELS[0]).id), 1, 0, plusEmetteur(DUELS[0]).id)
    montrer(etat)
    expect(screen.getByText('Lequel émet le plus ?')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Ont répondu' })).getAllByRole('listitem').map((li) => li.firstChild?.textContent)).toEqual([
      'Léo',
      'Camille',
    ])
    expect(screen.queryByText(/de la salle/)).not.toBeInTheDocument()

    // La zone annoncée aux lecteurs d'écran est déjà là, vide : sinon, ils ne diraient pas la révélation (#236).
    const zone = document.querySelector('.an-plateau > [role="status"]')!
    expect(zone).toBeEmptyDOMElement()
    montrer(avancer(etat))
    expect(document.querySelector('.an-plateau > [role="status"]')).toBe(zone)
    expect(screen.getAllByText(/de la salle/)).toHaveLength(2)
    expect(screen.getByRole('button', { name: /Voir le classement/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Voir le détail des émissions' }))
    expect(screen.getByRole('dialog', { name: 'Le détail des émissions' })).toBeVisible()
  })

  it('rend la main au bouton principal quand on ferme le détail : Espace avance, sans le rouvrir', async () => {
    const { montrer, commandes } = await lancer()
    montrer(avancer(avancer(salle())))
    const detail = screen.getByRole('button', { name: 'Voir le détail des émissions' })
    detail.focus()
    fireEvent.click(detail)
    const fenetre = screen.getByRole('dialog', { name: 'Le détail des émissions' })
    // Fenêtre ouverte, Espace hors de tout bouton ne fait pas avancer la Séance derrière elle.
    const avant = commandes.length
    espace()
    expect(commandes).toHaveLength(avant)

    fireEvent.click(within(fenetre).getByRole('button', { name: 'Fermer' }))
    await waitFor(() => expect(screen.getByRole('button', { name: /Voir le classement/ })).toHaveFocus())
  })

  it('compte la fin de la Séance une seule fois, avec le nombre exact de Participants', async () => {
    const { montrer, mesurer } = await lancer()
    let etat = salle()
    while (!(etat.etape.phase === 'revelation' && etat.etape.index === 9)) {
      etat = avancer(etat)
      // Rien n'est compté pendant la Séance : ni le lancement, ni les révélations, ni les classements.
      montrer(etat)
    }
    finirLAnimation()
    espace()
    expect(mesurer.mock.calls).toEqual([['seance/terminee/3']])
    // L'écran de fin, réaffiché (onglet rouvert, nouvelle vue), ne recompte rien.
    montrer(avancer(etat, CONSEILS[0].id))
    montrer(avancer(etat, CONSEILS[0].id))
    expect(mesurer).toHaveBeenCalledOnce()
  })

  it('choisit le Conseil en passant au classement final, puis le montre et le retient', async () => {
    const { montrer, commandes, memoire } = await lancer()
    let etat = salle()
    while (!(etat.etape.phase === 'revelation' && etat.etape.index === 9)) {
      if (etat.etape.phase === 'duel') etat = repondre(etat, 1, etat.etape.index, moinsEmetteur(DUELS[etat.etape.index]).id)
      etat = avancer(etat)
    }
    montrer(etat)
    expect(screen.getByText('Qui monte sur le podium ?')).toBeInTheDocument()
    espace()
    const commande = commandes.at(-1)
    expect(commande).toMatchObject({ type: 'avancer', depuis: { phase: 'revelation', index: 9 } })
    const conseil = commande?.type === 'avancer' ? commande.conseil : null
    expect(CONSEILS.map((c) => c.id)).toContain(conseil)

    montrer(avancer(etat, conseil))
    finirLAnimation()
    expect(screen.getByRole('heading', { level: 1, name: 'Classement final' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Un conseil/ })).toBeInTheDocument()
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(memoire.conseilsRecents()).toEqual([conseil])
    expect(screen.getByRole('button', { name: /Rejouer une nouvelle séance/ })).toBeInTheDocument()
  })

  it('donne le rang et la médaille du rang au classement final : deux premiers ex aequo, puis un 3e', async () => {
    const { montrer } = await lancer()
    let etat = salle()
    while (etat.etape.phase !== 'fin') {
      if (etat.etape.phase === 'duel') {
        const { index } = etat.etape
        // Camille et Léo trouvent tout, Inès rien.
        for (const numero of [1, 2]) etat = repondre(etat, numero, index, plusEmetteur(DUELS[index]).id)
        etat = repondre(etat, 3, index, moinsEmetteur(DUELS[index]).id)
      }
      etat = avancer(etat, CONSEILS[0].id)
    }
    montrer(etat)
    const lignes = [...document.querySelectorAll('.an-final__classement li')]
    expect(lignes.map((li) => li.querySelector('.an-rang')?.textContent)).toEqual(['1', '1', '3'])
    expect(screen.getAllByRole('img', { name: /^médaille/ }).map((m) => m.getAttribute('aria-label'))).toEqual([
      "médaille d'or",
      "médaille d'or",
      'médaille de bronze',
    ])
  })

  it("termine une Séance « sans classement » créée avant l'issue 179 : ni pseudo ni classement", async () => {
    const { montrer } = await lancer()
    let etat: EtatSeance = { ...salle(), classement: false }
    etat = { ...etat, participants: etat.participants.map((p) => ({ ...p, pseudo: null })) }
    montrer(etat)
    expect(screen.queryByRole('list', { name: 'Participants' })).not.toBeInTheDocument()
    montrer(avancer(avancer(etat)))
    expect(screen.getByRole('button', { name: /Duel 2/ })).toBeInTheDocument()
    while (etat.etape.phase !== 'fin') etat = avancer(repondre(etat, 1, 0, plusEmetteur(DUELS[0]).id), CONSEILS[0].id)
    montrer(etat)
    expect(screen.getByRole('heading', { level: 1, name: 'Les résultats de la salle' })).toBeInTheDocument()
  })

  describe('les animations (issue 179)', () => {
    const enCours = () => document.querySelector('.an--anime') !== null
    const passer = (ms: number) => act(() => vi.advanceTimersByTime(ms))
    const avances = (commandes: MessageDuClient[]) => commandes.filter((c) => c.type === 'avancer')
    const lignes = () => within(screen.getByRole('list', { name: 'Classement' })).getAllByRole('listitem').map((li) => li.textContent)

    /** Les trois Participants ont répondu au Duel `index` ; `bons` : les numéros de ceux qui ont trouvé. */
    const repondu = (etat: EtatSeance, index: number, bons: number[]) =>
      [1, 2, 3].reduce((e, numero) => repondre(e, numero, index, (bons.includes(numero) ? plusEmetteur : moinsEmetteur)(DUELS[index]).id), etat)

    /** La Séance jouée jusqu'à l'étape voulue : Camille trouve tout, Léo un Duel sur deux, Inès rien. */
    function jusqua(phase: string, index?: number): EtatSeance {
      let etat = salle()
      while (!(etat.etape.phase === phase && (index === undefined || ('index' in etat.etape && etat.etape.index === index)))) {
        if (etat.etape.phase === 'duel') etat = repondu(etat, etat.etape.index, etat.etape.index % 2 ? [1, 2] : [1])
        etat = avancer(etat, CONSEILS[0].id)
      }
      return etat
    }
    const THEMATIQUE = DUELS.findIndex((d) => d.thematique)

    /** Ouvre l'écran sur une étape, puis lui fait voir la suivante arriver en direct, horloge et minuteurs arrêtés. */
    async function voirArriver(suivante: EtatSeance, avant: EtatSeance = salle()) {
      vi.useRealTimers()
      const ecran = await lancer()
      vi.useFakeTimers()
      vi.mocked(lancerEclat).mockClear()
      ecran.montrer(avant)
      ecran.montrerAussitot(suivante)
      return ecran
    }
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it("ouvre la carte d'un Duel thématique au centre, puis la range dans le bandeau, sans jamais cacher le Duel", async () => {
      await voirArriver(jusqua('duel', THEMATIQUE))
      const { titre, accroche } = DUELS[THEMATIQUE].thematique!
      const carte = document.querySelector('.an-carte')
      expect(carte).toHaveTextContent(titre)
      expect(carte).toHaveTextContent(accroche)
      expect(carte?.querySelectorAll('svg, img')).toHaveLength(2)
      // Ce n'est pas une fenêtre : les lecteurs d'écran lisent le bandeau, et le Duel reste derrière.
      expect(carte).toHaveAttribute('aria-hidden', 'true')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(document.querySelector('.an-annonce')).toHaveTextContent(titre)
      expect(screen.getByRole('button', { name: /Révéler la réponse/ })).toBeEnabled()
      passer(CARTE_THEMATIQUE_MS - 100)
      expect(document.querySelector('.an-carte')).not.toBeNull()
      passer(100)
      expect(document.querySelector('.an-carte')).toBeNull()
    })

    it("range la carte dès l'appui de l'Animateur, sans révéler ; un clic sur la carte fait de même", async () => {
      const { commandes } = await voirArriver(jusqua('duel', THEMATIQUE))
      plusTard()
      espace()
      expect(document.querySelector('.an-carte')).toBeNull()
      expect(avances(commandes)).toHaveLength(0)
      cleanup()

      const second = await voirArriver(jusqua('duel', THEMATIQUE))
      plusTard()
      fireEvent.click(document.querySelector('.an-carte')!)
      expect(document.querySelector('.an-carte')).toBeNull()
      expect(avances(second.commandes)).toHaveLength(0)
    })

    it("laisse la carte jusqu'au bout, même si toute la salle a déjà répondu", async () => {
      const duel = jusqua('duel', THEMATIQUE)
      const { montrerAussitot, commandes } = await voirArriver(duel)
      montrerAussitot(repondu(duel, THEMATIQUE, [1]))
      passer(CARTE_THEMATIQUE_MS)
      expect(avances(commandes)).toHaveLength(0)
      passer(DELAI_DE_REVELATION_MS)
      expect(avances(commandes)).toHaveLength(1)
    })

    it("fait défiler le rapport jusqu'à sa valeur, que les lecteurs d'écran lisent tout de suite", async () => {
      await voirArriver(jusqua('revelation', 0))
      const rapport = () => document.querySelector('.an-rapport')
      const zone = document.querySelector('.an-plateau > [role="status"]')
      const final = document.querySelector('.an-rapport .visuellement-cache')?.textContent
      expect(final).toMatch(/^×/)
      passer(50)
      // La phrase annoncée, elle, attend la fin de l'animation : elle ne devance pas l'écran.
      expect(zone).toBeEmptyDOMElement()
      expect(rapport()?.querySelector('b')).toHaveTextContent('×1')
      expect(rapport()?.querySelector('b')).toHaveAttribute('aria-hidden', 'true')
      passer(REVELATION_MS)
      expect(enCours()).toBe(false)
      expect(zone).toHaveTextContent(new RegExp(`^${plusEmetteur(DUELS[0]).titre} émet .* fois plus .* 33 % de bonnes réponses dans la salle\\.$`))
      expect(rapport()?.querySelector('b')?.textContent).toBe(final)
      expect(rapport()?.querySelector('.visuellement-cache')).toBeNull()
    })

    it('lance les confettis si au moins la moitié des réponses sont bonnes, et seulement alors', async () => {
      // Duel 2 : deux bonnes réponses sur trois.
      await voirArriver(jusqua('revelation', 1))
      passer(allumage(true) - 1)
      expect(lancerEclat).not.toHaveBeenCalled()
      passer(1)
      expect(vi.mocked(lancerEclat).mock.calls.map((c) => c[1])).toEqual(['salle'])
      cleanup()

      // Duel 1 : une sur trois.
      await voirArriver(jusqua('revelation', 0))
      passer(REVELATION_MS)
      expect(lancerEclat).not.toHaveBeenCalled()
      cleanup()

      // Aucune réponse : rien à fêter.
      await voirArriver(avancer(avancer(salle())))
      passer(REVELATION_MS)
      expect(lancerEclat).not.toHaveBeenCalled()
    })

    it("part de l'ancien classement, fait monter les scores, puis range les lignes à leur nouvelle place", async () => {
      // Après le Duel 1, Camille et Léo ont trouvé. Au Duel 2, seule Inès trouve, et Léo reste à 1.
      let etat = avancer(avancer(avancer(repondu(avancer(salle()), 0, [2]))))
      etat = avancer(avancer(repondu(etat, 1, [1, 3])))
      etat = avancer(avancer(repondu(avancer(etat), 2, [3])))
      await voirArriver(etat)
      // Avant le Duel 3 : tous à 1 bonne réponse, par ordre alphabétique.
      expect(lignes()).toEqual(['1Camille1', '1Inès1', '1Léo1'])
      passer(MONTEE_DES_SCORES_MS)
      expect(lignes()).toEqual(['1Camille1', '1Inès2', '1Léo1'])
      passer(GLISSEMENT_MS - MONTEE_DES_SCORES_MS)
      expect(lignes()).toEqual(['1Inès2', '2Camille1▼', '2Léo1▼'])
      passer(CLASSEMENT_MS - GLISSEMENT_MS)
      expect(enCours()).toBe(false)
      expect(lignes()).toEqual(['1Inès2', '2Camille1▼', '2Léo1▼'])
    })

    it('au premier classement, tout le monde part de zéro, sans rang', async () => {
      await voirArriver(jusqua('classement', 0))
      expect(lignes()).toEqual(['Camille0', 'Inès0', 'Léo0'])
      passer(CLASSEMENT_MS)
      expect(lignes()).toEqual(['1Camille1', '2Inès0', '2Léo0'])
    })

    it("dévoile le podium seul, avec de grands confettis au rang 1, puis le reste de l'écran", async () => {
      await voirArriver(jusqua('fin'))
      expect(screen.getByRole('heading', { level: 1, name: 'Classement final' })).toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: /Un conseil/ })).not.toBeInTheDocument()
      expect(screen.queryByRole('table')).not.toBeInTheDocument()
      const moments = [...document.querySelectorAll<HTMLElement>('.an-final__classement li')].map((li) => parseInt(li.style.getPropertyValue('--moment')))
      // Du premier au troisième : le rang 3 d'abord, le rang 1 en dernier.
      expect(moments).toEqual([...moments].sort((a, b) => b - a))
      expect(new Set(moments).size).toBe(3)
      passer(moments[0] - 1)
      expect(lancerEclat).not.toHaveBeenCalled()
      passer(1)
      expect(vi.mocked(lancerEclat).mock.calls.map((c) => c[1])).toEqual(['podium'])
      passer(PODIUM_MS - moments[0])
      expect(screen.getByRole('heading', { name: /Un conseil/ })).toBeInTheDocument()
      expect(screen.getByRole('table')).toBeInTheDocument()
    })

    it('dévoile les ex aequo ensemble, et garde toujours le rang 1 pour la fin', () => {
      expect([...momentsDuPodium(['or', 'or', 'bronze']).keys()]).toEqual(['bronze', 'or'])
      expect([...momentsDuPodium(['or', 'argent', 'argent', null]).keys()]).toEqual(['argent', 'or'])
      expect([...momentsDuPodium(['or', 'or', 'or']).keys()]).toEqual(['or'])
    })

    it("un appui pendant une animation l'amène à sa fin ; un double-clic ne fait pas avancer ; le second appui, si", async () => {
      const { commandes } = await voirArriver(jusqua('revelation', 0))
      plusTard()
      espace()
      espace()
      expect(enCours()).toBe(false)
      expect(avances(commandes)).toHaveLength(0)
      plusTard()
      espace()
      expect(avances(commandes)).toEqual([{ type: 'avancer', depuis: { phase: 'revelation', index: 0 }, conseil: null }])
    })

    it('à la fin, un appui pendant le podium ne relance pas une nouvelle Séance', async () => {
      await voirArriver(jusqua('fin'))
      plusTard()
      espace()
      expect(screen.getByRole('heading', { level: 1, name: 'Classement final' })).toBeInTheDocument()
      expect(screen.getByRole('table')).toBeInTheDocument()
    })

    it("page rechargée en pleine étape : l'état final tout de suite, sans rien rejouer", async () => {
      const { montrerAussitot } = await lancer()
      montrerAussitot(jusqua('classement', 1))
      expect(enCours()).toBe(false)
      expect(lignes()).toEqual(['1Camille2', '2Léo1', '3Inès0▼'])
      cleanup()
      const second = await lancer()
      second.montrerAussitot(jusqua('duel', THEMATIQUE))
      expect(document.querySelector('.an-carte')).toBeNull()
      expect(document.querySelector('.an-annonce')).toBeInTheDocument()
    })

    it("appareil aux animations réduites : tout s'affiche fixe, sans confettis, et le premier appui avance", async () => {
      vi.stubGlobal('matchMedia', (requete: string) => ({
        matches: requete.includes('reduced-motion'),
        addEventListener: () => {},
        removeEventListener: () => {},
      }))
      const { commandes } = await voirArriver(jusqua('revelation', 1))
      expect(enCours()).toBe(false)
      passer(REVELATION_MS)
      expect(lancerEclat).not.toHaveBeenCalled()
      plusTard()
      espace()
      expect(avances(commandes)).toHaveLength(1)
    })
  })

  it("dit quand la Séance est fermée, et propose d'en créer une autre", async () => {
    const { montrer } = await lancer()
    montrer(salle(), true)
    expect(screen.getByText(/est fermée/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nouvelle séance' })).toBeInTheDocument()
  })

  it("revient à l'écran de création si la Séance n'existe plus", async () => {
    const { envoyer, memoireSeance } = await lancer()
    envoyer({ type: 'refus', raison: 'inconnue' })
    expect(await screen.findByRole('button', { name: 'Créer la séance' })).toBeInTheDocument()
    expect(memoireSeance.animee()).toBeNull()
  })
})
