# Duel Carbone

Application web grand public qui fait comprendre l'empreinte carbone des gestes du quotidien en les comparant entre eux, principalement sous forme de jeu. Toutes les valeurs proviennent du référentiel Impact CO2 de l'ADEME, systématiquement cité.

## Données

**Empreinte carbone** :
Quantité de gaz à effet de serre émise sur l'ensemble du cycle de vie d'un objet ou d'un geste, exprimée en kg CO2e.
_À éviter_ : eCO2, émission, bilan carbone

**Référentiel** :
L'ensemble des Équivalents publiés par l'ADEME sur Impact CO2, seule source de valeurs du produit.
_À éviter_ : base de données, dataset

**Instantané** :
Une copie datée du Référentiel, enrichie des libellés et unités, que l'application lit à la place de l'API. Voir l'ADR 0002.
_À éviter_ : cache, dump, export

**Instantané du jeu** :
La partie de l'Instantané envoyée aux joueurs : les seuls Équivalents que lisent les Gestes, les Conseils et les repères climat, gardés tels quels. Fabriqué par `npm run reduire`, jamais modifié à la main.
_À éviter_ : mini-instantané, extrait

**Équivalent** :
Une entrée du Référentiel : un objet ou un geste, son Empreinte carbone pour une unité de référence propre à sa Thématique (par kg, par km et par passager, par unité…), et sa page de détail ADEME.
_À éviter_ : item, produit, facteur

**Geste** :
Ce que le joueur voit et compare : un Équivalent multiplié par une quantité réaliste qui figure dans son libellé (« Manger un steak de bœuf (150 g) »). Un Geste concerne toujours une seule personne : pour un trajet, c'est la part d'un passager (« Paris–Marseille en covoiturage à 4 (ta part) »). Voir l'ADR 0001.
_À éviter_ : action, activité, item

**Nature** :
Ce qu'est un Geste pour le joueur : un aliment, un repas, une boisson, un objet, un trajet, une livraison, un usage (chauffer son logement, regarder une série…) ou un agrégat (une année d'émissions d'un secteur en France, toujours réservé aux Duels thématiques). Elle sert à écarter les Combinaisons interdites.
_À éviter_ : type, famille, catégorie

**Quantité** :
Le multiplicateur appliqué à l'unité de référence d'un Équivalent pour obtenir un Geste (0,15 kg pour un steak ; 1 pour un objet ou un repas). Elle reste dans la fourchette de sa Nature : un repas est un plat complet, un aliment une portion individuelle, une boisson un verre.
_À éviter_ : portion, coefficient

**Thématique** :
Le regroupement d'Équivalents défini par l'ADEME (Alimentation, Transport, Numérique…).
_À éviter_ : catégorie, univers

**Répartition** :
La décomposition de l'Empreinte carbone d'un Équivalent entre les étapes de son cycle de vie (fabrication, usage, fin de vie ; ou agriculture, transport, emballage… pour l'alimentation).
_À éviter_ : détail, ventilation

**Durée d'usage** :
Le nombre d'années d'utilisation retenu par l'ADEME pour inclure l'usage dans l'Empreinte carbone d'un objet (par exemple 7 ans pour une télévision).
_À éviter_ : durée de vie

## Jeux

**Duel** :
La confrontation de deux Gestes dont le joueur doit désigner celui qui a la plus grande Empreinte carbone. Leur Rapport est toujours d'au moins ×1,25. Dans une Partie, chaque Duel porte un numéro de 1 à 10 qui fixe sa Difficulté attendue.
_À éviter_ : manche, question, match, round

**Parcours** :
Le chemin effectué par un trajet (« 10 km du quotidien », « Paris–Marseille », « Paris–New York »). Deux trajets ne s'affrontent que sur le même Parcours : on compare des modes de transport, jamais des distances.
_À éviter_ : itinéraire, distance, trajet (le trajet est le Geste, le Parcours est son chemin)

**Combinaison interdite** :
Deux Natures qui ne s'affrontent jamais dans un Duel tiré au hasard, parce que la comparaison n'aurait pas de sens : un repas face à un aliment (« Repas avec du bœuf » contre « 150 g de bœuf »). Un Duel thématique, écrit à la main, n'est pas concerné.
_À éviter_ : exclusion

**Paire interdite** :
Deux Gestes précis qui ne s'affrontent jamais dans un Duel tiré au hasard, parce que l'ADEME ne les calcule pas avec la même méthode et que la réponse serait trompeuse : télécharger un film face à le regarder en streaming. Une Combinaison interdite écarte deux Natures, une Paire interdite deux Gestes.
_À éviter_ : doublon, exclusion

**Geste réservé** :
Un Geste qui n'est jamais tiré au hasard et n'apparaît que dans un Duel thématique, avec un texte qui l'explique. C'est obligatoire pour un Geste dont l'Empreinte carbone est nulle ou quasi nulle (l'eau du robinet), car son Rapport avec presque tout le reste serait démesuré, et pour un agrégat national. Un Geste peut aussi être réservé parce qu'il a été ajouté pour un Duel thématique (10 recherches sur le web face à 10 e-mails). Un Geste réservé peut passer au tirage s'il trouve assez d'adversaires : il garde alors son Duel thématique (le pain au chocolat face au croissant).
_À éviter_ : Geste caché, Geste exclu

