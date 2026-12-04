/**
 * La mémoire durable (#160) : demander au navigateur de ne pas vider la mémoire du jeu (memoire.ts) quand il fait
 * de la place. Sans cette demande, le navigateur peut l'effacer de lui-même (appareil presque plein, site peu
 * visité), et avec elle la série, le record et la Partie du jour. C'est le filet sans compte, utile à tous les joueurs.
 *
 * Chaque navigateur répond à sa façon (vérifié le 04/12) :
 * - Chrome, Edge et Safari décident en silence, sans rien montrer au joueur. Leur réponse évolue : ils disent plus
 *   volontiers oui à un jeu installé, souvent ouvert ou mis en favori. On redemande donc à chaque fin de Duel du
 *   jour, tant que ce n'est pas accordé : cela ne coûte rien et ne se voit pas ;
 * - Firefox affiche une fenêtre « Autoriser / Ne pas autoriser ». On ne la montre qu'une fois par appareil, jamais
 *   au lancement : à la fin du Duel du jour, quand le joueur vient de voir sa série avancer.
 *
 * Rien n'est envoyé, et le jeu ne change pas si le navigateur refuse, ne sait pas faire, ou tombe en panne.
 *
 * Le navigateur est passé en paramètre (« Environnement ») plutôt que lu directement, comme pour partager.ts :
 * les tests peuvent ainsi simuler Chrome, Firefox, un vieux navigateur, un refus ou une panne.
 */
import { stockageDuNavigateur, type Stockage } from './memoire.ts'

export type Environnement = {
  /** La mémoire est-elle déjà durable ? (navigator.storage.persisted, absent des vieux navigateurs.) */
  estDurable?: () => Promise<boolean>
  /** Demande au navigateur de rendre la mémoire durable ; vrai s'il accepte (navigator.storage.persist). */
  rendreDurable?: () => Promise<boolean>
  /** Le navigateur répond par une fenêtre montrée au joueur (Firefox), et non en silence. */
  avecFenetre: boolean
  /** Là où l'on retient que la fenêtre a déjà été montrée, à part de la mémoire du jeu. */
  stockage: Stockage | null
}

/**
 * Ce qui s'est passé : la mémoire était déjà durable, le navigateur a accepté ou refusé, ou l'on n'a rien demandé
 * (navigateur qui ne sait pas faire, fenêtre de Firefox déjà montrée, panne).
 */
export type ResultatDemande = 'deja' | 'accordee' | 'refusee' | 'sans-demande'

export const CLE_MEMOIRE_DURABLE = 'duel-carbone/memoire-durable'

/** À lancer à la première fin du Duel du jour. Ne lève jamais d'erreur : au pire, rien ne se passe. */
export async function demanderMemoireDurable(env: Environnement = environnementReel()): Promise<ResultatDemande> {
  if (!env.rendreDurable) return 'sans-demande'
  try {
    // D'abord vérifier : inutile de redemander ce qui est déjà accordé (et, sur Firefox, de remontrer la fenêtre).
    if (await env.estDurable?.()) return 'deja'
    // Firefox : une seule fenêtre par appareil. On note qu'elle a été montrée avant de l'ouvrir (le joueur peut
    // fermer l'onglet sans répondre) ; si l'on ne peut rien noter (navigation privée), on ne la montre pas du tout,
    // pour ne pas la remontrer chaque jour.
    if (env.avecFenetre && !noterLaFenetre(env.stockage)) return 'sans-demande'
    return (await env.rendreDurable()) ? 'accordee' : 'refusee'
  } catch {
    // Panne du navigateur : tant pis, la mémoire reste ce qu'elle était.
    return 'sans-demande'
  }
}

/** Retient que la fenêtre de Firefox est montrée ; faux si elle l'a déjà été, ou si l'on ne peut pas le retenir. */
function noterLaFenetre(stockage: Stockage | null): boolean {
  try {
    if (!stockage || stockage.getItem(CLE_MEMOIRE_DURABLE) === 'demandee') return false
    stockage.setItem(CLE_MEMOIRE_DURABLE, 'demandee')
    return true
  } catch {
    return false
  }
}

/**
 * Firefox se reconnaît à « Firefox/ » dans son agent utilisateur, sur ordinateur comme sur Android. Firefox sur
 * iPhone (« FxiOS ») n'en a pas : il fonctionne comme Safari, sans fenêtre.
 */
export const afficheUneFenetre = (userAgent: string): boolean => /Firefox\//.test(userAgent)

function environnementReel(): Environnement {
  // navigator.storage manque sur les vieux navigateurs, et hors d'une adresse sécurisée (https).
  const storage: StorageManager | undefined = typeof navigator === 'undefined' ? undefined : navigator.storage
  return {
    estDurable: storage?.persisted ? () => storage.persisted() : undefined,
    rendreDurable: storage?.persist ? () => storage.persist() : undefined,
    avecFenetre: afficheUneFenetre(typeof navigator === 'undefined' ? '' : navigator.userAgent),
    stockage: stockageDuNavigateur(),
  }
}
