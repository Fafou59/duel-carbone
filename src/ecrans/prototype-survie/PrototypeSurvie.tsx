/**
 * PROTOTYPE (jetable, branche prototype/survie-ecrans, issue 168) : une Survie jouable sur la page #survie, avec les
 * vrais écrans de Duel et les variantes retenues par Fabien (version 2) : le sentier du Palier en cours, l'annonce du
 * Boss en plein écran, l'écran « Palier 3 » avec sa phrase, la fin comme celle d'une Partie.
 * La barre noire du bas saute directement à un moment (annonce du Boss, passage de Palier, fin à 17 Duels…) et, sur
 * l'écran de passage de Palier, fait défiler les phrases à relire.
 */
import { useEffect, useRef, useState } from 'react'
import { EcranDuel } from '../EcranDuel.tsx'
import { estBonChoix, plusEmetteur } from '../../domaine/duel.ts'
import type { DuelDePartie } from '../../domaine/partie.ts'
import { AnnonceBoss } from './AnnonceBoss.tsx'
import { changerParametre, useParametre, useRecord } from './etat.ts'
import { FinSurvie } from './FinSurvie.tsx'
import { PassagePalier } from './PassagePalier.tsx'
import { phrasesDuPalier } from './phrases-palier.ts'
import { Suivi } from './Suivi.tsx'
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
type Etat = {
  duels: DuelDePartie[]
  choix: string[]
  phase: Phase
  /** La phrase de l'écran de passage de Palier (son rang dans la liste du Palier). */
  phrase: number
  /** Sur l'écran de passage de Palier : le joueur a demandé à rester. */
  pause: boolean
}

/** Les moments où la barre du prototype peut sauter directement. */
const SAUTS = {
  debut: 'Début de Survie',
  'boss-1-thematique': 'Boss du Palier 1 (thématique)',
  'boss-1-hasard': 'Boss du Palier 1 (au hasard)',
  'boss-3-thematique': 'Boss du Palier 3 (thématique)',
  'boss-3-hasard': 'Boss du Palier 3 (au hasard)',
  'palier-2': 'Passage au Palier 2',
  'palier-3': 'Passage au Palier 3',
  'palier-4': 'Passage au Palier 4',
  'palier-5': 'Passage au Palier 5',
  'palier-6': 'Passage au Palier 6 (Palier 5 bouclé)',
  'palier-7': 'Passage au Palier 7',
  'fin-4': 'Fin à 4 Duels gagnés (Palier 1)',
  'fin-5': 'Fin face au premier Boss (5 Duels)',
  'fin-17': 'Fin à 17 Duels, face au Boss du Palier 3',
  'fin-26': 'Fin à 26 Duels, Palier 5 (record battu)',
} as const
type Saut = keyof typeof SAUTS

/** Une phrase au hasard parmi celles du Palier qui commence. */
const phraseAuHasard = (palier: number) => Math.floor(Math.random() * Math.max(1, phrasesDuPalier(palier).length))

/** Gagne n Duels d'affilée, puis tire le suivant (le Boss peut être forcé). */
function gagner(n: number, forcer?: ForcerBoss): Etat {
  const duels: DuelDePartie[] = []
  for (let i = 0; i < n; i++) duels.push(tirerDuel(i, duels))
  const choix = duels.map(bonneReponse)
  duels.push(tirerDuel(n, duels, forcer))
  return { duels, choix, phase: 'duel', phrase: 0, pause: false }
}

