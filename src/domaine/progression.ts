/**
 * La Progression (ADR 0009 ; vocabulaire dans CONTEXT.md) : ce qu'un joueur a accompli et appris, et que le Compte
 * garde pour le retrouver sur tous ses appareils. Elle vit dans la mémoire du navigateur (navigateur/memoire.ts) et,
 * pour un joueur connecté, dans la base du serveur (serveur/progression.ts) : la même forme des deux côtés.
 *
 * Elle est faite de **faits**, pas de totaux : « j'ai terminé le Duel du jour du 3 décembre, 8/10 », plutôt que
 * « Série de 5 ». Deux appareils qui ont joué chacun de leur côté pendant qu'ils ne se parlaient pas peuvent alors
 * se mettre d'accord sans rien perdre : deux longueurs de Série ne disent pas si les Séries se touchent, deux listes
 * de jours joués, réunies, donnent la vraie Série. La Série et la meilleure Série se recalculent (serie.ts).
 *
 * Les règles de fusion sont ici, en fonctions pures (ni navigateur ni stockage), pour que le serveur du Compte
 * applique exactement les mêmes. Chacune est de l'une de trois sortes :
 * - ce qui ne fait que grandir se **réunit** (le Carnet, les Parties du jour terminées, les jours protégés) ;
 * - un record se garde **au plus haut** (le record d'Entraînement, celui de Survie, la meilleure Série d'avant, les
 *   Jokers) ;
 * - un total se **recalcule** à partir des faits (la Série, la meilleure Série).
 * Réunir et garder le plus haut ont une qualité précieuse : fusionner deux fois, ou dans n'importe quel ordre, donne
 * le même résultat. Un envoi coupé par le réseau peut donc repartir tel quel la fois suivante, sans rien compter
 * deux fois (progression.test.ts le vérifie, règle par règle).
 *
 * Les Jokers sont le seul compromis : ils se dépensent, alors que « garder le plus haut » ne sait que monter. Un Joker
 * dépensé sur un appareil peut donc revenir après une synchronisation. C'est accepté (ADR 0009) : l'éviter
 * demanderait un journal de chaque Joker, pour un enjeu bien mince.
 *
 * Ce qui désigne un appareil ou un moment, et non le joueur, n'en fait pas partie et reste sur l'appareil : la Partie
 * du jour en cours de jeu, les paires et Conseils récents, le Rappel du matin, le jeton de Séance.
 */
import { gestesDuCode } from './duel.ts'
import { REGLES } from './regles.ts'
import { meilleureSerieDes, type FaitsDeSerie, type JokerDuPalier } from './serie.ts'

/**
 * Les réponses d'une Partie du jour terminée : ses 10 Duels tels que joués (codes « idA>idB ») et les 10 Gestes
 * choisis. De quoi montrer la grille et le Récapitulatif sur un autre appareil.
 */
export type ReponsesDuJour = { duels: readonly string[]; choix: readonly string[] }

/** Une Partie du jour terminée : le fait d'où se recalcule la Série. */
export type PartieDuJourTerminee = {
  /** Le jour de Paris (AAAA-MM-JJ). */
  jour: string
  /**
   * Le score, de 0 à 10. null pour un jour joué avant cette version du jeu : la mémoire n'en gardait que la date (et
   * pas même la date pour une Série plus ancienne que la version 3, gardée en nombre dans `meilleureSerieDAvant`).
   */
  score: number | null
  /**
   * Le serveur du Rang du jour a compté ce score. Il ne faut ni le renvoyer, ni comparer le joueur à lui-même dans
   * les Effectifs. (« compté au Rang », et pas « compte » tout court : le mot désigne désormais le Compte.)
   */
  compteAuRang: boolean
  /**
   * Les réponses, seulement pour la dernière Partie du jour (la fusion retire celles des jours d'avant), et seulement
   * en voyage entre un appareil et le Compte : l'appareil les range avec sa Partie du jour (memoire.ts), et le serveur
   * les efface le lendemain matin.
   */
  reponses?: ReponsesDuJour
}

