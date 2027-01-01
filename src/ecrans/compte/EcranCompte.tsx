import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react'
import { nomDuFichier, progressionLisible } from '../../domaine/progression-lisible.ts'
import type { Progression } from '../../domaine/progression.ts'
import { REGLES } from '../../domaine/regles.ts'
import type { JokerDuPalier } from '../../domaine/serie.ts'
import { COMPTE, estUneAdresse, lireCode, normaliserAdresse, PHRASE_DU_PLAFOND } from '../../domaine/compte.ts'
import { ADRESSES } from '../../navigateur/adresse.ts'
import { GESTES_CALCULES } from '../../donnees/index.ts'
import { serveurDuCompte, type EtatDuCompte, type ReponseALaDemande, type ServeurDuCompte } from '../../navigateur/compte.ts'
import { mesurer as mesurerPourDeVrai, type Evenement } from '../../navigateur/mesure.ts'
import type { ResultatDeSynchro, Synchronisation } from '../../navigateur/synchronisation.ts'
import { telechargerUnFichier } from '../../navigateur/telecharger.ts'
import { verificationTurnstile, type Verification, type Widget } from '../../navigateur/turnstile.ts'
import './EcranCompte.css'

/**
 * « Retrouver ma progression » (#compte) : se connecter à son Compte facultatif, ou le créer (c'est le même geste),
 * avec un Code de connexion reçu par e-mail ; une fois connecté, se déconnecter, déconnecter ses autres appareils,
 * télécharger sa progression, changer d'adresse ou supprimer son compte (ADR 0009, issue 163). C'est aussi ici que la Progression de l'appareil rejoint celle du Compte pour la première
 * fois, et que le jeu demande quoi faire si elle appartient à un autre Compte.
 *
 * Cette page est chargée à part (src/App.tsx), seulement quand on l'ouvre, comme le script de Turnstile : un joueur
 * qui ne s'en sert pas ne télécharge ni l'un ni l'autre. Elle ne s'ouvre jamais d'elle-même : seulement par l'entrée
 * de l'accueil.
 */

type Props = {
  /** Le serveur du Compte (remplaçable dans les tests). */
  serveur?: ServeurDuCompte
  /** Dépose et reprend la Progression (navigateur/synchronisation.ts). */
  synchronisation: Synchronisation
  /** La Progression de cet appareil a déjà rejoint un Compte (gardé en mémoire : on le sait même hors ligne). */
  relie?: boolean
  /** La vérification anti-robots (remplaçable dans les tests) : par défaut, Turnstile. */
  verification?: Verification
  /** Prévient le jeu quand l'appareil se connecte ou se déconnecte (l'entrée de l'accueil change de texte). */
  onEtat?: (etat: EtatDuCompte) => void
  /** Prévient le jeu que la Progression de l'appareil a changé (celle du Compte est arrivée). */
  onProgression?: () => void
  /** Prévient le jeu que l'appareil vient d'oublier la Progression (le joueur s'est déconnecté). */
  onOubliee?: () => void
  /** La mesure d'audience (remplaçable dans les tests) : par défaut, GoatCounter, sur l'adresse publique seulement. */
  mesurer?: (evenement: Evenement) => void
  /** La Progression de cet appareil, pour « Télécharger ma progression » (la mémoire du jeu). */
  lireLaProgression?: () => Progression
  /** Remet un fichier au joueur (remplaçable dans les tests) : par défaut, un téléchargement du navigateur. */
  telecharger?: (nom: string, texte: string) => void
}

/** Le message sous le formulaire : une information (status) ou un problème (alert), lu par les lecteurs d'écran. */
type Message = { sorte: 'info' | 'probleme'; texte: string } | null

/**
 * Ce qu'affiche un appareil connecté : ses réglages, la confirmation avant de se déconnecter, ou la question à poser
 * quand la Progression gardée ici appartient à un autre Compte.
 */
type Vue = 'reglages' | 'confirmation' | 'autre-compte' | 'suppression' | 'adresse'

const PLUS_CONNECTE =
  "Cet appareil n'était plus connecté à ton compte. Ta progression est restée ici : reconnecte-toi pour la ranger dans ton compte."

const JOKER_OFFERT = "🃏 Un joker t'est offert : il protégera ta série si tu manques un jour."
const JOKERS_AU_MAXIMUM = `Tu as déjà ${REGLES.serie.jokersMaximum} jokers, le maximum.`
const SANS_REPONSE_RIEN_CHANGE = "Le serveur ne répond pas. Rien n'a changé : réessaie dans un moment."

const SANS_REPONSE = 'Le serveur ne répond pas. Réessaie dans un moment ; tu peux continuer à jouer sans compte.'

