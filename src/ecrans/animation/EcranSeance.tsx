/**
 * L'écran de l'Animateur pendant une Séance (PRD docs/prd-mode-animation.md, section 6) : projeté depuis un ordinateur,
 * ou sur un téléphone posé en paysage au milieu de la table (issue 179). Le téléphone n'a pas de colonne à droite : une
 * ligne en haut la remplace, avec un bouton « Inviter », et les boutons tiennent dans une barre en bas.
 *
 * L'écran ne décide de rien : il affiche la vue que lui envoie le serveur (VueAnimateur, src/domaine/seance-messages.ts)
 * et lui transmet les commandes de l'Animateur (avancer, retirer un pseudo). Son seul choix à lui : le Conseil de fin,
 * tiré avec la mémoire de cet appareil (ADR 0007). Une étape vue changer en direct joue son animation (animations.ts) ;
 * un appui pendant ce temps l'amène à sa fin, sans changer d'étape. Toutes les commandes marchent au clavier : Espace
 * pour le bouton principal, Tab pour le reste.
 */
import { CO2e } from '../../composants/SigleCo2.tsx'
import { direCo2 } from '../../composants/dire-co2.tsx'
import { useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Conseil } from '../../composants/Conseil.tsx'
import { Icone } from '../../composants/Icone.tsx'
import { TableauRepartition } from '../../composants/TableauRepartition.tsx'
import { Frise } from '../../composants/Vitrine.tsx'
import { duelsDepuisCodes } from '../../domaine/calendrier.ts'
import { choisirConseilDeSeance, conseilAffiche, valeursDe } from '../../domaine/conseils.ts'
import { difficulteAttendue } from '../../domaine/difficulte.ts'
import { moinsEmetteur, plusEmetteur, rapport } from '../../domaine/duel.ts'
import { tableauComparatif } from '../../domaine/explication.ts'
import { formaterEmpreinte, formaterMultiple, queDevant } from '../../domaine/format.ts'
import type { GesteCalcule } from '../../domaine/geste.ts'
import type { DuelDePartie } from '../../domaine/partie.ts'
import { enPourcent, pourcent } from '../../domaine/rang-du-jour.ts'
import { duelsRatesDeLaSalle, type Etape, type PartDeLaSalle } from '../../domaine/seance.ts'
import type { MessageDuServeur, VueAnimateur } from '../../domaine/seance-messages.ts'
import { CONSEILS } from '../../donnees/conseils.ts'
import { DUELS_THEMATIQUES } from '../../donnees/duels-thematiques.ts'
import { GESTES_CALCULES, INSTANTANE } from '../../donnees/index.ts'
import { CHEMIN_REJOINDRE } from '../../domaine/adresse-courte.ts'
import { ADRESSES, adresseDeRejoindre } from '../../navigateur/adresse.ts'
import type { Memoire } from '../../navigateur/memoire.ts'
import { garderLEcranAllume } from '../../navigateur/ecran-allume.ts'
import { useAnimation, useEtapeEnDirect } from '../../navigateur/etape-en-direct.ts'
import type { Evenement } from '../../navigateur/mesure.ts'
import { mouvementReduit } from '../../navigateur/mouvement.ts'
import { estTactile } from '../../navigateur/partager.ts'
import type { ConnexionDeSeance, EtatDeConnexion, ServeurDesSeances } from '../../navigateur/seance.ts'
import { PETIT_ECRAN, PORTRAIT, TELEPHONE_DEBOUT, useMedia } from '../../navigateur/taille-ecran.ts'
import { allumage, dureeDeLAnimation, useConfettis } from './animations.ts'
import { CarteThematique } from './CarteThematique.tsx'
import { ClassementFinal, Top10 } from './Classements.tsx'
import { LienDeSeance } from './LienDeSeance.tsx'
import { QrCode } from './QrCode.tsx'
import { RapportRevele } from './RapportRevele.tsx'
import '../EcranPartie.css'
import { ouvrirLeDetail, useDetailQuiTient } from './detail-qui-tient.ts'

const VALEURS = valeursDe(INSTANTANE)

/**
 * Un appui arrivé moins de 0,8 s après un changement d'étape est ignoré. Un double-clic, un rebond de touche ou un
 * appui au moment où la révélation part toute seule enverraient sinon un second ordre, que le serveur prendrait pour
 * « passer à l'étape suivante » : un classement ou un Duel sautés (constaté par Fabien le 28/11).
 * Le même délai court à la fin d'une animation : un appui qui voulait l'abréger et arrive juste après elle, ou le
 * second clic d'un double-clic qui vient de l'abréger, ne fait pas avancer.
 */
export const DELAI_ENTRE_DEUX_APPUIS_MS = 800
/** Quand tout le monde a répondu, la révélation part toute seule après ce délai : le temps de voir « 24/24 ». */
export const DELAI_DE_REVELATION_MS = 1500

/** Une étape en texte (« duel-3 »), pour savoir quand elle change. */
const cleDEtape = (etape: Etape) => `${etape.phase}-${'index' in etape ? etape.index : ''}`