export type Progression = {
  /** Une par jour, du plus ancien au plus récent. */
  partiesDuJour: readonly PartieDuJourTerminee[]
  /** Les jours manqués qu'un Joker a protégés (déjà dépensés), du plus ancien au plus récent ; jamais un jour joué. */
  joursProteges: readonly string[]
  /** Les Jokers en réserve, de 0 à REGLES.serie.jokersMaximum. */
  jokers: number
  /**
   * La meilleure Série d'avant les faits : celle de la mémoire de la version 3, qui n'en gardait qu'un nombre. Elle ne
   * change plus sur l'appareil ; la meilleure Série affichée est le plus haut entre elle et celle des jours joués.
   */
  meilleureSerieDAvant: number
  /** Le record d'Entraînement (score sur 10), null tant qu'aucun Entraînement n'est terminé. */
  recordEntrainement: number | null
  /**
   * Le record de Survie : le plus de Duels gagnés d'affilée, null tant qu'aucune Survie n'est terminée. Le Palier
   * atteint s'en déduit (survie.ts, palierAtteint) : un seul nombre à garder, et à fusionner.
   */
  recordSurvie: number | null
  /**
   * Le Carnet : les identifiants des Gestes découverts, dans l'ordre alphabétique. Un Geste retiré du catalogue y
   * reste (sans être compté) : s'il revient, il est de nouveau découvert (résolution de l'issue 109).
   */
  carnet: readonly string[]
}

export const PROGRESSION_VIDE: Progression = {
  partiesDuJour: [],
  joursProteges: [],
  jokers: 0,
  meilleureSerieDAvant: 0,
  recordEntrainement: null,
  recordSurvie: null,
  carnet: [],
}

/**
 * Deux Parties du même jour, terminées chacune sur un appareil (le joueur a joué sur les deux avant qu'ils ne se
 * parlent) : on n'en garde qu'une, la même quel que soit l'ordre. Celle que le Rang du jour a comptée l'emporte, pour
 * que le score affiché soit celui des Effectifs ; à égalité, le meilleur score ; et un score connu vaut mieux qu'un
 * score perdu (null). C'est « garder le plus haut » sur ces trois critères, pris dans cet ordre.
 * Les réponses suivent leur Partie : la grille affichée est toujours celle du score affiché. Si tout le reste est égal,
 * des réponses connues valent mieux que rien ; entre deux jeux de réponses, l'ordre alphabétique tranche (peu importe
 * lequel, pourvu que tous les appareils gardent le même).
 */
export function laPartieRetenue(a: PartieDuJourTerminee, b: PartieDuJourTerminee): PartieDuJourTerminee {
  if (a.compteAuRang !== b.compteAuRang) return a.compteAuRang ? a : b
  if (a.score !== b.score) return (b.score ?? -1) > (a.score ?? -1) ? b : a
  return enTexte(b.reponses) > enTexte(a.reponses) ? b : a
}

const enTexte = (reponses?: ReponsesDuJour): string => (reponses ? [...reponses.duels, ...reponses.choix].join() : '')

/** Une Partie du jour sans ses réponses. */
export const sansReponses = ({ jour, score, compteAuRang }: PartieDuJourTerminee): PartieDuJourTerminee => ({ jour, score, compteAuRang })

/** Une liste sans doublon, dans l'ordre alphabétique (pour les jours AAAA-MM-JJ, c'est l'ordre du calendrier). */
const reunir = (...listes: readonly (readonly string[])[]): string[] => [...new Set(listes.flat())].sort()

const auPlusHaut = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.max(a, b))

/**
 * La fusion de deux Progressions, l'une et l'autre complètes (celle de l'appareil et celle du Compte) :
 * - le Carnet : l'union des Gestes découverts ;
 * - les Parties du jour terminées : l'union des jours ; pour un jour joué des deux côtés, `laPartieRetenue` ; seule la
 *   dernière garde ses réponses ;
 * - les jours protégés : l'union, sauf les jours joués d'un côté ou de l'autre (un jour joué l'emporte sur le même
 *   jour protégé : le joueur a bel et bien joué ce jour-là) ;
 * - les Jokers, les records d'Entraînement et de Survie, et la meilleure Série d'avant : le plus haut.
 * Le résultat est rangé (listes triées, sans doublon) : fusionner avec la Progression vide range donc une Progression.
 */
