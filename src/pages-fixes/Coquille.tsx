import type { ReactNode } from 'react'
import { IMPACT_CO2_DOC } from '../liens.ts'
import { ADRESSES } from '../navigateur/adresse.ts'

/**
 * L'en-tête et le pied de page du jeu (App.tsx), sans ce qui demande le jeu lui-même : l'entrée du Compte et
 * « Comment ça marche ? ». Ils arrivent avec le JavaScript, quand React remplace la page.
 */
export function Coquille({ children }: { children: ReactNode }) {
  return (
    <div className="page">
      <header className="entete">
        <h1>
          <a className="entete__lien" href={ADRESSES.jeu}>
            <img className="entete__logo" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="36" height="36" />
            Duel Carbone
          </a>
        </h1>
      </header>
      <main>{children}</main>
      <footer className="pied">
        <p>
          <a href={ADRESSES.enSavoirPlus}>En savoir plus</a> · <a href={ADRESSES.mentionsLegales}>Mentions légales</a> ·{' '}
          <a href={IMPACT_CO2_DOC}>Chiffres de l'ADEME</a>
        </p>
      </footer>
    </div>
  )
}
