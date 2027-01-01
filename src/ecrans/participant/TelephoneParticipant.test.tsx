import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CALIBRAGE, GESTES_CALCULES } from '../../donnees/index.ts'
import { DUELS_THEMATIQUES } from '../../donnees/duels-thematiques.ts'
import { CONSEILS } from '../../donnees/conseils.ts'
import { moinsEmetteur, plusEmetteur } from '../../domaine/duel.ts'
import { genererPartie } from '../../domaine/generateur.ts'
import { hasardReproductible } from '../../domaine/hasard.ts'
import { ajouterParticipant, avancerSeance, creerSeance, repondre, type EtatSeance } from '../../domaine/seance.ts'
import { preparerLesVues, type MessageDuClient, type MessageDuServeur, type VueParticipant } from '../../domaine/seance-messages.ts'
import { PHRASES_DE_PLACE } from '../../domaine/seance-phrases.ts'
import { creerMemoireDeSeance, type MemoireDeSeance } from '../../navigateur/memoire-seance.ts'
import type { Stockage } from '../../navigateur/memoire.ts'
import type { EtatDeConnexion, InformationsDeSeance, ServeurDesSeances } from '../../navigateur/seance.ts'
import { SUSPENSE_PODIUM_MS, SUSPENSE_REVELATION_MS, TelephoneParticipant } from './TelephoneParticipant.tsx'

const CODE = 'K7RM4P'
const JETON = 'jeton-de-camille-0123456789abcdefghijkl'
const DUELS = genererPartie({
  gestes: GESTES_CALCULES,
  thematiques: DUELS_THEMATIQUES,
  forcerThematique: true,
  coefficients: CALIBRAGE.coefficients,
  hasard: hasardReproductible(3),
})
const bon = (duel: number) => plusEmetteur(DUELS[duel]).id
const faux = (duel: number) => moinsEmetteur(DUELS[duel]).id

// --- Une vraie Séance, calculée par le domaine : Camille (1), Léo (2), Inès (3) ---

function arrivee(etat: EtatSeance, pseudo: string): EtatSeance {
  const resultat = ajouterParticipant(etat, pseudo)
  if ('refus' in resultat) throw new Error(resultat.refus)
  return resultat.etat
}
const avancer = (etat: EtatSeance, conseil: string | null = null) => avancerSeance(etat, etat.etape, conseil)
const enAttente = () => ['Camille', 'Léo', 'Inès'].reduce(arrivee, creerSeance({ duels: DUELS }))
const vueDe = (etat: EtatSeance, numero = 1): VueParticipant => preparerLesVues(etat, { code: CODE, fermee: false }).participant(numero)!

// --- Un faux serveur : le test pousse les vues, et lit ce que le téléphone envoie ---

type Connexion = {
  bonjour: MessageDuClient
  surMessage: (message: MessageDuServeur) => void
  surEtat: (etat: EtatDeConnexion) => void
  ouverte: boolean
  fermee: boolean
}

function serveurDeTest(informations: Omit<InformationsDeSeance, 'code'> | 'inconnue' | null = { avecClassement: true, ouverte: true }) {
  const envoyes: MessageDuClient[] = []
  const connexions: Connexion[] = []
  const serveur: ServeurDesSeances = {
    creer: async () => null,
    lire: async (code) => (informations === 'inconnue' || informations === null ? informations : { code, ...informations }),
    connecter: ({ bonjour, surMessage, surEtat = () => {} }) => {
      const connexion: Connexion = { bonjour, surMessage, surEtat, ouverte: false, fermee: false }
      connexions.push(connexion)
      surEtat('connexion')
      return {
        envoyer: (message) => {
          if (!connexion.ouverte) return false
          envoyes.push(message)
          return true
        },
        fermer: () => {
          connexion.fermee = true
        },
      }
    },
  }
  const derniere = () => connexions[connexions.length - 1]
  return {
    serveur,
    envoyes,
    connexions,
    derniere,
    /** La connexion s'ouvre, puis le serveur envoie la vue. */
    pousser: (vue: VueParticipant) =>
      act(() => {
        const c = derniere()
        if (!c.ouverte) {
          c.ouverte = true
          c.surEtat('connecte')
        }
        c.surMessage({ type: 'etat', vue })
      }),
    recevoir: (message: MessageDuServeur) => act(() => derniere().surMessage(message)),
    etat: (etat: EtatDeConnexion) =>
      act(() => {
        derniere().ouverte = etat === 'connecte'
        derniere().surEtat(etat)
      }),
  }
}

