import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BoutonDuJour } from '../composants/BoutonDuJour.tsx'
import { Co2e } from '../composants/Co2e.tsx'
import { RangDuJour } from '../composants/RangDuJour.tsx'
import { EntreeDuCarnet, type EtatDuCarnet } from '../composants/CartesDuCarnet.tsx'
import { CompteARebours } from '../composants/CompteARebours.tsx'
import { Vitrine } from '../composants/Vitrine.tsx'
import { REPERES_CLIMAT } from '../donnees/index.ts'
import { formaterEmpreinte } from '../domaine/format.ts'
import { texteDePartageDuJour } from '../domaine/partage.ts'
import { NOMBRE_DE_DUELS } from '../domaine/partie.ts'
import type { RangDuJour as Rang } from '../domaine/rang-du-jour.ts'
import { texteDuRecord } from '../domaine/survie-phrases.ts'
import { ADRESSES } from '../navigateur/adresse.ts'
import type { PropositionDeSurvie } from './EcranFin.tsx'
import { partager, type ResultatPartage } from '../navigateur/partager.ts'
import './Accueil.css'

/**
 * Où en est le joueur avec le Duel du jour :
 * - « nouveau » : pas de Duel du jour en cours ni de série (premier passage, ou série cassée) ;
 * - « enCours » : le Duel du jour est commencé, pas terminé ;
 * - « aujourdhui » : le Duel du jour est joué ;
 * - « hier » : joué hier, pas encore aujourd'hui (la série est en jeu).
 */
export type Situation = 'nouveau' | 'enCours' | 'aujourdhui' | 'hier'

export type PropsAccueil = {
  /** Le jour (AAAA-MM-JJ, heure de Paris) et le numéro de son Duel du jour. */
  jour: string
  numero: number
  situation: Situation
  /** Le résultat du Duel du jour, une fois joué : le score, et pour chaque Duel, bonne réponse ou non. */
  resultat?: { score: number; bonnes: boolean[] }
  /** Le Rang du jour, une fois le Duel du jour joué (null tant que le serveur n'a pas répondu, ou s'il ne répond pas). */
  rang?: Rang | null
  /** Le score du Duel d'hier, s'il est connu. */
  scoreHier?: number
  /** La série en cours (en jours d'affilée). */
  serie: number
  /** Les Jokers en réserve (affichés à côté de la série dès qu'il y en a un). */
  jokers?: number
  /** Les jours manqués juste avant aujourd'hui que des Jokers protègent, le Duel du jour n'étant pas encore joué. */
  joursProteges?: number
  /** Le record en Partie libre (null : aucune Partie libre terminée). */
  record: number | null
  /** Faux tant que le calendrier des Duels du jour n'est pas chargé. */
  calendrierPret: boolean
  /** Combien de fois il a été demandé sans arriver (0 : il est là, ou en route), et comment le redemander. */
  calendrierRate?: number
  onReessayer?: () => void
  onJouerDuJour: () => void
  onPartieLibre: () => void
  onRevoir: () => void
  onTutoriel: () => void
  /**
   * La Survie (PRD de la Survie, section 5) : tant que le Duel du jour n'est pas joué, au même rang que l'Entraînement ;
   * ensuite, mise en avant. Sans elle, l'Entraînement seul.
   */
  survie?: PropositionDeSurvie
  /** Comment partager (remplaçable dans les tests) : par défaut, avec les outils du navigateur. */
  onPartager?: (texte: string) => Promise<ResultatPartage>
  /** Le Duel du jour était en cours ici, mais le joueur l'a terminé sur un autre appareil : on lui dit pourquoi il s'est arrêté. */
  termineAilleurs?: boolean
  /** Le Carnet des Gestes (issue 208) : son entrée apparaît dès le premier Geste découvert. */
  carnet?: EtatDuCarnet
  /** PROTOTYPE du Tournoi : ce qui s'ajoute en haut, dans la carte du jour, sous elle, et près de la Séance à plusieurs. */
  tournoi?: { haut?: ReactNode; carte?: ReactNode; apres?: ReactNode; aPlusieurs?: ReactNode }
}

// Espace insécable entre le nombre et l'unité : « 2 t » ne se coupe jamais en fin de ligne.
const enTonnes = (kg: number) => formaterEmpreinte(kg, { co2e: false }).replace(' ', ' ')
const jours = (n: number) => `${n} jour${n > 1 ? 's' : ''}`
const jokersEnLettres = (n: number) => `${n} joker${n > 1 ? 's' : ''}`

/** « dimanche 22 novembre » */
const formaterJour = (jour: string) =>
  new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    new Date(`${jour}T00:00:00Z`),
  )