/** Les titres des Gestes, pour que le fichier téléchargé dise « Manger du poulet » et pas seulement « poulet ». */
const titresDesGestes = () => new Map(GESTES_CALCULES.map((g) => [g.id, g.titre]))

export function EcranCompte({
  serveur: serveurFourni,
  synchronisation,
  relie = false,
  verification = verificationTurnstile,
  onEtat,
  onProgression,
  onOubliee,
  mesurer = mesurerPourDeVrai,
  lireLaProgression,
  telecharger = telechargerUnFichier,
}: Props) {
  const [serveur] = useState(() => serveurFourni ?? serveurDuCompte())
  // undefined : on attend le serveur ; null : Compte indisponible (fermé, hors ligne).
  const [etat, setEtat] = useState<EtatDuCompte | null | undefined>(undefined)
  // Augmente pour redemander au serveur où en est cet appareil, quand il n'avait pas répondu.
  const [demande, setDemande] = useState(0)
  const [vue, setVue] = useState<Vue>('reglages')
  const [message, setMessage] = useState<Message>(null)
  const titre = useRef<HTMLHeadingElement>(null)
  const id = useId()

  const changerDEtat = (nouveau: EtatDuCompte, nouveauMessage: Message = null) => {
    setEtat(nouveau)
    setVue('reglages')
    setMessage(nouveauMessage)
    onEtat?.(nouveau)
    // Le formulaire (ou les boutons) vient de disparaître : le clavier repart du titre, qui a changé.
    requestAnimationFrame(() => titre.current?.focus())
  }

  /** Le résultat d'un échange de Progression, quand il change la page. Rend vrai s'il a réussi. */
  const recevoir = (resultat: ResultatDeSynchro, connecte: EtatDuCompte): resultat is { joker: JokerDuPalier } => {
    if (resultat === 'autre-compte') setVue('autre-compte')
    else if (resultat === 'deconnecte') changerDEtat({ connecte: false, cleDeSite: connecte.cleDeSite }, { sorte: 'info', texte: PLUS_CONNECTE })
    else if (resultat) onProgression?.()
    return resultat !== null && typeof resultat === 'object'
  }

  // À l'ouverture : où en est cet appareil, et s'il est connecté, un échange de Progression. Les fonctions du jeu sont
  // lues au moment de la réponse (référence) : l'effet ne se relance pas quand le jeu se redessine.
  const ouvrir = useRef(recevoir)
  useEffect(() => {
    ouvrir.current = recevoir
  })
  useEffect(() => {
    let actif = true
    void serveur.etat().then(async (e) => {
      if (!actif) return
      setEtat(e)
      // La mesure compte les ouvertures du formulaire (pas celles d'un appareil déjà connecté) : rapportée aux Codes
      // demandés puis aux Connexions, elle dit où l'on abandonne. Rien sur la personne : seulement le nom de l'étape.
      if (e && !e.connecte) mesurer('compte/formulaire')
      if (!e?.connecte) return
      const resultat = await synchronisation.synchroniser()
      if (actif && ouvrir.current(resultat, e) && resultat.joker === 'gagne') setMessage({ sorte: 'info', texte: JOKER_OFFERT })
    })
    return () => {
      actif = false
    }
  }, [serveur, synchronisation, mesurer, demande])

  // Page ouverte hors ligne : dès que le réseau ou le joueur revient, on redemande, sans qu'il ait à rouvrir la page.
  const sansServeur = etat === null
  useEffect(() => {
    if (!sansServeur) return
    const redemander = () => {
      if (document.visibilityState === 'visible') setDemande((n) => n + 1)
    }
    window.addEventListener('online', redemander)
    document.addEventListener('visibilitychange', redemander)
    return () => {
      window.removeEventListener('online', redemander)
      document.removeEventListener('visibilitychange', redemander)
    }
  }, [sansServeur])

  // À l'ouverture de la page, le lecteur d'écran (et le clavier) partent de son titre.
  useEffect(() => titre.current?.focus(), [])

  /** Un Code juste : l'appareil est connecté, et sa Progression rejoint aussitôt celle du Compte. */
  const connecter = async (nouveau: EtatDuCompte, cree: boolean) => {
    mesurer(cree ? 'compte/cree' : 'compte/connecte')
    changerDEtat(nouveau, { sorte: 'info', texte: 'Un instant, ta progression arrive…' })
    const accueil = cree ? 'Ton compte est créé.' : 'Te revoilà : cet appareil est connecté.'
    const resultat = await synchronisation.synchroniser()
    if (resultat === null) {
      setMessage({ sorte: 'info', texte: `${accueil} Ta progression n'a pas encore pu y être rangée : le jeu réessaiera à ta prochaine partie.` })
    } else if (recevoir(resultat, nouveau)) {
      const joker = resultat.joker === 'gagne' ? ` ${JOKER_OFFERT}` : resultat.joker === 'maximum' ? ` ${JOKERS_AU_MAXIMUM}` : ''
      setMessage({ sorte: 'info', texte: `${accueil} Ta progression y est à jour.${joker}` })
    } else if (resultat === 'autre-compte') setMessage(null)
  }

  const deconnecte = (cleDeSite: string | null, nouveauMessage: Message = null) => changerDEtat({ connecte: false, cleDeSite }, nouveauMessage)

  /** Retour aux réglages, le clavier au titre de la page. */
  const revenir = (nouveauMessage: Message = null) => {
    setMessage(nouveauMessage)
    setVue('reglages')
    requestAnimationFrame(() => titre.current?.focus())
  }

  /** « Télécharger ma progression » : depuis la copie de l'appareil, sans appeler le serveur. */
  const telechargerLaProgression = (adresse: string) => {
    if (!lireLaProgression) return
    const maintenant = new Date()
    telecharger(nomDuFichier(maintenant), progressionLisible(lireLaProgression(), { maintenant, adresse, titres: titresDesGestes() }))
    mesurer('compte/telecharge')
    setMessage({ sorte: 'info', texte: "Ta progression est dans le fichier téléchargé, lisible avec n'importe quel éditeur de texte." })
  }

  /** Sur un aperçu : vieillit ce Compte et lance la tâche du matin. */
  const essayer = async (etape: 'avis' | 'suppression', cleDeSite: string | null) => {
    const bilan = await serveur.essayerLInactivite(etape)
    if (!bilan) return setMessage({ sorte: 'probleme', texte: SANS_REPONSE_RIEN_CHANGE })
    const texte = `Tâche du matin : ${bilan.avis} avis envoyé(s), ${bilan.supprimes} compte(s) supprimé(s).`
    // Supprimé : comme si cet appareil avait été oublié deux ans, il garde le repère d'un Compte qui n'existe plus.
    if (bilan.supprimes > 0) deconnecte(cleDeSite, { sorte: 'info', texte })
    else setMessage({ sorte: 'info', texte })
  }

  return (
    <article className="compte" aria-labelledby={`${id}-titre`}>
      <h2 id={`${id}-titre`} ref={titre} tabIndex={-1}>
        {/* Tant que le serveur n'a pas répondu, un appareil relié à un Compte est chez lui : pas de « Retrouver… ». */}
        {(etat ? etat.connecte : relie) ? 'Mon compte' : 'Retrouver ma progression'}
      </h2>
      {etat === undefined && <p className="compte__chapo">Un instant…</p>}
      {etat === null && (
        <p className="compte__chapo" role="status">
          {relie
            ? "Le serveur ne répond pas, tu es peut-être hors ligne. Rien n'est perdu : cet appareil garde ta progression, et ton compte se mettra à jour à ton retour en ligne. Tu peux continuer à jouer."
            : "Le compte n'est pas disponible pour le moment. Tu peux continuer à jouer sans compte : ta progression reste sur cet appareil."}
        </p>
      )}
      {etat && !etat.connecte && (
        <Connexion
          serveur={serveur}
          cleDeSite={etat.cleDeSite}
          verification={verification}
          mesurer={mesurer}
          onConnecte={(nouveau, cree) => void connecter(nouveau, cree)}
        />
      )}
      {etat?.connecte && vue === 'reglages' && (
        <Reglages
          serveur={serveur}
          adresse={etat.adresse}
          essai={etat.essai === true}
          onMessage={setMessage}
          onDeconnecter={() => setVue('confirmation')}
          onTelecharger={() => telechargerLaProgression(etat.adresse)}
          onChangerDAdresse={() => setVue('adresse')}
          onSupprimer={() => setVue('suppression')}
          onEssai={(etape) => essayer(etape, etat.cleDeSite)}
        />
      )}
      {etat?.connecte && vue === 'suppression' && (
        <Suppression
          synchronisation={synchronisation}
          onAnnuler={() => revenir()}
          onResultat={(resultat) => {
            if (resultat === 'fait') {
              mesurer('compte/supprime')
              deconnecte(etat.cleDeSite, { sorte: 'info', texte: "Ton compte est supprimé. Cet appareil garde ta progression : tu continues à jouer, sans compte." })
            } else if (resultat === 'deconnecte') {
              deconnecte(etat.cleDeSite, { sorte: 'info', texte: PLUS_CONNECTE })
            } else setMessage({ sorte: 'probleme', texte: "Le serveur ne répond pas : ton compte n'est pas supprimé, et rien n'a changé. Réessaie dans un moment." })
          }}
        />
      )}
      {etat?.connecte && vue === 'adresse' && (
        <ChangerDAdresse
          serveur={serveur}
          adresse={etat.adresse}
          cleDeSite={etat.cleDeSite}
          verification={verification}
          mesurer={mesurer}
          onDeconnecte={() => deconnecte(etat.cleDeSite, { sorte: 'info', texte: PLUS_CONNECTE })}
          onChangee={(adresse) => {
            mesurer('compte/adresse-changee')
            changerDEtat(
              { ...etat, adresse },
              { sorte: 'info', texte: `Ton compte est relié à ${adresse}. Ton ancienne adresse a reçu un mail pour la prévenir.` },
            )
          }}
          onAnnuler={() => revenir()}
        />
      )}
      {etat?.connecte && vue === 'confirmation' && (
        <Confirmation
          synchronisation={synchronisation}
          onAnnuler={() => revenir()}
          onResultat={(resultat) => {
            if (resultat === 'fait') {
              mesurer('compte/deconnecte')
              onOubliee?.()
              deconnecte(etat.cleDeSite, { sorte: 'info', texte: "Cet appareil est déconnecté, et ta progression t'attend dans ton compte." })
            } else if (resultat === null) {
              setMessage({
                sorte: 'probleme',
                texte: 'Le serveur ne répond pas. Pour ne rien perdre, cet appareil reste connecté et garde ta progression. Réessaie dans un moment.',
              })
            } else recevoir(resultat, etat)
          }}
        />
      )}
      {etat?.connecte && vue === 'autre-compte' && (
        <AutreCompte
          serveur={serveur}
          synchronisation={synchronisation}
          adresse={etat.adresse}
          onRemplacee={(resultat, ajoutee) => {
            if (recevoir(resultat, etat)) {
              const fait = ajoutee ? 'Cette progression a rejoint ton compte.' : 'Cet appareil a maintenant ta progression.'
              revenir({ sorte: 'info', texte: `${fait}${resultat.joker === 'gagne' ? ` ${JOKER_OFFERT}` : ''}` })
            } else if (resultat === null) setMessage({ sorte: 'probleme', texte: SANS_REPONSE_RIEN_CHANGE })
          }}
          onAnnule={(fait) =>
            fait
              ? deconnecte(etat.cleDeSite, { sorte: 'info', texte: "C'est annulé : cet appareil n'est pas connecté, et garde la progression qui s'y trouvait." })
              : setMessage({ sorte: 'probleme', texte: SANS_REPONSE_RIEN_CHANGE })
          }
        />
      )}
      {/* Annoncés par les lecteurs d'écran dès qu'ils changent. */}
      <div className="compte__message" role="status">
        {message?.sorte === 'info' && <p>{message.texte}</p>}
      </div>
      {etat?.connecte && (
        <div className="compte__message" role="alert">
          {message?.sorte === 'probleme' && <p>{message.texte}</p>}
        </div>
      )}
      <p>
        <a href={ADRESSES.jeu}>← Retour au jeu</a>
      </p>
    </article>
  )
}

