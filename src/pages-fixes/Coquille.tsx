import type { ReactNode } from 'react'
import { ADRESSES } from '../navigateur/adresse.ts'

/**
 * L'en-tête et le pied de page du jeu (App.tsx), sans ce qui demande le jeu lui-même : l'entrée du Compte et
 * « Comment ça marche ? ». Ils arrivent avec le JavaScript, quand React remplace la page. En échange, le pied de page
 * mène ici aux Pages de présentation : dans le jeu, c'est l'accueil qui y mène, et un moteur de recherche ne le voit
 * pas (#240).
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
          <a href={ADRESSES.classe}>Faire jouer une classe</a> · <a href={ADRESSES.groupe}>Animer un groupe</a>
        </p>
      </footer>
    </div>
  )
}
