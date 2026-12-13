import { ADRESSES } from '../navigateur/adresse.ts'
import { Icone } from './Icone.tsx'
import './CartesDuCarnet.css'

/** Où en est le Carnet : les Gestes découverts, sur tous ceux du catalogue actuel. */
export type EtatDuCarnet = { decouverts: number; total: number }

/** Au plus 5 icônes de nouveaux Gestes sur la carte de fin, puis « +n » (issue 208). */
const ICONES_AU_PLUS = 5

/**
 * L'entrée du Carnet sur l'accueil (prototype de l'issue 165, variante A) : « Carnet des gestes · 47 / 132
 * découverts », avec une barre. Placée juste après le bloc de jeu, avant le Mode animation ; elle n'apparaît qu'à
 * partir du premier Geste découvert (décidé le 12/12, issue 208).
 */
export function EntreeDuCarnet({ carnet }: { carnet: EtatDuCarnet }) {
  if (carnet.decouverts === 0) return null
  return (
    <a className="entree-carnet" href={ADRESSES.carnet}>
      <span className="entree-carnet__icone" aria-hidden="true">
        📒
      </span>
      <span className="entree-carnet__texte">
        <b>Carnet des gestes</b>
        <small>
          {carnet.decouverts} / {carnet.total} découverts
        </small>
        <progress value={carnet.decouverts} max={carnet.total} aria-hidden="true" />
      </span>
      <span className="entree-carnet__fleche" aria-hidden="true">
        ›
      </span>
    </a>
  )
}

/**
 * En fin de Partie (Duel du jour, Entraînement ou Survie) : les Gestes que cette Partie a fait découvrir pour la
 * première fois. Rien si elle n'en a fait découvrir aucun. Placée après le Conseil et les invitations, avant
 * « Envie de continuer ? » (issue 208).
 */
export function NouveauxGestes({ gestes, carnet }: { gestes: readonly string[]; carnet: EtatDuCarnet }) {
  if (gestes.length === 0) return null
  const montres = gestes.slice(0, ICONES_AU_PLUS)
  const reste = gestes.length - montres.length
  const titre = gestes.length === 1 ? '1 nouveau geste dans ton carnet' : `${gestes.length} nouveaux gestes dans ton carnet`
  return (
    <a className="nouveaux-gestes" href={ADRESSES.carnet}>
      <span className="nouveaux-gestes__icones" aria-hidden="true">
        {montres.map((id) => (
          <Icone key={id} id={id} />
        ))}
        {reste > 0 && <span className="nouveaux-gestes__reste">+{reste}</span>}
      </span>
      <span className="nouveaux-gestes__texte">
        <b>
          <span aria-hidden="true">✨ </span>
          {titre}
        </b>
        <small>
          Voir mon carnet ({carnet.decouverts}/{carnet.total})
        </small>
      </span>
    </a>
  )
}
