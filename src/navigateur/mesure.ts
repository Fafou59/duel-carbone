/**
 * La mesure d'audience, avec GoatCounter : sans cookie, sans donnée personnelle, des chiffres agrégés.
 *
 * - On ne compte que sur l'adresse publique du jeu (duelcarbone.fr) : ni en local, ni depuis l'aperçu d'une branche
 *   (« <branche>-duel-carbone.fabien-lesage.workers.dev »). Ailleurs, le script n'est même pas chargé.
 * - Le jeu ne dépend jamais de la mesure : si GoatCounter est bloqué, lent ou en panne, rien ne se passe.
 * - GoatCounter compte des événements mais ne calcule pas de moyenne : la durée d'une Partie est envoyée sous
 *   forme de tranche, avec son mode (voir docs/prd-v1-duel.md, « Événements de mesure d'audience »).
 * - L'arrivée par le QR code (?ref=qr-code-pc, #98) est comptée avec la visite, puis effacée de l'adresse ; de même
 *   l'arrivée depuis la fin d'une Séance du Mode animation (?ref=seance, sur « Jouer le Duel du jour »),
 *   l'ouverture depuis le Rappel du matin (?ref=notification, l'adresse que la notification ouvre, ADR 0008), et
 *   l'arrivée par le partage d'une Survie (?ref=survie, le lien de son texte).
 * - Cette provenance est aussi gardée en mémoire de la page, le temps de la visite (jamais sur l'appareil) : chaque
 *   Partie terminée l'envoie en plus, `ref/<provenance>/partie_terminee/<mode>` (issue 215).
 */
import { useEffect, useRef } from 'react'
import { ADRESSE_DU_JEU } from '../domaine/partage.ts'

/** Le compteur du site sur GoatCounter. La CSP n'admet que lui et le script ci-dessous (public/_headers). */
export const COMPTEUR = 'https://fafou59.goatcounter.com/count'
/**
 * Le script de GoatCounter, dans une version figée : son contenu ne change jamais. L'empreinte est celle que
 * GoatCounter publie (goatcounter.com/help/countjs-versions) ; si le fichier reçu ne lui correspond pas, le navigateur
 * refuse de le lancer, et le jeu continue sans mesure.
 */
export const SCRIPT = 'https://gc.zgo.at/count.v5.js'
export const EMPREINTE_DU_SCRIPT = 'sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ'

/**
 * Les adresses où l'on compte : l'adresse publique du jeu (avec ou sans www), et son ancienne adresse chez
 * Cloudflare, qui sert toujours le jeu (premiers liens partagés, applications installées avant le #19).
 */
const ADRESSES_MESUREES = new Set([
  new URL(ADRESSE_DU_JEU).hostname,
  'www.duelcarbone.fr',
  'duel-carbone.fabien-lesage.workers.dev',
])

export type Mode = 'jour' | 'libre'
/** Une tranche de durée de 30 secondes : « 2m30-3m00 », ou « 10m00-et-plus » au-delà de 10 minutes. */
export type Tranche = `${number}m${number}-${number}m${number}` | `${number}m${number}-et-plus`
/** La série envoyée : le nombre de jours d'affilée en comptant le Duel du jour qu'on lance, ou « 30+ » au-delà. */
export type SerieMesuree = `${number}` | '30+'
export type Evenement =
  | `partie_lancee/${Mode}`
  | `partie_terminee/${Mode}`
  | `ref/${string}/partie_terminee/${Mode}`
  | `rejouer/${Mode}`
  | `duree_partie/${Mode}/${Tranche}`
  | `serie/${SerieMesuree}`
  | `joker/utilise/${number}`
  | 'joker/gagne'
  | 'partage'
  | 'partage/image'
  | `erreur/${Plantage}`
  | `installation/${'proposee' | 'guide' | 'acceptee' | 'refusee' | 'qr'}`
  | `notifications/${'proposees' | 'acceptees' | 'refusees' | 'bloquees'}`
  | 'conseil/lien'
  | `seance/${'creee' | 'rejointe'}`
  | `seance/terminee/${number}`
  | `compte/${'formulaire' | 'code-demande' | 'cree' | 'connecte' | 'deconnecte' | 'plafond' | 'supprime' | 'adresse-changee' | 'telecharge' | 'invitation/vue' | 'invitation/acceptee' | 'invitation/ecartee'}`
  | 'survie/lancee'
  | 'carnet/ouvert'
  | `survie/terminee/${ScoreDeSurvieMesure}`

/** Le score d'une Survie tel qu'il est envoyé : exact jusqu'à 49 Duels, puis « 50+ » (PRD docs/prd-survie.md). */
export type ScoreDeSurvieMesure = `${number}` | '50+'