function stockageDeTest(): Stockage {
  const donnees: Record<string, string> = {}
  return { getItem: (cle) => donnees[cle] ?? null, setItem: (cle, valeur) => void (donnees[cle] = valeur) }
}

function afficher({
  faux: fauxServeur = serveurDeTest(),
  memoire = creerMemoireDeSeance(stockageDeTest()),
}: { faux?: ReturnType<typeof serveurDeTest>; memoire?: MemoireDeSeance } = {}) {
  const mesurer = vi.fn()
  const { unmount } = render(
    <TelephoneParticipant serveur={fauxServeur.serveur} memoireSeance={memoire} tirerJeton={() => JETON} mesurer={mesurer} />,
  )
  return { ...fauxServeur, memoire, mesurer, unmount }
}

/** Le téléphone demande d'abord au serveur si la Séance retenue existe encore : on laisse arriver sa réponse. */
const reponseDuServeur = () => act(async () => {})

/** Le téléphone de Camille, déjà dans la Séance (jeton retenu) : il se connecte sans passer par le formulaire. */
async function dejaDansLaSeance(options: { faux?: ReturnType<typeof serveurDeTest> } = {}) {
  const memoire = creerMemoireDeSeance(stockageDeTest())
  memoire.retenirRejointe({ code: CODE, jeton: JETON, pseudo: 'Camille' })
  const affiche = afficher({ ...options, memoire })
  await reponseDuServeur()
  return affiche
}

const frise = () => screen.queryByRole('button', { name: 'Mettre en pause le défilement des icônes' })
const carte = (nom: RegExp) => screen.getByRole('button', { name: nom })

beforeEach(() => {
  window.location.hash = `#rejoindre/${CODE}`
})
afterEach(() => {
  window.location.hash = ''
})

