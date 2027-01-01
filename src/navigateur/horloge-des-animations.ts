/**
 * La même horloge pour ce que le code anime (un nombre qui défile, des confettis) et pour les animations CSS de l'écran.
 *
 * Le navigateur ne fait partir les animations CSS qu'une fois l'écran dessiné. Sur un téléphone lent, le premier dessin
 * d'une révélation prend parfois une demi-seconde : un compte commencé dès le choix (setTimeout, requestAnimationFrame)
 * serait alors presque fini quand la réponse s'allume. On demande donc l'heure à une animation vide, que le navigateur
 * fait partir en même temps que les autres.
 */
export type Horloge = {
  /** Le temps écoulé depuis le départ, en millisecondes : 0 tant que l'écran n'est pas dessiné. */
  temps: () => number
  arreter: () => void
}

/** Lance l'horloge sur `element`, pour `duree` ms, puis appelle `aLaFin` (jamais si on l'arrête avant). */
export function lancerHorloge(element: Element, duree: number, aLaFin?: () => void): Horloge {
  // Sans `animate` (jsdom, très vieux navigateur) : l'horloge ordinaire.
  if (!element.animate) {
    const debut = performance.now()
    const minuteur = aLaFin && window.setTimeout(aLaFin, duree)
    return { temps: () => performance.now() - debut, arreter: () => window.clearTimeout(minuteur) }
  }
  // « forwards » : une fois finie, elle reste à l'heure de fin au lieu de revenir à zéro.
  const animation = element.animate(null, { duration: duree, fill: 'forwards' })
  if (aLaFin) animation.onfinish = aLaFin
  return { temps: () => Number(animation.currentTime ?? 0), arreter: () => animation.cancel() }
}
