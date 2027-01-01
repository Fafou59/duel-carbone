import { CO2, CO2e } from '../composants/SigleCo2.tsx'
import { direCo2 } from '../composants/dire-co2.tsx'
import { CONSEILS } from '../donnees/conseils.ts'
import { CONSEILS_RECENTS } from '../domaine/conseils.ts'
import { GESTES_CALCULES, gesteCalcule, INSTANTANE } from '../donnees/index.ts'
import { formaterDate, formaterEmpreinte } from '../domaine/format.ts'
import { REGLES } from '../domaine/regles.ts'
import { HEURE_DU_RAPPEL } from '../domaine/rappel.ts'
import { MEMOIRE_DU_CALENDRIER } from '../domaine/calendrier.ts'
import { DUELS_PAR_PALIER } from '../domaine/survie.ts'
import { PARTIES_MEMORISEES } from '../navigateur/taille-memoire.ts'
import { APPELS, DATE_DU_DECOMPTE, DEBUT_DU_PROJET, HYPOTHESES, JETONS } from '../donnees/empreinte-ia.ts'
import { empreinteDeLaCreation } from '../domaine/empreinte-ia.ts'
import {
  ADEME,
  CONTACT,
  DEPOT,
  FLUENT_EMOJI,
  GALERIE_IMPACT_CO2,
  IMPACT_CO2,
  MENTIONS_LEGALES_ADEME,
  METHODE_EMPREINTE_IA,
} from '../liens.ts'
import { ADRESSES } from '../navigateur/adresse.ts'
import { DefinitionCo2e } from '../composants/Co2e.tsx'
import { GuideInstallation } from '../composants/InvitationInstallation.tsx'
import { ReglageRappel } from '../composants/InvitationRappel.tsx'
import { PageDeLecture, Renvoi, type PartieDeLecture } from '../composants/PageDeLecture.tsx'
import { SeulementDansLeNavigateur } from '../composants/SeulementDansLeNavigateur.tsx'

/** Un nombre à la française, jusqu'à deux décimales : « 0,12 », « 1,25 », « 500 ». */
const nombre = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n)

/**
 * Tout ce que cette page affiche de chiffré est lu dans les données (Instantané, catalogue, règles) :
 * si l'ADEME met ses valeurs à jour ou si une règle change, la page suit d'elle-même.
 */
const DATE_INSTANTANE = formaterDate(INSTANTANE.dateImport)
// Les Gestes construits à partir des fiches de l'ADEME : l'Easter Egg, estimé hors ADEME, n'en fait pas partie.
const GESTES_ADEME = GESTES_CALCULES.filter((g) => !g.horsAdeme)
const NOMBRE_DE_GESTES = GESTES_ADEME.length
const NOMBRE_DE_RESERVES = GESTES_ADEME.filter((g) => g.seulementEnDuelThematique).length
const NOMBRE_DE_FICHES = new Set(GESTES_ADEME.map((g) => g.equivalent.slug)).size

/** La fréquence des Duels ★, lue dans les règles : « une Partie sur deux », « 30 % des Parties »… */
const FREQUENCE_THEMATIQUE =
  REGLES.probabiliteDuelThematique === 0.5
    ? 'une partie sur deux'
    : `${nombre(REGLES.probabiliteDuelThematique * 100)} % des parties`
/** Et dans le Duel du jour : « 2 jours sur 3 », « 70 % des jours »… */
const FREQUENCE_THEMATIQUE_DU_JOUR =
  Math.abs(REGLES.duelDuJour.probabiliteDuelThematique - 2 / 3) < 1e-9
    ? '2 jours sur 3'
    : `${nombre(REGLES.duelDuJour.probabiliteDuelThematique * 100)} % des jours`

// Les exemples : un aliment (le calcul), un appareil (la durée d'utilisation), un vol (les traînées de condensation).
const STEAK = gesteCalcule('steak-boeuf')
const TELEVISION = gesteCalcule('television')
const NEW_YORK = gesteCalcule('paris-new-york')
const trainees = NEW_YORK.etapes.find((e) => e.libelle === 'Traînées de condensation')
const PART_DES_TRAINEES = trainees ? Math.round((trainees.valeur / NEW_YORK.empreinte) * 100) : null

