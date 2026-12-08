/**
 * L'annonce du Boss (PRD docs/prd-survie.md, section 5) : en plein écran, sombre et doré, avant le 6e Duel du Palier.
 * Deux cas : un Duel thématique (son titre et son accroche) ou un Duel tiré au hasard une tranche au-dessus. Les deux
 * finissent par l'enjeu : réussir ce Duel fait passer au Palier suivant. Le bouton ou Échap la ferment.
 */
import { useEffect, useRef } from 'react'
import { Icone } from '../../composants/Icone.tsx'
import type { DuelDePartie } from '../../domaine/partie.ts'
import { placeDansLePalier } from '../../domaine/survie.ts'

type Props = { duel: DuelDePartie; index: number; palier: number; onFermer: () => void }

export function AnnonceBoss({ duel, index, palier, onFermer }: Props) {
  const boite = useRef<HTMLDialogElement>(null)
  const bouton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    // showModal() : Échap ferme l'annonce, et le reste de la page attend derrière.
    if (boite.current && !boite.current.open) boite.current.showModal()
    bouton.current?.focus()
  }, [])
  const t = duel.thematique
  return (
    <dialog ref={boite} className="survie__annonce" aria-labelledby="survie-annonce-titre" onClose={onFermer}>
      <div className="survie__annonce-contenu">
        <p className="survie__annonce-palier">
          Palier {palier} · Duel {placeDansLePalier(index) + 1}
        </p>
        <h2 id="survie-annonce-titre" className="survie__annonce-titre">
          <span className="survie__annonce-couronne" aria-hidden="true">
            👑
          </span>
          Boss
        </h2>
        <p className="survie__annonce-duo" aria-hidden="true">
          <span>
            <Icone id={duel.a.id} />
          </span>
          <b>VS</b>
          <span>
            <Icone id={duel.b.id} />
          </span>
        </p>
        {t ? (
          <>
            <p className="survie__annonce-nom">
              <span aria-hidden="true">★ </span>
              {t.titre}
            </p>
            <p className="survie__annonce-texte">{t.accroche}</p>
            <p className="survie__annonce-enjeu">Réussis ce Duel pour passer au Palier {palier + 1}.</p>
          </>
        ) : (
          <>
            <p className="survie__annonce-noms">
              {duel.a.titre} <small>ou</small> {duel.b.titre}
            </p>
            <p className="survie__annonce-enjeu">
              Plus difficile que tous les Duels jusqu'ici. Réussis-le pour passer au Palier {palier + 1}.
            </p>
          </>
        )}
        <button ref={bouton} type="button" className="bouton bouton--survie survie__annonce-bouton" onClick={() => boite.current?.close()}>
          Affronter le Boss
        </button>
      </div>
    </dialog>
  )
}
