/**
 * Quand un morceau du jeu ne se charge pas (issue 221). Les écrans chargés à part manquent ici pour de bon, comme après
 * une nouvelle version publiée pendant que le jeu est ouvert : le joueur doit lire un message avec une issue, et garder
 * sa Partie. Le calendrier, lui, manque puis revient.
 *
 * Le focus arrive juste après l'affichage (dans un effet de React) : on l'attend avec waitFor. Le vérifier aussitôt
 * échouait de temps en temps sur une machine chargée.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.tsx'
import { Racine } from './Racine.tsx'
import { chargerCalendrier } from './donnees/index.ts'
import { rechargerUneFois, rechargerSiPossible } from './navigateur/rechargement.ts'
import { compterPlantage } from './navigateur/mesure.ts'

const absent = () => {
  throw new Error('Failed to fetch dynamically imported module')
}
vi.mock('./ecrans/compte/EcranCompte.tsx', () => absent())
vi.mock('./ecrans/carnet/EcranCarnet.tsx', () => absent())
vi.mock('./ecrans/animation/ModeAnimation.tsx', () => absent())
vi.mock('./ecrans/participant/TelephoneParticipant.tsx', () => absent())
// Un écran qui se charge, mais plante en s'affichant.
vi.mock('./ecrans/survie/EcranSurvie.tsx', () => ({
  EcranSurvie: () => {
    throw new Error('plantage')
  },
}))

vi.mock('./donnees/index.ts', async (importOriginal) => {
  const original = await importOriginal<typeof import('./donnees/index.ts')>()
  return { ...original, chargerCalendrier: vi.fn(original.chargerCalendrier) }
})
// jsdom ne sait pas recharger une page : on observe seulement quand le jeu le demande.
vi.mock('./navigateur/rechargement.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./navigateur/rechargement.ts')>()),
  rechargerUneFois: vi.fn(async () => false),
  rechargerSiPossible: vi.fn(async () => false),
}))
vi.mock('./navigateur/mesure.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./navigateur/mesure.ts')>()),
  compterPlantage: vi.fn(),
}))

const PAGE_RATEE = "Cette page ne s'est pas chargée"
const aller = (ancre: string) =>
  act(async () => {
    window.location.hash = ancre
    // jsdom prévient du changement d'ancre un peu plus tard, comme un navigateur.
    await new Promise((fini) => setTimeout(fini, 0))
  })

beforeEach(() => {
  vi.clearAllMocks()
  // React écrit dans la console chaque erreur attrapée : attendu ici, inutile dans le rapport des tests.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.mocked(console.error).mockRestore()
  window.history.replaceState(null, '', '/')
})

describe("Un écran chargé à part n'arrive pas", () => {
  it.each(['#compte', '#carnet', '#animer', '#rejoindre/K7RM4P'])('%s : un message, puis « Retour au jeu » ramène à l’accueil', async (ancre) => {
    render(<Racine />)
    await aller(ancre)
    const message = await screen.findByRole('alert')
    expect(within(message).getByRole('heading', { name: PAGE_RATEE })).toBeInTheDocument()
    await waitFor(() => expect(message).toHaveFocus())
    expect(within(message).getByRole('button', { name: 'Recharger la page' })).toBeInTheDocument()
    expect(compterPlantage).toHaveBeenCalledExactlyOnceWith('script')

    fireEvent.click(within(message).getByRole('link', { name: '← Retour au jeu' }))
    expect(await screen.findByRole('button', { name: "S'entraîner" })).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('garde la Partie en cours, et ne recharge pas la page', async () => {
    render(<Racine />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    await aller('#carnet')
    const message = await screen.findByRole('alert')
    expect(message).toHaveTextContent(/Ta partie t'attend/)
    expect(rechargerUneFois).not.toHaveBeenCalled()
    fireEvent.click(within(message).getByRole('link', { name: '← Retour au jeu' }))
    await waitFor(() => expect(screen.getByText('Duel 1/10')).toBeVisible())
  })

  it("sans Partie, la page a le droit de se recharger toute seule, et rien ne s'affiche en attendant", async () => {
    vi.mocked(rechargerUneFois).mockImplementationOnce(async (permis) => permis())
    render(<Racine />)
    await aller('#carnet')
    await waitFor(() => expect(rechargerUneFois).toHaveBeenCalledOnce())
    await act(async () => {})
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('Le jeu lui-même plante', () => {
  it("le dit au lieu d'une page blanche, sans se recharger tout seul", async () => {
    render(<Racine />)
    fireEvent.click(screen.getByRole('button', { name: /Lancer une Survie/ }))
    const message = await screen.findByRole('alert')
    expect(within(message).getByRole('heading', { name: "Le jeu s'est arrêté" })).toBeInTheDocument()
    await waitFor(() => expect(message).toHaveFocus())
    expect(rechargerUneFois).not.toHaveBeenCalled()
    expect(compterPlantage).toHaveBeenCalledExactlyOnceWith('script')
  })
})

describe('Le calendrier du Duel du jour manque', () => {
  const bouton = () => screen.getByRole('button', { name: /Jouer le Duel du jour/ })
  const rate = () => vi.mocked(chargerCalendrier).mockRejectedValueOnce(new Error('réseau'))

  it.each([
    ['du réseau', () => window.dispatchEvent(new Event('online'))],
    ["de l'onglet", () => document.dispatchEvent(new Event('visibilitychange'))],
  ])('le redemande au retour %s', async (_, revenir) => {
    rate()
    // Le bouton s'affiche un instant avant que le jeu n'écoute le retour du réseau ou de l'onglet : « act » attend les
    // deux. Sinon, sur une machine chargée, l'événement part trop tôt et personne ne l'entend.
    await act(async () => void render(<App />))
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
    expect(bouton()).toBeDisabled()
    expect(compterPlantage).toHaveBeenCalledExactlyOnceWith('promesse')
    act(() => void revenir())
    await waitFor(() => expect(bouton()).toBeEnabled())
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument()
  })

  it('« Réessayer » le redemande, et met le clavier sur le Duel du jour', async () => {
    rate()
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Réessayer' }))
    await waitFor(() => expect(bouton()).toBeEnabled())
    await waitFor(() => expect(bouton()).toHaveFocus())
    expect(rechargerSiPossible).not.toHaveBeenCalled()
  })

  it("« Réessayer » recharge la page si le fichier manque toujours (il n'existe peut-être plus)", async () => {
    rate()
    rate()
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Réessayer' }))
    await waitFor(() => expect(rechargerSiPossible).toHaveBeenCalledOnce())
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
  })

  it("ne dit rien tant qu'il est en route", async () => {
    render(<App />)
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument()
    await waitFor(() => expect(bouton()).toBeEnabled())
    act(() => void window.dispatchEvent(new Event('online')))
    expect(chargerCalendrier).toHaveBeenCalledOnce()
  })
})
