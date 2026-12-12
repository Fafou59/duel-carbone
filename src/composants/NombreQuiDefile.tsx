import { useEffect, useState } from 'react'
import './NombreQuiDefile.css'

type Props = {
  /** Le texte final (« ×14 », « 8 ») : c'est lui que lisent les lecteurs d'écran, et lui qui reste à la fin. */
  final: string
  /** Le texte affiché pendant le défilement, selon l'avancement (de 0 à 1). */
  enCours: (avancement: number) => string
  /** Faux : le texte final tout de suite (animations réduites). */
  actif: boolean
  /** L'attente avant le défilement, en millisecondes. */
  delai?: number
  /** La durée du défilement, en millisecondes. */
  duree: number
}

/**
 * Un nombre qui défile jusqu'à sa valeur, vite au début puis de plus en plus lentement : le ×N d'un Duel, le score
 * de fin de Partie. Le texte final occupe déjà sa place, invisible, et le texte en cours s'affiche par-dessus : ce qui
 * l'entoure ne bouge pas pendant le défilement. Le défilement se joue à l'apparition.
 */
export function NombreQuiDefile({ final, enCours, actif, delai = 0, duree }: Props) {
  const [avancement, setAvancement] = useState(actif ? 0 : 1)
  useEffect(() => {
    if (!actif) return
    let image = 0
    let debut: number | null = null
    const avancer = (instant: number) => {
      debut ??= instant
      const t = Math.min(1, Math.max(0, (instant - debut - delai) / duree))
      setAvancement(1 - (1 - t) ** 3)
      if (t < 1) image = requestAnimationFrame(avancer)
    }
    image = requestAnimationFrame(avancer)
    return () => cancelAnimationFrame(image)
  }, [actif, delai, duree])

  const defile = avancement < 1
  return (
    <span className="nombre-qui-defile">
      <span className={defile ? 'nombre-qui-defile__place' : undefined}>{final}</span>
      {defile && (
        <span className="nombre-qui-defile__en-cours" aria-hidden="true">
          {enCours(avancement)}
        </span>
      )}
    </span>
  )
}
