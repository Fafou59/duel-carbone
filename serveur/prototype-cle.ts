/**
 * PROTOTYPE JETABLE (branche prototype/cle-d-acces, jamais fusionnée).
 *
 * La question : une clé d'accès (passkey) peut-elle remplacer le Code par e-mail du Compte facultatif (ADR 0009), ou
 * seulement le compléter ? Ce fichier est le serveur du prototype ; l'écran est dans src/prototype-cle/.
 *
 * Il ne répond que si PROTOTYPE_CLE=oui (wrangler.jsonc, sur les aperçus seulement). Aucune adresse e-mail, aucun nom,
 * aucun secret. Ses tables commencent toutes par « prototype_ » et il les crée lui-même (pas de migration : la base des
 * aperçus est partagée). Pour tout effacer à la fin :
 *
 *   npx wrangler d1 execute duel-carbone-apercus --remote --command "DROP TABLE IF EXISTS prototype_defis; DROP TABLE IF EXISTS prototype_connexions; DROP TABLE IF EXISTS prototype_cles; DROP TABLE IF EXISTS prototype_comptes;"
 *
 * Les adresses :
 * - GET  /api/prototype-cle/etat         : cet appareil est-il connecté, et à quel Compte ?
 * - POST /api/prototype-cle/defi         : { usage } : tire un défi (usage : creer, ajouter, connecter) ;
 * - POST /api/prototype-cle/cle          : la nouvelle clé (crée le Compte, ou s'ajoute à celui de la Connexion) ;
 * - POST /api/prototype-cle/connexion    : le défi signé : ouvre une Connexion ;
 * - POST /api/prototype-cle/plus-un      : augmente le nombre du Compte ;
 * - POST /api/prototype-cle/deconnexion  : efface la Connexion de cet appareil.
 *
 * LE DÉFI, en deux phrases : le serveur tire un grand nombre au hasard et demande à la clé de le signer. Comme ce nombre
 * est neuf à chaque fois et ne sert qu'une fois, une signature copiée hier ne vaut plus rien aujourd'hui.
 */
import type { BaseD1 } from './base.ts'

export type EnvironnementDuPrototype = { BASE?: BaseD1; PROTOTYPE_CLE?: string }

const ADRESSE = '/api/prototype-cle'
/** Le temps de sortir son téléphone et de scanner le QR code, pas plus. */
const DUREE_DU_DEFI_MS = 5 * 60 * 1000
const JOURS_DE_CONNEXION = 30
const TAILLE_MAX = 20_000
/** L'aperçu est public : un garde-fou pour qu'un robot ne remplisse pas la base partagée. */
const COMPTES_MAX = 300
const CLES_MAX = 10

/** Les deux façons de signer acceptées : ES256 (presque tout le monde) et RS256 (Windows Hello). */
const ES256 = -7
const RS256 = -257

// --- Le cookie de Connexion (comme serveur/compte.ts de la PR 175, sous un autre nom) ---

const COOKIE = '__Host-prototype-connexion'
const ATTRIBUTS = 'Path=/; Secure; HttpOnly; SameSite=Strict'
const poserLeCookie = (jeton: string) => `${COOKIE}=${jeton}; Max-Age=${JOURS_DE_CONNEXION * 86_400}; ${ATTRIBUTS}`
const EFFACER_LE_COOKIE = `${COOKIE}=; Max-Age=0; ${ATTRIBUTS}`

function jetonDuCookie(requete: Request): string | null {
  for (const morceau of (requete.headers.get('Cookie') ?? '').split(';')) {
    const [nom, valeur = ''] = morceau.trim().split('=')
    if (nom === COOKIE && /^[A-Za-z0-9_-]{43}$/.test(valeur)) return valeur
  }
  return null
}

// --- Réponses ---

/** Un refus expliqué : sa phrase s'affiche telle quelle dans le journal de la page. */
class Refus extends Error {
  statut: number
  constructor(message: string, statut = 400) {
    super(message)
    this.statut = statut
  }
}

const json = (statut: number, corps: unknown, cookie?: string) => {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  if (cookie) headers.set('Set-Cookie', cookie)
  return new Response(JSON.stringify(corps), { status: statut, headers })
}

