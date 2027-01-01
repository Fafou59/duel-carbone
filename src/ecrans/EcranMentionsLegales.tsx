import { CO2 } from '../composants/SigleCo2.tsx'
import { COMPTE } from '../domaine/compte.ts'
import { REGLES } from '../domaine/regles.ts'
import { HEURE_DU_RAPPEL, JOURS_DE_CONSERVATION } from '../domaine/rappel.ts'
import {
  CNIL_PLAINTE,
  CONTACT,
  GOATCOUNTER,
  IMPACT_CO2_DOC,
  MENTIONS_LEGALES_ADEME,
  TURNSTILE_VIE_PRIVEE,
} from '../liens.ts'
import { ADRESSES } from '../navigateur/adresse.ts'
import { PageDeLecture, Renvoi, type PartieDeLecture } from '../composants/PageDeLecture.tsx'

/** L'adresse de contact, en lien « mailto: » : on y écrit pour toute question ou demande sur ses données. */
const Contact = () => <a href={`mailto:${CONTACT}`}>{CONTACT}</a>

const { dureeMaxEnHeures, effacementEnHeures, longueurMaxDuPseudo } = REGLES.seance

/**
 * Les parties de la page, dans l'ordre : ce que le jeu garde de toi d'abord (c'est ce qu'on vient chercher), puis
 * pourquoi il en a le droit, ce que tu peux demander, qui l'édite, et à quelles conditions il reprend les données de
 * l'ADEME (décision de l'issue 111, variante A). Juste après « Ta vie privée », la Séance du Mode animation : le
 * serveur y garde des données personnelles, pour 24 heures au plus (ADR 0007, lot 4 : issue 137).
 * Puis le Rappel du matin (ADR 0008) : un abonnement que le serveur garde dans la durée, et seulement si le joueur le
 * demande (90 jours au plus après sa dernière visite). Enfin le compte facultatif (ADR 0009), avec ses
 * « Conditions du compte » : la base légale y est le contrat. Chaque phrase de cette partie a été vérifiée dans le code
 * le 12/12/2026 (serveur/compte.ts, serveur/progression.ts, migrations 0004 à 0006, navigateur/memoire.ts) : à revoir
 * si ce que garde le compte change.
 *
 * Les faits sur les prestataires ont été vérifiés le 27/11/2026 dans leurs pages officielles : GoatCounter
 * (goatcounter.com/help/privacy, /help/sessions : données chez Hetzner en Finlande et en Allemagne, adresse IP jamais
 * enregistrée) et Cloudflare (cloudflare.com/privacypolicy, /cloudflare-customer-dpa : sous-traitant, Data Privacy
 * Framework et clauses contractuelles types, pas de durée de conservation publiée). Pour le compte, vérifiés le
 * 11/12/2026, et le 30/12/2026 pour Scaleway : Scaleway (scaleway.com/en/docs/transactional-email/reference-content/
 * data-privacy : en France, sans pixel ni lien suivi, contenu effacé à la remise, adresse et objet gardés tant que le
 * domaine est actif, sans suppression possible même sur demande ; durée plus courte annoncée pour 2027), Turnstile
 * (cloudflare.com/turnstile-privacy-policy : sous-traitant pour la vérification, responsable de l'amélioration de sa
 * détection) et les copies de sécurité de la base D1 (30 jours au plus). Pour la Séance, vérifié le 01/01/2027 :
 * Cloudflare garde aussi 30 jours d'historique de la base d'un Durable Object (ADR 0007). À revoir s'ils changent.
 */
