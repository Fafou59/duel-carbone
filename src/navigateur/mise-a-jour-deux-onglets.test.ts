/**
 * Deux onglets et une mise à jour (issue 227) : quand un onglet applique la nouvelle version, le navigateur la donne à
 * tous les onglets du jeu. `onNeedReload` prévient alors chacun qu'il doit se recharger. On joue ici l'onglet où une
 * Partie est en cours, avec le vrai jeu et un faux service worker.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App.tsx'
import { enregistrerServiceWorker } from './mise-a-jour.ts'

type Options = { onNeedRefresh?: () => void; onNeedReload?: () => void }
const { registerSW, mettreAJour } = vi.hoisted(() => {
  const mettreAJour = vi.fn(async () => {})
  return { mettreAJour, registerSW: vi.fn((_options: Options) => mettreAJour) }
})
vi.mock('virtual:pwa-register', () => ({ registerSW }))

const recharger = vi.fn()
/** Ce que le service worker dit à cet onglet. */
const options = () => registerSW.mock.lastCall![0]

beforeEach(async () => {
  vi.clearAllMocks()
  vi.stubEnv('PROD', true)
  Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true })
  await enregistrerServiceWorker(recharger)
})
afterEach(() => {
  vi.unstubAllEnvs()
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

it("ne recharge pas l'onglet où l'on joue quand un autre applique la nouvelle version : il attend le retour à l'accueil", async () => {
  render(createElement(App))
  fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
  act(() => options().onNeedRefresh!())
  // L'autre onglet, sur l'accueil, vient de l'appliquer.
  act(() => options().onNeedReload!())
  expect(recharger).not.toHaveBeenCalled()
  expect(screen.getByText('Duel 1/10')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('link', { name: 'Duel Carbone' }))
  await waitFor(() => expect(recharger).toHaveBeenCalledOnce())
  // La nouvelle version est déjà active : il n'y a plus rien à lui demander, seulement à recharger la page.
  expect(mettreAJour).not.toHaveBeenCalled()
})

it("recharge tout de suite l'onglet resté sur l'accueil, celui qui applique la nouvelle version", () => {
  render(createElement(App))
  act(() => options().onNeedRefresh!())
  expect(mettreAJour).toHaveBeenCalledOnce()
  expect(recharger).not.toHaveBeenCalled()
  act(() => options().onNeedReload!())
  expect(recharger).toHaveBeenCalledOnce()
})