// L'empreinte de la création du jeu par IA (domaine/empreinte-ia.ts), arrondie au kilo : c'est une estimation.
const kgIa = (h: keyof typeof HYPOTHESES) => Math.round(empreinteDeLaCreation(JETONS, HYPOTHESES[h]).kgCo2e)
// Un Geste de l'ADEME qui émet presque autant, pour la situer (geste-ia.test.ts prévient si l'écart grandit).
const JEAN = gesteCalcule('jean')

// L'exemple de calcul d'un Conseil : 2 repas au bœuf par semaine devenus végétariens, avec les valeurs de l'Instantané.
const REPAS_BOEUF = gesteCalcule('repas-boeuf')
const REPAS_VEGETARIEN = gesteCalcule('repas-vegetarien')
const ECONOMIE_VEGETARIENNE = 2 * 52 * (REPAS_BOEUF.empreinte - REPAS_VEGETARIEN.empreinte)

const PREMIERE_TRANCHE = REGLES.tranchesParDuel[0]
const DERNIERE_TRANCHE = REGLES.tranchesParDuel[REGLES.tranchesParDuel.length - 1]

// La Survie (PRD docs/prd-survie.md), lue dans les règles : ses Paliers, et ses Boss ★ (« 4 fois sur 10 »).
const PALIERS_DE_SURVIE = REGLES.survie.paliers
const DERNIER_PALIER = PALIERS_DE_SURVIE[PALIERS_DE_SURVIE.length - 1]
const BOSS_THEMATIQUE = `${nombre(REGLES.survie.probabiliteBossThematique * 10)} fois sur 10`
const enOu = (difficultes: readonly string[]) => difficultes.join(' ou ')

const UNITE_DU_STEAK = STEAK.equivalent.unite ?? 'unité'

/**
 * Les parties de la page, dans l'ordre : le jeu d'abord (pourquoi, ses règles, ses Conseils), puis ses chiffres et
 * leur méthode, l'installation, ce qu'il a coûté et le projet. Ce que le jeu garde de toi, et les mentions légales, sont
 * sur leur propre page (EcranMentionsLegales.tsx).
 */