const PARTIES: PartieDeLecture[] = [
  {
    id: 'vie-privee',
    titre: 'Ta vie privée',
    contenu: (
      <>
        <p>
          Sans cookie, sauf celui du compte si tu en crées un (voir plus bas). Ton navigateur garde, sur cet appareil, ce dont le jeu a besoin : ton record, ta partie du jour (pour la reprendre ou revoir ton résultat), ta Survie et
          ton entraînement en cours (pour les reprendre au même duel), ton record de Survie et les boss thématiques déjà croisés (pour ne pas te
          les reposer trop tôt), ta série (les jours où tu as terminé le Duel du jour et ton score, tes jokers et les jours qu'ils ont protégés), les gestes
          que tu as découverts dans les duels (et ceux que ton carnet montrait à ta dernière visite, pour marquer les
          nouveaux), les derniers duels joués et les derniers conseils lus (pour ne pas te reposer les mêmes) et ton éventuel « Non merci » à
          l'invitation à installer le jeu, au rappel du matin ou à créer un compte et, sur Firefox, le fait que le jeu t'a déjà demandé de garder sa
          mémoire (pour ne pas te le redemander). Rien de tout cela n'est envoyé ailleurs, sauf
          ta progression si tu crées un compte (voir plus bas).
        </p>
        <p>
          Pour le rang du jour et la part des réponses identiques à la tienne, le jeu échange deux fois avec son serveur
          pendant ton Duel du jour. Au début, il lui demande, pour chacune des {REGLES.nombreDeDuels} paires de gestes,
          combien de réponses ont été données et combien étaient fausses. À la fin, il envoie une seule fois le numéro
          du duel et les {REGLES.nombreDeDuels} gestes que tu as choisis. Le serveur recalcule ton score et tes bonnes
          réponses, ajoute 1 au nombre de joueurs qui ont fait ce score ce jour-là, et ajoute ta réponse au total de
          chaque paire. C'est tout ce qu'il garde : pour chaque jour, combien de joueurs ont fait 0, 1…{' '}
          {REGLES.nombreDeDuels} ; pour chaque paire de gestes, combien de réponses et combien de fausses, tous jours
          confondus. Ni tes choix un par un, ni l'heure, ni ton adresse IP, ni aucun identifiant : personne, pas même
          nous, ne peut savoir qui a répondu quoi. Ces chiffres sont gardés chez Cloudflare, dans l'Union européenne.
          L'entraînement fait de même pour la part des réponses (ses {REGLES.nombreDeDuels} paires au début, ses{' '}
          {REGLES.nombreDeDuels} duels et tes choix à la fin), sans rien pour le rang du jour. La Survie aussi : la paire
          de chaque duel quand il arrive, puis ses duels et tes choix par {REGLES.nombreDeDuels}, et le reste à la fin.
          Sans réseau, le jeu marche tout autant.
        </p>
        <p>
          Pour que le jeu marche sans réseau (et s'installe sur ton écran d'accueil), ton navigateur garde aussi une
          copie de ses fichiers, environ 1,5 Mo : le code, les icônes et le calendrier des Duels du jour. Une nouvelle
          version du jeu la remplace d'elle-même, jamais en pleine partie. S'il manque un fichier, le jeu recharge la
          page une seule fois, et ton navigateur retient qu'il l'a fait jusqu'à ce que tu fermes l'onglet.
        </p>
        <p>
          Rien ne part sans toi : quand tu défies tes proches, c'est toi qui choisis où envoyer le texte. Il ne contient
          que ton score, une case verte ou rouge par duel et le lien du jeu (pour une Survie, le nombre de duels gagnés
          d'affilée), jamais le nom des gestes : il ne gâche pas la partie des autres. L'image à partager en Story est fabriquée sur ton appareil, avec les mêmes
          informations, et ne part que là où tu l'envoies.
        </p>
        <p>
          Le jeu est hébergé par Cloudflare : comme tout hébergeur, il reçoit les demandes de ton navigateur (dont ton
          adresse IP) pour t'envoyer les pages du jeu.
        </p>
        <p>
          Pour savoir si le jeu plaît, nous comptons les visites et quelques moments de jeu avec{' '}
          <a href={GOATCOUNTER}>GoatCounter</a>, une mesure d'audience sans cookie ni identifiant :
        </p>
        {/* Chaque événement de mesure.ts a sa ligne ici : EcranMentionsLegales.test.tsx le vérifie (issue 235). */}
        <ul className="lecture__liste" aria-label="Les moments comptés">
          <li>les parties lancées et terminées, leur durée approximative et « Rejouer » ;</li>
          <li>
            la longueur de ta série quand tu lances le Duel du jour, les jokers gagnés et le nombre de jours qu'ils ont
            protégés ;
          </li>
          <li>les Survies lancées et terminées, avec le nombre de duels gagnés d'affilée ;</li>
          <li>l'ouverture du carnet ;</li>
          <li>les partages, en texte ou en image, et le lien « En savoir plus » d'un conseil ;</li>
          <li>
            les invitations à installer le jeu, à activer le rappel du matin ou à créer un compte, et la réponse donnée
            (pour le rappel, aussi le blocage par le navigateur) ;
          </li>
          <li>l'ouverture du QR code sur ordinateur, et celle du jeu depuis un rappel ;</li>
          <li>
            les étapes du compte : formulaire affiché, code demandé, limite d'envois du jour atteinte, création,
            connexion, déconnexion, changement d'adresse, téléchargement et suppression ;
          </li>
          <li>
            les séances du mode animation créées, rejointes et terminées, avec leur nombre de participants ;
          </li>
          <li>les plantages du jeu, sans leur détail.</li>
        </ul>
        <p>
          GoatCounter ne donne que des chiffres agrégés. Il ne peut pas te suivre d'un site à l'autre et n'enregistre
          pas ton adresse IP. Il reçoit aussi la taille de ton écran. Le jeu ne lui envoie ni ton adresse mail,
          ni tes réponses, ni ton score, sauf celui d'une Survie. Si ton navigateur le bloque, le jeu marche tout autant.
        </p>
        <p>
          Si tu arrives par un lien marqué, comme le QR code ou un rappel du matin, le nom de ce lien est compté avec
          chaque partie que tu termines. Le jeu le garde le temps de ta visite, sans rien écrire sur ton appareil.
        </p>
      </>
    ),
  },
  {
    id: 'seance',
    titre: 'Pendant une séance du mode animation',
    contenu: (
      <>
        <p>
          Une séance fait jouer toute une salle en direct : l'animateur projette les duels, chacun répond sur son
          téléphone. Le serveur du jeu garde alors quelques données qui te concernent, pour {effacementEnHeures} heures
          au plus.
        </p>
        <p>
          Quand tu rejoins une séance, ton téléphone tire au hasard un jeton, qu'il garde dans ton navigateur et envoie
          avec chacune de tes réponses : il te rend ta place si la connexion se coupe ou si ton téléphone se met en
          veille. Il ne vaut que pour cette séance : il ne permet pas de te reconnaître d'une séance à l'autre. Le
          serveur de la séance garde ce jeton, tes réponses (pour ton score, le classement et la part de la salle) et
          le pseudo que tu choisis en entrant ({longueurMaxDuPseudo} caractères au plus) : toute la salle le voit sur
          l'écran commun, il n'a pas besoin d'être ton vrai nom, et l'animateur peut le retirer d'un clic. L'appareil de l'animateur garde de même son propre jeton, qui lui
          seul permet de faire avancer la séance. Jamais ton adresse IP.
        </p>
        <p>
          Ces données restent chez Cloudflare, dans l'Union européenne. La séance se ferme {dureeMaxEnHeures} heures
          après sa création, et tout est effacé du serveur au bout de {effacementEnHeures} heures. Les copies de sécurité
          de Cloudflare disparaissent ensuite en 30 jours au plus. Ne restent que des totaux sans nom : tes réponses
          s'ajoutent à la part des réponses fausses de chaque paire de gestes, comme dans une partie, et la mesure
          d'audience compte les séances créées, les participants qui les rejoignent et leur nombre à la fin.
        </p>
        <p>
          Le responsable de ces données est l'éditeur du jeu, pas l'animateur : il se sert d'un outil public et
          gratuit. Les jetons gardés sur ton téléphone et sur l'appareil de l'animateur sont strictement nécessaires
          pour jouer la séance que tu as choisi de rejoindre : la loi n'exige pas d'accord pour eux, il n'y a donc pas
          de bandeau à accepter.
        </p>
      </>
    ),
  },
  {
    id: 'rappel',
    titre: 'Si tu demandes le rappel du matin',
    contenu: (
      <>
        <p>
          Le rappel du matin est une notification envoyée chaque jour à {HEURE_DU_RAPPEL} h à ceux qui l'ont demandé. Le jeu
          confie alors à son serveur une donnée personnelle, et seulement si tu la demandes, en touchant
          « Activer le rappel » puis en autorisant les notifications.
        </p>
        <p>
          Ton navigateur reçoit alors de son service de notification une adresse d'envoi, propre à ce navigateur sur
          cet appareil, et deux clés de chiffrement. Le serveur garde cet « abonnement », et le jour où tu as ouvert le
          jeu pour la dernière fois (le jour seulement, pas l'heure) : à chaque ouverture, le jeu le lui renvoie.
          Rien d'autre : ni ton score, ni ta série, ni si tu as joué ce jour-là, ni ton adresse IP. Ces données sont
          gardées chez Cloudflare, dans l'Union européenne.
        </p>
        <p>
          Chaque matin, le serveur confie le rappel au service de notification de ton navigateur, qui le porte jusqu'à
          ton appareil : Apple (Safari, sur iPhone, iPad et Mac), Google (Chrome, et la plupart des navigateurs
          Android), Mozilla (Firefox) ou Microsoft (Edge sur ordinateur), des sociétés américaines. C'est ton
          navigateur qui le choisit, pas nous. Le message est chiffré : ce service voit l'adresse d'envoi et
          l'heure, mais ne peut pas le lire.
        </p>
        <p>
          L'abonnement est effacé dès que tu arrêtes le rappel (à la fin du Duel du jour, ou dans la page En savoir
          plus), dès que le service de notification le dit invalide (notifications coupées dans les réglages, jeu
          désinstallé), et au plus tard {JOURS_DE_CONSERVATION} jours après ta dernière ouverture du jeu. Il repose sur
          ton accord (article 6.1.a du RGPD), que tu retires en arrêtant le rappel ou en coupant les notifications.
        </p>
      </>
    ),
  },
  {
    id: 'compte',
    titre: 'Si tu crées un compte',
    contenu: (
      <>
        <p>
          Le compte est facultatif, et tout le jeu marche sans lui. Il sert à une seule chose : garder ta progression et
          te la rendre sur tous tes appareils. Aucune lettre d'information, aucune publicité.
        </p>
        <p>
          Le serveur garde ton adresse mail, le jour où tu as créé ton compte, celui de ta dernière visite (le jour
          seulement, pas l'heure) et ta progression : les gestes que tu as découverts, les jours où tu as terminé le
          Duel du jour, ton score et s'il a été compté dans le rang du jour (pour ne jamais te comparer à toi-même), ta
          meilleure série, tes records d'entraînement et de Survie, tes jokers et les jours qu'ils ont protégés. Il
          garde aussi les {REGLES.nombreDeDuels} duels et tes {REGLES.nombreDeDuels} réponses de ton dernier Duel du
          jour, pour afficher ton récapitulatif sur tes autres appareils : ils sont effacés le lendemain matin. Ni mot
          de passe, ni nom, ni adresse IP. Ces données sont gardées chez Cloudflare, dans l'Union européenne. Elles ne
          sont jamais reliées aux totaux du rang du jour ni de la part des réponses, qui restent sans nom même quand
          tu es connecté.
        </p>
        <p>
          Pour te connecter, tu reçois par mail un code valable {COMPTE.minutesDuCode} minutes. Le serveur n'en garde
          qu'une empreinte, et compte les codes envoyés dans la journée à ton adresse (
          {COMPTE.codesParJourEtParAdresse} au plus), pour que personne ne puisse remplir ta boîte. Ce code et ce
          compteur sont effacés le lendemain matin au plus tard. C'est pareil quand tu changes d'adresse : le code
          part à la nouvelle, et un avis à l'ancienne.
        </p>
        <p>
          Ces mails (le code, l'avis de changement d'adresse et celui qui précède la suppression d'un compte inactif)
          sont envoyés par Scaleway, une société française, depuis la France et pour notre compte. Ils ne
          contiennent aucune image, même cachée pour savoir si tu les as ouverts, et leurs liens mènent au jeu sans te
          suivre. Scaleway efface leur contenu dès
          que ta messagerie l'a accepté, ou au plus tard 15 jours après s'il n'a pas pu être remis (ses copies de
          sécurité, chiffrées, durent 7 jours de plus). Il garde en
          revanche un historique des envois, avec ton adresse, l'objet du mail (où figure le code, qui ne sert plus à
          rien après {COMPTE.minutesDuCode} minutes), sa date et s'il est bien arrivé, aussi longtemps que le jeu se
          sert de ce service. Supprimer ton compte n'efface pas cet historique, et Scaleway ne permet pas pour
          l'instant d'en retirer une adresse, même sur demande. Une question sur ces données ? Écris-nous (<Contact />).
        </p>
        <p>
          Quand tu ouvres le formulaire de connexion ou de changement d'adresse, et seulement là, Turnstile, un outil
          de Cloudflare, vérifie que tu n'es pas un robot. Il reçoit des informations techniques de ton navigateur,
          dont ton adresse IP. Cloudflare s'en sert pour notre compte, pour protéger le formulaire, mais aussi pour le
          sien, pour améliorer sa détection des robots : il en est alors lui-même responsable (
          <a href={TURNSTILE_VIE_PRIVEE}>ses explications, en anglais</a>).
        </p>
        <p>
          Une fois connecté, un cookie évite de te redemander un code à chaque visite. Il dure un an après ta dernière
          visite, ne sert qu'à te reconnaître sur ce site, et disparaît quand tu te déconnectes. Il est strictement
          nécessaire au compte que tu as demandé : la loi n'exige pas d'accord pour lui. Ton navigateur garde aussi un
          repère tiré au hasard, qui ne dit rien de toi : il sert seulement à ne jamais mélanger ta progression avec
          celle d'un autre compte. Te déconnecter efface ta progression de cet appareil : elle t'attend dans ton
          compte.
        </p>
        <p>
          <b>Conditions du compte.</b> Créer un compte, c'est nous demander de garder ta progression : ce contrat entre
          toi et l'éditeur du jeu est la base légale de ces données (article 6.1.b du RGPD). Le compte est gratuit.
          Utilise une adresse qui t'appartient, et ne donne jamais ton code : Duel Carbone ne te le demandera pas. Si tu
          as moins de 15 ans, parles-en d'abord à un parent.
        </p>
        <p>
          Dans « Mon compte », tu peux télécharger ta progression (un fichier lisible), changer d'adresse, et
          supprimer ton compte à tout moment : ses données sont aussitôt effacées du serveur, et les copies de sécurité
          de Cloudflare disparaissent en 30 jours au plus. Ton appareil garde sa progression. Sans visite pendant 2
          ans, le compte est supprimé, après un mail envoyé un mois avant ; le serveur retient le jour de cet envoi, et
          l'oublie dès ta visite suivante.
        </p>
      </>
    ),
  },
  {
    id: 'base-legale',
    titre: 'Qui est responsable, et sur quelle base',
    contenu: (
      <>
        <p>
          Le responsable du traitement est l'éditeur du jeu, Fabien Lesage (<Contact />). Ce que ton navigateur garde
          sur ton appareil sert seulement à faire marcher le jeu et ne nous est jamais envoyé, sauf ta progression si tu crées
          un compte. Les totaux du rang du
          jour et de la part des réponses ne permettent de reconnaître personne : ce ne sont pas des données
          personnelles.
        </p>
        <p>
          Pendant une séance du mode animation, le serveur garde aussi ton pseudo, tes réponses et ton jeton,{' '}
          {effacementEnHeures} heures au plus ; l'abonnement au rappel du matin si tu l'as demandé, sur ton accord, et
          ton compte si tu en as créé un, sur le contrat qui nous lie (voir plus haut). Il reste enfin ton adresse IP, que deux prestataires
          voient passer. Cloudflare, l'hébergeur, la reçoit pour t'envoyer les pages du jeu et protéger le site des
          attaques : il agit pour notre compte, et le jeu lui-même ne la garde pas. GoatCounter, la mesure d'audience, s'en sert quelques heures au plus, en mémoire, pour ne pas
          compter deux fois la même visite et en déduire ton pays, sans jamais l'enregistrer.
        </p>
        <p>
          Tout le reste repose sur notre intérêt légitime (article 6.1.f du RGPD) : faire marcher et protéger le site, y
          compris la séance que tu as rejointe, et savoir s'il plaît pour l'améliorer. La mesure d'audience ne dépose rien sur ton appareil, ni cookie ni autre
          trace : elle ne demande donc pas ton accord.
        </p>
        <p>
          Les chiffres de GoatCounter sont gardés en Finlande et en Allemagne, dans l'Union européenne. Cloudflare,
          société américaine, peut traiter les demandes de ton navigateur hors de l'Union européenne, notamment aux
          États-Unis : ce transfert est encadré par le Data Privacy Framework entre l'Union européenne et les
          États-Unis, auquel Cloudflare adhère, et par les clauses contractuelles types de la Commission européenne.
          Cloudflare garde ses journaux pour une durée limitée, qu'il ne précise pas.
        </p>
      </>
    ),
  },
  {
    id: 'droits',
    titre: 'Tes droits, et la CNIL',
    contenu: (
      <>
        <p>
          Tu peux demander à accéder aux données qui te concernent, à les faire corriger ou effacer, à en limiter
          l'usage ou t'y opposer, en écrivant à <Contact />. En dehors d'une séance du mode animation, effacée au
          bout de {effacementEnHeures} heures, de l'abonnement au rappel du matin, que tu effaces toi-même en
          arrêtant le rappel, et de ton compte si tu en as créé un, que tu peux supprimer toi-même, le jeu ne garde rien qui permette de te reconnaître : il n'y aura le plus souvent rien
          à retrouver. Pour effacer ce que garde ton navigateur, il suffit de vider les
          données du site dans ses réglages.
        </p>
        <p>
          Si tu estimes que tes droits ne sont pas respectés (sans réponse de notre part sous un mois, par exemple), tu
          peux adresser une réclamation à la CNIL, la Commission nationale de l'informatique et des libertés : en ligne
          (<a href={CNIL_PLAINTE}>adresser une plainte à la CNIL</a>), ou par courrier, au Service des plaintes de la
          CNIL, 3 place de Fontenoy, 75007 Paris.
        </p>
      </>
    ),
  },
  {
    id: 'editeur',
    titre: 'Éditeur et hébergeur',
    contenu: (
      <>
        <p>
          Éditeur et directeur de la publication : Fabien Lesage. Contact : <Contact />.
        </p>
        <p>Hébergeur : Cloudflare, Inc., 101 Townsend St, San Francisco, CA 94107, États-Unis, +1 650 319 8930.</p>
        <p>
          Duel Carbone est un projet personnel, gratuit et sans publicité, sans lien avec l'ADEME, dont il réutilise
          les données en citant leur source.
        </p>
      </>
    ),
  },
  {
    id: 'donnees-ademe',
    titre: "Les données de l'ADEME",
    contenu: (
      <>
        <p>
          Les empreintes carbone du jeu sont des <a href={IMPACT_CO2_DOC}>chiffres de l'ADEME</a>, publiés sur son site
          Impact <CO2 />. L'ADEME en autorise la réutilisation non commerciale et pédagogique, à condition d'en respecter
          le sens et d'en citer l'origine et la date (
          <a href={MENTIONS_LEGALES_ADEME}>mentions légales d'Impact <CO2 /></a>). Ils restent sa propriété.
        </p>
        <p>
          Les valeurs affichées sont celles de l'ADEME pour une consommation en France, avec notamment le mix
          électrique français : les émissions d'un même geste peuvent être différentes dans un autre pays.
        </p>
      </>
    ),
  },
]

/** La page « Mentions légales et vie privée » (#mentions-legales) : ce que le jeu garde de toi, et qui l'édite. */
export function EcranMentionsLegales() {
  return (
    <PageDeLecture
      titre="Mentions légales et vie privée"
      chapo="Ce que le jeu garde de toi, pourquoi il en a le droit, ce que tu peux demander, et qui l'édite."
      parties={PARTIES}
    >
      <Renvoi adresse={ADRESSES.enSavoirPlus}>Pourquoi ce jeu, ses règles et d'où viennent ses chiffres →</Renvoi>
    </PageDeLecture>
  )
}