describe('rejoindre la Séance', () => {
  it('remplit le code du QR code, demande un pseudo, puis se présente au serveur', async () => {
    const { connexions, memoire } = afficher()
    expect(screen.getByRole('heading', { name: 'Rejoindre la séance' })).toBeInTheDocument()
    expect(screen.getByLabelText('Code de la séance')).toHaveValue(CODE)
    const pseudo = await screen.findByLabelText('Ton pseudo (affiché au classement)')
    expect(screen.getByText('20 caractères au plus (0/20). Il est effacé à la fin de la séance.')).toBeInTheDocument()
    expect(frise()).toBeInTheDocument()

    fireEvent.change(pseudo, { target: { value: '  Camille ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }))
    expect(connexions).toHaveLength(1)
    expect(connexions[0].bonjour).toEqual({ type: 'bonjour', role: 'participant', jeton: JETON, pseudo: 'Camille' })
    expect(memoire.rejointe()).toMatchObject({ code: CODE, jeton: JETON, pseudo: 'Camille' })
  })

  it("compte le Participant une fois, quand la Séance l'accepte : ni au refus, ni à la reconnexion", async () => {
    const srv = afficher()
    fireEvent.change(await screen.findByLabelText('Ton pseudo (affiché au classement)'), { target: { value: 'Camille' } })
    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }))
    expect(srv.mesurer).not.toHaveBeenCalled()
    srv.pousser(vueDe(enAttente()))
    srv.pousser(vueDe(avancer(enAttente())))
    expect(srv.mesurer.mock.calls).toEqual([['seance/rejointe']])

    // La page rechargée (même mémoire) : le téléphone reprend sa place sans être recompté.
    srv.unmount()
    const repris = afficher({ memoire: srv.memoire })
    await reponseDuServeur()
    repris.pousser(vueDe(avancer(enAttente())))
    expect(repris.mesurer).not.toHaveBeenCalled()
  })

  it('ne compte pas un Participant que la Séance refuse', async () => {
    const srv = afficher()
    fireEvent.change(await screen.findByLabelText('Ton pseudo (affiché au classement)'), { target: { value: 'Camille' } })
    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }))
    srv.recevoir({ type: 'refus', raison: 'pleine' })
    expect(await screen.findByText(/La séance est complète/)).toBeInTheDocument()
    expect(srv.mesurer).not.toHaveBeenCalled()
  })

  it('arrête le pseudo au 20e caractère, et dit combien il en reste', async () => {
    afficher()
    const pseudo = await screen.findByLabelText('Ton pseudo (affiché au classement)')
    fireEvent.change(pseudo, { target: { value: 'Camille-la-grande-gagnante' } })
    expect(pseudo).toHaveValue('Camille-la-grande-ga')
    expect(screen.getByText(/\(20\/20\)/)).toBeInTheDocument()
  })

  it('refuse un pseudo vide, en le disant', async () => {
    const { connexions } = afficher()
    await screen.findByLabelText('Ton pseudo (affiché au classement)')
    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }))
    expect(connexions).toHaveLength(0)
    expect(screen.getByLabelText('Ton pseudo (affiché au classement)')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText(/Choisis un pseudo, de 20 caractères au plus/)).toBeInTheDocument()
  })

  it("ne demande pas de pseudo dans une Séance « sans classement » créée avant l'issue 179", async () => {
    const { connexions } = afficher({ faux: serveurDeTest({ avecClassement: false, ouverte: true }) })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Rejoindre' })).toBeEnabled())
    expect(screen.queryByLabelText(/pseudo/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }))
    expect(connexions[0].bonjour).toMatchObject({ pseudo: null })
  })

  it('accepte un code tapé à la main, en minuscules ou avec des espaces', async () => {
    window.location.hash = '#rejoindre'
    afficher()
    const code = screen.getByLabelText('Code de la séance')
    expect(code).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Rejoindre' })).toBeDisabled()
    fireEvent.change(code, { target: { value: 'k7r m4p' } })
    expect(await screen.findByLabelText('Ton pseudo (affiché au classement)')).toBeInTheDocument()
  })

  it('dit quand le code ne mène à aucune Séance, ou à une Séance terminée', async () => {
    afficher({ faux: serveurDeTest('inconnue') })
    expect(await screen.findByText(/Aucune séance avec ce code/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rejoindre' })).toBeDisabled()
  })

  it('revient au formulaire, pseudo gardé, quand le serveur refuse le pseudo', async () => {
    const srv = afficher()
    fireEvent.change(await screen.findByLabelText('Ton pseudo (affiché au classement)'), { target: { value: 'Camille' } })
    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }))
    srv.recevoir({ type: 'refus', raison: 'pseudo' })
    expect(screen.getByRole('alert')).toHaveTextContent('Ce pseudo ne convient pas')
    expect(await screen.findByLabelText('Ton pseudo (affiché au classement)')).toHaveValue('Camille')
    expect(srv.memoire.rejointe()).toBeNull()
  })
})

describe("l'attente", () => {
  it("accueille le Participant par son pseudo, avec la même frise qu'au formulaire", async () => {
    const srv = afficher()
    const friseDuFormulaire = frise()
    fireEvent.change(await screen.findByLabelText('Ton pseudo (affiché au classement)'), { target: { value: 'Camille' } })
    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }))
    srv.pousser(vueDe(enAttente()))
    expect(screen.getByRole('heading', { name: "C'est bon, Camille !" })).toBeInTheDocument()
    expect(screen.getByText("Regarde l'écran : la séance va bientôt commencer.")).toBeInTheDocument()
    expect(screen.getByText('3 participants dans la séance')).toBeInTheDocument()
    // La même frise : elle continue de défiler sans repartir du début.
    expect(frise()).toBe(friseDuFormulaire)
  })
})

/** Le bandeau du bas de l'écran (son texte est aussi dans la zone annoncée aux lecteurs d'écran). */
const bandeau = () => within(document.querySelector<HTMLElement>('.telephone__bandeau')!)