/** Le « pourquoi » du jeu, sur tous les accueils : le titre, puis l'accroche avec les repères 9,1 t et 2 t (ADEME). */
function Presentation() {
  return (
    <>
      <h2 className="accueil__titre">Lequel émet le plus ?</h2>
      <p className="accueil__accroche">
        Un Français émet en moyenne {enTonnes(REPERES_CLIMAT.francais)} de <Co2e /> par an ; l'objectif pour 2050, c'est{' '}
        {enTonnes(REPERES_CLIMAT.objectif2050)}. Pour s'en approcher, il faut d'abord savoir ce qui émet dans nos gestes du quotidien.{' '}
        <b>Chaque jour, 10 duels pour l'apprendre en jouant.</b>
      </p>
    </>
  )
}

/** Sous le bouton du Duel du jour : ce qui le distingue de l'Entraînement. */
const PrincipeDuJour = () => (
  <p className="accueil__discret">Le même pour tout le monde, un seul essai. Envoie ton score à tes proches pour les défier.</p>
)

/** Le record en Partie libre, sous son bouton. */
const Record = ({ record }: { record: number | null }) =>
  record === null ? null : (
    <p className="accueil__discret">
      Ton record à l'entraînement : {record}/{NOMBRE_DE_DUELS}
    </p>
  )

/** Le record de Survie, sous son bouton : « Ton record de Survie : 12 Duels d'affilée ». */
const RecordSurvie = ({ survie }: { survie: PropositionDeSurvie }) =>
  survie.record === null ? null : <p className="accueil__discret">Ton record de Survie : {texteDuRecord(survie.record)}</p>

/** Le libellé du bouton de la Survie : une Survie restée en cours se reprend au même Duel. */
const lancerOuReprendre = (survie: PropositionDeSurvie) => (survie.enCours ? 'Reprendre ma Survie' : 'Lancer une Survie')

/**
 * Le Mode animation, juste après la Survie : animer ou rejoindre une Séance, tous en même temps. Dessous, le lien
 * discret vers les deux Pages de présentation, la classe et les groupes, sur une seule ligne.
 */
const SeanceAPlusieurs = () => (
  <div className="accueil__seance">
    <a className="bouton bouton--secondaire" href={ADRESSES.seance}>
      Séance à plusieurs
    </a>
    <p className="accueil__discret">En simultané, idéalement entre amis, collègues ou en famille.</p>
    <p className="accueil__discret accueil__presentations">
      <a href={ADRESSES.classe}>Faire jouer une classe</a>
      <span aria-hidden="true"> · </span>
      <a href={ADRESSES.groupe}>Animer un groupe</a>
    </p>
  </div>
)

/**
 * La grille du résultat du jour : une case verte marquée ✓ par bonne réponse, rouge marquée ✗ sinon.
 * Le symbole double la couleur : un daltonien distingue mal le vert du rouge.
 */
function Grille({ score, bonnes }: { score: number; bonnes: boolean[] }) {
  return (
    <p className="accueil__grille" aria-label={`${score} bonnes réponses sur ${NOMBRE_DE_DUELS}`} role="img">
      {bonnes.map((bonne, i) => (
        <span key={i} className={bonne ? 'bon' : 'mauvais'}>
          {bonne ? '✓' : '✗'}
        </span>
      ))}
    </p>
  )
}

/**
 * Le Duel du jour vient de s'arrêter en pleine Partie : il est déjà terminé sur un autre appareil. Le focus y va, pour
 * que le clavier et le lecteur d'écran, dont l'écran vient de disparaître, repartent de l'explication.
 */
function DejaTermineAilleurs() {
  const annonce = useRef<HTMLParagraphElement>(null)
  useEffect(() => annonce.current?.focus(), [])
  return (
    <p ref={annonce} tabIndex={-1} className="accueil__protection">
      Tu as déjà terminé ce Duel du jour sur un autre appareil. Voici ton résultat.
    </p>
  )
}

