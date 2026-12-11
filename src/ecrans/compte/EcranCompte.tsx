import { useEffect, useId, useRef, useState, type FormEvent, type RefObject } from 'react'
import { COMPTE, estUneAdresse, lireCode, normaliserAdresse, PHRASE_DU_PLAFOND } from '../../domaine/compte.ts'
import { ADRESSES } from '../../navigateur/adresse.ts'
import { serveurDuCompte, type EtatDuCompte, type ServeurDuCompte } from '../../navigateur/compte.ts'
import { mesurer as mesurerPourDeVrai, type Evenement } from '../../navigateur/mesure.ts'
import { verificationTurnstile, type Verification, type Widget } from '../../navigateur/turnstile.ts'
import './EcranCompte.css'

/**
 * « Retrouver ma progression » (#compte) : se connecter à son Compte facultatif, ou le créer (c'est le même geste),
 * avec un Code de connexion reçu par e-mail ; une fois connecté, se déconnecter, ou déconnecter ses autres appareils
 * (ADR 0009, issue 163, lot 2).
 *
 * Cette page est chargée à part (src/App.tsx), seulement quand on l'ouvre, comme le script de Turnstile : un joueur
 * qui ne s'en sert pas ne télécharge ni l'un ni l'autre. Elle ne s'ouvre jamais d'elle-même : seulement par l'entrée
 * de l'accueil.
 */

type Props = {
  /** Le serveur du Compte (remplaçable dans les tests). */
  serveur?: ServeurDuCompte
  /** La vérification anti-robots (remplaçable dans les tests) : par défaut, Turnstile. */
  verification?: Verification
  /** Prévient le jeu quand l'appareil se connecte ou se déconnecte (l'entrée de l'accueil change de texte). */
  onEtat?: (etat: EtatDuCompte) => void
  /** La mesure d'audience (remplaçable dans les tests) : par défaut, GoatCounter, sur l'adresse publique seulement. */
  mesurer?: (evenement: Evenement) => void
}

/** Le message sous le formulaire : une information (status) ou un problème (alert), lu par les lecteurs d'écran. */
type Message = { sorte: 'info' | 'probleme'; texte: string } | null

const SANS_REPONSE = 'Le serveur ne répond pas. Réessaie dans un moment ; tu peux continuer à jouer sans compte.'

export function EcranCompte({
  serveur: serveurFourni,
  verification = verificationTurnstile,
  onEtat,
  mesurer = mesurerPourDeVrai,
}: Props) {
  const [serveur] = useState(() => serveurFourni ?? serveurDuCompte())
  // undefined : on attend le serveur ; null : Compte indisponible (fermé, hors ligne).
  const [etat, setEtat] = useState<EtatDuCompte | null | undefined>(undefined)
  const titre = useRef<HTMLHeadingElement>(null)
  const id = useId()

  useEffect(() => {
    let actif = true
    void serveur.etat().then((e) => {
      if (!actif) return
      setEtat(e)
      // La mesure compte les ouvertures du formulaire (pas celles d'un appareil déjà connecté) : rapportée aux Codes
      // demandés puis aux Connexions, elle dit où l'on abandonne. Rien sur la personne : seulement le nom de l'étape.
      if (e && !e.connecte) mesurer('compte/formulaire')
    })
    return () => {
      actif = false
    }
  }, [serveur, mesurer])

  // À l'ouverture de la page, le lecteur d'écran (et le clavier) partent de son titre.
  useEffect(() => titre.current?.focus(), [])

  // Le mot d'accueil après un Code juste, affiché une fois connecté.
  const [bienvenue, setBienvenue] = useState<string | null>(null)

  const changerDEtat = (nouveau: EtatDuCompte, motDAccueil: string | null = null) => {
    setEtat(nouveau)
    setBienvenue(motDAccueil)
    onEtat?.(nouveau)
    // Le formulaire (ou les boutons) vient de disparaître : le clavier repart du titre, qui a changé.
    requestAnimationFrame(() => titre.current?.focus())
  }

  return (
    <article className="compte" aria-labelledby={`${id}-titre`}>
      <h2 id={`${id}-titre`} ref={titre} tabIndex={-1}>
        {etat?.connecte ? 'Mon compte' : 'Retrouver ma progression'}
      </h2>
      {etat === undefined && <p className="compte__chapo">Un instant…</p>}
      {etat === null && (
        <p className="compte__chapo" role="status">
          Le compte n’est pas disponible pour le moment. Tu peux continuer à jouer sans compte : ta progression reste sur
          cet appareil.
        </p>
      )}
      {etat && !etat.connecte && (
        <Connexion
          serveur={serveur}
          cleDeSite={etat.cleDeSite}
          verification={verification}
          mesurer={mesurer}
          onConnecte={(nouveau, cree) => {
            mesurer(cree ? 'compte/cree' : 'compte/connecte')
            changerDEtat(nouveau, cree ? 'C’est fait : ton compte est créé.' : 'Te revoilà : cet appareil est connecté.')
          }}
        />
      )}
      {etat?.connecte && (
        <Connecte
          serveur={serveur}
          adresse={etat.adresse}
          bienvenue={bienvenue}
          onDeconnecte={() => {
            mesurer('compte/deconnecte')
            changerDEtat({ connecte: false, cleDeSite: etat.cleDeSite })
          }}
        />
      )}
      <p>
        <a href={ADRESSES.jeu}>← Retour au jeu</a>
      </p>
    </article>
  )
}

