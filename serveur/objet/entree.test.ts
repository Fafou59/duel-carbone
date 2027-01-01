/**
 * Le point d'entrée du serveur (serveur/index.ts), testé dans le vrai moteur des Workers : chaque famille d'adresses
 * mène au bon fichier, et la tâche du matin comme la file du Rappel font bien leur travail. Le détail de chaque
 * réponse est testé ailleurs (api.test.ts, rappel.test.ts, compte.test.ts, seance.test.ts) ; ici, seulement les
 * raccords : débrancher une ligne de l'entrée doit faire échouer un test.
 */
import { createExecutionContext, createMessageBatch, createScheduledController } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { jourDeParis } from '../../src/domaine/jour.ts'
import { ENTETES_COMMUNS } from '../en-tetes.ts'
import worker from '../index.ts'
import type { Lot } from '../rappel.ts'
import { versBase64Url } from '../web-push.ts'

type EnvironnementDuServeur = Parameters<typeof worker.fetch>[1]

const ORIGINE = 'https://duelcarbone.fr'

/** Une clé publique de la courbe P-256 et sa clé privée, au format des navigateurs et des secrets (base64url). */
async function paireDeCles(algorithme: 'ECDSA' | 'ECDH') {
  const usages = algorithme === 'ECDSA' ? ['sign', 'verify'] : ['deriveBits']
  const paire = (await crypto.subtle.generateKey({ name: algorithme, namedCurve: 'P-256' }, true, usages)) as CryptoKeyPair
  const publique = new Uint8Array((await crypto.subtle.exportKey('raw', paire.publicKey)) as ArrayBuffer)
  const { d } = (await crypto.subtle.exportKey('jwk', paire.privateKey)) as JsonWebKey
  return { publique: versBase64Url(publique), privee: d! }
}

/** Les lots que la tâche du matin a mis dans la fausse file. */
let lots: Lot[]
let environnement: EnvironnementDuServeur

