/**
 * Recharger la page quand un morceau du jeu ne se charge pas (issue 221).
 *
 * Certains écrans (Mon compte, le Carnet, le Mode animation) sont des fichiers à part, demandés seulement quand on les
 * ouvre. Le nom de ces fichiers change à chaque version : une page restée ouverte pendant une mise en ligne demande
 * donc un fichier qui n'existe plus. Recharger la page suffit, puisqu'elle repart de la nouvelle version.
 *
 * Trois garde-fous avant de recharger sans rien demander au joueur :
 * - **une seule fois par onglet** : une marque dans sessionStorage survit au rechargement et disparaît avec l'onglet.
 *   Sans elle, un fichier qui manque pour de bon ferait recharger la page sans fin. Si le navigateur refuse de la
 *   garder, on ne recharge pas ;
 * - **jamais quand le joueur a quelque chose à perdre** : c'est l'appelant qui le dit (`permis`), et on le lui demande
 *   deux fois, car le joueur a pu lancer une Partie pendant qu'on attendait le site. Même promesse que pour une nouvelle
 *   version (mise-a-jour.ts) : jamais en pleine Partie ;
 * - **seulement si le site répond** : sans réseau, recharger remplacerait le jeu par la page d'erreur du navigateur.
 */

/** La marque du rechargement automatique (annoncée dans les Mentions légales). */
export const CLE_RECHARGEMENT = 'duel-carbone/page-rechargee'

/** Au-delà, on considère que le site ne répond pas : le joueur attend devant un écran vide. */
const DELAI = 3000

/** Le navigateur, passé en paramètre (comme dans partager.ts) pour que les tests puissent le simuler. */
export type Navigateur = {
  siteJoignable: () => Promise<boolean>
  marquePosee: () => boolean
  /** Faux si le navigateur refuse de garder la marque. */
  poserLaMarque: () => boolean
  recharger: () => void
}

/**
 * Le site répond-il ? HEAD : la réponse sans la page, quelques octets. Cette demande va jusqu'au serveur même dans le
 * jeu installé, où le service worker répond aux demandes ordinaires (GET) avec sa copie.
 */
async function siteJoignable(): Promise<boolean> {
  try {
    const reponse = await fetch(import.meta.env.BASE_URL, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(DELAI) })
    return reponse.ok
  } catch {
    return false
  }
}

function marquePosee(): boolean {
  try {
    return sessionStorage.getItem(CLE_RECHARGEMENT) !== null
  } catch {
    return false // stockage interdit : poserLaMarque échouera aussi, et rien ne se rechargera
  }
}

function poserLaMarque(): boolean {
  try {
    sessionStorage.setItem(CLE_RECHARGEMENT, 'oui')
    return marquePosee()
  } catch {
    return false
  }
}

const navigateurReel: Navigateur = { siteJoignable, marquePosee, poserLaMarque, recharger: () => window.location.reload() }

/** Sans rien demander au joueur : une seule fois par onglet. Vrai si la page se recharge. */
export async function rechargerUneFois(permis: () => boolean, navigateur: Navigateur = navigateurReel): Promise<boolean> {
  if (!permis() || navigateur.marquePosee()) return false
  if (!(await navigateur.siteJoignable()) || !permis() || !navigateur.poserLaMarque()) return false
  navigateur.recharger()
  return true
}

/** À la demande du joueur (« Réessayer ») : recharge la page si le site répond. Vrai si elle se recharge. */
export async function rechargerSiPossible(permis: () => boolean, navigateur: Navigateur = navigateurReel): Promise<boolean> {
  if (!(await navigateur.siteJoignable()) || !permis()) return false
  navigateur.recharger()
  return true
}
