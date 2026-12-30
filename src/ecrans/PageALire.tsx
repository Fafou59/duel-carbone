import { ECRANS_A_LIRE, type NomDePageALire } from './pages-a-lire.ts'

/** Une page à lire (En savoir plus, Mentions légales, classe, groupe), chargée à part : voir pages-a-lire.ts. */
export function PageALire({ page }: { page: NomDePageALire }) {
  const Ecran = ECRANS_A_LIRE[page]
  return <Ecran />
}