const PARTIES: PartieDeLecture[] = [
  {
    id: 'pourquoi',
    titre: 'Pourquoi Duel Carbone ?',
    contenu: (
      <>
        <p>
          On estime très mal l'empreinte carbone de nos gestes du quotidien. On surestime ce qui se voit (un emballage,
          un mail) et on sous-estime ce qui ne se voit pas (la viande, la fabrication d'un smartphone, l'avion).
        </p>
        <p>
          Les bons chiffres existent : l'ADEME les publie. Mais un chiffre lu dans un tableau s'oublie vite. Duel Carbone mise sur le jeu. Tu choisis entre deux gestes, puis tu découvres la réponse et d'où vient l'écart. On apprend en se
          trompant, sans leçon de morale.
        </p>
        <p>
          C'est un jeu gratuit, sans publicité ni pistage : un projet indépendant, pour que chacun
          sache où portent ses efforts.
        </p>
      </>
    ),
  },
  {
    id: 'regles',
    titre: 'Les règles du jeu',
    contenu: (
      <>
        <p>
          Chaque jour, le Duel du jour propose la même partie à tous les joueurs. Elle change à minuit, heure
          de Paris, et ne se joue qu'une fois. Ses duels sont tirés à l'avance, selon les mêmes règles que
          l'entraînement, que tu peux rejouer à volonté. Un même duel ne revient pas avant{' '}
          {MEMOIRE_DU_CALENDRIER} jours dans le Duel du jour, ni avant {PARTIES_MEMORISEES} parties à l'entraînement,
          qui évite aussi les Duels du jour récents.
        </p>
        <p>
          Une partie est terminée dès ta dernière réponse : ton score compte, même si tu fermes le jeu juste après. Un
          Duel du jour commencé avant minuit peut se finir jusqu'à {REGLES.apresMinuit.heureLimite} h du matin, et il
          compte pour la veille. Et si tu fermes le jeu en pleine partie, tu la retrouves où tu en étais.
        </p>
        <p>
          Une partie, c'est {REGLES.nombreDeDuels} duels, sans chrono, de plus en plus serrés. Au duel 1, l'un des
          deux gestes émet entre {nombre(PREMIERE_TRANCHE.min)} et {nombre(PREMIERE_TRANCHE.max)} fois plus que
          l'autre ; au duel {REGLES.nombreDeDuels}, entre {nombre(DERNIERE_TRANCHE.min)} et{' '}
          {nombre(DERNIERE_TRANCHE.max)} fois seulement. Jamais moins de {nombre(REGLES.plancher)} fois : en dessous,
          l'écart pourrait tenir dans la marge d'erreur des données.
        </p>
        <p>
          Le Duel du jour contient un duel ★ {FREQUENCE_THEMATIQUE_DU_JOUR}, et jamais plus de{' '}
          {REGLES.duelDuJour.joursMaxSansDuelThematique} jours de suite sans : un piège choisi à la main pour ce
          qu'il nous apprend, annoncé quand tu arrives dessus, et expliqué après ta réponse. Et chacun revient à son
          tour, une fois que tous les autres sont passés. À l'entraînement, c'est {FREQUENCE_THEMATIQUE}, et jamais
          plus de {REGLES.partiesMaxSansDuelThematique} parties de suite sans. Un duel ★ prend la place que lui
          donne son écart : un piège serré tombe en fin de partie. Certains gestes, comme l'eau du robinet ou les
          recherches sur le web, ne servent qu'à ces duels.
        </p>
        <p>
          Quelques duels ★ comparent des secteurs entiers, sur un an en France : le numérique, les voitures, les
          bovins… Ce sont des cas pratiques de l'ADEME, dont le périmètre est rappelé sous leur nom. Ils ne sont pas
          tous mesurés de la même façon : le numérique compte la fabrication des appareils, où qu'ils soient
          fabriqués, alors que les autres sont des inventaires des émissions en France.
        </p>
        <p>
          Chaque Duel du jour terminé fait grandir ta série : le nombre de Duels du jour joués d'affilée. Si tu manques
          un jour, elle retombe à zéro, sauf si un joker la protège. Tu gagnes un joker tous les{' '}
          {REGLES.serie.palierDuJoker} jours de série ({REGLES.serie.palierDuJoker}, {2 * REGLES.serie.palierDuJoker},{' '}
          {3 * REGLES.serie.palierDuJoker} jours…), et tu peux en garder {REGLES.serie.jokersMaximum}. Il sert tout seul,
          un par jour manqué, et seulement s'il sauve ta série : si tu manques plus de jours que tu n'as de jokers, elle
          repart de zéro et tes jokers restent pour la suivante. Un jour protégé ne casse pas la série, mais ne la fait
          pas avancer : 10 jours joués, un jour protégé puis un jour joué, cela fait 11. Ta série et tes jokers sont
          gardés dans ton navigateur, et dans ton compte si tu en as un.
        </p>
        <p>
          Une fois ton Duel du jour joué, le rang du jour te dit où tu te situes : « Tu as fait mieux ou autant que
          x % des joueurs jusqu'ici ». Il compare ton score à celui des autres joueurs du jour, sans toi, et
          bouge au fil de la journée. Il n'apparaît qu'à partir de {REGLES.rangDuJour.joueursMinimum} joueurs dans la
          journée. Seule ta première partie du jour compte : une par appareil, ou une pour tous tes appareils si tu es
          connecté à ton compte. Finie après minuit, elle entre
          dans le rang de la veille jusqu'à {REGLES.apresMinuit.heureLimite} h du matin. L'entraînement n'a pas de rang.
        </p>
        <p>
          Dans le Duel du jour comme à l'entraînement, chaque réponse dévoile aussi la part des réponses identiques à la
          tienne : « 72&nbsp;%
          comme toi », avec une petite barre. Si tu as trouvé, c'est la part des bonnes réponses ; si tu t'es trompé,
          celle des réponses fausses. Elle compte toutes les réponses données à cette paire de gestes, quel que soit le
          jour, dans un sens ou dans l'autre (le jean face au pull, ou le pull face au jean). Ce sont des réponses et
          non des joueurs : on peut retomber sur une même paire. Elle n'apparaît qu'à partir de{' '}
          {REGLES.tauxDErreur.reponsesMinimum} réponses.
        </p>
      </>
    ),
  },
  {
    id: 'survie',
    titre: 'La Survie',
    contenu: (
      <>
        <p>
          La Survie enchaîne les duels jusqu'à ta première erreur : ton score est le nombre de duels gagnés d'affilée.
          Les duels vont par paliers : {DUELS_PAR_PALIER - 1} duels de plus en plus serrés, puis un boss, le{' '}
          {DUELS_PAR_PALIER}e duel. Réussis-le pour passer au palier suivant. Le palier 1 commence par les duels les plus
          faciles d'une partie ; au palier {PALIERS_DE_SURVIE.length}, qui se répète tant que tu ne te trompes pas, les
          duels sont aussi serrés que les derniers d'une partie.
        </p>
        <p>
          Le boss est un duel ★ {BOSS_THEMATIQUE}, de difficulté {enOu(PALIERS_DE_SURVIE[0].bossThematique)} aux premiers
          paliers, {enOu(DERNIER_PALIER.bossThematique)} ensuite : chacun revient à son tour. Sinon, c'est un duel tiré
          au hasard, plus serré que ceux de son palier. Une même paire de gestes ne revient jamais dans une Survie.
        </p>
        <p>
          Si tu fermes le jeu, ta Survie t'attend : elle reprend au même duel. Ton record, en duels d'affilée, est
          gardé au même endroit que ta série. La Survie ne compte ni pour ta série ni pour le rang du jour, mais
          ses réponses s'ajoutent à la part des réponses de chaque paire de gestes, comme celles de l'entraînement.
        </p>
      </>
    ),
  },
  {
    id: 'conseils',
    titre: 'Les conseils de fin de partie',
    contenu: (
      <>
        <p>
          À la fin de chaque partie, un conseil propose une action concrète, liée à un geste de ta partie, de
          préférence à un duel que tu as raté. Le jeu en compte {CONSEILS.length}, écrits par Duel Carbone : l'ADEME
          publie des idées pour agir, mais pas de conseil chiffré pour chaque geste. Un même conseil ne revient pas
          avant {CONSEILS_RECENTS} parties.
        </p>
        <p>
          Leurs chiffres ne sont jamais écrits à la main : ils sont calculés avec les mêmes valeurs de l'ADEME que les
          duels, pour ne jamais les contredire. Seules les hypothèses sont notre choix (2 repas par semaine, 10 km
          pour aller au travail, 220 jours de travail par an…), et elles sont écrites dans le texte. Par exemple :
        </p>
        <p className="lecture__formule">
          2 repas × 52 semaines × ({direCo2(formaterEmpreinte(REPAS_BOEUF.empreinte))} pour un repas avec du bœuf −{' '}
          {direCo2(formaterEmpreinte(REPAS_VEGETARIEN.empreinte))} pour un repas végétarien) ={' '}
          {direCo2(formaterEmpreinte(ECONOMIE_VEGETARIENNE))} de moins par an
        </p>
        <p>
          Le conseil l'arrondit (« environ {direCo2(formaterEmpreinte(Math.round(ECONOMIE_VEGETARIENNE / 10) * 10))} ») et
          renvoie vers une page de l'ADEME pour aller plus loin : une action de Nos Gestes Climat, ou les questions
          fréquentes d'Impact <CO2 />. Les liens vers les actions de Nos Gestes Climat sont faits avec l'accord de l'ADEME.
        </p>
      </>
    ),
  },
  {
    // Le Carnet des Gestes (issue 208) : ce qui le remplit, ce qu'il montre, où il est gardé.
    id: 'carnet',
    titre: 'Le carnet des gestes',
    contenu: (
      <>
        <p>
          Chaque duel joué range ses deux gestes dans ton carnet, que tu aies trouvé ou non. Le carnet garde ce que tu
          as appris, pas ton score.
        </p>
        <p>
          Touche un geste découvert pour revoir sa fiche, avec son empreinte, d'où viennent ses émissions et sa page sur
          Impact <CO2 />. Les autres restent en ombre. Certains ne sortent que dans les duels ★, il faudra de la patience
          pour tout voir.
        </p>
        <p>
          Une séance du mode animation ne remplit pas le carnet. Il vit dans ton navigateur, et dans ton compte si tu
          en as un.
        </p>
        <p>
          <a href={ADRESSES.carnet}>Ouvrir mon carnet</a>
        </p>
      </>
    ),
  },
  {
    id: 'animation',
    titre: 'Jouer à plusieurs : le mode animation',
    contenu: (
      <>
        <p>
          Pour un atelier, une Fresque du Climat ou une réunion d'équipe, le mode animation fait jouer toute une salle
          en direct. L'animateur crée une séance depuis son ordinateur ou son téléphone et la projette
          (ou pose son téléphone au milieu de la table) : jusqu'à{' '}
          {REGLES.seance.participantsMax} participants la rejoignent avec leur téléphone, en scannant un QR code, en
          ouvrant le lien de la séance ou en tapant son code. Il lance chaque duel, sans chrono ; la réponse se révèle dès que tout le monde a répondu, ou
          plus tôt s'il le décide : chacun voit alors s'il a trouvé, et la part de la salle qui a répondu comme lui. Sans
          aucun téléphone, la séance sert aussi de discussion collective : la salle débat de chaque duel à voix haute.
        </p>
        <p>
          Une séance compte {REGLES.nombreDeDuels} duels, tirés comme ceux de l'entraînement, du plus facile au plus serré,
          avec toujours un duel ★. Chacun prend un pseudo, et à partir de {REGLES.seance.participantsPourUnClassement}{' '}
          participants le classement s'affiche entre les duels, puis à la fin avec les médailles. Les ex aequo partagent
          leur rang, et le suivant compte tous ceux qui le précèdent : après deux premiers, on est 3e. L'or va au rang 1,
          l'argent au rang 2, le bronze au rang 3. La vitesse de réponse ne compte pas.
        </p>
        <p>
          Une séance ne compte ni pour ta série, ni pour ton record ; ses réponses s'ajoutent à la part des réponses de
          chaque paire de gestes, comme celles d'une partie.
        </p>
        <p>
          <a href={ADRESSES.animer}>Animer une séance</a>. Ce qu'une séance garde, et combien de temps : voir les{' '}
          <a href={ADRESSES.mentionsLegales}>Mentions légales et vie privée</a>.
        </p>
      </>
    ),
  },
  {
    id: 'chiffres',
    titre: "D'où viennent les chiffres",
    contenu: (
      <>
        <p>
          Toutes les empreintes carbone viennent de l'ADEME, l'Agence de la transition écologique : un établissement public,
          qui aide l'État, les entreprises et les citoyens à identifier et réduire leurs émissions de gaz à effet de serre
          (<a href={ADEME}>les missions de l'ADEME</a>).
        </p>
        <p>
          Parmi ses outils, <a href={IMPACT_CO2}>Impact <CO2 /></a> mesure l'empreinte des objets et des gestes du
          quotidien tout au long de leur cycle de vie.
        </p>
        <p>
          Le jeu en garde une copie datée, mise à jour à la main : {NOMBRE_DE_GESTES} gestes (dont {NOMBRE_DE_RESERVES}{' '}
          réservés aux duels ★), construits à partir de {NOMBRE_DE_FICHES} fiches de l'ADEME.
        </p>
        <p className="lecture__citation">Source : ADEME, Impact <CO2 />, données du {DATE_INSTANTANE}.</p>
        <p>
          L'ADEME autorise la réutilisation non commerciale et pédagogique de ses informations, à condition d'en
          respecter le sens et d'en citer l'origine et la date (<a href={MENTIONS_LEGALES_ADEME}>mentions légales
          d'Impact <CO2 /></a>). Les données restent la propriété de l'ADEME. Duel Carbone est un projet indépendant : il
          n'est pas édité par l'ADEME.
        </p>
        {/* En texte seul : les logos de l'ADEME et d'Impact CO2 ne se reproduisent pas sans son accord écrit. */}
        <p>
          Duel Carbone figure dans la <a href={GALERIE_IMPACT_CO2}>galerie des exemples d'Impact <CO2 /></a> (ADEME),
          catégorie Associations, parmi les sites qui utilisent ses données. Ce n'est pas un partenariat avec l'ADEME.
        </p>
      </>
    ),
  },
  { id: 'co2e', titre: "L'unité : le CO2e", contenu: <DefinitionCo2e niveau="h4" /> },
  {
    id: 'calcul',
    titre: 'Le calcul : geste = équivalent × quantité',
    contenu: (
      <>
        <p>
          L'ADEME donne une valeur par unité : par kg pour un aliment, par km et par passager pour un trajet, par
          objet pour un appareil. Pour comparer des choses parlantes, le jeu multiplie cette valeur par une quantité
          réaliste. Par exemple :
        </p>
        <p className="lecture__formule">
          {STEAK.titre} ({STEAK.sousTitre}) = {nombre(STEAK.quantite)} {UNITE_DU_STEAK} ×{' '}
          {direCo2(formaterEmpreinte(STEAK.equivalent.valeur))} par {UNITE_DU_STEAK} = {direCo2(formaterEmpreinte(STEAK.empreinte))}
        </p>
        <p>
          La valeur par unité est toujours celle de l'ADEME, sans retouche : seule la quantité est notre choix, et
          chaque geste l'affiche sous son nom. Après chaque duel, un lien mène à la fiche ADEME de chaque geste ; ici,
          la <a href={STEAK.equivalent.url}>fiche ADEME du bœuf</a>.
        </p>
      </>
    ),
  },
  {
    id: 'objets',
    titre: "Les objets : la durée d'utilisation retenue par l'ADEME",
    contenu: (
      <>
        <p>
          Pour un appareil ou un vêtement, l'empreinte compte sa fabrication, sa fin de vie et son usage pendant la
          durée d'utilisation retenue par l'ADEME
          {TELEVISION.usage && ` (par exemple ${TELEVISION.usage.dureeAns} ans pour une télévision)`}. Le jeu reprend
          ces durées telles quelles et les affiche sous le nom de l'objet.
        </p>
      </>
    ),
  },
  {
    id: 'reglages',
    titre: "Les réglages : ceux de l'ADEME, par défaut",
    contenu: (
      <>
        <p>
          Impact <CO2 /> permet d'ajuster certains calculs, comme le nombre de passagers d'une voiture ou l'effet des
          traînées de condensation des avions. Le jeu garde toujours les réglages par défaut de l'ADEME : l'avion
          compte donc l'effet de ses traînées
          {PART_DES_TRAINEES !== null && ` (${PART_DES_TRAINEES} % de l'empreinte d'un Paris–New York)`}. Un trajet
          compte toujours la part d'une seule personne : en covoiturage à 4, ta part est un quart du trajet.
        </p>
        <p>
          Une seule exception, pour comparer un film en streaming et un film téléchargé : le streaming est compté sans
          la construction de l'écran, comme le permet le calculateur d'Impact <CO2 />, car l'ADEME ne la compte pas non
          plus pour le téléchargement.
        </p>
        <p>
          L'électricité, enfin, est celle de la France. Pour tout ce qui en consomme pendant son usage (appareils,
          numérique, chauffage électrique, train, voiture électrique…), l'ADEME compte le mix électrique moyen
          français, l'un des moins carbonés d'Europe grâce au nucléaire et aux renouvelables. Dans un pays où
          l'électricité vient davantage du charbon ou du gaz, les mêmes gestes émettent plus, parfois plusieurs fois plus. Les chiffres du jeu valent pour la France.
        </p>
      </>
    ),
  },
  {
    id: 'rappel',
    titre: 'Le rappel du matin',
    contenu: (
      <>
        <p>
          Chaque jour à {HEURE_DU_RAPPEL} h, heure de Paris, le rappel du matin t'annonce par une notification que le nouveau duel du
          jour est prêt : « Duel Carbone n° … – C'est l'heure du Duel Carbone ! ⚔️ ». Le même pour tous, il ne
          dévoile rien des duels, et un toucher ouvre le jeu. S'il n'a pas pu t'arriver avant minuit (téléphone
          éteint), il disparaît : tu ne recevras jamais l'annonce du duel de la veille.
        </p>
        <p>
          Tu le demandes toi-même, à la fin du Duel du jour ou ici, et tu l'arrêtes quand tu veux. Sur iPhone et
          iPad, il faut d'abord installer le jeu sur l'écran d'accueil. Pour l'envoyer, le serveur garde l'adresse de
          notification de ton appareil, sans rien savoir de tes parties : le détail est dans les{' '}
          <a href={ADRESSES.mentionsLegales}>Mentions légales et vie privée</a>.
        </p>
        <SeulementDansLeNavigateur>
          <ReglageRappel />
        </SeulementDansLeNavigateur>
      </>
    ),
  },
  {
    id: 'compte',
    titre: 'Le compte, pour retrouver ta progression',
    contenu: (
      <>
        <p>
          Sans compte, le jeu garde ta progression dans ton navigateur : ta série, tes jokers, tes records, ton carnet
          de gestes. Elle disparaît si tu vides ce navigateur, et ne te suit pas sur un autre appareil. Le compte,
          facultatif, la garde pour toi et te la rend partout : sur ton téléphone, ton ordinateur ou le jeu installé.
        </p>
        <p>
          Pas de mot de passe : tu donnes ton adresse mail et tu reçois un code. Un joker t'est offert à
          la création du compte. Dans « Mon compte », tu peux télécharger ta progression, changer d'adresse ou
          supprimer ton compte à tout moment. Ce que garde le serveur, et combien de temps, est dans les{' '}
          <a href={ADRESSES.mentionsLegales}>Mentions légales et vie privée</a>.
        </p>
        <p>
          <a href={ADRESSES.compte}>Retrouver ma progression</a>
        </p>
      </>
    ),
  },
  {
    id: 'installer',
    titre: 'Jouer hors ligne : installer le jeu',
    contenu: (
      <>
        <p>
          Pour ne manquer aucun Duel du jour, installe Duel Carbone sur l'écran d'accueil de ton téléphone : il
          s'ouvre en une touche, en plein écran, comme une appli. Il fonctionne aussi hors ligne : une fois le jeu
          ouvert, plus besoin de réseau pour jouer (dans le métro, en avion…). Rien à télécharger depuis un magasin
          d'applications. Sur iPhone et iPad, le jeu installé ne voit pas la mémoire de Safari : si tu as une
          progression à garder, connecte-toi d'abord à ton compte.
        </p>
        <SeulementDansLeNavigateur>
          <GuideInstallation />
        </SeulementDansLeNavigateur>
      </>
    ),
  },
  {
    id: 'empreinte',
    titre: "L'empreinte de ce jeu",
    contenu: (
      <>
        <p>
          Ce jeu a été codé avec l'aide d'une IA, Claude (d'Anthropic) : un humain pilote et valide, l'IA écrit le code
          et l'explique. Cela consomme de l'électricité, dans les data-centers qui font tourner le modèle.
        </p>
        <p className="lecture__citation">
          Estimation au {formaterDate(DATE_DU_DECOMPTE)} : environ {kgIa('centrale')} kg <CO2e />, entre{' '}
          {kgIa('basse')} et {kgIa('haute')} kg selon les hypothèses. C'est à peu près autant qu'un jean acheté et porté{' '}
          {JEAN.usage?.dureeAns} ans : {direCo2(formaterEmpreinte(JEAN.empreinte))} selon l'ADEME.
        </p>
        <p>
          Ce chiffre-là ne vient pas de l'ADEME : aucune source publique ne donne l'énergie consommée par ce modèle.
          Nous l'avons estimé à partir des {nombre(APPELS)} échanges avec le modèle depuis le{' '}
          {formaterDate(DEBUT_DU_PROJET)} (le nombre de mots lus et écrits), de l'énergie estimée pour des modèles
          comparables (par Epoch AI, et par une étude universitaire sur Claude), et de l'électricité des data-centers d'Amazon, où tournent ses serveurs. Il ne compte ni
          l'entraînement du modèle, ni la fabrication des serveurs : c'est un ordre de grandeur, qui grandira avec le
          projet. La <a href={METHODE_EMPREINTE_IA}>méthode détaillée</a> est sur GitHub.
        </p>
        <p>
          Cette estimation est aussi devenue un geste du jeu, caché dans deux duels ★. C'est le seul
          chiffre d'un duel qui ne vient pas de l'ADEME.
        </p>
      </>
    ),
  },
  {
    id: 'projet',
    titre: 'Suivre le projet',
    contenu: (
      <>
        <p>
          <a href={DEPOT}>Suivre le projet sur GitHub</a> : le <a href={DEPOT}>code source du jeu</a> est public, sous
          licence MIT. Une erreur, une idée ? Écris à <a href={`mailto:${CONTACT}`}>{CONTACT}</a>, ou{' '}
          <a href={`${DEPOT}/issues`}>dis-le sur GitHub</a>.
        </p>
        <p>
          Les icônes viennent de <a href={FLUENT_EMOJI}>Fluent Emoji</a>, de Microsoft, sous licence MIT. Quand aucune
          ne parlait assez, nous avons dessiné la nôtre dans le même style (le micro-ondes, le lave-linge…).
        </p>
      </>
    ),
  },
]

/** La page « En savoir plus » : le projet, ses règles, les sources et la méthode, et l'empreinte du jeu. */
export function EcranEnSavoirPlus() {
  return (
    <PageDeLecture
      titre="En savoir plus"
      chapo="Pourquoi ce jeu, comment il se joue, d'où viennent ses chiffres et comment on s'en sert, et ce qu'il a coûté."
      parties={PARTIES}
    >
      <Renvoi adresse={ADRESSES.mentionsLegales}>Ce que le jeu garde de toi, et les mentions légales →</Renvoi>
    </PageDeLecture>
  )
}