describe('un Duel', () => {
  const enDuel = () => avancer(enAttente())

  it('envoie la réponse, marque « Ton choix » et attend la révélation, sans frise', async () => {
    const srv = await dejaDansLaSeance()
    srv.pousser(vueDe(enDuel()))
    expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
    expect(frise()).not.toBeInTheDocument()

    fireEvent.click(carte(new RegExp(DUELS[0].a.titre)))
    expect(srv.envoyes).toEqual([{ type: 'repondre', duel: 0, idChoisi: DUELS[0].a.id }])
    expect(bandeau().getByText('Envoi de ta réponse…')).toBeInTheDocument()

    // Le serveur confirme : Camille et Léo ont répondu.
    srv.pousser(vueDe(repondre(repondre(enDuel(), 1, 0, DUELS[0].a.id), 2, 0, faux(0))))
    const choisie = carte(new RegExp(DUELS[0].a.titre))
    expect(within(choisie).getByText('Ton choix')).toBeInTheDocument()
    expect(choisie).toHaveAttribute('aria-disabled', 'true')
    expect(carte(new RegExp(DUELS[0].b.titre))).toHaveClass('carte--ecartee')
    expect(bandeau().getByText(/Réponse envoyée/).textContent).toBe('✓ Réponse envoyée · 2/3 ont répondu')
    expect(bandeau().getByText(/Regarde l'écran : la réponse va être révélée/)).toBeInTheDocument()
    // Pas de « Duel suivant » : c'est l'Animateur qui fait avancer.
    expect(screen.queryByRole('button', { name: /Duel suivant/ })).not.toBeInTheDocument()
  })

  it("annonce une seule fois que la réponse est partie : le nombre de réponses de la salle n'est pas relu (#236)", async () => {
    const srv = await dejaDansLaSeance()
    srv.pousser(vueDe(enDuel()))
    // La zone est là avant l'annonce, sinon un lecteur d'écran ne la dirait pas.
    const zone = document.querySelector('p[role="status"]')!
    expect(zone).toBeEmptyDOMElement()

    const moi = repondre(enDuel(), 1, 0, DUELS[0].a.id)
    srv.pousser(vueDe(moi))
    const annonce = 'Réponse envoyée. La réponse va bientôt être révélée.'
    expect(zone).toHaveTextContent(annonce)
    srv.pousser(vueDe(repondre(moi, 2, 0, faux(0))))
    expect(bandeau().getByText(/2\/3|ont répondu/)).toBeInTheDocument()
    expect(document.querySelector('p[role="status"]')).toBe(zone)
    expect(zone).toHaveTextContent(annonce)
  })

  it('se joue au clavier : 2 choisit la seconde carte', async () => {
    const srv = await dejaDansLaSeance()
    srv.pousser(vueDe(enDuel()))
    fireEvent.keyDown(window, { key: '2' })
    expect(srv.envoyes).toEqual([{ type: 'repondre', duel: 0, idChoisi: DUELS[0].b.id }])
  })

  it("dit quand la réponse n'a pas pu partir, et renvoie une réponse non confirmée au retour de la connexion", async () => {
    const srv = await dejaDansLaSeance()
    srv.pousser(vueDe(enDuel()))
    srv.etat('reconnexion')
    expect(screen.getByText('Connexion perdue : on te reconnecte…')).toBeInTheDocument()
    fireEvent.click(carte(new RegExp(DUELS[0].a.titre)))
    expect(bandeau().getByText(/ta réponse n'est pas partie/)).toBeInTheDocument()
    expect(srv.envoyes).toEqual([])

    // La connexion revient ; Camille répond, mais la confirmation se perd dans une nouvelle coupure.
    srv.etat('connecte')
    fireEvent.click(carte(new RegExp(DUELS[0].a.titre)))
    srv.etat('reconnexion')
    srv.etat('connecte')
    expect(srv.envoyes).toEqual([
      { type: 'repondre', duel: 0, idChoisi: DUELS[0].a.id },
      { type: 'repondre', duel: 0, idChoisi: DUELS[0].a.id },
    ])
  })
})

describe('la révélation', () => {
  it('fête la bonne réponse comme dans une Partie, avec la part de la salle comme toi, sans bandeau', async () => {
    const srv = await dejaDansLaSeance()
    // Camille et Inès ont trouvé, Léo s'est trompé.
    srv.pousser(vueDe(avancer(repondre(repondre(repondre(avancer(enAttente()), 1, 0, bon(0)), 2, 0, faux(0)), 3, 0, bon(0)))))
    expect(screen.getByText('✓ Bonne réponse !')).toBeInTheDocument()
    expect(screen.getByText(/67 % de la salle comme toi/)).toBeInTheDocument()
    expect(document.querySelector('.carte--bon-choix')).not.toBeNull()
    expect(screen.queryByText(/Réponse envoyée/)).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Explication' })).toBeInTheDocument()
    expect(screen.getByText('Score : 1')).toBeInTheDocument()
  })

  it("dit au Participant qui n'a pas répondu que ce Duel ne compte pas", async () => {
    const srv = await dejaDansLaSeance()
    srv.pousser(vueDe(avancer(repondre(avancer(enAttente()), 2, 0, faux(0)))))
    expect(screen.getByText(/Pas de réponse à temps/)).toBeInTheDocument()
    expect(screen.queryByText(/de la salle comme toi/)).not.toBeInTheDocument()
  })
})

describe('le classement intermédiaire', () => {
  it('montre le score, le rang avec ▲▼ et la phrase de ce classement, selon la place', async () => {
    const memoire = creerMemoireDeSeance(stockageDeTest())
    memoire.retenirRejointe({ code: CODE, jeton: JETON, pseudo: 'Léo' })
    const srv = afficher({ memoire })
    await reponseDuServeur()
    // Duel 1 : Camille et Inès trouvent, Léo (2) se trompe : deux Participants devant lui, il est 3e et dernier.
    let etat = avancer(repondre(repondre(repondre(avancer(enAttente()), 1, 0, bon(0)), 2, 0, faux(0)), 3, 0, bon(0)))
    etat = avancer(etat)
    srv.pousser(vueDe(etat, 2))
    expect(screen.getByRole('heading', { name: 'Classement après le duel 1' })).toBeInTheDocument()
    expect(screen.getByText('3e sur 3')).toBeInTheDocument()
    expect(screen.getByText(/le duel 2 arrive/)).toBeInTheDocument()
    expect(screen.getByText(PHRASES_DE_PLACE.dernier[0])).toBeInTheDocument()

    // Duel 2 : Léo seul trouve ; tous à 1 bonne réponse, en tête ex aequo, Léo remonte de deux places.
    etat = avancer(repondre(avancer(etat), 2, 1, bon(1)))
    etat = avancer(etat)
    srv.pousser(vueDe(etat, 2))
    expect(screen.getByText(/1er ex aequo sur 3/)).toBeInTheDocument()
    expect(screen.getByText('2 places gagnées')).toBeInTheDocument()
    expect(screen.getByText(PHRASES_DE_PLACE['en-tete-a-egalite'][1])).toBeInTheDocument()
  })

  it('a une phrase pour son moment : avant le Duel ultime, la dernière de la catégorie', async () => {
    const srv = await dejaDansLaSeance()
    let etat = avancer(enAttente())
    for (let duel = 0; duel < 9; duel++) {
      etat = avancer(repondre(etat, 1, duel, bon(duel))) // Camille trouve tout, seule en tête
      if (duel < 8) etat = avancer(avancer(etat))
    }
    srv.pousser(vueDe(avancer(etat)))
    expect(screen.getByRole('heading', { name: 'Classement après le duel 9' })).toBeInTheDocument()
    expect(screen.getByText('Un seul duel te sépare de la victoire : le duel ultime !')).toBeInTheDocument()
  })
})

describe('la fin de la Séance', () => {
  function seanceJouee(): EtatSeance {
    let etat = avancer(enAttente())
    for (let duel = 0; duel < 10; duel++) {
      // Camille trouve tout sauf le Duel 3 ; Léo ne trouve rien ; Inès ne répond qu'au premier.
      etat = repondre(etat, 1, duel, duel === 2 ? faux(duel) : bon(duel))
      etat = repondre(etat, 2, duel, faux(duel))
      if (duel === 0) etat = repondre(etat, 3, duel, bon(duel))
      etat = avancer(etat) // révélation
      if (duel < 9) etat = avancer(avancer(etat)) // classement, Duel suivant
    }
    return avancer(etat, CONSEILS[0].id)
  }

  it('montre score, place et médaille, le Duel du jour, le Conseil et le Récapitulatif', async () => {
    const srv = await dejaDansLaSeance()
    srv.pousser(vueDe(seanceJouee()))
    expect(screen.getByRole('heading', { name: 'Séance terminée !' })).toBeInTheDocument()
    expect(screen.getByText('9', { selector: '.fin__score' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: "médaille d'or" })).toBeInTheDocument()
    expect(screen.getByText('Bravo, tu montes sur le podium !')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Jouer le Duel du jour' })).toHaveAttribute('href', '/?ref=seance')
    expect(screen.getByRole('complementary', { name: /Un conseil/ })).toBeInTheDocument()
    // Le lien du Conseil est compté, comme en fin de Partie.
    fireEvent.click(screen.getByRole('link', { name: /^En savoir plus sur/ }))
    expect(srv.mesurer).toHaveBeenCalledWith('conseil/lien')

    const cases = within(screen.getByRole('list', { name: 'Récapitulatif' })).getAllByRole('button')
    expect(cases).toHaveLength(10)
    expect(cases[2]).toHaveAccessibleName(/^Duel 3\s?\(raté\)/)
    fireEvent.click(cases[0])
    expect(screen.getByRole('dialog', { name: 'Détail du duel 1' })).toBeInTheDocument()
  })

  it('seul dans la Séance, ne montre ni place ni médaille, même avec un bon score', async () => {
    const srv = await dejaDansLaSeance()
    let etat = arrivee(creerSeance({ duels: DUELS }), 'Camille')
    while (etat.etape.phase !== 'fin') {
      if (etat.etape.phase === 'duel') etat = repondre(etat, 1, etat.etape.index, bon(etat.etape.index))
      // Jamais de classement intermédiaire à un seul Participant.
      expect(etat.etape.phase).not.toBe('classement')
      etat = avancer(etat, CONSEILS[0].id)
    }
    srv.pousser(vueDe(etat))
    expect(screen.getByRole('heading', { name: 'Séance terminée !' })).toBeInTheDocument()
    expect(screen.queryByText(/sur 1\b/)).not.toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /médaille/ })).not.toBeInTheDocument()
  })

  it("dit « sans réponse » pour les Duels auxquels le Participant n'a pas répondu", async () => {
    const srv = await dejaDansLaSeance()
    srv.pousser(vueDe(seanceJouee(), 3))
    const cases = within(screen.getByRole('list', { name: 'Récapitulatif' })).getAllByRole('button')
    expect(cases[1]).toHaveAccessibleName(/^Duel 2\s?\(sans réponse\)/)
    // À l'écran, « Pas de réponse » à la place de la part de la salle.
    expect(cases[1]).toHaveTextContent('Pas de réponse')
    expect(cases[1]).not.toHaveTextContent(/de la salle comme toi/)
    fireEvent.click(cases[1])
    expect(screen.getByText('✗ Pas de réponse à ce duel.')).toBeInTheDocument()
  })
})

describe("sans devancer l'écran commun (issue 179)", () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())
  const passer = (ms: number) => act(() => vi.advanceTimersByTime(ms))
  const enDuel = () => avancer(enAttente())
  const bienRepondu = () => repondre(repondre(enDuel(), 1, 0, bon(0)), 2, 0, faux(0))

  it('garde le suspense à la révélation, sans rien trahir : ni carte, ni verdict, ni score', async () => {
    const srv = await dejaDansLaSeance()
    srv.pousser(vueDe(bienRepondu()))
    srv.pousser(vueDe(avancer(bienRepondu())))
    expect(bandeau().getByText('Et la réponse est…')).toBeInTheDocument()
    expect(screen.getByText('Score : 0')).toBeInTheDocument()
    expect(screen.queryByText(/Bonne réponse/)).not.toBeInTheDocument()
    expect(document.querySelector('.carte--plus-emetteur')).toBeNull()
    passer(SUSPENSE_REVELATION_MS - 1)
    expect(screen.queryByText(/Bonne réponse/)).not.toBeInTheDocument()
    passer(1)
    expect(screen.getByText('✓ Bonne réponse !')).toBeInTheDocument()
    expect(screen.getByText('Score : 1')).toBeInTheDocument()
    expect(screen.queryByText('Et la réponse est…')).not.toBeInTheDocument()
  })

  it('pendant le suspense, il est trop tard pour répondre', async () => {
    const srv = await dejaDansLaSeance()
    srv.pousser(vueDe(enDuel()))
    srv.pousser(vueDe(avancer(enDuel())))
    expect(carte(new RegExp(DUELS[0].a.titre))).toHaveAttribute('aria-disabled', 'true')
    fireEvent.keyDown(window, { key: '1' })
    expect(srv.envoyes).toEqual([])
    passer(SUSPENSE_REVELATION_MS)
    expect(screen.getByText(/Pas de réponse à temps/)).toBeInTheDocument()
  })

  it('montre le résultat tout de suite à un téléphone qui se reconnecte après coup', async () => {
    const srv = await dejaDansLaSeance()
    srv.pousser(vueDe(bienRepondu()))
    srv.etat('reconnexion')
    srv.pousser(vueDe(avancer(bienRepondu())))
    expect(screen.getByText('✓ Bonne réponse !')).toBeInTheDocument()
    expect(screen.queryByText('Et la réponse est…')).not.toBeInTheDocument()
  })

  it('au classement, anime seulement le score et ▲▼ ; le score lu reste le bon', async () => {
    const srv = await dejaDansLaSeance()
    srv.pousser(vueDe(avancer(bienRepondu())))
    srv.pousser(vueDe(avancer(avancer(bienRepondu()))))
    const score = document.querySelector('.fin__score')
    expect(score?.querySelector('.telephone__score-ancien')).toHaveTextContent('0')
    expect(score?.querySelector('.telephone__score-ancien')).toHaveAttribute('aria-hidden', 'true')
    expect(score?.querySelector('.telephone__score-nouveau')).toHaveTextContent('1')
    expect(screen.getByText(/1er sur 3/)).toBeInTheDocument()
  })

  it("à la fin, laisse le podium se dévoiler sur l'écran avant de montrer la place", async () => {
    const srv = await dejaDansLaSeance()
    let etat = enDuel()
    while (!(etat.etape.phase === 'revelation' && etat.etape.index === 9)) etat = avancer(etat)
    srv.pousser(vueDe(etat))
    srv.pousser(vueDe(avancer(etat, CONSEILS[0].id)))
    const attente = screen.getByRole('heading', { name: "Regarde l'écran : le podium se dévoile !" })
    expect(attente).toHaveFocus()
    expect(screen.queryByText(/sur 3/)).not.toBeInTheDocument()
    passer(SUSPENSE_PODIUM_MS)
    expect(screen.getByRole('heading', { name: 'Séance terminée !' })).toHaveFocus()
    expect(screen.getByText(/1er ex aequo sur 3/)).toBeInTheDocument()
  })

  it('seul dans la Séance, pas de podium à attendre', async () => {
    const srv = await dejaDansLaSeance()
    let etat = arrivee(creerSeance({ duels: DUELS }), 'Camille')
    while (!(etat.etape.phase === 'revelation' && etat.etape.index === 9)) etat = avancer(etat)
    srv.pousser(vueDe(etat))
    srv.pousser(vueDe(avancer(etat, CONSEILS[0].id)))
    expect(screen.getByRole('heading', { name: 'Séance terminée !' })).toBeInTheDocument()
  })

  it('annonce un Duel thématique sans retarder la réponse', async () => {
    const index = DUELS.findIndex((d) => d.thematique)
    let etat = enAttente()
    while (!(etat.etape.phase === 'duel' && etat.etape.index === index)) etat = avancer(etat)
    const srv = await dejaDansLaSeance()
    srv.pousser(vueDe(enAttente()))
    srv.pousser(vueDe(etat))
    expect(document.querySelector('.telephone__annonce--glisse')).toHaveTextContent(DUELS[index].thematique!.titre)
    expect(document.querySelector('.difficulte--entree')).not.toBeNull()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.click(carte(new RegExp(DUELS[index].a.titre)))
    expect(srv.envoyes).toEqual([{ type: 'repondre', duel: index, idChoisi: DUELS[index].a.id }])
  })
})

