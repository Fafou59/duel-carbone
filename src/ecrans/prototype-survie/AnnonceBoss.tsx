/**
 * PROTOTYPE (jetable, issue 168) : l'annonce du Boss, en plein écran, sombre et dorée. Deux cas : un Duel thématique
 * (son titre et son accroche) ou un Duel tiré au hasard une tranche au-dessus. Les deux finissent par l'enjeu : réussir
 * ce Duel fait passer au Palier suivant.
 */
import { useEffect, useRef } from 'react'
import { Icone } from '../../composants/Icone.tsx'
import type { DuelDePartie } from '../../domaine/partie.ts'

type Props = { duel: DuelDePartie; palier: number; onFermer: () => void }

export function AnnonceBoss({ duel, palier, onFermer }: Props) {
  const boite = useRef<HTMLDialogElement>(null)
  const bouton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    // showModal() : Échap ferme l'annonce, le reste de la page attend.
    if (boite.current && !boite.current.open) boite.current.showModal()
    bouton.current?.focus()
  }, [])
  const t = duel.thematique
  return (
    <dialog ref={boite} className="ps-annonce-b" aria-labelledby="ps-annonce-b-titre" onClose={onFermer}>
      <div className="ps-annonce-b__contenu">
        <p className="ps-annonce-b__palier">Palier {palier} · Duel 6</p>
        <h2 id="ps-annonce-b-titre" className="ps-annonce-b__titre">
          <span className="ps-annonce-b__couronne" aria-hidden="true">
            👑
          </span>
          Boss
        </h2>
        <p className="ps-annonce-b__duo" aria-hidden="true">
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
            <p className="ps-annonce-b__nom">
              <span aria-hidden="true">★ </span>
              {t.titre}
            </p>
            <p className="ps-annonce-b__texte">{t.accroche}</p>
            <p className="ps-annonce-b__enjeu">Réussis ce Duel pour passer au Palier {palier + 1}.</p>
          </>
        ) : (
          <>
            <p className="ps-annonce-b__noms">
              {duel.a.titre} <small>ou</small> {duel.b.titre}
            </p>
            <p className="ps-annonce-b__enjeu">
              Plus difficile que tous les Duels jusqu'ici. Réussis-le pour passer au Palier {palier + 1}.
            </p>
          </>
        )}
        <button ref={bouton} type="button" className="bouton ps-bouton-boss ps-annonce-b__bouton" onClick={() => boite.current?.close()}>
          Affronter le Boss
        </button>
      </div>
    </dialog>
  )
}
