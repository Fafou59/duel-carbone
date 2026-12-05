/**
 * La mémoire du jeu, sur l'appareil du joueur (localStorage) : son meilleur score et les paires
 * de ses dernières Parties libres, sa Partie du jour (pour la reprendre ou revoir son résultat),
 * sa série (les jours joués, ses Jokers et les jours qu'ils ont protégés) et les derniers Conseils de fin de Partie qu'il a vus. Pas de compte, pas de cookie, aucune donnée personnelle. Seuls les choix de la Partie du jour partent,
 * une fois, au serveur du Rang du jour (rang-du-jour.ts), qui n'en garde que le score.
 *
 * Le stockage peut manquer (navigation privée stricte), refuser d'écrire (mémoire pleine)
 * ou contenir n'importe quoi (version ancienne, modification à la main) :
 * dans tous ces cas, le jeu continue, simplement sans mémoire.
 */
import { CONSEILS_RECENTS } from '../domaine/conseils.ts'
import { REGLES } from '../domaine/regles.ts'
import { decalerJour, jourDeParis, joursEntre, PREMIER_JOUR } from '../domaine/jour.ts'
import { jokersDeLancement, joursDeSuite, serieDu, terminerLeJour, type JokerDuPalier } from '../domaine/serie.ts'
import { PARTIES_MEMORISEES } from './taille-memoire.ts'

export { PARTIES_MEMORISEES }

/** Le strict nécessaire d'un stockage : lire et écrire du texte. localStorage convient. */
export type Stockage = Pick<Storage, 'getItem' | 'setItem'>

export const CLE_MEMOIRE = 'duel-carbone/memoire'

/**
 * La Partie du jour en cours ou terminée : ses Duels (codes « a>b »), les réponses données (pour la reprise)
 * et le score final. Les Duels sont retenus tels que joués : si une nouvelle version du jeu change le calendrier
 * (#16), la reprise, la grille et le Récapitulatif restent ceux de la Partie réellement jouée.
 * Absents d'une Partie commencée avant cette règle : on se rabat alors sur le calendrier.
 * `compte` : le serveur du Rang du jour a compté ce score (on le retire alors des Effectifs, pour ne comparer
 * le joueur qu'aux autres). Absent si l'envoi a échoué ou n'a pas eu lieu.
 * `conseil` : le Conseil montré à la fin, pour remontrer le même quand le joueur revoit son résultat.
 */
type DuJour = { jour: string; duels?: string[]; reponses: string[]; score: number | null; compte?: true; conseil?: string }

/**
 * Ce qui est enregistré. Le numéro de version permet de faire évoluer le format sans tout casser :
 * la version 2 (Partie du jour, série) garde le record et les paires récentes de la version 1.
 * Les Conseils récents s'y sont ajoutés sans changer de version : absents, la liste est simplement vide.
 *
 * La version 3 (les Jokers, issue 108) ne retient plus la série comme « longueur + dernier jour », mais comme des
 * faits : les jours joués, les jours protégés par un Joker, et le nombre de Jokers. La série se recalcule à partir
 * d'eux (domaine/serie.ts). C'est le format que le Compte réunira d'un appareil à l'autre (ADR 0009) : le lot qui
 * l'ouvre n'aura qu'à ajouter le score de chaque jour joué.
 */
type Contenu = {
  version: 3
  meilleurScore: number | null
  partiesRecentes: string[][]
  duJour: DuJour | null
  /** Les jours dont le Duel du jour a été terminé (AAAA-MM-JJ, du plus ancien au plus récent). */
  joursJoues: string[]
  /** Les jours manqués qu'un Joker a protégés (du plus ancien au plus récent). */
  joursProteges: string[]
  /** Les Jokers en réserve (de 0 à REGLES.serie.jokersMaximum). */
  jokers: number
  /** Le premier Joker gagné a été expliqué à l'écran de fin (on ne le réexplique plus). */
  jokerExplique: boolean
  meilleureSerie: number
  /** Les identifiants des Conseils vus dans les dernières Parties (du plus ancien au plus récent). */
  conseilsRecents: string[]
}

