/**
 * Faire glisser un élément de son ancienne place vers la nouvelle. L'élément est déjà rangé à sa nouvelle place ; on le
 * redessine à l'ancienne avec `transform`, puis on le laisse revenir. Le navigateur ne recalcule donc pas la mise en
 * page à chaque image : le mouvement reste fluide, même sur un téléphone.
 *
 * Sans `animate` (jsdom) ou si l'appareil demande de réduire les animations, rien ne bouge.
 */
import { mouvementReduit } from './mouvement.ts'

type Place = Pick<DOMRect, 'left' | 'top' | 'height'>
const DOUCEMENT = 'cubic-bezier(0.3, 0, 0.2, 1)'

/**
 * `depuis` : l'ancienne place, ou null pour un élément qui n'était pas là, et qui arrive alors par le bas.
 * Renvoie de quoi l'amener tout de suite à sa place.
 */
export function glisserDepuis(element: HTMLElement, depuis: Place | null, duree: number): () => void {
  if (!element.animate || mouvementReduit()) return () => {}
  const ici = element.getBoundingClientRect()
  const transformOrigin = 'left top'
  const echelle = depuis && ici.height > 0 ? depuis.height / ici.height : 1
  const depart: Keyframe = depuis
    ? { transformOrigin, transform: `translate(${depuis.left - ici.left}px, ${depuis.top - ici.top}px) scale(${echelle})` }
    : { transformOrigin, transform: `translateY(${ici.height * 2}px)`, opacity: 0 }
  const arrivee: Keyframe = depuis ? { transformOrigin, transform: 'none' } : { transformOrigin, transform: 'none', opacity: 1 }
  const animation = element.animate([depart, arrivee], { duration: duree, easing: DOUCEMENT })
  return () => animation.cancel()
}
