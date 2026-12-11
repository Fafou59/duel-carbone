import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Icone } from '../../composants/Icone.tsx'
import type { DuelDePartie } from '../../domaine/partie.ts'
import { mouvementReduit } from '../../navigateur/mouvement.ts'

/** Le temps que met la carte à rejoindre le bandeau. */
const RANGEMENT_MS = 450

/**
 * L'annonce d'un Duel thématique sur l'écran commun (issue 179) : la même carte qu'en solo, au centre, qui se range
 * ensuite dans le bandeau bleu. Contrairement au solo, ce n'est pas une fenêtre : elle ne prend pas le focus et ne
 * bloque rien, puisque les téléphones peuvent déjà répondre. Un clic n'importe où la range, comme le bouton principal.
 *
 * Cachée aux lecteurs d'écran : le bandeau, présent dès le début, dit exactement la même chose.
 */
export function CarteThematique({
  duel,
  ouverte,
  bandeau,
  onRanger,
}: {
  duel: DuelDePartie
  ouverte: boolean
  /** Le bandeau bleu, où la carte va se ranger. */
  bandeau: RefObject<HTMLElement | null>
  onRanger: () => void
}) {
  const carte = useRef<HTMLDivElement>(null)
  // Une page ouverte en plein Duel ne montre que le bandeau.
  const [presente, setPresente] = useState(ouverte)

  useLayoutEffect(() => {
    if (ouverte || !presente) return
    const ranger = () => setPresente(false)
    const element = carte.current
    const cible = bandeau.current?.getBoundingClientRect()
    if (!element?.animate || !cible || mouvementReduit()) return ranger()
    const ici = element.getBoundingClientRect()
    const dx = cible.left + cible.width / 2 - (ici.left + ici.width / 2)
    const dy = cible.top + cible.height / 2 - (ici.top + ici.height / 2)
    const echelle = ici.height > 0 ? cible.height / ici.height : 1
    const animation = element.animate([{}, { transform: `translate(${dx}px, ${dy}px) scale(${echelle})`, opacity: 0.2 }], {
      duration: RANGEMENT_MS,
      easing: 'ease-in',
      fill: 'forwards',
    })
    animation.onfinish = ranger
    return () => animation.cancel()
  }, [ouverte, presente, bandeau])

  if (!presente || !duel.thematique) return null
  return (
    <div className={`an-carte${ouverte ? '' : ' an-carte--se-range'}`} aria-hidden="true" onClick={onRanger}>
      <div ref={carte} className="an-carte__contenu">
        <p className="an-carte__titre">★ Duel thématique</p>
        <p className="an-carte__duo">
          <Icone id={duel.a.id} /> <small>ou</small> <Icone id={duel.b.id} />
        </p>
        <p className="an-carte__nom">{duel.thematique.titre}</p>
        <p className="an-carte__accroche">{duel.thematique.accroche}</p>
      </div>
    </div>
  )
}
