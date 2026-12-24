import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { CONSEILS } from './donnees/conseils.ts'
import { DUELS_THEMATIQUES } from './donnees/duels-thematiques.ts'
import { CALIBRAGE, chargerCalendrier, GESTES_CALCULES, INSTANTANE } from './donnees/index.ts'
import { BarriereDErreur } from './composants/BarriereDErreur.tsx'
import { Tutoriel } from './composants/Tutoriel.tsx'
import { Frise } from './composants/Vitrine.tsx'
import { codesDuCalendrier, duelsDepuisCodes, pairesDesDerniersJours, partieDuJour, type Calendrier } from './domaine/calendrier.ts'
import { choisirConseil, conseilAffiche, valeursDe } from './domaine/conseils.ts'
import { estBonChoix } from './domaine/duel.ts'
import { cleDePaire, genererPartie } from './domaine/generateur.ts'
import { decalerJour, jourDeParis, numeroDuJour, peutSeFinir, secondesAvantMinuitAParis } from './domaine/jour.ts'
import { NOMBRE_DE_DUELS, type DuelDePartie } from './domaine/partie.ts'
import { rangDuJour, scoreDesChoix, type Effectifs } from './domaine/rang-du-jour.ts'
import type { LigneRecapitulatif } from './domaine/recapitulatif.ts'
import { cleDuDuel, tauxDErreur, type ComptesDesPaires } from './domaine/taux-d-erreur.ts'
import { codeDuDuel, duelsDeSurvieDepuisCodes, envoiDeSurvie, tirerDuelDeSurvie, type DuelDeSurvie } from './domaine/survie.ts'
import { doitForcerUnDuelThematique } from './domaine/thematiques.ts'
import { Accueil, type Situation } from './ecrans/Accueil.tsx'
import { EcranPartie } from './ecrans/EcranPartie.tsx'
import { EcranClasse } from './ecrans/EcranClasse.tsx'
import { EcranGroupe } from './ecrans/EcranGroupe.tsx'
import { EcranEnSavoirPlus } from './ecrans/EcranEnSavoirPlus.tsx'
import { EcranIntrouvable } from './ecrans/EcranIntrouvable.tsx'
import { EcranMentionsLegales } from './ecrans/EcranMentionsLegales.tsx'
import { EcranChoixSeance } from './ecrans/EcranChoixSeance.tsx'
import { EcranSurvie } from './ecrans/survie/EcranSurvie.tsx'
import { ADRESSES, CHANGEMENT_D_ADRESSE, pageActuelle, useLiensSansRechargement, usePage } from './navigateur/adresse.ts'
import { creerMemoire, type FinDuJour, type Memoire } from './navigateur/memoire.ts'
import { arriveParLeRappel, compterPlantage, mesurer, scoreDeSurvieMesure } from './navigateur/mesure.ts'
import { demanderMemoireDurable } from './navigateur/memoire-durable.ts'
import { ecranALaDemande } from './navigateur/ecran-a-la-demande.ts'
import { appliquerNouvelleVersion, useNouvelleVersion } from './navigateur/mise-a-jour.ts'
import { rechargerSiPossible } from './navigateur/rechargement.ts'
import { serveurDuRang, type ServeurDuRang } from './navigateur/rang-du-jour.ts'
import { serveurDuCompte, type EtatDuCompte, type ServeurDuCompte } from './navigateur/compte.ts'
import { creerSynchronisation } from './navigateur/synchronisation.ts'
import { ContexteDuCompte } from './navigateur/invitation-compte.ts'
import { EntreeDuCompte } from './composants/EntreeDuCompte.tsx'

import { IMPACT_CO2_DOC } from './liens.ts'
import {
  TITRE_ACCUEIL,
  TITRE_CARNET,
  TITRE_CHOIX_SEANCE,
  TITRE_CLASSE,
  TITRE_COMPTE,
  TITRE_EN_SAVOIR_PLUS,
  TITRE_GROUPE,
  TITRE_INTROUVABLE,
  TITRE_MENTIONS_LEGALES,
} from './referencement.ts'

// « Retrouver ma progression » (#compte, ADR 0009) : chargée à part, seulement quand on l'ouvre. Un joueur qui ne se
// sert pas du Compte ne télécharge jamais son code.
const EcranCompte = ecranALaDemande(() => import('./ecrans/compte/EcranCompte.tsx').then((m) => m.EcranCompte))

// Le Carnet des Gestes (#carnet, issue 208) : chargé à part, de la même façon.
const EcranCarnet = ecranALaDemande(() => import('./ecrans/carnet/EcranCarnet.tsx').then((m) => m.EcranCarnet))

type Props = {
  /** La mémoire locale (remplaçable dans les tests) : par défaut, le localStorage du navigateur. */
  memoire?: Memoire
  /** Le jour (AAAA-MM-JJ), remplaçable dans les tests : par défaut, celui qu'il est à Paris. */
  aujourdhui?: string
  /** Le serveur du Rang du jour (remplaçable dans les tests) : par défaut, /api/rang-du-jour. */
  serveur?: ServeurDuRang
  /** Le serveur du Compte (remplaçable dans les tests) : par défaut, /api/compte. */
  compte?: ServeurDuCompte
}

/** Les valeurs de l'Instantané d'où sont calculés les chiffres des Conseils. */
const VALEURS = valeursDe(INSTANTANE)

/**
 * Ce qui est affiché à la place de l'accueil : une Partie libre, la Partie du jour ou une Survie. Pour la Partie du
 * jour, `serie` est la série en la comptant, et `jokersUtilises` le nombre de jours manqués que des Jokers protègent :
 * tous deux figés au lancement (mesure d'audience). `reprise` : elle avait déjà commencé, son lancement est déjà compté.
 * `reponses` : celles déjà données, avant qu'on la reprenne. Pour la Survie, ses Duels déjà tirés, ses réponses déjà données
 * (une Survie reprise) et le record d'avant elle.
 */
type Partie =
  | { mode: 'libre'; duels: DuelDePartie[]; reponses: string[]; reprise: boolean }
  | { mode: 'jour'; jour: string; duels: DuelDePartie[]; reponses: string[]; reprise: boolean; serie: number; jokersUtilises: number }
  | { mode: 'survie'; duels: DuelDeSurvie[]; reponses: string[]; record: number | null }

/** Des Duels tels que la mémoire les garde (« idA>idB »). */
const codesDes = (duels: DuelDePartie[]) => duels.map((duel) => `${duel.a.id}>${duel.b.id}`)

/** Le Duel du jour de ce jour-là peut-il encore se finir ? (Dans les tests, un jour fourni n'a pas d'heure.) */
const encoreJouable = (jour: string, jourFourni?: string) => (jourFourni ? jour === jourFourni : peutSeFinir(jour, new Date()))

