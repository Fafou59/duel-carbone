import { ADRESSES } from '../navigateur/adresse.ts'
import type { EtatDuCompte } from '../navigateur/compte.ts'
import './EntreeDuCompte.css'

type Props = {
  /** Le Compte, si le serveur l'a dit ouvert (sinon null). */
  compte: EtatDuCompte | null
  /** La Progression de cet appareil a déjà rejoint un Compte : l'entrée reste là, même quand le serveur ne répond pas. */
  relie: boolean
  /** On est sur la page du Compte : l'entrée le dit aux lecteurs d'écran. */
  surLaPage: boolean
}

/**
 * L'entrée permanente et discrète du Compte facultatif (ADR 0009), en haut à droite de l'en-tête : une pilule, un
 * lien vers #compte, jamais une fenêtre. Elle est absente si le Compte est fermé (la production, tant que
 * COMPTE_OUVERT n'est pas à « oui ») ou si le serveur ne répond pas… sauf sur un appareil relié à un Compte : hors
 * ligne, voir disparaître « Mon compte » ferait croire qu'on a été déconnecté. Choisie au prototype de la PR 194.
 *
 * Sur un petit écran, il ne reste que l'icône : le texte, caché à l'œil, reste le nom du lien.
 */
export function EntreeDuCompte({ compte, relie, surLaPage }: Props) {
  const connecte = compte ? compte.connecte : relie
  if (!connecte && !compte?.cleDeSite) return null
  return (
    <a
      className={`entree-compte${connecte ? ' entree-compte--connecte' : ''}`}
      href={ADRESSES.compte}
      aria-current={surLaPage ? 'page' : undefined}
    >
      <Silhouette />
      <span className="entree-compte__texte">{connecte ? 'Mon compte' : 'Retrouver ma progression'}</span>
    </a>
  )
}

/** Une silhouette pleine, dessinée ici, de la couleur du texte : lisible en mode clair comme en mode sombre. */
function Silhouette() {
  return (
    <svg className="entree-compte__icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="8" r="4.2" fill="currentColor" />
      <path d="M3.8 20.6c.7-4.3 4.1-7 8.2-7s7.5 2.7 8.2 7c.1.5-.3.9-.8.9H4.6c-.5 0-.9-.4-.8-.9z" fill="currentColor" />
    </svg>
  )
}
