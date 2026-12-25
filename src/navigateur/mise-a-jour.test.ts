import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { registerSW } from 'virtual:pwa-register'
import App from '../App.tsx'
import { enregistrerServiceWorker } from './mise-a-jour.ts'

/**
 * La chaîne entière de la mise à jour (issue 233) : le service worker annonce une nouvelle version, le jeu la retient,
 * et l'accueil l'applique. Seule l'inscription du service worker est remplacée, puisque jsdom n'en a pas.
 */
vi.mock('virtual:pwa-register', () => ({ registerSW: vi.fn() }))

type Options = NonNullable<Parameters<typeof registerSW>[0]>

/** Ce qui remplace l'ancienne version par la nouvelle, et recharge la page. */
const installer = vi.fn(async () => {})

/** Inscrit le service worker comme au lancement du jeu en ligne, et rend ce que le navigateur peut lui annoncer. */
async function inscrire(): Promise<Options> {
  vi.stubEnv('PROD', true) // le service worker n'existe que sur le site construit
  await enregistrerServiceWorker()
  vi.unstubAllEnvs()
  expect(registerSW).toHaveBeenCalledOnce()
  return vi.mocked(registerSW).mock.calls[0][0]!
}

beforeEach(() => {
  Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true })
  vi.mocked(registerSW).mockReturnValue(installer)
})
afterEach(() => {
  Reflect.deleteProperty(navigator, 'serviceWorker')
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('La mise à jour du jeu', () => {
  it("applique une nouvelle version dès qu'elle est annoncée, si le joueur est sur l'accueil", async () => {
    const navigateur = await inscrire()
    render(createElement(App))
    expect(installer).not.toHaveBeenCalled()
    act(() => navigateur.onNeedRefresh?.())
    expect(installer).toHaveBeenCalledOnce()
    expect(installer).toHaveBeenCalledWith(true)
  })

  it("ne l'applique jamais en pleine Partie : elle attend le retour à l'accueil", async () => {
    const navigateur = await inscrire()
    render(createElement(App))
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    act(() => navigateur.onNeedRefresh?.())
    // La Partie avance d'un Duel : toujours rien.
    const auDuel = screen.queryByRole('button', { name: 'Au duel !' })
    if (auDuel) fireEvent.click(auDuel)
    fireEvent.keyDown(document.body, { key: '1' })
    fireEvent.click(await screen.findByRole('button', { name: 'Duel suivant →' }))
    expect(installer).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('link', { name: 'Duel Carbone' }))
    await waitFor(() => expect(installer).toHaveBeenCalledOnce())
  })

  it('cherche une nouvelle version à chaque retour au premier plan, même si le réseau manque', async () => {
    const navigateur = await inscrire()
    const update = vi.fn(async () => {
      throw new TypeError('pas de réseau')
    })
    navigateur.onRegisteredSW?.('/sw.js', { update } as unknown as ServiceWorkerRegistration)
    expect(update).not.toHaveBeenCalled()
    document.dispatchEvent(new Event('visibilitychange'))
    expect(update).toHaveBeenCalledOnce()
  })
})
