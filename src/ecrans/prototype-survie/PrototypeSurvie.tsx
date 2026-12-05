/**
 * PROTOTYPE (jetable, branche prototype/survie-ecrans, issue 168) : une Survie jouable sur la page #survie, avec les
 * vrais écrans de Duel. Quatre questions, chacune avec ses variantes, choisies dans l'adresse
 * (« ?suivi=A|B|C&boss=A|B|C&palier=A|B|C&fin=A|B ») et dans la barre noire du bas, qui permet aussi de sauter
 * directement à un moment (annonce du Boss, passage de Palier, fin à 17 Duels…).
 */
import { useEffect, useRef, useState } from 'react'
import { EcranDuel } from '../EcranDuel.tsx'
import { estBonChoix, plusEmetteur } from '../../domaine/duel.ts'
import type { DuelDePartie } from '../../domaine/partie.ts'
import { AnnonceBossA, AnnonceBossB, AnnonceBossC } from './AnnonceBoss.tsx'
import { changerParametre, QUESTIONS, useParametre, useRecord, useVariante, type Question } from './etat.ts'
import { FinA, FinB } from './FinSurvie.tsx'
import { PalierA, PalierC } from './PassagePalier.tsx'
import { SuiviA, SuiviB, SuiviC } from './Suivi.tsx'
import {
  bonneReponse,
  DUELS_PAR_PALIER,
  estBoss,
  lignesDeSurvie,
  mauvaiseReponse,
  palierDu,
  tirerDuel,
  type ForcerBoss,
} from './tirage.ts'
import './prototype-survie.css'

type Phase = 'duel' | 'revelation' | 'palier' | 'fin'
type Etat = { duels: DuelDePartie[]; choix: string[]; phase: Phase }

/** Les moments où la barre du prototype peut sauter directement. */
const SAUTS = {
  debut: 'Début de Survie',
  'boss-1-thematique': 'Boss du Palier 1 (thématique)',
  'boss-1-hasard': 'Boss du Palier 1 (au hasard)',
  'palier-2': 'Passage au Palier 2',
  'boss-3-thematique': 'Boss du Palier 3 (thématique)',
  'boss-3-hasard': 'Boss du Palier 3 (au hasard)',
  'palier-4': 'Passage au Palier 4',
  'fin-4': 'Fin à 4 Duels gagnés (Palier 1)',
  'fin-5': 'Fin face au premier Boss (5 Duels)',
  'fin-17': 'Fin à 17 Duels, face au Boss du Palier 3',
  'fin-26': 'Fin à 26 Duels, Palier 5 (record battu)',
} as const
type Saut = keyof typeof SAUTS

/** Gagne n Duels d'affilée, puis tire le suivant (le Boss peut être forcé). */
function gagner(n: number, forcer?: ForcerBoss): Etat {
  const duels: DuelDePartie[] = []
  for (let i = 0; i < n; i++) duels.push(tirerDuel(i, duels))
  const choix = duels.map(bonneReponse)
  duels.push(tirerDuel(n, duels, forcer))
  return { duels, choix, phase: 'duel' }
}

function sauter(saut: Saut, palierSansEcran: boolean): Etat {
  switch (saut) {
    case 'debut':
      return gagner(0)
    case 'boss-1-thematique':
      return gagner(5, 'thematique')
    case 'boss-1-hasard':
      return gagner(5, 'hasard')
    case 'boss-3-thematique':
      return gagner(17, 'thematique')
    case 'boss-3-hasard':
      return gagner(17, 'hasard')
    case 'palier-2':
    case 'palier-4': {
      const n = saut === 'palier-2' ? 6 : 18
      // B : le passage se montre dans la révélation du Boss ; A et C : l'écran qui suit.
      if (palierSansEcran) {
        const e = gagner(n - 1)
        return { ...e, choix: [...e.choix, bonneReponse(e.duels[n - 1])], phase: 'revelation' }
      }
      return { ...gagner(n), phase: 'palier' }
    }
    case 'fin-4':
    case 'fin-5':
    case 'fin-17':
    case 'fin-26': {
      // n Duels gagnés, puis une erreur au suivant.
      const n = Number(saut.slice(4))
      const e = gagner(n)
      return { ...e, choix: [...e.choix, mauvaiseReponse(e.duels[n])], phase: 'fin' }
    }
  }
}

