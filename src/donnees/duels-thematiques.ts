/**
 * Catalogue des Duels thématiques : les pièges choisis et rédigés à la main (ticket #13), validés par Fabien.
 *
 * Pour chacun : les deux Gestes (identifiants du catalogue), le titre et l'accroche de l'annonce
 * (qui ne donnent jamais la réponse), puis le texte affiché après la réponse.
 * Règle d'écriture : uniquement des chiffres publiés par l'ADEME (Répartition de l'Instantané ou page
 * Impact CO2), aucune explication de cause qui ne serait pas dans les données.
 *
 * Les chiffres restent justes après un import ADEME (npm run import) :
 * - {a}, {b} (empreinte des deux Gestes) et {rapport} sont calculés à l'affichage : toujours à jour ;
 * - les autres chiffres, écrits à la main, sont surveillés : `cites` liste les autres Gestes dont le texte
 *   donne un chiffre, et `relu` garde l'empreinte des valeurs ADEME au moment de la dernière relecture.
 *   Si l'une change, un test nomme les Duels à relire (texte, et années dans le sous-titre des agrégats)
 *   et donne la nouvelle valeur de `relu` à écrire une fois la relecture faite.
 *
 * Leur place dans la Partie vient de leur Rapport (src/domaine/thematiques.ts) : pas de Difficulté à écrire.
 */
import type { DuelThematique } from '../domaine/thematiques.ts'