/** L'accueil d'un nouveau joueur : la vitrine, qui tient sur un écran de téléphone. */
function AccueilNouveau(props: PropsAccueil) {
  const { numero, situation, calendrierPret, record, onJouerDuJour, onPartieLibre, onTutoriel, survie, carnet } = props
  return (
    <div className="accueil accueil--nouveau">
      {/* Le premier écran : tout ce qu'il faut pour se lancer, sans faire défiler. */}
      <section className="accueil__ecran">
        <Vitrine />
        <Presentation />
        <BoutonDuJour
          numero={numero}
          enCours={situation === 'enCours'}
          calendrierPret={calendrierPret}
          echecs={props.calendrierRate}
          onJouer={onJouerDuJour}
          onReessayer={props.onReessayer}
        />
        <PrincipeDuJour />
        <button type="button" className="lien-bouton" onClick={onTutoriel}>
          Comment ça marche ?
        </button>
      </section>

      {/* Sous la ligne de flottaison : la Partie libre et la Survie, au même rang (le Duel du jour prime). */}
      <section className="accueil__libre">
        <p>{survie ? "Envie de t'échauffer avant le Duel du jour ?" : "Envie de t'entraîner avant le Duel du jour ?"}</p>
        <div className="accueil__boutons">
          <button type="button" className="bouton bouton--secondaire" onClick={onPartieLibre}>
            S'entraîner
          </button>
          {survie && (
            <button type="button" className="bouton bouton--secondaire bouton--survie" onClick={survie.onLancer}>
              <span aria-hidden="true">👑 </span>
              {lancerOuReprendre(survie)}
            </button>
          )}
        </div>
        <Record record={record} />
        {survie && <RecordSurvie survie={survie} />}
        {/* Le Carnet, après le bloc de jeu : il est la suite d'une partie, pas une façon de jouer (issue 208). */}
        {carnet && <EntreeDuCarnet carnet={carnet} />}
        {props.tournoi?.aPlusieurs}
      <SeanceAPlusieurs />
      </section>
    </div>
  )
}

