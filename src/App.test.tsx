import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { redigerConseil, valeursDe } from './domaine/conseils.ts'
import { CONSEILS } from './donnees/conseils.ts'
import { chargerCalendrier, GESTES_CALCULES, INSTANTANE } from './donnees/index.ts'
import { moinsEmetteur, plusEmetteur } from './domaine/duel.ts'
import { contenant, texteVu } from './test/texte.ts'
import { codesDuCalendrier, pairesDesDerniersJours } from './domaine/calendrier.ts'
import { genererPartie } from './domaine/generateur.ts'
import type { ComptesDesPaires } from './domaine/taux-d-erreur.ts'
import type { EtatDuCompte, ReponseAuDepot, ServeurDuCompte } from './navigateur/compte.ts'
import { PROGRESSION_VIDE, type Progression } from './domaine/progression.ts'
import { creerMemoire, type Stockage } from './navigateur/memoire.ts'
import { demanderMemoireDurable } from './navigateur/memoire-durable.ts'
import type { ReponseDeFin } from './navigateur/rang-du-jour.ts'
import { signalerNouvelleVersion } from './navigateur/mise-a-jour.ts'
import {
  TITRE_ACCUEIL,
  TITRE_CHOIX_SEANCE,
  TITRE_CLASSE,
  TITRE_EN_SAVOIR_PLUS,
  TITRE_GROUPE,
  TITRE_INTROUVABLE,
  TITRE_MENTIONS_LEGALES,
} from './referencement.ts'

/** Le score de l'écran de fin : son texte final, présent dès l'affichage, pendant que le nombre monte par-dessus. */
const scoreDeFin = () => Number(screen.getByText('/10').parentElement?.firstElementChild?.firstElementChild?.textContent)

// Le vrai générateur, observé : on lit ce que l'application lui demande d'écarter.
vi.mock('./domaine/generateur.ts', async (importOriginal) => {
  const original = await importOriginal<typeof import('./domaine/generateur.ts')>()
  return { ...original, genererPartie: vi.fn(original.genererPartie) }
})

// La demande de mémoire durable, observée : on vérifie seulement quand l'application la fait (#160).
vi.mock('./navigateur/memoire-durable.ts', () => ({ demanderMemoireDurable: vi.fn(async () => 'sans-demande') }))

/** Un faux localStorage, partagé entre deux affichages de l'application (comme avant et après un rechargement). */
function stockage(): Stockage {
  const donnees = new Map<string, string>()
  return { getItem: (cle) => donnees.get(cle) ?? null, setItem: (cle, valeur) => void donnees.set(cle, valeur) }
}

describe('Application', () => {
  it('affiche le nom du jeu comme titre principal', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Duel Carbone' })).toBeInTheDocument()
  })

  it("garde dans l'onglet le titre descriptif de index.html (Google lit la page une fois le jeu affiché)", () => {
    document.title = ''
    render(<App />)
    expect(document.title).toBe(TITRE_ACCUEIL)
  })

  it("lance une Partie libre depuis l'accueil, en un clic", () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Lequel émet le plus ?' })).toBeInTheDocument()
  })
})

