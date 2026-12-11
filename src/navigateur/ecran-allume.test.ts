import { describe, expect, it, vi } from 'vitest'
import { garderLEcranAllume, type Environnement } from './ecran-allume.ts'

/** Une fausse page, dont le test change la visibilité, et des verrous qu'il peut retirer. */
function fauxNavigateur({ refuse = false } = {}) {
  const ecouteurs = new Map<string, Set<() => void>>()
  const verrous: { released: boolean; release: () => Promise<void> }[] = []
  const page = {
    visibilityState: 'visible' as DocumentVisibilityState,
    addEventListener: (type: string, f: () => void) => void ecouteurs.set(type, (ecouteurs.get(type) ?? new Set()).add(f)),
    removeEventListener: (type: string, f: () => void) => void ecouteurs.get(type)?.delete(f),
  }
  const demander = vi.fn(async () => {
    if (refuse) throw new Error('batterie faible')
    const verrou = { released: false, release: async () => void (verrou.released = true) }
    verrous.push(verrou)
    return verrou
  })
  const emettre = async (type: string) => {
    ecouteurs.get(type)?.forEach((f) => f())
    await Promise.resolve()
    await Promise.resolve()
  }
  return { env: { demander, page } as unknown as Environnement, page, demander, verrous, emettre, accepter: () => (refuse = false) }
}
const laisserFaire = () => new Promise((suite) => setTimeout(suite))

describe("garder l'écran allumé", () => {
  it('demande le verrou tout de suite, une seule fois, et le rend à la fin', async () => {
    const { env, demander, verrous, emettre } = fauxNavigateur()
    const arreter = garderLEcranAllume(env)
    await laisserFaire()
    await emettre('click')
    expect(demander).toHaveBeenCalledOnce()
    arreter()
    expect(verrous[0].released).toBe(true)
  })

  it("le redemande au retour sur l'onglet, car le navigateur l'a lâché", async () => {
    const { env, page, demander, verrous, emettre } = fauxNavigateur()
    garderLEcranAllume(env)
    await laisserFaire()
    page.visibilityState = 'hidden'
    verrous[0].released = true
    await emettre('visibilitychange')
    expect(demander).toHaveBeenCalledOnce()
    page.visibilityState = 'visible'
    await emettre('visibilitychange')
    expect(demander).toHaveBeenCalledTimes(2)
  })

  it('refusé, ne dit rien et réessaie au prochain appui', async () => {
    const { env, demander, verrous, emettre, accepter } = fauxNavigateur({ refuse: true })
    garderLEcranAllume(env)
    await laisserFaire()
    expect(verrous).toHaveLength(0)
    accepter()
    await emettre('click')
    expect(demander).toHaveBeenCalledTimes(2)
    expect(verrous).toHaveLength(1)
  })

  it("rend un verrou obtenu trop tard, une fois l'écran quitté", async () => {
    const { env, verrous } = fauxNavigateur()
    garderLEcranAllume(env)()
    await laisserFaire()
    expect(verrous[0].released).toBe(true)
  })

  it('ne fait rien si le navigateur ne sait pas le faire', () => {
    expect(() => garderLEcranAllume({ page: document })()).not.toThrow()
  })
})