type Props = {
  code: string
  jeton: string
  serveur: ServeurDesSeances
  /** La mémoire du jeu de cet appareil : ses Conseils récents (le Conseil de fin n'en reprend aucun). */
  memoire: Memoire
  /** La mesure d'audience : la fin de la Séance, avec son nombre de Participants. */
  mesurer: (evenement: Evenement) => void
  /** « Rejouer une nouvelle Séance » (à la fin, ou une Séance fermée). */
  onNouvelle: () => void
  /** Abandonner cette Séance (avant le premier Duel) pour revenir à l'écran de création. */
  onAbandon: () => void
  /** La Séance n'existe plus (effacée) ou refuse le jeton : retour à l'écran de création. */
  onPerdue: () => void
}

/** Le texte du bouton principal à chaque étape. */
function libelleDuBouton(vue: VueAnimateur): string {
  if (vue.fermee) return 'Nouvelle séance'
  const { etape } = vue
  switch (etape.phase) {
    case 'attente':
      return 'Lancer le premier duel'
    case 'duel':
      return 'Révéler la réponse'
    case 'revelation':
      if (etape.index === vue.duels.length - 1) return vue.classementEnJeu ? 'Voir le classement final' : 'Voir les résultats'
      return vue.classementEnJeu ? 'Voir le classement' : `Duel ${etape.index + 2}`
    case 'classement':
      return `Duel ${etape.index + 2}`
    case 'fin':
      return 'Rejouer une nouvelle séance'
  }
}

/** Le Conseil de fin : lié au Duel le plus raté par la salle, puis au suivant, jamais l'un des derniers montrés ici. */
function choisirLeConseil(duels: DuelDePartie[], salle: PartDeLaSalle[], recents: string[]): string {
  const rates = duelsRatesDeLaSalle(salle, duels.length).map((r) => r.duel)
  const ordre = [...rates, ...duels.map((_, i) => i).filter((i) => !rates.includes(i))]
  return choisirConseilDeSeance({
    conseils: CONSEILS,
    gestesDesDuels: ordre.map((i) => [duels[i].a.id, duels[i].b.id]),
    recents,
    hasard: Math.random,
  }).id
}

