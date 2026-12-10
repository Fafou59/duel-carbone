/**
 * Le Mode animation, côté Animateur (adresse #animer) : l'écran de création d'une Séance, puis l'écran projeté
 * (EcranSeance). Chargé à part du reste du jeu (main.tsx) : un joueur seul ne le télécharge jamais.
 *
 * L'appareil de l'Animateur tire les 10 Duels lui-même, comme une Partie libre mais toujours avec un Duel thématique,
 * en écartant ses paires récentes (ADR 0007) ; le serveur ne fait que les vérifier. Le code et le jeton de la Séance
 * sont gardés dans la mémoire du navigateur : en rouvrant la page, l'Animateur reprend la Séance où elle en était.
 */
import { useEffect, useState } from 'react'
import { genererPartie } from '../../domaine/generateur.ts'
import { cleDePaire } from '../../domaine/duel.ts'
import type { SourceDeHasard } from '../../domaine/hasard.ts'
import { REGLES } from '../../domaine/regles.ts'
import { DUELS_THEMATIQUES } from '../../donnees/duels-thematiques.ts'
import { CALIBRAGE, GESTES_CALCULES } from '../../donnees/index.ts'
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
  /** Remplaçables dans les tests : la mémoire du jeu, celle de la Séance, le serveur, le hasard du tirage et la mesure. */
  memoire?: Memoire
  memoireSeance?: MemoireDeSeance
  serveur?: ServeurDesSeances
  hasard?: SourceDeHasard
  mesurer?: (evenement: Evenement) => void
}

type Etat =
  /** On regarde si une Séance retenue existe encore. */
  | { ecran: 'verification' }
  | { ecran: 'creation'; enCreation: boolean; erreur: string | null }
  | { ecran: 'seance'; code: string; jeton: string }

const { effacementEnHeures } = REGLES.seance

export function ModeAnimation({
  memoire: memoireFournie,
  memoireSeance: memoireSeanceFournie,
  serveur: serveurFourni,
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
    // Les 10 Duels, tirés ici comme une Partie libre, toujours avec un Duel thématique, loin des paires récentes.
    const duels = genererPartie({
      gestes: GESTES_CALCULES,
      thematiques: DUELS_THEMATIQUES,
      pairesRecentes: memoire.pairesRecentes(),
      forcerThematique: true,
      coefficients: CALIBRAGE.coefficients,
      hasard,
    })
    const creee = await serveur.creer({ duels: duels.map((d) => `${d.a.id}>${d.b.id}`) })
    if (!creee) {
      setEtat({
        ecran: 'creation',
        enCreation: false,
        erreur: 'La Séance n’a pas pu être créée. Vérifie la connexion à Internet, puis réessaie.',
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
          <p role="status">Reprise de la Séance en cours…</p>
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
          <h1>Animer une Séance</h1>
          <p className="an-creation__intro">Projette les Duels, chacun répond sur son téléphone.</p>
          {etat.erreur && (
            <p className="an-erreur" role="alert">
              {etat.erreur}
            </p>
          )}
          <div className="an-creation__boutons">
            <button type="button" className="bouton" disabled={etat.enCreation} onClick={() => void creer()}>
              {etat.enCreation ? 'Création de la Séance…' : 'Créer la Séance'}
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
