import { afterEach, describe, expect, it, vi } from 'vitest'
import { CLE_RECHARGEMENT, rechargerSiPossible, rechargerUneFois, type Navigateur } from './rechargement.ts'

/** Un faux navigateur, avec sa marque d'onglet : elle reste d'un « rechargement » à l'autre. */
function navigateur(options: Partial<Navigateur> = {}) {
  let marque = false
  return {
    siteJoignable: vi.fn(async () => true),
    marquePosee: () => marque,
    poserLaMarque: () => (marque = true),
    recharger: vi.fn(),
    ...options,
  }
}
const oui = () => true

describe('Recharger la page sans rien demander au joueur', () => {
  it("le fait une seule fois par onglet : un fichier qui manque pour de bon ne fait pas tourner la page en boucle", async () => {
    const n = navigateur()
    expect(await rechargerUneFois(oui, n)).toBe(true)
    expect(await rechargerUneFois(oui, n)).toBe(false)
    expect(await rechargerUneFois(oui, n)).toBe(false)
    expect(n.recharger).toHaveBeenCalledOnce()
    // Le message s'affiche alors tout de suite, sans attendre le site.
    expect(n.siteJoignable).toHaveBeenCalledOnce()
  })

  it('ne le fait pas si le site ne répond pas : la page d’erreur du navigateur remplacerait le jeu', async () => {
    const n = navigateur({ siteJoignable: async () => false })
    expect(await rechargerUneFois(oui, n)).toBe(false)
    expect(n.recharger).not.toHaveBeenCalled()
    // Et l'essai n'est pas gâché : la marque n'est pas posée.
    expect(n.marquePosee()).toBe(false)
  })

  it('ne le fait pas pendant une Partie, même lancée pendant que le site répondait', async () => {
    const n = navigateur()
    expect(await rechargerUneFois(() => false, n)).toBe(false)
    const permis = vi.fn().mockReturnValueOnce(true).mockReturnValue(false)
    expect(await rechargerUneFois(permis, n)).toBe(false)
    expect(n.recharger).not.toHaveBeenCalled()
  })

  it('ne le fait pas si le navigateur refuse de garder la marque : rien n’arrêterait la boucle', async () => {
    const n = navigateur({ poserLaMarque: () => false })
    expect(await rechargerUneFois(oui, n)).toBe(false)
    expect(n.recharger).not.toHaveBeenCalled()
  })
})

describe('Recharger la page à la demande du joueur', () => {
  it('autant de fois qu’il le demande, si le site répond et que rien n’est en cours', async () => {
    const n = navigateur()
    expect(await rechargerSiPossible(oui, n)).toBe(true)
    expect(await rechargerSiPossible(oui, n)).toBe(true)
    expect(await rechargerSiPossible(() => false, n)).toBe(false)
    expect(await rechargerSiPossible(oui, navigateur({ siteJoignable: async () => false }))).toBe(false)
    expect(n.recharger).toHaveBeenCalledTimes(2)
  })
})

describe('Le vrai navigateur', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it('demande au site s’il répond, sans télécharger la page ni passer par une copie', async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 503 }))
    vi.stubGlobal('fetch', fetch)
    expect(await rechargerUneFois(oui)).toBe(false)
    expect(fetch).toHaveBeenCalledExactlyOnceWith('/', expect.objectContaining({ method: 'HEAD', cache: 'no-store' }))
    fetch.mockRejectedValueOnce(new TypeError('réseau'))
    expect(await rechargerUneFois(oui)).toBe(false)
    expect(sessionStorage.getItem(CLE_RECHARGEMENT)).toBeNull()
  })

  it('ne redemande rien quand l’onglet a déjà été rechargé', async () => {
    sessionStorage.setItem(CLE_RECHARGEMENT, 'oui')
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    expect(await rechargerUneFois(oui)).toBe(false)
    expect(fetch).not.toHaveBeenCalled()
  })
})