const VIDE: Contenu = {
  version: 3,
  meilleurScore: null,
  partiesRecentes: [],
  duJour: null,
  joursJoues: [],
  joursProteges: [],
  jokers: 0,
  jokerExplique: false,
  meilleureSerie: 0,
  conseilsRecents: [],
}

/** La série vue un jour donné, telle que l'affichent l'accueil et l'écran de fin. */
export type SerieDuJoueur = {
  /** La série en cours (0 après un jour manqué que rien n'a protégé). */
  actuelle: number
  meilleure: number
  /** Les Jokers en réserve, une fois comptés ceux qui protègent les jours manqués juste avant aujourd'hui. */
  jokers: number
  /**
   * Les jours manqués juste avant aujourd'hui que des Jokers protègent (le Duel du jour n'est pas encore joué) :
   * « 🃏 Ton Joker a protégé ta Série hier ». Vide sinon.
   */
  joursProteges: string[]
}

/** Ce que la fin du Duel du jour a changé aux Jokers, pour l'écran de fin. */
export type FinDuJour = {
  /** Un Joker gagné au palier, rien car le joueur en a déjà le maximum, ou pas de palier. */
  joker: JokerDuPalier
  /** Le premier Joker gagné : l'écran de fin explique à quoi il sert. */
  expliquer: boolean
}

export type Memoire = {
  /** Le record de la Partie libre. */
  meilleurScore: () => number | null
  pairesRecentes: () => Set<string>
  /** Les mêmes paires, Partie par Partie (de la plus ancienne à la plus récente). */
  partiesRecentes: () => string[][]
  enregistrerScore: (score: number) => void
  /** Retient les paires (cleDePaire) d'une Partie libre qui commence. */
  enregistrerPartie: (paires: string[]) => void
  /** La Partie du jour de ce jour-là, en cours ou terminée (null si elle n'a pas commencé). */
  partieDuJour: (
    jour: string,
  ) => { duels?: string[]; reponses: string[]; score: number | null; compte?: true; conseil?: string } | null
  /** Retient les Duels de la Partie du jour qui commence (sans remplacer ceux d'une Partie déjà commencée). */
  commencerPartieDuJour: (jour: string, duels: string[]) => void
  /** Retient une réponse de la Partie du jour, dès qu'elle est donnée (une Partie de la veille est oubliée). */
  enregistrerReponseDuJour: (jour: string, idChoisi: string) => void
  /**
   * La Partie du jour est terminée : son score, et la série qui avance d'un jour (les Jokers qui la sauvent sont
   * dépensés, celui d'un palier est gagné). Rend ce qui a changé aux Jokers, pour l'écran de fin.
   */
  terminerPartieDuJour: (jour: string, score: number) => FinDuJour
  /** Le serveur du Rang du jour a compté le score de la Partie du jour de ce jour-là. */
  noterScoreCompte: (jour: string) => void
  /** Les Conseils vus dans les dernières Parties, à ne pas remontrer tout de suite. */
  conseilsRecents: () => string[]
  /**
   * Retient le Conseil montré en fin de Partie (une seule fois s'il est revu aussitôt) ; avec le jour d'un Duel du
   * jour, aussi comme Conseil de ce Duel-là.
   */
  noterConseil: (id: string, jourDuDuel?: string) => void
  /** La série actuelle (0 après un jour manqué que rien n'a protégé), la meilleure série et les Jokers. */
  serie: (aujourdhui: string) => SerieDuJoueur
}

/**
 * `quelJour` : le jour qu'il est (heure de Paris), remplaçable dans les tests. La mémoire ne s'en sert qu'une fois,
 * pour passer un ancien format au nouveau (les Jokers de la mise en production dépendent de la série *en cours*).
 */
