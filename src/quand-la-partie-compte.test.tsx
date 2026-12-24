/**
 * À partir de quand une Partie compte-t-elle, et où revient un joueur qui rouvre le jeu ? (issue 223)
 * Le jeu entier, joué à une heure choisie : la dixième réponse, minuit, 1 h du matin, les changements d'heure, et le
 * téléphone qui ferme la page en arrière-plan (ici, `unmount` puis un nouvel affichage avec la même mémoire).
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.tsx'
import { codesDuCalendrier } from './domaine/calendrier.ts'
import type { Progression } from './domaine/progression.ts'
import { chargerCalendrier } from './donnees/index.ts'
import type { ServeurDuCompte } from './navigateur/compte.ts'
import { creerMemoire, type Stockage } from './navigateur/memoire.ts'
import { demanderMemoireDurable } from './navigateur/memoire-durable.ts'
import { retenirProvenance } from './navigateur/mesure.ts'
import type { ReponseDeFin } from './navigateur/rang-du-jour.ts'

vi.mock('./navigateur/memoire-durable.ts', () => ({ demanderMemoireDurable: vi.fn(async () => 'sans-demande') }))

const JOUR = '2026-11-20'
const LENDEMAIN = '2026-11-21'
/** Une heure de Paris, en hiver. */
const aParis = (jour: string, heure: string) => new Date(`${jour}T${heure}:00+01:00`)

/** Un faux localStorage, partagé entre deux affichages du jeu. */
function stockage(): Stockage {
  const donnees = new Map<string, string>()
  return { getItem: (cle) => donnees.get(cle) ?? null, setItem: (cle, valeur) => void donnees.set(cle, valeur) }
}
const fauxServeur = () => ({
  envoyer: vi.fn(async (_numero: number, _choix: string[]): Promise<ReponseDeFin | null> => null),
  lire: vi.fn(async () => null),
  lireTaux: vi.fn(async () => null),
  envoyerReponses: vi.fn(async (_duels: string[], _choix: string[]) => null),
})
const ouvrir = (s: Stockage, serveur = fauxServeur(), compte?: ServeurDuCompte) =>
  render(<App memoire={creerMemoire(s)} serveur={serveur} compte={compte} />)

/** Répond au Duel affiché en touchant la première carte (après avoir fermé l'annonce d'un Duel thématique). */
const repondre = () => {
  const auDuel = screen.queryByRole('button', { name: 'Au duel !' })
  if (auDuel) fireEvent.click(auDuel)
  fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
}
const suivant = () => fireEvent.click(screen.getByRole('button', { name: 'Duel suivant →' }))
/** Répond à n Duels de suite, et s'arrête sur le verdict du dernier. */
const repondreA = (n: number) => {
  for (let i = 0; i < n; i++) {
    repondre()
    if (i < n - 1) suivant()
  }
}
const lancerLeDuelDuJour = async (numero = 7) => {
  const bouton = await screen.findByRole('button', { name: `Jouer le Duel du jour n° ${numero}` })
  await waitFor(() => expect(bouton).toBeEnabled())
  fireEvent.click(bouton)
}
/** Le joueur quitte l'écran, puis y revient à cette heure-là (la page est restée ouverte). */
const revenirA = (instant: Date) => {
  vi.setSystemTime(instant)
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(aParis(JOUR, '10:00'))
  vi.mocked(demanderMemoireDurable).mockClear()
})
afterEach(() => {
  vi.useRealTimers()
  retenirProvenance('https://duelcarbone.fr/')
  window.history.replaceState(null, '')
})

