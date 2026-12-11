/** Les deux classements de l'écran commun, avec leurs animations (issue 179) : entre deux Duels, et à la fin. */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { classementAvant, type LigneDeClassement } from '../../domaine/seance.ts'
import { CLASSEMENT_MS, GLISSEMENT_MS, MONTEE_DES_SCORES_MS, momentsDuPodium, useConfettis, useLignesQuiGlissent } from './animations.ts'

const MEDAILLES = { or: '🥇', argent: '🥈', bronze: '🥉' } as const
const NOMBRE_AFFICHE = 10

function Medaille({ ligne }: { ligne: LigneDeClassement }) {
  if (!ligne.medaille) return null
  return (
    <span className="an-medaille" role="img" aria-label={`médaille ${ligne.medaille === 'bronze' ? 'de ' : 'd’'}${ligne.medaille}`}>
      {MEDAILLES[ligne.medaille]}
    </span>
  )
}

/** Monter ou descendre depuis le Duel précédent. */
function Mouvement({ evolution }: { evolution: number | null }) {
  if (!evolution) return null
  return evolution > 0 ? (
    <span className="an-monte" role="img" aria-label="monte">
      ▲
    </span>
  ) : (
    <span className="an-descend" role="img" aria-label="descend">
      ▼
    </span>
  )
}

/**
 * Les 10 premiers du Classement, avec une barre de score : pleine pour qui a tout trouvé jusqu'ici. Pendant l'animation,
 * l'ancien classement s'affiche d'abord, puis les scores montent, puis chaque ligne glisse à sa nouvelle place.
 */
export function Top10({ lignes, duelsJoues, anime }: { lignes: LigneDeClassement[]; duelsJoues: number; anime: boolean }) {
  const [moment, setMoment] = useState<'avant' | 'scores' | 'apres'>('avant')
  useEffect(() => {
    if (!anime) return
    const minuteurs = [
      window.setTimeout(() => setMoment('scores'), MONTEE_DES_SCORES_MS),
      window.setTimeout(() => setMoment('apres'), GLISSEMENT_MS),
    ]
    return () => minuteurs.forEach((m) => window.clearTimeout(m))
  }, [anime])

  const arrive = !anime || moment === 'apres'
  const liste = useLignesQuiGlissent(arrive ? 'apres' : 'avant', anime ? CLASSEMENT_MS - GLISSEMENT_MS : 0)
  const top = (arrive ? lignes : classementAvant(lignes)).slice(0, NOMBRE_AFFICHE)
  // `classementAvant` range selon les anciens scores ; les nouveaux se lisent dans les lignes d'origine.
  const bonnesDe = new Map(lignes.map((l) => [l.numero, l.bonnes]))
  // Au premier Duel, tout le monde part de zéro : pas de rang à afficher avant.
  const sansRang = !arrive && lignes.every((l) => l.bonnesAvant === 0)
  return (
    <ol
      ref={liste}
      className={`an-top${Math.min(lignes.length, NOMBRE_AFFICHE) > 5 ? ' an-top--long' : ''}`}
      aria-label="Classement"
      aria-busy={!arrive}
    >
      {top.map((l, i) => {
        const bonnes = anime && moment === 'avant' ? l.bonnesAvant : (bonnesDe.get(l.numero) ?? l.bonnes)
        return (
          // Les mieux classés par-dessus : une ligne qui monte passe devant celles qui descendent.
          <li key={l.numero} data-numero={l.numero} style={anime ? { zIndex: top.length - i } : undefined}>
            <span className="an-rang">{sansRang ? '' : l.rang}</span>
            <span className="an-top__nom">{l.pseudo}</span>
            <span className="an-top__barre" aria-hidden="true">
              <i style={{ width: `${(bonnes / duelsJoues) * 100}%` }} />
            </span>
            {/* La clé change avec le score : il rebondit quand il monte (Animations.css). */}
            <span key={bonnes} className={`an-score${anime && bonnes > l.bonnesAvant ? ' an-score--monte' : ''}`}>
              {bonnes}
            </span>
            <span className="an-top__mouvement">{arrive && <Mouvement evolution={l.evolution} />}</span>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * Les 10 premiers du Classement final. Pendant l'animation (`devoile`), seul le podium est là, en grand, dévoilé de la
 * dernière médaille à la première ; puis ses lignes glissent à leur place et les autres arrivent.
 */
export function ClassementFinal({ lignes, devoile }: { lignes: LigneDeClassement[]; devoile: boolean }) {
  const top = lignes.slice(0, NOMBRE_AFFICHE)
  const podium = top.filter((l) => l.medaille)
  const moments = momentsDuPodium(podium.map((l) => l.medaille))
  const liste = useLignesQuiGlissent(devoile ? 'podium' : 'tout', 600)
  const premier = useRef<HTMLLIElement>(null)
  useConfettis(premier, { lancer: devoile, delai: moments.get('or') ?? 0, sorte: 'podium', cle: 'fin' })
  return (
    <ol
      ref={liste}
      className={`an-final__classement${devoile ? ' an-final__classement--podium' : ''}${devoile && podium.length > 4 ? ' an-final__classement--serre' : ''}`}
    >
      {(devoile ? podium : top).map((l, i) => (
        <li
          key={l.numero}
          ref={i === 0 ? premier : undefined}
          data-numero={l.numero}
          style={devoile ? ({ '--moment': `${moments.get(l.medaille ?? '') ?? 0}ms` } as CSSProperties) : undefined}
        >
          <span className="an-rang">{l.rang}</span>
          <span className="an-final__nom">
            {l.pseudo} <Medaille ligne={l} />
          </span>
          <span className="an-score">
            {l.bonnes}/{l.joues}
          </span>
        </li>
      ))}
    </ol>
  )
}
