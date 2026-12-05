/**
 * PROTOTYPE (jetable, issue 168) : le passage de Palier, après un Boss battu. La variante B n'a pas d'écran à elle :
 * elle vit dans la révélation du Boss (voir PrototypeSurvie.tsx).
 */
import { useEffect, useRef, useState } from 'react'
import { Icone } from '../../composants/Icone.tsx'
import { formaterMultiple } from '../../domaine/format.ts'
import type { LigneRecapitulatif } from '../../domaine/recapitulatif.ts'
import { mouvementReduit } from '../../navigateur/mouvement.ts'

type Props = {
  /** Le Palier qui commence. */
  palier: number
  serie: number
  record: number
  /** Les 6 Duels du Palier qui vient d'être bouclé. */
  lignes: LigneRecapitulatif[]
  onContinuer: () => void
  refTitre: (e: HTMLElement | null) => void
}

const DUREE_MS = 2600

/** A : un court écran « Palier 3 », qui passe tout seul au Duel suivant (ou plus tôt, d'un toucher). */
export function PalierA({ palier, serie, onContinuer, refTitre }: Props) {
  const continuer = useRef(onContinuer)
  const [pause, setPause] = useState(false)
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
      <p className="ps-palier-a__texte">
        {serie} Duels d'affilée. Les Duels repartent un peu plus faciles, puis se resserrent jusqu'au prochain Boss.
      </p>
      {!pause && !mouvementReduit() && <span className="ps-palier-a__temps" style={{ animationDuration: `${DUREE_MS}ms` }} />}
      <div className="ps-palier-a__actions">
        <button type="button" className="bouton" onClick={onContinuer}>
          C'est parti →
        </button>
        {!pause && (
          <button type="button" className="ps-lien-bouton" onClick={() => setPause(true)}>
            Attendre
          </button>
        )}
      </div>
    </section>
  )
}

/** C : le bilan du Palier bouclé, ses 6 Duels en une colonne, avant de lancer le suivant. */
export function PalierC({ palier, serie, record, lignes, onContinuer, refTitre }: Props) {
  return (
    <section className="ps-palier-c" aria-labelledby="ps-palier-c-titre">
      <h2 id="ps-palier-c-titre" ref={refTitre} tabIndex={-1}>
        Palier {palier - 1} bouclé
      </h2>
      <ul className="ps-palier-c__duels">
        {lignes.map((l, k) => (
          <li key={l.numero} className={k === lignes.length - 1 ? 'ps-palier-c__boss' : undefined}>
            <span className="ps-palier-c__marque" aria-hidden="true">
              {k === lignes.length - 1 ? '👑' : '✓'}
            </span>
            <span aria-hidden="true" className="ps-palier-c__equivalence">
              1 <Icone id={l.plus.id} /> = {formaterMultiple(l.rapport)} <Icone id={l.moins.id} />
            </span>
            <span className="visuellement-cache">
              {l.plus.titre} émet {formaterMultiple(l.rapport)} fois plus que {l.moins.titre}
            </span>
            {k === lignes.length - 1 && l.duel.thematique && <small>{l.duel.thematique.titre}</small>}
          </li>
        ))}
      </ul>
      <p className="ps-palier-c__serie">
        <b>{serie}</b> Duels d'affilée
        {record > 0 && (serie > record ? <span className="ps-record-battu"> · 🏆 record battu !</span> : <span> · record {record}</span>)}
      </p>
      <p className="ps-palier-c__suite">
        Palier {palier} : 5 Duels, du plus large au plus serré, puis un nouveau Boss.
      </p>
      <button type="button" className="bouton" onClick={onContinuer}>
        Palier {palier} →
      </button>
    </section>
  )
}