describe('Application : mémoire locale', () => {
  it('retient les 10 paires de la Partie lancée, pour les éviter ensuite', () => {
    const memoire = creerMemoire(stockage())
    render(<App memoire={memoire} />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    expect(memoire.pairesRecentes().size).toBe(10)
  })

  it("affiche le record sur l'accueil, même après un rechargement", () => {
    const s = stockage()
    creerMemoire(s).enregistrerScore(8)
    render(<App memoire={creerMemoire(s)} />)
    expect(screen.getByText("Ton record à l'entraînement : 8/10")).toBeInTheDocument()
  })

  it('reste jouable sans stockage', () => {
    render(<App memoire={creerMemoire(null)} />)
    expect(screen.queryByText(/record/i)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
  })
})

describe('Application : accueil', () => {
  it('montre le logo du jeu à côté de son nom', () => {
    const { container } = render(<App />)
    expect(container.querySelector('.entete img')).toHaveAttribute('src', expect.stringMatching(/favicon\.svg$/))
  })

  it("ramène à l'accueil d'un clic sur le logo, même en pleine Partie", async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Duel Carbone' }))
    await waitFor(() => expect(screen.queryByText('Duel 1/10')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: /Duel du jour n° / })).toBeInTheDocument()
  })

  it("ramène à l'accueil avec le bouton « Retour » du téléphone, au lieu de quitter le jeu", async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
    act(() => window.history.back())
    await waitFor(() => expect(screen.queryByText('Duel 1/10')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: "S'entraîner" })).toBeInTheDocument()
  })

  it('propose une croix pour quitter la Partie, pendant les Duels seulement', async () => {
    render(<App />)
    expect(screen.queryByRole('button', { name: 'Quitter la partie' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    fireEvent.click(screen.getByRole('button', { name: 'Quitter la partie' }))
    await waitFor(() => expect(screen.queryByText('Duel 1/10')).not.toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Quitter la partie' })).not.toBeInTheDocument()
    // Rien de plus dans l'historique : un « Retour » de plus ne revient pas dans la Partie.
    expect(window.history.state).toBeNull()
  })

  it('ouvre « Comment ça marche ? » depuis le pied de page, sur tous les écrans, même en pleine Partie', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
    expect(screen.getByRole('button', { name: 'Duel suivant →' })).toBeInTheDocument()
    fireEvent.click(within(screen.getByRole('contentinfo')).getByRole('button', { name: 'Comment ça marche ?' }))
    const fenetre = screen.getByRole('dialog', { name: 'Comment ça marche ?' })
    expect(within(fenetre).getByRole('heading', { name: "1. Deux gestes s'affrontent" })).toBeInTheDocument()
  })

  it('mène aux deux pages à lire : En savoir plus, puis Mentions légales', () => {
    render(<App />)
    const pied = screen.getByRole('contentinfo')
    expect(within(pied).getByRole('link', { name: 'En savoir plus' })).toHaveAttribute('href', '/en-savoir-plus')
    expect(within(pied).getByRole('link', { name: 'Mentions légales' })).toHaveAttribute('href', '/mentions-legales')
    expect(pied.textContent).toBe('Comment ça marche ? · En savoir plus · Mentions légales')
  })

  it("garde les liens vers l'ADEME et vers GitHub pour les pages à lire", () => {
    render(<App />)
    expect(screen.queryByRole('link', { name: /ADEME/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /GitHub/ })).not.toBeInTheDocument()
  })
})

describe('Application : page En savoir plus', () => {
  // Chaque test repart de l'accueil : on efface l'ancre laissée par le précédent.
  afterEach(() => {
    window.location.hash = ''
  })

  it("s'ouvre directement depuis son adresse (/en-savoir-plus)", async () => {
    window.history.replaceState(null, '', '/en-savoir-plus')
    render(<App />)
    expect(await screen.findByRole('heading', { level: 2, name: 'En savoir plus' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: "S'entraîner" })).not.toBeInTheDocument()
    expect(document.title).toBe(TITRE_EN_SAVOIR_PLUS)
    // La frise d'icônes accompagne la lecture.
    expect(document.querySelector('.frise')).toBeInTheDocument()
  })

  it("s'ouvre aussi depuis ses anciennes adresses (#en-savoir-plus, #sources), pour les liens déjà partagés", async () => {
    for (const ancre of ['#en-savoir-plus', '#sources']) {
      window.location.hash = ancre
      const { unmount } = render(<App />)
      expect(await screen.findByRole('heading', { level: 2, name: 'En savoir plus' })).toBeInTheDocument()
      unmount()
    }
  })

  it("s'ouvre d'un clic, puis ramène à l'accueil", async () => {
    render(<App />)
    fireEvent.click(screen.getAllByRole('link', { name: 'En savoir plus' })[0])
    expect(await screen.findByRole('heading', { level: 2, name: 'En savoir plus' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: /Retour au jeu/ }))
    expect(await screen.findByRole('button', { name: "S'entraîner" })).toBeInTheDocument()
    // Un titre court : un lecteur d'écran le lit à chaque retour à l'accueil (#236).
    expect(document.title).toBe('Accueil · Duel Carbone')
  })

  it("dit dans l'onglet à quoi l'on joue, puis qu'on est revenu à l'accueil (#236)", async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    expect(document.title).toBe('Entraînement · Duel Carbone')
    fireEvent.click(screen.getByRole('button', { name: 'Quitter la partie' }))
    await waitFor(() => expect(document.title).toBe('Accueil · Duel Carbone'))
  })

  it("va droit au titre de la page ouverte, sans passer par le haut de la page, dont le titre serait lu en plus (#236)", async () => {
    render(<App />)
    const surLaPage = vi.spyOn(document.body, 'focus')
    fireEvent.click(screen.getAllByRole('link', { name: 'En savoir plus' })[0])
    expect(await screen.findByRole('heading', { level: 2, name: 'En savoir plus' })).toHaveFocus()
    expect(surLaPage).not.toHaveBeenCalled()
    // L'accueil n'a pas de titre à lui : le clavier repart du haut de la page.
    fireEvent.click(screen.getByRole('link', { name: /Retour au jeu/ }))
    expect(surLaPage).toHaveBeenCalledOnce()
    surLaPage.mockRestore()
  })

  it('garde la Partie en cours pendant la lecture des sources', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    // Le joueur répond au Duel 1 : la révélation s'affiche.
    fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
    const suivant = screen.getByRole('button', { name: 'Duel suivant →' })
    fireEvent.click(screen.getByRole('link', { name: 'En savoir plus' }))
    await screen.findByRole('heading', { level: 2, name: 'En savoir plus' })
    expect(suivant).not.toBeVisible()
    fireEvent.click(screen.getByRole('link', { name: /Retour au jeu/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Duel suivant →' })).toBeVisible())
    expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
  })

  it('garde aussi la Partie quand on revient de la lecture par le bouton « Retour »', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    fireEvent.click(screen.getByRole('link', { name: 'En savoir plus' }))
    await screen.findByRole('heading', { level: 2, name: 'En savoir plus' })
    expect(window.location.pathname).toBe('/en-savoir-plus')
    act(() => window.history.back())
    await waitFor(() => expect(screen.getByText('Duel 1/10')).toBeVisible())
  })
})

describe('Application : la Page de présentation pour la classe', () => {
  it("s'ouvre directement depuis son adresse (/classe), avec son titre", async () => {
    window.history.replaceState(null, '', '/classe')
    render(<App />)
    expect(await screen.findByRole('heading', { level: 2, name: 'Faire jouer une classe' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: "S'entraîner" })).not.toBeInTheDocument()
    expect(document.title).toBe(TITRE_CLASSE)
  })

  it("s'ouvre depuis l'accueil, sans recharger, et mène à l'écran de création d'une séance", async () => {
    window.history.replaceState(null, '', '/')
    render(<App />)
    fireEvent.click(screen.getByRole('link', { name: 'Faire jouer une classe' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Faire jouer une classe' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/classe')
    fireEvent.click(screen.getByRole('link', { name: 'Animer une séance →' }))
    await waitFor(() => expect(window.location.hash).toBe('#animer'))
    window.history.replaceState(null, '', '/')
  })
})

describe('Application : la Page de présentation pour les groupes', () => {
  it("s'ouvre directement depuis son adresse (/groupe), avec son titre", async () => {
    window.history.replaceState(null, '', '/groupe')
    render(<App />)
    expect(await screen.findByRole('heading', { level: 2, name: 'Animer un groupe' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: "S'entraîner" })).not.toBeInTheDocument()
    expect(document.title).toBe(TITRE_GROUPE)
  })

  it("s'ouvre depuis l'accueil, sans recharger, et mène à l'écran de création d'une séance", async () => {
    window.history.replaceState(null, '', '/')
    render(<App />)
    fireEvent.click(screen.getByRole('link', { name: 'Animer un groupe' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Animer un groupe' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/groupe')
    fireEvent.click(screen.getByRole('link', { name: 'Animer une séance →' }))
    await waitFor(() => expect(window.location.hash).toBe('#animer'))
    window.history.replaceState(null, '', '/')
  })
})

describe('Application : une adresse inconnue', () => {
  it("affiche la page « introuvable », qui ramène au jeu", async () => {
    window.history.replaceState(null, '', '/classe-verte')
    render(<App />)
    expect(screen.getByRole('heading', { level: 2, name: "Cette page n'existe pas" })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: "S'entraîner" })).not.toBeInTheDocument()
    expect(document.title).toBe(TITRE_INTROUVABLE)
    fireEvent.click(screen.getByRole('link', { name: 'Aller au Duel du jour' }))
    expect(await screen.findByRole('button', { name: "S'entraîner" })).toBeVisible()
    expect(window.location.pathname).toBe('/')
  })
})

describe('Application : page Mentions légales et vie privée', () => {
  afterEach(() => {
    window.location.hash = ''
  })

  it("s'ouvre directement depuis son adresse (/mentions-legales), avec la base légale et la CNIL", async () => {
    window.history.replaceState(null, '', '/mentions-legales')
    render(<App />)
    expect(await screen.findByRole('heading', { level: 2, name: 'Mentions légales et vie privée' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Qui est responsable, et sur quelle base' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'adresser une plainte à la CNIL' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: "S'entraîner" })).not.toBeInTheDocument()
    expect(document.title).toBe(TITRE_MENTIONS_LEGALES)
  })

  it("s'ouvre depuis le pied de page, mène à En savoir plus, puis ramène au jeu", async () => {
    render(<App />)
    fireEvent.click(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Mentions légales' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Mentions légales et vie privée' })).toHaveFocus()
    fireEvent.click(screen.getByRole('link', { name: /Pourquoi ce jeu, ses règles/ }))
    // L'autre page à lire s'ouvre, et le lecteur d'écran repart de son titre.
    expect(await screen.findByRole('heading', { level: 2, name: 'En savoir plus' })).toHaveFocus()
    expect(document.title).toBe(TITRE_EN_SAVOIR_PLUS)
    fireEvent.click(screen.getByRole('link', { name: /Retour au jeu/ }))
    expect(await screen.findByRole('button', { name: "S'entraîner" })).toBeInTheDocument()
  })

  it('garde la Partie en cours pendant la lecture', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
    const suivant = screen.getByRole('button', { name: 'Duel suivant →' })
    fireEvent.click(screen.getByRole('link', { name: 'Mentions légales' }))
    await screen.findByRole('heading', { level: 2, name: 'Mentions légales et vie privée' })
    expect(suivant).not.toBeVisible()
    fireEvent.click(screen.getByRole('link', { name: /Retour au jeu/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Duel suivant →' })).toBeVisible())
  })
})

describe('Application : animer ou rejoindre une Séance', () => {
  afterEach(() => {
    window.location.hash = ''
  })

  it("s'ouvre depuis l'accueil, avec ses deux chemins", async () => {
    render(<App />)
    const lien = screen.getByRole('link', { name: 'Séance à plusieurs' })
    expect(lien).toHaveAttribute('href', '/#seance')
    fireEvent.click(lien)
    expect(await screen.findByRole('heading', { level: 2, name: 'Animer ou rejoindre une séance' })).toHaveFocus()
    expect(document.title).toBe(TITRE_CHOIX_SEANCE)
    expect(screen.getByRole('link', { name: 'Créer une séance' })).toHaveAttribute('href', '/#animer')
    expect(screen.queryByRole('button', { name: "S'entraîner" })).not.toBeInTheDocument()
  })

  it('mène le Participant à la page du téléphone, avec le code tapé', () => {
    window.location.hash = '#seance'
    render(<App />)
    fireEvent.change(screen.getByLabelText("Le code affiché sur l'écran de la séance"), { target: { value: 'k7rm 4p' } })
    fireEvent.click(screen.getByRole('button', { name: 'Rejoindre' }))
    expect(window.location.hash).toBe('#rejoindre/K7RM4P')
  })
})

describe('Application : le Duel Carbone du jour', () => {
  // Un jour fixe, couvert par le calendrier : le 7e jour depuis le lancement du 14/11 (n° 7).
  const JOUR = '2026-11-20'
  // Le bouton reste désactivé tant que le calendrier (chargé à part) n'est pas arrivé.
  const boutonDuJour = async () => {
    const bouton = await screen.findByRole('button', { name: /Duel du jour n° 7|Revoir mon récapitulatif/ })
    await waitFor(() => expect(bouton).toBeEnabled())
    return bouton
  }
  // Un Duel thématique s'annonce d'abord : on ferme l'annonce pour accéder aux cartes.
  const fermerAnnonce = () => {
    const auDuel = screen.queryByRole('button', { name: 'Au duel !' })
    if (auDuel) fireEvent.click(auDuel)
  }
  const titresDesCartes = () =>
    within(screen.getByRole('region', { name: 'Lequel émet le plus ?' }))
      .getAllByRole('button')
      .map((b) => b.textContent)

  it('propose le Duel Carbone du jour, numéroté, et la Partie libre', async () => {
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} />)
    expect(await boutonDuJour()).toHaveTextContent('Jouer le Duel du jour n° 7')
    expect(screen.getByRole('button', { name: "S'entraîner" })).toBeInTheDocument()
  })

  it('donne les mêmes Duels sur deux appareils différents, le même jour', async () => {
    const premier = render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} />)
    fireEvent.click(await boutonDuJour())
    fermerAnnonce()
    const surLePremier = titresDesCartes()
    premier.unmount()
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} />)
    fireEvent.click(await boutonDuJour())
    fermerAnnonce()
    expect(titresDesCartes()).toEqual(surLePremier)
  })

  it('reprend une Partie du jour interrompue au même Duel, avec les réponses déjà données', async () => {
    const s = stockage()
    const avant = render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} />)
    fireEvent.click(await boutonDuJour())
    for (let i = 0; i < 2; i++) {
      fermerAnnonce()
      fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
      fireEvent.click(screen.getByRole('button', { name: 'Duel suivant →' }))
    }
    // Quittée avec la croix : sinon, le jeu se rouvrirait directement dans la Partie (issue 223).
    fireEvent.click(screen.getByRole('button', { name: 'Quitter la partie' }))
    await waitFor(() => expect(screen.queryByText('Duel 3/10')).not.toBeInTheDocument())
    avant.unmount()
    render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} />)
    const bouton = await boutonDuJour()
    expect(bouton).toHaveTextContent('Reprendre le Duel du jour n° 7')
    fireEvent.click(bouton)
    expect(screen.getByText('Duel 3/10')).toBeInTheDocument()
  })

  it("ne se rejoue pas : une fois terminé, l'accueil propose de revoir le résultat, et la Partie libre reste là", async () => {
    const s = stockage()
    render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} />)
    fireEvent.click(await boutonDuJour())
    for (let i = 0; i < 10; i++) {
      fermerAnnonce()
      fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
      fireEvent.click(screen.getByRole('button', { name: i === 9 ? 'Voir mon score' : 'Duel suivant →' }))
    }
    expect(screen.getByRole('heading', { name: 'Duel du jour n° 7' })).toBeInTheDocument()
    expect(screen.getByText(/Série : 1 jour d'affilée/)).toBeInTheDocument()
    // Après le Duel du jour, la Survie est mise en avant ; l'Entraînement reste proposé, en dessous.
    expect(screen.getByRole('button', { name: 'Lancer une Survie' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'entraîne-toi' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rejouer' })).not.toBeInTheDocument()
  })

  it("affiche le résultat et la série sur l'accueil le jour même, et la série encore le lendemain", async () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    memoire.terminerPartieDuJour('2026-11-19', 7)
    // Avec ses réponses, comme une vraie Partie : sans elles, il n'y aurait ni grille ni Récapitulatif à revoir.
    const duels = [...codesDuCalendrier(await chargerCalendrier(), JOUR)!]
    memoire.commencerPartieDuJour(JOUR, duels)
    duels.forEach((code, i) => memoire.enregistrerReponseDuJour(JOUR, code.split('>')[0], i))
    memoire.terminerPartieDuJour(JOUR, 8)
    const jourMeme = render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} />)
    expect(await boutonDuJour()).toHaveTextContent('Revoir mon récapitulatif')
    expect(screen.getByLabelText('8 bonnes réponses sur 10')).toBeInTheDocument()
    expect(screen.getByText('🔥 2 jours')).toBeInTheDocument()
    jourMeme.unmount()
    render(<App memoire={creerMemoire(s)} aujourdhui="2026-11-21" />)
    expect(await screen.findByRole('button', { name: 'Jouer le Duel du jour n° 8' })).toBeInTheDocument()
    expect(screen.getByText(/Série de 2 jours\./)).toBeInTheDocument()
    // Le score de la veille, à battre.
    expect(screen.getByText('8/10')).toBeInTheDocument()
  })

  it('au retour après un jour manqué, le Joker protège la série ; au 7e jour joué, un Joker est gagné', async () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    // Du 7 au 13 novembre : 7 jours, un Joker. Le 14 à 18, encore 5 jours ; le 19 est manqué.
    for (let jour = 7; jour <= 18; jour++) memoire.terminerPartieDuJour(`2026-11-${String(jour).padStart(2, '0')}`, 7)
    const accueil = render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} />)
    expect(await boutonDuJour()).toHaveTextContent('Jouer le Duel du jour n° 7')
    expect(screen.getByText('Ton joker a protégé ta série hier')).toBeInTheDocument()
    expect(screen.getByText(/Série de 12 jours\./)).toBeInTheDocument()
    fireEvent.click(await boutonDuJour())
    for (let i = 0; i < 10; i++) {
      fermerAnnonce()
      fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
      fireEvent.click(screen.getByRole('button', { name: i === 9 ? 'Voir mon score' : 'Duel suivant →' }))
    }
    // 12 jours, un jour protégé, un jour joué : 13. Pas de palier, donc pas de Joker gagné.
    expect(screen.getByText(/Série : 13 jours d'affilée/)).toBeInTheDocument()
    expect(screen.queryByText(/Joker/)).not.toBeInTheDocument()
    accueil.unmount()
    // Le lendemain, le message est passé, et le Joker dépensé.
    render(<App memoire={creerMemoire(s)} aujourdhui="2026-11-21" />)
    expect(await screen.findByText(/Série de 13 jours\./)).toBeInTheDocument()
    expect(screen.queryByText(/Joker/)).not.toBeInTheDocument()
  })

  it('annonce le Joker gagné au palier à la fin du Duel du jour, mais pas quand on revoit son Récapitulatif', async () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    for (let jour = 14; jour <= 19; jour++) memoire.terminerPartieDuJour(`2026-11-${jour}`, 7)
    render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} />)
    fireEvent.click(await boutonDuJour())
    for (let i = 0; i < 10; i++) {
      fermerAnnonce()
      fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
      fireEvent.click(screen.getByRole('button', { name: i === 9 ? 'Voir mon score' : 'Duel suivant →' }))
    }
    expect(screen.getByText('Tu gagnes un joker !').closest('p')).toHaveTextContent('protégera ta série')
    // Retour à l'accueil : le Joker est à côté de la série.
    fireEvent.click(screen.getByRole('link', { name: /Duel Carbone/ }))
    expect(await screen.findByText(/🃏 1 joker/)).toBeInTheDocument()
    fireEvent.click(await boutonDuJour())
    expect(screen.getByRole('heading', { name: 'Duel du jour n° 7' })).toBeInTheDocument()
    expect(screen.queryByText('Tu gagnes un joker !')).not.toBeInTheDocument()
  })

  it('montre la grille du Duel du jour joué, une case par réponse', async () => {
    const s = stockage()
    const partie = render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} />)
    fireEvent.click(await boutonDuJour())
    for (let i = 0; i < 10; i++) {
      fermerAnnonce()
      fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
      fireEvent.click(screen.getByRole('button', { name: i === 9 ? 'Voir mon score' : 'Duel suivant →' }))
    }
    const score = scoreDeFin()
    partie.unmount()
    // Retour sur l'accueil (comme après un rechargement) : le score, et sa grille de 10 cases.
    render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} />)
    const grille = await screen.findByLabelText(`${score} bonnes réponses sur 10`)
    await waitFor(() => expect(grille.querySelectorAll('.bon')).toHaveLength(score))
    expect(grille.querySelectorAll('.mauvais')).toHaveLength(10 - score)
  })

  it("à la fin d'une Partie libre, propose d'abord le Duel du jour, qui se lance d'un clic", async () => {
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} />)
    await boutonDuJour()
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    for (let i = 0; i < 10; i++) {
      fermerAnnonce()
      fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
      fireEvent.click(screen.getByRole('button', { name: i === 9 ? 'Voir mon score' : 'Duel suivant →' }))
    }
    fireEvent.click(screen.getByRole('button', { name: 'Jouer le Duel du jour n° 7' }))
    fermerAnnonce()
    expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
  })

  it("ne montre la frise qui défile qu'à l'écran de fin : ni sur l'accueil (la vitrine y défile déjà), ni pendant les Duels", async () => {
    const { container } = render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} />)
    await boutonDuJour()
    expect(container.querySelector('.frise')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    for (let i = 0; i < 10; i++) {
      fermerAnnonce()
      expect(container.querySelector('.frise')).not.toBeInTheDocument()
      fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
      fireEvent.click(screen.getByRole('button', { name: i === 9 ? 'Voir mon score' : 'Duel suivant →' }))
    }
    expect(screen.getByRole('heading', { name: 'Partie terminée !' })).toBeInTheDocument()
    expect(container.querySelector('.frise')).toBeInTheDocument()
  })

  it('retient les Duels du jour au lancement, et reprend ceux-là même si le calendrier a changé entre-temps', async () => {
    const s = stockage()
    const avant = render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} />)
    fireEvent.click(await boutonDuJour())
    expect(creerMemoire(s).partieDuJour(JOUR)?.duels).toHaveLength(10)
    avant.unmount()
    // Une Partie du jour commencée avec d'autres Duels (une ancienne version du jeu, un autre calendrier).
    const autre = creerMemoire(stockage())
    const duels = ['jean>paris-marseille-tgv', ...Array(9).fill('steak-boeuf>avocat')]
    autre.commencerPartieDuJour(JOUR, duels)
    render(<App memoire={autre} aujourdhui={JOUR} />)
    fireEvent.click(await boutonDuJour())
    fermerAnnonce()
    expect(titresDesCartes().join(' ')).toMatch(/jean.*Paris–Marseille en TGV/)
  })

  it("écarte de la Partie libre les Duels du jour des 10 derniers jours, aujourd'hui compris (issue 127)", async () => {
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} />)
    await boutonDuJour() // le calendrier est arrivé
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    const duJour = pairesDesDerniersJours(await chargerCalendrier(), JOUR)
    expect(duJour).toHaveLength(100)
    const ecartees = vi.mocked(genererPartie).mock.lastCall?.[0].pairesRecentes ?? new Set()
    expect(duJour.filter((cle) => !ecartees.has(cle))).toEqual([])
  })

  it('reste jouable sans stockage', async () => {
    render(<App memoire={creerMemoire(null)} aujourdhui={JOUR} />)
    fireEvent.click(await boutonDuJour())
    expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
  })
})

