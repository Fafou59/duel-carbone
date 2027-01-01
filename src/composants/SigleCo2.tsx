/** Lu par la voix, invisible à l'écran : une taille nulle, dans la ligne (index.css). */
const ALaVoix = ({ children }: { children: string }) => (
  <span className="a-la-voix" data-nosnippet="">
    {children}
  </span>
)

/**
 * « CO2 » et « CO2e », tels qu'ils s'affichent et tels qu'ils se disent (#236). Les voix françaises de Windows prennent
 * « CO » pour l'abréviation de « Compagnie » et lisent « CO2e » « Compagnie deuxième » (entendu par Fabien avec NVDA).
 * Des espaces invisibles séparent donc les lettres : la voix dit « C O 2 équivalent ».
 *
 * Ce sont bien les lettres affichées qui sont lues, et tout reste dans la même ligne. Un texte de remplacement posé à
 * côté ne marchait pas : à la souris, NVDA lit ce qui est sous le pointeur, n'y trouvait rien et s'arrêtait.
 */
export function Sigle({ sigle }: { sigle: 'CO2' | 'CO2e' }) {
  return (
    <>
      C<ALaVoix> </ALaVoix>O<ALaVoix> </ALaVoix>2
      {sigle === 'CO2e' && (
        <>
          <span aria-hidden="true">e</span>
          <ALaVoix> équivalent</ALaVoix>
        </>
      )}
    </>
  )
}

export const CO2 = () => <Sigle sigle="CO2" />
export const CO2e = () => <Sigle sigle="CO2e" />
