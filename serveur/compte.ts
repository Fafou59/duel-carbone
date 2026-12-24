/**
 * Le Compte facultatif, côté serveur (ADR 0009, issue 163) : demander un Code de connexion, se connecter, rester
 * connecté un an glissant, déposer et reprendre sa Progression (le détail est dans progression.ts), se déconnecter.
 *
 * Les adresses, appelées par le jeu (src/navigateur/compte.ts) :
 * - GET  /api/compte                  : le Compte est-il ouvert, cet appareil est-il connecté ? (et la clé de site
 *                                       de Turnstile). Une visite connectée repousse l'échéance d'un an ;
 * - POST /api/compte/code             : { adresse, jeton } : demande un Code (jeton : la preuve de Turnstile) ;
 * - POST /api/compte/connexion        : { adresse, code } : un Code juste ouvre une Connexion (et crée le Compte) ;
 * - POST /api/compte/progression      : { progression, repere } : dépose la Progression de l'appareil et rend celle du
 *                                       Compte, réunies ;
 * - POST /api/compte/deconnexion      : efface la Connexion de cet appareil ;
 * - POST /api/compte/autres-appareils : « Déconnecter mes autres appareils » ;
 * - POST /api/compte/suppression      : supprime le Compte, tout de suite et en entier (lot 4) ;
 * - POST /api/compte/adresse/code     : { adresse, jeton } : demande un Code à la nouvelle adresse (changer d'adresse) ;
 * - POST /api/compte/adresse          : { adresse, code } : le Code juste relie la nouvelle adresse au Compte ;
 * - POST /api/compte/essai/inactivite : sur les aperçus seulement, essaie l'avis et la suppression des Comptes inactifs.
 *
 * L'interrupteur : sans COMPTE_OUVERT=oui (wrangler.jsonc, en production comme sur les aperçus), toutes ces
 * adresses répondent 404, et le jeu n'affiche pas l'entrée « Retrouver ma progression ».
 *
 * Les choix de sécurité, expliqués dans le cours apprentissage/comptes (leçons 1, 2 et 5) :
 * - le Code et le jeton de Connexion sont tirés au vrai hasard (crypto.getRandomValues), et la base n'en garde que
 *   l'empreinte : si elle fuyait, on n'y trouverait aucun ticket utilisable ;
 * - la demande de Code répond toujours la même chose, que l'adresse ait un Compte ou non (on ne regarde même pas), et
 *   l'e-mail part après la réponse (ctx.waitUntil) : ni la phrase ni le temps de réponse ne trahissent qui joue ;
 * - 5 Codes par jour et par adresse, 250 envois par jour pour tout le jeu, comptés exactement dans la base ; aucune
 *   limite par adresse IP (une salle entière partage la même) ;
 * - Turnstile écarte les robots, sur la seule demande de Code ;
 * - le cookie de Connexion est « __Host- », HttpOnly, Secure, SameSite=Strict ;
 * - aucune adresse e-mail, aucun Code, aucun jeton n'est écrit dans les journaux du Worker.
 */
import {
  COMPTE,
  estUneAdresse,
  lireCode,
  normaliserAdresse,
  OBJET_DE_L_AVIS_D_INACTIVITE,
  OBJET_DE_L_AVIS_DE_CHANGEMENT,
  OBJET_DE_L_EMAIL,
  OBJET_DU_CHANGEMENT,
  texteDeLAvisDeChangement,
  texteDeLAvisDInactivite,
  texteDeLEmail,
  texteDuChangement,
} from '../src/domaine/compte.ts'
import { decalerJour, jourDeParis } from '../src/domaine/jour.ts'
import type { BaseD1 } from './base.ts'
import { deposer, EFFACER_LES_REPONSES_PASSEES, TAILLE_MAX_DU_DEPOT } from './progression.ts'

/** Le strict nécessaire du binding « send_email » de Cloudflare (envoi structuré), remplacé dans les tests. */
export type EnvoiDEmail = {
  send: (message: { from: { email: string; name: string }; to: string; subject: string; text: string }) => Promise<unknown>
}

/** Ce que Cloudflare passe au Worker pour le Compte (wrangler.jsonc, secrets). */
export type EnvironnementDuCompte = {
  BASE?: BaseD1
  /** « oui » ouvre le Compte (wrangler.jsonc : previews.vars seulement, pour l'instant). */
  COMPTE_OUVERT?: string
  /** « essai » sur les aperçus : le Code ne part qu'aux adresses de COMPTE_ADRESSES_ESSAI. */
  COMPTE_ENVOIS?: string
  /** Secret d'aperçu : les adresses d'essai, séparées par des virgules. Jamais dans le dépôt. */
  COMPTE_ADRESSES_ESSAI?: string
  /** Secret : l'adresse de Fabien, pour les alertes du plafond. Jamais dans le dépôt (il est public). */
  COMPTE_ADRESSE_ALERTES?: string
  /** La clé de site de Turnstile : publique, elle est dans wrangler.jsonc (clé d'essai dans .dev.vars). */
  TURNSTILE_CLE_DE_SITE?: string
  /** Secret : la clé secrète de Turnstile, qui vérifie les jetons. */
  TURNSTILE_CLE_SECRETE?: string
  /** Secret : la clé d'API de Scaleway, qui envoie l'e-mail du Code. Elle n'a qu'un droit : envoyer des e-mails. */
  SCALEWAY_CLE_SECRETE?: string
  /** Le binding « send_email » de Cloudflare : les alertes à Fabien. */
  ALERTES?: EnvoiDEmail
}

/** Ce que Cloudflare passe en 3e argument : waitUntil garde le Worker en vie après la réponse (l'envoi de l'e-mail). */
export type Contexte = { waitUntil: (promesse: Promise<unknown>) => void }

/** La façon d'appeler Turnstile et Scaleway : fetch, sauf dans les tests. */
export type Transport = (requete: Request) => Promise<Response>

export const ADRESSE_DU_COMPTE = '/api/compte'

/** L'expéditeur de l'e-mail du Code, et celui des alertes : deux adresses de duelcarbone.fr, signées par DKIM. */
export const EXPEDITEUR = { email: 'connexion@duelcarbone.fr', name: 'Duel Carbone' }
export const EXPEDITEUR_DES_ALERTES = { email: 'alertes@duelcarbone.fr', name: 'Duel Carbone' }

/**
 * L'envoi d'e-mails de Scaleway (« Transactional Email », à Paris). Le projet est un identifiant, pas un secret : il
 * figure déjà dans le DNS public de duelcarbone.fr, dans le nom de la clé DKIM.
 */
