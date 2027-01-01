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
 *
 * Et avant de recharger, les fichiers introuvables sont redemandés au serveur. Cloudflare dit au navigateur de garder un
 * an ce qui vient de /assets/ (public/_headers), même la réponse « introuvable » : un fichier demandé pendant les
 * quelques secondes d'une mise en ligne resterait sinon introuvable, rechargement après rechargement (ticket 116).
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
  /** Remplace, dans le cache du navigateur, les fichiers qui ne sont pas arrivés. */
  redemanderLesFichiers: () => Promise<void>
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

/**
 * Les fichiers du jeu demandés par cette page et mal reçus. Le navigateur tient la liste de ses demandes ; certains ne
 * disent pas comment elles se sont finies (responseStatus absent, ou 0) : dans le doute, on redemande.
 */
async function redemanderLesFichiers(): Promise<void> {
  const dossier = `${window.location.origin}${import.meta.env.BASE_URL}assets/`
  const demandes = performance.getEntriesByType('resource') as PerformanceResourceTiming[]
  const aReprendre = demandes.filter(({ name, responseStatus }) => name.startsWith(dossier) && !(responseStatus >= 200 && responseStatus < 300))
  await Promise.allSettled(
    [...new Set(aReprendre.map(({ name }) => name))].map(async (adresse) => {
      // « reload » : va jusqu'au serveur, et garde sa réponse à la place de l'ancienne.
      const reponse = await fetch(adresse, { cache: 'reload', signal: AbortSignal.timeout(DELAI) })
      await reponse.blob()
    }),
  )
}

const navigateurReel: Navigateur = { siteJoignable, marquePosee, poserLaMarque, redemanderLesFichiers, recharger: () => window.location.reload() }

/** Sans rien demander au joueur : une seule fois par onglet. Vrai si la page se recharge. */
export async function rechargerUneFois(permis: () => boolean, navigateur: Navigateur = navigateurReel): Promise<boolean> {
  if (!permis() || navigateur.marquePosee()) return false
  if (!(await navigateur.siteJoignable())) return false
  await navigateur.redemanderLesFichiers()
  if (!permis() || !navigateur.poserLaMarque()) return false
  navigateur.recharger()
  return true
}

/** À la demande du joueur (« Réessayer ») : recharge la page si le site répond. Vrai si elle se recharge. */
export async function rechargerSiPossible(permis: () => boolean, navigateur: Navigateur = navigateurReel): Promise<boolean> {
  if (!(await navigateur.siteJoignable())) return false
  await navigateur.redemanderLesFichiers()
  if (!permis()) return false
  navigateur.recharger()
  return true
}