export function fusionnerProgressions(a: Progression, b: Progression): Progression {
  const parJour = new Map<string, PartieDuJourTerminee>()
  for (const partie of [...a.partiesDuJour, ...b.partiesDuJour]) {
    const deja = parJour.get(partie.jour)
    parJour.set(partie.jour, deja ? laPartieRetenue(deja, partie) : partie)
  }
  const partiesDuJour = [...parJour.values()]
    .sort((x, y) => (x.jour < y.jour ? -1 : x.jour > y.jour ? 1 : 0))
    .map((partie, i, toutes) => (partie.reponses && i < toutes.length - 1 ? sansReponses(partie) : partie))
  return {
    partiesDuJour,
    joursProteges: reunir(a.joursProteges, b.joursProteges).filter((jour) => !parJour.has(jour)),
    jokers: Math.max(a.jokers, b.jokers),
    meilleureSerieDAvant: Math.max(a.meilleureSerieDAvant, b.meilleureSerieDAvant),
    recordEntrainement: auPlusHaut(a.recordEntrainement, b.recordEntrainement),
    recordSurvie: auPlusHaut(a.recordSurvie, b.recordSurvie),
    carnet: reunir(a.carnet, b.carnet),
  }
}

/**
 * Le Joker offert à la création du Compte, ajouté par le serveur juste après la toute première fusion (ADR 0009). Comme
 * les Jokers fusionnent au plus haut, en poser un sur un Compte vide n'apporterait rien à un joueur qui en a déjà un.
 * À un palier de 7 jours comme ici, un joueur qui a déjà le maximum ne gagne rien.
 */
export function offrirLeJoker(progression: Progression): { progression: Progression; joker: Exclude<JokerDuPalier, null> } {
  if (progression.jokers >= REGLES.serie.jokersMaximum) return { progression, joker: 'maximum' }
  return { progression: { ...progression, jokers: progression.jokers + 1 }, joker: 'gagne' }
}

/** Les faits dont se recalcule la Série (serie.ts). */
export const faitsDeSerie = (progression: Progression): FaitsDeSerie => ({
  joursJoues: progression.partiesDuJour.map((partie) => partie.jour),
  joursProteges: progression.joursProteges,
  jokers: progression.jokers,
})

/** La meilleure Série : la plus longue des jours joués, ou celle d'avant si elle était plus longue. */
export const meilleureSerie = (progression: Progression): number =>
  Math.max(progression.meilleureSerieDAvant, meilleureSerieDes(faitsDeSerie(progression)))

/** Des Gestes de plus dans le Carnet (ceux qui y sont déjà n'y changent rien). */
export const decouvrir = (progression: Progression, ids: readonly string[]): Progression => ({
  ...progression,
  carnet: reunir(progression.carnet, ids),
})

/** Les identifiants des Gestes de Duels écrits « idA>idB » (calendrier, mémoire de la Partie du jour). */
export const gestesDesDuels = (codes: readonly string[]): string[] =>
  reunir(codes.flatMap(gestesDuCode).filter((id) => id !== ''))

/**
 * Le Carnet de départ, une seule fois, à partir de ce que la mémoire savait avant d'avoir un Carnet (résolution de
 * l'issue 109) : les Gestes de chaque Partie du jour terminée, avec les Duels retenus par la mémoire ou, à défaut,
 * ceux du calendrier pour ce jour-là ; et ceux des Duels déjà révélés de la Partie du jour en cours (un Duel est révélé
 * dès qu'on y répond). Les Parties libres ne sont pas reprises : la mémoire retient leurs Duels dès le lancement, avant
 * toute révélation (et y range aussi les Séances), on ne peut donc pas savoir lesquels ont vraiment été révélés.
 * Un Carnet de départ exact a été préféré à un Carnet plus fourni.
 */