export function EcranSeance({ code, jeton, serveur, memoire, mesurer, onNouvelle, onAbandon, onPerdue }: Props) {
  const [vue, setVue] = useState<VueAnimateur | null>(null)
  const [connexion, setConnexion] = useState<EtatDeConnexion>('connexion')
  const envoyer = useRef<ConnexionDeSeance['envoyer']>(() => false)
  // L'étape depuis laquelle un ordre d'avancer est déjà parti sur la connexion en cours.
  const dejaDemandee = useRef<string | null>(null)
  const petit = useMedia(PETIT_ECRAN)
  const portrait = useMedia(PORTRAIT)
  const telephoneDebout = useMedia(TELEPHONE_DEBOUT)
  const { enDirect, surEtat: noterEtat, surEtape: noterEtape } = useEtapeEnDirect()
  // Les messages du serveur (useEffectEvent : la connexion, ouverte une fois, lit toujours les derniers rappels).
  const surMessage = useEffectEvent((message: MessageDuServeur) => {
    if (message.type === 'etat' && message.vue.role === 'animateur') {
      setVue(message.vue)
      noterEtape(cleDEtape(message.vue.etape))
    }
    if (message.type === 'refus' && (message.raison === 'jeton' || message.raison === 'inconnue')) onPerdue()
  })

  // La connexion à la Séance, ouverte tant que l'écran est affiché ; elle se rétablit d'elle-même si elle se coupe.
  useEffect(() => {
    const ouverte = serveur.connecter({
      code,
      bonjour: { type: 'bonjour', role: 'animateur', jeton },
      surMessage: (message) => surMessage(message),
      surEtat: (etat) => {
        noterEtat(etat)
        setConnexion(etat)
        // Un ordre parti juste avant une coupure a pu se perdre : on l'oublie, pour que l'Animateur (ou la révélation
        // automatique) puisse le redonner. S'il était bien arrivé, le serveur ignore le second (avancerSeance).
        if (etat !== 'connecte') dejaDemandee.current = null
      },
    })
    envoyer.current = ouverte.envoyer
    return () => ouverte.fermer()
  }, [code, jeton, serveur, noterEtat])

  // L'écran reste allumé de l'attente à l'écran de fin, tant que la Séance est ouverte.
  const ouverte = !vue?.fermee
  useEffect(() => (ouverte ? garderLEcranAllume() : undefined), [ouverte])

  // Les 10 Duels, rebâtis à partir de leurs codes avec le catalogue du jeu.
  const codes = vue?.duels.join(',') ?? ''
  const duels = useMemo(() => {
    if (!codes) return null
    try {
      return duelsDepuisCodes(codes.split(','), GESTES_CALCULES, DUELS_THEMATIQUES)
    } catch {
      return null // un Geste retiré du catalogue depuis la création (nouvelle version du jeu)
    }
  }, [codes])

  // Le Conseil de fin, une fois montré, compte parmi les Conseils récents de cet appareil.
  const conseilMontre = vue?.etape.phase === 'fin' ? vue.conseil : null
  useEffect(() => {
    if (conseilMontre) memoire.noterConseil(conseilMontre)
  }, [conseilMontre, memoire])

  // L'animation de l'étape, si cet écran l'a vue arriver en direct. Rien si l'appareil demande de réduire les animations.
  const etapeAffichee = vue ? cleDEtape(vue.etape) : ''
  const animation = useAnimation(
    enDirect !== null && enDirect === etapeAffichee ? enDirect : null,
    vue && duels && !vue.fermee && !mouvementReduit() ? dureeDeLAnimation(vue, duels) : 0,
  )
  const anime = animation.enCours
  const racine = `an${petit ? ' an--petit' : ''}${petit && portrait ? ' an--portrait' : ''}${anime ? ' an--anime' : ''}`

  // Le moment où l'écran a changé (une étape, ou la fin de son animation), et si la fin a déjà été comptée.
  const changeeLe = useRef(0)
  const finComptee = useRef(false)
  useEffect(() => {
    changeeLe.current = Date.now()
  }, [etapeAffichee, anime])

  /** Demande au serveur de passer à l'étape suivante, une seule fois par étape (sauf coupure entre-temps). */
  const avancer = (etat: VueAnimateur, listeDeDuels: DuelDePartie[]) => {
    if (dejaDemandee.current === cleDEtape(etat.etape)) return
    const versLaFin = etat.etape.phase === 'revelation' && etat.etape.index === listeDeDuels.length - 1
    const conseil = versLaFin ? choisirLeConseil(listeDeDuels, etat.salle, memoire.conseilsRecents()) : null
    const envoye = envoyer.current({ type: 'avancer', depuis: etat.etape, conseil })
    if (!envoye) return
    dejaDemandee.current = cleDEtape(etat.etape)
    // La fin de la Séance est comptée une fois, au clic qui la termine (pas à chaque réaffichage de l'écran de fin, ni
    // quand l'ordre est redonné après une coupure), avec le nombre exact de Participants : 100 au plus, assez peu de
    // valeurs pour les garder toutes.
    if (versLaFin && !finComptee.current) {
      finComptee.current = true
      mesurer(`seance/terminee/${etat.participants.length}`)
    }
  }

  const pret = vue !== null && duels !== null && connexion === 'connecte'

  const actionPrincipale = () => {
    if (!vue || !duels) return
    if (Date.now() - changeeLe.current < DELAI_ENTRE_DEUX_APPUIS_MS) return
    if (anime) return animation.finir()
    if (vue.fermee || vue.etape.phase === 'fin') return onNouvelle()
    if (connexion !== 'connecte') return
    avancer(vue, duels)
  }

  // Un clic sur la carte du Duel thématique : elle se range, et jamais rien de plus.
  const finirLAnimation = () => {
    if (anime) actionPrincipale()
  }

  // Tout le monde a répondu au Duel : la révélation part toute seule (décidé par Fabien le 28/11), après le temps
  // de voir la jauge pleine. L'Animateur peut toujours révéler plus tôt. La carte d'un Duel thématique, elle, reste
  // jusqu'au bout, même si toute la salle a déjà répondu.
  const indexDuDuel = vue?.etape.phase === 'duel' ? vue.etape.index : null
  const toutLeMondeARepondu =
    indexDuDuel !== null && !vue?.fermee && (vue?.participants.length ?? 0) > 0 && (vue?.repondus.length ?? 0) >= (vue?.participants.length ?? 0)
  const revelerSeul = useEffectEvent(() => {
    if (vue?.etape.phase === 'duel' && duels) avancer(vue, duels)
  })
  useEffect(() => {
    if (!toutLeMondeARepondu || anime || connexion !== 'connecte') return
    const minuteur = window.setTimeout(() => revelerSeul(), DELAI_DE_REVELATION_MS)
    return () => window.clearTimeout(minuteur)
  }, [toutLeMondeARepondu, anime, connexion, indexDuDuel])
  const boutonPrincipal = useRef<HTMLButtonElement>(null)
  const retirer = (numero: number) => envoyer.current({ type: 'retirer', numero })

  // Espace : le bouton principal, sauf dans la fenêtre du détail des émissions ou sur un autre bouton.
  const surEspace = useEffectEvent(() => actionPrincipale())
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.repeat || e.target !== document.body) return
      // Le détail des émissions est ouvert : la Séance n'avance pas derrière lui.
      if (document.querySelector('dialog[open]')) return
      e.preventDefault()
      surEspace()
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  }, [])

  const etatDeLaConnexion =
    connexion === 'reconnexion' ? (
      <p className="an-connexion" role="status">
        Connexion perdue : on la rétablit…
      </p>
    ) : null

  if (!vue || !duels) {
    return (
      <div className={racine}>
        <main className="an-message">
          {connexion === 'arretee' ? (
            <>
              <p>La connexion à la séance {code} s'est arrêtée.</p>
              <p>
                <button type="button" className="an-bouton-secondaire" onClick={onPerdue}>
                  Revenir à l'accueil du mode animation
                </button>
              </p>
            </>
          ) : vue && !duels ? (
            <>
              <p>Cette séance a été créée avec une ancienne version du jeu et ne peut plus s'afficher.</p>
              <p>
                <button type="button" className="an-bouton-secondaire" onClick={onNouvelle}>
                  Nouvelle séance
                </button>
              </p>
            </>
          ) : (
            <p role="status">Connexion à la séance {code}…</p>
          )}
        </main>
      </div>
    )
  }

  const bouton = (
    <button
      ref={boutonPrincipal}
      type="button"
      className="an-bouton"
      onClick={actionPrincipale}
      disabled={!pret && !vue.fermee && vue.etape.phase !== 'fin'}
    >
      {libelleDuBouton(vue)}
      {/* Pas de touche Espace sur un téléphone ou une tablette. */}
      {!petit && !estTactile() && (
        <>
          {' '}
          <kbd>Espace</kbd>
        </>
      )}
    </button>
  )
  // Une Séance fermée avant la fin (3 heures écoulées) : plus personne ne peut la rejoindre ni la faire avancer.
  if (vue.fermee && vue.etape.phase !== 'fin') {
    return (
      <div className={racine}>
        <main className="an-message">
          <Logo lien />
          <p>La séance {code} est fermée : elle a été créée il y a plus de 3 heures.</p>
          <p>
            <button type="button" className="an-bouton-secondaire" onClick={onNouvelle}>
              Nouvelle séance
            </button>
          </p>
        </main>
      </div>
    )
  }

  const pseudoDe = (numero: number) => vue.participants.find((p) => p.numero === numero)?.pseudo ?? null
  const commun = { vue, duels, code, bouton, retirer, pseudoDe, petit, anime, enDirect: enDirect === etapeAffichee }
  const rendreLaMain = () => boutonPrincipal.current?.focus({ preventScroll: true })

  return (
    <div className={racine}>
      {etatDeLaConnexion}
      {telephoneDebout && (
        <p className="an-tourne">
          <span aria-hidden="true">🔄 </span>Tourne ton téléphone pour mieux voir
        </p>
      )}
      {vue.fermee && (
        <p className="an-connexion" role="status">
          Cette séance est fermée (3 heures après sa création).
        </p>
      )}
      {vue.etape.phase === 'attente' ? (
        <Attente {...commun} onAbandon={onAbandon} />
      ) : vue.etape.phase === 'fin' ? (
        <Final {...commun} />
      ) : (
        <Plateau {...commun} etape={vue.etape} finirLAnimation={finirLAnimation} rendreLaMain={rendreLaMain} />
      )}
    </div>
  )
}

