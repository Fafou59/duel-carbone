import { CO2 } from '../composants/SigleCo2.tsx'
import { REGLES } from '../domaine/regles.ts'
import { IMPACT_CO2 } from '../liens.ts'
import { ADRESSES } from '../navigateur/adresse.ts'
import { Carrousel, type VueDuCarrousel } from '../composants/Carrousel.tsx'
import { PageDeLecture, Renvoi, type PartieDeLecture } from '../composants/PageDeLecture.tsx'
import { ImageDuel, ImageEcran, ImagePodium, ImageRejoindre } from './animation/images-du-carrousel.tsx'
import './PageDePresentation.css'

const { dureeMaxEnHeures, effacementEnHeures, participantsMax, participantsPourUnClassement } = REGLES.seance

/**
 * La Page de présentation pour les groupes d'adultes (/groupe) : comment animer une équipe, un atelier ou une
 * association avec le Mode animation. Même mise en forme que celle de la classe (EcranClasse.tsx). Décisions du
 * 13/12/2026 avec Fabien :
 * - **Avec téléphones d'abord** : chacun répond sur le sien, et le Classement apparaît dès 2 Participants. Le jeu à
 *   distance (écran partagé en visio, lien de la Séance) et sans téléphone (discussion collective) viennent ensuite,
 *   en quelques phrases, sans renvoyer à la page de la classe, qui parle d'élèves.
 * - **Des usages génériques** (atelier, réunion d'équipe, événement), sans nommer d'atelier en particulier.
 * - **Une phrase sur Kahoot**, que beaucoup d'animateurs connaissent : elle ne décrit que Duel Carbone, et dit sa
 *   limite (les Duels sont tirés au hasard, l'Animateur ne les choisit pas).
 * - **Les questions de la discussion** marchent quels que soient les Duels tirés, et ne mettent pas en cause
 *   l'organisation qui accueille la séance.
 * - Le déroulé reprend les quatre vues et les dessins de « Comment ça marche » (écran de création d'une Séance), avec
 *   des textes plus détaillés.
 *
 * Page fixe (src/pages-fixes) : rien ici ne lit `window` pendant l'affichage.
 */
const ETAPES: VueDuCarrousel[] = [
  {
    titre: "Affiche l'écran",
    texte: (
      <>
        Sur l'ordinateur relié à l'écran, ouvre <a href={ADRESSES.animer}>Animer une séance</a> et crée la séance. Elle
        reste ouverte {dureeMaxEnHeures} heures, crée-la le jour même.
      </>
    ),
    image: <ImageEcran />,
  },
  {
    titre: 'Fais entrer le groupe',
    texte:
      'Chacun scanne le QR code affiché, ou tape le code sur duelcarbone.fr/rejoindre, puis choisit un pseudo. Un pseudo déplacé se retire d\'un clic.',
    image: <ImageRejoindre />,
  },
  {
    titre: 'Lance les duels',
    texte:
      "Chacun répond sur son téléphone, sans chrono. La réponse se révèle dès que tout le monde a répondu, avec la part du groupe qui a trouvé. Beaucoup se sont trompés ? Ouvre le détail des émissions.",
    image: <ImageDuel />,
  },
  {
    titre: 'Découvrez le podium',
    texte: `Après le ${REGLES.nombreDeDuels}e duel, l'écran montre le classement final, les duels qui ont le plus trompé le groupe et un conseil. Lance alors la discussion avec les questions plus bas.`,
    image: <ImagePodium />,
  },
]