export function PrototypeSurvie() {
  const suivi = useVariante('suivi')
  const boss = useVariante('boss')
  const palierVariante = useVariante('palier')
  const finVariante = useVariante('fin')
  const record = useRecord()
  const aide = useParametre('aide', 'non') === 'oui'

  const [etat, setEtat] = useState<Etat>(() => gagner(0))
  const [annonceFermee, setAnnonceFermee] = useState<number | null>(null)
  const index = etat.phase === 'revelation' || etat.phase === 'fin' ? etat.choix.length - 1 : etat.choix.length
  const duel = etat.duels[index]
  const serie = etat.choix.filter((id, i) => estBonChoix(etat.duels[i], id)).length

  // À chaque nouvel écran : en haut de page, le focus sur la position (comme une Partie).
  const position = useRef<HTMLElement | null>(null)
  const retenir = (e: HTMLElement | null) => {
    position.current = e
  }
  const premier = useRef(true)
  useEffect(() => {
    if (premier.current) {
      premier.current = false
      return
    }
    window.scrollTo({ top: 0 })
    position.current?.focus()
  }, [index, etat.phase])

  const choisir = (id: string) =>
    setEtat((e) => (e.phase === 'duel' ? { ...e, choix: [...e.choix, id], phase: 'revelation' } : e))

  const suivant = () =>
    setEtat((e) => {
      if (e.phase === 'palier') return { ...e, phase: 'duel' }
      const i = e.choix.length - 1
      if (!estBonChoix(e.duels[i], e.choix[i])) return { ...e, phase: 'fin' }
      const duels = [...e.duels, tirerDuel(i + 1, e.duels)]
      const ecranDePalier = estBoss(i) && palierVariante !== 'B'
      return { ...e, duels, phase: ecranDePalier ? 'palier' : 'duel' }
    })

  const rejouer = () => {
    setAnnonceFermee(null)
    setEtat(gagner(0))
  }

  const allerA = (saut: Saut) => {
    setAnnonceFermee(null)
    setEtat(sauter(saut, palierVariante === 'B'))
  }

  // La question que montre l'écran en ce moment : les flèches de la barre changent sa variante.
  const bossBattu = etat.phase === 'revelation' && estBoss(index) && estBonChoix(duel, etat.choix[index])
  const annonceOuverte = etat.phase === 'duel' && estBoss(index) && annonceFermee !== index
  const question: Question =
    etat.phase === 'fin'
      ? 'fin'
      : etat.phase === 'palier' || (bossBattu && palierVariante === 'B')
        ? 'palier'
        : annonceOuverte || (estBoss(index) && boss === 'C' && etat.phase === 'duel')
          ? 'boss'
          : 'suivi'

  let ecran
  if (etat.phase === 'fin') {
    const lignes = lignesDeSurvie(etat.duels, etat.choix)
    const Fin = finVariante === 'B' ? FinB : FinA
    ecran = <Fin key={etat.choix.length} lignes={lignes} record={record} onRejouer={rejouer} refTitre={retenir} />
  } else if (etat.phase === 'palier') {
    const lignes = lignesDeSurvie(etat.duels, etat.choix).slice(-DUELS_PAR_PALIER)
    const Palier = palierVariante === 'C' ? PalierC : PalierA
    ecran = (
      <Palier
        key={index}
        palier={palierDu(index)}
        serie={serie}
        record={record}
        lignes={lignes}
        onContinuer={suivant}
        refTitre={retenir}
      />
    )
  } else {
    const thematique = Boolean(duel.thematique)
    const Suivi = suivi === 'B' ? SuiviB : suivi === 'C' ? SuiviC : SuiviA
    const fermer = () => {
      setAnnonceFermee(index)
      position.current?.focus()
    }
    const Annonce = boss === 'B' ? AnnonceBossB : AnnonceBossA
    const encadre = estBoss(index) && boss === 'C'
    ecran = (
      <div className={`partie ps-partie${estBoss(index) ? ' ps-partie--boss' : ''}${encadre ? ' ps-partie--encadree' : ''}`}>
        <Suivi index={index} serie={serie} record={record} thematique={thematique} refPosition={retenir} />
        {annonceOuverte && boss !== 'C' && <Annonce key={`${index}-${boss}`} duel={duel} palier={palierDu(index)} onFermer={fermer} />}
        {encadre && <AnnonceBossC duel={duel} palier={palierDu(index)} />}
        <EcranDuel
          key={index}
          duel={duel}
          choix={etat.phase === 'revelation' ? etat.choix[index] : null}
          onChoisir={choisir}
          suite={
            bossBattu && palierVariante === 'B' ? (
              <div className="ps-palier-b">
                <p className="ps-palier-b__bandeau">
                  <span aria-hidden="true">👑 </span>Boss battu ! <b>Palier {palierDu(index) + 1}</b> débloqué
                </p>
                <button type="button" className="bouton ps-bouton-boss" onClick={suivant}>
                  Passer au Palier {palierDu(index) + 1} →
                </button>
              </div>
            ) : (
              <button type="button" className="bouton" onClick={suivant}>
                {etat.phase === 'revelation' && !estBonChoix(duel, etat.choix[index]) ? 'Voir ma Survie' : 'Duel suivant →'}
              </button>
            )
          }
        />
      </div>
    )
  }

  return (
    <>
      {ecran}
      <BarrePrototype question={question} onSauter={allerA} bonne={aide && etat.phase === 'duel' ? plusEmetteur(duel).titre : null} />
    </>
  )
}

