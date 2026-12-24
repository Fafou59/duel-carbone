/**
 * La Survie à l'écran (PRD docs/prd-survie.md, section 5) : les Duels l'un après l'autre, l'annonce de chaque Boss,
 * le passage de Palier après un Boss battu, puis la fin à la première erreur.
 *
 * L'écran ne tire rien lui-même : à chaque Duel gagné, il demande le suivant à l'application (`tirerSuivant`), qui le
 * tire (domaine/survie.ts) et le garde aussitôt dans la mémoire. Recharger la page reprend donc au même Duel.
 */
import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { preload } from 'react-dom'
import { iconeDe } from '../../donnees/icones.ts'
import { estBonChoix, type Duel } from '../../domaine/duel.ts'
import type { DuelDePartie } from '../../domaine/partie.ts'
import {
  avancerSurvie,
  estBoss,
  indexEnCours,
  lignesDeSurvie,
  palierDu,
  reprendreSurvie,
  scoreDeSurvie,
  type DuelDeSurvie,
  type EtatSurvie,
} from '../../domaine/survie.ts'
import { phrasesDuPalier } from '../../domaine/survie-phrases.ts'
import { useProtectionDoubleAppui } from '../double-appui.ts'
import { EcranDuel } from '../EcranDuel.tsx'
import { AnnonceBoss } from './AnnonceBoss.tsx'
import { FinSurvie, type PropsFinSurvie } from './FinSurvie.tsx'
import { PassagePalier } from './PassagePalier.tsx'
import { SuiviSurvie } from './SuiviSurvie.tsx'
import '../EcranPartie.css'
import './EcranSurvie.css'

type Props = {
  /** Les Duels déjà tirés (au moins le premier) ; le dernier est celui en cours. */
  duels: DuelDeSurvie[]
  /** Les réponses déjà données d'une Survie interrompue : on reprend au même Duel. */
  reponsesInitiales?: string[]
  /** Le record d'avant cette Survie (null : première Survie). */
  record: number | null
  /** Tire le Duel n° index (à partir de 0) et le garde aussitôt dans la mémoire. */
  tirerSuivant: (index: number, precedents: DuelDeSurvie[]) => DuelDeSurvie
  /** Appelé à chaque nouvelle réponse, pour la retenir aussitôt (et, si elle est fausse, finir la Survie). */
  onReponse?: (idChoisi: string, duel: DuelDeSurvie, bonne: boolean, score: number) => void
  /** Appelé une fois, quand l'écran de fin s'affiche. */
  onTerminee?: (score: number) => void
  onRejouer: () => void
  /** Ce que l'écran de fin doit savoir en plus : le Conseil, et les Gestes découverts pendant la Survie. */
  fin?: Pick<PropsFinSurvie, 'conseil' | 'nouveauxGestes'>
  tauxDErreur?: (duel: DuelDePartie) => number | null
  /** La phrase de passage de Palier, tirée au hasard (remplaçable dans les tests). */
  hasard?: () => number
}

/** Après un Boss battu : le Palier qui commence, sa phrase, et le Duel suivant, déjà tiré et gardé. */
type Passage = { palier: number; phrase: string; duel: DuelDeSurvie }

