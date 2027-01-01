import type { ReactNode } from 'react'
import { Sigle } from './SigleCo2.tsx'

/**
 * Un texte déjà écrit (un chiffre formaté, un Conseil, l'explication d'un Duel thématique), ses « CO2 » et « CO2e » dits
 * correctement par les lecteurs d'écran (voir SigleCo2.tsx).
 */
export function direCo2(texte: string): ReactNode {
  return texte.split(/(CO2e?)/).map((morceau, i) => (morceau === 'CO2' || morceau === 'CO2e' ? <Sigle key={i} sigle={morceau} /> : morceau))
}