**Duel thématique** :
Un Duel choisi et rédigé à la main pour son intérêt pédagogique : un titre et une accroche pour son annonce, un texte explicatif après la réponse. Un Entraînement sur deux en contient un, et jamais plus de 3 Parties de suite sans. La Partie du jour en contient un 2 jours sur 3, jamais plus de 2 jours de suite sans, et chacun passe une fois avant qu'un autre ne revienne ; il est placé au Duel dont la tranche contient son Rapport : c'est sa Difficulté. Il échappe au plafond, aux tranches et au Coefficient d'équilibrage, pas au plancher.
_À éviter_ : duel spécial, duel custom

**Coefficient d'équilibrage** :
Le poids d'un Geste dans le tirage au hasard, calculé par simulation pour que tous les Gestes apparaissent aussi souvent dans les Parties. Un Geste qui a peu d'adversaires dans les tranches (le thé, un vol Paris–New York) reçoit un coefficient plus fort. Il ne change jamais la Difficulté : chaque Duel reste dans sa tranche.
_À éviter_ : poids, bonus, priorité

**Partie** :
Une suite de 10 Duels au terme de laquelle le joueur obtient un score final. Elle est **terminée** dès la dixième réponse, que le joueur regarde ou non son score.
_À éviter_ : session, run

**Partie du jour** :
La Partie identique pour tous les joueurs un jour donné, tirée à l'avance dans le calendrier. Elle change à minuit, heure de Paris ; commencée avant minuit, elle peut se finir jusqu'à 1 h du matin et compte pour la veille. Elle ne se joue qu'une fois par appareil (une fois par Compte quand le joueur est connecté), et reprend là où le joueur l'a laissée. À l'écran : « Le Duel Carbone du jour n° N ».
_À éviter_ : défi du jour, quotidienne

**Entraînement** :
Une Partie tirée au hasard, rejouable à volonté. Elle garde son propre record. Le bouton qui la lance dit « S'entraîner ».
_À éviter_ : mode classique, mode entraînement, Partie libre (son nom jusqu'en décembre 2026, encore dans des commentaires du code et l'identifiant `libre`)

**Survie** :
La manière de jouer où les Duels s'enchaînent, de plus en plus serrés, jusqu'à la première erreur ; chaque tentative est aussi une Survie (« ta meilleure Survie »). Son score est le nombre de Duels gagnés d'affilée. Ce n'est pas une Partie : elle n'a pas de nombre de Duels fixé.
_À éviter_ : Mode survie (le nom du chantier), série (réservé à la Série), run, streak, combo, mode infini

**Palier** :
Une étape de la Survie : une suite de Duels dont la Difficulté monte, close par un Boss. Le dernier Palier se répète tant que le joueur ne se trompe pas. Après un Boss battu, le Palier suivant repart un peu plus facile qu'il ne s'est fini.
_À éviter_ : niveau (déjà écarté pour la Difficulté), étage, monde, vague

**Boss** :
Le Duel qui clôt un Palier de la Survie, annoncé comme tel et au moins aussi difficile que les Duels du Palier : parfois un Duel thématique, le plus souvent un Duel tiré au hasard. Le battre fait passer au Palier suivant ; le rater met fin à la Survie, comme toute erreur.
_À éviter_ : gardien, Duel de fin de palier, chef