/** Le formulaire de Connexion : la présentation du Compte, puis l'adresse et le Code. */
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
  if (!cleDeSite) {
    return (
      <p className="compte__chapo" role="status">
        Impossible de demander un code pour le moment. Tu peux continuer à jouer sans compte : ta progression reste sur
        cet appareil.
      </p>
    )
  }
  return (
    <>
      <p className="compte__chapo">
        Avec un compte, ta série et ton carnet te suivent sur tous tes appareils, même si ce navigateur oublie tout.
        C'est facultatif : tout le jeu marche sans compte.
      </p>
      <FormulaireACode
        variante="connexion"
        cleDeSite={cleDeSite}
        verification={verification}
        mesurer={mesurer}
        demander={(adresse, jeton) => serveur.demanderUnCode(adresse, jeton)}
        verifier={async (adresse, code) => {
          const reponse = await serveur.seConnecter(adresse, code)
          if (reponse === 'refuse') return CODE_REFUSE
          if (reponse === null) return SANS_REPONSE
          onConnecte({ connecte: true, adresse: reponse.adresse, cleDeSite }, reponse.nouveau)
          return null
        }}
      />
    </>
  )
}

// La même phrase dans tous les cas (faux, expiré, remplacé par un plus récent, 5 essais faits) : le serveur ne dit pas lequel.
const CODE_REFUSE = `Ce code n'est pas le bon, ou il n'est plus valable. Vérifie que c'est bien le dernier reçu, ou demandes-en un nouveau. Après ${COMPTE.essaisParCode} essais, un code ne marche plus.`