/** La barre noire du prototype : la variante de la question à l'écran, les sauts, le record et l'aide. */
function BarrePrototype({ question, onSauter, bonne }: { question: Question; onSauter: (s: Saut) => void; bonne: string | null }) {
  const variantes = Object.keys(QUESTIONS[question].variantes)
  const actuelle = useVariante(question)
  const record = useParametre('record', '12')
  const aide = useParametre('aide', 'non')
  const toutes = {
    suivi: useVariante('suivi'),
    boss: useVariante('boss'),
    palier: useVariante('palier'),
    fin: useVariante('fin'),
  }
  const i = variantes.indexOf(actuelle)
  const tourner = (pas: number) => changerParametre(question, variantes[(i + pas + variantes.length) % variantes.length])

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable], dialog')) return
      if (e.key === 'ArrowLeft') tourner(-1)
      if (e.key === 'ArrowRight') tourner(1)
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  })

  // Jamais sur l'adresse publique, même si la branche était fusionnée par erreur.
  if (window.location.hostname === 'duelcarbone.fr') return null

  const libelle = QUESTIONS[question].variantes as Record<string, string>
  return (
    <div className="ps-barre" role="toolbar" aria-label="Prototype de la Survie">
      {bonne && <p className="ps-barre__aide">Aide : {bonne}</p>}
      <div className="ps-barre__ligne">
        <button type="button" onClick={() => tourner(-1)} aria-label="Variante précédente">
          ‹
        </button>
        <span className="ps-barre__nom">
          <small>{QUESTIONS[question].titre}</small>
          <span>
            <b>{actuelle}</b> {libelle[actuelle]}
          </span>
        </span>
        <button type="button" onClick={() => tourner(1)} aria-label="Variante suivante">
          ›
        </button>
        <details className="ps-barre__reglages">
          <summary aria-label="Réglages du prototype">⚙</summary>
          <div className="ps-barre__panneau">
            <label>
              Aller à
              <select value="" onChange={(e) => e.target.value && onSauter(e.target.value as Saut)}>
                <option value="">Choisir un moment…</option>
                {Object.entries(SAUTS).map(([cle, nom]) => (
                  <option key={cle} value={cle}>
                    {nom}
                  </option>
                ))}
              </select>
            </label>
            {(Object.keys(QUESTIONS) as Question[]).map((q) => (
              <label key={q}>
                {QUESTIONS[q].titre}
                <select value={toutes[q]} onChange={(e) => changerParametre(q, e.target.value)}>
                  {Object.entries(QUESTIONS[q].variantes).map(([cle, nom]) => (
                    <option key={cle} value={cle}>
                      {cle} · {nom}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Record à battre
              <select value={record} onChange={(e) => changerParametre('record', e.target.value)}>
                {['0', '4', '12', '20', '40'].map((r) => (
                  <option key={r} value={r}>
                    {r === '0' ? 'aucun (première Survie)' : `${r} Duels`}
                  </option>
                ))}
              </select>
            </label>
            <label className="ps-barre__case">
              <input type="checkbox" checked={aide === 'oui'} onChange={(e) => changerParametre('aide', e.target.checked ? 'oui' : 'non')} />
              Montrer la bonne réponse
            </label>
          </div>
        </details>
      </div>
    </div>
  )
}
