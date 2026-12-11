import { useEffect, useState } from 'react'
import { formaterRapport } from '../../domaine/format.ts'
import { DEFILEMENT_DU_RAPPORT_MS } from './animations.ts'

/**
 * Le rapport entre les deux Gestes. Pendant la révélation, il défile de ×1 à sa valeur, après `delai` ms ; les lecteurs
 * d'écran ne lisent que la valeur finale.
 */
export function RapportRevele({ valeur, defile, delai }: { valeur: number; defile: boolean; delai: number }) {
  // L'avancement du défilement, de 0 à 1.
  const [avancement, setAvancement] = useState(0)
  useEffect(() => {
    if (!defile) return
    let image = 0
    let debut: number | null = null
    const avancer = (instant: number) => {
      debut ??= instant
      const t = Math.min(1, Math.max(0, (instant - debut - delai) / DEFILEMENT_DU_RAPPORT_MS))
      // Vite au début, puis de plus en plus lentement : on voit venir la valeur finale.
      setAvancement(1 - (1 - t) ** 3)
      if (t < 1) image = requestAnimationFrame(avancer)
    }
    image = requestAnimationFrame(avancer)
    return () => cancelAnimationFrame(image)
  }, [defile, delai])

  return (
    <span className="an-rapport">
      {defile ? (
        <>
          <b aria-hidden="true">{formaterRapport(1 + (valeur - 1) * avancement)}</b>
          <span className="visuellement-cache">{formaterRapport(valeur)}</span>
        </>
      ) : (
        <b>{formaterRapport(valeur)}</b>
      )}
      <small>fois plus</small>
    </span>
  )
}
