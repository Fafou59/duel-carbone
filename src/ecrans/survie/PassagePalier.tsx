/**
 * Le passage de Palier (PRD docs/prd-survie.md, section 5) : après un Boss battu, un court écran « Palier 4 » et une
 * phrase propre au Palier, tirée au hasard. Il passe seul au Duel suivant au bout de 3,2 s (une barre de temps, sauf si
 * les animations sont réduites) ; « C'est parti → » (ou Entrée) pour aller plus vite, « Attendre » pour rester.
 */
import { useEffect, useRef, useState } from 'react'
import { mouvementReduit } from '../../navigateur/mouvement.ts'

type Props = {
  /** Le Palier qui commence. */
  palier: number
  phrase: string
  onContinuer: () => void
  refTitre: (element: HTMLElement | null) => void
}

/** Un peu plus qu'une respiration : le temps de lire la phrase. */
export const DUREE_DU_PASSAGE_MS = 3200

export function PassagePalier({ palier, phrase, onContinuer, refTitre }: Props) {
  // Le joueur a demandé à rester : plus de passage automatique.
  const [pause, setPause] = useState(false)
  // « Attendre » disparaît une fois appuyé : le focus passe à « C'est parti → », sinon il retomberait en haut de page.
  const boutonContinuer = useRef<HTMLButtonElement>(null)
  const attendre = () => {
    setPause(true)
    boutonContinuer.current?.focus()
  }
  // La fonction reçue peut changer à chaque affichage : on garde la dernière, sans relancer la minuterie.
  const continuer = useRef(onContinuer)
  useEffect(() => {
    continuer.current = onContinuer
  })
  useEffect(() => {
    if (pause) return
    const minuteur = window.setTimeout(() => continuer.current(), DUREE_DU_PASSAGE_MS)
    return () => window.clearTimeout(minuteur)
  }, [pause])
  // Raccourci clavier, comme sur la révélation : le focus est sur le titre « Palier N », où Entrée ne ferait rien.
  // Sur un bouton, on laisse faire le bouton (« Attendre » doit rester « Attendre ») ; une touche tenue enfoncée,
  // celle qui vient de quitter la révélation, ne saute pas l'écran.
  useEffect(() => {
    const surTouche = (evenement: KeyboardEvent) => {
      if (evenement.key !== 'Enter' || evenement.repeat || evenement.defaultPrevented) return
      if (evenement.altKey || evenement.ctrlKey || evenement.metaKey || evenement.shiftKey) return
      const cible = evenement.target
      if (cible instanceof Element && cible.closest('a, button, input, select, textarea, [contenteditable]')) return
      evenement.preventDefault()
      continuer.current()
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [])
  return (
    <section className="survie__passage" aria-labelledby="survie-passage-titre">
      <p className="survie__passage-battu">
        <span aria-hidden="true">👑 </span>Boss battu !
      </p>
      <h2 id="survie-passage-titre" ref={refTitre} tabIndex={-1} className="survie__passage-titre">
        Palier <b>{palier}</b>
      </h2>
      <p className="survie__passage-texte">{phrase}</p>
      {!pause && !mouvementReduit() && (
        <span className="survie__passage-temps" style={{ animationDuration: `${DUREE_DU_PASSAGE_MS}ms` }} />
      )}
      <div className="survie__passage-actions">
        <button ref={boutonContinuer} type="button" className="bouton" aria-keyshortcuts="Enter" onClick={onContinuer}>
          C'est parti →
        </button>
        {!pause && (
          <button type="button" className="lien-bouton" onClick={attendre}>
            Attendre
          </button>
        )}
      </div>
    </section>
  )
}
