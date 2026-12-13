/**
 * « Comment ça marche », sur l'écran de création d'une Séance : un carrousel de quatre vues dans une fenêtre, une image
 * et un texte chacune (issue 179). Le carrousel lui-même est dans composants/Carrousel.tsx.
 */
import { useEffect, useRef, useState } from 'react'
import { Carrousel, type VueDuCarrousel } from '../../composants/Carrousel.tsx'
import { useGlisserPourFermer } from '../../navigateur/glisser.ts'
import { ImageDuel, ImageEcran, ImagePodium, ImageRejoindre } from './images-du-carrousel.tsx'
import './CommentCaMarche.css'

const VUES: VueDuCarrousel[] = [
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
        {ouvert && <Carrousel vues={VUES} libelle="Les étapes d'une séance" fin={{ libelle: "C'est compris", action: fermer }} />}
      </dialog>
    </>
  )
}