/** Les plantages comptés : une erreur de script, ou une promesse rejetée que personne n'a rattrapée. */
export type Plantage = 'script' | 'promesse'

/** Le strict nécessaire de GoatCounter : sa fonction count(), qu'il ajoute à la page une fois chargé. */
type GoatCounter = { count: (vars?: { path: string; title?: string; event?: boolean }) => void }

declare global {
  interface Window {
    goatcounter?: GoatCounter
  }
}

/** Le navigateur, passé en paramètre (comme dans partager.ts) pour que les tests puissent le simuler. */
export type Environnement = {
  /** Le nom de domaine de la page (location.hostname). */
  hote: string
  /** GoatCounter, s'il a pu se charger. */
  goatcounter?: GoatCounter
}

export function estAdresseMesuree(hote: string): boolean {
  return ADRESSES_MESUREES.has(hote)
}

/** La largeur d'une tranche de durée, et la durée au-delà de laquelle on ne détaille plus (en secondes). */
const PAS = 30
const MAXIMUM = 10 * 60

/** « 150 » secondes → « 2m30 » : des minutes et des secondes, sur deux chiffres pour les secondes. */
const minutesSecondes = (secondes: number) => `${Math.floor(secondes / 60)}m${String(secondes % 60).padStart(2, '0')}`

/**
 * La tranche de durée d'une Partie (en millisecondes), par pas de 30 secondes jusqu'à 10 minutes :
 * « 0m00-0m30 », « 0m30-1m00 »… « 9m30-10m00 », puis « 10m00-et-plus ».
 */
export function trancheDeDuree(duree: number): Tranche {
  const secondes = Math.max(0, Math.floor(duree / 1000))
  if (secondes >= MAXIMUM) return `${minutesSecondes(MAXIMUM)}-et-plus` as Tranche
  const debut = Math.floor(secondes / PAS) * PAS
  return `${minutesSecondes(debut)}-${minutesSecondes(debut + PAS)}` as Tranche
}

/** Au-delà de cette série, on ne détaille plus : l'horizon du point J+30, et une liste qui ne s'allonge pas sans fin. */
const SERIE_MAXIMUM = 30

/**
 * La série au lancement du Duel du jour, en comptant ce Duel-là : « 1 » pour un premier jour (ou un retour après un
 * jour manqué), « 2 » pour un retour le lendemain… jusqu'à « 30+ ». Envoyée exacte, pour pouvoir la regrouper
 * comme on veut au moment de l'analyse. C'est le taux de retour.
 */
export function serieMesuree(jours: number): SerieMesuree {
  if (jours >= SERIE_MAXIMUM) return `${SERIE_MAXIMUM}+`
  return `${Math.max(1, Math.floor(jours))}`
}

/** Au-delà de 49 Duels d'affilée, on ne détaille plus : une poignée de Survies, et une liste qui ne s'allonge pas. */
const SCORE_DE_SURVIE_MAXIMUM = 50

/**
 * Le score d'une Survie à sa fin, pour `survie/terminee/<score>` : « 0 » à « 49 », puis « 50+ ». Le Palier atteint
 * s'en déduit ; la part des Survies qui dépassent chaque Duel sert au recalage de la courbe (PRD, section 4).
 */
export function scoreDeSurvieMesure(score: number): ScoreDeSurvieMesure {
  if (score >= SCORE_DE_SURVIE_MAXIMUM) return `${SCORE_DE_SURVIE_MAXIMUM}+`
  return `${Math.max(0, Math.floor(score))}`
}

/** Envoie un événement à GoatCounter, sur l'adresse publique seulement. Ne lève jamais d'erreur. */
export function mesurer(evenement: Evenement, env: Environnement = environnementReel()): void {
  if (!estAdresseMesuree(env.hote)) return
  try {
    env.goatcounter?.count({ path: evenement, title: evenement, event: true })
  } catch {
    // La mesure est secondaire : une panne de GoatCounter ne doit pas gêner le joueur.
  }
}

/**
 * Charge le script de GoatCounter, sur l'adresse publique seulement.
 * Chargé par le code (et non écrit dans index.html) : en local et sur les aperçus, aucune demande ne part.
 *
 * GoatCounter ne compte pas la visite tout seul (no_onload) : le jeu la compte une fois le script chargé, puis
 * efface la provenance de l'adresse (compterLaVisite). Si le script est bloqué, l'adresse est nettoyée quand même.
 */
