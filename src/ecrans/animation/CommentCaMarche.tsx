/**
 * « Comment ça marche », sur l'écran de création d'une Séance : un carrousel de quatre vues dans une fenêtre, une image
 * et un texte chacune (issue 179). Rien ne défile tout seul : chacun avance à son rythme.
 *
 * Les quatre vues sont côte à côte dans une piste qui défile sur le côté, et le navigateur s'arrête de lui-même sur
 * chacune (« scroll-snap », en CSS). Au doigt ou au pavé tactile, on fait donc glisser la piste, sans code ; à la souris
 * et au clavier, les boutons et les flèches ← → la font défiler.
 */
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { useGlisserPourFermer } from '../../navigateur/glisser.ts'
import { mouvementReduit } from '../../navigateur/mouvement.ts'
import { ImageDuel, ImageEcran, ImagePodium, ImageRejoindre } from './images-du-carrousel.tsx'
import '../../composants/Tutoriel.css'
import './CommentCaMarche.css'

const VUES: { titre: string; texte: string; image: ReactNode }[] = [
  {
    titre: "Affiche l'écran",
    texte: 'Sur un projecteur, une télé, ou ton téléphone posé en paysage.',
    image: <ImageEcran />,
  },
  {
    titre: 'Fais entrer les participants',
    texte: 'Ils scannent le QR code ou ouvrent ton lien, puis choisissent un pseudo.',
    image: <ImageRejoindre />,
  },
  {
    titre: 'Lance les duels',
    texte: 'Chacun répond, puis la réponse se révèle. Une question ? Ouvre le détail des émissions.',
    image: <ImageDuel />,
  },
  {
    titre: 'Découvrez le podium',
    texte: 'Après 10 duels : le classement, les duels qui ont trompé la salle et un conseil.',
    image: <ImagePodium />,
  },
]
const DERNIERE = VUES.length - 1

/** Le doigt fait défiler la piste : on lit la vue atteinte une fois le défilement calmé, pas pendant. */
const FIN_DU_DEFILEMENT_MS = 100

function Carrousel({ onFermer }: { onFermer: () => void }) {
  const [vue, setVue] = useState(0)
  const piste = useRef<HTMLDivElement>(null)
  const minuteur = useRef(0)
  /** La vue vers laquelle un bouton ou une flèche fait défiler la piste ; null quand c'est le doigt qui la mène. */
  const enRoute = useRef<number | null>(null)
  useEffect(() => () => window.clearTimeout(minuteur.current), [])

  const aller = (demandee: number) => {
    const cible = Math.min(DERNIERE, Math.max(0, demandee))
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

  // Les flèches, écoutées sur toute la page tant que la fenêtre est ouverte : elles marchent dès l'ouverture, quand le
  // focus est encore sur la croix, et après un clic dans le vide, quand il n'est plus nulle part.
  const surTouche = useEffectEvent((evenement: KeyboardEvent) => {
    const cible = { ArrowRight: vue + 1, ArrowLeft: vue - 1, Home: 0, End: DERNIERE }[evenement.key]
    if (cible === undefined) return
    // Sans cela, le navigateur ferait aussi défiler la piste de quelques pixels, de son côté.
    evenement.preventDefault()
    aller(cible)
  })
  useEffect(() => {
    const ecouter = (evenement: KeyboardEvent) => surTouche(evenement)
    window.addEventListener('keydown', ecouter)
    return () => window.removeEventListener('keydown', ecouter)
  }, [])

  return (
    <div className="carrousel">
      {/* Les points ne sont qu'un dessin : un texte caché annonce la vue aux lecteurs d'écran à chaque changement. */}
      <div className="diaporama__points">
        <span className="visuellement-cache" aria-live="polite">
          Étape {vue + 1} sur {VUES.length} : {VUES[vue].titre}
        </span>
        {VUES.map((_, i) => (
          <span key={i} className={`diaporama__point${i === vue ? ' actif' : ''}`} aria-hidden="true" />
        ))}
      </div>
      {/* tabIndex : une zone qui défile doit pouvoir recevoir le focus, pour défiler aussi au clavier. */}
      <div
        ref={piste}
        className="carrousel__piste"
        role="group"
        aria-label="Les étapes d'une séance"
        tabIndex={0}
        onScroll={surDefilement}
        onPointerDown={prendreLaMain}
        onWheel={prendreLaMain}
      >
        <ol>
          {VUES.map(({ titre, texte, image }, i) => (
            <li key={titre}>
              <div className="carrousel__image">{image}</div>
              <div className="carrousel__textes">
                <h3>
                  {i + 1}. {titre}
                </h3>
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
        <button type="button" className="bouton" onClick={() => (vue === DERNIERE ? onFermer() : aller(vue + 1))}>
          {vue === DERNIERE ? "C'est compris" : 'Suivant →'}
        </button>
      </div>
    </div>
  )
}

/** Le bouton « Comment ça marche » et la fenêtre qu'il ouvre. */
export function CommentCaMarche() {
  const [ouvert, setOuvert] = useState(false)
  const fenetre = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (ouvert && !fenetre.current?.open) fenetre.current?.showModal()
  }, [ouvert])
  // Fermer la fenêtre prévient React par « onClose », comme la touche Échap.
  const fermer = () => fenetre.current?.close()
  useGlisserPourFermer(fenetre, fermer)
  return (
    <>
      <button type="button" className="bouton bouton--secondaire" onClick={() => setOuvert(true)}>
        Comment ça marche
      </button>
      <dialog ref={fenetre} className="fenetre tutoriel an-carrousel" aria-labelledby="an-carrousel-titre" onClose={() => setOuvert(false)}>
        <div className="tutoriel__entete">
          <h2 id="an-carrousel-titre">Comment ça marche</h2>
          <button type="button" className="tutoriel__fermer" aria-label="Fermer" onClick={fermer}>
            ✕
          </button>
        </div>
        {/* Rouvrir la fenêtre repart de la première vue. */}
        {ouvert && <Carrousel onFermer={fermer} />}
      </dialog>
    </>
  )
}
