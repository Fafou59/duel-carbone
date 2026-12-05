/**
 * PROTOTYPE (jetable, issue 168) : trois façons de suivre sa Survie pendant les Duels : le Palier, les Duels gagnés
 * d'affilée et le record à battre.
 */
import { useEffect, useRef, type Ref } from 'react'
import { DUELS_PAR_PALIER, difficulteDu, estBoss, palierDu, placeDansLePalier } from './tirage.ts'

export type PropsSuivi = {
  /** Le Duel en cours (à partir de 0). */
  index: number
  /** Les Duels gagnés d'affilée jusqu'ici. */
  serie: number
  record: number
  thematique: boolean
  refPosition: Ref<HTMLParagraphElement>
}

const duels = (n: number) => `${n} Duel${n > 1 ? 's' : ''}`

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

/** Ce qui reste avant le record (ou le record déjà battu). */
function phraseRecord(serie: number, record: number) {
  if (record === 0) return 'Premier essai : pas encore de record'
  if (serie > record) return `🏆 Record battu ! (+${serie - record})`
  if (serie === record) return `À égalité avec ton record (${record}) !`
  return `Record : ${record} · encore ${record - serie + 1} pour le battre`
}

/** A : l'en-tête d'une Partie, adapté. Une barre de 6 cases (5 Duels et le Boss) qui repart à chaque Palier. */
export function SuiviA({ index, serie, record, thematique, refPosition }: PropsSuivi) {
  const palier = palierDu(index)
  const place = placeDansLePalier(index)
  const debut = index - place
  return (
    <div className="ps-suivi-a">
      <div className="partie__entete">
        <p ref={refPosition} className="partie__position" tabIndex={-1}>
          Palier {palier} · {estBoss(index) ? 'Boss' : `Duel ${place + 1}/5`}
        </p>
        <Etiquette index={index} thematique={thematique} />
        <p className="partie__score">
          <span aria-hidden="true">🔥 </span>
          {serie} d'affilée
        </p>
      </div>
      <ol key={`barre-${index}`} className="ps-suivi-a__barre" aria-hidden="true">
        {Array.from({ length: DUELS_PAR_PALIER }, (_, k) => {
          const i = debut + k
          const classes = ['ps-suivi-a__case']
          classes.push(estBoss(i) ? 'ps-suivi-a__case--boss' : `difficulte--${difficulteDu(i)}`)
          if (k > place) classes.push('ps-suivi-a__case--a-venir')
          if (k === place) classes.push('ps-suivi-a__case--courante')
          return <li key={k} className={classes.join(' ')}>{estBoss(i) ? '👑' : null}</li>
        })}
      </ol>
      <p className={`ps-suivi-a__record${serie > record ? ' ps-record-battu' : ''}`}>{phraseRecord(serie, record)}</p>
    </div>
  )
}

/** B : le nombre de Duels gagnés d'affilée en grand, une jauge vers le record, et le Palier en petites pastilles. */
export function SuiviB({ index, serie, record, thematique, refPosition }: PropsSuivi) {
  const palier = palierDu(index)
  const place = placeDansLePalier(index)
  const part = record === 0 ? 1 : Math.min(1, serie / (record + 1))
  return (
    <div className="ps-suivi-b">
      <p ref={refPosition} className="visuellement-cache" tabIndex={-1}>
        Palier {palier}, {estBoss(index) ? 'Boss' : `Duel ${place + 1} sur 5`}
      </p>
      <div className="ps-suivi-b__haut">
        <p className="ps-suivi-b__compteur">
          <b key={serie}>{serie}</b>
          <span>
            {serie > 1 ? 'Duels gagnés' : 'Duel gagné'}
            <br />
            d'affilée
          </span>
        </p>
        <div className="ps-suivi-b__palier">
          <span className="ps-suivi-b__nom">Palier {palier}</span>
          <span className="ps-suivi-b__pastilles" aria-hidden="true">
            {Array.from({ length: DUELS_PAR_PALIER }, (_, k) => (
              <span
                key={k}
                className={`ps-pastille${k < place ? ' ps-pastille--faite' : ''}${k === place ? ' ps-pastille--courante' : ''}${k === 5 ? ' ps-pastille--boss' : ''}`}
              >
                {k === 5 ? '👑' : ''}
              </span>
            ))}
          </span>
          <Etiquette index={index} thematique={thematique} />
        </div>
      </div>
      <div className="ps-suivi-b__jauge" aria-hidden="true">
        <span className={serie > record ? 'ps-suivi-b__rempli ps-suivi-b__rempli--battu' : 'ps-suivi-b__rempli'} style={{ width: `${part * 100}%` }} />
        {record > 0 && serie <= record && <span className="ps-suivi-b__drapeau">🏁 {record}</span>}
      </div>
      <p className={`ps-suivi-b__record${serie > record ? ' ps-record-battu' : ''}`}>{phraseRecord(serie, record)}</p>
    </div>
  )
}

/**
 * C : le sentier de toute la Survie, Duel après Duel : les Paliers séparés, le Boss en couronne, et le drapeau du
 * record planté plus loin sur le chemin.
 */
export function SuiviC({ index, serie, record, thematique, refPosition }: PropsSuivi) {
  const palier = palierDu(index)
  const finDuPalier = (palier * DUELS_PAR_PALIER) - 1
  // On montre le chemin jusqu'au bout du Palier en cours, et jusqu'au record s'il est plus loin.
  const dernier = Math.max(finDuPalier, record)
  const sentier = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const courant = sentier.current?.querySelector<HTMLElement>('.ps-sentier__pas--courant')
    if (!courant || !sentier.current) return
    sentier.current.scrollTo({ left: courant.offsetLeft - sentier.current.clientWidth / 2, behavior: 'smooth' })
  }, [index])

  const pas = []
  for (let i = 0; i <= dernier; i++) {
    if (i > 0 && placeDansLePalier(i) === 0)
      pas.push(
        <li key={`p${i}`} className="ps-sentier__palier">
          P{palierDu(i)}
        </li>,
      )
    const classes = ['ps-sentier__pas']
    if (estBoss(i)) classes.push('ps-sentier__pas--boss')
    else classes.push(`difficulte--${difficulteDu(i)}`)
    if (i < index) classes.push('ps-sentier__pas--gagne')
    if (i === index) classes.push('ps-sentier__pas--courant')
    if (i > index) classes.push('ps-sentier__pas--a-venir')
    // Le drapeau du record : le Duel qu'il faut gagner pour le battre (le record compte des Duels gagnés).
    const drapeau = record > 0 && i === record && i >= index
    pas.push(
      <li key={i} className={classes.join(' ')}>
        {estBoss(i) ? '👑' : i < index ? '✓' : ''}
        {drapeau && <span className="ps-sentier__drapeau">🏁</span>}
      </li>,
    )
  }

  return (
    <div className="ps-suivi-c">
      <div className="partie__entete">
        <p ref={refPosition} className="partie__position" tabIndex={-1}>
          Palier {palier}
        </p>
        <Etiquette index={index} thematique={thematique} />
        <p className="partie__score">
          <span aria-hidden="true">🔥 </span>
          {duels(serie)} · record {record}
        </p>
      </div>
      <ol ref={sentier} className="ps-sentier" aria-hidden="true">
        <li className="ps-sentier__palier">P1</li>
        {pas}
      </ol>
      {serie > record && record > 0 && <p className="ps-record-battu ps-suivi-c__battu">🏆 Record battu ! (+{serie - record})</p>}
    </div>
  )
}