const PARTIES: PartieDeLecture[] = [
  {
    id: 'en-bref',
    titre: "Ce qu'il te faut",
    contenu: (
      <dl className="presentation__bref">
        <dt>Pour qui</dt>
        <dd>
          Un groupe d'adultes : une équipe au travail, un atelier, une association. Personne n'a besoin d'être un expert
          du GIEC pour jouer, c'est accessible à tous !
        </dd>
        <dt>Quand le jouer</dt>
        <dd>
          Pour ouvrir un atelier, une réunion d'équipe ou un événement : 10 minutes pour lancer la discussion.
        </dd>
        <dt>Durée</dt>
        <dd>
          10 à 20 minutes pour les {REGLES.nombreDeDuels} duels, selon le temps que tu laisses à chaque révélation.
        </dd>
        <dt>Matériel</dt>
        <dd>
          Un écran que tout le monde voit (vidéoprojecteur, télé) et un téléphone par personne, n'importe lequel,
          jusqu'à {participantsMax} participants. Ni compte, ni appli à installer. C'est gratuit. Ça se joue aussi{' '}
          <a href="#lecture-distance">à distance, ou sans téléphone</a>.
        </dd>
        <dt>Si tu connais Kahoot</dt>
        <dd>
          Le principe est le même, chacun répond sur son téléphone. Ici, les questions sont prêtes, avec les chiffres de
          l'ADEME, et la vitesse ne compte pas. Tu ne choisis pas les duels, ils sont tirés au hasard.
        </dd>
        <dt>Pour te faire une idée</dt>
        <dd>
          Joue le <a href={ADRESSES.jeu}>Duel du jour</a> : {REGLES.nombreDeDuels} duels en quelques minutes, comme ceux
          que verra ton groupe.
        </dd>
      </dl>
    ),
  },
  {
    id: 'deroule',
    titre: 'Dix duels, quatre temps',
    contenu: (
      <Carrousel
        vues={ETAPES}
        libelle="Les étapes d'une séance en groupe"
        niveauDeTitre="h4"
        className="presentation__carrousel"
      />
    ),
  },
  {
    id: 'distance',
    titre: 'À distance, ou sans téléphone',
    contenu: (
      <>
        <p>
          En télétravail, partage ton écran dans la visio. Les participants peuvent scanner le QR code et tu peux aussi
          coller le lien de la séance dans la conversation. Chacun l'ouvre sur son téléphone ou son ordinateur.
        </p>
        <p>
          S'il manque quelques téléphones, on joue à deux sur le même. Sans aucun téléphone, le groupe vote à main levée,
          ou en débat à voix haute. Crée la séance sans attendre personne : tu lances les duels et tu révèles toi-même
          chaque réponse. Le classement n'apparaît qu'à partir de {participantsPourUnClassement} participants.
        </p>
        <p>
          Pseudos et réponses sont effacés sous {effacementEnHeures} heures (
          <a href={ADRESSES.mentionsLegales}>mentions légales</a>).
        </p>
      </>
    ),
  },
  {
    id: 'discussion',
    titre: 'De quoi faire parler le groupe',
    contenu: (
      <>
        <p>Ces questions marchent quels que soient les duels tirés.</p>
        <ul className="presentation__questions">
          <li>Quel duel t'a le plus surpris ? Sur quoi tu t'es appuyé pour répondre ?</li>
          <li>L'écran de fin montre les duels qui ont le plus trompé le groupe. Pourquoi ceux-là, à ton avis ?</li>
          <li>Lequel de ces gestes te semble le plus facile à changer ? Et le plus difficile ?</li>
          <li>Ces chiffres sont des moyennes françaises. Qu'est-ce qui les ferait varier chez toi, ou dans ton travail ?</li>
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

export function EcranGroupe() {
  return (
    <PageDeLecture
      titre="Animer un groupe"
      chapo="Tu projettes dix duels entre deux gestes du quotidien, et chacun désigne sur son téléphone celui qui émet le plus de CO2e. Un classement suit chaque duel, puis le groupe en discute. C'est gratuit, sans compte ni appli."
      parties={PARTIES}
      action={{ adresse: ADRESSES.animer, libelle: 'Animer une séance →' }}
    >
      <Renvoi adresse={ADRESSES.enSavoirPlus}>Les règles du jeu et le calcul des chiffres, dans En savoir plus →</Renvoi>
    </PageDeLecture>
  )
}