/** L'accueil d'un joueur qui revient : le tableau de bord du jour, sur un seul écran. */
function TableauDeBord(props: PropsAccueil) {
  const { jour, numero, situation, resultat, rang = null, scoreHier, serie, record, calendrierPret } = props
  const { jokers = 0, joursProteges = 0 } = props
  const { onJouerDuJour, onPartieLibre, onRevoir, onPartager = partager, survie } = props
  // Résultat du dernier partage, pour afficher une confirmation (ou le texte, si la copie a échoué).
  const [partage, setPartage] = useState<ResultatPartage | null>(null)
  // Le même texte qu'à la fin du Duel du jour : l'accroche, le score et la grille.
  const texte = resultat
    ? texteDePartageDuJour({ numero, score: resultat.score, bonnes: resultat.bonnes })
    : ''
  const defier = async () => {
    setPartage(null)
    setPartage(await onPartager(texte))
  }

  return (
    <div className="accueil accueil--retour">
      {props.tournoi?.haut}
      {/* La vitrine en petit, à côté de la date : le jeu garde son visage sans prendre de place. */}
      <div className="accueil__entete">
        <p className="accueil__date">
          {formaterJour(jour)}
          <br />
          Duel du jour n° {numero}
        </p>
        <Vitrine taille="mini" />
      </div>

      {situation === 'aujourdhui' && resultat ? (
        <>
          {props.termineAilleurs && <DejaTermineAilleurs />}
          <section className="accueil__carte accueil__carte--jour">
            <p className="accueil__etiquette">Ton Duel du jour</p>
            <div className="accueil__score">
              <p className="accueil__points">
                {resultat.score}
                <span>/{NOMBRE_DE_DUELS}</span>
              </p>
              {resultat.bonnes.length > 0 && <Grille {...resultat} />}
            </div>
            <RangDuJour rang={rang} />
            <div className="accueil__actions">
              <button type="button" className="bouton" onClick={defier}>
                Défier mes proches
              </button>
              {/* Sans les réponses (Duel du jour terminé ailleurs, réponses non reçues), il n'y a rien à revoir. */}
              {resultat.bonnes.length > 0 && (
                <button type="button" className="bouton bouton--secondaire" onClick={onRevoir}>
                  Revoir mon récapitulatif
                </button>
              )}
            </div>
            {/* role="status" : un lecteur d'écran annonce la confirmation de copie dès qu'elle apparaît. */}
            <div role="status" className="accueil__partage">
              {partage === 'copie' && <p>✓ Score copié ! Colle-le dans un message pour défier tes proches.</p>}
              {partage === 'echec' && (
                <>
                  <p>La copie automatique n'a pas fonctionné. Voici le texte à copier :</p>
                  <p className="accueil__texte-partage">{texte}</p>
                </>
              )}
            </div>
            {/* La série et le compte à rebours, sur une seule ligne. */}
            <p className="accueil__ligne">
              <span>
                <b>🔥 {jours(serie)}</b>
                <small>
                  de série
                  {jokers > 0 && <> · 🃏 {jokersEnLettres(jokers)}</>}
                </small>
              </span>
              <span>
                <b>
                  <CompteARebours />
                </b>
                <small>avant le prochain duel</small>
              </span>
            </p>
            {props.tournoi?.carte}
          </section>
          {props.tournoi?.apres}
          {survie ? (
            /* Le Duel du jour est joué : la Survie passe au premier plan, dans sa couleur ; l'Entraînement en dessous. */
            <section className="accueil__carte accueil__libre accueil__survie">
              <p>Envie de continuer ? Joue au mode Survie et vois jusqu'où tu peux aller.</p>
              <button type="button" className="bouton bouton--survie accueil__gros" onClick={survie.onLancer}>
                <span aria-hidden="true">👑 </span>
                {lancerOuReprendre(survie)}
              </button>
              <RecordSurvie survie={survie} />
              <p className="accueil__libre-discret">
                ou{' '}
                <button type="button" className="lien-bouton" onClick={onPartieLibre}>
                  entraîne-toi
                </button>{' '}
                pour le duel de demain
              </p>
              <Record record={record} />
            </section>
          ) : (
            /* Le Duel du jour est joué : la Partie libre passe au premier plan. */
            <section className="accueil__carte accueil__libre">
              <p>Envie de t'entraîner pour le duel de demain ?</p>
              <button type="button" className="bouton accueil__gros" onClick={onPartieLibre}>
                S'entraîner
              </button>
              <Record record={record} />
            </section>
          )}
        </>
      ) : (
        <>
          {/* De retour après un jour manqué, avant de jouer : les Jokers ont protégé la série (ils ne sont dépensés
              pour de bon qu'à la fin du Duel du jour). */}
          {joursProteges > 0 && (
            <p className="accueil__protection">
              <span aria-hidden="true">🃏 </span>
              {joursProteges === 1 ? 'Ton joker a protégé ta série hier' : `Tes ${joursProteges} jokers ont protégé ta série`}
            </p>
          )}
          {/* Hier joué (ou protégé), aujourd'hui pas encore : la série est en jeu, on la met en avant. */}
          <section className="accueil__serie">
            <p className="accueil__flamme" aria-hidden="true">
              🔥
            </p>
            <p>
              <b>Série de {jours(serie)}.</b> Ne la casse pas !
              {jokers > 0 && (
                <small className="accueil__jokers">
                  <span aria-hidden="true">🃏 </span>
                  {jokersEnLettres(jokers)} en réserve
                </small>
              )}
            </p>
          </section>
          <section className="accueil__carte accueil__carte--jour">
            <p className="accueil__etiquette">Aujourd'hui</p>
            <BoutonDuJour
              numero={numero}
              enCours={situation === 'enCours'}
              calendrierPret={calendrierPret}
              echecs={props.calendrierRate}
              onJouer={onJouerDuJour}
              onReessayer={props.onReessayer}
            />
            <PrincipeDuJour />
            <p className="accueil__ligne">
              {scoreHier !== undefined ? (
                <span>
                  <b>
                    {scoreHier}/{NOMBRE_DE_DUELS}
                  </b>
                  <small>hier</small>
                </span>
              ) : (
                <span />
              )}
              <span>
                <b>
                  <CompteARebours />
                </b>
                <small>pour le jouer</small>
              </span>
            </p>
            {props.tournoi?.carte}
          </section>
          {props.tournoi?.apres}
          {/* La Partie libre et la Survie, en retrait : on préfère que le joueur fasse d'abord son Duel du jour. */}
          <p className="accueil__libre-discret">
            ou{' '}
            <button type="button" className="lien-bouton" onClick={onPartieLibre}>
              entraîne-toi
            </button>{' '}
            avant
            {survie && (
              <>
                , ou{' '}
                <button type="button" className="lien-bouton" onClick={survie.onLancer}>
                  {survie.enCours ? 'reprends ta Survie' : 'tente une Survie'}
                </button>
              </>
            )}
          </p>
        </>
      )}

      {/* Le Carnet, après le bloc de jeu : il est la suite d'une partie, pas une façon de jouer (issue 208). */}
      {props.carnet && <EntreeDuCarnet carnet={props.carnet} />}
      {props.tournoi?.aPlusieurs}
      <SeanceAPlusieurs />

      {/* Après la Partie libre : le principe du jeu, comme pour un nouveau joueur. */}
      <section className="accueil__presentation">
        <Presentation />
      </section>
    </div>
  )
}

/**
 * L'accueil : la vitrine pour un nouveau joueur, le tableau de bord du jour pour un joueur qui revient
 * (Duel du jour joué aujourd'hui, ou série en jeu).
 */
export function Accueil(props: PropsAccueil) {
  const revient = props.situation === 'aujourdhui' || props.situation === 'hier' || (props.situation === 'enCours' && props.serie > 0)
  return revient ? <TableauDeBord {...props} /> : <AccueilNouveau {...props} />
}
