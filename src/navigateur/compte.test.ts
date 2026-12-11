import { describe, expect, it, vi } from 'vitest'
import { serveurDuCompte } from './compte.ts'

/** Une fausse fonction fetch qui rend `statut` et `corps` (en JSON), et note les requêtes. */
function fauxFetch(statut: number, corps: unknown, type = 'application/json; charset=utf-8') {
  return vi.fn(async () => new Response(typeof corps === 'string' ? corps : JSON.stringify(corps), { status: statut, headers: { 'Content-Type': type } }))
}

describe('le serveur du Compte, côté navigateur', () => {
  it("lit l'état : connecté ou non, et la clé de site de Turnstile", async () => {
    expect(await serveurDuCompte(fauxFetch(200, { connecte: false, cleDeSite: 'cle' })).etat()).toEqual({ connecte: false, cleDeSite: 'cle' })
    expect(await serveurDuCompte(fauxFetch(200, { connecte: true, adresse: 'a@b.fr', cleDeSite: null })).etat()).toEqual({
      connecte: true,
      adresse: 'a@b.fr',
      cleDeSite: null,
    })
  })

  it('rend null quand le Compte est fermé, sans serveur, ou hors ligne : le jeu ne dépend jamais de lui', async () => {
    expect(await serveurDuCompte(fauxFetch(404, { erreur: 'adresse inconnue' })).etat()).toBeNull()
    // vite preview, sans Worker : la page du jeu au lieu du JSON.
    expect(await serveurDuCompte(fauxFetch(200, '<!doctype html>', 'text/html')).etat()).toBeNull()
    const horsLigne = vi.fn(async () => Promise.reject(new TypeError('Failed to fetch')))
    const serveur = serveurDuCompte(horsLigne)
    expect(await serveur.etat()).toBeNull()
    expect(await serveur.demanderUnCode('a@b.fr', 'jeton')).toBeNull()
    expect(await serveur.seConnecter('a@b.fr', '123456')).toBeNull()
    expect(await serveur.seDeconnecter()).toBe(false)
    expect(await serveur.deconnecterLesAutres()).toBeNull()
  })

  it('abandonne au bout du délai', async () => {
    const lent = vi.fn((_: unknown, init?: RequestInit) => new Promise<Response>((_r, refuser) => init?.signal?.addEventListener('abort', () => refuser(new Error('délai')))))
    expect(await serveurDuCompte(lent as unknown as typeof fetch, 10).etat()).toBeNull()
  })

  it('demande un Code en JSON, avec le jeton de Turnstile', async () => {
    const faire = fauxFetch(200, { envoye: true })
    expect(await serveurDuCompte(faire).demanderUnCode('a@b.fr', 'jeton')).toBe('envoye')
    expect(faire).toHaveBeenCalledWith('/api/compte/code', expect.objectContaining({ method: 'POST', body: JSON.stringify({ adresse: 'a@b.fr', jeton: 'jeton' }) }))
    expect(await serveurDuCompte(fauxFetch(429, { erreur: 'plafond' })).demanderUnCode('a@b.fr', 'j')).toBe('plafond')
    expect(await serveurDuCompte(fauxFetch(403, { erreur: 'vérification refusée' })).demanderUnCode('a@b.fr', 'j')).toBe('verification')
    // Sur un aperçu seulement : le serveur dit pourquoi l'envoyeur refuse.
    expect(await serveurDuCompte(fauxFetch(502, { erreur: 'envoi refusé', raison: '401, x' })).demanderUnCode('a@b.fr', 'j')).toEqual({ envoiRefuse: '401, x' })
    expect(await serveurDuCompte(fauxFetch(503, { erreur: 'compte indisponible' })).demanderUnCode('a@b.fr', 'j')).toBeNull()
  })

  it('se connecte, ou dit que le Code est refusé', async () => {
    expect(await serveurDuCompte(fauxFetch(200, { connecte: true, nouveau: true, adresse: 'a@b.fr' })).seConnecter('a@b.fr', '123456')).toEqual({
      nouveau: true,
      adresse: 'a@b.fr',
    })
    expect(await serveurDuCompte(fauxFetch(401, { erreur: 'code refusé' })).seConnecter('a@b.fr', '123456')).toBe('refuse')
  })

  it('se déconnecte, ici ou sur les autres appareils', async () => {
    expect(await serveurDuCompte(fauxFetch(200, { connecte: false })).seDeconnecter()).toBe(true)
    expect(await serveurDuCompte(fauxFetch(200, { autres: 2 })).deconnecterLesAutres()).toBe(2)
    expect(await serveurDuCompte(fauxFetch(401, { erreur: 'non connecté' })).deconnecterLesAutres()).toBeNull()
  })
})
