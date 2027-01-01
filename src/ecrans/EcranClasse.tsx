import { CO2 } from '../composants/SigleCo2.tsx'
import { REGLES } from '../domaine/regles.ts'
import { IMPACT_CO2 } from '../liens.ts'
import { ADRESSES } from '../navigateur/adresse.ts'
import { Carrousel, type VueDuCarrousel } from '../composants/Carrousel.tsx'
import { PageDeLecture, Renvoi, type PartieDeLecture } from '../composants/PageDeLecture.tsx'
import { ImageDebat, ImageDuel, ImageEcran, ImageVote } from './animation/images-du-carrousel.tsx'
import './PageDePresentation.css'

const { dureeMaxEnHeures, effacementEnHeures } = REGLES.seance

/**
 * La Page de présentation pour la classe (/classe) : comment un enseignant fait jouer sa classe avec le Mode animation.
 * Décisions du 13/12/2026 avec Fabien :
 * - **À main levée d'abord**, au collège comme au lycée. Le téléphone est interdit au collège (« Portable en pause »,
 *   généralisé à la rentrée 2025) et au lycée depuis la rentrée 2026 (circulaire du 2 juillet 2026), sauf usage
 *   pédagogique prévu par le règlement intérieur. Le jeu s'y prête : une Séance sans Participant devient une
 *   discussion collective, et l'Animateur révèle chaque Duel lui-même. Les téléphones ne sont qu'une variante.
 * - **Pas de programme scolaire cité** : aucun n'a été vérifié.
 * - **Les questions du débat** marchent quels que soient les Duels tirés ; elles restent toutes visibles, en cartes.
 * - **Plus vivante** (second tour) : le déroulé en carrousel illustré (celui de « Comment ça marche »), des titres
 *   avec un peu d'humour, et un lien vers le Duel du jour pour essayer le jeu avant de le projeter.
 * - Le bouton collé en bas mène à la création d'une Séance, pas au jeu : le lecteur arrive souvent d'un moteur de
 *   recherche et n'a jamais joué.
 *
 * Page fixe (src/pages-fixes) : rien ici ne lit `window` pendant l'affichage.
 */
/**
 * Le déroulé, en carrousel illustré (décidé le 13/12/2026 : moins de texte d'un coup). Les quatre vues restent dans la
 * page fixe : un moteur de recherche les lit toutes.
 */
const ETAPES: VueDuCarrousel[] = [
  {
    titre: 'Projette le jeu',
    texte: (
      <>
        Sur l'ordinateur relié au vidéoprojecteur, ouvre <a href={ADRESSES.animer}>Animer une séance</a> et crée la
        séance. Personne n'a besoin de la rejoindre, lance directement le premier duel. Crée-la au début du cours, elle
        se ferme {dureeMaxEnHeures} heures plus tard.
      </>
    ),
    image: <ImageEcran />,
  },
  {
    titre: 'Fais voter la classe',
    texte: 'À chaque duel, les élèves lèvent la main, ou se placent du côté de la salle qui correspond à leur choix.',
    image: <ImageVote />,
  },
  {
    titre: 'Révèle la réponse',
    texte: "L'écran montre ce qu'émet chaque geste. Ouvre le détail des émissions pour voir d'où vient l'écart, de la fabrication au transport.",
    image: <ImageDuel />,
  },
  {
    titre: 'Lance le débat',
    texte: `Après le ${REGLES.nombreDeDuels}e duel, lis le conseil affiché à l'écran, puis lance le débat avec les questions plus bas.`,
    image: <ImageDebat />,
  },
]

const PARTIES: PartieDeLecture[] = [
  {
    id: 'en-bref',
    titre: "Ce qu'il te faut (pas grand-chose)",
    contenu: (
      <dl className="presentation__bref">
        <dt>Pour qui</dt>
        <dd>
          Une classe de collège ou de lycée. Les gestes viennent du quotidien des élèves, il n'y a rien à savoir avant de
          jouer.
        </dd>
        <dt>Durée</dt>
        <dd>
          10 à 30 minutes pour les {REGLES.nombreDeDuels} duels, selon les débats qu'ils soulèvent.
        </dd>
        <dt>Matériel</dt>
        <dd>
          Un ordinateur connecté à internet et un vidéoprojecteur, ou un tableau interactif. Ni compte, ni inscription,
          ni rien à installer. C'est gratuit.
        </dd>
        <dt>Pour te faire une idée</dt>
        <dd>
          Joue le <a href={ADRESSES.jeu}>Duel du jour</a> : {REGLES.nombreDeDuels} duels en quelques minutes, comme ceux
          que verra ta classe.
        </dd>
      </dl>
    ),
  },
  {
    id: 'deroule',
    titre: 'En quatre temps',
    contenu: (
      <Carrousel
        vues={ETAPES}
        libelle="Les étapes d'une séance en classe"
        niveauDeTitre="h4"
        className="presentation__carrousel"
      />
    ),
  },
  {
    id: 'telephones',
    titre: 'Et si les téléphones sont permis',
    contenu: (
      <>
        <p>
          Si le règlement intérieur de ton établissement autorise le téléphone pour une activité en classe, chaque élève
          peut aussi répondre sur le sien. Il scanne le QR code affiché au tableau et choisit un pseudo.
        </p>
        <p>
          La réponse se révèle dès que tout le monde a répondu, et un classement apparaît à partir de 2 élèves. À la fin,
          l'écran montre les duels qui ont le plus trompé la classe. Pseudos et réponses sont effacés sous{' '}
          {effacementEnHeures} heures (<a href={ADRESSES.mentionsLegales}>mentions légales</a>).
        </p>
      </>
    ),
  },
  {
    id: 'debat',
    titre: 'De quoi faire parler la classe',
    contenu: (
      <>
        <p>Les duels sont tirés au hasard. Ces questions marchent avec tous.</p>
        <ul className="presentation__questions">
          <li>Quel duel t'a le plus surpris ? Qu'est-ce qui t'a induit en erreur ?</li>
          <li>Dans les duels joués, qu'est-ce qui émettait le plus : la fabrication, le transport ou l'usage ?</li>
          <li>Lequel de ces gestes serait le plus facile à changer pour toi ? Et le plus difficile ?</li>
          <li>Ces chiffres sont des moyennes françaises. Qu'est-ce qui pourrait les faire varier chez toi ?</li>
        </ul>
      </>
    ),
  },
  {
    id: 'chiffres',
    titre: "D'où viennent les chiffres",
    contenu: (
      <p>
        Tous les chiffres viennent d'<a href={IMPACT_CO2}>Impact <CO2 /></a>, le site de l'ADEME, l'Agence de la transition
        écologique. Ils comptent tout le cycle de vie d'un geste, de la fabrication à la fin de vie.
      </p>
    ),
  },
]

export function EcranClasse() {
  return (
    <PageDeLecture
      titre="Faire jouer une classe"
      chapo="Tu projettes dix duels entre deux gestes du quotidien, et la classe désigne celui qui émet le plus de CO2e. La réponse s'affiche, chiffres à l'appui. C'est gratuit, sans compte ni téléphone."
      parties={PARTIES}
      action={{ adresse: ADRESSES.animer, libelle: 'Animer une séance →' }}
    >
      <Renvoi adresse={ADRESSES.enSavoirPlus}>Les règles du jeu et le calcul des chiffres, dans En savoir plus →</Renvoi>
    </PageDeLecture>
  )
}