export const DUELS_THEMATIQUES: DuelThematique[] = [
  // ─── Boissons et alimentation ───
  {
    a: 'eau-bouteille',
    b: 'eau-robinet',
    relu: 'ee11066c',
    titre: 'Robinet contre bouteille',
    accroche: "Le grand clash de l'eau. Cette fois, sous l'angle écologique.",
    texte:
      "L'eau du robinet arrive par des canalisations déjà en place : 0,2 g de CO2e pour 1,5 L. En bouteille, ce qui émet, c'est l'emballage et le transport.",
  },
  {
    a: 'mangue-avion',
    b: 'mangue-bateau',
    relu: '4b3feb03',
    titre: 'Le match des mangues',
    accroche: "Le même fruit, arrivé à toi par l'eau ou par les airs ?",
    texte:
      "Les deux mangues sont cultivées de la même façon, 60 g de CO2e chacune. L'écart vient du voyage : par avion, le transport émet 4,6 kg, contre 189 g par bateau.",
  },
  {
    a: 'cafe',
    b: 'the',
    relu: 'ca435a77',
    titre: 'La pause boisson',
    accroche: "Le match du réveil, mug contre mug.",
    texte:
      "Chauffer l'eau ne compte presque pas, pour l'un comme pour l'autre. L'écart vient de la plantation : 109 g pour un mug de café, contre 5,6 g pour le thé. L'emballage du café ajoute encore 32 g.",
  },
  {
    a: 'crevettes',
    b: 'canard',
    relu: '6dff5647',
    titre: 'Fruits de mer contre volaille',
    accroche: 'Même portion de 150 g : des crevettes ou un demi-magret de canard ?',
    texte:
      "Au kilo, les crevettes émettent 20,3 kg de CO2e, plus de deux fois le canard. Presque tout vient de l'étape agricole : 2,7 kg pour la portion, contre 908 g pour le demi-magret.",
  },
  {
    a: 'cabillaud',
    b: 'porc',
    relu: '6c38da57',
    cites: ['steak-boeuf', 'poulet'],
    titre: 'Poisson ou viande ?',
    accroche: 'Un filet de cabillaud ou une côte de porc ?',
    texte:
      "Le poisson bat le bœuf (28 kg de CO2e au kilo), mais pas toutes les viandes. Au kilo, le cabillaud émet 12,1 kg, presque deux fois le porc, et bien plus que le poulet.",
  },
  {
    a: 'pizza',
    b: 'repas-vegetarien',
    relu: '0800d149',
    cites: ['repas-poulet'],
    titre: 'Deux assiettes sans viande',
    accroche: 'Deux repas végétariens : une pizza quatre fromages, ou un repas type avec légumes, pain et dessert ?',
    texte:
      "Le repas végétarien type (légumes, 120 g de protéines animales hors viande, pain et dessert) émet 0,85 kg de CO2e. La pizza quatre fromages, végétarienne aussi, émet {a} : plus qu'un repas avec du poulet (1,46 kg).",
  },
  {
    a: 'pain-au-chocolat',
    b: 'croissant',
    relu: '8a1a7616',
    titre: 'Croissant ou chocolatine ?',
    accroche: "Pain au chocolat ou chocolatine, on ne tranchera pas ici. Mais face au croissant ?",
    texte:
      "La transformation, l'emballage et le transport émettent presque autant pour les deux viennoiseries. L'écart vient des ingrédients : 380 g pour le pain au chocolat, contre 162 g pour le croissant.",
  },
  {
    a: 'lait',
    b: 'boisson-soja',
    relu: '1de0b045',
    titre: 'Vache ou soja ?',
    accroche: 'Au petit-déjeuner : un verre de lait de vache ou un verre de boisson au soja ?',
    texte:
      "Pour la transformation, l'emballage et le transport, les deux verres émettent environ 85 g chacun. L'écart vient de la ferme : 203 g pour le lait de vache, contre 22 g pour le soja.",
  },
  {
    a: 'poulet',
    b: 'nuggets-vegetaux',
    relu: '10bdb23d',
    titre: 'Nuggets végétaux contre poulet',
    accroche: 'Une portion de poulet, ou la même quantité de nuggets végétaux ?',
    texte:
      "Pour les nuggets végétaux, la transformation, l'emballage et le transport émettent plus de 160 g, plus que les ingrédients. Pour le poulet, l'élevage domine : 450 g, 66 % de son empreinte.",
  },
  {
    a: 'repas-boeuf',
    b: 'repas-poulet',
    relu: '9a770be1',
    cites: ['repas-vegetarien'],
    titre: 'Bœuf ou poulet ?',
    accroche: "Deux assiettes du midi : l'une avec du bœuf, l'autre avec du poulet.",
    texte:
      "Passer du bœuf au poulet divise déjà l'empreinte de l'assiette par {rapport}. Sans viande, on descend encore : le repas végétarien type de l'ADEME émet 0,85 kg de CO2e, près de six fois moins qu'avec du bœuf.",
  },
  {
    a: 'repas-vegetarien',
    b: 'repas-vegetalien',
    relu: '9ba4a014',
    cites: ['repas-boeuf'],
    titre: 'Végétarien ou végétalien ?',
    accroche: 'Deux repas sans viande : végétarien ou végétalien ?',
    texte:
      "Un repas végétarien émet 0,85 kg de CO2e, contre 4,97 kg avec du bœuf. Retirer aussi les œufs et les produits laitiers fait gagner encore 0,31 kg, plus du tiers du repas végétarien.",
  },

  // ─── Transports ───
  {
    a: 'paris-marseille-covoiturage',
    b: 'paris-marseille-tgv',
    relu: '014852db',
    cites: ['paris-marseille-voiture'],
    titre: "Covoit' ou TGV ?",
    accroche: "À quatre dans la voiture, on partage l'essence et les émissions. Assez pour battre le train ?",
    texte:
      "À quatre, ta part tombe à {a}. Le TGV, qui roule à l'électricité, émet bien moins encore, {b} par passager. Seul au volant, le trajet émet 110 kg : pour égaler le train, il faudrait partager la voiture à 50.",
  },
  {
    a: 'paris-marseille-avion',
    b: 'paris-marseille-voiture',
    relu: 'da235a5d',
    cites: ['paris-marseille-covoiturage', 'paris-marseille-tgv'],
    titre: 'Ciel ou autoroute ?',
    accroche: 'Paris–Marseille, aller simple : en avion, ou seul au volant de ta voiture ?',
    texte:
      "Près de la moitié de l'empreinte de l'avion vient des traînées de condensation, que l'ADEME compte en plus du carburant. Sans elles, il passerait derrière la voiture (82 kg). En TGV, le même trajet émet 2,2 kg.",
  },
  {
    a: 'velo-electrique-10km',
    b: 'metro-10km',
    relu: '91c3f736',
    cites: ['voiture-10km'],
    titre: 'Deux-roues contre souterrain',
    accroche: "10 km pour aller au travail : vélo électrique ou métro ?",
    texte:
      "Le vélo électrique émet surtout à sa fabrication (80 %), et un seul cycliste l'utilise. Le métro roule à l'électricité et partage ses rames entre des milliers de voyageurs : {b} pour 10 km. Les deux restent très loin de la voiture (1,4 kg).",
  },
  {
    a: 'bus-10km',
    b: 'voiture-electrique-10km',
    relu: 'cc520d27',
    cites: ['bus-electrique-10km'],
    titre: 'Bus ou voiture électrique ?',
    accroche: "10 km en bus avec les autres passagers, ou seul au volant d'une voiture électrique ?",
    texte:
      "Le bus thermique roule au gazole : ta part émet {a} pour 10 km, avec le remplissage moyen retenu par l'ADEME. La voiture électrique émet surtout à sa fabrication (82 %). Un bus électrique, lui, n'émet que 217 g.",
  },
  {
    a: 'trottinette-10km',
    b: 'metro-10km',
    relu: '446fa400',
    titre: 'Trottinette ou métro ?',
    accroche: '10 km en ville : en trottinette électrique, ou en métro ?',
    texte:
      "La trottinette électrique émet surtout à sa fabrication, 229 g sur 10 km. Pour le métro, c'est l'inverse : presque tout vient de l'électricité qui le fait rouler, et sa construction ne compte que 2,4 g par passager.",
  },
  {
    a: 'bus-electrique-10km',
    b: 'tramway-10km',
    relu: '795dcd59',
    titre: 'Bus électrique ou tramway ?',
    accroche: "Deux transports en commun électriques, 10 km en ville. Sur rails ou sur roues ?",
    texte:
      "Par passager, le bus consomme plus d'électricité que le tramway. Surtout, sa construction émet 122 g pour 10 km, contre 4,8 g pour le tramway.",
  },
  {
    a: 'ter-100km',
    b: 'tgv-100km',
    relu: 'a9dab441',
    cites: ['voiture-10km'],
    titre: 'Train contre train',
    accroche: '100 km en train : en TER ou en TGV ?',
    texte:
      "Sur 100 km, l'énergie qui fait rouler le TER émet 2,3 kg, contre 230 g pour le TGV. Même le TER reste cinq fois moins émetteur que la voiture seul au volant.",
  },
  {
    a: 'autocar-100km',
    b: 'ter-100km',
    relu: '4a6a61a8',
    cites: ['voiture-10km'],
    titre: 'Car ou TER ?',
    accroche: '100 km : en autocar ou en TER ?',
    texte:
      "Car ou TER, l'écart est mince. Seul au volant, les mêmes 100 km émettent 14,2 kg, près de quatre fois plus qu'en autocar thermique.",
  },

  // ─── Livraison ───
  {
    a: 'colis-magasin-voiture',
    b: 'livraison-domicile',
    relu: '53cf33af',
    cites: ['colis-magasin-velo'],
    titre: 'Le colis du jour',
    accroche: 'Un colis de 1 kg : on se le fait livrer, ou on va le chercher en voiture au magasin, à 15 km ?',
    texte:
      "Ici, c'est ton trajet qui pèse : 30 km aller-retour en voiture, 89 % de l'empreinte de l'achat en magasin. Le livreur, lui, répartit sa tournée entre de nombreux colis. À pied ou à vélo, le magasin reprend l'avantage (545 g).",
  },
  {
    a: 'livraison-point-relais',
    b: 'livraison-domicile',
    relu: '8ad4ff6a',
    titre: 'Le détour du point relais',
    accroche: "Ton colis t'attend. Chez toi, ou au point relais, où tu passes le prendre en voiture ?",
    texte:
      "Le point relais évite au livreur de passer chez chacun. Mais en voiture, tes 7 km aller-retour émettent 1 kg à eux seuls. À pied ou à vélo, il ne reste que 656 g, un peu moins qu'à domicile.",
  },

  // ─── Objets, numérique et chauffage ───
  {
    a: 'pull-laine',
    b: 'pull-acrylique',
    relu: '64e32eb7',
    titre: 'Laine ou synthétique ?',
    accroche: "Deux pulls bien chauds, portés 5 ans. L'un est naturel, l'autre synthétique.",
    texte:
      "Les matières premières du pull en laine émettent à elles seules 39,3 kg de CO2e, presque trois fois celles du pull en acrylique. La mise en forme et l'assemblage, eux, émettent à peu près autant.",
  },
  {
    a: 'smartphone',
    b: 'chauffage-pac',
    relu: 'db5d85e8',
    titre: 'Smartphone contre chauffage',
    accroche:
      'Un smartphone utilisé 2 ans et demi, ou une année entière de chauffage à la pompe à chaleur pour ta part du logement ?',
    texte:
      "La fabrication fait 99 % de l'empreinte du smartphone, 79 kg de CO2e. Le recharger pendant 2 ans et demi n'émet que 0,6 kg.",
  },
  {
    a: 'chauffage-gaz',
    b: 'chauffage-pac',
    relu: 'bec97b3c',
    titre: 'Bien au chaud',
    accroche: "L'hiver arrive. Chaudière au gaz ou pompe à chaleur ?",
    texte:
      "La pompe à chaleur ne brûle rien. Elle puise la chaleur de l'air extérieur et en rend plus qu'elle ne consomme d'électricité. Une année au gaz émet autant que {rapport} années à la pompe à chaleur.",
  },
  {
    a: 'emails',
    b: 'the',
    relu: '3471c21c',
    titre: 'Une matinée de bureau',
    accroche: "Un mug de thé d'un côté, dix mails envoyés de l'autre.",
    texte:
      "Un mail émet surtout par la fabrication des appareils et des data-centers qui servent à l'écrire, l'envoyer et le stocker. L'électricité pour les faire fonctionner ne compte que pour 10 %.",
  },
  {
    a: 'streaming-film',
    b: 'telecharger-film',
    relu: 'b4bd62b6',
    titre: 'En direct ou en différé ?',
    accroche: 'Ce soir, un film de 2 h : en streaming, ou téléchargé avant de le regarder ?',
    texte:
      "Des deux côtés, presque tout vient de la transmission des données. Regarder ensuite le film téléchargé ajoute environ 6 g pour l'électricité de l'écran, et le streaming reste devant.",
  },

  // ─── Les géants : une année d'émissions en France ───
  {
    a: 'numerique-france',
    b: 'aviation-france',
    relu: '74c214f0',
    titre: 'Les géants : écrans contre avions',
    accroche: "À l'échelle de la France, sur un an : le numérique ou l'aviation civile ?",
    texte:
      "Les deux ne sont pas mesurés de la même façon. Le numérique compte la fabrication de nos appareils, où qu'ils soient fabriqués. L'aviation civile, elle, ne compte que les vols au départ de la France.",
  },
  {
    a: 'bovins-france',
    b: 'aviation-france',
    relu: 'a90c3d7c',
    titre: 'Les géants : vaches contre avions',
    accroche: "Sur un an en France : les émissions de tous les bovins, ou celles de l'aviation civile ?",
    texte:
      "Sur un an en France, le parc bovin émet {a}, bien plus que toute l'aviation civile au départ du pays.",
  },
  {
    a: 'voitures-france',
    b: 'numerique-france',
    relu: 'acbc5992',
    titre: 'Les géants : voitures contre écrans',
    accroche: 'Sur un an en France : les voitures thermiques, ou le numérique, fabrication des appareils comprise ?',
    texte:
      "Le numérique émet {b} par an en France, fabrication des appareils comprise (chiffre de 2022). Les voitures particulières thermiques émettent bien plus, {a} par an en moyenne.",
  },
  {
    a: 'voitures-france',
    b: 'chauffage-france',
    relu: 'c6fdda66',
    titre: 'Les géants : routes contre radiateurs',
    accroche: 'Sur un an en France : les voitures thermiques, ou le chauffage des logements ?',
    texte:
      "Les voitures thermiques émettent en moyenne {a} par an en France. Le chauffage des logements émet {b}, eau chaude et cuisson comprises.",
  },
  {
    a: 'bovins-france',
    b: 'numerique-france',
    relu: '9123cb95',
    titre: 'Les géants : vaches contre écrans',
    accroche: 'Sur un an en France : tous les bovins, ou tout le numérique ?',
    texte:
      "Même en comptant la fabrication de tous nos appareils, le numérique ({b} par an) reste derrière le parc bovin français ({a}).",
  },
  {
    a: 'trains-france',
    b: 'voitures-france-jour',
    relu: '646d45ba',
    titre: 'Une journée contre une année',
    accroche: 'Tous les trains de France pendant un an, ou toutes les voitures thermiques pendant une seule journée ?',
    texte:
      'Les trains (voyageurs et marchandises) émettent {a} par an. Les voitures thermiques émettent {b} en une seule journée : en {rapport} jours, elles dépassent une année entière de trains.',
  },
  // ─── Élargissement du catalogue (issue 93), validés par Fabien le 21/11 ───
  {
    a: 'visioconference',
    b: 'voiture-10km',
    relu: 'f05c8b96',
    titre: 'Le télétravail',
    accroche: "Une heure de réunion en visio depuis chez toi, ou 10 km en voiture jusqu'au bureau ?",
    texte:
      "Une heure de visioconférence émet {a}, surtout par la fabrication de l'appareil et la transmission des données. Un seul trajet de 10 km seul en voiture émet autant que près de 25 heures de visio.",
  },
  {
    a: 'nuit-camping',
    b: 'nuit-hotel',
    relu: 'a468315c',
    cites: ['paris-marseille-voiture'],
    titre: 'Tente ou chambre ?',
    accroche: "Pour les vacances : une nuit au camping, ou une nuit à l'hôtel ?",
    texte:
      "Une nuit à l'hôtel émet {b}, surtout pour l'énergie qu'il consomme et son entretien. Au camping, la nuit n'émet que {a}. Le trajet compte souvent bien plus : Paris–Marseille seul en voiture émet 110 kg, plus que 25 nuits à l'hôtel.",
  },
  {
    a: 'recherches-web',
    b: 'emails',
    relu: '20cf9ab3',
    titre: 'Chercher ou écrire ?',
    accroche: 'Dix recherches sur le web, ou dix mails envoyés ?',
    texte:
      "Pour les recherches comme pour les mails, ce qui émet le plus, c'est la fabrication du matériel : appareils, data-centers et réseaux. Elle fait 60 % de l'empreinte des recherches, et 90 % de celle des mails.",
  },
  // Sa dernière phrase, sur la santé, sort des données ADEME à la demande de Fabien :
  // elle ne donne aucun chiffre et renvoie aux recommandations de santé publique.
  {
    a: 'soda',
    b: 'eau-bouteille-33cl',
    relu: '705e8dce',
    titre: 'Le menu fast-food',
    accroche: "Dans ton menu, une canette de soda ou une petite bouteille d'eau ?",
    texte:
      "À volume égal, le soda émet {a}, l'eau en bouteille {b}. Pour l'eau, presque tout vient de la bouteille et du transport. Le soda y ajoute 30 g d'ingrédients agricoles.",
  },
  {
    a: 'cheeseburger',
    b: 'burger-vegetarien',
    relu: 'bdba4bcf',
    titre: 'Le match des burgers',
    accroche: 'Deux burgers de 200 g : un cheeseburger, ou un burger végétarien ?',
    texte:
      "Transformation, emballage et transport émettent environ 290 g pour chacun des deux burgers. À la ferme, rien à voir : 3,5 kg pour les ingrédients du cheeseburger, contre 246 g pour le burger végétarien.",
  },
  // La dernière phrase, sur l'alcool, sort des données ADEME à la demande de Fabien (aucun chiffre).
  {
    a: 'biere',
    b: 'vin',
    relu: 'a53e14a2',
    titre: 'Un demi ou un verre de vin ?',
    accroche: "À l'apéro : un demi de bière, ou un verre de vin ?",
    texte:
      "Au litre, la bière et le vin émettent presque autant, environ 1,3 kg de CO2e. L'écart vient de la quantité : un demi (25 cl), c'est deux verres de vin standard (12,5 cl). L'abus d'alcool est dangereux pour la santé.",
  },
  {
    a: 'paris-marseille-avion',
    b: 'paris-marseille-camping-car',
    relu: '2b533ab3',
    cites: ['paris-marseille-tgv'],
    titre: 'Les vacances dans le Sud',
    accroche: 'Paris–Marseille, aller simple : en avion, ou à deux en camping-car ?',
    texte:
      "Le camping-car émet 494 g de CO2e par kilomètre, surtout pour le carburant. Même à deux, ta part dépasse l'avion, pourtant alourdi par ses traînées de condensation. En TGV, le même trajet n'émet que 2,2 kg.",
  },

  // ─── L'Easter Egg (#63) : la création de ce jeu avec une IA, estimée hors ADEME (ADR 0004) ───
  // Son empreinte n'est chiffrée que par {a} ou {b} : les textes suivent chaque nouveau décompte.
  {
    a: 'creer-duel-carbone',
    b: 'steak-boeuf',
    relu: 'b9badd38',
    titre: 'Un jeu, combien de steaks ?',
    accroche: "Des milliers d'échanges avec une IA pour coder ce jeu, ou un seul steak ?",
    texte:
      "D'après notre estimation (hors ADEME), coder Duel Carbone avec une IA a émis environ {a}, surtout l'électricité des serveurs pendant des milliers d'échanges. C'est une estimation large, dont la méthode est détaillée dans « En savoir plus ». Le steak, lui, est chiffré par l'ADEME.",
  },
  {
    a: 'jean',
    b: 'creer-duel-carbone',
    relu: '0a9f80ec',
    titre: "Le jean ou l'IA ?",
    accroche: 'Tout un jeu codé avec une IA, ou un seul jean porté 5 ans ?',
    texte:
      "Selon l'ADEME, un jean émet surtout à sa fabrication : 9,9 kg pour la mise en forme du tissu, 6,7 kg pour les matières premières. La création de ce jeu avec une IA est, elle, une estimation hors ADEME, détaillée dans « En savoir plus ».",
  },
]