export function EcranSurvie({
  duels,
  reponsesInitiales = [],
  record,
  tirerSuivant,
  onReponse,
  onTerminee,
  onRejouer,
  fin,
  tauxDErreur,
  hasard = Math.random,
}: Props) {
  const [etat, envoyer] = useReducer(avancerSurvie, undefined, () => reprendreSurvie(duels, reponsesInitiales) as EtatSurvie)
  const [passage, setPassage] = useState<Passage | null>(null)
  const index = indexEnCours(etat)
  const duel = etat.duels[index]
  const choisir = useCallback((idGeste: string) => envoyer({ type: 'choisir', idGeste }), [])

  // Chaque nouvelle réponse est signalée une seule fois (pas celles d'une Survie reprise).
  const signalees = useRef(etat.reponses.length)
  useEffect(() => {
    if (etat.reponses.length <= signalees.current) return
    signalees.current = etat.reponses.length
    const derniere = etat.reponses[etat.reponses.length - 1]
    onReponse?.(derniere.idChoisi, etat.duels[etat.reponses.length - 1], derniere.bonne, scoreDeSurvie(etat))
  }, [etat, onReponse])

  // La fin, signalée une seule fois.
  const prevenue = useRef(false)
  useEffect(() => {
    if (etat.phase !== 'fin' || prevenue.current) return
    prevenue.current = true
    onTerminee?.(scoreDeSurvie(etat))
  }, [etat, onTerminee])

  // Le nombre de réponses pour lequel le Duel suivant a déjà été tiré : un double clic sur « Duel suivant » ne doit
  // pas en tirer (et en garder) deux, sinon la mémoire et l'écran ne parleraient plus du même Duel.
  const tirePour = useRef(-1)

  /** Après la révélation : la fin si la réponse était fausse, sinon le Duel suivant (après le passage de Palier). */
  const suivant = () => {
    if (etat.phase !== 'revelation' || tirePour.current === etat.reponses.length) return
    if (!etat.reponses.at(-1)?.bonne) return envoyer({ type: 'suivant' })
    tirePour.current = etat.reponses.length
    const prochain = tirerSuivant(index + 1, etat.duels)
    if (estBoss(index)) {
      const palier = palierDu(index + 1)
      const phrases = phrasesDuPalier(palier)
      setPassage({ palier, phrase: phrases[Math.floor(hasard() * phrases.length)] ?? '', duel: prochain })
    } else envoyer({ type: 'suivant', duel: prochain })
  }
  const continuer = () => {
    if (!passage) return
    setPassage(null)
    envoyer({ type: 'suivant', duel: passage.duel })
  }

  // Raccourci clavier, comme dans une Partie : une fois le choix fait, Entrée passe à la suite.
  const suivantAJour = useRef(suivant)
  useEffect(() => {
    suivantAJour.current = suivant
  })
  useEffect(() => {
    if (etat.phase !== 'revelation' || passage) return
    const surTouche = (evenement: KeyboardEvent) => {
      if (evenement.key !== 'Enter' || evenement.repeat || evenement.defaultPrevented) return
      if (evenement.altKey || evenement.ctrlKey || evenement.metaKey || evenement.shiftKey) return
      const cible = evenement.target
      if (cible instanceof Element && cible.closest('a, button, input, select, textarea, [contenteditable]')) return
      evenement.preventDefault()
      suivantAJour.current()
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [etat.phase, passage])

  // À chaque nouvel écran (Duel, passage de Palier, fin) : en haut de page, le focus sur la position ou le titre.
  const position = useRef<HTMLElement | null>(null)
  const retenir = (element: HTMLElement | null) => {
    position.current = element
  }
  const etape = etat.phase === 'fin' ? 'fin' : passage ? `passage-${index}` : index
  const premierAffichage = useRef(true)
  useEffect(() => {
    if (premierAffichage.current) {
      premierAffichage.current = false
      return
    }
    window.scrollTo({ top: 0 })
    position.current?.focus()
  }, [etape])

  // L'annonce du Boss s'ouvre en arrivant sur lui ; on retient le Duel dont elle a été fermée.
  const [annonceFermee, setAnnonceFermee] = useState<number | null>(null)

  // Le second appui d'un double appui (« Duel suivant », « C'est parti → », « Affronter le boss ») ne touche
  // pas ce qui se trouvait dessous.
  useProtectionDoubleAppui(`${etape}/${annonceFermee}`)

  // Les icônes du Boss se téléchargent pendant le passage de Palier.
  if (passage) prechargerIcones(passage.duel)

  if (etat.phase === 'fin') {
    return (
      <FinSurvie
        refTitre={retenir}
        lignes={lignesDeSurvie(etat)}
        ancienRecord={record}
        onRejouer={onRejouer}
        conseil={fin?.conseil}
        nouveauxGestes={fin?.nouveauxGestes}
        tauxDErreur={tauxDErreur}
      />
    )
  }

  if (passage) {
    return <PassagePalier key={passage.palier} palier={passage.palier} phrase={passage.phrase} onContinuer={continuer} refTitre={retenir} />
  }

  const boss = estBoss(index)
  const annonceOuverte = boss && etat.phase === 'duel' && annonceFermee !== index
  const choix = etat.phase === 'revelation' ? (etat.reponses[index]?.idChoisi ?? null) : null
  const perdu = choix !== null && !estBonChoix(duel, choix)
  return (
    <div className={`partie survie${boss ? ' survie--boss' : ''}`}>
      <SuiviSurvie index={index} score={scoreDeSurvie(etat)} record={record} thematique={Boolean(duel.thematique)} refPosition={retenir} />
      {annonceOuverte && (
        <AnnonceBoss
          key={`boss-${index}`}
          duel={duel}
          index={index}
          palier={palierDu(index)}
          onFermer={() => {
            setAnnonceFermee(index)
            position.current?.focus()
          }}
        />
      )}
      <EcranDuel
        key={index}
        duel={duel}
        choix={choix}
        tauxDErreur={tauxDErreur?.(duel) ?? null}
        onChoisir={choisir}
        suite={
          <button type="button" className="bouton" aria-keyshortcuts="Enter" onClick={suivant}>
            {perdu ? 'Voir ma Survie' : 'Duel suivant →'}
          </button>
        }
      />
    </div>
  )
}

function prechargerIcones(duel: Duel) {
  preload(iconeDe(duel.a.id), { as: 'image' })
  preload(iconeDe(duel.b.id), { as: 'image' })
}