type PropsCommunes = {
  vue: VueAnimateur
  duels: DuelDePartie[]
  code: string
  bouton: ReactNode
  retirer: (numero: number) => void
  pseudoDe: (numero: number) => string | null
  /** Un téléphone (ou une petite fenêtre), et non un écran projeté. */
  petit: boolean
  /** L'animation de l'étape est en train de jouer. */
  anime: boolean
  /** Cet écran a vu l'étape arriver (pas après un rechargement de la page). */
  enDirect: boolean
}

// --- Les morceaux ---

function Logo({ lien = false }: { lien?: boolean }) {
  const contenu = (
    <>
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="40" height="40" />
      Duel Carbone
    </>
  )
  return <p className="an-logo">{lien ? <a href={ADRESSES.jeu}>{contenu}</a> : contenu}</p>
}

/** Le QR code, l'adresse, le code et le lien à partager : de quoi rejoindre la Séance. */
function Rejoindre({ code, compact = false }: { code: string; compact?: boolean }) {
  // L'adresse courte, à taper à la main (duelcarbone.fr/rejoindre) : elle mène au champ du code (adresse-courte.ts).
  const adresseCourte = `${window.location.host}${CHEMIN_REJOINDRE}`
  const codeLu = <p className="an-rejoindre__code" aria-label={`Code ${code.split('').join(' ')}`}>{code}</p>
  return (
    <div className={`an-rejoindre${compact ? ' an-rejoindre--compact' : ''}`}>
      <QrCode texte={adresseDeRejoindre(window.location.origin, code)} taille={compact ? 96 : 220} />
      {compact ? (
        <div>
          <p className="an-rejoindre__adresse">{adresseCourte}</p>
          {codeLu}
          <LienDeSeance code={code} />
        </div>
      ) : (
        // Pendant l'attente, les deux façons de rejoindre, dites pas à pas (retour de Fabien le 28/11).
        <div>
          <p className="an-rejoindre__etape">
            <span aria-hidden="true">📱 </span>Scanne le QR code
          </p>
          <p className="an-rejoindre__etape">
            ou va sur <strong className="an-rejoindre__adresse">{adresseCourte}</strong>
          </p>
          <p className="an-rejoindre__etape">et tape le code :</p>
          {codeLu}
          <LienDeSeance code={code} />
        </div>
      )}
    </div>
  )
}