describe("Application : le Carnet à l'accueil et en fin de Partie (issue 208)", () => {
  const jouerDixDuels = () => {
    for (let i = 0; i < 10; i++) {
      const auDuel = screen.queryByRole('button', { name: 'Au duel !' })
      if (auDuel) fireEvent.click(auDuel)
      fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
      fireEvent.click(screen.getByRole('button', { name: i === 9 ? 'Voir mon score' : 'Duel suivant →' }))
    }
  }

  it("n'affiche l'entrée du Carnet qu'après le premier Geste découvert", () => {
    render(<App memoire={creerMemoire(stockage())} />)
    expect(screen.queryByRole('link', { name: /Carnet des gestes/ })).toBeNull()
  })

  it('montre en fin de Partie les Gestes découverts pour la première fois, puis seulement les nouveaux de la Partie suivante', () => {
    const memoire = creerMemoire(stockage())
    render(<App memoire={memoire} />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    jouerDixDuels()
    const premiere = memoire.carnet().length
    const carte = screen.getByRole('link', { name: new RegExp(`${premiere} nouveaux gestes dans ton carnet`) })
    expect(carte).toHaveAttribute('href', '/#carnet')
    expect(carte).toHaveTextContent(`Voir mon carnet (${premiere}/${GESTES_CALCULES.length})`)

    // Une seconde Partie : seuls les Gestes qu'elle découvre comptent, pas ceux de la première.
    fireEvent.click(screen.getByRole('button', { name: 'Rejouer' }))
    jouerDixDuels()
    const nouveaux = memoire.carnet().length - premiere
    if (nouveaux === 0) expect(screen.queryByRole('link', { name: /nouveaux? gestes? dans ton carnet/ })).toBeNull()
    else expect(screen.getByRole('link', { name: new RegExp(`^${nouveaux} nouveaux? gestes? dans ton carnet`) })).toBeVisible()

    // De retour sur l'accueil (le jeu rouvert), l'entrée du Carnet le compte.
    cleanup()
    render(<App memoire={memoire} />)
    expect(screen.getByRole('link', { name: /Carnet des gestes/ })).toHaveTextContent(
      `${memoire.carnet().length} / ${GESTES_CALCULES.length} découverts`,
    )
  })
})

describe("Application : le Carnet se remplit sans rien afficher (lot 1 de l'issue 163)", () => {
  const JOUR = '2026-11-20'
  const jouerUnDuel = () => {
    const annonce = screen.queryByRole('button', { name: 'Au duel !' })
    if (annonce) fireEvent.click(annonce)
    fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
  }

  it("découvre les deux Gestes d'un Duel du jour dès sa révélation, pas avant", async () => {
    const memoire = creerMemoire(stockage())
    render(<App memoire={memoire} aujourdhui={JOUR} />)
    const bouton = await screen.findByRole('button', { name: /Duel du jour n° 7/ })
    await waitFor(() => expect(bouton).toBeEnabled())
    fireEvent.click(bouton)
    expect(memoire.carnet()).toEqual([])
    jouerUnDuel()
    const [premier] = codesDuCalendrier(await chargerCalendrier(), JOUR)!
    expect(memoire.carnet()).toEqual(premier.split('>').sort())
  })

  it("découvre aussi les Gestes d'un Duel d'Entraînement révélé", () => {
    const memoire = creerMemoire(stockage())
    render(<App memoire={memoire} />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    jouerUnDuel()
    const duel = vi.mocked(genererPartie).mock.results.at(-1)?.value[0]
    expect(memoire.carnet()).toEqual([duel.a.id, duel.b.id].sort())
  })

  it("reprend une fois, à l'arrivée du calendrier, les Gestes des Parties du jour d'une ancienne mémoire", async () => {
    const s = stockage()
    // Une mémoire de la version 3 : le Duel du jour de la veille terminé, rien d'autre.
    s.setItem(
      'duel-carbone/memoire',
      JSON.stringify({ version: 3, joursJoues: ['2026-11-19'], joursProteges: [], jokers: 0, partiesRecentes: [], duJour: null }),
    )
    const memoire = creerMemoire(s)
    render(<App memoire={memoire} aujourdhui={JOUR} />)
    const veille = codesDuCalendrier(await chargerCalendrier(), '2026-11-19')!
    await waitFor(() => expect(memoire.carnet()).toEqual([...new Set(veille.flatMap((code) => code.split('>')))].sort()))
    expect(screen.getByText(/Série/)).toBeInTheDocument()
  })
})

describe('Application : le Rang du jour', () => {
  const JOUR = '2026-11-20'
  const NUMERO = 7
  /** Un faux serveur du Rang du jour : il répond les Effectifs donnés, ou rien (null : hors ligne, en panne). */
  const fauxServeur = (effectifs: number[] | null, paires: ComptesDesPaires | null = null) => ({
    envoyer: vi.fn(async (_numero: number, _choix: string[]): Promise<ReponseDeFin | null> => (effectifs ? { effectifs, paires } : null)),
    lire: vi.fn(async (_numero: number) => effectifs),
    lireTaux: vi.fn(async (_cles: string[]) => paires),
    envoyerReponses: vi.fn(async (_duels: string[], _choix: string[]) => paires),
  })
  const lancerLeDuelDuJour = async () => {
    const bouton = await screen.findByRole('button', { name: /Jouer le Duel du jour/ })
    await waitFor(() => expect(bouton).toBeEnabled())
    fireEvent.click(bouton)
  }
  /** Joue les 10 Duels de la Partie en cours en touchant toujours la première carte ; rend le score. */
  const jouerDixDuels = () => {
    for (let i = 0; i < 10; i++) {
      const auDuel = screen.queryByRole('button', { name: 'Au duel !' })
      if (auDuel) fireEvent.click(auDuel)
      fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
      fireEvent.click(screen.getByRole('button', { name: i === 9 ? 'Voir mon score' : 'Duel suivant →' }))
    }
    return scoreDeFin()
  }
  /** Des Effectifs qui comptent le joueur (case `score`), 3 joueurs en dessous et 1 au-dessus. */
  const effectifsAutourDe = (score: number) => {
    const effectifs = Array<number>(11).fill(0)
    effectifs[score] += 1
    effectifs[Math.max(0, score - 1)] += 3
    effectifs[Math.min(10, score + 1)] += 1
    return effectifs
  }

  it('envoie le score une seule fois, à la première fin, et affiche le Rang sous le score', async () => {
    const memoire = creerMemoire(stockage())
    const serveur = fauxServeur(null)
    // Le serveur répond les Effectifs qui suivent l'ajout du joueur, quel que soit son score.
    serveur.envoyer.mockImplementation(async () => ({ effectifs: effectifsAutourDe(memoire.partieDuJour(JOUR)?.score ?? 0), paires: null }))
    render(<App memoire={memoire} aujourdhui={JOUR} serveur={serveur} />)
    await lancerLeDuelDuJour()
    const score = jouerDixDuels()
    expect(serveur.envoyer).toHaveBeenCalledTimes(1)
    expect(serveur.envoyer).toHaveBeenCalledWith(NUMERO, memoire.partieDuJour(JOUR)?.reponses)
    // Pas de lecture à la première fin : c'est l'envoi qui rapporte les Effectifs.
    expect(serveur.lire).not.toHaveBeenCalled()
    const attendu =
      score === 0 ? /Revanche demain/ : score === 10 ? /Sans-faute/ : /mieux ou autant que 75 % des joueurs jusqu'ici/
    expect(await screen.findByText(attendu)).toBeInTheDocument()
    expect(memoire.partieDuJour(JOUR)?.compteAuRang).toBe(true)
  })

  it('demande une mémoire durable à la première fin du Duel du jour, jamais au lancement ni en le revoyant', async () => {
    vi.mocked(demanderMemoireDurable).mockClear()
    const s = stockage()
    const premier = render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} serveur={fauxServeur(null)} />)
    await lancerLeDuelDuJour()
    expect(demanderMemoireDurable).not.toHaveBeenCalled()
    jouerDixDuels()
    expect(demanderMemoireDurable).toHaveBeenCalledOnce()
    premier.unmount()
    render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} serveur={fauxServeur(null)} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Revoir mon récapitulatif' }))
    expect(await screen.findByRole('heading', { name: 'Duel du jour n° 7' })).toBeInTheDocument()
    expect(demanderMemoireDurable).toHaveBeenCalledOnce()
  })

  it('ne renvoie rien quand on revoit le Récapitulatif : il relit les Effectifs', async () => {
    const s = stockage()
    const premier = render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} serveur={fauxServeur(null)} />)
    await lancerLeDuelDuJour()
    const score = jouerDixDuels()
    premier.unmount()
    const ensuite = fauxServeur(effectifsAutourDe(score))
    render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} serveur={ensuite} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Revoir mon récapitulatif' }))
    expect(await screen.findByRole('heading', { name: 'Duel du jour n° 7' })).toBeInTheDocument()
    await waitFor(() => expect(ensuite.lire).toHaveBeenCalledTimes(2))
    expect(ensuite.lire).toHaveBeenCalledWith(NUMERO)
    expect(ensuite.envoyer).not.toHaveBeenCalled()
  })

  it("affiche le Rang sur l'accueil une fois le Duel du jour joué, sans compter deux fois le joueur", async () => {
    const memoire = creerMemoire(stockage())
    memoire.terminerPartieDuJour(JOUR, 6)
    memoire.noterScoreCompte(JOUR)
    // Avec le joueur : 2 × 3, 1 × 5, 2 × 6, 1 × 9. Les 5 autres : 4 ont fait moins ou autant que 6.
    const serveur = fauxServeur([0, 0, 0, 2, 0, 1, 2, 0, 0, 1, 0])
    render(<App memoire={memoire} aujourdhui={JOUR} serveur={serveur} />)
    // (Testing Library lit l'espace insécable comme une espace ordinaire.)
    expect(await screen.findByText("Tu as fait mieux ou autant que 80 % des joueurs jusqu'ici.")).toBeInTheDocument()
    expect(serveur.lire).toHaveBeenCalledWith(NUMERO)
  })

  it("n'affiche rien sous 4 joueurs", async () => {
    const memoire = creerMemoire(stockage())
    memoire.terminerPartieDuJour(JOUR, 6)
    memoire.noterScoreCompte(JOUR)
    // 3 joueurs, le joueur compris : 3, 6 et 9.
    const serveur = fauxServeur([0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0])
    render(<App memoire={memoire} aujourdhui={JOUR} serveur={serveur} />)
    await waitFor(() => expect(serveur.lire).toHaveBeenCalled())
    expect(screen.queryByText(/des joueurs jusqu'ici/)).not.toBeInTheDocument()
  })

  it("se joue normalement sans serveur (hors ligne, en panne) : le Rang ne s'affiche pas, c'est tout", async () => {
    const serveur = fauxServeur(null)
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} serveur={serveur} />)
    await lancerLeDuelDuJour()
    jouerDixDuels()
    expect(screen.getByRole('heading', { name: 'Duel du jour n° 7' })).toBeInTheDocument()
    await waitFor(() => expect(serveur.envoyer).toHaveBeenCalled())
    expect(screen.queryByText(/des joueurs jusqu'ici|Sans-faute|Revanche demain/)).not.toBeInTheDocument()
  })

  it('ne touche pas au Rang du jour pendant une Partie libre', async () => {
    const serveur = fauxServeur(effectifsAutourDe(5))
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} serveur={serveur} />)
    await screen.findByRole('button', { name: /Jouer le Duel du jour/ })
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    jouerDixDuels()
    expect(screen.getByRole('heading', { name: 'Partie terminée !' })).toBeInTheDocument()
    expect(serveur.envoyer).not.toHaveBeenCalled()
    expect(serveur.lire).not.toHaveBeenCalled()
  })

  it("montre le Taux d'erreur reçu au lancement à chaque révélation, puis celui à jour dans le Récapitulatif", async () => {
    const serveur = fauxServeur(null)
    // Au lancement : 10 réponses par paire, dont 7 fausses. À la fin, le joueur compté : 11 réponses, dont 8 fausses.
    const comptes = (cles: string[], reponses: number, fausses: number) =>
      Object.fromEntries(cles.map((cle) => [cle, { reponses, fausses }]))
    let clesDeLaPartie: string[] = []
    serveur.lireTaux.mockImplementation(async (cles) => {
      clesDeLaPartie = cles
      return comptes(cles, 10, 7)
    })
    serveur.envoyer.mockImplementation(async () => ({ effectifs: effectifsAutourDe(5), paires: comptes(clesDeLaPartie, 11, 8) }))
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} serveur={serveur} />)
    await lancerLeDuelDuJour()
    await waitFor(() => expect(serveur.lireTaux).toHaveBeenCalledTimes(1))
    expect(clesDeLaPartie).toHaveLength(10)

    const auDuel = screen.queryByRole('button', { name: 'Au duel !' })
    if (auDuel) fireEvent.click(auDuel)
    // Avant le choix, rien : le chiffre ne doit pas souffler la réponse.
    expect(document.querySelector('.comme-toi')).toBeNull()
    fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
    // 70 % de réponses fausses : 70 % comme toi si la première carte était fausse, 30 % sinon.
    await waitFor(() => expect(document.querySelector('.duel__verdict .comme-toi')?.textContent).toMatch(/^, (30|70)\s% comme toi \(part des réponses identiques à la tienne\)$/))

    // On finit la Partie (le premier Duel est déjà choisi).
    fireEvent.click(screen.getByRole('button', { name: 'Duel suivant →' }))
    for (let i = 1; i < 10; i++) {
      const annonce = screen.queryByRole('button', { name: 'Au duel !' })
      if (annonce) fireEvent.click(annonce)
      fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
      fireEvent.click(screen.getByRole('button', { name: i === 9 ? 'Voir mon score' : 'Duel suivant →' }))
    }
    // À la fin, le joueur compté : 11 réponses dont 8 fausses, soit 73 % ou 27 % comme toi selon la case.
    await waitFor(() => {
      const cases = document.querySelectorAll('.recap__taux .comme-toi')
      expect(cases).toHaveLength(10)
      for (const caseDuRecap of cases) expect(caseDuRecap.textContent).toMatch(/(27|73)\s% comme toi/)
    })
  })

  it("ne montre aucun Taux d'erreur sous le minimum de réponses, ni sans serveur", async () => {
    const serveur = fauxServeur(null)
    serveur.lireTaux.mockImplementation(async (cles) => Object.fromEntries(cles.map((cle) => [cle, { reponses: 3, fausses: 2 }])))
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} serveur={serveur} />)
    await lancerLeDuelDuJour()
    await waitFor(() => expect(serveur.lireTaux).toHaveBeenCalled())
    jouerDixDuels()
    expect(document.querySelector('.comme-toi')).toBeNull()
  })

  it("en Partie libre aussi : le Taux d'erreur lu au lancement, puis les 10 Duels et les choix envoyés une fois à la fin", async () => {
    const serveur = fauxServeur(null)
    const comptes = (cles: string[], reponses: number, fausses: number) =>
      Object.fromEntries(cles.map((cle) => [cle, { reponses, fausses }]))
    let clesDeLaPartie: string[] = []
    serveur.lireTaux.mockImplementation(async (cles) => {
      clesDeLaPartie = cles
      return comptes(cles, 10, 7)
    })
    serveur.envoyerReponses.mockImplementation(async () => comptes(clesDeLaPartie, 11, 8))
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} serveur={serveur} />)
    await screen.findByRole('button', { name: /Jouer le Duel du jour/ })
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    await waitFor(() => expect(serveur.lireTaux).toHaveBeenCalledTimes(1))
    jouerDixDuels()
    expect(screen.getByRole('heading', { name: 'Partie terminée !' })).toBeInTheDocument()
    await waitFor(() => expect(serveur.envoyerReponses).toHaveBeenCalledTimes(1))
    const [duels, choix] = serveur.envoyerReponses.mock.calls[0]
    expect(duels).toHaveLength(10)
    expect(duels.every((code) => /^[a-z0-9-]+>[a-z0-9-]+$/.test(code))).toBe(true)
    expect(choix).toHaveLength(10)
    // Les comptes à jour (11 réponses, dont 8 fausses) s'affichent dans le Récapitulatif, à la place de ceux du lancement.
    await waitFor(() => {
      const cases = document.querySelectorAll('.recap__taux .comme-toi')
      expect(cases).toHaveLength(10)
      for (const caseDuRecap of cases) expect(caseDuRecap.textContent).toMatch(/(27|73)\s% comme toi/)
    })
  })

  it("revient à l'accueil au retour sur l'onglet un autre jour, plutôt que de montrer un ancien Duel du jour", async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date('2026-11-20T10:00:00+01:00'))
      render(<App memoire={creerMemoire(stockage())} serveur={fauxServeur(null)} />)
      await lancerLeDuelDuJour()
      expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
      // L'onglet reste ouvert une semaine, puis le joueur y revient.
      vi.setSystemTime(new Date('2026-11-27T08:00:00+01:00'))
      act(() => void document.dispatchEvent(new Event('visibilitychange')))
      expect(screen.queryByText('Duel 1/10')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Jouer le Duel du jour n° 14/ })).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it("n'envoie pas une Partie du jour finie trop tard, un autre jour : ce n'est plus le Duel du jour", async () => {
    const serveur = fauxServeur(null)
    const memoire = creerMemoire(stockage())
    const { rerender } = render(<App memoire={memoire} aujourdhui={JOUR} serveur={serveur} />)
    await lancerLeDuelDuJour()
    // Minuit passe pendant la Partie.
    rerender(<App memoire={memoire} aujourdhui="2026-11-21" serveur={serveur} />)
    jouerDixDuels()
    expect(serveur.envoyer).not.toHaveBeenCalled()
  })
})

