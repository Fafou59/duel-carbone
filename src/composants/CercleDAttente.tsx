/**
 * Le cercle de l'écran d'attente (#118, src/index.css), seul et sans texte à l'écran : une page arrive. Il n'apparaît
 * qu'après 0,3 s, pour ne pas clignoter quand elle arrive vite. Son nom n'est dit que par les lecteurs d'écran.
 */
export function CercleDAttente() {
  return (
    <div className="attente-de-page">
      <div className="attente__cercle" role="progressbar" aria-label="La page arrive" />
    </div>
  )
}