/** Un pseudo, avec sa petite croix pour le retirer. */
function Pseudo({ numero, pseudo, retirer }: { numero: number; pseudo: string; retirer: (numero: number) => void }) {
  return (
    <li>
      {pseudo}
      <button type="button" className="an-retirer" onClick={() => retirer(numero)} aria-label={`Retirer ${pseudo}`}>
        ×
      </button>
    </li>
  )
}

/** Tous les Participants, dans leur ordre d'arrivée. Rien dans une Séance sans pseudo (créée avant l'issue 179). */
function Pseudos({ vue, retirer }: Pick<PropsCommunes, 'vue' | 'retirer'>) {
  if (!vue.avecClassement) return null
  return (
    <ul className="an-pseudos" aria-label="Participants">
      {vue.participants.map((p) => p.pseudo && <Pseudo key={p.numero} numero={p.numero} pseudo={p.pseudo} retirer={retirer} />)}
    </ul>
  )
}

/**
 * Sur un téléphone, de quoi faire entrer un retardataire : un bouton, qui ouvre le QR code, le code et le lien (dans la
 * colonne de droite sur un écran projeté), avec les Participants, pour pouvoir en retirer un.
 */
function Inviter({ vue, code, retirer }: Pick<PropsCommunes, 'vue' | 'code' | 'retirer'>) {
  const fenetre = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button type="button" className="an-bouton-secondaire" onClick={() => fenetre.current?.showModal()}>
        Inviter
      </button>
      <dialog
        ref={fenetre}
        className="an-fenetre an-inviter"
        aria-labelledby="an-inviter-titre"
        onClick={(e) => e.target === fenetre.current && fenetre.current?.close()}
      >
        <div className="an-fenetre__tete">
          <h2 id="an-inviter-titre">Rejoindre la séance</h2>
          <button type="button" className="an-bouton-secondaire" onClick={() => fenetre.current?.close()}>
            Fermer
          </button>
        </div>
        <Rejoindre code={code} />
        <Pseudos vue={vue} retirer={retirer} />
      </dialog>
    </>
  )
}

/** Un Geste sur une ligne : icône, titre et sous-titre bien lisibles, Empreinte à droite une fois révélée. */
function LigneGeste({ geste, revele, children }: { geste: GesteCalcule; revele: boolean; children?: ReactNode }) {
  return (
    <div className="an-geste">
      <span className="an-geste__icone">
        <Icone id={geste.id} />
      </span>
      <span className="an-geste__textes">
        <span className="an-geste__titre">{geste.titre}</span>
        <span className="an-geste__sous-titre">{geste.sousTitre}</span>
        {children}
      </span>
      {revele && <span className="an-geste__empreinte">{direCo2(formaterEmpreinte(geste.empreinte))}</span>}
    </div>
  )
}

/** Combien de Participants ont répondu au Duel en cours. Sans Participant (discussion collective), rien. */
function OntRepondu({ vue }: { vue: VueAnimateur }) {
  return (
    <>
      <strong>{vue.repondus.length}</strong> / {vue.participants.length} ont répondu
    </>
  )
}

/** Les bonnes réponses de la salle : une barre horizontale par Duel joué, son numéro à la couleur de sa Difficulté. */
function SalleParDuel({ vue, duels, joues }: Pick<PropsCommunes, 'vue' | 'duels'> & { joues: number }) {
  return (
    <>
      <h2 id="an-salle-titre">Les bonnes réponses de la salle</h2>
      <ol className="an-salle" aria-labelledby="an-salle-titre">
        {duels.slice(0, joues).map((d, i) => {
          const part = partDeBonnes(vue.salle[i])
          return (
            <li key={i}>
              <span className={`an-salle__num difficulte--${d.thematique ? 'thematique' : difficulteAttendue(i)}`}>
                <span className="visuellement-cache">Duel </span>
                {i + 1}
              </span>
              <span className="an-salle__barre" aria-hidden="true">
                <i style={{ width: `${part ?? 0}%` }} />
              </span>
              <span className="an-salle__part">
                {part === null ? <span aria-label="aucune réponse">–</span> : pourcent(part)}
              </span>
            </li>
          )
        })}
      </ol>
    </>
  )
}

/** La part de bonnes réponses de la salle à un Duel, en pour cent ; null si personne n'a répondu. */
const partDeBonnes = (salle: PartDeLaSalle | undefined): number | null =>
  salle && salle.reponses > 0 ? enPourcent(salle.bonnes / salle.reponses) : null

// --- Attente des Participants ---