describe('la reconnexion', () => {
  it("demande le code quand la Séance retenue a été effacée, au lieu d'attendre sans fin (issue 225)", async () => {
    window.location.hash = '#rejoindre'
    const srv = await dejaDansLaSeance({ faux: serveurDeTest('inconnue') })
    expect(screen.getByRole('heading', { name: 'Rejoindre la séance' })).toBeInTheDocument()
    expect(screen.getByLabelText('Code de la séance')).toHaveValue('')
    expect(srv.memoire.rejointe()).toBeNull()
    expect(srv.connexions).toHaveLength(0)
  })

  it("ne se branche sur la Séance retenue que si elle existe, même quand son code est dans l'adresse", async () => {
    const srv = await dejaDansLaSeance({ faux: serveurDeTest('inconnue') })
    expect(screen.getByLabelText('Code de la séance')).toHaveValue(CODE)
    expect(await screen.findByText(/Aucune séance avec ce code/)).toBeInTheDocument()
    expect(srv.memoire.rejointe()).toBeNull()
    expect(srv.connexions).toHaveLength(0)
  })

  it('garde la Séance retenue quand le serveur ne répond pas, et tente de la reprendre', async () => {
    window.location.hash = '#rejoindre'
    const srv = await dejaDansLaSeance({ faux: serveurDeTest(null) })
    expect(srv.memoire.rejointe()).toMatchObject({ code: CODE, jeton: JETON })
    expect(srv.connexions).toHaveLength(1)
  })

  it('demande le code à qui revient sur /rejoindre après une Séance terminée', async () => {
    window.location.hash = '#rejoindre'
    const srv = await dejaDansLaSeance({ faux: serveurDeTest({ avecClassement: true, ouverte: false }) })
    expect(screen.getByLabelText('Code de la séance')).toHaveValue('')
    expect(srv.memoire.rejointe()).toBeNull()
    expect(srv.connexions).toHaveLength(0)
  })

  it('rend sa fin de Séance à qui recharge la page, même après avoir tapé le code à la main', async () => {
    window.location.hash = '#rejoindre'
    const srv = afficher()
    fireEvent.change(screen.getByLabelText('Code de la séance'), { target: { value: CODE } })
    fireEvent.change(await screen.findByLabelText('Ton pseudo (affiché au classement)'), { target: { value: 'Camille' } })
    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }))
    srv.pousser(vueDe(enAttente()))
    srv.unmount()

    // La page est rechargée une fois la Séance terminée : le serveur ne la dit plus ouverte.
    const repris = afficher({ memoire: srv.memoire, faux: serveurDeTest({ avecClassement: true, ouverte: false }) })
    await reponseDuServeur()
    let etat = enAttente()
    while (etat.etape.phase !== 'fin') etat = avancer(etat, CONSEILS[0].id)
    repris.pousser(vueDe(etat))
    expect(screen.getByRole('heading', { name: 'Séance terminée !' })).toBeInTheDocument()
    expect(repris.memoire.rejointe()).toMatchObject({ code: CODE, jeton: JETON })
  })

  it('reprend la Séance avec le jeton retenu, sans repasser par le formulaire', async () => {
    const srv = await dejaDansLaSeance()
    expect(screen.queryByRole('heading', { name: 'Rejoindre la séance' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Connexion à la séance…' })).toBeInTheDocument()
    expect(srv.connexions[0].bonjour).toEqual({ type: 'bonjour', role: 'participant', jeton: JETON, pseudo: 'Camille' })
    srv.pousser(vueDe(avancer(enAttente())))
    expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
  })

  it("ignore la Séance retenue quand le QR code d'une autre Séance est scanné", async () => {
    window.location.hash = '#rejoindre/ABCDEF'
    const srv = await dejaDansLaSeance()
    expect(screen.getByRole('heading', { name: 'Rejoindre la séance' })).toBeInTheDocument()
    expect(screen.getByLabelText('Code de la séance')).toHaveValue('ABCDEF')
    expect(srv.connexions).toHaveLength(0)
  })

  it("oublie le jeton et revient au formulaire quand l'Animateur retire le Participant", async () => {
    const srv = await dejaDansLaSeance()
    srv.pousser(vueDe(enAttente()))
    srv.recevoir({ type: 'retire' })
    expect(screen.getByRole('alert')).toHaveTextContent("L'animateur t'a retiré de la séance")
    expect(srv.memoire.rejointe()).toBeNull()
  })

  it('propose de réessayer quand la Séance ne répond pas', async () => {
    const srv = await dejaDansLaSeance()
    srv.etat('arretee')
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(srv.connexions).toHaveLength(2)
    expect(srv.connexions[0].fermee).toBe(true)
  })
})
