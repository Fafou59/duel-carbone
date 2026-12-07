/**
 * La Série et ses Jokers (issue 108 ; PRD, lignes Série et Joker ; vocabulaire dans CONTEXT.md).
 *
 * La Série, c'est le nombre de Duels du jour terminés d'affilée. Un Joker la protège d'un jour manqué : on en gagne
 * un à chaque palier de 7 jours de Série, on en garde 3 au plus. Il sert tout seul, un par jour manqué, et seulement
 * s'il sauve la Série : s'il manque plus de jours que de Jokers, la Série retombe à zéro et les Jokers restent.
 * Un jour protégé ne casse pas la Série, mais ne la fait pas avancer (10 jours joués, un protégé, un joué : 11).
 *
 * Rien n'est retenu « en cours de route » : la Série se recalcule à chaque fois à partir de faits simples (les jours
 * joués, les jours protégés, le nombre de Jokers). C'est ce que garde la mémoire du navigateur, et ce que le Compte
 * pourra réunir d'un appareil à l'autre (ADR 0009) : deux listes de jours se fusionnent sans peine, une longueur non.
 *
 * Les jours sont ceux de Paris (AAAA-MM-JJ, voir jour.ts) : le jour change à minuit, heure de Paris, quel que soit le
 * fuseau de l'appareil. Des fonctions pures, sans navigateur : les tests les essaient à n'importe quelle date.
 */
import { decalerJour } from './jour.ts'
import { REGLES } from './regles.ts'

/** Ce dont tout se recalcule. */
export type FaitsDeSerie = {
  /** Les jours dont le Duel du jour a été terminé. */
  joursJoues: readonly string[]
  /** Les jours manqués qu'un Joker a protégés (déjà dépensés). */
  joursProteges: readonly string[]
  /** Les Jokers en réserve. */
  jokers: number
}

/** La Série vue un jour donné. */
export type Serie = {
  /** Les Duels du jour terminés d'affilée, celui de ce jour compris s'il est joué ; 0 si la Série est cassée. */
  actuelle: number
  /**
   * Les jours manqués, juste avant ce jour, que des Jokers protègent (du plus ancien au plus récent). Ils ne sont
   * dépensés pour de bon que lorsque le Duel de ce jour est terminé : un joueur qui ne revient que le surlendemain
   * a manqué un jour de plus, et ses Jokers ne servent que s'ils suffisent encore. Vide si ce jour est joué.
   */
  joursProteges: string[]
  /** Les Jokers qui restent, une fois ceux-là comptés. */
  jokers: number
}

/** Ce que gagne le joueur en terminant son Duel du jour : un Joker, rien (il en a déjà le maximum), ou pas de palier. */
export type JokerDuPalier = 'gagne' | 'maximum' | null

/**
 * La Série au jour `aujourdhui`, en remontant le temps jour par jour : un jour joué compte, un jour protégé se saute,
 * un jour manqué l'arrête. Si `aujourdhui` n'est pas encore joué, les jours manqués juste avant lui peuvent être
 * protégés par les Jokers en réserve, s'ils sont assez nombreux pour tous les couvrir.
 */
export function serieDu(faits: FaitsDeSerie, aujourdhui: string): Serie {
  const joues = new Set(faits.joursJoues)
  const proteges = new Set(faits.joursProteges)
  const cassee: Serie = { actuelle: 0, joursProteges: [], jokers: faits.jokers }
  // Le plus ancien jour joué : avant lui, il n'y a plus rien à compter (les jours s'écrivent AAAA-MM-JJ, l'ordre
  // alphabétique est donc l'ordre du calendrier).
  const premier = faits.joursJoues.reduce((plusAncien, jour) => (jour < plusAncien ? jour : plusAncien), aujourdhui)

  let jour = decalerJour(aujourdhui, -1)
  const aProteger: string[] = []
  if (!joues.has(aujourdhui)) {
    // Les jours manqués depuis la dernière fois : il faut un Joker pour chacun, sinon la Série est cassée.
    while (jour >= premier && !joues.has(jour) && !proteges.has(jour)) {
      aProteger.unshift(jour)
      if (aProteger.length > faits.jokers) return cassee
      jour = decalerJour(jour, -1)
    }
  }

  let actuelle = joues.has(aujourdhui) ? 1 : 0
  while (jour >= premier) {
    if (joues.has(jour)) actuelle += 1
    else if (!proteges.has(jour)) break
    jour = decalerJour(jour, -1)
  }
  // Aucun jour joué derrière les jours manqués : il n'y a pas de Série à sauver, les Jokers restent.
  if (actuelle === 0) return cassee
  return { actuelle, joursProteges: aProteger, jokers: faits.jokers - aProteger.length }
}

