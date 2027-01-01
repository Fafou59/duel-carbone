/** PROTOTYPE JETABLE : les trois formes du Classement, la fiche d'un joueur et le podium. */
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from 'react'
import { mouvementReduit } from '../../navigateur/mouvement.ts'
import { momentsDuPodium, useConfettis } from '../animation/animations.ts'
import { JOURS, MEDAILLES, rangDe, type Case, type Ligne, type Medaille, type Vue } from './faux.ts'
import { dire } from './textes.ts'

export type FormeDuClassement = 'A' | 'B' | 'C'

const nomDeCase = (c: Case, i: number) =>
  `${JOURS[i]} : ${'score' in c ? `${c.score} sur 10${c.sorte === 'libre' ? ', ne compte pas' : ''}` : c.sorte === 'manque' ? 'pas joué' : c.sorte === 'cache' ? 'score caché' : 'à venir'}`

/** Les 7 jours d'un joueur, en petites cases. */
export function SeptJours({ cases, grand = false }: { cases: Case[]; grand?: boolean }) {
  return (
    <span className={`tp-sept${grand ? ' tp-sept--grand' : ''}`} role="img" aria-label={cases.map(nomDeCase).join(', ')}>
      {cases.map((c, i) => (
        <span key={i} className="tp-sept__jour">
          {grand && <small>{JOURS[i].slice(0, 1).toUpperCase()}</small>}
          <i className={`tp-case tp-case--${c.sorte}`}>{'score' in c ? c.score : c.sorte === 'manque' ? '–' : c.sorte === 'cache' ? '?' : ''}</i>
        </span>
      ))}
    </span>
  )
}

/** Une ligne du Classement : toucher ouvre les 7 jours du joueur. */
function LigneDeJoueur({ ligne: l, v, forme, onOuvrir, refLigne }: { ligne: Ligne; v: Vue; forme: FormeDuClassement; onOuvrir: (l: Ligne) => void; refLigne?: Ref<HTMLLIElement> }) {
  const aujourdhui = v.jour >= 1 && v.jour <= 7 ? l.cases[v.jour - 1] : null
  const detail = l.parti
    ? null
    : aujourdhui && 'score' in aujourdhui
      ? dire('scoreDuJour', { score: aujourdhui.score })
      : l.aJoue
        ? dire('aJoue')
        : null
  return (
    <li ref={refLigne} className={`tp-ligne${l.moi ? ' tp-ligne--moi' : ''}${l.parti ? ' tp-ligne--parti' : ''}`}>
      <button type="button" onClick={() => onOuvrir(l)} disabled={l.parti || v.jour === 0}>
        <span className="tp-ligne__rang">{v.sansRang ? '' : l.medaille ? MEDAILLES[l.medaille] : l.rang}</span>
        <span className="tp-ligne__nom">
          <b>{l.parti ? dire('parti') : l.pseudo}</b>
          {l.moi && <em>{dire('toi')}</em>}
          {forme !== 'C' && detail && <small>{detail}</small>}
          {forme === 'C' && !l.parti && v.jour > 0 && <SeptJours cases={l.cases} />}
        </span>
        {!v.sansRang && !l.parti && <span className="tp-ligne__total">{l.total}</span>}
        {forme === 'C' && v.sansRang && l.aJoue && <small className="tp-discret">{dire('aJoue')}</small>}
      </button>
    </li>
  )
}

/**
 * Le Classement, de trois façons :
 * A, une fenêtre de quelques lignes qui défile dans la page ; B, toute la liste dans la page, sa ligne collée au bord de
 * l'écran quand on s'en éloigne ; C, toute la liste avec les 7 jours de chacun sous les yeux.
 */
export function Classement({ v, forme, visibles = 5, centrer = true, onRetirer }: { v: Vue; forme: FormeDuClassement; visibles?: number; centrer?: boolean; onRetirer?: (pseudo: string) => void }) {
  const [ouvert, setOuvert] = useState<Ligne | null>(null)
  const liste = useRef<HTMLOListElement>(null)
  const mienne = useRef<HTMLLIElement>(null)
  const [bords, setBords] = useState({ haut: false, bas: false })
  const mesurerLesBords = () => {
    const el = liste.current
    if (el) setBords({ haut: el.scrollTop > 4, bas: el.scrollTop + el.clientHeight < el.scrollHeight - 4 })
  }
  useLayoutEffect(() => {
    const el = liste.current
    const li = mienne.current
    if (!el || !li || v.sansRang) return mesurerLesBords()
    if (forme === 'A') {
      el.scrollTop = li.offsetTop - (el.clientHeight - li.offsetHeight) / 2
      mesurerLesBords()
      return
    }
    // Une courte liste tient à l'écran : inutile d'y descendre et de cacher le nom du tournoi.
    if (!centrer || v.n <= 8) return
    const image = requestAnimationFrame(() => li.scrollIntoView({ block: 'center' }))
    return () => cancelAnimationFrame(image)
  }, [forme, v.n, v.jour, v.joue, v.sansRang, v.moi.rang, visibles, centrer])

  return (
    <>
      <div className={`tp-classement tp-classement--${forme}${bords.haut ? ' tp-classement--haut' : ''}${bords.bas ? ' tp-classement--bas' : ''}`}>
        <ol ref={liste} style={{ '--visibles': visibles } as CSSProperties} onScroll={forme === 'A' ? mesurerLesBords : undefined} aria-label="Classement">
          {v.lignes.map((l) => (
            <LigneDeJoueur key={l.id} ligne={l} v={v} forme={forme} onOuvrir={setOuvert} refLigne={l.moi ? mienne : undefined} />
          ))}
        </ol>
      </div>
      {ouvert && <Fiche ligne={ouvert} v={v} onFermer={() => setOuvert(null)} onRetirer={onRetirer} />}
    </>
  )
}