**Série** :
Le nombre de Parties du jour terminées d'affilée. Un jour manqué la remet à zéro, sauf s'il est protégé par un Joker : il ne la casse pas, mais ne la fait pas avancer non plus (10 jours joués, un jour protégé, puis un jour joué : Série de 11). La meilleure Série est gardée.
_À éviter_ : streak, combo

**Joker** :
Ce qui protège la Série d'un jour manqué. Le joueur en gagne un tous les 7 jours de Série et un à la création de son Compte, et en garde 3 au plus. Il sert tout seul, un par jour manqué, et seulement s'il sauve la Série : si les jours manqués sont plus nombreux que les Jokers, la Série retombe à zéro et les Jokers restent.
_À éviter_ : gel, bouclier, vie, joker de Série

**Rappel** :
Le message que le téléphone (ou l'ordinateur) du joueur reçoit chaque matin à 7 h, heure de Paris, pour annoncer que la Partie du jour est prête. Le même pour tous, il ne dévoile rien des Duels. Le joueur le demande lui-même et peut l'arrêter à tout moment. Appelé « Rappel du matin » à l'écran.
_À éviter_ : notification, alerte, push (ce sont les moyens techniques)

**Rang du jour** :
La part des autres joueurs du jour dont le score à la Partie du jour est inférieur ou égal au tien, affichée « Tu as fait mieux ou autant que x % des joueurs ». Il est anonyme : le serveur ne connaît que le nombre de joueurs par score. L'Entraînement n'en a pas.
_À éviter_ : percentile, classement

**Conseil** :
Une action concrète et chiffrée, liée à un Geste de la Partie, proposée en fin de Partie comme une suggestion (« Et si… »). Son chiffre est calculé à partir des valeurs du Référentiel, et il renvoie vers une page de l'ADEME. Seuls les gestes à fort effet, ou les petits gestes fréquents dont le cumul sur l'année pèse, ont un Conseil.
_À éviter_ : astuce, recommandation, éco-geste

**Rapport** :
Le quotient entre la plus grande et la plus petite Empreinte carbone d'un Duel (« ×11 »).
_À éviter_ : écart, différence

**Difficulté** :
Le niveau d'un Duel, déduit de son Rapport : facile, moyen, difficile ou ultime. Une Partie enchaîne 3 Duels faciles, 3 moyens, 3 difficiles et 1 ultime. Chaque Duel a sa propre tranche de Rapport, de plus en plus serrée ; la Difficulté est l'étiquette qui regroupe ces tranches.
_À éviter_ : niveau

**Récapitulatif** :
La liste des 10 Duels d'une Partie terminée, avec pour chacun le choix du joueur (bon ou mauvais) et le Rapport.
_À éviter_ : historique, résumé

**Taux d'erreur** :
La part des réponses fausses à un Duel, comptée pour sa paire de Gestes quel que soit l'ordre des deux Gestes, le jour ou la Partie. Le joueur le voit à travers sa propre réponse : la part des réponses identiques à la sienne, « 72 % comme toi » (celle des bonnes réponses s'il a trouvé, des fausses sinon). On compte des réponses et non des joueurs : un même joueur peut retomber sur une paire. Il décrit ce que font les joueurs, alors que la Difficulté se déduit du Rapport.
_À éviter_ : taux d'échec, part des joueurs qui se trompent, difficulté réelle

**Geste sous-estimé** :
Un Geste que les joueurs croient souvent moins émetteur qu'il n'est : dans ses Duels, quand il est le plus émetteur, les réponses fausses désignent souvent l'autre Geste. Se déduit des Taux d'erreur de ses Duels.
_À éviter_ : Geste piège, Geste méconnu (qui regroupe sous-estimés et surestimés sans les distinguer)

**Geste surestimé** :
Un Geste que les joueurs croient souvent plus émetteur qu'il n'est : dans ses Duels, quand il est le moins émetteur, les réponses fausses le désignent souvent. Se déduit des Taux d'erreur de ses Duels.
_À éviter_ : Geste piège, Geste méconnu

**Juste émission** :
Le jeu où le joueur estime l'Empreinte carbone d'un Geste à l'aide d'un curseur et marque des points selon la justesse de son estimation.
_À éviter_ : jeu du curseur, devinette