/** Le formulaire en deux temps : l'adresse, puis le Code. */
function Connexion({
  serveur,
  cleDeSite,
  verification,
  mesurer,
  onConnecte,
}: {
  serveur: ServeurDuCompte
  cleDeSite: string | null
  verification: Verification
  mesurer: (evenement: Evenement) => void
  onConnecte: (etat: EtatDuCompte, cree: boolean) => void
}) {
  const id = useId()
  const [etape, setEtape] = useState<'adresse' | 'code'>('adresse')
  const [adresse, setAdresse] = useState('')
  const [code, setCode] = useState('')
  const [message, setMessage] = useState<Message>(null)
  const [enCours, setEnCours] = useState(false)
  const champDuCode = useRef<HTMLInputElement>(null)
  const champDeLAdresse = useRef<HTMLInputElement>(null)

  // Au passage à l'étape du Code, le curseur va dans son champ ; au retour, dans celui de l'adresse.
  const premierAffichage = useRef(true)
  useEffect(() => {
    if (premierAffichage.current) {
      premierAffichage.current = false
      return
    }
    ;(etape === 'code' ? champDuCode : champDeLAdresse).current?.focus()
  }, [etape])

  if (!cleDeSite) {
    return (
      <p className="compte__chapo" role="status">
        Impossible de demander un code pour le moment. Tu peux continuer à jouer sans compte : ta progression reste sur
        cet appareil.
      </p>
    )
  }

  /** Rend vrai si la demande part : le jeton de Turnstile est alors utilisé. Sinon, il reste bon pour l'essai suivant. */
  const demander = (jeton: string, widget: Widget | null): boolean => {
    if (enCours) return false
    const propre = normaliserAdresse(adresse)
    if (!estUneAdresse(propre)) {
      setMessage({ sorte: 'probleme', texte: 'Cette adresse e-mail semble incomplète. Vérifie-la (par exemple : prenom@exemple.fr).' })
      return false
    }
    void envoyer(propre, jeton, widget)
    return true
  }

  const envoyer = async (propre: string, jeton: string, widget: Widget | null) => {
    setEnCours(true)
    setMessage(null)
    const reponse = await serveur.demanderUnCode(propre, jeton)
    setEnCours(false)
    // Un jeton ne sert qu'une fois : quoi qu'il arrive, on en redemande un.
    widget?.recommencer()
    if (reponse === 'envoye') {
      // Compté même quand le serveur n'a rien envoyé (limite par adresse) : sa réponse est la même, exprès.
      mesurer('compte/code-demande')
      setAdresse(propre)
      setCode('')
      setEtape('code')
    } else if (reponse === 'plafond') {
      // Le plafond du jour atteint : un nombre à surveiller, pour savoir quand relever ce plafond (COMPTE.envoisParJour).
      mesurer('compte/plafond')
      setMessage({ sorte: 'probleme', texte: PHRASE_DU_PLAFOND })
    }
    else if (typeof reponse === 'object' && reponse) {
      // Sur un aperçu seulement : de quoi comprendre un réglage de travers.
      setMessage({ sorte: 'probleme', texte: `L’e-mail n’est pas parti. Raison : ${reponse.envoiRefuse}.` })
    }
    else if (reponse === 'verification') setMessage({ sorte: 'probleme', texte: 'La vérification anti-robots n’a pas abouti. Réessaie.' })
    else setMessage({ sorte: 'probleme', texte: SANS_REPONSE })
  }

  const verifier = async (evenement: FormEvent) => {
    evenement.preventDefault()
    if (enCours) return
    const propre = lireCode(code)
    if (!propre) {
      setMessage({ sorte: 'probleme', texte: `Le code a ${COMPTE.chiffresDuCode} chiffres. Recopie-le depuis l’e-mail.` })
      return
    }
    setEnCours(true)
    setMessage(null)
    const reponse = await serveur.seConnecter(adresse, propre)
    setEnCours(false)
    if (reponse === 'refuse') {
      setMessage({ sorte: 'probleme', texte: 'Ce code n’est pas le bon, ou il a expiré. Vérifie-le, ou demande-en un nouveau.' })
    } else if (reponse === null) setMessage({ sorte: 'probleme', texte: SANS_REPONSE })
    else onConnecte({ connecte: true, adresse: reponse.adresse, cleDeSite }, reponse.nouveau)
  }

  return (
    <>
      <p className="compte__chapo">
        Avec un compte, ta Série et ton Carnet te suivent sur tous tes appareils, même si ce navigateur oublie tout.
        C’est facultatif : le jeu se joue entièrement sans.
      </p>

      {etape === 'adresse' ? (
        <FormulaireDeLAdresse
          adresse={adresse}
          onAdresse={setAdresse}
          champ={champDeLAdresse}
          cleDeSite={cleDeSite}
          verification={verification}
          onDemander={demander}
          enCours={enCours}
        />
      ) : (
        <form className="compte__carte" onSubmit={verifier} noValidate>
          <p role="status">
            Si l’adresse <b>{adresse}</b> est juste, un code vient d’y partir. Il est valable {COMPTE.minutesDuCode} minutes.
          </p>
          <label htmlFor={`${id}-code`}>Le code reçu par e-mail</label>
          <div className="compte__ligne">
            <input
              id={`${id}-code`}
              ref={champDuCode}
              className="compte__code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              // « one-time-code » : sur téléphone, le clavier propose le code reçu.
              autoComplete="one-time-code"
              maxLength={COMPTE.chiffresDuCode + 2}
              aria-describedby={`${id}-aide`}
            />
            <button type="submit" className="bouton" aria-disabled={enCours}>
              {enCours ? 'Vérification…' : 'Me connecter'}
            </button>
          </div>
          <p id={`${id}-aide`} className="compte__aide">
            Rien reçu ? Regarde dans les indésirables. Au plus {COMPTE.codesParJourEtParAdresse} codes par jour pour une
            même adresse.
          </p>
          <button
            type="button"
            className="lien-bouton"
            onClick={() => {
              setMessage(null)
              setEtape('adresse')
            }}
          >
            Changer d’adresse ou redemander un code
          </button>
        </form>
      )}

      {/* Annoncé par les lecteurs d'écran dès qu'il change. */}
      <div className="compte__message" role="alert">
        {message?.sorte === 'probleme' && <p>{message.texte}</p>}
      </div>
    </>
  )
}

