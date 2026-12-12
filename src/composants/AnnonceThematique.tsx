import { useEffect, useRef } from 'react'
import { Icone } from './Icone.tsx'
import type { DuelDePartie } from '../domaine/partie.ts'
import './AnnonceThematique.css'

type Props = {
  duel: DuelDePartie
  /** Appelé quand l'annonce se ferme, par « Au duel ! » ou par Échap. */
  onFermer: () => void
}

/**
 * L'annonce d'un Duel thématique, que le joueur découvre en arrivant dessus. Elle ne donne pas la réponse :
 * seulement les deux Gestes, le titre et l'accroche du Duel. Elle prend tout l'écran, comme l'annonce du Boss de la
 * Survie (survie/AnnonceBoss.tsx), dans le bleu des Duels thématiques : le titre frappe, puis le reste monte.
 *
 * C'est une balise <dialog> ouverte avec showModal() : le navigateur gère la touche Échap et rend le reste de la page
 * inaccessible tant qu'elle est ouverte. Elle remplit l'écran : pas de fond à toucher pour la fermer.
 */
export function AnnonceThematique({ duel, onFermer }: Props) {
  const boite = useRef<HTMLDialogElement>(null)
  const bouton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (boite.current && !boite.current.open) boite.current.showModal()
    bouton.current?.focus()
  }, [])

  return (
    <dialog ref={boite} className="annonce-thematique" aria-labelledby="annonce-thematique-titre" onClose={onFermer}>
      <div className="annonce-thematique__contenu">
        <h2 id="annonce-thematique-titre" className="annonce-thematique__titre">
          <span className="annonce-thematique__etoile" aria-hidden="true">
            ★
          </span>
          Duel thématique
        </h2>
        <p className="annonce-thematique__duo" aria-hidden="true">
          <span>
            <Icone id={duel.a.id} />
          </span>
          <b>VS</b>
          <span>
            <Icone id={duel.b.id} />
          </span>
        </p>
        {/* Le titre et l'accroche propres à ce Duel : ils piquent la curiosité sans donner la réponse. */}
        {duel.thematique && <p className="annonce-thematique__nom">{duel.thematique.titre}</p>}
        <p className="annonce-thematique__texte">
          {duel.thematique?.accroche ?? "Un duel choisi à la main pour ce qu'il nous apprend."}
        </p>
        <button ref={bouton} type="button" className="bouton annonce-thematique__bouton" onClick={() => boite.current?.close()}>
          Au duel !
        </button>
      </div>
    </dialog>
  )
}