export function creerMemoire(
  stockage: Stockage | null = stockageDuNavigateur(),
  quelJour: () => string = () => jourDeParis(new Date()),
): Memoire {
  const lire = (): Contenu => {
    try {
      const brut: unknown = JSON.parse(stockage?.getItem(CLE_MEMOIRE) ?? 'null')
      const contenu = valider(brut, quelJour)
      // Un ancien format vient d'être converti : on l'écrit aussitôt, pour que la conversion (et les Jokers de la
      // mise en production) n'ait lieu qu'une seule fois.
      if (estUnObjet(brut) && brut.version !== 3) ecrire(contenu)
      return contenu
    } catch {
      return VIDE
    }
  }
  const ecrire = (contenu: Contenu) => {
    try {
      stockage?.setItem(CLE_MEMOIRE, JSON.stringify(contenu))
    } catch {
      // Écriture refusée : tant pis, le jeu continue sans mémoire.
    }
  }

  return {
    meilleurScore: () => lire().meilleurScore,
    pairesRecentes: () => new Set(lire().partiesRecentes.flat()),
    partiesRecentes: () => lire().partiesRecentes,
    enregistrerScore: (score) => {
      const contenu = lire()
      if (contenu.meilleurScore === null || score > contenu.meilleurScore) ecrire({ ...contenu, meilleurScore: score })
    },
    enregistrerPartie: (paires) => {
      const contenu = lire()
      const partiesRecentes = [...contenu.partiesRecentes, paires].slice(-PARTIES_MEMORISEES)
      ecrire({ ...contenu, partiesRecentes })
    },
    partieDuJour: (jour) => {
      const { duJour } = lire()
      if (duJour?.jour !== jour) return null
      return {
        ...(duJour.duels && { duels: duJour.duels }),
        reponses: duJour.reponses,
        score: duJour.score,
        ...(duJour.compte && { compte: true }),
        ...(duJour.conseil && { conseil: duJour.conseil }),
      }
    },
    commencerPartieDuJour: (jour, duels) => {
      const contenu = lire()
      if (contenu.duJour?.jour === jour && contenu.duJour.duels) return
      const enCours = contenu.duJour?.jour === jour ? contenu.duJour : { jour, reponses: [], score: null }
      ecrire({ ...contenu, duJour: { ...enCours, duels } })
    },
    enregistrerReponseDuJour: (jour, idChoisi) => {
      const contenu = lire()
      const enCours = contenu.duJour?.jour === jour ? contenu.duJour : { jour, reponses: [], score: null }
      if (enCours.score !== null) return
      ecrire({ ...contenu, duJour: { ...enCours, reponses: [...enCours.reponses, idChoisi] } })
    },
    terminerPartieDuJour: (jour, score) => {
      const contenu = lire()
      const enCours = contenu.duJour?.jour === jour ? contenu.duJour : null
      const reponses = enCours?.reponses ?? []
      const { faits, joker } = terminerLeJour(contenu, jour)
      const expliquer = joker === 'gagne' && !contenu.jokerExplique
      ecrire({
        ...contenu,
        duJour: {
          jour,
          ...(enCours?.duels && { duels: enCours.duels }),
          reponses,
          score,
          // Le Conseil peut être noté juste avant (l'écran de fin s'affiche dans le même temps) : on le garde.
          ...(enCours?.conseil && { conseil: enCours.conseil }),
        },
        joursJoues: faits.joursJoues as string[],
        joursProteges: faits.joursProteges as string[],
        jokers: faits.jokers,
        jokerExplique: contenu.jokerExplique || expliquer,
        meilleureSerie: Math.max(contenu.meilleureSerie, serieDu(faits, jour).actuelle),
      })
      return { joker, expliquer }
    },
    noterScoreCompte: (jour) => {
      const contenu = lire()
      if (contenu.duJour?.jour === jour) ecrire({ ...contenu, duJour: { ...contenu.duJour, compte: true } })
    },
    conseilsRecents: () => lire().conseilsRecents,
    noterConseil: (id, jourDuDuel) => {
      const contenu = lire()
      const dejaNote = contenu.conseilsRecents.at(-1) === id
      const conseilsRecents = dejaNote ? contenu.conseilsRecents : [...contenu.conseilsRecents, id].slice(-CONSEILS_RECENTS)
      const duJour =
        jourDuDuel !== undefined && contenu.duJour?.jour === jourDuDuel ? { ...contenu.duJour, conseil: id } : contenu.duJour
      ecrire({ ...contenu, conseilsRecents, duJour })
    },
    serie: (aujourdhui) => {
      const contenu = lire()
      const { actuelle, jokers, joursProteges } = serieDu(contenu, aujourdhui)
      return { actuelle, meilleure: Math.max(contenu.meilleureSerie, actuelle), jokers, joursProteges }
    },
  }
}