function Attente({ vue, code, bouton, retirer, petit, onAbandon }: PropsCommunes & { onAbandon: () => void }) {
  const nombre = vue.participants.length
  return (
    <main className="an-attente">
      <Logo lien />
      <div className="an-attente__centre">
        <h1>Rejoins la séance avec ton téléphone</h1>
        <Rejoindre code={code} />
        <p className="an-attente__compte" aria-live="polite">
          <strong>{nombre}</strong> participant{nombre > 1 ? 's' : ''}
        </p>
        {/* Personne n'est obligé de rejoindre : sans téléphone, la Séance devient une discussion collective (28/11). */}
        {nombre === 0 && (
          <p className="an-attente__astuce">
            Pas de téléphone dans la salle ? Lance quand même les duels : la salle en débat à voix haute.
          </p>
        )}
        <Pseudos vue={vue} retirer={retirer} />
      </div>
      {!petit && (
        <div className="an-attente__frise">
          <Frise />
        </div>
      )}
      <div className="an-pied">
        <button type="button" className="lien-bouton an-attente__abandon" onClick={onAbandon}>
          Abandonner cette séance
        </button>
        {bouton}
      </div>
    </main>
  )
}

// --- Duel, révélation, classement intermédiaire ---

type PropsDuPlateau = PropsCommunes & {
  etape: Etape & { index: number }
  /** Un clic sur la carte du Duel thématique : la ranger. */
  finirLAnimation: () => void
  /** Donne le focus au bouton principal (à la fermeture du détail des émissions). */
  rendreLaMain: () => void
}

