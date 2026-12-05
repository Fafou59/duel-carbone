/**
 * PROTOTYPE (jetable, issue 168) : le suivi de la Survie pendant les Duels. Le sentier du seul Palier en cours (5 Duels
 * puis le Boss), et dans l'en-tête les Duels gagnés d'affilée et le record à battre.
 */
import type { Ref } from 'react'
import { DUELS_PAR_PALIER, difficulteDu, estBoss, palierDu, placeDansLePalier } from './tirage.ts'

type Props = {
  /** Le Duel en cours (à partir de 0). */
  index: number
  /** Les Duels gagnés d'affilée jusqu'ici. */
  serie: number
  record: number
  thematique: boolean
  refPosition: Ref<HTMLParagraphElement>
}

/** L'étiquette du Duel : sa Difficulté, ou « Boss » (le Boss thématique garde aussi son étoile). */
function Etiquette({ index, thematique }: { index: number; thematique: boolean }) {
  if (estBoss(index))
    return (
      <span key={`boss-${index}`} className="difficulte ps-etiquette-boss difficulte--entree">
        <span aria-hidden="true">👑 </span>Boss{thematique && <span aria-hidden="true"> ★</span>}
      </span>
    )
  const d = difficulteDu(index)
  return (
    <span key={d} className={`difficulte difficulte--${d} difficulte--entree`}>
      {d}
    </span>
  )
}

export function Suivi({ index, serie, record, thematique, refPosition }: Props) {
  const palier = palierDu(index)
  const place = placeDansLePalier(index)
  const debut = index - place
  return (
    <div className="ps-suivi-c">
      <div className="partie__entete">
        <p ref={refPosition} className="partie__position" tabIndex={-1}>
          Palier {palier}
          <span className="visuellement-cache">, {estBoss(index) ? 'Boss' : `Duel ${place + 1} sur 5`}</span>
        </p>
        <Etiquette index={index} thematique={thematique} />
        <p className="partie__score">
          <span aria-hidden="true">🔥 </span>
          {serie} d'affilée{record > 0 && <> · record {record}</>}
        </p>
      </div>
      <ol className="ps-sentier ps-sentier--palier" aria-hidden="true">
        {Array.from({ length: DUELS_PAR_PALIER }, (_, k) => {
          const i = debut + k
          const classes = ['ps-sentier__pas']
          classes.push(estBoss(i) ? 'ps-sentier__pas--boss' : `difficulte--${difficulteDu(i)}`)
          if (i < index) classes.push('ps-sentier__pas--gagne')
          if (i === index) classes.push('ps-sentier__pas--courant')
          if (i > index) classes.push('ps-sentier__pas--a-venir')
          // Le drapeau du record, seulement s'il tombe dans ce Palier : le Duel qu'il faut gagner pour le battre.
          const drapeau = record > 0 && i === record && i >= index
          return (
            <li key={i} className={classes.join(' ')}>
              {estBoss(i) ? '👑' : i < index ? '✓' : ''}
              {drapeau && <span className="ps-sentier__drapeau">🏁</span>}
            </li>
          )
        })}
      </ol>
      {serie > record && record > 0 && <p className="ps-record-battu ps-suivi-c__battu">🏆 Record battu ! (+{serie - record})</p>}
    </div>
  )
}