const estUnObjet = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

/**
 * On ne fait jamais confiance à ce qu'on relit : tout ce qui n'a pas la forme attendue est ignoré.
 * Un contenu d'avant la version 3 est converti : les jours de sa série en cours se retrouvent (ils se suivent, il
 * n'y avait pas encore de Joker), et il reçoit les Jokers de la mise en production (un par tranche de 7 jours de
 * cette série, si elle est toujours en cours aujourd'hui).
 */
function valider(brut: unknown, quelJour: () => string): Contenu {
  if (!estUnObjet(brut)) return VIDE
  const { meilleurScore, partiesRecentes, duJour, meilleureSerie, conseilsRecents } = brut
  const nombre = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
  const jour = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)
  const textes = (x: unknown): x is string[] => Array.isArray(x) && x.every((t) => typeof t === 'string')
  // Une liste de jours, sans doublon et dans l'ordre du calendrier ; tout ce qui n'est pas un jour est écarté.
  const jours = (x: unknown): string[] => (Array.isArray(x) ? [...new Set(x.filter(jour))].sort() : [])
  const objet = (x: unknown): Record<string, unknown> | null => (estUnObjet(x) ? x : null)
  const partiesValides = Array.isArray(partiesRecentes) && partiesRecentes.every(textes)
  const j = objet(duJour)
  const { jokersMaximum } = REGLES.serie
  const serie =
    brut.version === 3
      ? {
          joursJoues: jours(brut.joursJoues),
          joursProteges: jours(brut.joursProteges),
          jokers: nombre(brut.jokers) ? Math.min(jokersMaximum, Math.max(0, Math.floor(brut.jokers))) : 0,
          jokerExplique: brut.jokerExplique === true,
        }
      : serieDAvantLesJokers(objet(brut.serie), quelJour())
  return {
    version: 3,
    meilleurScore: nombre(meilleurScore) ? meilleurScore : null,
    partiesRecentes: partiesValides ? (partiesRecentes as string[][]) : [],
    duJour:
      j && jour(j.jour) && textes(j.reponses) && (j.score === null || nombre(j.score))
        ? {
            jour: j.jour,
            ...(textes(j.duels) && { duels: j.duels }),
            reponses: j.reponses,
            score: j.score as number | null,
            ...(j.compte === true && { compte: true as const }),
            ...(typeof j.conseil === 'string' && { conseil: j.conseil }),
          }
        : null,
    ...serie,
    meilleureSerie: nombre(meilleureSerie) ? meilleureSerie : 0,
    conseilsRecents: textes(conseilsRecents) ? conseilsRecents.slice(-CONSEILS_RECENTS) : [],
  }
}

/**
 * La série d'une mémoire d'avant les Jokers (version 2 : `{ longueur, dernierJour }`) : ses jours se suivent, on
 * les retrouve donc tous. Une longueur absurde (modifiée à la main) est ramenée à ce qui est possible depuis le
 * premier Duel du jour. Les Jokers de la mise en production ne vont qu'à une série encore en cours.
 */
function serieDAvantLesJokers(serie: Record<string, unknown> | null, aujourdhui: string) {
  const sans = { joursJoues: [], joursProteges: [], jokers: 0, jokerExplique: false }
  const { longueur, dernierJour } = serie ?? {}
  if (typeof longueur !== 'number' || !Number.isFinite(longueur)) return sans
  if (typeof dernierJour !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dernierJour)) return sans
  const possible = Math.max(0, joursEntre(PREMIER_JOUR, dernierJour) + 1)
  const n = Math.min(Math.max(0, Math.floor(longueur)), possible)
  const enCours = dernierJour === aujourdhui || dernierJour === decalerJour(aujourdhui, -1)
  return { ...sans, joursJoues: joursDeSuite(dernierJour, n), jokers: jokersDeLancement(enCours ? n : 0) }
}

/** Le simple fait de lire window.localStorage peut lever une erreur (cookies bloqués, par exemple). */
/** Le localStorage du navigateur, ou rien s'il est inaccessible (navigation privée stricte). */
export function stockageDuNavigateur(): Stockage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}
