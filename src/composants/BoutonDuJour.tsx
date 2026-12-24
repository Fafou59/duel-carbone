import { useEffect, useRef } from 'react'
import './BoutonDuJour.css'

type Props = {
  numero: number
  /** Le Duel du jour est commencé : on le reprend. */
  enCours: boolean
  /** Faux tant que le calendrier des Duels du jour n'est pas là : le bouton attend. */
  calendrierPret: boolean
  /** Le nombre de fois où le calendrier a été demandé sans arriver (0 : il est là, ou en route). */
  echecs?: number
  onJouer: () => void
  onReessayer?: () => void
}

/** Le bouton du Duel du jour et, si le calendrier n'arrive pas, ce qui s'est passé et comment le redemander. */
export function BoutonDuJour({ numero, enCours, calendrierPret, echecs = 0, onJouer, onReessayer }: Props) {
  const bouton = useRef<HTMLButtonElement>(null)
  // « Réessayer » disparaît quand le calendrier arrive : le clavier passe alors au bouton qui vient de se réveiller.
  const aReessaye = useRef(false)
  useEffect(() => {
    if (calendrierPret && aReessaye.current) bouton.current?.focus()
  }, [calendrierPret])

  return (
    <>
      <button ref={bouton} type="button" className="bouton accueil__gros" onClick={onJouer} disabled={!calendrierPret}>
        {enCours ? 'Reprendre' : 'Jouer'} le Duel du jour n° {numero}
      </button>
      {!calendrierPret && echecs > 0 && (
        <div className="calendrier-rate">
          {/* key : après un nouvel échec, la phrase est remise dans la page, donc relue par le lecteur d'écran. */}
          <p key={echecs} role="alert">
            Le Duel du jour ne s'est pas chargé. Vérifie ta connexion.
          </p>
          <button
            type="button"
            className="lien-bouton"
            onClick={() => {
              aReessaye.current = true
              onReessayer?.()
            }}
          >
            Réessayer
          </button>
        </div>
      )}
    </>
  )
}
