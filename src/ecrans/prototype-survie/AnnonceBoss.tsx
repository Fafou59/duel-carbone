/**
 * PROTOTYPE (jetable, issue 168) : trois annonces du Boss, chacune dans les deux cas (Duel thématique avec son titre
 * et son accroche, ou Duel tiré au hasard une tranche au-dessus).
 */
import { useEffect, useRef } from 'react'
import { Icone } from '../../composants/Icone.tsx'
import type { DuelDePartie } from '../../domaine/partie.ts'

type Props = { duel: DuelDePartie; palier: number; onFermer: () => void }

const ACCROCHE_AU_HASARD = (palier: number) =>
  `Plus serré que tous les Duels du Palier. Gagne-le, et tu passes au Palier ${palier + 1}.`

/** Une boîte de dialogue ouverte avec showModal() : Échap la ferme, le reste de la page attend. */
function useDialogue() {
  const boite = useRef<HTMLDialogElement>(null)
  const bouton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (boite.current && !boite.current.open) boite.current.showModal()
    bouton.current?.focus()
  }, [])
  return { boite, bouton, fermer: () => boite.current?.close() }
}

/** A : la carte de l'annonce thématique actuelle, coiffée d'un bandeau « Boss du Palier 2 ». */
export function AnnonceBossA({ duel, palier, onFermer }: Props) {
  const { boite, bouton, fermer } = useDialogue()
  const t = duel.thematique
  return (
    <dialog ref={boite} className="ps-annonce-a" aria-labelledby="ps-annonce-a-titre" onClose={onFermer}>
      <p className="ps-annonce-a__bandeau">
        <span aria-hidden="true">👑 </span>Boss du Palier {palier}
      </p>
      <div className="ps-annonce-a__contenu">
        {t && (
          <p className="ps-annonce-a__type">
            <span aria-hidden="true">★ </span>Duel thématique
          </p>
        )}
        <p className="ps-annonce-a__duo" aria-hidden="true">
          <Icone id={duel.a.id} /> <small>ou</small> <Icone id={duel.b.id} />
        </p>
        <h2 id="ps-annonce-a-titre" className="ps-annonce-a__nom">
          {t ? t.titre : 'Le Duel du Boss'}
        </h2>
        <p className="ps-annonce-a__texte">{t ? t.accroche : ACCROCHE_AU_HASARD(palier)}</p>
        <button ref={bouton} type="button" className="bouton ps-bouton-boss" onClick={fermer}>
          Au Duel !
        </button>
      </div>
    </dialog>
  )
}

/** B : tout l'écran, sombre et solennel. Le mot « Boss » d'abord, puis les deux Gestes et l'accroche. */
export function AnnonceBossB({ duel, palier, onFermer }: Props) {
  const { boite, bouton, fermer } = useDialogue()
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
        {t && (
          <p className="ps-annonce-b__nom">
            <span aria-hidden="true">★ </span>
            {t.titre}
          </p>
        )}
        {!t && (
          <p className="ps-annonce-b__noms">
            {duel.a.titre} <small>ou</small> {duel.b.titre}
          </p>
        )}
        <p className="ps-annonce-b__texte">{t ? t.accroche : ACCROCHE_AU_HASARD(palier)}</p>
        <button ref={bouton} type="button" className="bouton ps-bouton-boss ps-annonce-b__bouton" onClick={fermer}>
          Affronter le Boss
        </button>
      </div>
    </dialog>
  )
}

/** C : pas de fenêtre. Un encart au-dessus des cartes, qui reste là pendant le Duel ; les cartes prennent un cadre doré. */
export function AnnonceBossC({ duel, palier }: Omit<Props, 'onFermer'>) {
  const t = duel.thematique
  return (
    <aside className="ps-annonce-c" aria-label={`Boss du Palier ${palier}`}>
      <p className="ps-annonce-c__titre">
        <span aria-hidden="true">👑 </span>Boss du Palier {palier}
        {t && <span className="ps-annonce-c__type"> · ★ thématique</span>}
      </p>
      {t && <p className="ps-annonce-c__nom">{t.titre}</p>}
      <p className="ps-annonce-c__texte">{t ? t.accroche : ACCROCHE_AU_HASARD(palier)}</p>
    </aside>
  )
}