// --- Octets, textes et empreintes ---

type Octets = Uint8Array<ArrayBuffer>

const enBase64url = (octets: Uint8Array) =>
  btoa(String.fromCharCode(...octets)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

function depuisBase64url(texte: unknown, nom: string): Octets {
  if (typeof texte !== 'string' || !/^[A-Za-z0-9_-]+$/.test(texte)) throw new Refus(`envoi illisible (${nom})`)
  return Uint8Array.from(atob(texte.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
}

const auHasard = () => enBase64url(crypto.getRandomValues(new Uint8Array(32)))
const sha256 = async (octets: Octets): Promise<Octets> => new Uint8Array(await crypto.subtle.digest('SHA-256', octets))
const enUtf8 = (texte: string): Octets => Uint8Array.from(new TextEncoder().encode(texte))
const empreinte = async (texte: string) => enBase64url(await sha256(enUtf8(texte)))
const pareils = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((octet, i) => octet === b[i])

// --- La base ---

const TABLES = [
  'CREATE TABLE IF NOT EXISTS prototype_comptes (id TEXT PRIMARY KEY, nom TEXT NOT NULL, nombre INTEGER NOT NULL)',
  `CREATE TABLE IF NOT EXISTS prototype_cles (id TEXT PRIMARY KEY, compte TEXT NOT NULL, cle_publique TEXT NOT NULL,
    algorithme INTEGER NOT NULL, trousseau TEXT NOT NULL, transports TEXT NOT NULL,
    synchronisable INTEGER NOT NULL, synchronisee INTEGER NOT NULL, creee_le INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS prototype_connexions (empreinte TEXT PRIMARY KEY, compte TEXT NOT NULL, cle TEXT NOT NULL,
    expire_le INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS prototype_defis (defi TEXT PRIMARY KEY, usage TEXT NOT NULL, compte TEXT NOT NULL,
    nom TEXT NOT NULL, expire_le INTEGER NOT NULL)`,
]

type Compte = { id: string; nom: string; nombre: number }
type Cle = {
  id: string
  compte: string
  cle_publique: string
  algorithme: number
  trousseau: string
  transports: string
  synchronisable: number
  synchronisee: number
  creee_le: number
}
type Usage = 'creer' | 'ajouter' | 'connecter'
type Defi = { usage: Usage; compte: string; nom: string; expire_le: number }

/** Le Compte de cet appareil, si son cookie désigne une Connexion encore valable. */
async function connexionDe(requete: Request, base: BaseD1, maintenant: number) {
  const jeton = jetonDuCookie(requete)
  if (!jeton) return null
  const { results } = await base
    .prepare(
      `SELECT prototype_comptes.id, nom, nombre, cle FROM prototype_connexions
       JOIN prototype_comptes ON prototype_comptes.id = compte WHERE empreinte = ? AND expire_le > ?`,
    )
    .bind(await empreinte(jeton), maintenant)
    .all<Compte & { cle: string }>()
  return results[0] ?? null
}

async function exigerLaConnexion(requete: Request, base: BaseD1, maintenant: number) {
  const connexion = await connexionDe(requete, base, maintenant)
  if (!connexion) throw new Refus('tu n’es pas connecté', 401)
  return connexion
}

const clesDe = async (base: BaseD1, compte: string) =>
  (await base.prepare('SELECT * FROM prototype_cles WHERE compte = ? ORDER BY creee_le').bind(compte).all<Cle>()).results

/** Ce que l'écran affiche du Compte. `cleUtilisee` : la clé qui a ouvert cette Connexion. */
async function etatDuCompte(base: BaseD1, compte: Compte, cleUtilisee: string) {
  return {
    compte: {
      nom: compte.nom,
      nombre: compte.nombre,
      cles: (await clesDe(base, compte.id)).map((cle) => ({
        trousseau: cle.trousseau,
        algorithme: cle.algorithme === RS256 ? 'RS256' : 'ES256',
        synchronisable: cle.synchronisable === 1,
        synchronisee: cle.synchronisee === 1,
        creeeLe: cle.creee_le,
        utilisee: cle.id === cleUtilisee,
      })),
    },
  }
}

/** Ouvre une Connexion : un jeton au hasard dans le cookie, et seulement son empreinte dans la base. */
async function ouvrirUneConnexion(base: BaseD1, compte: Compte, cle: string, maintenant: number) {
  const jeton = auHasard()
  await base
    .prepare('INSERT INTO prototype_connexions (empreinte, compte, cle, expire_le) VALUES (?, ?, ?, ?)')
    .bind(await empreinte(jeton), compte.id, cle, maintenant + JOURS_DE_CONNEXION * 86_400_000)
    .all()
  return json(200, await etatDuCompte(base, compte, cle), poserLeCookie(jeton))
}

// --- Les vérifications : le cœur de la clé d'accès ---

/**
 * Ce que le navigateur dit de la demande (clientDataJSON) : le genre de demande, le défi et l'origine, c'est-à-dire
 * l'adresse du site affiché. C'est le navigateur qui l'écrit, pas la page : un faux site ne peut pas mentir sur son nom.
 * À la connexion, ce texte fait partie de ce qui est signé : impossible de le retoucher ensuite.
 */
async function verifierLaDemande(
  base: BaseD1,
  octets: Octets,
  { type, usages, origine, maintenant }: { type: string; usages: Usage[]; origine: string; maintenant: number },
): Promise<Defi> {
  let client: { type?: unknown; challenge?: unknown; origin?: unknown; crossOrigin?: unknown }
  try {
    client = JSON.parse(new TextDecoder().decode(octets)) as typeof client
  } catch {
    throw new Refus('envoi illisible (clientDataJSON)')
  }
  if (client?.type !== type) throw new Refus('mauvais genre de demande')

  // Le défi est effacé au moment même où on le lit (DELETE … RETURNING), avant toute autre vérification, même si la suite
  // échoue : il ne sert donc qu'une fois. Deux envois à la même seconde ne peuvent pas passer tous les deux.
  const { results } = await base
    .prepare('DELETE FROM prototype_defis WHERE defi = ? RETURNING usage, compte, nom, expire_le')
    .bind(String(client.challenge))
    .all<Defi>()
  const defi = results[0]
  if (!defi) throw new Refus('défi inconnu ou déjà utilisé')
  if (defi.expire_le <= maintenant) throw new Refus('défi périmé')
  if (!usages.includes(defi.usage)) throw new Refus('défi tiré pour un autre usage')

  if (client.origin !== origine || client.crossOrigin === true) {
    throw new Refus(`mauvaise origine : la demande vient de ${String(client.origin)}, pas de ${origine}`)
  }
  return defi
}

/**
 * Ce que dit l'appareil (authenticatorData). Les 32 premiers octets sont l'empreinte du domaine auquel la clé est
 * attachée (rpId) ; l'octet suivant est une rangée d'interrupteurs :
 * - UP : quelqu'un était là ; UV : il a prouvé que c'était lui (doigt, visage ou code de l'appareil) ;
 * - BE : la clé peut être copiée dans un trousseau ; BS : elle l'est déjà.
 */
async function verifierLAppareil(octets: Octets, rpId: string) {
  if (octets.length < 37) throw new Refus('envoi illisible (authenticatorData)')
  if (!pareils(octets.slice(0, 32), await sha256(enUtf8(rpId)))) {
    throw new Refus(`mauvais domaine : cette clé n’est pas attachée à ${rpId}`)
  }
  const drapeaux = octets[32]
  if (!(drapeaux & 0x01)) throw new Refus('personne devant l’appareil (UP absent)')
  if (!(drapeaux & 0x04)) throw new Refus('joueur non vérifié par l’appareil (UV absent)')
  const synchronisable = !!(drapeaux & 0x08)
  const synchronisee = !!(drapeaux & 0x10)
  if (synchronisee && !synchronisable) throw new Refus('indicateurs BE et BS incohérents')
  return { synchronisable, synchronisee, avecCle: !!(drapeaux & 0x40) }
}

const ALGORITHMES: Record<number, { name: string; hash: string; namedCurve?: string }> = {
  [ES256]: { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' },
  [RS256]: { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
}

const lireLaCle = (spki: Octets, algorithme: number) =>
  crypto.subtle.importKey('spki', spki, ALGORITHMES[algorithme], false, ['verify'])

/**
 * Une signature ES256 est faite de deux nombres. Les appareils les emballent au format DER (30 … 02 long r 02 long s) ;
 * la cryptographie du Worker attend les deux nombres à la suite, sur 32 octets chacun.
 */
function deballerLaSignature(der: Octets): Octets {
  const brute = new Uint8Array(64)
  let position = 2
  for (const fin of [32, 64]) {
    const longueur = der[position + 1]
    let nombre = der.slice(position + 2, position + 2 + longueur)
    if (der[position] !== 0x02 || nombre.length !== longueur) throw new Refus('signature illisible')
    while (nombre.length > 32 && nombre[0] === 0) nombre = nombre.slice(1)
    if (nombre.length > 32) throw new Refus('signature illisible')
    brute.set(nombre, fin - nombre.length)
    position += 2 + longueur
  }
  return brute
}

// --- Les adresses ---

/** « Duel Carbone, 9 décembre à 14:32 » : neutre, et assez précis pour s'y retrouver entre deux essais. */
const nomDuCompte = (maintenant: number) =>
  `Duel Carbone, ${new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(maintenant)}`

type Demande = { requete: Request; base: BaseD1; corps: Record<string, unknown>; origine: string; rpId: string; maintenant: number }

/** Tire un défi, le note, et renvoie au navigateur de quoi ouvrir sa fenêtre. */
async function tirerUnDefi({ requete, base, corps, rpId, maintenant }: Demande) {
  const usage = corps.usage as Usage
  if (!['creer', 'ajouter', 'connecter'].includes(usage)) throw new Refus('usage inconnu')

  let compte = { id: '', nom: '' }
  let dejaLa: Cle[] = []
  if (usage === 'creer') {
    const { results } = await base.prepare('SELECT COUNT(*) AS total FROM prototype_comptes').bind().all<{ total: number }>()
    if (results[0].total >= COMPTES_MAX) throw new Refus('trop de Comptes d’essai sur cet aperçu', 429)
    // Le numéro du Compte est tiré au hasard ; il ne dit rien du joueur.
    compte = { id: auHasard(), nom: nomDuCompte(maintenant) }
  }
  if (usage === 'ajouter') {
    compte = await exigerLaConnexion(requete, base, maintenant)
    dejaLa = await clesDe(base, compte.id)
    if (dejaLa.length >= CLES_MAX) throw new Refus('trop de clés sur ce Compte')
  }

  const defi = auHasard()
  await base.batch([
    base.prepare('DELETE FROM prototype_defis WHERE expire_le < ?').bind(maintenant),
    base
      .prepare('INSERT INTO prototype_defis (defi, usage, compte, nom, expire_le) VALUES (?, ?, ?, ?, ?)')
      .bind(defi, usage, compte.id, compte.nom, maintenant + DUREE_DU_DEFI_MS),
  ])
  const commun = { challenge: defi, timeout: DUREE_DU_DEFI_MS }

  // Se connecter : aucune liste de clés (« allowCredentials »). C'est le trousseau qui propose celles de ce site ; le
  // joueur ne tape donc rien, et le serveur ne révèle rien.
  if (usage === 'connecter') return json(200, { ...commun, rpId, userVerification: 'required' })

  return json(200, {
    ...commun,
    rp: { id: rpId, name: 'Duel Carbone (prototype)' },
    user: { id: compte.id, name: compte.nom, displayName: compte.nom },
    pubKeyCredParams: [ES256, RS256].map((alg) => ({ type: 'public-key', alg })),
    // « residentKey » : la clé se range avec le nom du Compte, pour être retrouvée sans identifiant.
    authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
    attestation: 'none',
    // Un trousseau qui a déjà une clé de ce Compte refuse d'en faire une autre : la deuxième va donc vraiment ailleurs.
    excludeCredentials: dejaLa.map(({ id, transports }) => ({ type: 'public-key', id, transports: JSON.parse(transports) as unknown })),
    extensions: { credProps: true },
  })
}

/** Range la moitié publique d'une nouvelle clé : le Compte naît avec elle, ou en reçoit une de plus. */
async function rangerLaCle({ requete, base, corps, origine, rpId, maintenant }: Demande) {
  const defi = await verifierLaDemande(base, depuisBase64url(corps.clientDataJSON, 'clientDataJSON'), {
    type: 'webauthn.create',
    usages: ['creer', 'ajouter'],
    origine,
    maintenant,
  })
  // Ajouter une clé donne accès au Compte : il faut y être encore connecté, et que le défi ait été tiré pour lui.
  if (defi.usage === 'ajouter' && (await exigerLaConnexion(requete, base, maintenant)).id !== defi.compte) {
    throw new Refus('défi tiré pour un autre Compte')
  }

  const appareil = depuisBase64url(corps.authenticatorData, 'authenticatorData')
  const { synchronisable, synchronisee, avecCle } = await verifierLAppareil(appareil, rpId)
  // Après les 37 premiers octets : le modèle du trousseau (16 octets), la longueur du numéro de la clé, puis ce numéro.
  const id = depuisBase64url(corps.id, 'id')
  const longueur = (appareil[53] << 8) | appareil[54]
  if (!avecCle || !pareils(appareil.slice(55, 55 + longueur), id)) throw new Refus('numéro de clé incohérent')
  const trousseau = [...appareil.slice(37, 53)].map((o) => o.toString(16).padStart(2, '0')).join('')

  const algorithme = Number(corps.algorithme)
  if (!(algorithme in ALGORITHMES)) throw new Refus('algorithme refusé : seuls ES256 et RS256 sont acceptés')
  const clePublique = depuisBase64url(corps.clePublique, 'clePublique')
  await lireLaCle(clePublique, algorithme).catch(() => {
    throw new Refus('clé publique illisible')
  })
  const transports = Array.isArray(corps.transports) ? corps.transports.filter((t) => typeof t === 'string').slice(0, 8) : []

  const compte: Compte = { id: defi.compte, nom: defi.nom, nombre: 0 }
  // « ON CONFLICT DO NOTHING RETURNING » : rien ne revient si cette clé était déjà connue.
  const { results } = await base
    .prepare(
      `INSERT INTO prototype_cles (id, compte, cle_publique, algorithme, trousseau, transports, synchronisable, synchronisee, creee_le)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING id`,
    )
    .bind(enBase64url(id), compte.id, enBase64url(clePublique), algorithme, trousseau, JSON.stringify(transports), +synchronisable, +synchronisee, maintenant)
    .all()
  if (results.length === 0) throw new Refus('cette clé est déjà enregistrée', 409)

  if (defi.usage === 'ajouter') {
    const connexion = await exigerLaConnexion(requete, base, maintenant)
    return json(200, await etatDuCompte(base, connexion, connexion.cle))
  }
  await base.prepare('INSERT INTO prototype_comptes (id, nom, nombre) VALUES (?, ?, 0)').bind(compte.id, compte.nom).all()
  return ouvrirUneConnexion(base, compte, enBase64url(id), maintenant)
}

/** Vérifie le défi signé avec la clé publique gardée, puis ouvre une Connexion. */
async function connecter({ base, corps, origine, rpId, maintenant }: Demande) {
  const client = depuisBase64url(corps.clientDataJSON, 'clientDataJSON')
  await verifierLaDemande(base, client, { type: 'webauthn.get', usages: ['connecter'], origine, maintenant })

  const id = enBase64url(depuisBase64url(corps.id, 'id'))
  const { results: cles } = await base.prepare('SELECT * FROM prototype_cles WHERE id = ?').bind(id).all<Cle>()
  const cle = cles[0]
  if (!cle) throw new Refus('clé inconnue du serveur (son Compte d’essai a été effacé, ou elle n’a pas fini d’être créée)', 404)

  const appareil = depuisBase64url(corps.authenticatorData, 'authenticatorData')
  const { synchronisable, synchronisee } = await verifierLAppareil(appareil, rpId)

  // Ce qui est signé : ce que dit l'appareil, suivi de l'empreinte de ce que dit le navigateur (donc du défi).
  const signe = new Uint8Array([...appareil, ...(await sha256(client))])
  const signature = depuisBase64url(corps.signature, 'signature')
  const juste = await crypto.subtle.verify(
    ALGORITHMES[cle.algorithme],
    await lireLaCle(depuisBase64url(cle.cle_publique, 'clePublique'), cle.algorithme),
    cle.algorithme === ES256 ? deballerLaSignature(signature) : signature,
    signe,
  )
  if (!juste) throw new Refus('signature fausse')
  if (corps.compte !== cle.compte) throw new Refus('cette clé désigne un autre Compte')

  // Une clé peut être copiée dans un trousseau après coup : on note son dernier état connu.
  const [, { results }] = await base.batch<unknown>([
    base.prepare('UPDATE prototype_cles SET synchronisable = ?, synchronisee = ? WHERE id = ?').bind(+synchronisable, +synchronisee, id),
    base.prepare('SELECT id, nom, nombre FROM prototype_comptes WHERE id = ?').bind(cle.compte),
  ])
  if (results.length === 0) throw new Refus('Compte introuvable', 404)
  return ouvrirUneConnexion(base, results[0] as Compte, id, maintenant)
}

async function plusUn({ requete, base, maintenant }: Demande) {
  const { id, cle } = await exigerLaConnexion(requete, base, maintenant)
  const { results } = await base
    .prepare('UPDATE prototype_comptes SET nombre = nombre + 1 WHERE id = ? RETURNING id, nom, nombre')
    .bind(id)
    .all<Compte>()
  return json(200, await etatDuCompte(base, results[0], cle))
}

async function deconnecter({ requete, base }: Demande) {
  const jeton = jetonDuCookie(requete)
  if (jeton) await base.prepare('DELETE FROM prototype_connexions WHERE empreinte = ?').bind(await empreinte(jeton)).all()
  return json(200, { compte: null }, EFFACER_LE_COOKIE)
}

const ACTIONS: Record<string, (demande: Demande) => Promise<Response>> = {
  '/defi': tirerUnDefi,
  '/cle': rangerLaCle,
  '/connexion': connecter,
  '/plus-un': plusUn,
  '/deconnexion': deconnecter,
}

/** Répond aux adresses du prototype, ou rend null pour toutes les autres. */
export async function traiterLePrototype(requete: Request, env: EnvironnementDuPrototype, maintenant = Date.now()): Promise<Response | null> {
  const adresse = new URL(requete.url)
  if (!adresse.pathname.startsWith(`${ADRESSE}/`)) return null
  if (env.PROTOTYPE_CLE !== 'oui' || !env.BASE) return json(404, { erreur: 'le prototype ne répond que sur les aperçus' })
  const { BASE: base } = env
  const chemin = adresse.pathname.slice(ADRESSE.length)

  try {
    await base.batch(TABLES.map((sql) => base.prepare(sql)))
    if (requete.method === 'GET' && chemin === '/etat') {
      const connexion = await connexionDe(requete, base, maintenant)
      return json(200, connexion ? await etatDuCompte(base, connexion, connexion.cle) : { compte: null })
    }
    const action = requete.method === 'POST' ? ACTIONS[chemin] : undefined
    if (!action) return json(404, { erreur: 'adresse inconnue' })
    // Seules nos pages peuvent appeler : le navigateur écrit lui-même l'en-tête Origin.
    if (requete.headers.get('Origin') !== adresse.origin) throw new Refus('appel venu d’un autre site', 403)

    const texte = await requete.text()
    if (texte.length > TAILLE_MAX) throw new Refus('envoi trop long', 413)
    let corps: unknown
    try {
      corps = JSON.parse(texte)
    } catch {
      throw new Refus('JSON illisible')
    }
    if (typeof corps !== 'object' || corps === null) throw new Refus('JSON illisible')
    // Le domaine de la clé (rpId) est le nom d'hôte de l'aperçu : la clé ne marchera que là.
    return await action({ requete, base, corps: corps as Record<string, unknown>, origine: adresse.origin, rpId: adresse.hostname, maintenant })
  } catch (panne) {
    if (panne instanceof Refus) return json(panne.statut, { erreur: panne.message })
    console.error('Prototype clé d’accès :', panne)
    return json(500, { erreur: 'panne du serveur' })
  }
}
