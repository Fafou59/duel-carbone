/**
 * Le suivi de la Survie pendant les Duels (PRD docs/prd-survie.md, section 5) : l'en-tête d'une Partie, adapté
 * (« Palier 3 », l'étiquette du Duel, « 🔥 17 d'affilée · record 12 »), puis le sentier du seul Palier en cours :
 * 5 pastilles aux couleurs de leur Difficulté, puis la case dorée du Boss. Le sentier ne s'étend pas jusqu'au record :
 * un drapeau 🏁 marque seulement le Duel qui le battrait, s'il tombe dans ce Palier.
 */
import type { Ref } from 'react'
import { DUELS_PAR_PALIER, difficulteDu, estBoss, palierDu, placeDansLePalier } from '../../domaine/survie.ts'

type Props = {
  /** Le Duel en cours (à partir de 0). */
  index: number
  /** Les Duels gagnés d'affilée jusqu'ici. */
  score: number
  /** Le record d'avant cette Survie (null : première Survie). */
  record: number | null
  /** Le Duel en cours est un Boss thématique (son étiquette garde l'étoile). */
  thematique: boolean
  refPosition: Ref<HTMLParagraphElement>
}

/** L'étiquette du Duel : sa Difficulté, ou « Boss » (le Boss thématique garde aussi son étoile). */
function Etiquette({ index, thematique }: { index: number; thematique: boolean }) {
  if (estBoss(index))
    return (
      <span key={`boss-${index}`} className="difficulte survie__etiquette-boss difficulte--entree">
        <span aria-hidden="true">👑 </span>Boss{thematique && <span aria-hidden="true"> ★</span>}
        {thematique && <span className="visuellement-cache"> thématique</span>}
      </span>
    )
  const difficulte = difficulteDu(index)
  // key : quand l'étiquette change, React en crée une nouvelle, dont l'animation d'entrée se joue.
  return (
    <span key={difficulte} className={`difficulte difficulte--${difficulte} difficulte--entree`}>
      {difficulte}
    </span>
  )
}

export function SuiviSurvie({ index, score, record, thematique, refPosition }: Props) {
  const palier = palierDu(index)
  const place = placeDansLePalier(index)
  const debut = index - place
  const aBattre = record !== null && record > 0 ? record : null
  return (
    <div className="survie__suivi">
      <div className="partie__entete">
        <p ref={refPosition} className="partie__position" tabIndex={-1}>
          Palier {palier}
          <span className="visuellement-cache">, {estBoss(index) ? 'Boss' : `Duel ${place + 1} sur 5`}</span>
        </p>
        <Etiquette index={index} thematique={thematique} />
        <p className="partie__score">
          <span aria-hidden="true">🔥 </span>
          {score} d'affilée{aBattre !== null && <> · record {aBattre}</>}
        </p>
      </div>
      <ol className="survie__sentier" aria-hidden="true">
        {Array.from({ length: DUELS_PAR_PALIER }, (_, k) => {
          const i = debut + k
          const classes = ['survie__pas', estBoss(i) ? 'survie__pas--boss' : `difficulte--${difficulteDu(i)}`]
          if (i === index) classes.push('survie__pas--courant')
          if (i > index) classes.push('survie__pas--a-venir')
          // Le drapeau du record : le Duel (numéro record + 1) qu'il faut gagner pour le battre, s'il reste à jouer.
          const drapeau = aBattre !== null && i === aBattre && i >= index
          return (
            <li key={i} className={classes.join(' ')}>
              {estBoss(i) ? '👑' : i < index ? '✓' : ''}
              {drapeau && <span className="survie__drapeau">🏁</span>}
            </li>
          )
        })}
      </ol>
      {aBattre !== null && score > aBattre && <p className="survie__record-battu">🏆 Record battu ! (+{score - aBattre})</p>}
    </div>
  )
}