describe('La dixième réponse termine la Partie, sans « Voir mon score »', () => {
  it('Duel du jour : score, série et Rang du jour sont acquis, une seule fois', async () => {
    const s = stockage()
    const serveur = fauxServeur()
    const page = ouvrir(s, serveur)
    await lancerLeDuelDuJour()
    repondreA(10)
    const { score, reponses } = creerMemoire(s).partieDuJour(JOUR)!
    expect(score).toEqual(expect.any(Number))
    expect(reponses).toHaveLength(10)
    expect(creerMemoire(s).serie(JOUR).actuelle).toBe(1)
    expect(serveur.envoyer).toHaveBeenCalledExactlyOnceWith(7, reponses)
    // Le verdict reste affiché comme les autres : la croix est toujours là, l'écran de fin n'a pas commencé.
    expect(screen.getByRole('button', { name: 'Quitter la partie' })).toBeInTheDocument()
    // « Voir mon score » n'ajoute rien.
    fireEvent.click(screen.getByRole('button', { name: 'Voir mon score' }))
    expect(screen.getByRole('heading', { name: 'Duel du jour n° 7' })).toBeInTheDocument()
    expect(serveur.envoyer).toHaveBeenCalledOnce()
    expect(creerMemoire(s).serie(JOUR).actuelle).toBe(1)
    page.unmount()
  })

  it("Duel du jour : fermé sur le dernier verdict, l'accueil montre le résultat, et la série tient le lendemain", async () => {
    const s = stockage()
    const page = ouvrir(s)
    await lancerLeDuelDuJour()
    repondreA(10)
    page.unmount()
    const memeJour = ouvrir(s)
    expect(await screen.findByText('Ton Duel du jour')).toBeInTheDocument()
    memeJour.unmount()
    vi.setSystemTime(aParis(LENDEMAIN, '09:00'))
    ouvrir(s)
    expect(await screen.findByText(/Série de 1 jour\./)).toBeInTheDocument()
  })

  it('Entraînement : le record est acquis, et les réponses envoyées une seule fois', () => {
    const s = stockage()
    const serveur = fauxServeur()
    ouvrir(s, serveur)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    repondreA(10)
    expect(creerMemoire(s).meilleurScore()).toEqual(expect.any(Number))
    fireEvent.click(screen.getByRole('button', { name: 'Voir mon score' }))
    expect(serveur.envoyerReponses).toHaveBeenCalledOnce()
  })

  it("avec un Compte : la synchronisation qui suit ne chasse pas le joueur du dernier verdict", async () => {
    const compte = {
      etat: vi.fn(async () => ({ connecte: true, adresse: 'joueur@exemple.fr', cleDeSite: 'cle' })),
      deposer: vi.fn(async (progression: Progression) => ({ repere: 'f'.repeat(32), joker: null, progression })),
    } as unknown as ServeurDuCompte
    ouvrir(stockage(), fauxServeur(), compte)
    await lancerLeDuelDuJour()
    await act(async () => {})
    repondreA(10)
    await waitFor(() => expect(vi.mocked(compte.deposer).mock.lastCall![0].partiesDuJour).toHaveLength(1))
    await act(async () => {})
    fireEvent.click(screen.getByRole('button', { name: 'Voir mon score' }))
    expect(screen.getByRole('heading', { name: 'Duel du jour n° 7' })).toBeInTheDocument()
  })

  it("la fenêtre de Firefox (mémoire durable) attend l'écran de fin : elle couvrirait le dernier verdict", async () => {
    ouvrir(stockage())
    await lancerLeDuelDuJour()
    repondreA(10)
    expect(demanderMemoireDurable).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Voir mon score' }))
    expect(demanderMemoireDurable).toHaveBeenCalledOnce()
  })

  it("le premier Joker n'est expliqué pour de bon que si l'écran de fin l'a montré ; sinon, au suivant", async () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    for (let jour = 14; jour <= 19; jour++) memoire.terminerPartieDuJour(`2026-11-${jour}`, 7)
    const page = ouvrir(s)
    await lancerLeDuelDuJour()
    repondreA(10)
    page.unmount()
    expect(creerMemoire(s).serie(JOUR).jokers).toBe(1)
    // Une semaine plus tard, le Joker suivant : l'explication vient avec lui.
    for (let jour = 21; jour <= 26; jour++) memoire.terminerPartieDuJour(`2026-11-${jour}`, 7)
    vi.setSystemTime(aParis('2026-11-27', '10:00'))
    ouvrir(s)
    await lancerLeDuelDuJour(14)
    repondreA(10)
    fireEvent.click(screen.getByRole('button', { name: 'Voir mon score' }))
    expect(screen.getByText('Tu gagnes un joker !').closest('p')).toHaveTextContent('protégera ta série')
    // Cette fois, il l'a vue.
    expect(creerMemoire(s).terminerPartieDuJour('2026-11-27', 7).expliquer).toBe(false)
    for (let jour = 28; jour <= 30; jour++) memoire.terminerPartieDuJour(`2026-11-${jour}`, 7)
    for (let jour = 1; jour <= 3; jour++) memoire.terminerPartieDuJour(`2026-12-0${jour}`, 7)
    expect(memoire.terminerPartieDuJour('2026-12-04', 7)).toEqual({ joker: 'gagne', expliquer: false })
  })
})

