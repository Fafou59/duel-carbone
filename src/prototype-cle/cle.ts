/**
 * PROTOTYPE JETABLE : la clé d'accès côté navigateur. Trois temps à chaque fois :
 *   1. demander un défi au serveur ; 2. ouvrir la fenêtre du navigateur (doigt, visage, QR code…) ; 3. renvoyer le résultat.
 * Le navigateur parle en octets et le serveur en texte (base64url) : d'où les conversions.
 */

export type CleDuCompte = {
  trousseau: string
  algorithme: string
  synchronisable: boolean
  synchronisee: boolean
  creeeLe: number
  utilisee: boolean
}
export type Compte = { nom: string; nombre: number; cles: CleDuCompte[] }
export type Etat = { compte: Compte | null }

/** Un refus du serveur (sa phrase exacte), à distinguer d'une erreur du navigateur. */
export class RefusDuServeur extends Error {
  override name = 'RefusDuServeur'
}

const enOctets = (texte: string) =>
  Uint8Array.from(atob(texte.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const enTexte = (octets: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(octets))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

async function appeler<T>(chemin: string, corps?: unknown): Promise<T> {
  let reponse: Response
  try {
    reponse = await fetch(`/api/prototype-cle/${chemin}`, {
      method: corps === undefined ? 'GET' : 'POST',
      headers: corps === undefined ? {} : { 'Content-Type': 'application/json' },
      body: corps === undefined ? undefined : JSON.stringify(corps),
    })
  } catch {
    throw new RefusDuServeur('serveur injoignable (pas de réseau ?)')
  }
  const recu = (await reponse.json().catch(() => null)) as (T & { erreur?: string }) | null
  if (!reponse.ok || !recu) throw new RefusDuServeur(recu?.erreur ?? `réponse ${reponse.status} illisible`)
  return recu
}

export const lireLEtat = () => appeler<Etat>('etat')
export const plusUn = () => appeler<Etat>('plus-un', {})
export const seDeconnecter = () => appeler<Etat>('deconnexion', {})
export const envoyerLaSignature = (signature: unknown) => appeler<Etat>('connexion', signature)

type DefiDeCreation = Omit<PublicKeyCredentialCreationOptions, 'challenge' | 'user' | 'excludeCredentials'> & {
  challenge: string
  user: { id: string; name: string; displayName: string }
  excludeCredentials: { type: 'public-key'; id: string; transports: AuthenticatorTransport[] }[]
}
type DefiDeConnexion = { challenge: string; rpId: string; timeout: number; userVerification: 'required' }

/** D'où vient la clé : cet appareil, ou un autre (le téléphone par QR code, une clé USB). */
const provenance = (cle: PublicKeyCredential) =>
  cle.authenticatorAttachment === 'cross-platform'
    ? 'un autre appareil (QR code ou clé USB)'
    : cle.authenticatorAttachment === 'platform'
      ? 'cet appareil'
      : 'non précisée par le navigateur'

type Suivi = (titre: string, detail?: string) => void

/** Fabrique une clé : pour un nouveau Compte (« creer »), ou en plus des autres (« ajouter »). */
export async function fabriquerUneCle(usage: 'creer' | 'ajouter', suivre: Suivi): Promise<Etat> {
  const { challenge, user, excludeCredentials, ...reste } = await appeler<DefiDeCreation>('defi', { usage })
  suivre('Défi reçu du serveur', `${challenge.slice(0, 10)}… (neuf, valable 5 minutes, une seule fois)`)
  const cle = (await navigator.credentials.create({
    publicKey: {
      ...reste,
      challenge: enOctets(challenge),
      user: { ...user, id: enOctets(user.id) },
      excludeCredentials: excludeCredentials.map((c) => ({ ...c, id: enOctets(c.id) })),
    },
  })) as PublicKeyCredential | null
  if (!cle) throw new Error('le navigateur n’a rendu aucune clé')
  const reponse = cle.response as AuthenticatorAttestationResponse
  const clePublique = reponse.getPublicKey()
  if (!clePublique) throw new Error('le navigateur ne sait pas lire la clé publique')
  const retrouvable = cle.getClientExtensionResults().credProps?.rk
  suivre(
    'Clé fabriquée, sa moitié publique part au serveur',
    `clé rangée par : ${provenance(cle)} ; transports : ${reponse.getTransports().join(', ') || 'aucun'} ; ` +
      `retrouvable sans identifiant : ${retrouvable === undefined ? 'non précisé' : retrouvable ? 'oui' : 'NON'}`,
  )
  return appeler<Etat>('cle', {
    id: enTexte(cle.rawId),
    clientDataJSON: enTexte(reponse.clientDataJSON),
    authenticatorData: enTexte(reponse.getAuthenticatorData()),
    clePublique: enTexte(clePublique),
    algorithme: reponse.getPublicKeyAlgorithm(),
    transports: reponse.getTransports(),
  })
}

/** Fait signer un défi par une clé que le joueur choisit. Rend ce qui partira au serveur (aucun secret dedans). */
export async function signerUnDefi(suivre: Suivi): Promise<unknown> {
  const { challenge, ...reste } = await appeler<DefiDeConnexion>('defi', { usage: 'connecter' })
  suivre('Défi reçu du serveur', `${challenge.slice(0, 10)}… (neuf, valable 5 minutes, une seule fois)`)
  const cle = (await navigator.credentials.get({
    publicKey: { ...reste, challenge: enOctets(challenge) },
  })) as PublicKeyCredential | null
  if (!cle) throw new Error('le navigateur n’a rendu aucune clé')
  const reponse = cle.response as AuthenticatorAssertionResponse
  suivre('Défi signé, la signature part au serveur', `clé venue de : ${provenance(cle)}`)
  return {
    id: enTexte(cle.rawId),
    clientDataJSON: enTexte(reponse.clientDataJSON),
    authenticatorData: enTexte(reponse.authenticatorData),
    signature: enTexte(reponse.signature),
    compte: reponse.userHandle ? enTexte(reponse.userHandle) : '',
  }
}

/** Le modèle du trousseau (AAGUID), tel que les appareils l'annoncent : github.com/passkeydeveloper/passkey-authenticator-aaguids. */
const TROUSSEAUX: Record<string, string> = {
  ea9b8d664d011d213ce4b6b48cb575d4: 'Gestionnaire de mots de passe de Google',
  fbfc3007154e4ecc8c0b6e020557d7bd: 'Mots de passe d’Apple (iCloud)',
  '08987058cadc4b81b6e130de50dcbe96': 'Windows Hello',
  '9ddd1817af5a4672a2b93e3dd95000a9': 'Windows Hello',
  '6028b017b1d44c02b4b3afcdafc96bb2': 'Windows Hello',
  d345266801fd4c12926c83a4204853aa: 'Gestionnaire de mots de passe de Microsoft',
  adce000235bcc60a648b0b25f1f05503: 'Chrome sur Mac',
  '53414d53554e47000000000000000000': 'Samsung Pass',
  '50726f746f6e5061737350726f746f6e': 'Proton Pass',
  bada5566a7aa401fbd9645619a55120d: '1Password',
  d548826e79b4db40a3d811116f7e8349: 'Bitwarden',
  '531126d6e717415c93203d9aa6981239': 'Dashlane',
  fdb141b25d84443e8a354698c205a502: 'KeePassXC',
}

export const nomDuTrousseau = (aaguid: string) =>
  TROUSSEAUX[aaguid] ?? (/^0+$/.test(aaguid) ? 'trousseau non précisé par l’appareil' : `trousseau inconnu (${aaguid})`)

export const synchronisation = ({ synchronisable, synchronisee }: CleDuCompte) =>
  synchronisee
    ? 'synchronisée : une copie suit le joueur (BE oui, BS oui)'
    : synchronisable
      ? 'peut être synchronisée, mais pas encore copiée (BE oui, BS non)'
      : 'attachée à un seul appareil : appareil perdu, clé perdue (BE non, BS non)'

/** Une phrase claire pour chaque erreur du navigateur ; le journal garde aussi son texte exact. */
export function expliquer(erreur: unknown): string {
  if (erreur instanceof RefusDuServeur) return `Le serveur a refusé : ${erreur.message}.`
  switch (erreur instanceof Error ? erreur.name : '') {
    case 'NotAllowedError':
      return 'Rien ne s’est passé : la fenêtre a été fermée, ou le temps est écoulé. Tu peux recommencer. (Le navigateur ne dit pas laquelle des deux raisons, exprès.)'
    case 'InvalidStateError':
      return 'Ce trousseau a déjà une clé de ce Compte. Pour une deuxième clé, choisis un autre trousseau ou un autre appareil.'
    case 'SecurityError':
      return 'Le navigateur refuse cette adresse pour une clé d’accès.'
    case 'NotSupportedError':
    case 'ConstraintError':
      return 'Cet appareil ne sait pas ranger une clé d’accès comme il le faut (souvent : aucun code de verrouillage réglé).'
    case 'AbortError':
      return 'La demande a été interrompue. Tu peux recommencer.'
    default:
      return 'Le navigateur a rencontré une erreur imprévue.'
  }
}

/** L'appareil en une ligne, pour savoir à quel essai correspond un journal copié. */
export async function decrireLAppareil(): Promise<string> {
  const installe = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  const local = await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable?.().catch(() => undefined)
  const capacites = await (
    window.PublicKeyCredential as unknown as { getClientCapabilities?: () => Promise<Record<string, boolean>> } | undefined
  )?.getClientCapabilities?.().catch(() => undefined)
  const ouiNon = (valeur: boolean | undefined) => (valeur === undefined ? 'non précisé' : valeur ? 'oui' : 'non')
  return (
    `${installe ? 'jeu installé' : 'navigateur'} ; doigt, visage ou code disponible ici : ${ouiNon(local)} ; ` +
    `QR code possible : ${ouiNon(capacites?.hybridTransport)} ; ${navigator.userAgent}`
  )
}