/** Ce qui change d'un formulaire à Code à l'autre : les textes, et ce qui est compté. */
const VARIANTES = {
  connexion: {
    intro: `Pas de mot de passe : on t'envoie un code à ${COMPTE.chiffresDuCode} chiffres par mail. Créer son compte ou s'y reconnecter, c'est la même démarche.`,
    libelle: 'Ton adresse mail',
    valider: 'Me connecter',
    revenir: "Changer d'adresse ou redemander un code",
  },
  adresse: {
    intro: "Un code part à ta nouvelle adresse : il prouve qu'elle est bien à toi. Ton adresse actuelle recevra ensuite un mail pour la prévenir.",
    libelle: 'Ta nouvelle adresse mail',
    valider: "Changer d'adresse",
    revenir: "Corriger l'adresse ou redemander un code",
  },
} as const

/**
 * Le formulaire en deux temps, pour se connecter ou pour changer d'adresse : l'adresse (avec Turnstile), puis le Code
 * reçu par mail. `demander` envoie la demande de Code (« gere » : la page s'en est occupée, par exemple l'appareil
 * n'était plus connecté) ; `verifier` essaie le Code, et rend le problème à afficher, ou null si c'est fait.
 */
function FormulaireACode({
  variante,
  cleDeSite,
  verification,
  mesurer,
  demander: demanderAuServeur,
  verifier: verifierAuServeur,
  adresseActuelle,
}: {
  variante: keyof typeof VARIANTES
  cleDeSite: string
  verification: Verification
  mesurer: (evenement: Evenement) => void
  demander: (adresse: string, jeton: string) => Promise<ReponseALaDemande | 'gere' | null>
  verifier: (adresse: string, code: string) => Promise<string | null>
  /** Pour un changement d'adresse : l'adresse du Compte, qu'on ne peut pas reprendre. */
  adresseActuelle?: string
}) {
  const textes = VARIANTES[variante]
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

  /** Rend vrai si la demande part : le jeton de Turnstile est alors utilisé. Sinon, il reste bon pour l'essai suivant. */
  const demander = (jeton: string, widget: Widget | null): boolean => {
    if (enCours) return false
    const propre = normaliserAdresse(adresse)
    if (!estUneAdresse(propre)) {
      setMessage({ sorte: 'probleme', texte: 'Cette adresse mail semble incomplète. Vérifie-la (par exemple : prenom@exemple.fr).' })
      return false
    }
    if (propre === adresseActuelle) {
      setMessage({ sorte: 'probleme', texte: "C'est déjà l'adresse de ton compte." })
      return false
    }
    void envoyer(propre, jeton, widget)
    return true
  }

  const envoyer = async (propre: string, jeton: string, widget: Widget | null) => {
    setEnCours(true)
    setMessage(null)
    const reponse = await demanderAuServeur(propre, jeton)
    setEnCours(false)
    // Un jeton ne sert qu'une fois : quoi qu'il arrive, on en redemande un.
    widget?.recommencer()
    if (reponse === 'gere') return
    if (reponse === 'envoye') {
      // Compté même quand le serveur n'a rien envoyé (limite par adresse) : sa réponse est la même, exprès.
      if (variante === 'connexion') mesurer('compte/code-demande')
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
      setMessage({ sorte: 'probleme', texte: `Le mail n'est pas parti. Raison : ${reponse.envoiRefuse}.` })
    }
    else if (reponse === 'verification') setMessage({ sorte: 'probleme', texte: "La vérification anti-robots n'a pas abouti. Réessaie." })
    else setMessage({ sorte: 'probleme', texte: SANS_REPONSE })
  }

  const verifier = async (evenement: FormEvent) => {
    evenement.preventDefault()
    if (enCours) return
    const propre = lireCode(code)
    if (!propre) {
      setMessage({ sorte: 'probleme', texte: `Le code a ${COMPTE.chiffresDuCode} chiffres. Recopie-le depuis le mail.` })
      return
    }
    setEnCours(true)
    setMessage(null)
    const probleme = await verifierAuServeur(adresse, propre)
    setEnCours(false)
    if (probleme) setMessage({ sorte: 'probleme', texte: probleme })
  }

  return (
    <>
      {etape === 'adresse' ? (
        <FormulaireDeLAdresse
          textes={textes}
          pourLaConnexion={variante === 'connexion'}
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
            Un code vient de partir à l'adresse <b>{adresse}</b>. Il est valable {COMPTE.minutesDuCode} minutes.
          </p>
          <label htmlFor={`${id}-code`}>Le code reçu par mail</label>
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
              {enCours ? 'Vérification…' : textes.valider}
            </button>
          </div>
          <p id={`${id}-aide`} className="compte__aide">
            {/* Dite à tout le monde : la limite atteinte, le serveur répond comme d'habitude (ADR 0009). */}
            Rien reçu ? Vérifie l'adresse et regarde dans les indésirables. Attention, tu ne peux recevoir que{' '}
            {COMPTE.codesParJourEtParAdresse} codes par jour. Passé cette limite, il faudra attendre le lendemain.
          </p>
          <button
            type="button"
            className="lien-bouton"
            onClick={() => {
              setMessage(null)
              setEtape('adresse')
            }}
          >
            {textes.revenir}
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

/** L'étape de l'adresse, avec Turnstile ; pour la Connexion, la phrase d'information et la ligne pour les moins de 15 ans. */
function FormulaireDeLAdresse({
  textes,
  pourLaConnexion,
  adresse,
  onAdresse,
  champ,
  cleDeSite,
  verification,
  onDemander,
  enCours,
}: {
  textes: (typeof VARIANTES)[keyof typeof VARIANTES]
  pourLaConnexion: boolean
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
      <p>{textes.intro}</p>
      <label htmlFor={`${id}-adresse`}>{textes.libelle}</label>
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
          aria-describedby={pourLaConnexion ? `${id}-info` : undefined}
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
              ? "Coche la case ci-dessus : le bouton s'activera juste après."
              : "Vérification anti-robots en cours : le bouton s'activera dès qu'elle sera finie."}
          </p>
        )}
      </div>
      {indisponible && (
        <p className="compte__aide">
          La vérification anti-robots ne s'est pas chargée (pas de réseau, ou un bloqueur ?). Sans elle, impossible
          d'envoyer un code ; le jeu, lui, marche sans.
        </p>
      )}
      {pourLaConnexion && (
        <>
          <p id={`${id}-info`} className="compte__aide">
            Ton adresse sert seulement à t'envoyer tes codes et à retrouver ta progression : ni lettre d'information, ni
            publicité. Tout est expliqué dans les <a href={ADRESSES.mentionsLegales}>Mentions légales</a>.
          </p>
          <p className="compte__aide">Tu as moins de 15 ans ? Parles-en d'abord à un parent.</p>
        </>
      )}
    </form>
  )
}

/**
 * Une fois connecté : l'adresse du Compte, les deux façons de se déconnecter, puis les droits sur ses données
 * (ADR 0009, lot 4) : télécharger sa progression, changer d'adresse, supprimer son compte.
 */
function Reglages({
  serveur,
  adresse,
  essai,
  onMessage,
  onDeconnecter,
  onTelecharger,
  onChangerDAdresse,
  onSupprimer,
  onEssai,
}: {
  serveur: ServeurDuCompte
  adresse: string
  essai: boolean
  onMessage: (message: Message) => void
  onDeconnecter: () => void
  onTelecharger: () => void
  onChangerDAdresse: () => void
  onSupprimer: () => void
  onEssai: (etape: 'avis' | 'suppression') => Promise<void>
}) {
  const [enCours, setEnCours] = useState(false)

  const deconnecterLesAutres = async () => {
    if (enCours) return
    setEnCours(true)
    const autres = await serveur.deconnecterLesAutres()
    setEnCours(false)
    if (autres === null) onMessage({ sorte: 'probleme', texte: SANS_REPONSE })
    else if (autres === 0) onMessage({ sorte: 'info', texte: "Aucun autre appareil n'était connecté à ton compte." })
    else onMessage({ sorte: 'info', texte: `${autres === 1 ? '1 autre appareil déconnecté' : `${autres} autres appareils déconnectés`}.` })
  }

  /** Un bouton qui remplace les réglages par une question : le message en cours n'a plus lieu d'être. */
  const ouvrir = (action: () => void) => () => {
    onMessage(null)
    action()
  }

  const essayer = async (etape: 'avis' | 'suppression') => {
    if (enCours) return
    setEnCours(true)
    await onEssai(etape)
    setEnCours(false)
  }

  return (
    <>
      <section className="compte__carte">
        <p>
          Cet appareil est connecté au compte <b>{adresse}</b>.
        </p>
        <p className="compte__aide">
          Ta progression te suit sur tous tes appareils connectés : elle se met à jour à l'ouverture du jeu et à la fin de
          chaque partie. Une partie en cours, elle, se finit sur l'appareil où tu l'as commencée.
        </p>
        {/* Le Carnet des Gestes fait partie de la Progression (issue 208) : on peut aller le voir d'ici. */}
        <p>
          <a href={ADRESSES.carnet}>Voir mon carnet des gestes</a>
        </p>
        <div className="compte__actions">
          <button type="button" className="bouton bouton--secondaire" onClick={ouvrir(onDeconnecter)}>
            Me déconnecter
          </button>
          <button type="button" className="bouton bouton--secondaire" onClick={deconnecterLesAutres} aria-disabled={enCours}>
            Déconnecter mes autres appareils
          </button>
        </div>
      </section>
      <section className="compte__carte" aria-labelledby="compte-donnees">
        <h3 id="compte-donnees">Tes données</h3>
        <p className="compte__aide">
          Ton compte ne garde que ton adresse et ta progression. Tu peux les emporter, les corriger ou tout effacer, à tout
          moment.
        </p>
        <div className="compte__actions">
          <button type="button" className="bouton bouton--secondaire" onClick={onTelecharger}>
            Télécharger ma progression
          </button>
          <button type="button" className="bouton bouton--secondaire" onClick={ouvrir(onChangerDAdresse)}>
            Changer d'adresse
          </button>
          <button type="button" className="bouton bouton--secondaire" onClick={ouvrir(onSupprimer)}>
            Supprimer mon compte
          </button>
        </div>
      </section>
      {essai && (
        <section className="compte__carte compte__essai" aria-labelledby="compte-essai">
          <h3 id="compte-essai">Essais de l'aperçu</h3>
          <p className="compte__aide">
            Seulement sur un aperçu, jamais en production : fais comme si ce compte n'avait pas été ouvert depuis
            longtemps, puis lance la tâche du matin. Ne recharge pas la page entre les deux : une visite remet le compte
            à zéro.
          </p>
          <div className="compte__actions">
            <button type="button" className="bouton bouton--secondaire" aria-disabled={enCours} onClick={() => void essayer('avis')}>
              23 mois sans visite : l'avis
            </button>
            <button type="button" className="bouton bouton--secondaire" aria-disabled={enCours} onClick={() => void essayer('suppression')}>
              2 ans sans visite : la suppression
            </button>
          </div>
        </section>
      )}
    </>
  )
}

/** Une carte qui remplace les réglages pour poser une question : le focus va à son titre. */
function Question({ titre, children }: { titre: string; children: ReactNode }) {
  const id = useId()
  const element = useRef<HTMLHeadingElement>(null)
  useEffect(() => element.current?.focus(), [])
  return (
    <section className="compte__carte" aria-labelledby={id}>
      <h3 id={id} ref={element} tabIndex={-1}>
        {titre}
      </h3>
      {children}
    </section>
  )
}

/** « Te déconnecter ? » : un dernier dépôt, puis l'appareil oublie la Progression (ADR 0009). */
function Confirmation({
  synchronisation,
  onAnnuler,
  onResultat,
}: {
  synchronisation: Synchronisation
  onAnnuler: () => void
  onResultat: (resultat: Awaited<ReturnType<Synchronisation['seDeconnecter']>>) => void
}) {
  const [enCours, setEnCours] = useState(false)
  const deconnecter = async () => {
    if (enCours) return
    setEnCours(true)
    const resultat = await synchronisation.seDeconnecter()
    setEnCours(false)
    onResultat(resultat)
  }
  return (
    <Question titre="Te déconnecter ?">
      <p>Ta progression reste en sécurité dans ton compte. Reconnecte-toi pour la retrouver, ici ou sur un autre appareil.</p>
      <div className="compte__actions">
        <button type="button" className="bouton" onClick={deconnecter} aria-disabled={enCours}>
          {enCours ? 'Déconnexion…' : 'Me déconnecter'}
        </button>
        <button type="button" className="bouton bouton--secondaire" onClick={() => !enCours && onAnnuler()} aria-disabled={enCours}>
          Annuler
        </button>
      </div>
    </Question>
  )
}

/**
 * La Progression gardée ici appartient à un autre Compte : sa Connexion s'est fermée sans que son joueur se déconnecte
 * sur cet appareil, ou ce Compte a été supprimé depuis un autre appareil. On ne mélange jamais sans demander : soit
 * le joueur dit qu'elle est à lui (elle rejoint son Compte), soit elle laisse la place, soit on ne se connecte pas
 * (ADR 0009 ; le premier choix, décidé avec Fabien au lot 4).
 */
function AutreCompte({
  serveur,
  synchronisation,
  adresse,
  onRemplacee,
  onAnnule,
}: {
  serveur: ServeurDuCompte
  synchronisation: Synchronisation
  adresse: string
  onRemplacee: (resultat: ResultatDeSynchro, ajoutee: boolean) => void
  onAnnule: (fait: boolean) => void
}) {
  const [enCours, setEnCours] = useState(false)
  const faire = async (action: () => Promise<void>) => {
    if (enCours) return
    setEnCours(true)
    await action()
    setEnCours(false)
  }
  return (
    <Question titre="Cet appareil garde la progression d'un autre compte">
      <p>
        Cet appareil est connecté au compte <b>{adresse}</b>, mais la progression qu'il garde appartient à un autre
        compte, peut-être un compte que tu as supprimé. Le jeu ne les mélange jamais sans te demander.
      </p>
      <ul className="compte__choix">
        <li>
          <b>L'ajouter à mon compte</b> : si cette progression est à toi, elle rejoint ton compte.
        </li>
        <li>
          <b>La remplacer par la mienne</b> : elle est effacée de cet appareil. Elle reste dans l'autre compte, s'il
          existe encore, sauf ce qui a été joué ici depuis que l'appareil n'y est plus connecté.
        </li>
      </ul>
      <div className="compte__actions">
        <button type="button" className="bouton" aria-disabled={enCours} onClick={() => void faire(async () => onRemplacee(await synchronisation.ajouter(), true))}>
          L'ajouter à mon compte
        </button>
        <button type="button" className="bouton bouton--secondaire" aria-disabled={enCours} onClick={() => void faire(async () => onRemplacee(await synchronisation.remplacer(), false))}>
          La remplacer par la mienne
        </button>
        <button type="button" className="bouton bouton--secondaire" aria-disabled={enCours} onClick={() => void faire(async () => onAnnule(await serveur.seDeconnecter()))}>
          Annuler
        </button>
      </div>
    </Question>
  )
}

/** « Supprimer ton compte ? » : tout est effacé du serveur ; l'appareil garde sa copie (ADR 0009). */
function Suppression({
  synchronisation,
  onAnnuler,
  onResultat,
}: {
  synchronisation: Synchronisation
  onAnnuler: () => void
  onResultat: (resultat: Awaited<ReturnType<Synchronisation['supprimer']>>) => void
}) {
  const [enCours, setEnCours] = useState(false)
  const supprimer = async () => {
    if (enCours) return
    setEnCours(true)
    const resultat = await synchronisation.supprimer()
    setEnCours(false)
    onResultat(resultat)
  }
  return (
    <Question titre="Supprimer ton compte ?">
      <p>
        Ton adresse et la progression gardée par ton compte sont effacées de notre serveur, tout de suite et pour de
        bon. Tes autres appareils sont déconnectés.
      </p>
      <p>Cet appareil garde sa copie de ta progression : tu continues à jouer, sans compte.</p>
      <div className="compte__actions">
        <button type="button" className="bouton" onClick={supprimer} aria-disabled={enCours}>
          {enCours ? 'Suppression…' : 'Supprimer mon compte'}
        </button>
        <button type="button" className="bouton bouton--secondaire" onClick={() => !enCours && onAnnuler()} aria-disabled={enCours}>
          Annuler
        </button>
      </div>
    </Question>
  )
}

/** « Changer d'adresse » : un Code à la nouvelle adresse, puis elle remplace l'ancienne, qui en est prévenue. */
function ChangerDAdresse({
  serveur,
  adresse,
  cleDeSite,
  verification,
  mesurer,
  onDeconnecte,
  onChangee,
  onAnnuler,
}: {
  serveur: ServeurDuCompte
  adresse: string
  cleDeSite: string | null
  verification: Verification
  mesurer: (evenement: Evenement) => void
  onDeconnecte: () => void
  onChangee: (adresse: string) => void
  onAnnuler: () => void
}) {
  return (
    <Question titre="Changer d'adresse">
      {cleDeSite ? (
        <FormulaireACode
          variante="adresse"
          adresseActuelle={adresse}
          cleDeSite={cleDeSite}
          verification={verification}
          mesurer={mesurer}
          demander={async (nouvelle, jeton) => {
            const reponse = await serveur.demanderUnCodeDAdresse(nouvelle, jeton)
            if (reponse !== 'deconnecte') return reponse
            onDeconnecte()
            return 'gere'
          }}
          verifier={async (nouvelle, code) => {
            const reponse = await serveur.changerDAdresse(nouvelle, code)
            if (reponse === 'refuse') return CODE_REFUSE
            if (reponse === 'prise') return "Cette adresse a déjà son propre compte, et deux comptes ne se réunissent pas. Ton adresse n'a pas changé."
            if (reponse === null) return SANS_REPONSE_RIEN_CHANGE
            if (reponse === 'deconnecte') onDeconnecte()
            else onChangee(reponse.adresse)
            return null
          }}
        />
      ) : (
        <p role="status">Impossible de demander un code pour le moment. Réessaie dans un moment.</p>
      )}
      <div>
        <button type="button" className="bouton bouton--secondaire" onClick={onAnnuler}>
          Annuler
        </button>
      </div>
    </Question>
  )
}
