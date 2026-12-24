import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

/** Le fichier d'un écran n'est pas arrivé (réseau perdu, ou fichier disparu après une nouvelle version). */
export class ErreurDeChargement extends Error {
  override name = 'ErreurDeChargement'
}

/**
 * Un écran chargé à part, seulement quand on l'ouvre (`lazy` de React). Si son fichier n'arrive pas, l'erreur est
 * marquée : la barrière d'erreur sait alors que recharger la page peut suffire, ce qui n'est pas vrai d'un plantage.
 */
export function ecranALaDemande<Props>(charger: () => Promise<ComponentType<Props>>): LazyExoticComponent<ComponentType<Props>> {
  return lazy(() =>
    charger().then(
      (ecran) => ({ default: ecran }),
      (cause: unknown) => {
        throw new ErreurDeChargement("Un écran du jeu n'a pas pu se charger.", { cause })
      },
    ),
  )
}
