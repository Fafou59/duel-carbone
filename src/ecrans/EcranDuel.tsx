import { useEffect, useRef, type ReactNode } from 'react'
import { CarteGeste, type EtatCarte } from '../composants/CarteGeste.tsx'
import { lancerEclat } from '../composants/eclat.ts'
import { ExplicationDuel } from '../composants/ExplicationDuel.tsx'
import { NombreQuiDefile } from '../composants/NombreQuiDefile.tsx'
import { estBonChoix, plusEmetteur, rapport } from '../domaine/duel.ts'
import { formaterRapport, formaterRapportEnCours } from '../domaine/format.ts'
import type { GesteCalcule } from '../domaine/geste.ts'
import type { DuelDePartie } from '../domaine/partie.ts'
import { CommeToi } from '../composants/CommeToi.tsx'
import { mouvementReduit } from '../navigateur/mouvement.ts'
import { lancerHorloge } from '../navigateur/horloge-des-animations.ts'
import { ALLUMAGE_MS, DEFILEMENT_DU_RAPPORT_MS, DELAI_DEFILEMENT_ANIME_MS } from './animations-partie.ts'
import './EcranDuel.css'

/**
 * L'écran Duel est « contrôlé » : il ne décide de rien, il affiche ce qu'on lui donne.
 * C'est la Partie qui garde le choix du joueur et qui décide de la suite.
 */
type Props = {
  duel: DuelDePartie
  /** Identifiant du Geste choisi, ou null tant que le joueur n'a pas choisi. */
  choix: string | null
  onChoisir: (idGeste: string) => void
  /** Ce qui s'affiche à la fin de l'explication (ex. le bouton « Duel suivant »). */
  suite?: ReactNode
  /** Le Taux d'erreur de ce Duel, en pour cent (null : rien à afficher) : le verdict en tire « 72 % comme toi ». */
  tauxDErreur?: number | null
}

/**
 * Délai pendant lequel le joueur voit les chiffres sur les cartes avant de descendre vers l'explication, si
 * l'appareil demande de réduire les animations (sinon DELAI_DEFILEMENT_ANIME_MS), et sur le téléphone d'une Séance.
 */
export const DELAI_DEFILEMENT_MS = 1500