function sauter(saut: Saut): Etat {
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
    case 'palier-3':
    case 'palier-4':
    case 'palier-5':
    case 'palier-6':
    case 'palier-7': {
      const palier = Number(saut.slice(7))
      return { ...gagner((palier - 1) * DUELS_PAR_PALIER), phase: 'palier', phrase: phraseAuHasard(palier) }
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
      // Boss battu : l'écran de passage de Palier, avec une phrase tirée au hasard.
      if (estBoss(i)) return { ...e, duels, phase: 'palier', phrase: phraseAuHasard(palierDu(i + 1)), pause: false }
      return { ...e, duels, phase: 'duel' }
    })

  const rejouer = () => {
    setAnnonceFermee(null)
    setEtat(gagner(0))
  }

  const allerA = (saut: Saut) => {
    setAnnonceFermee(null)
    setEtat(sauter(saut))
  }

  // Sur l'écran de passage de Palier, la barre fait défiler les phrases (et l'écran reste affiché pour les lire).
  const phrases = etat.phase === 'palier' ? phrasesDuPalier(palierDu(index)) : []
  const tournerPhrase =
    phrases.length > 0
      ? (pas: number) =>
          setEtat((e) => ({ ...e, phrase: (e.phrase + pas + phrases.length) % phrases.length, pause: true }))
      : null

  let ecran
  if (etat.phase === 'fin') {
    const lignes = lignesDeSurvie(etat.duels, etat.choix)
    ecran = <FinSurvie key={etat.choix.length} lignes={lignes} record={record} onRejouer={rejouer} refTitre={retenir} />
  } else if (etat.phase === 'palier') {
    ecran = (
      <PassagePalier
        key={index}
        palier={palierDu(index)}
        phrase={phrases[etat.phrase] ?? ''}
        pause={etat.pause}
        onPause={() => setEtat((e) => ({ ...e, pause: true }))}
        onContinuer={suivant}
        refTitre={retenir}
      />
    )
  } else {
    const annonceOuverte = etat.phase === 'duel' && estBoss(index) && annonceFermee !== index
    const fermer = () => {
      setAnnonceFermee(index)
      position.current?.focus()
    }
    ecran = (
      <div className={`partie ps-partie${estBoss(index) ? ' ps-partie--boss' : ''}`}>
        <Suivi index={index} serie={serie} record={record} thematique={Boolean(duel.thematique)} refPosition={retenir} />
        {annonceOuverte && <AnnonceBoss key={`boss-${index}`}duel={duel} palier={palierDu(index)} onFermer={fermer} />}
        <EcranDuel
          key={index}
          duel={duel}
          choix={etat.phase === 'revelation' ? etat.choix[index] : null}
          onChoisir={choisir}
          suite={
            <button type="button" className="bouton" onClick={suivant}>
              {etat.phase === 'revelation' && !estBonChoix(duel, etat.choix[index]) ? 'Voir ma Survie' : 'Duel suivant →'}
            </button>
          }
        />
      </div>
    )
  }

  return (
    <>
      {ecran}
      <BarrePrototype
        onSauter={allerA}
        bonne={aide && etat.phase === 'duel' ? plusEmetteur(duel).titre : null}
        phrase={tournerPhrase && { rang: etat.phrase + 1, total: phrases.length, palier: palierDu(index), tourner: tournerPhrase }}
      />
    </>
  )
}

type PhraseALire = { rang: number; total: number; palier: number; tourner: (pas: number) => void }

/** La barre noire du prototype : les phrases du Palier à relire, les sauts, le record et l'aide. */
function BarrePrototype({ onSauter, bonne, phrase }: { onSauter: (s: Saut) => void; bonne: string | null; phrase: PhraseALire | null }) {
  const record = useParametre('record', '12')
  const aide = useParametre('aide', 'non')

  useEffect(() => {
    if (!phrase) return
    const touche = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable], dialog')) return
      if (e.key === 'ArrowLeft') phrase.tourner(-1)
      if (e.key === 'ArrowRight') phrase.tourner(1)
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  })

  // Jamais sur l'adresse publique, même si la branche était fusionnée par erreur.
  if (window.location.hostname === 'duelcarbone.fr') return null

  return (
    <div className="ps-barre" role="toolbar" aria-label="Prototype de la Survie">
      {bonne && <p className="ps-barre__aide">Aide : {bonne}</p>}
      <div className="ps-barre__ligne">
        {phrase && (
          <button type="button" onClick={() => phrase.tourner(-1)} aria-label="Phrase précédente">
            ‹
          </button>
        )}
        <span className="ps-barre__nom">
          <small>Prototype de la Survie · v2</small>
          <span>
            {phrase ? (
              <>
                Phrase <b>{phrase.rang}</b>/{phrase.total} du Palier {Math.min(phrase.palier, 6)}
                {phrase.palier >= 6 && ' et suivants'}
              </>
            ) : (
              '⚙ pour sauter à un moment'
            )}
          </span>
        </span>
        {phrase && (
          <button type="button" onClick={() => phrase.tourner(1)} aria-label="Phrase suivante">
            ›
          </button>
        )}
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