/**
 * La Partie que le joueur avait à l'écran la dernière fois, s'il ne l'a ni finie ni quittée (issue 223) : son téléphone
 * a pu fermer la page en arrière-plan sans qu'il le sache, et il doit la retrouver où il en était. Un Duel du jour se
 * rouvre jusqu'à 1 h du matin le lendemain ; un Entraînement ou une Survie, sans limite. null : l'accueil, comme pour
 * qui vient de toucher le Rappel du matin, ou si un Geste a quitté le catalogue depuis.
 */
function partieARouvrir(memoire: Memoire, jourFourni?: string): Partie | null {
  const aLEcran = memoire.partieALEcran()
  if (!aLEcran || arriveParLeRappel()) return null
  try {
    if (aLEcran.mode === 'libre') {
      const { duels, reponses } = aLEcran
      if (duels.length !== NOMBRE_DE_DUELS || reponses.length === duels.length) return null
      return { mode: 'libre', duels: duelsDepuisCodes(duels, GESTES_CALCULES, DUELS_THEMATIQUES), reponses, reprise: true }
    }
    if (aLEcran.mode === 'survie') {
      const survie = memoire.survieEnCours()
      if (!survie) return null
      const duels = duelsDeSurvieDepuisCodes(survie.duels, GESTES_CALCULES, DUELS_THEMATIQUES)
      return { mode: 'survie', duels, reponses: survie.reponses, record: memoire.recordSurvie() }
    }
    const duJour = memoire.dernierePartieDuJour()
    if (!duJour?.duels || duJour.score !== null || duJour.reponses.length >= NOMBRE_DE_DUELS) return null
    if (!encoreJouable(duJour.jour, jourFourni)) return null
    const duels = duelsDepuisCodes(duJour.duels, GESTES_CALCULES, DUELS_THEMATIQUES)
    // La série et les Jokers ne servent qu'à compter le lancement, qui l'a déjà été.
    return { mode: 'jour', jour: duJour.jour, duels, reponses: duJour.reponses, reprise: true, serie: 1, jokersUtilises: 0 }
  } catch {
    return null
  }
}

/**
 * Une Partie du jour passée qui a ses dix réponses, mais pas de score, était terminée : on l'enregistre au lancement,
 * pour son jour à elle (issue 223), sans Rang du jour. Avant toute synchronisation : si un autre appareil du Compte a
 * dépensé un Joker pour ce jour-là, la fusion le rend (domaine/progression.ts). Rend le Joker gagné, s'il y en a un, ou
 * null s'il n'y avait rien à enregistrer.
 */
function enregistrerLaPartiePassee(memoire: Memoire, jourFourni?: string): FinDuJour | null {
  const passee = memoire.dernierePartieDuJour()
  if (!passee?.duels || passee.score !== null || passee.jour >= (jourFourni ?? jourDeParis(new Date()))) return null
  try {
    const score = scoreDesChoix(duelsDepuisCodes(passee.duels, GESTES_CALCULES, DUELS_THEMATIQUES), passee.reponses)
    return score === null ? null : memoire.terminerPartieDuJour(passee.jour, score)
  } catch {
    // Un Geste retiré du catalogue depuis : son score ne se calcule plus.
    return null
  }
}

/**
 * L'entrée de l'historique ajoutée au lancement d'une Partie : le bouton « Retour » du téléphone ramène alors à
 * l'accueil, au lieu de quitter le jeu. Elle porte cette marque dans `history.state` (l'adresse, elle, ne change pas).
 */
const ENTREE_DE_PARTIE = 'duelCarbonePartie'
const surLEntreeDePartie = () => (window.history.state as Record<string, unknown> | null)?.[ENTREE_DE_PARTIE] === true