const SCALEWAY = 'https://api.scaleway.com/transactional-email/v1alpha1/regions/fr-par/emails'
const PROJET_SCALEWAY = '648cb806-fdc6-4a94-86f2-f6948f24c16b'
const TURNSTILE = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/**
 * Le cookie de Connexion. Le préfixe « __Host- » oblige le navigateur à refuser ce cookie s'il n'est pas Secure,
 * posé pour tout le site (Path=/) et sans Domain : il ne peut donc ni venir d'un sous-domaine, ni être partagé avec
 * un autre site, ni être écrasé par une page en http.
 */
export const NOM_DU_COOKIE = '__Host-connexion'
const SECONDES_DE_CONNEXION = COMPTE.joursDeConnexion * 24 * 60 * 60
const ATTRIBUTS = 'Path=/; Secure; HttpOnly; SameSite=Strict'
// HttpOnly : le JavaScript de la page ne peut pas le lire (un script piégé ne peut pas le voler).
// Secure : il ne voyage qu'en https. SameSite=Strict : un autre site ne peut pas s'en servir à la place du joueur.
const poserLeCookie = (jeton: string) => `${NOM_DU_COOKIE}=${jeton}; Max-Age=${SECONDES_DE_CONNEXION}; ${ATTRIBUTS}`
const EFFACER_LE_COOKIE = `${NOM_DU_COOKIE}=; Max-Age=0; ${ATTRIBUTS}`

const TAILLE_MAX = 4000
/** Un jeton de Turnstile fait au plus 2 048 caractères (documentation de Cloudflare). */
const LONGUEUR_MAX_DU_JETON = 2048

const json = (statut: number, corps: unknown, cookie?: string) => {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  if (cookie) headers.set('Set-Cookie', cookie)
  return new Response(JSON.stringify(corps), { status: statut, headers })
}

const erreur = (statut: number, message: string, cookie?: string) => json(statut, { erreur: message }, cookie)

// --- Le hasard et les empreintes ---

const enHexadecimal = (octets: Uint8Array) => [...octets].map((o) => o.toString(16).padStart(2, '0')).join('')

/** L'empreinte SHA-256 d'un texte, en hexadécimal : une moulinette à sens unique (du texte à l'empreinte, jamais l'inverse). */
export async function empreinte(texte: string): Promise<string> {
  return enHexadecimal(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte))))
}

/**
 * Compare deux empreintes en un temps qui ne dépend pas de l'endroit où elles diffèrent. Une comparaison ordinaire
 * s'arrête au premier caractère différent : en chronométrant les réponses, on pourrait deviner le début de l'empreinte.
 */
export function egalesATempsConstant(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let difference = 0
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return difference === 0
}

/**
 * Un Code de 6 chiffres au vrai hasard, sans biais. On tire un nombre de 32 bits ; le reste de sa division par un
 * million donnerait un peu plus souvent les petits Codes, car 2³² n'est pas un multiple d'un million. On rejette donc
 * les tirages de la dernière tranche incomplète (moins d'une chance sur mille) et on retire.
 */
export function tirerUnCode(hasard: (octets: Uint32Array<ArrayBuffer>) => unknown = (o) => crypto.getRandomValues(o)): string {
  const possibles = 10 ** COMPTE.chiffresDuCode
  const limite = Math.floor(2 ** 32 / possibles) * possibles
  const octets = new Uint32Array(1)
  for (;;) {
    hasard(octets)
    const [tirage] = octets
    if (tirage < limite) return String(tirage % possibles).padStart(COMPTE.chiffresDuCode, '0')
  }
}

/** 32 octets de vrai hasard en base64url (43 caractères) : le jeton de Connexion, comme celui de la Séance. */
export function tirerUnJeton(): string {
  const octets = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...octets)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Le jeton du cookie de Connexion envoyé par le navigateur, ou null. */
export function jetonDuCookie(requete: Request): string | null {
  for (const morceau of (requete.headers.get('Cookie') ?? '').split(';')) {
    const [nom, ...valeur] = morceau.trim().split('=')
    if (nom === NOM_DU_COOKIE) {
      const jeton = valeur.join('=')
      return /^[A-Za-z0-9_-]{43}$/.test(jeton) ? jeton : null
    }
  }
  return null
}

// --- Les requêtes SQL ---

// Une ligne par jour et par adresse, plus la ligne « * » de tout le jeu. « … DO UPDATE … WHERE envois < ? » : la
// ligne n'est augmentée que sous la limite, d'un seul coup, dans la base. Deux demandes à la même seconde ne peuvent
// donc pas dépasser la limite ensemble. « RETURNING » rend le nouveau total, ou rien si la limite était atteinte.
const RESERVER = `INSERT INTO envois_de_codes (jour, cle, envois) VALUES (?, ?, 1)
  ON CONFLICT (jour, cle) DO UPDATE SET envois = envois + 1 WHERE envois < ? RETURNING envois`
const RENDRE = 'UPDATE envois_de_codes SET envois = envois - 1 WHERE jour = ? AND cle = ? AND envois > 0'
const TOUT_LE_JEU = '*'

// Un seul Code actif par adresse : le nouveau remplace l'ancien, et remet les essais à zéro. `pour_le_compte` : le
// Compte qui veut prendre cette adresse (changer d'adresse), ou NULL pour un Code de connexion ordinaire.
const RANGER_LE_CODE = `INSERT INTO codes_de_connexion (adresse, sel, empreinte, expire_le, essais, pour_le_compte) VALUES (?, ?, ?, ?, 0, ?)
  ON CONFLICT (adresse) DO UPDATE SET sel = excluded.sel, empreinte = excluded.empreinte,
    expire_le = excluded.expire_le, essais = 0, pour_le_compte = excluded.pour_le_compte`
// Un essai est compté avant d'être vérifié, et seulement si le Code est encore valable : 5 essais, pas un de plus.
// Un Code de changement d'adresse ne sert pas à se connecter : il ne créerait pas de Compte en douce.
const ESSAYER_LE_CODE = `UPDATE codes_de_connexion SET essais = essais + 1
  WHERE adresse = ? AND essais < ? AND expire_le > ? AND pour_le_compte IS NULL RETURNING sel, empreinte`
// Et un Code de connexion ne sert pas à changer d'adresse : seulement celui demandé par ce Compte-là.
const ESSAYER_LE_CHANGEMENT = `UPDATE codes_de_connexion SET essais = essais + 1
  WHERE adresse = ? AND essais < ? AND expire_le > ? AND pour_le_compte = ? RETURNING sel, empreinte`