/** La fiche d'un joueur : ses 7 jours, et les 5 scores qui comptent. */
function Fiche({ ligne: l, v, onFermer, onRetirer }: { ligne: Ligne; v: Vue; onFermer: () => void; onRetirer?: (pseudo: string) => void }) {
  const fenetre = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    fenetre.current?.showModal()
  }, [])
  const libre = l.cases.findIndex((c) => c.sorte === 'libre')
  const c = libre >= 0 ? l.cases[libre] : null
  return (
    <dialog ref={fenetre} className="fenetre tp-fiche" aria-labelledby="tp-fiche-titre" onClose={onFermer} onClick={(e) => e.target === e.currentTarget && fenetre.current?.close()}>
      <div className="tp-fiche__tete">
        <h3 id="tp-fiche-titre">
          {l.pseudo} {l.moi && <em>{dire('toi')}</em>}
        </h3>
        <button type="button" className="qr-code__fermer" aria-label="Fermer" onClick={() => fenetre.current?.close()}>
          ✕
        </button>
      </div>
      {!v.sansRang && (
        <p className="tp-fiche__place">
          <b>{dire('rangSur', { rang: rangDe(l), n: v.n })}</b>, {dire('totalSur', { total: l.total })}
        </p>
      )}
      <SeptJours cases={l.cases} grand />
      <p className="tp-discret">
        {dire('ficheRegle')}
        {c && 'score' in c && ` ${dire('ficheRien', { score: c.score, jour: JOURS[libre] })}`}
      </p>
      {l.cases.some((x) => x.sorte === 'cache') && <p className="tp-discret">{dire(v.jour === 7 ? 'ficheCacheDernier' : 'ficheCache')}</p>}
      {onRetirer && !l.moi && (
        <button type="button" className="lien-bouton tp-danger" onClick={() => onRetirer(l.pseudo)}>
          {dire('retirer')}
        </button>
      )}
    </dialog>
  )
}

const ORDRE: Medaille[] = ['argent', 'or', 'bronze']
/** Après la dernière médaille, le temps de lire les noms. */
const LECTURE_MS = 2600

/** Le podium, dévoilé du bronze à l'or : en marches (A), ou en lignes comme en Séance (B). */
/** Un pseudo long sans espace ni trait d'union se coupe en son milieu s'il le faut, plutôt que de laisser une lettre seule à la ligne. */
const coupable = (pseudo: string) =>
  pseudo.split(' ').map((mot, i) => {
    const milieu = Math.ceil(mot.length / 2)
    return (
      <Fragment key={i}>
        {i > 0 && ' '}
        {mot.length > 12 && !mot.includes('-') ? <>{mot.slice(0, milieu)}<wbr />{mot.slice(milieu)}</> : mot}
      </Fragment>
    )
  })

export function Podium({ v, forme, anime, onFini }: { v: Vue; forme: 'A' | 'B'; anime: boolean; onFini: () => void }) {
  const medailles = v.lignes.filter((l) => l.medaille)
  const moments = momentsDuPodium(medailles.map((l) => l.medaille))
  const or = useRef<HTMLDivElement>(null)
  const fini = useRef(onFini)
  const jouer = anime && !mouvementReduit()
  useConfettis(or, { lancer: jouer, delai: moments.get('or') ?? 0, sorte: 'podium', cle: 'podium' })
  useEffect(() => {
    if (!anime) return
    const minuteur = window.setTimeout(() => fini.current(), jouer ? (moments.get('or') ?? 0) + LECTURE_MS : 0)
    return () => window.clearTimeout(minuteur)
    // Une seule fois par affichage.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [anime])
  const noms = (m: Medaille) => medailles.filter((l) => l.medaille === m)
  const style = (m: Medaille) => ({ '--moment': `${moments.get(m) ?? 0}ms` }) as CSSProperties
  const nom = (l: Ligne) => (l.parti ? dire('parti') : l.pseudo)
  const presentes = (forme === 'A' ? ORDRE : (['or', 'argent', 'bronze'] as Medaille[])).filter((m) => noms(m).length > 0)
  return (
    <div className={`tp-podium tp-podium--${forme}${jouer ? ' tp-podium--anime' : ''}`}>
      {presentes.map((m) => (
        <div key={m} className={`tp-podium__place tp-podium__place--${m}`} style={style(m)}>
          <div className="tp-podium__noms" ref={m === 'or' ? or : undefined}>
            <span className="tp-podium__medaille" aria-label={`médaille ${m === 'bronze' ? 'de ' : "d'"}${m}`} role="img">
              {MEDAILLES[m]}
            </span>
            {noms(m).map((l) => (
              <b key={l.id} className={`${l.moi ? 'tp-podium__moi' : ''}${nom(l).length > 10 ? ' tp-podium__long' : ''}`}>
                {coupable(nom(l))}
              </b>
            ))}
            {!noms(m)[0].parti && <small>{noms(m)[0].total} points</small>}
          </div>
          {forme === 'A' && <div className="tp-podium__marche">{noms(m)[0].rang}</div>}
        </div>
      ))}
    </div>
  )
}
