import { Component, useEffect, useRef, type ReactNode } from 'react'
import { ADRESSES, type Page } from '../navigateur/adresse.ts'
import { ErreurDeChargement } from '../navigateur/ecran-a-la-demande.ts'
import { compterPlantage } from '../navigateur/mesure.ts'
import { rechargerUneFois } from '../navigateur/rechargement.ts'
import './BarriereDErreur.css'

type Props = {
  children: ReactNode
  /** La page affichée : quand elle change (bouton « Retour »), la barrière oublie l'erreur et réessaie d'afficher. */
  page: Page
  /** La barrière entoure tout l'écran : le message arrive avec l'en-tête du jeu, qui a disparu avec le reste. */
  pleinePage?: boolean
  /** Le reste du jeu tient encore debout : on propose d'y retourner. */
  retour?: boolean
  /** Une Partie est en cours derrière cet écran : le message dit qu'elle n'est pas perdue. */
  partieEnCours?: boolean
  /** Rien à perdre : si le fichier de l'écran a disparu, la page peut se recharger d'elle-même, une seule fois. */
  peutRecharger?: boolean
}

/** Ce qui s'est passé, et si l'on attend encore de savoir si la page va se recharger. null : tout va bien. */
type Etat = { panne: { chargement: boolean; enAttente: boolean } | null }

/**
 * Une barrière d'erreur (*error boundary*) : quand un composant plante en s'affichant, React retire de la page tout ce
 * qui l'entoure, jusqu'à la première barrière rencontrée. Sans barrière, c'est la page entière qui disparaît. La
 * barrière affiche un message à la place de ce qu'elle entoure, et le reste du jeu continue.
 *
 * C'est le seul composant du jeu écrit comme une classe : React ne propose pas d'autre façon d'attraper une erreur
 * d'affichage. Elle n'attrape pas les erreurs d'un clic ou d'une réponse du serveur, qui n'effacent pas l'écran.
 */
export class BarriereDErreur extends Component<Props, Etat> {
  override state: Etat = { panne: null }
  /** Faux une fois la barrière retirée de la page : le joueur est parti, on ne recharge plus rien. */
  private affichee = false

  static getDerivedStateFromError(erreur: unknown): Etat {
    return { panne: { chargement: erreur instanceof ErreurDeChargement, enAttente: true } }
  }

  override componentDidMount() {
    this.affichee = true
  }

  override componentWillUnmount() {
    this.affichee = false
  }

  override componentDidCatch(erreur: unknown) {
    // React ne prévient plus la page d'une erreur attrapée : sans cette ligne, le plantage ne serait plus compté.
    compterPlantage('script')
    if (!(erreur instanceof ErreurDeChargement) || !this.props.peutRecharger) return this.montrerLeMessage()
    void rechargerUneFois(() => this.affichee && this.props.peutRecharger === true).then((recharge) => {
      if (!recharge && this.affichee) this.montrerLeMessage()
    })
  }

  override componentDidUpdate(avant: Props, etatAvant: Etat) {
    // oxlint-disable-next-line react/no-did-update-set-state -- une seule fois, au changement de page : rien ne tourne en rond
    if (etatAvant.panne && this.state.panne && avant.page !== this.props.page) this.setState({ panne: null })
  }

  private montrerLeMessage() {
    this.setState(({ panne }) => ({ panne: panne && { ...panne, enAttente: false } }))
  }

  override render() {
    const { panne } = this.state
    if (!panne) return this.props.children
    // Un écran vide un court instant, comme pendant un chargement : pas de message qui clignote avant un rechargement.
    if (panne.enAttente) return null
    const message = (
      <MessageDePanne chargement={panne.chargement} retour={this.props.retour} partieEnCours={this.props.partieEnCours} />
    )
    if (!this.props.pleinePage) return message
    return (
      <div className="page">
        <header className="entete">
          <h1>
            <span className="entete__lien">
              <img className="entete__logo" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="36" height="36" />
              Duel Carbone
            </span>
          </h1>
        </header>
        <main>{message}</main>
      </div>
    )
  }
}

/** Ce que le joueur lit : ce qui s'est passé et quoi faire. */
function MessageDePanne({ chargement, retour, partieEnCours }: { chargement: boolean; retour?: boolean; partieEnCours?: boolean }) {
  const message = useRef<HTMLDivElement>(null)
  // Le clavier et le lecteur d'écran repartent du message : l'élément où ils étaient a pu disparaître.
  useEffect(() => message.current?.focus(), [])
  const recharger = (
    <button type="button" className={partieEnCours ? 'lien-bouton' : 'bouton'} onClick={() => window.location.reload()}>
      Recharger la page
    </button>
  )
  const lienDeRetour = retour && (
    <a className={partieEnCours ? 'bouton' : undefined} href={ADRESSES.jeu}>
      ← Retour au jeu
    </a>
  )

  return (
    <div ref={message} role="alert" tabIndex={-1} className="panne">
      <h2>{chargement ? "Cette page ne s'est pas chargée" : "Le jeu s'est arrêté"}</h2>
      <p>
        {chargement
          ? 'Vérifie ta connexion, puis recharge la page.'
          : "Il y a eu un problème d'affichage. Recharge la page pour reprendre."}
      </p>
      {partieEnCours && <p>Ta partie t'attend. Finis-la avant de recharger.</p>}
      {/* Le premier bouton est celui qu'on conseille : avec une Partie en cours, y retourner. */}
      <p className="panne__actions">
        {partieEnCours ? (
          <>
            {lienDeRetour}
            {recharger}
          </>
        ) : (
          <>
            {recharger}
            {lienDeRetour}
          </>
        )}
      </p>
    </div>
  )
}
