import { describe, expect, it, vi } from 'vitest'
import { PROGRESSION_VIDE } from '../domaine/progression.ts'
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

  it("au changement d'adresse, lit le motif du serveur et non sa phrase", async () => {
    const rendu = (corps: unknown) => serveurDuCompte(fauxFetch(401, corps)).changerDAdresse('a@b.fr', '123456')
    // La phrase peut changer : le jeu ne dit pas « déconnecté » à un joueur qui s'est trompé de Code.
    expect(await rendu({ erreur: 'ce code ne marche pas', motif: 'code-refuse' })).toBe('refuse')
    expect(await rendu({ erreur: 'connexion expirée', motif: 'non-connecte' })).toBe('deconnecte')
    expect(await rendu({ erreur: 'code refusé', motif: 'non-connecte' })).toBe('deconnecte')
    // Une réponse d'avant, sans motif : l'ancienne phrase fait encore foi.
    expect(await rendu({ erreur: 'code refusé' })).toBe('refuse')
    expect(await rendu({ erreur: 'non connecté' })).toBe('deconnecte')
  })

  it('dépose la Progression et relit celle du Compte ; un échange raté rend null', async () => {
    const repere = 'f'.repeat(32)
    const faire = fauxFetch(200, { repere, joker: 'gagne', progression: { ...PROGRESSION_VIDE, jokers: 1, carnet: ['pates', 12], intrus: true } })
    expect(await serveurDuCompte(faire).deposer(PROGRESSION_VIDE, null)).toEqual({
      repere,
      joker: 'gagne',
      progression: { ...PROGRESSION_VIDE, jokers: 1, carnet: ['pates'] },
    })
    expect(faire).toHaveBeenCalledWith('/api/compte/progression', expect.objectContaining({ body: JSON.stringify({ progression: PROGRESSION_VIDE, repere: null }) }))
    const rendu = (statut: number, corps: unknown) => serveurDuCompte(fauxFetch(statut, corps)).deposer(PROGRESSION_VIDE, repere)
    expect(await rendu(401, { erreur: 'non connecté' })).toBe('deconnecte')
    expect(await rendu(409, { erreur: 'autre Compte' })).toBe('autre-compte')
    expect(await rendu(503, { erreur: 'compte indisponible' })).toBeNull()
    expect(await rendu(404, { erreur: 'adresse inconnue' })).toBeNull()
    expect(await rendu(200, {})).toBeNull()
    expect(await rendu(200, { repere, progression: null })).toBeNull()
    expect(await serveurDuCompte(vi.fn(async () => Promise.reject(new TypeError('Failed to fetch')))).deposer(PROGRESSION_VIDE, null)).toBeNull()
  })

  it('se déconnecte, ici ou sur les autres appareils', async () => {
    expect(await serveurDuCompte(fauxFetch(200, { connecte: false })).seDeconnecter()).toBe(true)
    expect(await serveurDuCompte(fauxFetch(200, { autres: 2 })).deconnecterLesAutres()).toBe(2)
    expect(await serveurDuCompte(fauxFetch(401, { erreur: 'non connecté' })).deconnecterLesAutres()).toBeNull()
  })
})
