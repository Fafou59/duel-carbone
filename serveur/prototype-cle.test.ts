// @vitest-environment node
/**
 * PROTOTYPE JETABLE : les refus du serveur, avec une fausse clé fabriquée ici, dont on maîtrise chaque octet (mauvaise
 * origine signée pour de vrai, RS256 comme Windows Hello…). Le parcours dans un vrai navigateur est dans
 * e2e/prototype-cle.spec.ts.
 */
import { createHash, generateKeyPairSync, randomBytes, sign, type KeyObject } from 'node:crypto'
import { beforeEach, describe, expect, test } from 'vitest'
import { baseDeTest } from './base-de-test.ts'
import { traiterLePrototype } from './prototype-cle.ts'

const ORIGINE = 'https://apercu.exemple.dev'
const HOTE = 'apercu.exemple.dev'
const MIDI = Date.parse('2026-12-09T11:00:00Z')
/** Présent (01), vérifié (04), synchronisable (08), synchronisé (10). */
const TOUT_BON = 0x1d

const sha256 = (donnees: string | Buffer) => createHash('sha256').update(donnees).digest()
const b64 = (octets: Buffer) => octets.toString('base64url')

type Trousseau = { id: Buffer; privee: KeyObject; publique: Buffer; algorithme: number }
type Truquage = { origine?: string; rpId?: string; drapeaux?: number; type?: string }

let base: ReturnType<typeof baseDeTest>
let cookie = ''
let maintenant = MIDI
beforeEach(() => {
  base = baseDeTest()
  cookie = ''
  maintenant = MIDI
})

async function appeler(chemin: string, corps?: unknown, { origine = ORIGINE, env = { PROTOTYPE_CLE: 'oui' } as object } = {}) {
  const reponse = await traiterLePrototype(
    new Request(`${ORIGINE}/api/prototype-cle/${chemin}`, {
      method: corps === undefined ? 'GET' : 'POST',
      headers: { Origin: origine, Cookie: cookie },
      body: corps === undefined ? undefined : JSON.stringify(corps),
    }),
    { BASE: base, ...env },
    maintenant,
  )
  const pose = reponse!.headers.get('Set-Cookie')
  if (pose) cookie = pose.split(';')[0]
  return { statut: reponse!.status, corps: (await reponse!.json()) as Record<string, any>, pose }
}

const nouvelleCle = (algorithme: -7 | -257 = -7): Trousseau => {
  const { privateKey, publicKey } =
    algorithme === -7 ? generateKeyPairSync('ec', { namedCurve: 'P-256' }) : generateKeyPairSync('rsa', { modulusLength: 2048 })
  return { id: randomBytes(16), privee: privateKey, publique: publicKey.export({ type: 'spki', format: 'der' }), algorithme }
}

const client = (type: string, defi: string, t: Truquage) =>
  Buffer.from(JSON.stringify({ type: t.type ?? type, challenge: defi, origin: t.origine ?? ORIGINE, crossOrigin: false }))
const appareil = (t: Truquage, avecCle = 0) =>
  Buffer.concat([sha256(t.rpId ?? HOTE), Buffer.from([(t.drapeaux ?? TOUT_BON) | avecCle]), Buffer.alloc(4)])

const creation = (cle: Trousseau, defi: string, t: Truquage = {}) => ({
  id: b64(cle.id),
  clientDataJSON: b64(client('webauthn.create', defi, t)),
  authenticatorData: b64(Buffer.concat([appareil(t, 0x40), Buffer.alloc(16), Buffer.from([0, cle.id.length]), cle.id])),
  clePublique: b64(cle.publique),
  algorithme: cle.algorithme,
  transports: ['internal'],
})
const connexion = (cle: Trousseau, compte: string, defi: string, t: Truquage = {}) => {
  const c = client('webauthn.get', defi, t)
  const a = appareil(t)
  // Node signe comme un vrai appareil : ES256 au format DER, RS256 en PKCS#1.
  const signature = sign('sha256', Buffer.concat([a, sha256(c)]), cle.privee)
  return { id: b64(cle.id), clientDataJSON: b64(c), authenticatorData: b64(a), signature: b64(signature), compte }
}

