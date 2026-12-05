/**
 * PROTOTYPE (jetable, issue 168) : le passage de Palier, après un Boss battu. Un court écran « Palier 3 » et une
 * phrase propre au Palier, qui passe tout seul au Duel suivant (ou plus tôt, d'un toucher).
 */
import { useEffect, useRef } from 'react'
import { mouvementReduit } from '../../navigateur/mouvement.ts'

type Props = {
  /** Le Palier qui commence. */
  palier: number
  phrase: string
  /** Le joueur a demandé à rester sur l'écran : plus de passage automatique. */
  pause: boolean
  onPause: () => void
  onContinuer: () => void
  refTitre: (e: HTMLElement | null) => void
}

// Un peu plus long qu'avant : il y a une phrase à lire.
const DUREE_MS = 3200

export function PassagePalier({ palier, phrase, pause, onPause, onContinuer, refTitre }: Props) {
  const continuer = useRef(onContinuer)
  useEffect(() => {
    if (pause) return
    const minuteur = window.setTimeout(() => continuer.current(), DUREE_MS)
    return () => window.clearTimeout(minuteur)
  }, [pause])
  return (
    <section className="ps-palier-a" aria-labelledby="ps-palier-a-titre">
      <p className="ps-palier-a__battu">
        <span aria-hidden="true">👑 </span>Boss battu !
      </p>
      <h2 id="ps-palier-a-titre" ref={refTitre} tabIndex={-1} className="ps-palier-a__titre">
        Palier <b>{palier}</b>
      </h2>
      <p key={phrase} className="ps-palier-a__texte">
        {phrase}
      </p>
      {!pause && !mouvementReduit() && <span className="ps-palier-a__temps" style={{ animationDuration: `${DUREE_MS}ms` }} />}
      <div className="ps-palier-a__actions">
        <button type="button" className="bouton" onClick={onContinuer}>
          C'est parti →
        </button>
        {!pause && (
          <button type="button" className="ps-lien-bouton" onClick={onPause}>
            Attendre
          </button>
        )}
      </div>
    </section>
  )
}