export function EcranDuel({ duel, choix, onChoisir, suite, tauxDErreur = null }: Props) {
  const revele = choix !== null
  // Une « référence » vers l'élément HTML de l'explication, pour pouvoir y faire défiler la page.
  const explication = useRef<HTMLDivElement>(null)
  const cartes = useRef<HTMLDivElement>(null)
  const bonChoix = choix !== null && estBonChoix(duel, choix)

  // Bon choix : un éclat de confettis part de la carte gagnante quand elle s'allume (animations-partie.ts ; rien si
  // les animations sont réduites).
  useEffect(() => {
    if (!bonChoix) return
    const gagnante = cartes.current?.querySelector('.carte--plus-emetteur')
    if (!gagnante) return
    let arreter = () => {}
    const horloge = lancerHorloge(gagnante, ALLUMAGE_MS, () => {
      arreter = lancerEclat(gagnante.getBoundingClientRect())
    })
    // En quittant le Duel, on annule l'éclat, ou on l'arrête s'il est en cours.
    return () => {
      horloge.arreter()
      arreter()
    }
  }, [bonChoix])

  // Après le choix : le temps de voir la révélation, puis on descend vers l'explication.
  // Sans animation si le joueur a demandé à son appareil de réduire les animations.
  useEffect(() => {
    if (!revele) return
    const reduit = mouvementReduit()
    const minuteur = window.setTimeout(() => {
      // D'abord le focus (sans défiler), ensuite le défilement : dans l'autre ordre,
      // le focus interrompt l'animation de défilement dans Chrome.
      explication.current?.focus({ preventScroll: true })
      explication.current?.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' })
    }, reduit ? DELAI_DEFILEMENT_MS : DELAI_DEFILEMENT_ANIME_MS)
    // Si le joueur passe au Duel suivant avant la fin du délai, on annule le défilement prévu.
    return () => window.clearTimeout(minuteur)
  }, [revele, duel])

  // « Duel suivant » est fixé en bas de l'écran : la page garde sous elle la place de la barre (index.css).
  // Sa hauteur exacte (zoom, taille du texte, encoche de l'iPhone) est mesurée et donnée à la page.
  const barreDeSuite = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const barre = barreDeSuite.current
    if (!barre) return
    const racine = document.documentElement
    const mesurer = () => racine.style.setProperty('--hauteur-suite', `${barre.offsetHeight}px`)
    mesurer()
    const observateur = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(mesurer)
    observateur?.observe(barre)
    return () => {
      observateur?.disconnect()
      racine.style.removeProperty('--hauteur-suite')
    }
  }, [revele])

  // Raccourcis clavier : 1 choisit la première carte, 2 la seconde (tant que rien n'est choisi).
  useEffect(() => {
    if (revele) return
    const surTouche = (evenement: KeyboardEvent) => {
      if (evenement.altKey || evenement.ctrlKey || evenement.metaKey) return
      // Pendant une boîte de dialogue (ex. l'annonce d'un Duel thématique), les touches lui reviennent.
      if (evenement.target instanceof Element && evenement.target.closest('dialog')) return
      if (evenement.key === '1') onChoisir(duel.a.id)
      if (evenement.key === '2') onChoisir(duel.b.id)
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [revele, duel, onChoisir])

  const etatDe = (geste: GesteCalcule): EtatCarte => {
    if (!revele) return 'question'
    if (geste.id === plusEmetteur(duel).id) return 'plus-emetteur'
    return geste.id === choix ? 'mauvais-choix' : 'autre'
  }

  const carte = (geste: GesteCalcule, raccourci: string) => (
    <CarteGeste
      geste={geste}
      etat={etatDe(geste)}
      choisie={geste.id === choix}
      raccourci={raccourci}
      onChoisir={() => onChoisir(geste.id)}
    />
  )

  const r = rapport(duel)

  return (
    // duel--question puis duel--revele : chaque moment a ses animations (EcranDuel.css).
    <section className={`duel duel--${revele ? 'revele' : 'question'}`} aria-labelledby="duel-question">
      <h2 id="duel-question" className="duel__question">
        Lequel émet le plus ?
      </h2>

      <div ref={cartes} className="duel__cartes">
        {carte(duel.a, '1')}
        {revele ? (
          <div className="duel__rapport">
            {/* Le ×N défile de ×1 à sa valeur, en même temps que les empreintes apparaissent. */}
            <b>
              <NombreQuiDefile
                final={formaterRapport(r)}
                enCours={(avancement) => formaterRapportEnCours(1 + (r - 1) * avancement, r)}
                actif={!mouvementReduit()}
                duree={DEFILEMENT_DU_RAPPORT_MS}
              />
            </b>
            <small>fois plus</small>
          </div>
        ) : (
          <div className="duel__vs" aria-hidden="true">
            VS
          </div>
        )}
        {carte(duel.b, '2')}
      </div>

      {/* Le bloc vers lequel la page défile : le verdict, puis l'explication. */}
      <div ref={explication} className="duel__resultat" tabIndex={-1}>
        {/* aria-live : un lecteur d'écran annonce le verdict dès qu'il apparaît. */}
        <div aria-live="polite">
          {revele && (
            <p className={`duel__verdict duel__verdict--${bonChoix ? 'bon' : 'mauvais'}`}>
              <span className="duel__verdict-texte">{bonChoix ? '✓ Bonne réponse !' : '✗ Raté !'}</span>
              {/* Sur la même ligne : la part des réponses qui vont dans le même sens (ADR 0006), lue au lancement. */}
              {tauxDErreur !== null && <CommeToi bon={bonChoix} taux={tauxDErreur} />}
            </p>
          )}
        </div>

        {revele && (
          <section className="duel__explication" aria-label="Explication">
            <ExplicationDuel duel={duel} />
          </section>
        )}
      </div>

      {/* La suite est fixée en bas de l'écran une fois le choix fait, au même endroit que le joueur lise
          l'explication ou remonte vers les cartes (EcranDuel.css). Elle vient après l'explication dans le code :
          l'ordre de lecture et de tabulation ne change pas. */}
      {revele && suite && (
        <div ref={barreDeSuite} className="duel__suite">
          <div className="duel__suite-barre">{suite}</div>
        </div>
      )}
    </section>
  )
}
