/**
 * Le tirage d'une Partie qui n'est pas celle du jour : un Entraînement (App.tsx) ou une Séance du Mode animation
 * (ModeAnimation.tsx). Les deux passent par ici pour écarter les mêmes paires (issue 226) :
 * - celles des dernières Parties retenues par l'appareil (issue 93) ;
 * - celles des Duels du jour des 10 derniers jours, aujourd'hui compris (issue 127) : le joueur, ou la salle, ne revoit
 *   pas un Duel qu'il vient de jouer, et celui d'aujourd'hui n'est pas dévoilé. La fin d'une Séance invite justement
 *   à le jouer.
 */
import { pairesDesDerniersJours, type Calendrier } from './calendrier.ts'
import { cleDuCode } from './duel.ts'
import { genererPartie, type Coefficients, type DuelTire } from './generateur.ts'
import type { GesteCalcule } from './geste.ts'
import type { SourceDeHasard } from './hasard.ts'
import { doitForcerUnDuelThematique, type DuelThematique } from './thematiques.ts'

export function tirerPartieLibre({
  gestes,
  thematiques,
  coefficients,
  partiesRecentes,
  calendrier,
  aujourdhui,
  duelsDuJour = [],
  toujoursUnThematique = false,
  hasard,
}: {
  gestes: GesteCalcule[]
  thematiques: DuelThematique[]
  coefficients: Coefficients
  /** Les paires des dernières Parties de l'appareil, une liste par Partie. */
  partiesRecentes: readonly (readonly string[])[]
  /** null s'il n'est pas arrivé : on tire sans lui, plutôt que d'empêcher de jouer. */
  calendrier: Calendrier | null
  aujourdhui: string
  /**
   * Les codes « idA>idB » du Duel du jour commencé sur l'appareil : ce que le calendrier ne dit pas s'il manque, ou s'il
   * a changé depuis avec une nouvelle version du jeu.
   */
  duelsDuJour?: readonly string[]
  /** Une Séance a toujours son Duel thématique ; un Entraînement, une fois sur deux, et jamais plus de 3 de suite sans. */
  toujoursUnThematique?: boolean
  hasard?: SourceDeHasard
}): DuelTire[] {
  return genererPartie({
    gestes,
    thematiques,
    coefficients,
    pairesRecentes: new Set([
      ...partiesRecentes.flat(),
      ...(calendrier ? pairesDesDerniersJours(calendrier, aujourdhui) : []),
      ...duelsDuJour.map(cleDuCode),
    ]),
    forcerThematique: toujoursUnThematique || doitForcerUnDuelThematique(partiesRecentes, thematiques),
    hasard,
  })
}