const defi = async (usage: string) => (await appeler('defi', { usage })).corps
async function creerUnCompte(cle: Trousseau, t?: Truquage) {
  const options = await defi('creer')
  return { compte: options.user.id as string, options, reponse: await appeler('cle', creation(cle, options.challenge, t)) }
}

describe('le parcours', () => {
  test.each([-7, -257] as const)('créer, compter, se déconnecter, revenir (algorithme %i)', async (algorithme) => {
    const cle = nouvelleCle(algorithme)
    const { compte, options, reponse } = await creerUnCompte(cle)
    expect(options.user.name).toBe('Duel Carbone, 9 décembre à 12:00')
    expect(options.rp.id).toBe(HOTE)
    expect(reponse.statut).toBe(200)
    expect(reponse.pose).toMatch(/^__Host-prototype-connexion=.{43}; .*Secure; HttpOnly; SameSite=Strict$/)
    expect((await appeler('plus-un', {})).corps.compte.nombre).toBe(1)
    await appeler('deconnexion', {})
    expect((await appeler('etat')).corps.compte).toBeNull()

    // Plusieurs fois : la longueur d'une signature ES256 varie d'un tirage à l'autre.
    for (let i = 0; i < 30; i++) {
      const retour = await appeler('connexion', connexion(cle, compte, (await defi('connecter')).challenge))
      expect(retour.corps.compte.nombre).toBe(1)
    }
  })

  test('une deuxième clé ouvre le même Compte', async () => {
    const premiere = nouvelleCle()
    const { compte } = await creerUnCompte(premiere)
    const options = await defi('ajouter')
    expect(options.user.id).toBe(compte)
    expect(options.excludeCredentials.map((c: { id: string }) => c.id)).toEqual([b64(premiere.id)])
    const deuxieme = nouvelleCle(-257)
    expect((await appeler('cle', creation(deuxieme, options.challenge))).corps.compte.cles).toHaveLength(2)
    cookie = ''
    const retour = await appeler('connexion', connexion(deuxieme, compte, (await defi('connecter')).challenge))
    expect(retour.corps.compte.cles.map((c: { utilisee: boolean }) => c.utilisee)).toEqual([false, true])
  })

  test('BE et BS sont lus, et suivent la clé', async () => {
    const cle = nouvelleCle()
    const { compte, reponse } = await creerUnCompte(cle, { drapeaux: 0x05 })
    expect(reponse.corps.compte.cles[0]).toMatchObject({ synchronisable: false, synchronisee: false })
    const retour = await appeler('connexion', connexion(cle, compte, (await defi('connecter')).challenge))
    expect(retour.corps.compte.cles[0]).toMatchObject({ synchronisable: true, synchronisee: true })
  })
})

