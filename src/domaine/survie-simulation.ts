/**
 * Simuler des Survies pour vérifier la courbe de REGLES.survie face aux jalons du calibrage (PRD, section 4) :
 * premier Boss atteint par 76 % des Survies, Palier 3 par 21 %, Survie médiane de 7 Duels…
 *
 * Le joueur simulé réussit chaque Duel avec la chance que donnent les Taux d'erreur de production, lissés selon le
 * Rapport (régression du 05/12/2026). Pour chaque Survie tirée, on ne lance pas les dés Duel après Duel : on
 * multiplie les chances de réussite, ce qui donne directement la chance d'atteindre chaque Duel. Le résultat varie
 * bien moins d'une simulation à l'autre, et se prête même aux jalons rares (le Palier 5, 1 Survie sur 350).
 */
import { rapport } from './duel.ts'
import type { Coefficients } from './generateur.ts'
import type { GesteCalcule } from './geste.ts'
import { hasardReproductible } from './hasard.ts'
import type { DuelDePartie } from './partie.ts'
import { DUELS_PAR_PALIER, tirerDuelDeSurvie, type TourDesBoss } from './survie.ts'
import type { DuelThematique } from './thematiques.ts'

/** La chance de réussir un Duel selon son Rapport : réussite = 1 / (1 + e^−(0,18 + 0,69 × ln Rapport)). */
export const reussiteEstimee = (r: number): number => 1 / (1 + Math.exp(-(0.18 + 0.69 * Math.log(r))))

/**
 * Pour n de 0 à duelsParSurvie : la part des Survies qui gagnent au moins n Duels (n = 0 : toutes).
 * Le joueur simulé enchaîne ses Survies sur le même appareil : le tour des Boss thématiques passe de l'une à l'autre.
 */
export function partDesSurviesParScore(options: {
  gestes: GesteCalcule[]
  thematiques?: DuelThematique[]
  coefficients?: Coefficients
  survies: number
  duelsParSurvie: number
  graine: number
}): number[] {
  const hasard = hasardReproductible(options.graine)
  const parts = Array.from({ length: options.duelsParSurvie + 1 }, () => 0)
  let tourDesBoss: TourDesBoss = {}
  for (let s = 0; s < options.survies; s++) {
    const duels: DuelDePartie[] = []
    let chance = 1
    parts[0] += 1
    for (let index = 0; index < options.duelsParSurvie; index++) {
      const tire = tirerDuelDeSurvie({
        index,
        precedents: duels,
        gestes: options.gestes,
        thematiques: options.thematiques,
        coefficients: options.coefficients,
        tourDesBoss,
        hasard,
      })
      // Chaque Survie simulée tire tous ses Duels, même ceux qu'un vrai joueur n'atteindrait pas : le tour des Boss
      // avance donc un peu plus vite que dans le jeu, sans effet sur la courbe.
      tourDesBoss = tire.tourDesBoss
      duels.push(tire.duel)
      chance *= reussiteEstimee(rapport(tire.duel))
      parts[index + 1] += chance
    }
  }
  return parts.map((p) => p / options.survies)
}

export type JalonsDeSurvie = {
  premierBossAtteint: number
  premierBossBattu: number
  palier3Atteint: number
  palier4Atteint: number
  palier5Atteint: number
  premierTourDuPalier5Boucle: number
  /** Le score que la moitié des Survies atteignent. */
  scoreMedian: number
  /** Le score qu'une Survie sur 10 atteint. */
  scoreDu1Sur10: number
}

/** Les jalons du PRD, lus dans la part des Survies par score (partDesSurviesParScore). */
export function jalonsDeSurvie(parScore: readonly number[]): JalonsDeSurvie {
  // Atteindre le Duel n (à partir de 1), c'est avoir gagné les n − 1 Duels d'avant.
  const atteint = (duel: number) => parScore[duel - 1]
  const scoreAtteintPar = (part: number) => parScore.findLastIndex((p) => p >= part)
  return {
    premierBossAtteint: atteint(DUELS_PAR_PALIER),
    premierBossBattu: atteint(DUELS_PAR_PALIER + 1),
    palier3Atteint: atteint(2 * DUELS_PAR_PALIER + 1),
    palier4Atteint: atteint(3 * DUELS_PAR_PALIER + 1),
    palier5Atteint: atteint(4 * DUELS_PAR_PALIER + 1),
    premierTourDuPalier5Boucle: atteint(5 * DUELS_PAR_PALIER + 1),
    scoreMedian: scoreAtteintPar(0.5),
    scoreDu1Sur10: scoreAtteintPar(0.1),
  }
}
