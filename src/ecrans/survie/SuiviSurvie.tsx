/**
 * Le suivi de la Survie pendant les Duels (PRD docs/prd-survie.md, section 5) : l'en-tête d'une Partie, adapté
 * (« Palier 3 », l'étiquette du Duel, « 🔥 17 d'affilée · record 12 »), puis la barre du seul Palier en cours, sur
 * toute la largeur, comme la barre de progression d'une Partie : 5 segments aux couleurs de leur Difficulté, puis le
 * segment doré du Boss. Au premier Duel d'un Palier, ils s'allument l'un après l'autre ; ensuite, le segment du Duel
 * en cours se remplit (EcranPartie.css). La barre ne s'étend pas jusqu'au record : un drapeau 🏁 marque seulement le
 * Duel qui le battrait, s'il tombe dans ce Palier.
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
  // Le drapeau du record, s'il reste à jouer dans ce Palier.
  const drapeauVisible = aBattre !== null && aBattre >= index && aBattre < debut + DUELS_PAR_PALIER
  const nouveauPalier = place === 0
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
      {/* key : une barre neuve à chaque Duel, pour rejouer ses animations. */}
      <ol
        key={`barre-${index}`}
        className={`progression survie__barre${drapeauVisible ? ' survie__barre--drapeau' : ''}`}
        aria-hidden="true"
      >
        {Array.from({ length: DUELS_PAR_PALIER }, (_, k) => {
          const i = debut + k
          const classes = ['progression__segment', estBoss(i) ? 'survie__segment-boss' : `difficulte--${difficulteDu(i)}`]
          if (i > index) classes.push('progression__segment--a-venir')
          if (i === index) classes.push('progression__segment--courant')
          if (nouveauPalier) classes.push('progression__segment--allume')
          else if (i === index) classes.push('progression__segment--remplit')
          // Au premier Duel du Palier, les segments s'illuminent l'un après l'autre.
          const style = nouveauPalier ? { animationDelay: `${k * 90}ms` } : undefined
          return (
            <li key={i} className={classes.join(' ')} style={style}>
              {/* Le drapeau du record : le Duel (numéro record + 1) qu'il faut gagner pour le battre. */}
              {drapeauVisible && i === aBattre && <span className="survie__drapeau">🏁</span>}
            </li>
          )
        })}
      </ol>
      {aBattre !== null && score > aBattre && <p className="survie__record-battu">🏆 Record battu ! (+{score - aBattre})</p>}
    </div>
  )
}
