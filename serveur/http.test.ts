// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { annonceDuJson, erreur, json, lireJson, lireJsonOuNull } from './http.ts'

const envoi = (texte: string, entetes: Record<string, string> = {}) =>
  new Request('https://duelcarbone.fr/api/essai', { method: 'POST', body: texte, headers: { 'Content-Type': 'application/json', ...entetes } })

describe('les réponses', () => {
  it('sont en JSON, jamais gardées en copie, avec un cookie seulement si on le demande', async () => {
    const reponse = json(201, { a: 1 })
    expect(reponse.status).toBe(201)
    expect(await reponse.json()).toEqual({ a: 1 })
    expect(Object.fromEntries(reponse.headers)).toEqual({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    expect(erreur(401, 'non', 'c=1').headers.get('Set-Cookie')).toBe('c=1')
    expect(await erreur(400, 'non').json()).toEqual({ erreur: 'non' })
  })
})

describe('la lecture des envois', () => {
  it('reconnaît le JSON à son en-tête', () => {
    expect(annonceDuJson(envoi('{}', { 'Content-Type': 'application/json; charset=utf-8' }))).toBe(true)
    expect(annonceDuJson(envoi('{}', { 'Content-Type': 'text/plain' }))).toBe(false)
    expect(annonceDuJson(new Request('https://duelcarbone.fr/'))).toBe(false)
  })

  it("accepte jusqu'à la taille maximale, et dit ce qui ne va pas", async () => {
    const juste = JSON.stringify({ a: 'x'.repeat(12) })
    expect(await lireJson(envoi(juste), { tailleMax: juste.length })).toEqual({ a: 'x'.repeat(12) })
    expect(await lireJson(envoi(juste), { tailleMax: juste.length - 1 })).toBe('envoi trop long')
    expect(await lireJson(envoi('{'), { tailleMax: 100 })).toBe('JSON illisible')
    expect(await lireJsonOuNull(envoi('{'), { tailleMax: 100 })).toBeNull()
    expect(await lireJsonOuNull(envoi('{"a":1}'), { tailleMax: 100 })).toEqual({ a: 1 })
  })

  it("refuse un JSON qui n'est pas un objet, ou le lit comme un objet vide (api.ts)", async () => {
    for (const texte of ['null', '12', '"a"']) {
      expect(await lireJson(envoi(texte), { tailleMax: 100 })).toBe('JSON illisible')
      expect(await lireJson(envoi(texte), { tailleMax: 100, videSiPasUnObjet: true })).toEqual({})
    }
  })

  it('ne regarde la taille annoncée que si on le demande (compte.ts)', async () => {
    const menteur = () => envoi('{}', { 'Content-Length': '401' })
    expect(await lireJson(menteur(), { tailleMax: 100 })).toEqual({})
    expect(await lireJson(menteur(), { tailleMax: 100, verifierLaTailleAnnoncee: true })).toBe('envoi trop long')
  })
})