**Comparateur** :
La page qui exprime l'Empreinte carbone d'un Geste choisi en nombre d'autres Gestes (« Paris–New York = x steaks »).
_À éviter_ : convertisseur, calculateur

## Compte

**Compte** :
Ce qui relie une adresse e-mail à la Progression d'un joueur, pour la retrouver sur tous ses appareils. Il est facultatif : le jeu se joue entièrement sans.
_À éviter_ : profil, inscription, identifiant, login

**Progression** :
Ce que garde un Compte : les Parties du jour terminées et leurs scores, les jours protégés par un Joker et les Jokers restants (d'où se calculent la Série et la meilleure Série), le record d'Entraînement, le record de Survie, et le Carnet. S'y ajoutent les réponses du dernier Duel du jour, effacées le lendemain matin.
_À éviter_ : sauvegarde, statistiques, données

**Carnet** :
La liste des Gestes découverts par un joueur, comptée sur le catalogue actuel : un Geste qui entre au catalogue y apparaît en silhouette, un Geste qui en sort n'est plus compté. Il fait partie de la Progression ; son écran s'intitule « Carnet des Gestes ».
_À éviter_ : collection, album, pokédex, encyclopédie, inventaire

**Geste découvert** :
Un Geste dont l'Empreinte carbone a été révélée au joueur dans un Duel, qu'il ait bien répondu ou non. Un Duel quitté avant sa révélation ne fait rien découvrir, pas plus qu'un Geste seulement cité dans un Conseil. Un Geste dont la Quantité change reste le même Geste, toujours découvert. Une Séance ne fait rien découvrir, ni à l'Animateur ni aux Participants.
_À éviter_ : débloqué, gagné, capturé, vu

**Code de connexion** :
Les 6 chiffres envoyés par e-mail pour se connecter à un Compte, ou pour le créer : c'est le même geste.
_À éviter_ : code de vérification, OTP, mot de passe

**Connexion** :
Le fait, pour un appareil, d'être relié à un Compte après un Code de connexion juste, jusqu'à la déconnexion.
_À éviter_ : session (déjà écarté pour la Partie et la Séance : le mot les confondrait), login

## Mode animation

**Mode animation** :
La manière de jouer à Duel Carbone en groupe et en direct : un Animateur projette les Duels, les Participants répondent sur leur téléphone, et la salle découvre ensemble la réponse.
_À éviter_ : mode Kahoot, mode quiz, mode multijoueur

**Séance** :
Une animation en direct, de l'affichage du code d'entrée aux résultats finaux. Ses Duels sont tirés comme ceux d'un Entraînement, avec toujours un Duel thématique ; mais une Séance n'est pas une Partie : elle se joue à plusieurs, au rythme de l'Animateur.
_À éviter_ : session, salle, partie en direct, quiz

**Animateur** :
La personne qui crée la Séance, la projette (ou pose son téléphone au milieu de la table) et fait avancer les Duels.
_À éviter_ : hôte, organisateur, admin

**Participant** :
Une personne qui rejoint une Séance avec son téléphone, sous un pseudo qu'elle choisit en entrant.
_À éviter_ : joueur (réservé à la Partie en solo), invité

**Classement** :
La liste des Participants d'une Séance rangés par nombre de bonnes réponses, sous leur pseudo : les 10 premiers sur l'écran projeté après chacun des Duels 1 à 9 et à la fin, et sur son téléphone le score et le rang de chaque Participant. Les scores égaux sont ex aequo et partagent le même rang ; le rang suivant compte tous ceux qui le précèdent (1, 2, 2, 4…). La médaille suit le rang : or au rang 1, argent au rang 2, bronze au rang 3 ; deux premiers ex aequo reçoivent tous deux l'or, et le suivant, 3e, le bronze. La vitesse de réponse ne compte pas. Toute Séance a son Classement, dès 2 Participants.
_À éviter_ : podium, palmarès, Rang (réservé au Rang du jour)

**Page de présentation** :
Une page à lire, sur sa propre adresse, qui explique à une personne qui ne connaît pas encore le jeu comment faire jouer un public précis avec le Mode animation : une classe (`/classe`), un groupe d'adultes (`/groupe`). Elle dit pour qui, combien de temps, avec quel matériel et comment, puis mène à la création d'une Séance.
_À éviter_ : landing page, page SEO, page d'atterrissage