function Plateau({
  vue,
  duels,
  code,
  bouton,
  retirer,
  pseudoDe,
  petit,
  anime,
  etape,
  enDirect,
  finirLAnimation,
  rendreLaMain,
}: PropsDuPlateau) {
  const fenetre = useRef<HTMLDialogElement>(null)
  useDetailQuiTient(fenetre)
  const bandeau = useRef<HTMLParagraphElement>(null)
  const gagnant = useRef<HTMLDivElement>(null)
  const n = etape.index
  const duel = duels[n]
  const thematique = duel.thematique
  const difficulte = difficulteAttendue(n)
  const revele = etape.phase === 'revelation'
  const dernier = n === duels.length - 1
  const total = vue.participants.length
  const enClassement = etape.phase === 'classement'

  // À la révélation, des confettis si au moins la moitié des réponses de la salle sont bonnes.
  const reponsesAuDuel = vue.salle[n]?.reponses ?? 0
  const allumageMs = allumage(reponsesAuDuel > 0)
  useConfettis(gagnant, {
    lancer: anime && revele && reponsesAuDuel > 0 && vue.salle[n].bonnes / reponsesAuDuel >= 0.5,
    delai: allumageMs,
    sorte: 'salle',
    cle: cleDEtape(etape),
  })

  const position = (
    <p className="partie__position">
      Duel {n + 1}/{duels.length}
    </p>
  )
  const etiquette = (
    <span
      className={`difficulte difficulte--${thematique ? 'thematique' : difficulte}${thematique && enDirect && etape.phase === 'duel' ? ' difficulte--entree' : ''}`}
    >
      {thematique ? (
        <>
          <span aria-hidden="true">★ </span>thématique
        </>
      ) : (
        difficulte
      )}
    </span>
  )
  const titre = (
    <h2 className="an-titre">
      {enClassement && vue.classement ? `Le classement après ${n + 1} duel${n > 0 ? 's' : ''}` : enClassement ? `Après ${n + 1} duel${n > 0 ? 's' : ''}` : 'Lequel émet le plus ?'}
    </h2>
  )

  // En haut : sur un téléphone, une seule ligne, avec « Inviter » ; sur un écran projeté, la barre de suivi d'une
  // Partie (un segment par Duel, coloré selon sa Difficulté), puis la question.
  const haut = petit ? (
    <div className="an-entete">
      {position}
      {etiquette}
      {titre}
      {!enClassement && total > 0 && (
        <p className="an-entete__repondus" aria-live="polite">
          <OntRepondu vue={vue} />
        </p>
      )}
      <Inviter vue={vue} code={code} retirer={retirer} />
    </div>
  ) : (
    <div className="an-suivi">
      <div className="partie__entete">
        {position}
        {etiquette}
      </div>
      <ol className="progression" aria-hidden="true">
        {duels.map((d, i) => {
          const classes = ['progression__segment', `difficulte--${difficulteAttendue(i)}`]
          if (i > n) classes.push('progression__segment--a-venir')
          if (i === n) classes.push('progression__segment--courant')
          if (i <= n && d.thematique) classes.push('progression__segment--thematique')
          return <li key={i} className={classes.join(' ')} />
        })}
      </ol>
    </div>
  )

  // La colonne de droite, absente sur un téléphone.
  let colonne: ReactNode
  if (petit) {
    colonne = null
  } else if (enClassement && vue.classement) {
    colonne = (
      <aside className="an-colonne">
        <SalleParDuel vue={vue} duels={duels} joues={n + 1} />
      </aside>
    )
  } else if (revele && dernier) {
    // Révélation du Duel 10 : la colonne reste (la mise en page ne bouge pas), mais garde la surprise du classement.
    colonne = (
      <aside className="an-colonne an-colonne--teaser">
        <p className="an-teaser__tambour" aria-hidden="true">
          🥁
        </p>
        <p className="an-teaser__texte">{vue.classementEnJeu ? 'Qui monte sur le podium ?' : 'Les 10 duels sont joués !'}</p>
        <p className="an-teaser__sous-texte">
          {vue.salle.some((s) => s.reponses > 0) ? 'Place aux résultats de la salle.' : 'Place au conseil.'}
        </p>
      </aside>
    )
  } else {
    // Pendant le Duel et sa révélation : rejoindre, la jauge, et les pseudos dans l'ordre où ils ont répondu.
    colonne = (
      <aside className="an-colonne">
        <Rejoindre code={code} compact />
        {/* Sans Participant (discussion collective), pas de jauge « 0 / 0 ont répondu ». */}
        {total > 0 && (
          <div className="an-jauge" aria-live="polite">
            <span>
              <OntRepondu vue={vue} />
            </span>
            <div>
              <i style={{ width: `${(vue.repondus.length / total) * 100}%` }} />
            </div>
          </div>
        )}
        {vue.avecClassement && (
          <ul className="an-repondus" aria-label="Ont répondu">
            {vue.repondus.map((numero) => {
              const pseudo = pseudoDe(numero)
              return pseudo && <Pseudo key={numero} numero={numero} pseudo={pseudo} retirer={retirer} />
            })}
          </ul>
        )}
      </aside>
    )
  }

  let plateau: ReactNode
  let detail: ReactNode = null
  if (enClassement) {
    plateau = (
      <>
        {!petit && titre}
        {vue.classement && <Top10 lignes={vue.classement} duelsJoues={n + 1} anime={anime} />}
        {/* Sur un téléphone, le classement prend toute la largeur ; les réponses de la salle viennent dessous. De même
            quand il n'y a plus de classement (des pseudos retirés à cette étape, moins de 2 Participants). */}
        {(petit || !vue.classement) && (
          <section className="an-salle-dessous" aria-labelledby="an-salle-titre">
            <SalleParDuel vue={vue} duels={duels} joues={n + 1} />
          </section>
        )}
      </>
    )
  } else {
    const plus = plusEmetteur(duel)
    const salle = vue.salle[n]
    const ligne = (g: GesteCalcule) => {
      const reponses = salle?.parGeste[g.id] ?? { nombre: 0, pourcentage: 0 }
      return (
        <div ref={g === plus ? gagnant : undefined} className={`an-ligne${revele && g === plus ? ' an-ligne--gagnant' : ''}`}>
          <LigneGeste geste={g} revele={revele}>
            {/* La part de la salle, seulement si quelqu'un a répondu (pas en discussion collective). */}
            {revele && salle && salle.reponses > 0 && (
              <span className="an-reponses">
                <span className="an-reponses__barre" aria-hidden="true">
                  <i style={{ width: `${Math.max(reponses.pourcentage, 2)}%` }} />
                </span>
                <span className="an-reponses__chiffres">
                  <strong>{pourcent(reponses.pourcentage)}</strong> de la salle ({reponses.nombre})
                </span>
              </span>
            )}
          </LigneGeste>
        </div>
      )
    }
    plateau = (
      <>
        {thematique && !revele && (
          <p ref={bandeau} className={`an-annonce${anime ? ' an-annonce--attend' : ''}`}>
            <strong>★ {thematique.titre}</strong> {direCo2(thematique.accroche)}
          </p>
        )}
        {!petit && titre}
        {/* L'explication d'un Duel thématique prend de la place : les Gestes se resserrent pour que tout tienne à l'écran. */}
        <div className={`an-lignes${revele && thematique ? ' an-lignes--resserrees' : ''}`}>
          {ligne(duel.a)}
          <div className="an-entre">
            {revele && <RapportRevele key={n} valeur={rapport(duel)} defile={anime} delai={allumageMs} />}
            {/* Le « VS » reste le temps que les barres montent, puis laisse la place au rapport. */}
            {(!revele || anime) && (
              <span className="an-vs" aria-hidden="true">
                VS
              </span>
            )}
          </div>
          {ligne(duel.b)}
        </div>
        {revele && thematique && (
          <div className="an-explication-duel">
            <p className="an-explication-duel__titre">★ {thematique.titre}</p>
            <p>{direCo2(thematique.texte)}</p>
          </div>
        )}
        {thematique && !revele && <CarteThematique key={n} duel={duel} ouverte={anime} bandeau={bandeau} onRanger={finirLAnimation} />}
      </>
    )
    if (revele) {
      detail = (
        <>
          <button type="button" className="an-bouton-secondaire" onClick={() => ouvrirLeDetail(fenetre.current)}>
            Voir le détail des émissions
          </button>
          {/* À la fermeture, le navigateur rendrait le focus à « Voir le détail » : Espace le rouvrirait, alors que le
              bouton principal annonce « Espace ». Le focus va donc au bouton principal (constaté par Fabien le 10/12). */}
          <dialog
            ref={fenetre}
            className="an-fenetre"
            aria-labelledby="an-detail-titre"
            // Le nombre d'étapes du tableau règle la taille de son texte (ModeAnimation.css).
            style={{ '--lignes': tableauComparatif(duel).lignes.length } as CSSProperties}
            onClose={rendreLaMain}
            onClick={(e) => e.target === fenetre.current && fenetre.current?.close()}
          >
            <div className="an-fenetre__tete">
              <h2 id="an-detail-titre">Le détail des émissions</h2>
              <span className="an-fenetre__unite">
                en <CO2e />
              </span>
              <button type="button" className="an-bouton-secondaire" onClick={() => fenetre.current?.close()}>
                Fermer
              </button>
            </div>
            <TableauRepartition duel={duel} />
          </dialog>
        </>
      )
    }
  }

  // La révélation, pour un lecteur d'écran (#236) : la même phrase que dans l'explication d'un Duel, et la part de bonnes
  // réponses. Dite une fois l'animation finie, pour ne pas devancer l'écran.
  const part = partDeBonnes(vue.salle[n])
  const annonce =
    revele && !anime
      ? `${plusEmetteur(duel).titre} émet ${formaterMultiple(rapport(duel))} fois plus ${queDevant(moinsEmetteur(duel).titre)}.` +
        (part === null ? '' : ` ${pourcent(part)} de bonnes réponses dans la salle.`)
      : ''

  return (
    <div className="an-scene" style={{ '--allumage': `${allumageMs}ms` } as CSSProperties}>
      <main className="an-plateau">
        {/* Toujours là, vide avant la révélation : un lecteur d'écran n'annonce que ce qui change dedans. */}
        <p className="visuellement-cache" role="status">
          {annonce}
        </p>
        {haut}
        {plateau}
        <div className="an-pied">
          {detail}
          {bouton}
        </div>
      </main>
      {colonne}
    </div>
  )
}