const EFFACER_LE_CODE = 'DELETE FROM codes_de_connexion WHERE adresse = ?'
// Le Compte naît au premier Code juste : « DO NOTHING RETURNING » ne rend une ligne que s'il vient d'être créé.
const CREER_LE_COMPTE = `INSERT INTO comptes (adresse, cree_le, derniere_connexion) VALUES (?, ?, ?)
  ON CONFLICT (adresse) DO NOTHING RETURNING numero`
// Une Connexion, comme une visite, efface l'avis d'inactivité : le joueur est revenu, le compte à rebours repart de zéro.
const NOTER_LA_CONNEXION = 'UPDATE comptes SET derniere_connexion = ?, avis_d_inactivite = NULL WHERE adresse = ? RETURNING numero'
const OUVRIR_LA_CONNEXION = 'INSERT INTO connexions (empreinte, compte, derniere_visite) VALUES (?, ?, ?)'
// Une Connexion n'est valable qu'un an après la dernière visite (le cookie aussi, mais on ne s'y fie pas).
const LIRE_LA_CONNEXION = `SELECT connexions.compte AS compte, comptes.adresse AS adresse FROM connexions
  JOIN comptes ON comptes.numero = connexions.compte WHERE connexions.empreinte = ? AND connexions.derniere_visite >= ?`
const NOTER_LA_VISITE = 'UPDATE connexions SET derniere_visite = ? WHERE empreinte = ? AND derniere_visite <> ?'
const NOTER_LA_VISITE_DU_COMPTE =
  'UPDATE comptes SET derniere_connexion = ?, avis_d_inactivite = NULL WHERE numero = ? AND derniere_connexion <> ?'
const FERMER_LA_CONNEXION = 'DELETE FROM connexions WHERE empreinte = ?'
const FERMER_LES_AUTRES = 'DELETE FROM connexions WHERE compte = ? AND empreinte <> ? RETURNING compte'
const NOTER_L_ALERTE = 'INSERT INTO alertes_d_envois (jour, seuil) VALUES (?, ?) ON CONFLICT DO NOTHING RETURNING seuil'
// Changer d'adresse : seulement si la nouvelle n'a pas déjà de Compte (la colonne est UNIQUE : deux changements vers
// la même adresse à la même seconde ne peuvent pas réussir tous les deux, le second échoue dans la base).
const ADRESSE_PRISE = 'SELECT numero FROM comptes WHERE adresse = ?'
const CHANGER_D_ADRESSE = 'UPDATE comptes SET adresse = ? WHERE numero = ? RETURNING numero'

/**
 * Supprimer un Compte : tout ce qui le concerne, dans un seul lot (D1 le passe en entier ou pas du tout). Dans
 * l'ordre : les compteurs d'envois de son adresse, ses Codes (y compris celui d'un changement d'adresse en attente), sa
 * Progression, les Connexions de tous ses appareils, puis le Compte. Le compteur d'une adresse qu'il voulait prendre
 * sans l'avoir confirmée par le Code n'est pas à lui : il reste, et le ménage du matin l'efface (nettoyerLesComptes).
 * Les tables du Rang du jour et du Taux d'erreur ne savent rien du Compte (ADR 0005) : il n'y a rien à y chercher.
 */
const effacerLeCompte = (base: BaseD1, numero: number, adresse: string) => [
  base.prepare('DELETE FROM envois_de_codes WHERE cle = ?').bind(adresse),
  base.prepare('DELETE FROM codes_de_connexion WHERE adresse = ? OR pour_le_compte = ?').bind(adresse, numero),
  base.prepare('DELETE FROM progressions WHERE compte = ?').bind(numero),
  base.prepare('DELETE FROM connexions WHERE compte = ?').bind(numero),
  base.prepare('DELETE FROM comptes WHERE numero = ?').bind(numero),
]

// --- Turnstile, Scaleway et les alertes ---

/** Les clés secrètes d'essai de Turnstile commencent ainsi ; elles répondent toujours « example.com » comme nom d'hôte. */
const estUneCleDEssai = (secret: string) => /^[123]x0{20,}/.test(secret)

/**
 * Vérifie auprès de Cloudflare le jeton que Turnstile a remis au navigateur. Le widget seul ne protège rien : un robot
 * peut appeler l'adresse sans lui. C'est cette vérification, côté serveur, qui compte. Le nom d'hôte rendu par
 * Cloudflare doit être celui du site qui demande : un jeton résolu ailleurs (sur un autre site qui aurait copié notre
 * clé de site) est refusé. On n'envoie pas l'adresse IP du joueur (facultative).
 *
 * Rend null si le jeton est bon, sinon la raison du refus (codes d'erreur de Cloudflare, noms de site).
 */
export async function verifierTurnstile(jeton: string, secret: string, hote: string, transport: Transport): Promise<string | null> {
  try {
    const reponse = await transport(
      new Request(TURNSTILE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret, response: jeton }),
      }),
    )
    const verdict = (await reponse.json()) as { success?: unknown; hostname?: unknown; 'error-codes'?: unknown }
    const hoteAttendu = estUneCleDEssai(secret) ? 'example.com' : hote
    if (verdict.success === true && verdict.hostname === hoteAttendu) return null
    // La raison du refus, pour pouvoir la comprendre : les codes d'erreur de Cloudflare (« invalid-input-secret »,
    // « timeout-or-duplicate »…) et les noms de site. Ni le jeton, ni le secret, ni rien sur la personne.
    const erreurs = Array.isArray(verdict['error-codes']) ? verdict['error-codes'].filter((e) => typeof e === 'string').join(', ') : ''
    const recu = typeof verdict.hostname === 'string' ? verdict.hostname : '?'
    const raison =
      `${verdict.success === true ? 'jeton valable' : 'jeton refusé'} ; ` +
      `erreurs : ${erreurs || 'aucune'} ; site attendu ${hoteAttendu}, reçu ${recu}`
    console.warn(`Compte : Turnstile refuse la vérification (${raison}).`)
    return raison
  } catch {
    // Cloudflare injoignable : pas de Code pour l'instant ; le jeu, lui, se joue normalement.
    console.warn('Compte : Turnstile ne répond pas.')
    return 'Turnstile ne répond pas'
  }
}

/**
 * Ce qu'on garde d'un refus de Scaleway : son type (« permissions_denied », « invalid_arguments »…), puis le champ ou
 * le droit en cause. Pas ses phrases (« message », « help_message ») : elles pourraient citer l'adresse du joueur.
 */