/**
 * Le Duel du jour `jour` est terminé : les Jokers qui sauvent la Série sont dépensés (leurs jours deviennent des
 * jours protégés), le jour s'ajoute aux jours joués, puis, si la Série atteint un palier (7, 14, 21…), un Joker
 * est gagné, sauf si le joueur en a déjà le maximum. Un jour déjà joué ne change rien.
 */
export function terminerLeJour(faits: FaitsDeSerie, jour: string): { faits: FaitsDeSerie; joker: JokerDuPalier } {
  if (faits.joursJoues.includes(jour)) return { faits, joker: null }
  const avant = serieDu(faits, jour)
  const apres: FaitsDeSerie = {
    joursJoues: [...faits.joursJoues, jour].sort(),
    joursProteges: [...faits.joursProteges, ...avant.joursProteges].sort(),
    jokers: avant.jokers,
  }
  const { palierDuJoker, jokersMaximum } = REGLES.serie
  if (serieDu(apres, jour).actuelle % palierDuJoker !== 0) return { faits: apres, joker: null }
  if (apres.jokers >= jokersMaximum) return { faits: apres, joker: 'maximum' }
  return { faits: { ...apres, jokers: apres.jokers + 1 }, joker: 'gagne' }
}

/**
 * À la mise en production des Jokers, une seule fois : un Joker par tranche de 7 jours de la Série en cours, 3 au
 * plus. Un joueur fidèle ne repart pas de zéro.
 */
export function jokersDeLancement(serieEnCours: number): number {
  const { palierDuJoker, jokersMaximum } = REGLES.serie
  return Math.min(jokersMaximum, Math.floor(Math.max(0, serieEnCours) / palierDuJoker))
}

/** Les jours d'une Série sans trou qui finit le jour `dernier` (pour retrouver la Série d'avant les Jokers). */
export function joursDeSuite(dernier: string, longueur: number): string[] {
  return Array.from({ length: Math.max(0, longueur) }, (_, i) => decalerJour(dernier, i - longueur + 1))
}

/**
 * La plus longue Série que racontent ces faits, du premier jour joué au dernier : c'est la meilleure Série, recalculée
 * (rien à retenir à part). Même règle que `serieDu` : un jour joué compte, un jour protégé se saute, un jour manqué
 * l'arrête. Les Jokers en réserve n'y sont pour rien : ils ne protègent que les jours manqués juste avant aujourd'hui,
 * et la Série en cours, qui en tient compte, est comparée à part.
 */
export function meilleureSerieDes(faits: FaitsDeSerie): number {
  const joues = [...new Set(faits.joursJoues)].sort()
  const proteges = new Set(faits.joursProteges)
  // Entre deux jours joués, la Série continue si tous les jours qui les séparent sont protégés (ou s'il n'y en a pas).
  const toutProtegeEntre = (avant: string, apres: string) => {
    for (let jour = decalerJour(avant, 1); jour < apres; jour = decalerJour(jour, 1)) if (!proteges.has(jour)) return false
    return true
  }
  let meilleure = 0
  let enCours = 0
  let precedent: string | null = null
  for (const jour of joues) {
    enCours = precedent !== null && toutProtegeEntre(precedent, jour) ? enCours + 1 : 1
    meilleure = Math.max(meilleure, enCours)
    precedent = jour
  }
  return meilleure
}