// --- Classement final ---

function Final({ vue, duels, bouton, anime, enDirect }: PropsCommunes) {
  const rates = duelsRatesDeLaSalle(vue.salle)
  const conseil = CONSEILS.find((c) => c.id === vue.conseil)
  const reponses = vue.salle.reduce((total, s) => total + s.reponses, 0)
  const bonnes = vue.salle.reduce((total, s) => total + s.bonnes, 0)
  return (
    <main className={`an-final${anime ? ' an-final--podium' : enDirect ? ' an-final--suite' : ''}`}>
      <div className="an-final__tete">
        <Logo lien />
        <h1>{vue.classement ? 'Classement final' : reponses > 0 ? 'Les résultats de la salle' : 'Les 10 duels sont joués !'}</h1>
      </div>
      {vue.classement ? (
        <ClassementFinal lignes={vue.classement} devoile={anime} />
      ) : (
        reponses > 0 && (
          <p className="an-final__salle">
            <strong>{pourcent(enPourcent(bonnes / reponses))}</strong> de bonnes réponses dans la salle
          </p>
        )
      )}
      {/* Le podium d’abord, seul ; le reste ensuite. */}
      {!anime && (
        <div className="an-final__bas">
          {/* En discussion collective (aucune réponse), ni tableau des Duels ratés, ni « bravo ». */}
          {reponses === 0 ? null : rates.length > 0 ? (
            <section className="an-final__rates">
              <h2>Les duels qui ont le plus trompé la salle</h2>
              <table className="an-rates">
                <thead>
                  <tr>
                    <th scope="col">Duel</th>
                    <th scope="col">Qui émet le plus</th>
                    <th scope="col">Réponses fausses</th>
                  </tr>
                </thead>
                <tbody>
                  {rates.map(({ duel: i, fausses }) => {
                    const d = duels[i]
                    const plus = plusEmetteur(d)
                    const moins = moinsEmetteur(d)
                    return (
                      <tr key={i}>
                        <td className="an-rates__numero">{i + 1}</td>
                        <td className="an-rates__equivalence">
                          <span aria-hidden="true">
                            1 <Icone id={plus.id} /> = {formaterMultiple(rapport(d))} <Icone id={moins.id} />
                          </span>
                          <span className="visuellement-cache">
                            {plus.titre} émet {formaterMultiple(rapport(d))} fois plus {queDevant(moins.titre)}
                          </span>
                        </td>
                        <td className="an-rates__part">{pourcent(fausses)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </section>
          ) : (
            <section className="an-final__rates">
              <h2>Aucun duel n'a trompé la salle : bravo !</h2>
            </section>
          )}
          {conseil && <Conseil conseil={conseilAffiche(conseil, VALEURS)} />}
        </div>
      )}
      {/* L'invitation à revenir : les téléphones l'affichent aussi, avec le lien. */}
      <div className="an-final__pied">
        {!anime && (
          <p className="an-final__invitation">
            <span aria-hidden="true">📱 </span>
            <strong>Le Duel du jour</strong> t'attend sur ton téléphone, un nouveau chaque jour sur <strong>duelcarbone.fr</strong>
          </p>
        )}
        <div className="an-pied">{bouton}</div>
      </div>
    </main>
  )
}