function raisonDeScaleway(corps: unknown): string {
  const { type, details } = (corps ?? {}) as { type?: unknown; details?: unknown }
  const precisions = (Array.isArray(details) ? details : []).flatMap((d: Record<string, unknown> | null) =>
    [d?.argument_name, d?.reason, d?.resource, d?.action].filter((v) => typeof v === 'string'),
  )
  return [typeof type === 'string' ? type : '?', ...precisions].join(' ')
}

/** Un mail à envoyer : son objet et son texte. */
type Mail = { objet: string; texte: string }

/**
 * Envoie un mail par l'API de Scaleway, en texte seul (« text », sans « html ») : sans HTML, pas d'image, donc pas de
 * pixel de suivi. Scaleway n'en ajoute pas, contrairement à Brevo, qui transformait nos e-mails en HTML pour y glisser
 * le sien. Rend null si Scaleway l'a accepté, sinon la raison du refus, qui va aussi dans les journaux : jamais
 * l'adresse ni le contenu (un Code, par exemple).
 */
export async function envoyerUnMail(adresse: string, { objet, texte }: Mail, cleApi: string, transport: Transport): Promise<string | null> {
  try {
    const reponse = await transport(
      new Request(SCALEWAY, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Auth-Token': cleApi },
        body: JSON.stringify({ project_id: PROJET_SCALEWAY, from: EXPEDITEUR, to: [{ email: adresse }], subject: objet, text: texte }),
      }),
    )
    if (reponse.ok) {
      await reponse.body?.cancel()
      return null
    }
    const raison = `${reponse.status}, ${raisonDeScaleway(await reponse.json().catch(() => null))}`
    console.error(`Compte : Scaleway refuse l'envoi d'un mail (${raison}).`)
    return raison
  } catch {
    console.error('Compte : Scaleway injoignable, mail non envoyé.')
    return 'Scaleway injoignable'
  }
}

/** Le mail du Code de connexion. */
export const envoyerLeCode = (adresse: string, code: string, cleApi: string, transport: Transport) =>
  envoyerUnMail(adresse, { objet: OBJET_DE_L_EMAIL, texte: texteDeLEmail(code) }, cleApi, transport)

/**
 * Sur un aperçu (COMPTE_ENVOIS « essai »), les mails ne partent qu'aux adresses d'essai : les aperçus partagent les
 * envois (et la facture) de la production. Rend la raison pour laquelle ce mail ne doit pas partir, ou null.
 */
function horsDeLEssai(env: EnvironnementDuCompte, adresse: string): string | null {
  if (env.COMPTE_ENVOIS !== 'essai') return null
  const essais = adressesDEssai(env)
  return essais.has(adresse) ? null : `adresse absente de la liste d'essai de cet aperçu (adresses dans la liste : ${essais.size})`
}

/** Les adresses d'essai des aperçus (secret COMPTE_ADRESSES_ESSAI), normalisées. */
const adressesDEssai = (env: EnvironnementDuCompte) =>
  new Set((env.COMPTE_ADRESSES_ESSAI ?? '').split(',').map(normaliserAdresse).filter(Boolean))

/**
 * Prévient Fabien quand la journée atteint 200, puis 250 envois : une fois chacun par jour (la table
 * alertes_d_envois s'en souvient). Par le binding « send_email » de Cloudflare, gratuit vers son adresse vérifiée.
 */
async function alerterSiBesoin(env: EnvironnementDuCompte, base: BaseD1, jour: string, envois: number): Promise<void> {
  const { ALERTES: alertes, COMPTE_ADRESSE_ALERTES: destinataire } = env
  for (const seuil of COMPTE.seuilsDAlerte) {
    if (envois < seuil) continue
    const { results } = await base.prepare(NOTER_L_ALERTE).bind(jour, seuil).all()
    if (results.length === 0) continue // déjà envoyée aujourd'hui
    if (!alertes || !destinataire) {
      console.error(`Compte : ${seuil} Codes envoyés aujourd'hui, mais l'alerte n'est pas réglée (ALERTES ou COMPTE_ADRESSE_ALERTES).`)
      continue
    }
    const plafond = seuil >= COMPTE.envoisParJour
    try {
      await alertes.send({
        from: EXPEDITEUR_DES_ALERTES,
        to: destinataire,
        subject: `Duel Carbone : ${seuil} codes de connexion envoyés aujourd'hui`,
        text: [
          `${seuil} e-mails de Code de connexion sont partis aujourd'hui (${jour}, heure de Paris).`,
          plafond
            ? `C'est le plafond : plus aucun Code ne part avant minuit. Les joueurs lisent « Trop de demandes aujourd'hui ».`
            : `Le plafond est à ${COMPTE.envoisParJour} (Scaleway offre 300 e-mails par mois, puis facture 0,25 € HT les 1 000).`,
          '',
          "Un pic soudain peut venir d'un robot : regarder les journaux du Worker et les statistiques de Turnstile.",
        ].join('\n'),
      })
      console.log(`Compte : alerte des ${seuil} envois envoyée.`)
    } catch (panne) {
      console.error(`Compte : l'alerte des ${seuil} envois n'est pas partie.`, panne)
    }
  }
}

// --- Les adresses ---

