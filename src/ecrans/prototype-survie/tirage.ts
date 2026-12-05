/**
 * PROTOTYPE (jetable, branche prototype/survie-ecrans, issue 168) : un tirage simplifié de la Survie, juste assez
 * fidèle au PRD (docs/prd-survie.md, section 4) pour jouer de vrais Duels. Pas de Coefficient d'équilibrage ni de tour
 * des Duels thématiques : la construction (issue 169) écrira le vrai, dans src/domaine.
 */
import { difficulteAttendue, type Difficulte } from '../../domaine/difficulte.ts'
import { cleDePaire, estBonChoix, moinsEmetteur, plusEmetteur, rapport } from '../../domaine/duel.ts'
import { pairesJouables, type Candidat } from '../../domaine/generateur.ts'
import type { DuelDePartie } from '../../domaine/partie.ts'
import type { LigneRecapitulatif } from '../../domaine/recapitulatif.ts'
import { REGLES } from '../../domaine/regles.ts'
import { positionDuDuelThematique, redigerTexte } from '../../domaine/thematiques.ts'
import { DUELS_THEMATIQUES } from '../../donnees/duels-thematiques.ts'
import { GESTES_CALCULES, gesteCalcule } from '../../donnees/index.ts'

/** La courbe du PRD : la tranche (1 à 10) de chacun des 6 Duels d'un Palier, Boss compris. Le Palier 5 se répète. */
const COURBE = [
  [1, 1, 2, 2, 3, 4],
  [2, 3, 3, 4, 4, 5],
  [4, 5, 5, 6, 6, 7],
  [6, 7, 7, 8, 8, 9],
  [7, 8, 8, 9, 9, 10],
]

export const DUELS_PAR_PALIER = 6

/** Le Palier (1, 2, 3…) du Duel n° i (à partir de 0). Le numéro continue de monter quand le Palier 5 se répète. */
export const palierDu = (i: number): number => Math.floor(i / DUELS_PAR_PALIER) + 1
/** La place du Duel dans son Palier : 0 à 4, puis 5 pour le Boss. */
export const placeDansLePalier = (i: number): number => i % DUELS_PAR_PALIER
export const estBoss = (i: number): boolean => placeDansLePalier(i) === DUELS_PAR_PALIER - 1
export const trancheDu = (i: number): number => COURBE[Math.min(palierDu(i), 5) - 1][placeDansLePalier(i)]
export const difficulteDu = (i: number): Difficulte => difficulteAttendue(trancheDu(i) - 1)

let paires: Candidat[] | null = null
const toutesLesPaires = () => (paires ??= pairesJouables(GESTES_CALCULES))

const natures = (d: DuelDePartie) => [d.a.nature, d.b.nature].sort().join('|')

/** Les Duels thématiques admis en Boss à ce Palier (moyen ou difficile, puis difficile ou ultime). */
function thematiquesDuPalier(palier: number) {
  const admises: Difficulte[] = palier <= 2 ? ['moyen', 'difficile'] : ['difficile', 'ultime']
  return DUELS_THEMATIQUES.filter((t) => {
    const r = rapport({ a: gesteCalcule(t.a), b: gesteCalcule(t.b) })
    const position = positionDuDuelThematique(r)
    return position >= 0 && admises.includes(difficulteAttendue(position))
  })
}

export type ForcerBoss = 'thematique' | 'hasard' | undefined

/** Tire le Duel n° i, d'après les Duels déjà joués. */
export function tirerDuel(i: number, avant: DuelDePartie[], forcer: ForcerBoss = undefined): DuelDePartie {
  const hasard = Math.random
  const vus = new Set(avant.flatMap((d) => [d.a.id, d.b.id]))
  const cles = new Set(avant.map((d) => cleDePaire(d.a.id, d.b.id)))

  if (estBoss(i) && (forcer === 'thematique' || (forcer === undefined && hasard() < 0.4))) {
    const possibles = thematiquesDuPalier(palierDu(i)).filter((t) => !cles.has(cleDePaire(t.a, t.b)))
    const t = possibles[Math.floor(hasard() * possibles.length)]
    if (t) {
      const [a, b] = hasard() < 0.5 ? [t.a, t.b] : [t.b, t.a]
      return {
        a: gesteCalcule(a),
        b: gesteCalcule(b),
        thematique: { titre: t.titre, accroche: t.accroche, texte: redigerTexte(t, GESTES_CALCULES) },
      }
    }
  }

  const { min, max } = REGLES.tranchesParDuel[trancheDu(i) - 1]
  const precedent = avant.at(-1)
  const dansLaTranche = toutesLesPaires().filter((p) => p.rapport >= min && p.rapport < max && !cles.has(p.cle))
  const strict = dansLaTranche.filter(
    (p) => !vus.has(p.duel.a.id) && !vus.has(p.duel.b.id) && (!precedent || natures(p.duel) !== natures(precedent)),
  )
  const candidats = strict.length > 0 ? strict : dansLaTranche
  const choisi = candidats[Math.floor(hasard() * candidats.length)]
  return hasard() < 0.5 ? { a: choisi.duel.a, b: choisi.duel.b } : { a: choisi.duel.b, b: choisi.duel.a }
}

/** La bonne réponse d'un Duel (pour avancer tout seul jusqu'à un moment précis). */
export const bonneReponse = (d: DuelDePartie): string => plusEmetteur(d).id
export const mauvaiseReponse = (d: DuelDePartie): string => moinsEmetteur(d).id

/** Les lignes du Récapitulatif, avec la Difficulté de la courbe de la Survie (et non celle d'une Partie de 10 Duels). */
export function lignesDeSurvie(duels: DuelDePartie[], choix: string[]): LigneRecapitulatif[] {
  return choix.map((idChoisi, i) => {
    const duel = duels[i]
    return {
      numero: i + 1,
      duel,
      difficulte: difficulteDu(i),
      idChoisi,
      bonne: estBonChoix(duel, idChoisi),
      plus: plusEmetteur(duel),
      moins: moinsEmetteur(duel),
      rapport: rapport(duel),
    }
  })
}