export default function App({ memoire: memoireFournie, aujourdhui: jourFourni, serveur: serveurFourni, compte: compteFourni }: Props) {
  // useState(() => …) : la mémoire est créée une seule fois, au premier affichage.
  const [memoire] = useState(() => memoireFournie ?? creerMemoire())
  const [serveur] = useState(() => serveurFourni ?? serveurDuRang())
  const [serveurCompte] = useState(() => compteFourni ?? serveurDuCompte())
  // Le Compte : null tant que le serveur n'a pas dit qu'il est ouvert (et pour toujours s'il est fermé, ou hors
  // ligne). L'en-tête n'affiche « Retrouver ma progression » qu'une fois la réponse arrivée : jamais de fenêtre.
  const [compte, setCompte] = useState<EtatDuCompte | null>(null)
  const [synchronisation] = useState(() => creerSynchronisation(serveurCompte, memoire))
  // Les derniers Effectifs reçus du serveur du Rang du jour, et le jour auquel ils se rapportent.
  // `score` : présent quand ils répondent à l'envoi du score (le joueur y est donc compté, même sans mémoire locale).
  const [effectifs, setEffectifs] = useState<{ jour: string; effectifs: Effectifs; score?: number } | null>(null)
  // Avant tout le reste : la Partie du jour passée, terminée mais pas encore enregistrée (null : il n'y en a pas).
  const [rattrapee] = useState(() => enregistrerLaPartiePassee(memoire, jourFourni))
  // null : on est sur l'accueil ; sinon, la Partie en cours. À l'ouverture du jeu, celle que le joueur avait à l'écran.
  const [partie, setPartie] = useState<Partie | null>(() => partieARouvrir(memoire, jourFourni))
  // Numéro de Partie : change à chaque nouvelle Partie, pour repartir d'un écran neuf.
  const [numero, setNumero] = useState(0)
  // Les comptes des paires de la Partie en cours (Taux d'erreur, ADR 0006), et le numéro de cette Partie.
  const [comptes, setComptes] = useState<{ numero: number; paires: ComptesDesPaires } | null>(null)
  // Le numéro de la dernière Partie terminée (dixième réponse, ou première erreur d'une Survie) : elle est enregistrée,
  // même si le joueur lit encore le dernier verdict (issue 223).
  const [partieTerminee, setPartieTerminee] = useState<number | null>(null)
  // Le numéro de la dernière Partie dont l'écran de fin est affiché (« Voir mon score »).
  const [ecranDeFin, setEcranDeFin] = useState<number | null>(null)
  // Le Joker du palier, à la première fin du Duel du jour (gagné, ou rien car déjà au maximum), et le numéro de cette
  // Partie : on ne l'annonce qu'une fois, pas quand le joueur revoit son Récapitulatif.
  const [jokerDeFin, setJokerDeFin] = useState<{ numero: number; palier: 'gagne' | 'maximum'; expliquer: boolean } | null>(
    null,
  )
  // Le record actuel de la Partie libre (affiché sur l'accueil), et celui d'avant la Partie en cours.
  const [record, setRecord] = useState(() => memoire.meilleurScore())
  const [ancienRecord, setAncienRecord] = useState(() => memoire.meilleurScore())
  // Le record de Survie (affiché sur l'accueil), relu à la fin de chaque Survie.
  const [recordSurvie, setRecordSurvie] = useState(() => memoire.recordSurvie())
  // Le calendrier des Parties du jour, chargé à part (null tant qu'il arrive).
  const [calendrier, setCalendrier] = useState<Calendrier | null>(null)
  // Combien de fois il a été demandé sans arriver : au-delà de 0, l'accueil le dit et propose de réessayer.
  const [calendrierRate, setCalendrierRate] = useState(0)
  // Relu après chaque Partie du jour terminée, et quand la Progression du Compte arrive.
  const [, setActualisation] = useState(0)
  // Le Duel du jour était en cours ici, et la synchronisation a montré qu'il est terminé ailleurs : l'accueil le dit.
  const [termineAilleurs, setTermineAilleurs] = useState(false)
  // La page demandée par l'adresse : le jeu, En savoir plus (/en-savoir-plus), Mentions légales (/mentions-legales)…
  const page = usePage()
  useLiensSansRechargement()
  // Une page à lire, par-dessus le jeu (qui reste en place, caché).
  const enLecture = page === 'enSavoirPlus' || page === 'mentionsLegales' || page === 'classe' || page === 'groupe'
  // Une page hors du jeu (à lire, ou le choix entre animer et rejoindre une Séance) : le jeu reste en place, caché.
  const horsDuJeu = enLecture || page === 'seance' || page === 'compte' || page === 'carnet' || page === 'introuvable'
  // « Comment ça marche ? » : le tutoriel, ouvert par-dessus l'écran en cours.
  const [tutoriel, setTutoriel] = useState(false)

  // Le jour, lu au démarrage, à chaque retour sur l'onglet et à minuit (heure de Paris) : passé minuit,
  // l'accueil propose le nouveau Duel du jour sans avoir à recharger la page.
  const [jourCourant, setJourCourant] = useState(() => jourDeParis(new Date()))
  useEffect(() => {
    const relire = () => {
      if (document.visibilityState !== 'visible') return
      setJourCourant(jourDeParis(new Date()))
      // De retour sur l'onglet un autre jour (resté ouvert depuis la veille, ou la semaine dernière) : un Duel du jour
      // commencé avant minuit se finit jusqu'à 1 h du matin, et compte pour son jour (issue 223). Passé cette heure, on
      // revient à l'accueil, qui propose le nouveau. Seulement au retour : un joueur resté à l'écran n'est jamais coupé.
      setPartie((affichee) => (affichee?.mode === 'jour' && !encoreJouable(affichee.jour, jourFourni) ? null : affichee))
    }
    document.addEventListener('visibilitychange', relire)
    // Une seconde après minuit, par prudence (une minuterie peut partir un peu en avance) ; et si elle part quand même
    // trop tôt, elle se relance, pour ne pas garder le jour de la veille.
    let aMinuit: ReturnType<typeof setTimeout>
    const attendreMinuit = () => {
      aMinuit = setTimeout(
        () => {
          setJourCourant(jourDeParis(new Date()))
          attendreMinuit()
        },
        (secondesAvantMinuitAParis(new Date()) + 1) * 1000,
      )
    }
    attendreMinuit()
    return () => {
      document.removeEventListener('visibilitychange', relire)
      clearTimeout(aMinuit)
    }
  }, [jourCourant, jourFourni])

  // La Partie à l'écran, retenue pour y revenir si le jeu est fermé avant sa fin, et oubliée dès qu'elle est terminée
  // ou que le joueur revient à l'accueil. Les réponses de l'Entraînement s'y ajoutent au fil du jeu.
  const terminee = partieTerminee === numero
  useEffect(() => {
    if (!partie || terminee) memoire.noterPartieALEcran(null)
    else if (partie.mode === 'libre') {
      memoire.noterPartieALEcran({ mode: 'libre', duels: codesDes(partie.duels), reponses: partie.reponses })
    } else memoire.noterPartieALEcran({ mode: partie.mode })
  }, [memoire, partie, terminee])

  // Une Partie passée enregistrée à l'instant se compte maintenant, une seule fois (mesure d'audience).
  const rattrapageCompte = useRef(false)
  useEffect(() => {
    if (!rattrapee || rattrapageCompte.current) return
    rattrapageCompte.current = true
    mesurer('partie_terminee/jour')
    if (rattrapee.joker === 'gagne') mesurer('joker/gagne')
  }, [rattrapee])

  // --- La synchronisation de la Progression (joueur connecté à son Compte, ADR 0009) ---
  // Au lancement du jeu, au retour sur l'onglet ou du réseau, au lancement du Duel du jour et à la fin de chaque Partie.
  // Toujours en arrière-plan : le jeu n'attend jamais la réponse, et un échange raté repart la fois suivante.

  // Ce qui est affiché au moment où une réponse arrive (elle peut arriver bien après le départ de l'échange).
  const affiche = useRef({ compte, partie, finie: terminee })
  useEffect(() => {
    affiche.current = { compte, partie, finie: terminee }
  })

  /** La Progression de l'appareil vient de changer sans que le joueur ait joué : on relit tout ce qui en dépend. */
  const relireLaProgression = useCallback(() => {
    setRecord(memoire.meilleurScore())
    setRecordSurvie(memoire.recordSurvie())
    setActualisation((n) => n + 1)
    // Le Duel du jour en cours ici vient d'être trouvé terminé sur un autre appareil : il ne se rejoue pas.
    const { partie: enCours, finie } = affiche.current
    if (enCours?.mode === 'jour' && !finie && memoire.partieDuJour(enCours.jour)?.score != null) {
      setPartie(null)
      setTermineAilleurs(true)
      window.scrollTo(0, 0)
    }
  }, [memoire])

  const synchroniser = useCallback(
    async (etat: EtatDuCompte | null = affiche.current.compte) => {
      // Sans nouvelle du serveur (hors ligne au lancement), un appareil déjà relié à un Compte essaie quand même.
      if (!(etat ? etat.connecte : memoire.repereDuCompte() !== null)) return
      const resultat = await synchronisation.synchroniser()
      // Déconnecté depuis un autre appareil : l'en-tête propose de nouveau « Retrouver ma progression ».
      if (resultat === 'deconnecte') setCompte((c) => c && { connecte: false, cleDeSite: c.cleDeSite })
      else if (resultat !== null && resultat !== 'autre-compte') relireLaProgression()
    },
    [memoire, synchronisation, relireLaProgression],
  )

  useEffect(() => {
    let actif = true
    const demanderLEtat = () =>
      serveurCompte.etat().then((etat) => {
        if (!actif) return
        if (etat) setCompte(etat)
        void synchroniser(etat)
      })
    void demanderLEtat()
    // De retour sur l'onglet (ou dans le jeu installé, qui reste ouvert des jours) : le joueur a pu jouer ailleurs.
    const auRetour = () => {
      if (document.visibilityState !== 'visible') return
      // Lancé hors ligne, le jeu ne sait pas encore si cet appareil est toujours connecté : il le redemande d'abord.
      if (affiche.current.compte === null && memoire.repereDuCompte() !== null) void demanderLEtat()
      else void synchroniser()
    }
    document.addEventListener('visibilitychange', auRetour)
    // Le réseau revient (fin du mode avion, sortie du métro) : ce qui a été joué entre-temps part tout de suite.
    window.addEventListener('online', auRetour)
    return () => {
      actif = false
      document.removeEventListener('visibilitychange', auRetour)
      window.removeEventListener('online', auRetour)
    }
  }, [serveurCompte, memoire, synchroniser])

  const aujourdhui = jourFourni ?? jourCourant
  const numeroDuJourAffiche = numeroDuJour(aujourdhui)
  const duJour = memoire.partieDuJour(aujourdhui)
  const serie = memoire.serie(aujourdhui)
  const situation: Situation =
    duJour?.score != null ? 'aujourdhui' : duJour ? 'enCours' : serie.actuelle > 0 ? 'hier' : 'nouveau'
  const scoreHier = memoire.partieDuJour(decalerJour(aujourdhui, -1))?.score ?? undefined

  /**
   * Le Rang du jour du joueur pour ce jour-là, ou null (rien reçu du serveur, moins de 4 joueurs…).
   * Les Effectifs reçus à l'envoi du score le comptent déjà ; ceux qu'on relit aussi, si la mémoire dit que
   * l'envoi a réussi. Dans ces deux cas, on le retire de sa case pour ne le comparer qu'aux autres.
   */
  const rangDu = (jour: string) => {
    if (effectifs?.jour !== jour) return null
    const memorise = memoire.partieDuJour(jour)
    const score = effectifs.score ?? memorise?.score
    if (score == null) return null
    return rangDuJour({ effectifs: effectifs.effectifs, score, compte: effectifs.score !== undefined || memorise?.compteAuRang === true })
  }

  // Le Rang du jour se relit à chaque affichage (le chiffre bouge au fil de la journée) : sur l'accueil une fois le
  // Duel du jour joué, et quand le joueur revoit son Récapitulatif. Pas à la première fin : c'est l'envoi du score
  // qui rapporte alors les Effectifs (une lecture en même temps pourrait arriver avant que le joueur soit compté).
  const revoitLeDuelDuJour = partie?.mode === 'jour' && partie.reponses.length === NOMBRE_DE_DUELS
  const relireLeRang = (!partie && situation === 'aujourdhui') || revoitLeDuelDuJour
  useEffect(() => {
    if (!relireLeRang) return
    let actif = true
    serveur.lire(numeroDuJour(aujourdhui)).then((recus) => {
      if (actif && recus) setEffectifs({ jour: aujourdhui, effectifs: recus })
    })
    return () => {
      actif = false
    }
  }, [relireLeRang, numero, aujourdhui, serveur])

  /** Des comptes reçus du serveur pour la Partie n° `numeroDeLaPartie`, ajoutés à ceux déjà reçus pour elle. */
  const ajouterComptes = (numeroDeLaPartie: number, paires: ComptesDesPaires) =>
    setComptes((avant) => ({ numero: numeroDeLaPartie, paires: { ...(avant?.numero === numeroDeLaPartie ? avant.paires : {}), ...paires } }))

  // Le Taux d'erreur de chaque Duel se lit une fois, au lancement de la Partie (du jour, quand on la reprend ou la
  // revoit, ou libre) : les 10 paires partent au serveur, qui rend leurs comptes. C'est ce chiffre-là qu'affiche la
  // révélation. Une Survie lit ici ses derniers Duels (le premier, ou ceux d'une Survie reprise), puis chaque Duel
  // suivant dès qu'il est tiré (tirerDuelSuivant).
  useEffect(() => {
    if (!partie) return
    let actif = true
    const numeroDeLaPartie = numero
    serveur.lireTaux(partie.duels.slice(-NOMBRE_DE_DUELS).map(cleDuDuel)).then((paires) => {
      if (actif && paires) ajouterComptes(numeroDeLaPartie, paires)
    })
    return () => {
      actif = false
    }
  }, [partie, numero, serveur])

  /** Le Taux d'erreur d'un Duel de la Partie en cours, ou null (rien reçu du serveur, trop peu de réponses). */
  const tauxDe = (duel: DuelDePartie) => (comptes?.numero === numero ? tauxDErreur(comptes.paires[cleDuDuel(duel)]) : null)

  // Une nouvelle version du jeu est prête (application installée) : on l'applique en silence dès que le joueur
  // est sur l'accueil, jamais en pleine Partie ni pendant une lecture (tutoriel, En savoir plus, Mentions légales).
  const nouvelleVersion = useNouvelleVersion()
  useEffect(() => {
    if (nouvelleVersion && !partie && !tutoriel && page === 'jeu') appliquerNouvelleVersion()
  }, [nouvelleVersion, partie, tutoriel, page])

  /** Demande le calendrier. Vrai s'il est arrivé. */
  const demanderLeCalendrier = useCallback(
    () =>
      chargerCalendrier().then(
        (recu) => {
          setCalendrier(recu)
          return true
        },
        () => {
          compterPlantage('promesse')
          setCalendrierRate((n) => n + 1)
          return false
        },
      ),
    [],
  )
  useEffect(() => void demanderLeCalendrier(), [demanderLeCalendrier])

  // Il n'est pas arrivé : on le redemande dès que le réseau revient, ou que le joueur revient sur l'onglet.
  const calendrierManque = calendrier === null && calendrierRate > 0
  useEffect(() => {
    if (!calendrierManque) return
    const auRetour = () => {
      if (document.visibilityState === 'visible') void demanderLeCalendrier()
    }
    window.addEventListener('online', auRetour)
    document.addEventListener('visibilitychange', auRetour)
    return () => {
      window.removeEventListener('online', auRetour)
      document.removeEventListener('visibilitychange', auRetour)
    }
  }, [calendrierManque, demanderLeCalendrier])

  /** « Réessayer » : s'il manque encore alors que le site répond, son fichier a disparu ; recharger la page le retrouve. */
  const reessayerLeCalendrier = async () => {
    if (!(await demanderLeCalendrier())) await rechargerSiPossible(() => affiche.current.partie === null)
  }

  // Le Carnet de départ, une seule fois (lot 1 de l'issue 163) : la mémoire reprend les Gestes des Parties du jour
  // qu'elle connaissait avant d'avoir un Carnet, d'après le calendrier. Rien ne s'affiche.
  useEffect(() => {
    if (calendrier) memoire.amorcerLeCarnet((jour) => codesDuCalendrier(calendrier, jour))
  }, [calendrier, memoire])

  // Les Gestes que la Partie affichée a fait découvrir pour la première fois : la carte de fin de Partie les montre
  // (issue 208). Remis à zéro à chaque lancement ; une Partie reprise ne compte que ce qu'elle révèle depuis.
  const [nouveauxDeLaPartie, setNouveauxDeLaPartie] = useState<string[]>([])

  /** Un Duel vient d'être révélé (Duel du jour, Entraînement ou Survie) : ses deux Gestes sont découverts (le Carnet). */
  const decouvrirLeDuel = (duel: DuelDePartie) => {
    const dejaLa = new Set(memoire.carnet())
    const neufs = [duel.a.id, duel.b.id].filter((id) => !dejaLa.has(id))
    memoire.decouvrirGestes([duel.a.id, duel.b.id])
    if (neufs.length > 0) setNouveauxDeLaPartie((avant) => [...avant, ...neufs.filter((id) => !avant.includes(id))])
  }

  // Où en est le Carnet, compté sur le catalogue actuel (un Geste retiré du jeu n'est plus compté) : l'entrée de
  // l'accueil et la carte de fin de Partie.
  const idsDuCarnet = new Set(memoire.carnet())
  const etatDuCarnet = { decouverts: GESTES_CALCULES.filter((g) => idsDuCarnet.has(g.id)).length, total: GESTES_CALCULES.length }
  const nouveauxGestes = { gestes: nouveauxDeLaPartie, carnet: etatDuCarnet }

  // À chaque changement de page : le titre de l'onglet, et retour en haut de l'écran.
  // Sur l'accueil, celui de index.html, que Google lit aussi une fois le jeu affiché (src/referencement.ts).
  useEffect(() => {
    const titres: Partial<Record<typeof page, string>> = {
      enSavoirPlus: TITRE_EN_SAVOIR_PLUS,
      mentionsLegales: TITRE_MENTIONS_LEGALES,
      classe: TITRE_CLASSE,
      groupe: TITRE_GROUPE,
      seance: TITRE_CHOIX_SEANCE,
      compte: TITRE_COMPTE,
      carnet: TITRE_CARNET,
      introuvable: TITRE_INTROUVABLE,
    }
    document.title = titres[page] ?? TITRE_ACCUEIL
    window.scrollTo(0, 0)
  }, [page])

  // Le bouton « Retour » pendant une Partie : quand on quitte l'entrée de la Partie pour celle d'avant, on revient à
  // l'accueil. Pas quand on ouvre une page à lire, ni quand on en revient par « Retour au jeu » (un lien vers « / »,
  // qui ajoute une entrée sans marque) : la Partie reste en place. D'où la marque de l'entrée qu'on vient de quitter.
  const surLaPartieAvant = useRef(false)
  useEffect(() => {
    // À l'ouverture du jeu. Une Partie rouverte (issue 223) a besoin de son entrée : un rechargement l'a gardée, un
    // nouvel onglet non. Sans Partie rouverte, une entrée gardée par un rechargement ne mène plus à rien : on efface
    // sa marque.
    if (affiche.current.partie && pageActuelle() === 'jeu') {
      if (!surLEntreeDePartie()) window.history.pushState({ [ENTREE_DE_PARTIE]: true }, '')
      surLaPartieAvant.current = true
    } else if (surLEntreeDePartie()) window.history.replaceState(null, '')
    const auRetour = () => {
      const quitteLaPartie = surLaPartieAvant.current && !surLEntreeDePartie()
      surLaPartieAvant.current = surLEntreeDePartie()
      if (!quitteLaPartie || pageActuelle() !== 'jeu') return
      setPartie(null)
      setTutoriel(false)
      window.scrollTo(0, 0)
    }
    const auChangementDAncre = () => {
      surLaPartieAvant.current = surLEntreeDePartie()
    }
    window.addEventListener('popstate', auRetour)
    window.addEventListener('hashchange', auChangementDAncre)
    window.addEventListener(CHANGEMENT_D_ADRESSE, auChangementDAncre)
    return () => {
      window.removeEventListener('popstate', auRetour)
      window.removeEventListener('hashchange', auChangementDAncre)
      window.removeEventListener(CHANGEMENT_D_ADRESSE, auChangementDAncre)
    }
  }, [])

  /** Au lancement d'une Partie (sauf si on en rejoue une depuis l'écran de fin) : l'entrée de l'historique. */
  const entrerDansLaPartie = () => {
    setTermineAilleurs(false)
    setNouveauxDeLaPartie([])
    if (!surLEntreeDePartie()) window.history.pushState({ [ENTREE_DE_PARTIE]: true }, '')
    surLaPartieAvant.current = true
  }

  /** La croix de l'en-tête : comme le bouton « Retour » du téléphone, pour ne pas laisser d'entrée en trop derrière. */
  const quitterLaPartie = () => {
    if (surLEntreeDePartie()) window.history.back()
    else revenirALAccueil()
  }

  const lancerPartie = () => {
    // Une Partie sur deux contient un Duel thématique (REGLES.probabiliteDuelThematique),
    // et jamais plus de 3 Parties de suite sans (la garantie, lue dans la mémoire des Parties récentes).
    // Elle écarte les paires des 10 dernières Parties libres, et aussi celles des Duels du jour des 10 derniers jours
    // (issue 127) : celles du calendrier, et celles que la mémoire a retenues pour aujourd'hui (le calendrier peut ne pas
    // être encore arrivé, ou avoir changé depuis).
    const pairesRecentes = new Set([
      ...memoire.pairesRecentes(),
      ...(calendrier ? pairesDesDerniersJours(calendrier, aujourdhui) : []),
      ...(duJour?.duels ?? []).map((code) => cleDePaire(...(code.split('>') as [string, string]))),
    ])
    const duels = genererPartie({
      gestes: GESTES_CALCULES,
      thematiques: DUELS_THEMATIQUES,
      pairesRecentes,
      forcerThematique: doitForcerUnDuelThematique(memoire.partiesRecentes(), DUELS_THEMATIQUES),
      coefficients: CALIBRAGE.coefficients,
    })
    memoire.enregistrerPartie(duels.map((duel) => cleDePaire(duel.a.id, duel.b.id)))
    setAncienRecord(memoire.meilleurScore())
    entrerDansLaPartie()
    setPartie({ mode: 'libre', duels, reponses: [], reprise: false })
    setNumero((n) => n + 1)
  }

  /**
   * Les Duels de la Partie du jour : ceux retenus par la mémoire si elle est commencée (une nouvelle version du jeu
   * a pu changer le calendrier entre-temps), sinon ceux du calendrier. null tant que le calendrier n'est pas arrivé.
   */
  const duelsDuJour = (): DuelDePartie[] | null => {
    if (duJour?.duels) {
      try {
        return duelsDepuisCodes(duJour.duels, GESTES_CALCULES, DUELS_THEMATIQUES)
      } catch {
        // Un Geste retiré du catalogue depuis : on se rabat sur le calendrier.
      }
    }
    return calendrier ? partieDuJour(calendrier, aujourdhui, GESTES_CALCULES, DUELS_THEMATIQUES) : null
  }

  // La Partie du jour : la même pour tout le monde, reprise là où le joueur l'a laissée.
  const lancerPartieDuJour = () => {
    const duels = duelsDuJour()
    // Terminé sur un autre appareil, mais sans ses réponses (cas rare) : rien à revoir, et surtout rien à rejouer.
    if (!duels || (duJour?.score != null && duJour.reponses.length < duels.length)) return
    memoire.commencerPartieDuJour(aujourdhui, codesDes(duels))
    entrerDansLaPartie()
    setPartie({
      mode: 'jour',
      jour: aujourdhui,
      duels,
      reponses: duJour?.reponses ?? [],
      reprise: duJour !== null,
      serie: serie.actuelle + 1,
      jokersUtilises: serie.joursProteges.length,
    })
    setNumero((n) => n + 1)
    // L'a-t-il déjà terminé sur un autre appareil, depuis que cet accueil est affiché ? La Partie commence sans
    // attendre ; si oui, elle s'arrête et l'accueil montre le résultat (relireLaProgression).
    if (duJour?.score == null) void synchroniser()
  }

  /**
   * La Survie (PRD docs/prd-survie.md) : celle restée en cours sur cet appareil reprend au même Duel ; sinon, une
   * nouvelle commence, avec son premier Duel tiré et gardé aussitôt. Une Survie dont un Geste a quitté le catalogue
   * depuis ne peut pas reprendre : elle est oubliée, sans compter.
   */
  const lancerSurvie = () => {
    const gardee = memoire.survieEnCours()
    let duels: DuelDeSurvie[] | null = null
    if (gardee) {
      try {
        duels = duelsDeSurvieDepuisCodes(gardee.duels, GESTES_CALCULES, DUELS_THEMATIQUES)
      } catch {
        memoire.oublierSurvie()
      }
    }
    const reponses = duels && gardee ? gardee.reponses : []
    if (!duels) {
      const premier = tirerDuelDeSurvie({
        index: 0,
        precedents: [],
        gestes: GESTES_CALCULES,
        thematiques: DUELS_THEMATIQUES,
        coefficients: CALIBRAGE.coefficients,
        tourDesBoss: memoire.tourDesBoss(),
      }).duel
      memoire.commencerSurvie(codeDuDuel(premier))
      duels = [premier]
      // Une Survie reprise a déjà été comptée à son lancement (PRD docs/prd-survie.md, section 6).
      mesurer('survie/lancee')
    }
    entrerDansLaPartie()
    setPartie({ mode: 'survie', duels, reponses, record: memoire.recordSurvie() })
    setNumero((n) => n + 1)
  }

  /** Le Duel suivant de la Survie : tiré, puis gardé aussitôt avec le tour des Boss (recharger n'y change rien). */
  const tirerDuelSuivant = (index: number, precedents: DuelDeSurvie[]): DuelDeSurvie => {
    const { duel, tourDesBoss } = tirerDuelDeSurvie({
      index,
      precedents,
      gestes: GESTES_CALCULES,
      thematiques: DUELS_THEMATIQUES,
      coefficients: CALIBRAGE.coefficients,
      tourDesBoss: memoire.tourDesBoss(),
    })
    memoire.ajouterDuelDeSurvie(codeDuDuel(duel), tourDesBoss)
    // Son Taux d'erreur, pour la révélation : lu dès le tirage, pendant que le joueur lit le Duel.
    const numeroDeLaPartie = numero
    serveur.lireTaux([cleDuDuel(duel)]).then((paires) => {
      if (paires) ajouterComptes(numeroDeLaPartie, paires)
    })
    return duel
  }

  /**
   * Une réponse de Survie : gardée aussitôt, ses Gestes découverts (le Carnet), ses réponses envoyées pour le Taux
   * d'erreur par 10 Duels, puis le reste à la fin (envoiDeSurvie). La première erreur finit la Survie tout de suite,
   * avant même l'écran de fin : recharger la page ne permet pas d'y échapper. Le record avance s'il est battu.
   */
  const repondreEnSurvie = (idChoisi: string, duel: DuelDeSurvie, bonne: boolean, score: number) => {
    memoire.enregistrerReponseDeSurvie(idChoisi)
    decouvrirLeDuel(duel)
    const enCours = memoire.survieEnCours()
    const envoi = enCours && envoiDeSurvie(enCours.duels, enCours.reponses, !bonne)
    if (envoi) {
      const numeroDeLaPartie = numero
      serveur.envoyerReponses(envoi.duels, envoi.choix).then((paires) => {
        if (paires) ajouterComptes(numeroDeLaPartie, paires)
      })
    }
    if (bonne) return
    memoire.terminerSurvie(score)
    setPartieTerminee(numero)
    setRecordSurvie(memoire.recordSurvie())
    void synchroniser()
    mesurer(`survie/terminee/${scoreDeSurvieMesure(score)}`)
  }

  /** Ce que l'accueil et la fin du Duel du jour savent de la Survie, pour la proposer. */
  const survie = { enCours: memoire.survieEnCours() !== null, record: recordSurvie, onLancer: lancerSurvie }

  /**
   * Le Conseil de fin de Partie (issue 88) : pour un Duel du jour qu'on revoit, celui qui a déjà été montré ;
   * sinon un nouveau, choisi d'après les Duels de la Partie (domaine/conseils.ts), jamais l'un des derniers vus.
   */
  const conseilDeFin = (jourDuDuel?: string) => ({
    choisir: (lignes: LigneRecapitulatif[]) => {
      const dejaMontre = jourDuDuel && memoire.partieDuJour(jourDuDuel)?.conseil
      const conseil =
        CONSEILS.find((c) => c.id === dejaMontre) ??
        choisirConseil({
          conseils: CONSEILS,
          gestesDeLaPartie: lignes.flatMap((l) => [l.plus.id, l.moins.id]),
          gestesRates: lignes.filter((l) => !l.bonne).flatMap((l) => [l.plus.id, l.moins.id]),
          recents: memoire.conseilsRecents(),
          hasard: Math.random,
        })
      return conseilAffiche(conseil, VALEURS)
    },
    // Un Conseil revu avec son Duel du jour n'est pas noté une seconde fois.
    onVu: (id: string) => {
      if (!jourDuDuel || memoire.partieDuJour(jourDuDuel)?.conseil !== id) memoire.noterConseil(id, jourDuDuel)
    },
  })

  // Le résultat du Duel du jour, Duel par Duel (la grille de l'accueil).
  const resultat = (() => {
    if (duJour?.score == null) return undefined
    const duels = duelsDuJour() ?? []
    const complet = duels.length > 0 && duJour.reponses.length === duels.length
    return { score: duJour.score, bonnes: complet ? duels.map((duel, i) => estBonChoix(duel, duJour.reponses[i])) : [] }
  })()

  // La frise d'icônes qui défile : seulement sur l'écran de fin et dans les pages à lire (En savoir plus, Mentions légales).
  // Ni sur l'accueil (la vitrine y défile déjà : les deux ensemble, c'était chargé), ni pendant les Duels
  // (elle détournait l'attention des cartes).
  const afficherFrise = enLecture || (partie !== null && ecranDeFin === numero)
  // En pleine Partie, sur le jeu : ni sur l'accueil, ni sur l'écran de fin, ni pendant une lecture.
  const enDuel = partie !== null && ecranDeFin !== numero && !horsDuJeu
  // Pour les écrans chargés à part (barrières d'erreur) : recharger la page seulement quand le joueur n'a rien à perdre,
  // comme pour une nouvelle version. L'écran de fin compte comme une Partie : il disparaîtrait aussi.
  const siLEcranManque = { page, retour: true, partieEnCours: partie !== null && ecranDeFin !== numero, peutRecharger: !partie && !tutoriel }

  const revenirALAccueil = () => {
    setPartie(null)
    setTutoriel(false)
    window.scrollTo(0, 0)
  }

  const terminerPartieLibre = (score: number) => {
    memoire.enregistrerScore(score)
    setRecord(memoire.meilleurScore())
    setPartieTerminee(numero)
    void synchroniser()
  }

  /**
   * L'écran de fin du Duel du jour, la première fois (pas quand on revoit son résultat). Deux choses l'ont attendu, alors
   * que tout le reste s'enregistre dès la dixième réponse : la demande de ne pas effacer la mémoire du jeu (#160), car
   * Firefox ouvre une fenêtre qui couvrirait le dernier verdict (jamais au lancement non plus ; le jeu ne change pas,
   * quelle que soit la réponse) ; et l'explication du premier Joker, notée comme vue seulement maintenant qu'elle l'est.
   */
  const premiereFin = useRef<{ numero: number; expliquer: boolean } | null>(null)
  const afficherLaFinDuJour = () => {
    setEcranDeFin(numero)
    if (premiereFin.current?.numero !== numero) return
    void demanderMemoireDurable()
    if (premiereFin.current.expliquer) memoire.noterJokerExplique()
  }

  return (
    // Le Compte, pour les écrans qui en parlent sans être sa page : les invitations des fins de Partie et
    // l'avertissement avant d'installer le jeu sur iPhone. Compte fermé (la production) : null, ils n'en disent rien.
    <ContexteDuCompte.Provider value={compte}>
      <div className="page">
        <header className="entete">
          {/* Le logo et le nom ramènent à l'accueil, d'où qu'on soit (une Partie du jour se reprendra là où elle en était). */}
          <h1>
            <a
              className="entete__lien"
              href={ADRESSES.jeu}
              onClick={(evenement) => {
                // En pleine Partie, sur le jeu : comme la croix (l'ancre ne change pas, rien à ajouter à l'historique).
                if (page === 'jeu' && surLEntreeDePartie()) {
                  evenement.preventDefault()
                  window.history.back()
                } else revenirALAccueil()
              }}
            >
              <img className="entete__logo" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="36" height="36" />
              Duel Carbone
            </a>
          </h1>
          {/* Pendant les Duels seulement (pas sur l'écran de fin) : une croix discrète pour revenir à l'accueil. Elle
              prend la place de l'entrée du Compte, qui revient dès la fin de la Partie. */}
          {enDuel ? (
            <button
              type="button"
              className="entete__quitter"
              aria-label={partie?.mode === 'survie' ? 'Quitter la Survie' : 'Quitter la partie'}
              onClick={quitterLaPartie}
            >
              ✕
            </button>
          ) : (
            <EntreeDuCompte compte={compte} relie={memoire.repereDuCompte() !== null} surLaPage={page === 'compte'} />
          )}
        </header>
        <main>
          {page === 'enSavoirPlus' && <EcranEnSavoirPlus />}
          {page === 'mentionsLegales' && <EcranMentionsLegales />}
          {page === 'classe' && <EcranClasse />}
          {page === 'groupe' && <EcranGroupe />}
          {page === 'introuvable' && <EcranIntrouvable />}
          {page === 'seance' && <EcranChoixSeance />}
          {page === 'compte' && (
            <BarriereDErreur {...siLEcranManque}>
              <Suspense fallback={null}>
                <EcranCompte
                  serveur={serveurCompte}
                  synchronisation={synchronisation}
                  relie={memoire.repereDuCompte() !== null}
                  lireLaProgression={memoire.progression}
                  onEtat={setCompte}
                  onProgression={relireLaProgression}
                  onOubliee={() => {
                    // L'écran de fin encore affiché derrière cette page est celui du joueur qui vient de partir.
                    if (affiche.current.finie) setPartie(null)
                    setEffectifs(null)
                    relireLaProgression()
                  }}
                />
              </Suspense>
            </BarriereDErreur>
          )}
          {page === 'carnet' && (
            <BarriereDErreur {...siLEcranManque}>
              <Suspense fallback={null}>
                <EcranCarnet carnet={memoire.carnet()} />
              </Suspense>
            </BarriereDErreur>
          )}
          {/* Le jeu reste en place (simplement caché) pendant la lecture : la Partie en cours n'est pas perdue. */}
          <div hidden={horsDuJeu}>
            {!partie && (
              <Accueil
                jour={aujourdhui}
                numero={numeroDuJourAffiche}
                situation={situation}
                resultat={resultat}
                rang={rangDu(aujourdhui)}
                scoreHier={scoreHier}
                serie={serie.actuelle}
                jokers={serie.jokers}
                joursProteges={serie.joursProteges.length}
                record={record}
                calendrierPret={calendrier !== null}
                calendrierRate={calendrierRate}
                onReessayer={reessayerLeCalendrier}
                onJouerDuJour={lancerPartieDuJour}
                onPartieLibre={lancerPartie}
                onRevoir={lancerPartieDuJour}
                onTutoriel={() => setTutoriel(true)}
                survie={survie}
                termineAilleurs={termineAilleurs && situation === 'aujourdhui'}
                carnet={etatDuCarnet}
              />
            )}
            {partie?.mode === 'libre' && (
              <EcranPartie
                key={numero}
                duels={partie.duels}
                reponsesInitiales={partie.reponses}
                reprise={partie.reprise}
                ancienRecord={ancienRecord}
                onReponse={(idChoisi, duel) => {
                  memoire.enregistrerReponseLibre(idChoisi)
                  decouvrirLeDuel(duel)
                }}
                onTerminee={(score, choix) => {
                  terminerPartieLibre(score)
                  // Les 10 Duels et les choix partent au serveur, une seule fois, pour le Taux d'erreur de leurs paires
                  // (issue 122, étape 2). Rien n'est envoyé pour le Rang du jour. S'il ne répond pas, rien ne s'affiche.
                  const numeroDeLaPartie = numero
                  serveur.envoyerReponses(codesDes(partie.duels), choix).then((paires) => {
                    if (paires) ajouterComptes(numeroDeLaPartie, paires)
                  })
                }}
                onEcranDeFin={() => setEcranDeFin(numero)}
                onRejouer={lancerPartie}
                tauxDErreur={tauxDe}
                // Le Duel du jour, proposé en premier à la fin s'il reste à jouer (une fois le calendrier arrivé).
                fin={{
                  conseil: conseilDeFin(),
                  nouveauxGestes,
                  duJour: calendrier
                    ? {
                        numero: numeroDuJourAffiche,
                        situation: duJour?.score != null ? 'joue' : duJour ? 'enCours' : 'aJouer',
                        onJouer: lancerPartieDuJour,
                      }
                    : undefined,
                }}
              />
            )}
            {partie?.mode === 'jour' && (
              <EcranPartie
                key={numero}
                mode="jour"
                serie={partie.serie}
                jokersUtilises={partie.jokersUtilises}
                duels={partie.duels}
                reponsesInitiales={partie.reponses}
                reprise={partie.reprise}
                onReponse={(idChoisi, duel) => {
                  memoire.enregistrerReponseDuJour(partie.jour, idChoisi, partie.duels.indexOf(duel))
                  decouvrirLeDuel(duel)
                }}
                onTerminee={(scoreAffiche, choixAffiches) => {
                  setPartieTerminee(numero)
                  const enMemoire = memoire.partieDuJour(partie.jour)
                  // Seulement la première fin, pas quand on revoit son résultat.
                  if (enMemoire?.score != null) return
                  // Joué aussi dans un autre onglet (issue 227), un Duel garde sa première réponse : le score est celui
                  // des réponses retenues, pour aller avec la grille. Sans mémoire, celui de cet écran.
                  const scoreRetenu = enMemoire && scoreDesChoix(partie.duels, enMemoire.reponses)
                  const [score, choix] = enMemoire && scoreRetenu !== null ? [scoreRetenu, enMemoire.reponses] : [scoreAffiche, choixAffiches]
                  const { joker, expliquer } = memoire.terminerPartieDuJour(partie.jour, score)
                  premiereFin.current = { numero, expliquer }
                  if (joker) setJokerDeFin({ numero, palier: joker, expliquer })
                  if (joker === 'gagne') mesurer('joker/gagne')
                  setActualisation((n) => n + 1)
                  // Le score part au serveur du Rang du jour, une seule fois, sans nouvel essai : le jour même, ou
                  // jusqu'à 1 h du matin le lendemain. S'il ne répond pas, rien ne s'affiche.
                  if (!encoreJouable(partie.jour, jourFourni)) return void synchroniser()
                  const numeroDeLaPartie = numero
                  serveur.envoyer(numeroDuJour(partie.jour), choix).then((recus) => {
                    if (!recus) return void synchroniser()
                    memoire.noterScoreCompte(partie.jour)
                    // Seulement maintenant : la Progression part avec « compté au Rang du jour », que les autres
                    // appareils doivent savoir (pour ne pas comparer le joueur à lui-même).
                    void synchroniser()
                    setEffectifs({ jour: partie.jour, effectifs: recus.effectifs, score })
                    // Les Taux d'erreur à jour, réponses du joueur comprises : le Récapitulatif les affiche.
                    const paires = recus.paires
                    if (paires) ajouterComptes(numeroDeLaPartie, paires)
                  })
                }}
                onEcranDeFin={afficherLaFinDuJour}
                onRejouer={lancerPartie}
                tauxDErreur={tauxDe}
                fin={{
                  partieDuJour: {
                    numero: numeroDuJour(partie.jour),
                    passe: partie.jour !== aujourdhui,
                    serie: serie.actuelle,
                    jokers: serie.jokers,
                    rang: rangDu(partie.jour),
                    joker: jokerDeFin?.numero === numero ? jokerDeFin : undefined,
                  },
                  conseil: conseilDeFin(partie.jour),
                  survie,
                  nouveauxGestes,
                }}
              />
            )}
            {partie?.mode === 'survie' && (
              <EcranSurvie
                key={numero}
                duels={partie.duels}
                reponsesInitiales={partie.reponses}
                record={partie.record}
                tirerSuivant={tirerDuelSuivant}
                onReponse={repondreEnSurvie}
                onTerminee={() => setEcranDeFin(numero)}
                onRejouer={lancerSurvie}
                tauxDErreur={tauxDe}
                fin={{ conseil: conseilDeFin(), nouveauxGestes }}
              />
            )}
          </div>
        </main>
        {afficherFrise && <Frise />}
        <footer className="pied">
          <p>
            <button type="button" className="lien-bouton pied__lien-bouton" onClick={() => setTutoriel(true)}>
              Comment ça marche ?
            </button>{' '}
            · <a href={ADRESSES.enSavoirPlus}>En savoir plus</a> · <a href={ADRESSES.mentionsLegales}>Mentions légales</a> ·{' '}
            <a href={IMPACT_CO2_DOC}>Chiffres de l'ADEME</a>
          </p>
        </footer>
        <Tutoriel ouvert={tutoriel} onFermer={() => setTutoriel(false)} onJouer={lancerPartieDuJour} />
      </div>
    </ContexteDuCompte.Provider>
  )
}