async function lireJson(requete: Request, tailleMax = TAILLE_MAX): Promise<Record<string, unknown> | null> {
  // La taille annoncée d'abord : inutile de lire un envoi démesuré. Puis la vraie, car l'annonce peut manquer ou mentir.
  if (Number(requete.headers.get('Content-Length') ?? 0) > tailleMax * 4) return null
  const texte = await requete.text()
  if (texte.length > tailleMax) return null
  try {
    const brut: unknown = JSON.parse(texte)
    return typeof brut === 'object' && brut !== null ? (brut as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** La Connexion de cet appareil, si son cookie en désigne une encore valable : le Compte, et l'empreinte du jeton. */
async function connexionDe(requete: Request, base: BaseD1, jour: string) {
  const jeton = jetonDuCookie(requete)
  if (!jeton) return null
  const cle = await empreinte(jeton)
  const { results } = await base
    .prepare(LIRE_LA_CONNEXION)
    .bind(cle, decalerJour(jour, -COMPTE.joursDeConnexion))
    .all<{ compte: number; adresse: string }>()
  return results.length > 0 ? { ...results[0], jeton, cle } : null
}

/** La réponse, toujours la même, à une demande de Code acceptée (qu'un e-mail parte ou non). */
const REPONSE_A_LA_DEMANDE = { envoye: true }

/**
 * Pour qui part le Code : null pour un Code de connexion ; pour un changement d'adresse, le Compte qui le demande et
 * son adresse actuelle.
 */
type PourLeCompte = { compte: number; adresse: string } | null

/**
 * POST /api/compte/code : la demande d'un Code de connexion. POST /api/compte/adresse/code : celle d'un Code envoyé à
 * la nouvelle adresse d'un Compte (changer d'adresse). Les mêmes protections pour les deux : Turnstile, 5 Codes par
 * jour et par adresse, 250 envois par jour pour tout le jeu, et toujours la même réponse.
 */
async function demanderUnCode(
  requete: Request,
  env: EnvironnementDuCompte,
  base: BaseD1,
  ctx: Contexte | undefined,
  maintenant: Date,
  transport: Transport,
  pour: PourLeCompte = null,
): Promise<Response> {
  const { TURNSTILE_CLE_SECRETE: secret, SCALEWAY_CLE_SECRETE: cleApi } = env
  if (!secret || !cleApi) return erreur(503, 'compte indisponible')
  const corps = await lireJson(requete)
  if (!corps) return erreur(400, 'JSON illisible ou trop long')
  const adresse = typeof corps.adresse === 'string' ? normaliserAdresse(corps.adresse) : null
  if (!estUneAdresse(adresse)) return erreur(400, 'adresse e-mail illisible')
  if (pour && adresse === pour.adresse) return erreur(400, 'même adresse')
  const { jeton } = corps
  if (typeof jeton !== 'string' || jeton.length === 0 || jeton.length > LONGUEUR_MAX_DU_JETON) return erreur(400, 'vérification manquante')

  // 1. Turnstile : un robot n'ira pas plus loin. Cette étape ne dépend pas de l'adresse : elle ne trahit rien.
  const refus = await verifierTurnstile(jeton, secret, new URL(requete.url).hostname, transport)
  if (refus !== null) {
    // Sur un aperçu, la réponse dit aussi pourquoi : de quoi comprendre un réglage de travers sans fouiller les
    // journaux. En production, rien de plus que le refus.
    if (env.COMPTE_ENVOIS === 'essai') return json(403, { erreur: 'vérification refusée', raison: refus })
    return erreur(403, 'vérification refusée')
  }

  const jour = jourDeParis(maintenant)
  // 2. La limite de l'adresse : 5 Codes par jour. Au-delà, la même réponse que d'habitude, mais rien ne part. On ne
  //    dit pas « limite atteinte » : ce serait dire à un curieux qu'on a déjà demandé des Codes pour cette adresse.
  //    Pour un changement d'adresse, on ne dit pas non plus ici si la nouvelle adresse a déjà un Compte : seulement
  //    après le Code juste, quand le joueur a prouvé qu'il lit cette boîte (changerDAdresse).
  const pourLAdresse = await base.prepare(RESERVER).bind(jour, adresse, COMPTE.codesParJourEtParAdresse).all()
  if (pourLAdresse.results.length === 0) {
    console.log("Compte : limite de Codes du jour atteinte pour une adresse, rien n'est envoyé.")
    return json(200, REPONSE_A_LA_DEMANDE)
  }
  // 3. Le plafond du jeu : 250 envois par jour. Lui se dit : il ne concerne aucune adresse en particulier.
  const pourLeJeu = await base.prepare(RESERVER).bind(jour, TOUT_LE_JEU, COMPTE.envoisParJour).all<{ envois: number }>()
  if (pourLeJeu.results.length === 0) {
    // Ce Code ne partira pas : on le rend à l'adresse, pour qu'elle garde ses 5 Codes de la journée.
    await base.prepare(RENDRE).bind(jour, adresse).all()
    return erreur(429, 'plafond')
  }
  const envoisDuJour = pourLeJeu.results[0].envois

  // 4. Le Code : tiré au hasard, gardé seulement sous forme d'empreinte, avec un sel propre à chaque Code.
  const code = tirerUnCode()
  const sel = enHexadecimal(crypto.getRandomValues(new Uint8Array(16)))
  const expireLe = maintenant.getTime() + COMPTE.minutesDuCode * 60_000
  await base.prepare(RANGER_LE_CODE).bind(adresse, sel, await empreinte(sel + code), expireLe, pour?.compte ?? null).all()

  // 5. Répondre d'abord, envoyer ensuite : l'e-mail part pendant que le joueur lit déjà la réponse. Le temps de
  //    réponse ne dépend donc pas de l'envoi (un chronomètre ne peut rien en déduire).
  const surUnApercu = env.COMPTE_ENVOIS === 'essai'
  const mail: Mail = pour
    ? { objet: OBJET_DU_CHANGEMENT, texte: texteDuChangement(code) }
    : { objet: OBJET_DE_L_EMAIL, texte: texteDeLEmail(code) }
  const envoi = async (): Promise<string | null> => {
    let refus = horsDeLEssai(env, adresse)
    if (refus !== null) console.log("Compte (aperçu) : adresse hors de la liste d'essai, aucun e-mail envoyé.")
    else {
      refus = await envoyerUnMail(adresse, mail, cleApi, transport)
      if (refus === null) console.log(pour ? "Compte : un Code de changement d'adresse envoyé." : 'Compte : un Code de connexion envoyé.')
    }
    await alerterSiBesoin(env, base, jour, envoisDuJour)
    return refus
  }
  // Sur un aperçu, on attend l'envoi et on dit pourquoi il échoue : les journaux des aperçus ne se relisent pas après
  // coup. Jamais en production : la réponse y trahirait l'envoi.
  if (surUnApercu) {
    const refus = await envoi()
    return refus === null ? json(200, REPONSE_A_LA_DEMANDE) : json(502, { erreur: 'envoi refusé', raison: refus })
  }
  if (ctx) ctx.waitUntil(envoi())
  else await envoi()
  return json(200, REPONSE_A_LA_DEMANDE)
}

/** La réponse à un Code refusé : la même, qu'il soit faux, expiré, épuisé ou jamais demandé. */
const codeRefuse = () => erreur(401, 'code refusé')

/** POST /api/compte/connexion : un Code juste ouvre une Connexion, et crée le Compte s'il n'existait pas. */
async function seConnecter(requete: Request, base: BaseD1, maintenant: Date): Promise<Response> {
  const corps = await lireJson(requete)
  if (!corps) return erreur(400, 'JSON illisible ou trop long')
  const adresse = typeof corps.adresse === 'string' ? normaliserAdresse(corps.adresse) : null
  const code = lireCode(corps.code)
  if (!estUneAdresse(adresse) || !code) return erreur(400, 'adresse ou code illisible')

  const { results } = await base
    .prepare(ESSAYER_LE_CODE)
    .bind(adresse, COMPTE.essaisParCode, maintenant.getTime())
    .all<{ sel: string; empreinte: string }>()
  if (results.length === 0) return codeRefuse()
  const [attendu] = results
  if (!egalesATempsConstant(await empreinte(attendu.sel + code), attendu.empreinte)) return codeRefuse()

  // Le Code est juste : il ne sert qu'une fois. Le Compte naît s'il n'existait pas.
  const jour = jourDeParis(maintenant)
  const [, creation, connexion] = await base.batch<{ numero: number }>([
    base.prepare(EFFACER_LE_CODE).bind(adresse),
    base.prepare(CREER_LE_COMPTE).bind(adresse, jour, jour),
    base.prepare(NOTER_LA_CONNEXION).bind(jour, adresse),
  ])
  const numero = connexion.results[0].numero
  // Le ticket de vestiaire : le jeton part dans le cookie, la base n'en garde que l'empreinte.
  const jeton = tirerUnJeton()
  await base.prepare(OUVRIR_LA_CONNEXION).bind(await empreinte(jeton), numero, jour).all()
  console.log(creation.results.length > 0 ? 'Compte : un Compte créé.' : 'Compte : une Connexion ouverte.')
  return json(200, { connecte: true, nouveau: creation.results.length > 0, adresse }, poserLeCookie(jeton))
}

/** POST /api/compte/progression : dépose la Progression de cet appareil, rend celle du Compte, réunies. */
async function synchroniser(requete: Request, base: BaseD1, jour: string): Promise<Response> {
  const connexion = await connexionDe(requete, base, jour)
  if (!connexion) return erreur(401, 'non connecté', jetonDuCookie(requete) ? EFFACER_LE_COOKIE : undefined)
  const corps = await lireJson(requete, TAILLE_MAX_DU_DEPOT)
  if (!corps || typeof corps.progression !== 'object' || corps.progression === null) return erreur(400, 'Progression illisible ou trop longue')
  const { progression, repere } = corps
  if (repere !== null && (typeof repere !== 'string' || !/^[0-9a-f]{32}$/.test(repere))) return erreur(400, 'repère illisible')
  const depot = await deposer(base, connexion.compte, { progression, repere }, jour)
  if (depot === 'autre-compte') return erreur(409, 'cette Progression appartient à un autre Compte')
  return depot ? json(200, depot) : erreur(503, 'compte indisponible')
}

/** La Connexion de cet appareil, telle que la rend connexionDe. */
type ConnexionValable = NonNullable<Awaited<ReturnType<typeof connexionDe>>>

/**
 * POST /api/compte/adresse : { adresse, code } : le Code reçu à la nouvelle adresse relie celle-ci au Compte.
 *
 * C'est seulement ici, le Code juste (le joueur a prouvé qu'il lit cette boîte), qu'on dit si l'adresse a déjà un
 * Compte : un curieux, qui ne reçoit pas le Code, n'en apprend jamais rien (décidé avec Fabien, question C du lot 4).
 * L'ancienne adresse reçoit ensuite un avis : si quelqu'un d'autre a fait le changement, son joueur le saura.
 */
async function changerDAdresse(
  requete: Request,
  env: EnvironnementDuCompte,
  base: BaseD1,
  ctx: Contexte | undefined,
  maintenant: Date,
  transport: Transport,
  connexion: ConnexionValable,
): Promise<Response> {
  const corps = await lireJson(requete)
  if (!corps) return erreur(400, 'JSON illisible ou trop long')
  const adresse = typeof corps.adresse === 'string' ? normaliserAdresse(corps.adresse) : null
  const code = lireCode(corps.code)
  if (!estUneAdresse(adresse) || !code) return erreur(400, 'adresse ou code illisible')

  const { results } = await base
    .prepare(ESSAYER_LE_CHANGEMENT)
    .bind(adresse, COMPTE.essaisParCode, maintenant.getTime(), connexion.compte)
    .all<{ sel: string; empreinte: string }>()
  if (results.length === 0 || !egalesATempsConstant(await empreinte(results[0].sel + code), results[0].empreinte)) return codeRefuse()
  // Juste : le Code ne sert qu'une fois, quoi qu'il arrive ensuite.
  await base.prepare(EFFACER_LE_CODE).bind(adresse).all()

  const prise = await base.prepare(ADRESSE_PRISE).bind(adresse).all()
  if (prise.results.length > 0) return erreur(409, 'adresse prise')
  try {
    const { results: change } = await base.prepare(CHANGER_D_ADRESSE).bind(adresse, connexion.compte).all()
    // Le Compte a disparu entre-temps (supprimé depuis un autre appareil) : plus rien à changer.
    if (change.length === 0) return erreur(401, 'non connecté', EFFACER_LE_COOKIE)
  } catch {
    // La colonne est UNIQUE : un autre Compte vient de prendre cette adresse à la même seconde.
    return erreur(409, 'adresse prise')
  }
  console.log("Compte : une adresse changée.")

  // L'avis à l'ancienne adresse, après la réponse, comme les Codes. S'il ne part pas, le changement reste fait.
  const ancienne = connexion.adresse
  const avis = async () => {
    const { SCALEWAY_CLE_SECRETE: cleApi } = env
    if (!cleApi || horsDeLEssai(env, ancienne) !== null) return
    const refus = await envoyerUnMail(ancienne, { objet: OBJET_DE_L_AVIS_DE_CHANGEMENT, texte: texteDeLAvisDeChangement(adresse) }, cleApi, transport)
    if (refus === null) console.log("Compte : l'avis de changement d'adresse est parti.")
  }
  if (env.COMPTE_ENVOIS === 'essai') await avis()
  else if (ctx) ctx.waitUntil(avis())
  else await avis()
  return json(200, { adresse })
}

/**
 * Les Comptes inactifs (ADR 0009) : un avis un mois avant, puis la suppression après 2 ans sans visite. Lancé par la
 * tâche du matin (serveur/index.ts), et sur un aperçu par l'adresse d'essai.
 *
 * La règle d'or : **jamais de suppression sans avis parti**. Le jour de l'avis n'est écrit qu'une fois le mail
 * accepté par Scaleway ; sans lui, le Compte reste. Et pour qu'un avis ne parte jamais deux fois (si la tâche passe
 * deux fois le même matin), le Compte est d'abord « retenu » (« envoi-AAAA-MM-JJ ») : une seule tâche peut le retenir.
 * Si le Worker s'arrête au milieu, la retenue d'un jour passé est reprise le lendemain.
 *
 * Rend le nombre d'avis partis et de Comptes supprimés (pour les journaux, et l'essai sur l'aperçu).
 */
export async function traiterLesComptesInactifs(
  env: EnvironnementDuCompte,
  maintenant = new Date(),
  transport: Transport = (r) => fetch(r),
): Promise<{ avis: number; supprimes: number }> {
  const { BASE: base, SCALEWAY_CLE_SECRETE: cleApi } = env
  const bilan = { avis: 0, supprimes: 0 }
  if (!base) return bilan
  const jour = jourDeParis(maintenant)
  const retenue = `envoi-${jour}`

  // 1. Les avis : sans visite depuis 2 ans moins un mois, et pas encore avertis.
  const { results: aAvertir } = await base
    .prepare(
      `SELECT numero, adresse, derniere_connexion FROM comptes WHERE derniere_connexion <= ?
        AND (avis_d_inactivite IS NULL OR (avis_d_inactivite LIKE 'envoi-%' AND avis_d_inactivite < ?)) LIMIT ?`,
    )
    .bind(decalerJour(jour, -(COMPTE.joursAvantSuppression - COMPTE.joursDAvis)), retenue, COMPTE.avisParMatin)
    .all<{ numero: number; adresse: string; derniere_connexion: string }>()
  if (aAvertir.length > 0 && !cleApi) console.error("Compte : des avis d'inactivité attendent, mais la clé de Scaleway manque.")
  for (const compte of cleApi ? aAvertir : []) {
    if (horsDeLEssai(env, compte.adresse) !== null) continue // aperçu : pas d'avis, donc pas de suppression
    const { results: retenu } = await base
      .prepare(
        `UPDATE comptes SET avis_d_inactivite = ? WHERE numero = ? AND derniere_connexion = ?
          AND (avis_d_inactivite IS NULL OR (avis_d_inactivite LIKE 'envoi-%' AND avis_d_inactivite < ?)) RETURNING numero`,
      )
      .bind(retenue, compte.numero, compte.derniere_connexion, retenue)
      .all()
    if (retenu.length === 0) continue // une autre tâche s'en occupe, ou le joueur vient de revenir
    // La date annoncée : 2 ans après la dernière visite, et jamais moins d'un mois après l'avis.
    const suppression = [decalerJour(compte.derniere_connexion, COMPTE.joursAvantSuppression), decalerJour(jour, COMPTE.joursDAvis)].sort()[1]
    const refus = await envoyerUnMail(compte.adresse, { objet: OBJET_DE_L_AVIS_D_INACTIVITE, texte: texteDeLAvisDInactivite(suppression) }, cleApi!, transport)
    await base
      .prepare('UPDATE comptes SET avis_d_inactivite = ? WHERE numero = ? AND avis_d_inactivite = ?')
      .bind(refus === null ? jour : null, compte.numero, retenue)
      .all()
    if (refus === null) bilan.avis++
  }

  // 2. Les suppressions : sans visite depuis 2 ans, et avertis depuis un mois au moins. Une retenue
  //    (« envoi-… ») n'est pas un avis parti : elle ne passe pas le filtre (« e » vient après les chiffres).
  const { results: aSupprimer } = await base
    .prepare(
      `SELECT numero, adresse FROM comptes WHERE derniere_connexion <= ? AND avis_d_inactivite <= ?
        AND avis_d_inactivite NOT LIKE 'envoi-%'`,
    )
    .bind(decalerJour(jour, -COMPTE.joursAvantSuppression), decalerJour(jour, -COMPTE.joursDAvis))
    .all<{ numero: number; adresse: string }>()
  for (const compte of aSupprimer) {
    await base.batch(effacerLeCompte(base, compte.numero, compte.adresse))
    bilan.supprimes++
  }
  if (bilan.avis + bilan.supprimes > 0) {
    console.log(`Compte : ${bilan.avis} avis d'inactivité envoyé(s), ${bilan.supprimes} Compte(s) inactif(s) supprimé(s).`)
  }
  return bilan
}

/**
 * POST /api/compte/essai/inactivite, sur les aperçus seulement (ils n'ont pas de tâche du matin) : vieillit le Compte
 * de cet appareil, puis lance ce que ferait la tâche du matin. { etape: "avis" } : comme sans visite depuis 2 ans
 * moins un mois (l'avis part). { etape: "suppression" } : comme sans visite depuis 2 ans, l'avis parti depuis un
 * mois (le Compte est supprimé ; si l'avis n'était pas parti, il part, et rien n'est supprimé).
 */
async function essayerLInactivite(requete: Request, env: EnvironnementDuCompte, base: BaseD1, maintenant: Date, transport: Transport, connexion: ConnexionValable) {
  const corps = await lireJson(requete)
  const etape = corps?.etape
  if (etape !== 'avis' && etape !== 'suppression') return erreur(400, 'étape inconnue')
  const jour = jourDeParis(maintenant)
  if (etape === 'avis') {
    await base
      .prepare('UPDATE comptes SET derniere_connexion = ?, avis_d_inactivite = NULL WHERE numero = ?')
      .bind(decalerJour(jour, -(COMPTE.joursAvantSuppression - COMPTE.joursDAvis)), connexion.compte)
      .all()
  } else {
    await base
      .prepare(
        `UPDATE comptes SET derniere_connexion = ?,
          avis_d_inactivite = CASE WHEN avis_d_inactivite GLOB '[0-9]*' THEN ? ELSE avis_d_inactivite END WHERE numero = ?`,
      )
      .bind(decalerJour(jour, -COMPTE.joursAvantSuppression), decalerJour(jour, -COMPTE.joursDAvis), connexion.compte)
      .all()
  }
  return json(200, await traiterLesComptesInactifs(env, maintenant, transport))
}

/**
 * Répond aux adresses /api/compte… ; rend null pour toute autre adresse (elle est pour api.ts, rappel.ts ou
 * seance-api.ts). `maintenant` et `transport` sont remplaçables dans les tests.
 */
export async function traiterLeCompte(
  requete: Request,
  env: EnvironnementDuCompte,
  ctx?: Contexte,
  maintenant = new Date(),
  transport: Transport = (r) => fetch(r),
): Promise<Response | null> {
  const { pathname } = new URL(requete.url)
  if (pathname !== ADRESSE_DU_COMPTE && !pathname.startsWith(`${ADRESSE_DU_COMPTE}/`)) return null
  // L'interrupteur : Compte fermé, adresses inconnues.
  if (env.COMPTE_OUVERT !== 'oui') return erreur(404, 'adresse inconnue')
  const route = `${requete.method} ${pathname}`
  const routes = [
    `GET ${ADRESSE_DU_COMPTE}`,
    `POST ${ADRESSE_DU_COMPTE}/code`,
    `POST ${ADRESSE_DU_COMPTE}/connexion`,
    `POST ${ADRESSE_DU_COMPTE}/progression`,
    `POST ${ADRESSE_DU_COMPTE}/deconnexion`,
    `POST ${ADRESSE_DU_COMPTE}/autres-appareils`,
    `POST ${ADRESSE_DU_COMPTE}/suppression`,
    `POST ${ADRESSE_DU_COMPTE}/adresse/code`,
    `POST ${ADRESSE_DU_COMPTE}/adresse`,
  ]
  // Sur les aperçus seulement : de quoi essayer la suppression des Comptes inactifs sans attendre 2 ans.
  if (env.COMPTE_ENVOIS === 'essai') routes.push(`POST ${ADRESSE_DU_COMPTE}/essai/inactivite`)
  if (!routes.includes(route)) return erreur(404, 'adresse inconnue')
  // Comme ailleurs : exiger du JSON empêche un formulaire d'un autre site d'agir à la place du joueur.
  if (requete.method === 'POST' && !requete.headers.get('Content-Type')?.startsWith('application/json')) {
    return erreur(415, 'JSON attendu')
  }
  const { BASE: base } = env
  if (!base) return erreur(503, 'compte indisponible')
  const jour = jourDeParis(maintenant)

  try {
    if (route === `GET ${ADRESSE_DU_COMPTE}`) {
      // La clé de site n'est donnée que si tout est réglé pour envoyer un Code ; sinon, le jeu ne propose rien.
      const pret = env.TURNSTILE_CLE_DE_SITE && env.TURNSTILE_CLE_SECRETE && env.SCALEWAY_CLE_SECRETE
      const cleDeSite = pret ? env.TURNSTILE_CLE_DE_SITE : null
      const connexion = await connexionDe(requete, base, jour)
      if (!connexion) {
        // Un cookie qui ne désigne plus rien (déconnecté ailleurs, expiré) : on l'efface du navigateur.
        return json(200, { connecte: false, cleDeSite }, jetonDuCookie(requete) ? EFFACER_LE_COOKIE : undefined)
      }
      // Un an glissant : chaque visite repousse l'échéance, dans la base comme dans le cookie (au plus une écriture
      // par jour et par appareil).
      await base.batch([
        base.prepare(NOTER_LA_VISITE).bind(jour, connexion.cle, jour),
        base.prepare(NOTER_LA_VISITE_DU_COMPTE).bind(jour, connexion.compte, jour),
      ])
      // « essai » : sur un aperçu, « Mon compte » montre les boutons qui essaient la suppression des Comptes inactifs.
      const essai = env.COMPTE_ENVOIS === 'essai' ? { essai: true } : {}
      return json(200, { connecte: true, adresse: connexion.adresse, cleDeSite, ...essai }, poserLeCookie(connexion.jeton))
    }

    if (route === `POST ${ADRESSE_DU_COMPTE}/code`) return await demanderUnCode(requete, env, base, ctx, maintenant, transport)
    if (route === `POST ${ADRESSE_DU_COMPTE}/connexion`) return await seConnecter(requete, base, maintenant)
    if (route === `POST ${ADRESSE_DU_COMPTE}/progression`) return await synchroniser(requete, base, jour)

    if (route === `POST ${ADRESSE_DU_COMPTE}/deconnexion`) {
      // Rayer le numéro dans le registre du vestiaire : un ticket volé ne vaudra plus rien.
      const jeton = jetonDuCookie(requete)
      if (jeton) await base.prepare(FERMER_LA_CONNEXION).bind(await empreinte(jeton)).all()
      return json(200, { connecte: false }, EFFACER_LE_COOKIE)
    }

    // Toutes les autres adresses demandent d'être connecté.
    const connexion = await connexionDe(requete, base, jour)
    if (!connexion) return erreur(401, 'non connecté', EFFACER_LE_COOKIE)

    if (route === `POST ${ADRESSE_DU_COMPTE}/suppression`) {
      // Tout, tout de suite (ADR 0009). L'appareil, lui, garde sa copie de la Progression.
      await base.batch(effacerLeCompte(base, connexion.compte, connexion.adresse))
      console.log('Compte : un Compte supprimé à la demande de son joueur.')
      return json(200, { supprime: true }, EFFACER_LE_COOKIE)
    }
    if (route === `POST ${ADRESSE_DU_COMPTE}/adresse/code`) {
      return await demanderUnCode(requete, env, base, ctx, maintenant, transport, { compte: connexion.compte, adresse: connexion.adresse })
    }
    if (route === `POST ${ADRESSE_DU_COMPTE}/adresse`) return await changerDAdresse(requete, env, base, ctx, maintenant, transport, connexion)
    if (route === `POST ${ADRESSE_DU_COMPTE}/essai/inactivite`) return await essayerLInactivite(requete, env, base, maintenant, transport, connexion)

    // POST /api/compte/autres-appareils : toutes les Connexions du Compte, sauf celle-ci.
    const { results } = await base.prepare(FERMER_LES_AUTRES).bind(connexion.compte, connexion.cle).all()
    console.log(`Compte : ${results.length} autre(s) appareil(s) déconnecté(s).`)
    return json(200, { autres: results.length })
  } catch (panne) {
    // Pas l'objet de l'erreur tel quel s'il pouvait contenir une valeur : seulement son nom.
    console.error('Compte : la base D1 ne répond pas.', panne instanceof Error ? panne.name : '')
    return erreur(503, 'compte indisponible')
  }
}

/**
 * Le ménage du matin (lancé par la tâche planifiée, serveur/index.ts) : les Codes expirés, les compteurs et alertes
 * des jours passés (ils contiennent des adresses e-mail : on ne les garde pas plus d'un jour), les réponses aux Duels
 * du jour passés (la Progression n'en garde que le score), et les Connexions sans visite depuis un an.
 */
export async function nettoyerLesComptes(env: EnvironnementDuCompte, maintenant = new Date()): Promise<void> {
  const { BASE: base } = env
  if (!base) return
  const jour = jourDeParis(maintenant)
  await base.batch([
    base.prepare('DELETE FROM codes_de_connexion WHERE expire_le < ?').bind(maintenant.getTime()),
    base.prepare('DELETE FROM envois_de_codes WHERE jour < ?').bind(jour),
    base.prepare('DELETE FROM alertes_d_envois WHERE jour < ?').bind(jour),
    base.prepare(EFFACER_LES_REPONSES_PASSEES).bind(jour),
    base.prepare('DELETE FROM connexions WHERE derniere_visite < ?').bind(decalerJour(jour, -COMPTE.joursDeConnexion)),
  ])
}