/** L'étape de l'adresse, avec Turnstile, la phrase d'information et la ligne pour les moins de 15 ans. */
function FormulaireDeLAdresse({
  adresse,
  onAdresse,
  champ,
  cleDeSite,
  verification,
  onDemander,
  enCours,
}: {
  adresse: string
  onAdresse: (adresse: string) => void
  champ: RefObject<HTMLInputElement | null>
  cleDeSite: string
  verification: Verification
  onDemander: (jeton: string, widget: Widget | null) => boolean
  enCours: boolean
}) {
  const id = useId()
  const conteneur = useRef<HTMLDivElement>(null)
  // Le jeton de Turnstile : tant qu'il manque, la vérification tourne encore, et le bouton reste gris.
  const [jeton, setJeton] = useState<string | null>(null)
  // Cloudflare demande parfois de cocher une case : il ne faut alors pas dire au joueur d'attendre.
  const [caseACocher, setCaseACocher] = useState(false)
  const widget = useRef<Widget | null>(null)
  const [indisponible, setIndisponible] = useState(false)

  // Turnstile s'affiche avec le formulaire, et disparaît avec lui (son jeton ne servirait plus).
  useEffect(() => {
    let actif = true
    const element = conteneur.current
    if (!element) return
    void verification(element, cleDeSite, (j) => actif && setJeton(j), (aCocher) => actif && setCaseACocher(aCocher)).then((w) => {
      if (!actif) return w?.retirer()
      widget.current = w
      if (!w) setIndisponible(true)
    })
    return () => {
      actif = false
      widget.current?.retirer()
      widget.current = null
    }
  }, [verification, cleDeSite])

  const soumettre = (evenement: FormEvent) => {
    evenement.preventDefault()
    // Le bouton gris ne fait rien, la touche Entrée non plus : la ligne sous le formulaire dit ce qu'on attend.
    if (jeton && onDemander(jeton, widget.current)) setJeton(null) // un jeton ne sert qu'une fois
  }

  return (
    <form className="compte__carte" onSubmit={soumettre} noValidate>
      <p>Pas de mot de passe : on t’envoie un code à {COMPTE.chiffresDuCode} chiffres par e-mail. Créer son compte ou s’y reconnecter, c’est le même geste.</p>
      <label htmlFor={`${id}-adresse`}>Ton adresse e-mail</label>
      <div className="compte__ligne">
        <input
          id={`${id}-adresse`}
          ref={champ}
          type="email"
          value={adresse}
          onChange={(e) => onAdresse(e.target.value)}
          autoComplete="email"
          spellCheck={false}
          maxLength={254}
          aria-describedby={`${id}-info`}
        />
        {/* aria-disabled plutôt que disabled : le bouton garde le focus du clavier pendant l'attente. */}
        <button type="submit" className="bouton" aria-disabled={enCours || !jeton}>
          {enCours ? 'Envoi…' : 'Recevoir un code'}
        </button>
      </div>
      <div ref={conteneur} className="compte__verification" />
      <div className="compte__message" role="status">
        {!jeton && !enCours && !indisponible && (
          <p className="compte__aide">
            {caseACocher
              ? 'Coche la case ci-dessus : le bouton s’activera juste après.'
              : 'Vérification anti-robots en cours : le bouton s’activera dès qu’elle sera finie.'}
          </p>
        )}
      </div>
      {indisponible && (
        <p className="compte__aide">
          La vérification anti-robots ne s’est pas chargée (pas de réseau, ou un bloqueur ?). Sans elle, impossible
          d’envoyer un code ; le jeu, lui, marche sans.
        </p>
      )}
      <p id={`${id}-info`} className="compte__aide">
        Ton adresse sert seulement à t’envoyer tes codes et à retrouver ta progression : ni lettre d’information, ni
        publicité. Tout est expliqué dans les <a href={ADRESSES.mentionsLegales}>Mentions légales</a>.
      </p>
      <p className="compte__aide">Tu as moins de 15 ans ? Parles-en d’abord à un parent.</p>
    </form>
  )
}