export function chargerMesure(hote: string = window.location.hostname): void {
  retenirProvenance()
  if (!estAdresseMesuree(hote)) {
    effacerProvenance()
    return
  }
  const script = document.createElement('script')
  script.dataset.goatcounter = COMPTEUR
  script.dataset.goatcounterSettings = JSON.stringify({ no_onload: true })
  script.async = true
  // L'empreinte d'un fichier d'un autre site n'est vérifiée que si on le demande sans cookie (« anonymous »).
  script.crossOrigin = 'anonymous'
  script.setAttribute('integrity', EMPREINTE_DU_SCRIPT)
  script.src = SCRIPT
  script.addEventListener('load', () => compterLaVisite())
  script.addEventListener('error', () => effacerProvenance())
  document.head.append(script)
}

/**
 * Le paramètre de provenance de l'adresse : le QR code mène à « https://duelcarbone.fr/?ref=qr-code-pc » (#98).
 * GoatCounter le lit au moment de compter la visite et range ces arrivées sous la provenance « qr-code-pc ».
 */
export const PROVENANCE = 'ref'

/** Une provenance libre (un QR code, un lien envoyé à quelqu'un) : de quoi en créer une sans changer le jeu. */
const PROVENANCE_SURE = /^[a-z0-9_-]{1,40}$/
/** Ce qu'on envoie à la place d'une provenance mal formée ou trop longue : rien d'autre n'entre dans la mesure. */
const PROVENANCE_AUTRE = 'autre'

/**
 * La provenance telle qu'envoyée à la fin d'une Partie : en minuscules, et seulement des lettres sans accent, des
 * chiffres, « - » et « _ », 40 caractères au plus. Sinon « autre » : un lien bricolé ne peut rien glisser d'autre dans
 * la mesure. null s'il n'y a pas de provenance.
 */
export function provenanceSure(brute: string | null): string | null {
  const valeur = brute?.trim().toLowerCase()
  if (!valeur) return null
  return PROVENANCE_SURE.test(valeur) ? valeur : PROVENANCE_AUTRE
}

/** La provenance de l'arrivée, gardée en mémoire de la page : elle s'oublie avec l'onglet ou au rechargement. */
let provenanceDeLaVisite: string | null = null

/**
 * Retient la provenance de l'adresse d'arrivée (« ?ref=… »), avant qu'elle ne soit effacée de la barre d'adresse.
 * Une arrivée sans provenance n'en a pas : rien de plus n'est envoyé à la fin de ses Parties.
 */
export function retenirProvenance(adresse: string = window.location.href): void {
  provenanceDeLaVisite = provenanceSure(new URL(adresse).searchParams.get(PROVENANCE))
}

/**
 * Le joueur vient-il de toucher la notification du Rappel du matin (« /?ref=notification », ADR 0008) ? Le jeu s'ouvre
 * alors toujours sur l'accueil, où l'attend le Duel du jour annoncé, et non dans la Partie quittée la veille.
 */
export const arriveParLeRappel = (): boolean => provenanceDeLaVisite === 'notification'

/** La page, pour savoir si elle est visible (passée en paramètre pour que les tests puissent la simuler). */
type Page = {
  visibilityState: DocumentVisibilityState
  addEventListener: (type: 'visibilitychange', ecouteur: () => void) => void
  removeEventListener: (type: 'visibilitychange', ecouteur: () => void) => void
}

/**
 * Compte la visite de la page, puis efface sa provenance de l'adresse. Comme GoatCounter le ferait tout seul,
 * on attend que la page soit visible : un navigateur peut préparer une page en arrière-plan sans qu'on l'ouvre.
 */
export function compterLaVisite(page: Page = document, env: () => Environnement = environnementReel): void {
  const compter = () => {
    try {
      env().goatcounter?.count()
    } catch {
      // La mesure est secondaire : une panne de GoatCounter ne doit pas gêner le joueur.
    }
    effacerProvenance()
  }
  if (page.visibilityState === 'visible') return compter()
  const quandVisible = () => {
    if (page.visibilityState !== 'visible') return
    page.removeEventListener('visibilitychange', quandVisible)
    compter()
  }
  page.addEventListener('visibilitychange', quandVisible)
}

/**
 * Efface « ?ref=… » de la barre d'adresse, sans recharger la page ni ajouter d'étape à l'historique : un favori,
 * un copier-coller ou l'écran d'accueil reprennent l'adresse propre, et le retour suivant ne compte plus comme
 * une arrivée par le QR code. Le reste de l'adresse (la page demandée, après #) ne bouge pas.
 */
export function effacerProvenance(): void {
  const adresse = new URL(window.location.href)
  if (!adresse.searchParams.has(PROVENANCE)) return
  adresse.searchParams.delete(PROVENANCE)
  window.history.replaceState(window.history.state, '', `${adresse.pathname}${adresse.search}${adresse.hash}`)
}

