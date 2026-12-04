import { describe, expect, it, vi } from 'vitest'
import type { Stockage } from './memoire.ts'
import { afficheUneFenetre, CLE_MEMOIRE_DURABLE, demanderMemoireDurable, type Environnement } from './memoire-durable.ts'

/** Un faux stockage en mémoire, comme le localStorage. */
function stockage(): Stockage & { contenu: Map<string, string> } {
  const contenu = new Map<string, string>()
  return { contenu, getItem: (cle) => contenu.get(cle) ?? null, setItem: (cle, valeur) => void contenu.set(cle, valeur) }
}

/** Un faux navigateur : par défaut Chrome, qui décide en silence, avec une mémoire pas encore durable. */
function environnement(options: Partial<Environnement> = {}): Environnement {
  return {
    estDurable: vi.fn(async () => false),
    rendreDurable: vi.fn(async () => true),
    avecFenetre: false,
    stockage: stockage(),
    ...options,
  }
}

describe('Demander une mémoire durable', () => {
  it('demande au navigateur, qui accepte', async () => {
    const env = environnement()
    expect(await demanderMemoireDurable(env)).toBe('accordee')
    expect(env.rendreDurable).toHaveBeenCalledOnce()
  })

  it('accepte un refus sans rien changer', async () => {
    const env = environnement({ rendreDurable: vi.fn(async () => false) })
    expect(await demanderMemoireDurable(env)).toBe('refusee')
  })

  it('ne redemande pas une mémoire déjà durable', async () => {
    const env = environnement({ estDurable: vi.fn(async () => true) })
    expect(await demanderMemoireDurable(env)).toBe('deja')
    expect(env.rendreDurable).not.toHaveBeenCalled()
  })

  it('en silence (Chrome, Safari), redemande à chaque fois après un refus : la réponse peut changer', async () => {
    const env = environnement({ rendreDurable: vi.fn(async () => false) })
    await demanderMemoireDurable(env)
    await demanderMemoireDurable(env)
    expect(env.rendreDurable).toHaveBeenCalledTimes(2)
  })

  it('avec une fenêtre (Firefox), ne la montre qu’une fois par appareil, même après un refus', async () => {
    const s = stockage()
    const env = environnement({ avecFenetre: true, stockage: s, rendreDurable: vi.fn(async () => false) })
    expect(await demanderMemoireDurable(env)).toBe('refusee')
    expect(await demanderMemoireDurable(env)).toBe('sans-demande')
    expect(env.rendreDurable).toHaveBeenCalledOnce()
    expect(s.contenu.get(CLE_MEMOIRE_DURABLE)).toBe('demandee')
  })

  it('avec une fenêtre, ne la montre pas si l’on ne peut pas retenir qu’elle l’a été', async () => {
    const plein: Stockage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    for (const s of [null, plein]) {
      const env = environnement({ avecFenetre: true, stockage: s })
      expect(await demanderMemoireDurable(env)).toBe('sans-demande')
      expect(env.rendreDurable).not.toHaveBeenCalled()
    }
  })

  it('ne fait rien sur un navigateur qui ne sait pas faire', async () => {
    expect(await demanderMemoireDurable(environnement({ estDurable: undefined, rendreDurable: undefined }))).toBe('sans-demande')
  })

  it('demande quand même si le navigateur ne sait pas dire où il en est', async () => {
    const env = environnement({ estDurable: undefined })
    expect(await demanderMemoireDurable(env)).toBe('accordee')
  })

  it('ne lève jamais d’erreur si le navigateur tombe en panne', async () => {
    const panne = vi.fn(async () => Promise.reject(new Error('panne')))
    expect(await demanderMemoireDurable(environnement({ estDurable: panne }))).toBe('sans-demande')
    expect(await demanderMemoireDurable(environnement({ rendreDurable: panne }))).toBe('sans-demande')
  })
})

describe('Le navigateur qui affiche une fenêtre', () => {
  it('reconnaît Firefox sur ordinateur et sur Android', () => {
    expect(afficheUneFenetre('Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0')).toBe(true)
    expect(afficheUneFenetre('Mozilla/5.0 (Android 15; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0')).toBe(true)
  })

  it('pas Chrome, Safari, ni Firefox sur iPhone (qui fonctionne comme Safari)', () => {
    const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/142.0.0.0 Safari/537.36'
    const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 Version/26.1 Mobile/15E148 Safari/604.1'
    const firefoxIphone =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 FxiOS/145.0 Mobile/15E148 Safari/605.1.15'
    for (const userAgent of [chrome, safari, firefoxIphone]) expect(afficheUneFenetre(userAgent)).toBe(false)
  })
})