describe('les refus à la connexion', () => {
  const tenter = async (t: Truquage, altere: (envoi: ReturnType<typeof connexion>) => object = (e) => e) => {
    const cle = nouvelleCle()
    const { compte } = await creerUnCompte(cle)
    cookie = ''
    const reponse = await appeler('connexion', altere(connexion(cle, compte, (await defi('connecter')).challenge, t)))
    expect(reponse.pose).toBeNull() // aucune Connexion ouverte
    expect(reponse.statut).toBeGreaterThanOrEqual(400)
    return reponse.corps.erreur as string
  }

  test('un faux site', async () => expect(await tenter({ origine: 'https://duelcarb0ne.fr' })).toMatch(/mauvaise origine/))
  test('un autre domaine', async () => expect(await tenter({ rpId: 'duelcarbone.fr' })).toMatch(/mauvais domaine/))
  test('un joueur non vérifié', async () => expect(await tenter({ drapeaux: 0x01 })).toMatch(/UV absent/))
  test('personne devant l’appareil', async () => expect(await tenter({ drapeaux: 0x04 })).toMatch(/UP absent/))
  test('BS sans BE', async () => expect(await tenter({ drapeaux: 0x15 })).toMatch(/incohérents/))
  test('une création à la place d’une connexion', async () => expect(await tenter({ type: 'webauthn.create' })).toMatch(/mauvais genre/))
  test('une signature faite par une autre clé', async () => {
    const voleur = nouvelleCle()
    expect(
      await tenter({}, (envoi) => ({
        ...envoi,
        signature: b64(sign('sha256', Buffer.concat([Buffer.from(envoi.authenticatorData, 'base64url'), sha256(Buffer.from(envoi.clientDataJSON, 'base64url'))]), voleur.privee)),
      })),
    ).toBe('signature fausse')
  })
  test('une signature en miettes', async () => expect(await tenter({}, (e) => ({ ...e, signature: 'AAAA' }))).toBe('signature illisible'))
  test('un autre Compte annoncé', async () => expect(await tenter({}, (e) => ({ ...e, compte: 'autre' }))).toMatch(/autre Compte/))
  test('une clé inconnue', async () => expect(await tenter({}, (e) => ({ ...e, id: 'AAAA' }))).toMatch(/clé inconnue/))

  test('un défi rejoué, inventé, périmé, ou tiré pour autre chose', async () => {
    const cle = nouvelleCle()
    const { compte } = await creerUnCompte(cle)
    const envoi = connexion(cle, compte, (await defi('connecter')).challenge)
    expect((await appeler('connexion', envoi)).statut).toBe(200)
    expect((await appeler('connexion', envoi)).corps.erreur).toBe('défi inconnu ou déjà utilisé')
    expect((await appeler('connexion', connexion(cle, compte, b64(randomBytes(32))))).corps.erreur).toBe('défi inconnu ou déjà utilisé')
    expect((await appeler('connexion', connexion(cle, compte, (await defi('creer')).challenge))).corps.erreur).toMatch(/autre usage/)
    const tardif = connexion(cle, compte, (await defi('connecter')).challenge)
    maintenant += 5 * 60 * 1000
    expect((await appeler('connexion', tardif)).corps.erreur).toBe('défi périmé')
  })

  test('un défi sert même s’il échoue : pas de deuxième essai', async () => {
    const cle = nouvelleCle()
    const { compte } = await creerUnCompte(cle)
    const { challenge } = await defi('connecter')
    await appeler('connexion', connexion(cle, compte, challenge, { origine: 'https://faux.fr' }))
    expect((await appeler('connexion', connexion(cle, compte, challenge))).corps.erreur).toBe('défi inconnu ou déjà utilisé')
  })
})

describe('les refus à la création', () => {
  test('mauvaise origine, mauvais domaine, joueur non vérifié, autre algorithme', async () => {
    const essayer = async (t: Truquage, change: object = {}) => {
      const { challenge } = await defi('creer')
      return (await appeler('cle', { ...creation(nouvelleCle(), challenge, t), ...change })).corps.erreur
    }
    expect(await essayer({ origine: 'https://faux.fr' })).toMatch(/mauvaise origine/)
    expect(await essayer({ rpId: 'faux.fr' })).toMatch(/mauvais domaine/)
    expect(await essayer({ drapeaux: 0x01 })).toMatch(/UV absent/)
    expect(await essayer({}, { algorithme: -8 })).toMatch(/algorithme refusé/)
    expect((await appeler('etat')).corps.compte).toBeNull()
  })

  test('ajouter une clé sans être connecté, ou au Compte d’un autre', async () => {
    expect((await appeler('defi', { usage: 'ajouter' })).statut).toBe(401)
    await creerUnCompte(nouvelleCle())
    const { challenge } = await defi('ajouter')
    cookie = ''
    expect((await appeler('cle', creation(nouvelleCle(), challenge))).statut).toBe(401)
    await creerUnCompte(nouvelleCle())
    const autre = (await defi('ajouter')).challenge
    cookie = ''
    await creerUnCompte(nouvelleCle())
    expect((await appeler('cle', creation(nouvelleCle(), autre))).corps.erreur).toMatch(/autre Compte/)
  })
})

test('hors des aperçus, ou depuis un autre site, rien ne répond', async () => {
  expect((await appeler('etat', undefined, { env: {} })).statut).toBe(404)
  expect((await appeler('defi', { usage: 'creer' }, { origine: 'https://faux.fr' })).statut).toBe(403)
  expect(await traiterLePrototype(new Request(`${ORIGINE}/api/rang-du-jour`), {})).toBeNull()
})