/**
 * Compte les plantages du jeu : seulement leur type, jamais leur message ni leur fichier (qui pourraient contenir
 * autre chose), et une seule fois par type et par visite, pour qu'une erreur en boucle ne noie pas les chiffres.
 * Le but : voir qu'un téléphone ou un navigateur pose problème avant qu'un joueur ne prenne la peine d'écrire.
 */
export function ecouterLesPlantages(
  page: Pick<EventTarget, 'addEventListener'> = window,
  env: () => Environnement = environnementReel,
): void {
  plantagesComptes.clear()
  page.addEventListener('error', () => compterPlantage('script', env()))
  page.addEventListener('unhandledrejection', () => compterPlantage('promesse', env()))
}

/** Les types de plantage déjà comptés pendant cette visite. */
const plantagesComptes = new Set<Plantage>()

/**
 * Compte un plantage. Appelé aussi par le jeu quand il rattrape lui-même une erreur pour afficher un message (la
 * barrière d'erreur, le calendrier qui n'arrive pas) : le navigateur ne la signale alors plus, et elle manquerait.
 */
export function compterPlantage(plantage: Plantage, env: Environnement = environnementReel()): void {
  if (plantagesComptes.has(plantage)) return
  plantagesComptes.add(plantage)
  mesurer(`erreur/${plantage}`, env)
}

function environnementReel(): Environnement {
  return { hote: window.location.hostname, goatcounter: window.goatcounter }
}

/**
 * Les événements d'une Partie : lancée (à l'affichage du premier Duel), terminée (dès la dixième réponse, quand elle
 * s'enregistre, issue 223), et sa durée, à l'écran de fin (`duree_partie/<mode>/<tranche>`, issue 215). Un joueur qui
 * ferme le jeu avant l'écran de fin a donc une Partie terminée, sans durée. Une visite arrivée par un lien marqué (« ?ref=… ») envoie aussi, à
 * chaque Partie terminée, `ref/<provenance>/partie_terminee/<mode>`.
 * Au lancement du Duel du jour, aussi la série en cours (`serie` : les jours d'affilée en comptant
 * celui-ci), pour mesurer le retour des joueurs ; et, si des Jokers viennent de protéger la série, le nombre de
 * jours protégés (`jokersUtilises`, de 1 à 3). Un seul `joker/utilise/<n>` par lancement, quel que soit n : le taux
 * de retour du PRD, (`partie_lancee/jour` − `serie/1` − `joker/utilise/*`) / `partie_lancee/jour`, retire ainsi
 * chaque retour sauvé par un Joker une fois et une seule.
 *
 * - Une Partie reprise (interrompue, puis rouverte) a déjà été comptée au lancement : on ne compte que sa fin,
 *   sans sa durée, qui ne serait que celle de la fin de Partie. Sa série non plus n'est pas recomptée.
 * - Une Partie déjà terminée qu'on revoit n'envoie rien.
 */
export function useMesureDePartie({
  mode,
  reprise,
  terminee,
  ecranDeFin,
  serie = 1,
  jokersUtilises = 0,
}: {
  mode: Mode
  reprise: boolean
  /** Les dix réponses sont données. */
  terminee: boolean
  /** L'écran de fin est affiché. */
  ecranDeFin: boolean
  serie?: number
  jokersUtilises?: number
}) {
  // Ce qu'on savait au premier affichage : une Partie déjà finie (qu'on revoit) n'envoie rien.
  const dejaTerminee = useRef(terminee)
  const debut = useRef<number | null>(null)
  const comptee = useRef(false)
  const dureeComptee = useRef(false)

  useEffect(() => {
    // La référence évite de compter deux fois (React rejoue les effets une fois de plus en développement).
    if (reprise || debut.current !== null) return
    debut.current = Date.now()
    mesurer(`partie_lancee/${mode}`)
    if (mode !== 'jour') return
    mesurer(`serie/${serieMesuree(serie)}`)
    if (jokersUtilises > 0) mesurer(`joker/utilise/${jokersUtilises}`)
  }, [mode, reprise, serie, jokersUtilises])

  useEffect(() => {
    if (!terminee || dejaTerminee.current || comptee.current) return
    comptee.current = true
    mesurer(`partie_terminee/${mode}`)
    if (provenanceDeLaVisite) mesurer(`ref/${provenanceDeLaVisite}/partie_terminee/${mode}`)
  }, [mode, terminee])

  useEffect(() => {
    if (!ecranDeFin || debut.current === null || dureeComptee.current) return
    dureeComptee.current = true
    mesurer(`duree_partie/${mode}/${trancheDeDuree(Date.now() - debut.current)}`)
  }, [mode, ecranDeFin])
}
