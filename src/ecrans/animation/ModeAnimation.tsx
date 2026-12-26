/**
 * Le Mode animation, côté Animateur (adresse #animer) : l'écran de création d'une Séance, puis l'écran projeté
 * (EcranSeance). Chargé à part du reste du jeu (main.tsx) : un joueur seul ne le télécharge jamais.
 *
 * L'appareil de l'Animateur tire les 10 Duels lui-même, comme une Partie libre mais toujours avec un Duel thématique,
 * en écartant ses paires récentes et les Duels du jour récents (ADR 0007, issue 226) ; le serveur ne fait que les vérifier. Le code et le jeton de la Séance
 * sont gardés dans la mémoire du navigateur : en rouvrant la page, l'Animateur reprend la Séance où elle en était.
 */
import { useEffect, useState } from 'react'
import type { Calendrier } from '../../domaine/calendrier.ts'
import { cleDePaire, codeDuDuel } from '../../domaine/duel.ts'
import type { SourceDeHasard } from '../../domaine/hasard.ts'
import { jourDeParis } from '../../domaine/jour.ts'
import { REGLES } from '../../domaine/regles.ts'
import { tirerPartieLibre } from '../../domaine/tirage-libre.ts'
import { DUELS_THEMATIQUES } from '../../donnees/duels-thematiques.ts'
import { CALIBRAGE, chargerCalendrier, GESTES_CALCULES } from '../../donnees/index.ts'
import { ADRESSES } from '../../navigateur/adresse.ts'
import { creerMemoire, type Memoire } from '../../navigateur/memoire.ts'
import { mesurer as mesurerReel, type Evenement } from '../../navigateur/mesure.ts'
import { creerMemoireDeSeance, type MemoireDeSeance } from '../../navigateur/memoire-seance.ts'
import { serveurDesSeances, type ServeurDesSeances } from '../../navigateur/seance.ts'
import { TITRE_MODE_ANIMATION } from '../../referencement.ts'
import { CommentCaMarche } from './CommentCaMarche.tsx'
import { EcranSeance } from './EcranSeance.tsx'
import './ModeAnimation.css'
import './PetitEcran.css'
import './Animations.css'

type Props = {
  /**
   * Remplaçables dans les tests : la mémoire du jeu, celle de la Séance, le serveur, le calendrier des Duels du jour,
   * le jour, le hasard du tirage et la mesure.
   */
  memoire?: Memoire
  memoireSeance?: MemoireDeSeance
  serveur?: ServeurDesSeances
  calendrier?: () => Promise<Calendrier>
  aujourdhui?: string
  hasard?: SourceDeHasard
  mesurer?: (evenement: Evenement) => void
}

type Etat =
  /** On regarde si une Séance retenue existe encore. */
  | { ecran: 'verification' }
  | { ecran: 'creation'; enCreation: boolean; erreur: string | null }
  | { ecran: 'seance'; code: string; jeton: string }

const { effacementEnHeures } = REGLES.seance

/** Au-delà, la Séance se crée sans le calendrier : il évite des Duels déjà vus, il ne doit pas faire attendre une salle. */
export const DELAI_DU_CALENDRIER_MS = 2000

/** Le calendrier, ou null s'il ne se charge pas, ou pas à temps. */
function calendrierATemps(demander: () => Promise<Calendrier>): Promise<Calendrier | null> {
  return new Promise((resoudre) => {
    const minuteur = setTimeout(() => resoudre(null), DELAI_DU_CALENDRIER_MS)
    demander()
      .catch(() => null)
      .then((recu) => {
        clearTimeout(minuteur)
        resoudre(recu)
      })
  })
}