describe('Application : mise à jour silencieuse (application installée)', () => {
  it("applique une nouvelle version dès qu'elle est prête, si le joueur est sur l'accueil", () => {
    render(<App />)
    const appliquer = vi.fn()
    act(() => signalerNouvelleVersion(appliquer))
    expect(appliquer).toHaveBeenCalledOnce()
  })

  it("n'interrompt jamais une Partie : la nouvelle version attend le retour à l'accueil", async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    const appliquer = vi.fn()
    act(() => signalerNouvelleVersion(appliquer))
    expect(appliquer).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('link', { name: 'Duel Carbone' }))
    await waitFor(() => expect(appliquer).toHaveBeenCalledOnce())
  })
})

describe('Application : le Conseil de fin de Partie', () => {
  const JOUR = '2026-11-20'
  const jouerDixDuels = () => {
    for (let i = 0; i < 10; i++) {
      const auDuel = screen.queryByRole('button', { name: 'Au duel !' })
      if (auDuel) fireEvent.click(auDuel)
      fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
      fireEvent.click(screen.getByRole('button', { name: i === 9 ? 'Voir mon score' : 'Duel suivant →' }))
    }
  }
  // Comme toHaveTextContent, les espaces (dont l'espace fine des milliers, « 1 350 ») deviennent de simples espaces.
  const texteDu = (id: string) =>
    redigerConseil(CONSEILS.find((c) => c.id === id)!, valeursDe(INSTANTANE)).replace(/\s+/g, ' ')
  const conseilAffiche = () => screen.getByRole('complementary', { name: 'Un conseil' })

  it('en montre un à la fin du Duel du jour, et le même quand on revoit son Récapitulatif', async () => {
    const s = stockage()
    const premier = render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} />)
    const bouton = await screen.findByRole('button', { name: /Jouer le Duel du jour/ })
    await waitFor(() => expect(bouton).toBeEnabled())
    fireEvent.click(bouton)
    jouerDixDuels()
    const memoire = creerMemoire(s)
    const id = memoire.partieDuJour(JOUR)?.conseil
    expect(id).toBeDefined()
    expect(memoire.conseilsRecents()).toEqual([id])
    expect(texteVu(conseilAffiche())).toContain(texteDu(id!))
    premier.unmount()

    render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Revoir mon récapitulatif' }))
    expect(texteVu(conseilAffiche())).toContain(texteDu(id!))
    // Revu, il n'est pas compté une seconde fois.
    expect(creerMemoire(s).conseilsRecents()).toEqual([id])
  })

  it("en montre un à la fin d'une Partie libre, jamais l'un des 5 derniers vus", async () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    const dejaVus = CONSEILS.slice(0, 5).map((c) => c.id)
    for (const id of dejaVus) memoire.noterConseil(id)
    render(<App memoire={creerMemoire(s)} aujourdhui={JOUR} />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    jouerDixDuels()
    const nouveau = creerMemoire(s).conseilsRecents().at(-1)!
    expect(dejaVus).not.toContain(nouveau)
    expect(texteVu(conseilAffiche())).toContain(texteDu(nouveau))
  })
})

