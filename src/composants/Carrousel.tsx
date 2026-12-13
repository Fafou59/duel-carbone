/**
 * Un carrousel d'images et de textes, à faire défiler soi-même : « Comment ça marche », sur l'écran de création d'une
 * Séance (issue 179), et le déroulé des Pages de présentation (/classe, /groupe). Rien ne défile tout seul : chacun
 * avance à son rythme.
 *
 * Les vues sont côte à côte dans une piste qui défile sur le côté, et le navigateur s'arrête de lui-même sur chacune
 * (« scroll-snap », en CSS). Au doigt ou au pavé tactile, on fait donc glisser la piste, sans code ; à la souris et au
 * clavier, les boutons et les flèches ← → la font défiler. Toutes les vues sont dans la page : un moteur de recherche
 * ou un lecteur d'écran les lit toutes, et sans JavaScript (une page fixe), la piste défile encore au doigt.
 */
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent as ToucheReact, type ReactNode } from 'react'
import { mouvementReduit } from '../navigateur/mouvement.ts'
import './Tutoriel.css'
import './Carrousel.css'

export type VueDuCarrousel = { titre: string; texte: ReactNode; image: ReactNode }

type Props = {
  vues: VueDuCarrousel[]
  /** Le nom de la piste pour les lecteurs d'écran : « Les étapes d'une séance ». */
  libelle: string
  /** Le niveau du titre de chaque vue : h3 dans une fenêtre, h4 sous le titre d'une partie de page. */
  niveauDeTitre?: 'h3' | 'h4'
  /**
   * Le bouton de la dernière vue (« C'est compris », qui ferme la fenêtre). Sans lui, « Suivant » reste affiché, grisé.
   * Dans une fenêtre, les flèches marchent aussi sur toute la page ; sur une page, seulement dans le carrousel.
   */
  fin?: { libelle: string; action: () => void }
  /** Une classe de plus, pour la mise en page propre à un écran. */
  className?: string
}

/** Le doigt fait défiler la piste : on lit la vue atteinte une fois le défilement calmé, pas pendant. */
const FIN_DU_DEFILEMENT_MS = 100

export function Carrousel({ vues, libelle, niveauDeTitre = 'h3', fin, className }: Props) {
  const derniere = vues.length - 1
  const Titre = niveauDeTitre
  const [vue, setVue] = useState(0)
  const piste = useRef<HTMLDivElement>(null)
  const minuteur = useRef(0)
  /** La vue vers laquelle un bouton ou une flèche fait défiler la piste ; null quand c'est le doigt qui la mène. */
  const enRoute = useRef<number | null>(null)
  useEffect(() => () => window.clearTimeout(minuteur.current), [])

  const aller = (demandee: number) => {
    const cible = Math.min(derniere, Math.max(0, demandee))
    setVue(cible)
    enRoute.current = cible
    const element = piste.current
    element?.scrollTo?.({ left: cible * element.clientWidth, behavior: mouvementReduit() ? 'auto' : 'smooth' })
  }

  /** Le doigt, la souris ou le pavé tactile prennent la main : on suit la piste, où qu'elle aille. */
  const prendreLaMain = () => {
    enRoute.current = null
  }

  const surDefilement = () => {
    window.clearTimeout(minuteur.current)
    minuteur.current = window.setTimeout(() => {
      const element = piste.current
      if (!element?.clientWidth) return
      const atteinte = Math.round(element.scrollLeft / element.clientWidth)
      // Sur un appareil lent, le défilement peut marquer une pause avant d'arriver : la vue demandée reste la bonne,
      // sinon l'appui suivant sur une flèche repartirait de la vue d'avant, et serait perdu.
      if (enRoute.current !== null && enRoute.current !== atteinte) return
      enRoute.current = null
      setVue(atteinte)
    }, FIN_DU_DEFILEMENT_MS)
  }

  /** ← → (et Début, Fin) : vrai si la touche a fait changer de vue. */
  const surTouche = (touche: string): boolean => {
    const cible = { ArrowRight: vue + 1, ArrowLeft: vue - 1, Home: 0, End: derniere }[touche]
    if (cible === undefined) return false
    aller(cible)
    return true
  }

  // Dans une fenêtre, les flèches sont écoutées sur toute la page tant qu'elle est ouverte : elles marchent dès
  // l'ouverture, quand le focus est encore sur la croix, et après un clic dans le vide, quand il n'est plus nulle part.
  const surToucheDeLaPage = useEffectEvent((evenement: KeyboardEvent) => {
    // Sans cela, le navigateur ferait aussi défiler la piste de quelques pixels, de son côté.
    if (surTouche(evenement.key)) evenement.preventDefault()
  })
  const dansUneFenetre = fin !== undefined
  useEffect(() => {
    if (!dansUneFenetre) return
    const ecouter = (evenement: KeyboardEvent) => surToucheDeLaPage(evenement)
    window.addEventListener('keydown', ecouter)
    return () => window.removeEventListener('keydown', ecouter)
  }, [dansUneFenetre])
  // Sur une page, seulement quand le focus est dans le carrousel : ailleurs, Début et Fin font défiler la page.
  const surToucheDuCarrousel = (evenement: ToucheReact) => {
    if (!dansUneFenetre && surTouche(evenement.key)) evenement.preventDefault()
  }

  return (
    <div className={`carrousel${className ? ` ${className}` : ''}`} onKeyDown={surToucheDuCarrousel}>
      {/* Les points ne sont qu'un dessin : un texte caché annonce la vue aux lecteurs d'écran à chaque changement. */}
      <div className="diaporama__points">
        <span className="visuellement-cache" aria-live="polite">
          Étape {vue + 1} sur {vues.length} : {vues[vue].titre}
        </span>
        {vues.map((_, i) => (
          <span key={i} className={`diaporama__point${i === vue ? ' actif' : ''}`} aria-hidden="true" />
        ))}
      </div>
      {/* tabIndex : une zone qui défile doit pouvoir recevoir le focus, pour défiler aussi au clavier. */}
      <div
        ref={piste}
        className="carrousel__piste"
        role="group"
        aria-label={libelle}
        tabIndex={0}
        onScroll={surDefilement}
        onPointerDown={prendreLaMain}
        onWheel={prendreLaMain}
      >
        <ol>
          {vues.map(({ titre, texte, image }, i) => (
            <li key={titre}>
              <div className="carrousel__image">{image}</div>
              <div className="carrousel__textes">
                <Titre>
                  {i + 1}. {titre}
                </Titre>
                <p>{texte}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="diaporama__navigation">
        {/* aria-disabled plutôt que disabled : un bouton désactivé perdrait le focus, et le clavier avec lui. */}
        <button type="button" className="bouton bouton--secondaire" aria-disabled={vue === 0} onClick={() => aller(vue - 1)}>
          ← Précédent
        </button>
        {vue === derniere && fin ? (
          <button type="button" className="bouton" onClick={fin.action}>
            {fin.libelle}
          </button>
        ) : (
          <button type="button" className="bouton" aria-disabled={vue === derniere} onClick={() => aller(vue + 1)}>
            Suivant →
          </button>
        )}
      </div>
    </div>
  )
}