/** Une fois connecté : l'adresse du Compte, et les deux façons de se déconnecter. */
function Connecte({
  serveur,
  adresse,
  bienvenue,
  onDeconnecte,
}: {
  serveur: ServeurDuCompte
  adresse: string
  bienvenue: string | null
  onDeconnecte: () => void
}) {
  const [message, setMessage] = useState<Message>(bienvenue ? { sorte: 'info', texte: bienvenue } : null)
  const [enCours, setEnCours] = useState(false)

  const deconnecter = async () => {
    if (enCours) return
    setEnCours(true)
    const fait = await serveur.seDeconnecter()
    setEnCours(false)
    if (fait) onDeconnecte()
    else setMessage({ sorte: 'probleme', texte: SANS_REPONSE })
  }

  const deconnecterLesAutres = async () => {
    if (enCours) return
    setEnCours(true)
    const autres = await serveur.deconnecterLesAutres()
    setEnCours(false)
    if (autres === null) setMessage({ sorte: 'probleme', texte: SANS_REPONSE })
    else if (autres === 0) setMessage({ sorte: 'info', texte: 'Aucun autre appareil n’était connecté à ton compte.' })
    else setMessage({ sorte: 'info', texte: `C’est fait : ${autres === 1 ? '1 autre appareil déconnecté' : `${autres} autres appareils déconnectés`}.` })
  }

  return (
    <>
      <section className="compte__carte">
        <p>
          Cet appareil est connecté au compte <b>{adresse}</b>.
        </p>
        <p className="compte__aide">
          Bientôt, ta Série et ton Carnet passeront d’un appareil à l’autre. Pour l’instant, ta progression reste sur
          cet appareil.
        </p>
        <div className="compte__actions">
          <button type="button" className="bouton bouton--secondaire" onClick={deconnecter} aria-disabled={enCours}>
            Me déconnecter
          </button>
          <button type="button" className="bouton bouton--secondaire" onClick={deconnecterLesAutres} aria-disabled={enCours}>
            Déconnecter mes autres appareils
          </button>
        </div>
      </section>
      <div className="compte__message" role="status">
        {message?.sorte === 'info' && <p>{message.texte}</p>}
      </div>
      <div className="compte__message" role="alert">
        {message?.sorte === 'probleme' && <p>{message.texte}</p>}
      </div>
    </>
  )
}