beforeEach(async () => {
  lots = []
  const vapid = await paireDeCles('ECDSA')
  // La vraie base et les vraies Séances du moteur local ; la file, elle, est remplacée pour voir ce qui y entre.
  environnement = {
    // Le serveur n'en décrit que ce qu'il utilise (serveur/base.ts), d'où la conversion.
    BASE: env.BASE as unknown as EnvironnementDuServeur['BASE'],
    SEANCE: env.SEANCE,
    SEANCE_SANS_JURIDICTION: 'oui',
    COMPTE_OUVERT: 'oui',
    VAPID_CLE_PUBLIQUE: vapid.publique,
    VAPID_CLE_PRIVEE: vapid.privee,
    FILE_DU_RAPPEL: { sendBatch: async (messages) => void lots.push(...messages.map((m) => m.body)) },
  }
  // La base est commune à tous les tests de ce dossier : chacun repart de tables vides.
  await env.BASE.batch(['abonnements', 'connexions', 'comptes'].map((table) => env.BASE.prepare(`DELETE FROM ${table}`)))
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

afterEach(() => vi.restoreAllMocks())

describe("les adresses, par le point d'entrée", () => {
  const demander = (chemin: string) => worker.fetch(new Request(`${ORIGINE}${chemin}`), environnement, createExecutionContext())

  it("l'adresse courte d'une Séance renvoie vers la page du téléphone", async () => {
    const reponse = await demander('/rejoindre/K7RM4P')
    expect(reponse.status).toBe(302)
    expect(reponse.headers.get('Location')).toBe(`${ORIGINE}/#rejoindre/K7RM4P`)
  })

  it('chaque réponse porte ses en-têtes de sécurité, que public/_headers ne donne pas au serveur', async () => {
    for (const chemin of ['/rejoindre', '/api/rappel/cle', '/api/compte', '/api/seance/K7RM4P', '/api/inconnue']) {
      const { headers } = await demander(chemin)
      for (const [nom, valeur] of Object.entries(ENTETES_COMMUNS)) expect(headers.get(nom), `${chemin} ${nom}`).toBe(valeur)
      expect(headers.get('Content-Security-Policy'), chemin).toBe("default-src 'none'; frame-ancestors 'none'")
    }
  })

  // Une réponse que seul le bon fichier peut donner : débranchée, l'adresse finirait en « adresse inconnue ».
  it.each([
    { quoi: 'le Rappel', chemin: '/api/rappel/cle', statut: 200, corps: { cle: expect.any(String) } },
    { quoi: 'le Compte', chemin: '/api/compte', statut: 200, corps: { connecte: false, cleDeSite: null } },
    { quoi: 'les Séances', chemin: '/api/seance/K7RM4P', statut: 404, corps: { erreur: 'Séance inconnue' } },
    { quoi: 'le Rang du jour', chemin: '/api/rang-du-jour', statut: 200, corps: { numero: expect.any(Number), effectifs: expect.anything() } },
    { quoi: "le Taux d'erreur", chemin: '/api/taux-d-erreur?paires=jean|pull', statut: 200, corps: { paires: expect.anything() } },
    { quoi: 'une adresse inconnue', chemin: '/api/nulle-part', statut: 404, corps: { erreur: 'adresse inconnue' } },
  ])('$quoi : $chemin', async ({ chemin, statut, corps }) => {
    const reponse = await demander(chemin)
    expect(reponse.status).toBe(statut)
    expect(await reponse.json()).toEqual(corps)
  })
})

/** Range un abonnement au Rappel, et rend son numéro de ligne. */
async function abonner(nom: string, derniereOuverture: string): Promise<number> {
  const { publique } = await paireDeCles('ECDH')
  const ligne = await env.BASE.prepare(
    'INSERT INTO abonnements (adresse, cle, secret, derniere_ouverture) VALUES (?, ?, ?, ?) RETURNING rowid AS numero',
  )
    .bind(`https://fcm.googleapis.com/fcm/send/${nom}`, publique, versBase64Url(crypto.getRandomValues(new Uint8Array(16))), derniereOuverture)
    .first<{ numero: number }>()
  return ligne!.numero
}

/** Les valeurs d'une colonne, dans l'ordre. */
const colonne = async (table: string, nom: string) =>
  (await env.BASE.prepare(`SELECT ${nom} AS valeur FROM ${table} ORDER BY 1`).all<{ valeur: unknown }>()).results.map((l) => l.valeur)

describe('la tâche planifiée du matin', () => {
  // Le 1er décembre 2026, l'hiver : 6 h UTC, c'est 7 h à Paris.
  const JOUR = '2026-12-01'
  const lancer = (instant: string) => worker.scheduled(createScheduledController({ scheduledTime: new Date(instant) }), environnement)

  it("prépare le Rappel à l'heure prévue de la tâche, et oublie les abonnements abandonnés", async () => {
    await abonner('oublie', '2020-01-01')
    const numero = await abonner('fidele', JOUR)
    await lancer(`${JOUR}T06:00:00Z`)
    expect(lots).toEqual([{ jour: JOUR, de: numero, a: numero }])
    expect(await colonne('abonnements', 'adresse')).toEqual(['https://fcm.googleapis.com/fcm/send/fidele'])
  })

  it("fait le ménage du Compte aux deux lancements, même à celui où il n'est pas 7 h à Paris", async () => {
    // Le ménage lit l'heure réelle : des jours très loin dans le passé et dans le futur ne dépendent pas d'elle.
    const compte = env.BASE.prepare('INSERT INTO comptes (numero, adresse, cree_le, derniere_connexion, avis_d_inactivite) VALUES (?, ?, ?, ?, ?)')
    const connexion = env.BASE.prepare('INSERT INTO connexions (empreinte, compte, derniere_visite) VALUES (?, ?, ?)')
    await env.BASE.batch([
      compte.bind(1, 'actif@exemple.fr', '2020-01-01', '2999-01-01', null),
      compte.bind(2, 'inactif@exemple.fr', '2020-01-01', '2020-01-01', '2021-12-01'),
      connexion.bind('recente', 1, '2999-01-01'),
      connexion.bind('expiree', 1, '2020-01-01'),
    ])
    await lancer(`${JOUR}T05:00:00Z`)
    expect(lots).toEqual([])
    // nettoyerLesComptes : la Connexion sans visite depuis un an.
    expect(await colonne('connexions', 'empreinte')).toEqual(['recente'])
    // traiterLesComptesInactifs : le Compte averti, sans visite depuis plus de 2 ans.
    expect(await colonne('comptes', 'numero')).toEqual([1])
  })
})

describe('la file du Rappel', () => {
  it('envoie le Rappel aux abonnements du lot', async () => {
    const jour = jourDeParis(new Date())
    const numero = await abonner('fidele', jour)
    // Le service push est remplacé : rien ne part sur Internet.
    const servicePush = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(null, { status: 201 }))
    const lot = createMessageBatch<Lot>('duel-carbone-rappel', [
      { id: 'lot-1', timestamp: new Date(), attempts: 1, body: { jour, de: numero, a: numero } },
    ])
    await worker.queue(lot, environnement)
    expect(servicePush.mock.calls.map(([requete]) => (requete as Request).url)).toEqual(['https://fcm.googleapis.com/fcm/send/fidele'])
  })
})