export function ModeAnimation({
  memoire: memoireFournie,
  memoireSeance: memoireSeanceFournie,
  serveur: serveurFourni,
  calendrier: demanderLeCalendrier = chargerCalendrier,
  aujourdhui: jourFourni,
  hasard = Math.random,
  mesurer = mesurerReel,
}: Props) {
  const [memoire] = useState(() => memoireFournie ?? creerMemoire())
  const [memoireSeance] = useState(() => memoireSeanceFournie ?? creerMemoireDeSeance())
  const [serveur] = useState(() => serveurFourni ?? serveurDesSeances())
  const [etat, setEtat] = useState<Etat>(() => (memoireSeance.animee() ? { ecran: 'verification' } : { ecran: 'creation', enCreation: false, erreur: null }))

  useEffect(() => {
    document.title = TITRE_MODE_ANIMATION
    window.scrollTo(0, 0)
  }, [])

  // Le calendrier des Duels du jour est un fichier à part : demandé dès l'ouverture, il est là quand on crée la Séance.
  useEffect(() => {
    demanderLeCalendrier().catch(() => {}) // redemandé à la création
  }, [demanderLeCalendrier])

  // Une Séance retenue (onglet fermé par erreur) : on la reprend si elle existe encore.
  useEffect(() => {
    if (etat.ecran !== 'verification') return
    const retenue = memoireSeance.animee()
    if (!retenue) return
    let actif = true
    serveur.lire(retenue.code).then((informations) => {
      if (!actif) return
      if (informations === 'inconnue') {
        memoireSeance.oublierAnimee()
        setEtat({ ecran: 'creation', enCreation: false, erreur: null })
      } else {
        // Serveur injoignable (null) : on tente quand même, la connexion se rétablira d'elle-même.
        setEtat({ ecran: 'seance', code: retenue.code, jeton: retenue.jeton })
      }
    })
    return () => {
      actif = false
    }
  }, [etat.ecran, memoireSeance, serveur])

  const creer = async () => {
    setEtat({ ecran: 'creation', enCreation: true, erreur: null })
    const calendrier = await calendrierATemps(demanderLeCalendrier)
    const aujourdhui = jourFourni ?? jourDeParis(new Date())
    // Les 10 Duels, tirés ici comme un Entraînement, mais toujours avec un Duel thématique.
    const duels = tirerPartieLibre({
      gestes: GESTES_CALCULES,
      thematiques: DUELS_THEMATIQUES,
      coefficients: CALIBRAGE.coefficients,
      partiesRecentes: memoire.partiesRecentes(),
      calendrier,
      aujourdhui,
      duelsDuJour: memoire.partieDuJour(aujourdhui)?.duels,
      toujoursUnThematique: true,
      hasard,
    })
    const creee = await serveur.creer({ duels: duels.map(codeDuDuel) })
    if (!creee) {
      setEtat({
        ecran: 'creation',
        enCreation: false,
        erreur: "La séance n'a pas pu être créée. Vérifie la connexion à Internet, puis réessaie.",
      })
      return
    }
    // La mesure d'audience compte les Séances créées (PRD du Mode animation, section 7), sans rien d'autre.
    mesurer('seance/creee')
    // Ces paires comptent désormais parmi les récentes : la prochaine Séance (ou Partie libre) en propose d'autres.
    memoire.enregistrerPartie(duels.map((d) => cleDePaire(d.a.id, d.b.id)))
    memoireSeance.retenirAnimee({ code: creee.code, jeton: creee.jetonAnimateur })
    setEtat({ ecran: 'seance', code: creee.code, jeton: creee.jetonAnimateur })
    window.scrollTo(0, 0)
  }

  const revenirALaCreation = () => {
    memoireSeance.oublierAnimee()
    setEtat({ ecran: 'creation', enCreation: false, erreur: null })
  }

  if (etat.ecran === 'verification') {
    return (
      <div className="an">
        <main className="an-message">
          <p role="status">Reprise de la séance en cours…</p>
        </main>
      </div>
    )
  }

  if (etat.ecran === 'seance') {
    return (
      <EcranSeance
        // Une nouvelle Séance repart d'un écran neuf.
        key={etat.code}
        code={etat.code}
        jeton={etat.jeton}
        serveur={serveur}
        memoire={memoire}
        mesurer={mesurer}
        onNouvelle={() => void creer()}
        onAbandon={revenirALaCreation}
        onPerdue={revenirALaCreation}
      />
    )
  }

  return (
    <div className="an">
      <main className="an-creation">
        <p className="an-logo">
          <a href={ADRESSES.jeu}>
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="36" height="36" />
            Duel Carbone
          </a>
        </p>
        <div className="an-creation__centre">
          <h1>Animer une séance</h1>
          <p className="an-creation__intro">Projette les duels, chacun répond sur son téléphone.</p>
          {etat.erreur && (
            <p className="an-erreur" role="alert">
              {etat.erreur}
            </p>
          )}
          <div className="an-creation__boutons">
            <button type="button" className="bouton" disabled={etat.enCreation} onClick={() => void creer()}>
              {etat.enCreation ? 'Création de la séance…' : 'Créer la séance'}
            </button>
            <CommentCaMarche />
          </div>
          <p className="an-creation__vie-privee">
            Pseudos et réponses effacés sous {effacementEnHeures} h. <a href={ADRESSES.mentionsLegales}>Mentions légales</a>
          </p>
        </div>
      </main>
    </div>
  )
}