describe('Application : la Survie', () => {
  const geste = (id: string) => GESTES_CALCULES.find((g) => g.id === id)!
  /** Le Duel en cours, lu dans la mémoire (c'est elle qui garde chaque Duel dès qu'il est tiré). */
  const duelEnCours = (s: Stockage) => {
    const [a, b] = creerMemoire(s).survieEnCours()!.duels.at(-1)!.split('>').map(geste)
    return { a, b }
  }
  const repondre = (s: Stockage, bien: boolean) => {
    const duel = duelEnCours(s)
    fireEvent.click(screen.getByRole('button', { name: contenant((bien ? plusEmetteur(duel) : moinsEmetteur(duel)).titre) }))
  }

  it("se lance depuis l'accueil, au même rang que l'Entraînement avant le Duel du jour", () => {
    const s = stockage()
    render(<App memoire={creerMemoire(s)} aujourdhui="2026-11-20" />)
    expect(screen.getByRole('button', { name: "S'entraîner" })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Lancer une Survie' }))
    expect(screen.getByText('Palier 1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Quitter la Survie' })).toBeInTheDocument()
    expect(creerMemoire(s).survieEnCours()?.duels).toHaveLength(1)
  })

  it('reprend au même Duel après avoir quitté puis rechargé : recharger ne fait pas changer de Duel', async () => {
    const s = stockage()
    const premier = render(<App memoire={creerMemoire(s)} aujourdhui="2026-11-20" />)
    fireEvent.click(screen.getByRole('button', { name: 'Lancer une Survie' }))
    repondre(s, true)
    fireEvent.click(screen.getByRole('button', { name: 'Duel suivant →' }))
    const garde = duelEnCours(s)
    fireEvent.click(screen.getByRole('button', { name: 'Quitter la Survie' }))
    expect(await screen.findByRole('button', { name: 'Reprendre ma Survie' })).toBeInTheDocument()
    premier.unmount()
    render(<App memoire={creerMemoire(s)} aujourdhui="2026-11-20" />)
    fireEvent.click(screen.getByRole('button', { name: 'Reprendre ma Survie' }))
    expect(screen.getByText(/1 d'affilée/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: contenant(garde.a.titre) })).toBeEnabled()
    expect(duelEnCours(s)).toEqual(garde)
  })

  it("finit à la première erreur, dès la réponse, et garde le record pour l'accueil", async () => {
    const s = stockage()
    render(<App memoire={creerMemoire(s)} aujourdhui="2026-11-20" />)
    fireEvent.click(screen.getByRole('button', { name: 'Lancer une Survie' }))
    for (let i = 0; i < 2; i++) {
      repondre(s, true)
      fireEvent.click(screen.getByRole('button', { name: 'Duel suivant →' }))
    }
    repondre(s, false)
    // Fini dès la réponse fausse : un rechargement ne permettrait pas d'y échapper.
    expect(creerMemoire(s).survieEnCours()).toBeNull()
    expect(creerMemoire(s).recordSurvie()).toBe(2)
    fireEvent.click(screen.getByRole('button', { name: 'Voir ma Survie' }))
    expect(screen.getByRole('heading', { name: 'Survie terminée' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Quitter la Survie' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Duel Carbone' }))
    expect(await screen.findByText("Ton record de Survie : 2 duels d'affilée")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lancer une Survie' })).toBeInTheDocument()
  })

  it("remplit le Carnet et envoie ses réponses pour le Taux d'erreur par 10 Duels, puis le reste à la fin", async () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    const serveur = {
      envoyer: vi.fn(async () => null),
      lire: vi.fn(async () => null),
      lireTaux: vi.fn(async (_cles: string[]) => null),
      envoyerReponses: vi.fn(async (_duels: string[], _choix: string[]) => null),
    }
    render(<App memoire={memoire} aujourdhui="2026-11-20" serveur={serveur} />)
    fireEvent.click(screen.getByRole('button', { name: 'Lancer une Survie' }))
    const premier = duelEnCours(s)
    // 12 Duels gagnés (deux Boss compris), puis l'erreur au 13e.
    for (let i = 0; i < 12; i++) {
      const boss = screen.queryByRole('button', { name: 'Affronter le boss' })
      if (boss) fireEvent.click(boss)
      repondre(s, true)
      fireEvent.click(screen.getByRole('button', { name: 'Duel suivant →' }))
      const passage = screen.queryByRole('button', { name: "C'est parti →" })
      if (passage) fireEvent.click(passage)
    }
    const codes = creerMemoire(s).survieEnCours()!.duels
    repondre(s, false)

    expect(memoire.carnet()).toEqual(expect.arrayContaining([premier.a.id, premier.b.id]))
    expect(serveur.envoyerReponses).toHaveBeenCalledTimes(2)
    expect(serveur.envoyerReponses.mock.calls[0][0]).toEqual(codes.slice(0, 10))
    expect(serveur.envoyerReponses.mock.calls[1][0]).toEqual(codes.slice(10, 13))
    expect(serveur.envoyerReponses.mock.calls[1][1]).toHaveLength(3)
    // Le Taux d'erreur de chaque Duel est lu : le premier au lancement, puis chacun dès qu'il est tiré.
    await waitFor(() => expect(serveur.lireTaux).toHaveBeenCalledTimes(13))
  })

  it("est proposée en retrait tant que le Duel du jour n'est pas joué, puis mise en avant une fois joué", async () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    memoire.terminerPartieDuJour('2026-11-19', 7)
    const avant = render(<App memoire={creerMemoire(s)} aujourdhui="2026-11-20" />)
    expect(await screen.findByRole('button', { name: 'tente une Survie' })).toBeInTheDocument()
    avant.unmount()
    memoire.terminerPartieDuJour('2026-11-20', 8)
    render(<App memoire={creerMemoire(s)} aujourdhui="2026-11-20" />)
    expect(await screen.findByRole('button', { name: 'Lancer une Survie' })).toHaveClass('bouton--survie')
    expect(screen.getByRole('button', { name: 'entraîne-toi' })).toBeInTheDocument()
  })
})

describe("Application : la Progression du Compte (lot 3 de l'issue 163)", () => {
  const JOUR = '2026-11-20'
  const REPERE = 'f'.repeat(32)
  const CONNECTE: EtatDuCompte = { connecte: true, adresse: 'joueur@exemple.fr', cleDeSite: 'cle' }
  const rang = () => ({
    envoyer: vi.fn(async (): Promise<ReponseDeFin | null> => ({ effectifs: Array<number>(11).fill(1), paires: null })),
    lire: vi.fn(async () => null),
    lireTaux: vi.fn(async () => null),
    envoyerReponses: vi.fn(async () => null),
  })
  /** Un faux serveur du Compte, qui rend la Progression donnée (celle du Compte) à chaque dépôt. */
  const fauxCompte = (rendre: () => ReponseAuDepot | null, etat: EtatDuCompte | null = CONNECTE) =>
    ({
      etat: vi.fn(async () => etat),
      deposer: vi.fn(async (_progression: Progression, _repere: string | null) => rendre()),
      demanderUnCode: vi.fn(),
      seConnecter: vi.fn(),
      seDeconnecter: vi.fn(async () => true),
      deconnecterLesAutres: vi.fn(),
      supprimer: vi.fn(),
      demanderUnCodeDAdresse: vi.fn(),
      changerDAdresse: vi.fn(),
      essayerLInactivite: vi.fn(),
    }) satisfies ServeurDuCompte
  const duCompte = (progression: Partial<Progression> = {}): ReponseAuDepot => ({ repere: REPERE, joker: null, progression: { ...PROGRESSION_VIDE, ...progression } })
  /** Le Duel du jour, terminé sur le téléphone : la première carte choisie à chaque Duel. */
  const termineAuTelephone = async () => {
    const duels = [...codesDuCalendrier(await chargerCalendrier(), JOUR)!]
    return duCompte({ partiesDuJour: [{ jour: JOUR, score: 6, compteAuRang: true, reponses: { duels, choix: duels.map((code) => code.split('>')[0]) } }] })
  }
  const jouerUnePartie = () => {
    for (let i = 0; i < 10; i++) {
      const auDuel = screen.queryByRole('button', { name: 'Au Duel !' })
      if (auDuel) fireEvent.click(auDuel)
      fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
      fireEvent.click(screen.getByRole('button', { name: i === 9 ? 'Voir mon score' : 'Duel suivant →' }))
    }
  }
  const lancerLeDuelDuJour = async () => {
    const bouton = await screen.findByRole('button', { name: /(Jouer|Reprendre) le Duel du jour/ })
    await waitFor(() => expect(bouton).toBeEnabled())
    fireEvent.click(bouton)
  }

  it("au lancement : le Duel du jour terminé ailleurs s'affiche (score, grille, Récapitulatif), sans se rejouer ni se recompter", async () => {
    const rendu = await termineAuTelephone()
    const serveur = rang()
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} serveur={serveur} compte={fauxCompte(() => rendu)} />)
    expect(await screen.findByText('Ton Duel du jour')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Jouer le Duel du jour/ })).not.toBeInTheDocument()
    expect(await screen.findByRole('img', { name: '6 bonnes réponses sur 10' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Revoir mon récapitulatif' }))
    expect(await screen.findByRole('heading', { name: 'Duel du jour n° 7' })).toBeInTheDocument()
    expect(serveur.envoyer).not.toHaveBeenCalled()
  })

  it("en pleine Partie : le Duel du jour terminé ailleurs s'arrête ici, et l'accueil explique pourquoi", async () => {
    const rendu = await termineAuTelephone()
    let reponse: ReponseAuDepot = duCompte()
    const serveur = rang()
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} serveur={serveur} compte={fauxCompte(() => reponse)} />)
    await act(async () => {})
    reponse = rendu // le téléphone termine pendant que cet accueil est affiché
    await lancerLeDuelDuJour()
    const explication = await screen.findByText('Tu as déjà terminé ce Duel du jour sur un autre appareil. Voici ton résultat.')
    // Le focus arrive juste après l'affichage (dans un effet de React) : l'attendre, au lieu de le vérifier aussitôt.
    await waitFor(() => expect(explication).toHaveFocus())
    expect(screen.queryByText('Duel 1/10')).not.toBeInTheDocument()
    expect(serveur.envoyer).not.toHaveBeenCalled()
  })

  it("sans les réponses, le score seul s'affiche, et rien ne permet de rejouer", async () => {
    const rendu = duCompte({ partiesDuJour: [{ jour: JOUR, score: 6, compteAuRang: true }] })
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} serveur={rang()} compte={fauxCompte(() => rendu)} />)
    expect(await screen.findByText('Ton Duel du jour')).toBeInTheDocument()
    await act(async () => void (await chargerCalendrier()))
    expect(screen.queryByRole('button', { name: 'Revoir mon récapitulatif' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /le Duel du jour/ })).not.toBeInTheDocument()
  })

  it('à la fin du Duel du jour : déposé après la réponse du Rang du jour, avec « compté »', async () => {
    const compte = fauxCompte(() => duCompte())
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} serveur={rang()} compte={compte} />)
    await lancerLeDuelDuJour()
    jouerUnePartie()
    await waitFor(() => expect(compte.deposer.mock.calls.at(-1)![0].partiesDuJour).toHaveLength(1))
    const [depose] = compte.deposer.mock.calls.at(-1)![0].partiesDuJour
    expect(depose).toMatchObject({ jour: JOUR, compteAuRang: true })
    expect(depose.reponses?.choix).toHaveLength(10)
  })

  it("à la fin d'un Entraînement, et au retour sur l'onglet", async () => {
    const compte = fauxCompte(() => duCompte({ recordEntrainement: 10 }))
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} serveur={rang()} compte={compte} />)
    // Le record du Compte s'affiche sans recharger la page.
    expect(await screen.findByText("Ton record à l'entraînement : 10/10")).toBeInTheDocument()
    expect(compte.deposer).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    jouerUnePartie()
    await waitFor(() => expect(compte.deposer).toHaveBeenCalledTimes(2))
    expect(compte.deposer.mock.calls[1][1]).toBe(REPERE)
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
    expect(compte.deposer).toHaveBeenCalledTimes(3)
  })

  it('sans Compte, ou Compte fermé : rien ne part jamais', async () => {
    for (const etat of [null, { connecte: false, cleDeSite: 'cle' } as const]) {
      const compte = fauxCompte(() => duCompte(), etat)
      const { unmount } = render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} serveur={rang()} compte={compte} />)
      fireEvent.click(await screen.findByRole('button', { name: "S'entraîner" }))
      jouerUnePartie()
      await act(async () => {})
      expect(compte.deposer).not.toHaveBeenCalled()
      unmount()
    }
  })

  it("serveur en panne au lancement : on joue comme d'habitude, et un appareil déjà relié réessaie à la fin", async () => {
    const memoire = creerMemoire(stockage())
    memoire.reunirAvecLeCompte({ repere: REPERE, progression: PROGRESSION_VIDE })
    const compte = fauxCompte(() => null, null)
    render(<App memoire={memoire} aujourdhui={JOUR} serveur={rang()} compte={compte} />)
    await lancerLeDuelDuJour()
    const avant = compte.deposer.mock.calls.length
    jouerUnePartie()
    expect(screen.getByRole('heading', { name: 'Duel du jour n° 7' })).toBeInTheDocument()
    await waitFor(() => expect(compte.deposer.mock.calls.length).toBeGreaterThan(avant))
    expect(memoire.partieDuJour(JOUR)?.score).not.toBeNull()
  })

  it("lancé hors ligne sur un appareil relié : « Mon compte » reste, et le retour du réseau fait repartir l'échange", async () => {
    const memoire = creerMemoire(stockage())
    memoire.reunirAvecLeCompte({ repere: REPERE, progression: PROGRESSION_VIDE })
    let enLigne = false
    const compte = { ...fauxCompte(() => (enLigne ? duCompte({ recordEntrainement: 9 }) : null)), etat: vi.fn(async () => (enLigne ? CONNECTE : null)) }
    render(<App memoire={memoire} aujourdhui={JOUR} serveur={rang()} compte={compte} />)
    await act(async () => {})
    expect(screen.getByRole('link', { name: 'Mon compte' })).toBeInTheDocument()
    enLigne = true
    await act(async () => void window.dispatchEvent(new Event('online')))
    expect(await screen.findByText("Ton record à l'entraînement : 9/10")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mon compte' })).toBeInTheDocument()
  })

  it("lancé hors ligne, alors qu'un autre appareil l'a déconnecté : au retour du réseau, l'accueil le montre", async () => {
    const memoire = creerMemoire(stockage())
    memoire.reunirAvecLeCompte({ repere: REPERE, progression: PROGRESSION_VIDE })
    let etat: EtatDuCompte | null = null
    const compte = { ...fauxCompte(() => null), etat: vi.fn(async () => etat) }
    render(<App memoire={memoire} aujourdhui={JOUR} serveur={rang()} compte={compte} />)
    await act(async () => {})
    etat = { connecte: false, cleDeSite: 'cle' }
    await act(async () => void window.dispatchEvent(new Event('online')))
    expect(await screen.findByRole('link', { name: 'Retrouver ma progression' })).toBeInTheDocument()
    expect(memoire.repereDuCompte()).toBe(REPERE)
  })

  it("déconnecté depuis un autre appareil : l'accueil propose de nouveau de se connecter, la Progression reste", async () => {
    const memoire = creerMemoire(stockage())
    memoire.enregistrerScore(7)
    render(<App memoire={memoire} aujourdhui={JOUR} serveur={rang()} compte={fauxCompte(() => 'deconnecte')} />)
    expect(await screen.findByRole('link', { name: 'Retrouver ma progression' })).toBeInTheDocument()
    expect(memoire.meilleurScore()).toBe(7)
  })

  it("l'entrée du Compte, en haut à droite de chaque page : la croix prend sa place pendant un Duel", async () => {
    render(<App memoire={creerMemoire(stockage())} aujourdhui={JOUR} serveur={rang()} compte={fauxCompte(() => duCompte())} />)
    const entete = screen.getByRole('banner')
    expect(await within(entete).findByRole('link', { name: 'Mon compte' })).toHaveAttribute('href', '/#compte')
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    expect(within(entete).queryByRole('link', { name: 'Mon compte' })).not.toBeInTheDocument()
    fireEvent.click(within(entete).getByRole('button', { name: 'Quitter la partie' }))
    expect(await within(entete).findByRole('link', { name: 'Mon compte' })).toBeInTheDocument()
    await act(async () => void (window.location.hash = '#en-savoir-plus'))
    expect(within(entete).getByRole('link', { name: 'Mon compte' })).not.toHaveAttribute('aria-current')
    await act(async () => void (window.location.hash = '#compte'))
    expect(within(entete).getByRole('link', { name: 'Mon compte' })).toHaveAttribute('aria-current', 'page')
    await act(async () => void (window.location.hash = ''))
  })
})