describe('Une Partie du jour commencée avant minuit', () => {
  /** Lance le Duel du jour n° 7 à 23 h 50 et répond aux 6 premiers Duels. */
  const jouerAvantMinuit = async (s: Stockage, serveur = fauxServeur()) => {
    vi.setSystemTime(aParis(JOUR, '23:50'))
    const page = ouvrir(s, serveur)
    await lancerLeDuelDuJour()
    repondreA(6)
    return page
  }

  it('se finit au retour avant 1 h, et compte pour la veille : série, Joker intact, Rang du jour', async () => {
    const s = stockage()
    const serveur = fauxServeur()
    // Sept jours de série jusqu'à la veille : un Joker en réserve.
    for (let jour = 13; jour <= 19; jour++) creerMemoire(s).terminerPartieDuJour(`2026-11-${jour}`, 7)
    await jouerAvantMinuit(s, serveur)
    revenirA(aParis(LENDEMAIN, '00:20'))
    expect(screen.getByText('Duel 6/10')).toBeInTheDocument()
    suivant()
    repondreA(4)
    expect(creerMemoire(s).partieDuJour(JOUR)?.score).toEqual(expect.any(Number))
    expect(creerMemoire(s).serie(LENDEMAIN)).toMatchObject({ actuelle: 8, jokers: 1, joursProteges: [] })
    expect(serveur.envoyer).toHaveBeenCalledExactlyOnceWith(7, creerMemoire(s).partieDuJour(JOUR)?.reponses)
  })

  it("est perdue au retour après 1 h : l'accueil propose le nouveau Duel du jour", async () => {
    await jouerAvantMinuit(stockage())
    revenirA(aParis(LENDEMAIN, '01:05'))
    expect(screen.queryByText('Duel 6/10')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Jouer le Duel du jour n° 8' })).toBeInTheDocument()
  })

  it("n'est jamais coupée si le joueur reste à l'écran : après 1 h, elle compte pour la série, pas pour le Rang", async () => {
    const s = stockage()
    const serveur = fauxServeur()
    await jouerAvantMinuit(s, serveur)
    vi.setSystemTime(aParis(LENDEMAIN, '01:10'))
    suivant()
    repondreA(4)
    expect(creerMemoire(s).serie(LENDEMAIN).actuelle).toBe(1)
    expect(serveur.envoyer).not.toHaveBeenCalled()
  })

  it("à l'écran de fin, n'annonce pas « Prochain Duel du jour dans 23 h » : le nouveau est déjà là", async () => {
    await jouerAvantMinuit(stockage())
    revenirA(aParis(LENDEMAIN, '00:20'))
    suivant()
    repondreA(4)
    fireEvent.click(screen.getByRole('button', { name: 'Voir mon score' }))
    expect(screen.getByText(/Série : 1 jour d'affilée/)).toBeInTheDocument()
    expect(screen.queryByText(/Prochain Duel du jour dans/)).not.toBeInTheDocument()
  })
})

describe("Une page laissée ouverte la nuit d'un changement d'heure", () => {
  // Les changements d'heure de 2027 : l'heure d'hiver le 31 octobre, l'heure d'été le 28 mars. Page ouverte à 0 h 30.
  it.each([
    ["d'hiver (un jour de 25 h)", '2027-10-31', '2027-10-30T22:30:00Z', 24.5, 'lundi 1 novembre'],
    ["d'été (un jour de 23 h)", '2027-03-28', '2027-03-27T23:30:00Z', 22.5, 'lundi 29 mars'],
  ])("passe au nouveau jour à minuit pile, à l'heure %s", (_, jour, ouverture, heures, nouveauJour) => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(new Date(ouverture))
    const s = stockage()
    creerMemoire(s).terminerPartieDuJour(jour, 7)
    ouvrir(s)
    expect(screen.getByText('Ton Duel du jour')).toBeInTheDocument()
    act(() => void vi.advanceTimersByTime(heures * 3_600_000 - 1000))
    expect(screen.queryByText(new RegExp(nouveauJour))).not.toBeInTheDocument()
    act(() => void vi.advanceTimersByTime(3000))
    expect(screen.getByText(new RegExp(nouveauJour))).toBeInTheDocument()
  })
})

describe('Rouvrir le jeu ramène dans la Partie quittée', () => {
  /** Le téléphone ferme la page en arrière-plan ; le joueur rouvre le jeu à cette heure-là. */
  const rouvrirA = (page: { unmount: () => void }, s: Stockage, instant: Date, serveur = fauxServeur()) => {
    page.unmount()
    vi.setSystemTime(instant)
    return ouvrir(s, serveur)
  }

  it('Duel du jour, le même jour : au Duel suivant, sans passer par l\'accueil', async () => {
    const s = stockage()
    const page = ouvrir(s)
    await lancerLeDuelDuJour()
    repondreA(2)
    rouvrirA(page, s, aParis(JOUR, '18:00'))
    expect(screen.getByText('Duel 3/10')).toBeInTheDocument()
  })

  it('Duel du jour, avant 1 h le lendemain : il se finit et compte pour la veille ; après 1 h, l\'accueil', async () => {
    const s = stockage()
    const serveur = fauxServeur()
    vi.setSystemTime(aParis(JOUR, '23:55'))
    let page = ouvrir(s)
    await lancerLeDuelDuJour()
    repondreA(5)
    page = rouvrirA(page, s, aParis(LENDEMAIN, '00:10'), serveur)
    expect(screen.getByText('Duel 6/10')).toBeInTheDocument()
    repondreA(1)
    page = rouvrirA(page, s, aParis(LENDEMAIN, '00:59'), serveur)
    repondreA(4)
    expect(creerMemoire(s).serie(LENDEMAIN).actuelle).toBe(1)
    expect(serveur.envoyer).toHaveBeenCalledOnce()
    page.unmount()

    const autre = stockage()
    vi.setSystemTime(aParis(JOUR, '23:55'))
    page = ouvrir(autre)
    await lancerLeDuelDuJour()
    repondreA(5)
    rouvrirA(page, autre, aParis(LENDEMAIN, '01:05'))
    expect(screen.getByRole('button', { name: 'Jouer le Duel du jour n° 8' })).toBeInTheDocument()
  })

  it('Entraînement : les mêmes Duels, les mêmes réponses, même plusieurs jours après', () => {
    const s = stockage()
    const page = ouvrir(s)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    repondreA(3)
    suivant()
    const cartes = () =>
      within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button').map((b) => b.textContent)
    const auDuel = screen.queryByRole('button', { name: 'Au duel !' })
    if (auDuel) fireEvent.click(auDuel)
    const avant = cartes()
    rouvrirA(page, s, aParis('2026-11-24', '10:00'))
    expect(screen.getByText('Duel 4/10')).toBeInTheDocument()
    const encore = screen.queryByRole('button', { name: 'Au duel !' })
    if (encore) fireEvent.click(encore)
    expect(cartes()).toEqual(avant)
    repondreA(7)
    fireEvent.click(screen.getByRole('button', { name: 'Voir mon score' }))
    expect(screen.getByRole('heading', { name: 'Partie terminée !' })).toBeInTheDocument()
  })

  it('Survie : au même Duel, sans passer par « Reprendre ma Survie »', () => {
    const s = stockage()
    const page = ouvrir(s)
    fireEvent.click(screen.getByRole('button', { name: 'Lancer une Survie' }))
    expect(screen.getByText('Palier 1')).toBeInTheDocument()
    const duels = creerMemoire(s).survieEnCours()!.duels
    rouvrirA(page, s, aParis(LENDEMAIN, '10:00'))
    expect(screen.getByText('Palier 1')).toBeInTheDocument()
    expect(creerMemoire(s).survieEnCours()!.duels).toEqual(duels)
  })

  it("quittée avec la croix : c'est l'accueil qui s'ouvre", async () => {
    const s = stockage()
    const page = ouvrir(s)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    repondreA(2)
    fireEvent.click(screen.getByRole('button', { name: 'Quitter la partie' }))
    await waitFor(() => expect(screen.queryByText('Duel 2/10')).not.toBeInTheDocument())
    rouvrirA(page, s, aParis(JOUR, '10:05'))
    expect(screen.getByRole('button', { name: "S'entraîner" })).toBeInTheDocument()
  })

  it("terminée, même sans « Voir mon score » : c'est l'accueil qui s'ouvre", () => {
    const s = stockage()
    const page = ouvrir(s)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    repondreA(10)
    rouvrirA(page, s, aParis(JOUR, '10:05'))
    expect(screen.getByRole('button', { name: "S'entraîner" })).toBeInTheDocument()
  })

  it("arrivé par le Rappel du matin : toujours l'accueil, où la Survie se reprend", () => {
    const s = stockage()
    const page = ouvrir(s)
    fireEvent.click(screen.getByRole('button', { name: 'Lancer une Survie' }))
    page.unmount()
    retenirProvenance('https://duelcarbone.fr/?ref=notification')
    vi.setSystemTime(aParis(LENDEMAIN, '07:00'))
    ouvrir(s)
    expect(screen.queryByText('Palier 1')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reprendre ma Survie' })).toBeInTheDocument()
  })

  it("un Geste a quitté le catalogue depuis : l'accueil, sans planter", () => {
    const s = stockage()
    creerMemoire(s).noterPartieALEcran({ mode: 'libre', duels: Array(10).fill('geste-disparu>steak-boeuf'), reponses: [] })
    ouvrir(s)
    expect(screen.getByRole('button', { name: "S'entraîner" })).toBeInTheDocument()
  })

  it('le bouton « Retour » du téléphone ramène à l\'accueil, comme dans une Partie lancée normalement', async () => {
    const s = stockage()
    const page = ouvrir(s)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    window.history.replaceState(null, '') // un nouvel onglet n'a pas l'entrée de l'historique du précédent
    rouvrirA(page, s, aParis(JOUR, '10:05'))
    expect(screen.getByText('Duel 1/10')).toBeInTheDocument()
    act(() => window.history.back())
    await waitFor(() => expect(screen.queryByText('Duel 1/10')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: "S'entraîner" })).toBeInTheDocument()
  })
})

describe('Une Partie passée qui a ses dix réponses, mais pas de score', () => {
  it('est enregistrée au lancement, pour son jour à elle : la série tient, sans Rang du jour', async () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    memoire.terminerPartieDuJour('2026-11-19', 7)
    const duels = [...codesDuCalendrier(await chargerCalendrier(), JOUR)!]
    memoire.commencerPartieDuJour(JOUR, duels)
    duels.forEach((code, i) => memoire.enregistrerReponseDuJour(JOUR, code.split('>')[0], i))
    const serveur = fauxServeur()
    vi.setSystemTime(aParis(LENDEMAIN, '09:00'))
    ouvrir(s, serveur)
    expect(await screen.findByText(/Série de 2 jours\./)).toBeInTheDocument()
    expect(creerMemoire(s).partieDuJour(JOUR)?.score).toEqual(expect.any(Number))
    expect(serveur.envoyer).not.toHaveBeenCalled()
  })

  it("rend le Joker qu'un autre appareil du Compte avait dépensé pour ce jour-là", async () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    for (let jour = 13; jour <= 19; jour++) memoire.terminerPartieDuJour(`2026-11-${jour}`, 7)
    // L'autre appareil n'a pas vu la Partie du 20 : il a joué le 21, et le Joker a protégé le 20.
    const autre = creerMemoire(stockage())
    autre.reunirAvecLeCompte({ progression: memoire.progression(), repere: 'f'.repeat(32) })
    autre.terminerPartieDuJour(LENDEMAIN, 5)
    expect(autre.progression()).toMatchObject({ jokers: 0, joursProteges: [JOUR] })
    const duels = [...codesDuCalendrier(await chargerCalendrier(), JOUR)!]
    memoire.commencerPartieDuJour(JOUR, duels)
    duels.forEach((code, i) => memoire.enregistrerReponseDuJour(JOUR, code.split('>')[0], i))
    vi.setSystemTime(aParis(LENDEMAIN, '09:00'))
    const compte = {
      etat: vi.fn(async () => ({ connecte: true, adresse: 'joueur@exemple.fr', cleDeSite: 'cle' })),
      deposer: vi.fn(async () => ({ repere: 'f'.repeat(32), joker: null, progression: autre.progression() })),
    } as unknown as ServeurDuCompte
    ouvrir(s, fauxServeur(), compte)
    await waitFor(() => expect(creerMemoire(s).serie(LENDEMAIN)).toMatchObject({ actuelle: 9, jokers: 1 }))
    expect(creerMemoire(s).progression().joursProteges).toEqual([])
  })

  it("n'enregistre pas une Partie passée inachevée", async () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    const duels = [...codesDuCalendrier(await chargerCalendrier(), JOUR)!]
    memoire.commencerPartieDuJour(JOUR, duels)
    duels.slice(0, 9).forEach((code, i) => memoire.enregistrerReponseDuJour(JOUR, code.split('>')[0], i))
    vi.setSystemTime(aParis(LENDEMAIN, '09:00'))
    ouvrir(s)
    expect(creerMemoire(s).partieDuJour(JOUR)?.score).toBeNull()
    expect(creerMemoire(s).serie(LENDEMAIN).actuelle).toBe(0)
  })
})