export function carnetDeDepart(sources: {
  partiesDuJour: readonly PartieDuJourTerminee[]
  /** La Partie du jour retenue par la mémoire (la dernière commencée), terminée ou non. */
  partieRetenue: { jour: string; duels?: readonly string[]; reponses: readonly string[] } | null
  /** Les Duels d'un jour dans le calendrier, ou null pour un jour qu'il ne couvre pas. */
  duelsDuCalendrier: (jour: string) => readonly string[] | null
}): string[] {
  const { partiesDuJour, partieRetenue, duelsDuCalendrier } = sources
  const duelsDu = (jour: string) =>
    (partieRetenue?.jour === jour ? partieRetenue.duels : undefined) ?? duelsDuCalendrier(jour) ?? []
  const terminees = partiesDuJour.flatMap((partie) => duelsDu(partie.jour))
  const enCours =
    partieRetenue && !partiesDuJour.some((partie) => partie.jour === partieRetenue.jour)
      ? duelsDu(partieRetenue.jour).slice(0, partieRetenue.reponses.length)
      : []
  return gestesDesDuels([...terminees, ...enCours])
}

/**
 * Une Progression relue (dans le stockage du navigateur, ou reçue par le serveur) : on ne fait jamais
 * confiance à ce qu'on relit. Ce qui n'a pas la bonne forme est écarté, les nombres sont ramenés à ce qui est
 * possible, et le tout est rangé. Une Progression illisible devient la Progression vide.
 */
export function lireProgression(brut: unknown): Progression {
  if (!estUnObjet(brut)) return PROGRESSION_VIDE
  const { nombreDeDuels, serie } = REGLES
  const parties = Array.isArray(brut.partiesDuJour) ? brut.partiesDuJour.filter(estUnObjet) : []
  return fusionnerProgressions(PROGRESSION_VIDE, {
    // Un jour joué dont le score est illisible reste un jour joué : perdre le score vaut mieux que casser la Série.
    partiesDuJour: parties.filter((p) => estUnJour(p.jour)).map((p) => {
      const reponses = lireReponses(p.reponses)
      return {
        jour: p.jour as string,
        score: entier(p.score, 0, nombreDeDuels),
        compteAuRang: p.compteAuRang === true,
        ...(reponses && { reponses }),
      }
    }),
    joursProteges: Array.isArray(brut.joursProteges) ? brut.joursProteges.filter(estUnJour) : [],
    jokers: entier(brut.jokers, 0, serie.jokersMaximum) ?? 0,
    meilleureSerieDAvant: entier(brut.meilleureSerieDAvant, 0, Number.MAX_SAFE_INTEGER) ?? 0,
    recordEntrainement: entier(brut.recordEntrainement, 0, nombreDeDuels),
    // Une Progression d'avant la Survie n'a pas de record de Survie : null.
    recordSurvie: entier(brut.recordSurvie, 0, Number.MAX_SAFE_INTEGER),
    carnet: Array.isArray(brut.carnet) ? brut.carnet.filter(estUnIdentifiant) : [],
  })
}

/**
 * Les réponses d'une Partie du jour, ou null si elles ne sont pas complètes et cohérentes : 10 Duels « idA>idB », et
 * pour chacun l'un de ses deux Gestes. Une grille à trous serait pire que pas de grille.
 */
export function lireReponses(brut: unknown): ReponsesDuJour | null {
  if (!estUnObjet(brut) || !Array.isArray(brut.duels) || !Array.isArray(brut.choix)) return null
  const { duels, choix } = brut as { duels: unknown[]; choix: unknown[] }
  if (duels.length !== REGLES.nombreDeDuels || choix.length !== REGLES.nombreDeDuels) return null
  const coherentes = duels.every((code, i) => {
    const gestes = typeof code === 'string' ? code.split('>') : []
    return gestes.length === 2 && gestes.every(estUnIdentifiant) && gestes.includes(choix[i] as string)
  })
  return coherentes ? { duels: duels as string[], choix: choix as string[] } : null
}

const estUnObjet = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
export const estUnJour = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)
/** Un identifiant de Geste : des minuscules, des chiffres et des tirets (« steak-boeuf »). */
const estUnIdentifiant = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9-]{1,80}$/.test(x)
/** Un nombre entier ramené entre min et max (arrondi vers le bas), ou null s'il n'y a pas de nombre. */
function entier(x: unknown, min: number, max: number): number | null {
  if (typeof x !== 'number' || !Number.isFinite(x)) return null
  return Math.min(max, Math.max(min, Math.floor(x)))
}
