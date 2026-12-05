# Inventaire des textes du jeu : les tournures qui sonnent IA

Inventaire du ticket #157 (Les textes du jeu : moins de tournures IA, plus la voix de l'auteur), étape 2 de sa démarche. Fait le 5 décembre 2026 sur la branche `main` du jour. Il repère, il ne réécrit rien : la réécriture revient à l'auteur (étape 3 du ticket).

Les marqueurs et leurs sources sont dans la recherche [`docs/recherches/marqueurs-texte-ia.md`](recherches/marqueurs-texte-ia.md). Le relevé de cet inventaire s'appuie sur la grille ci-dessous ; la correspondance avec les codes de la recherche est en fin de document.

## Méthode

- **Ce qui est compté** : tout texte qu'un joueur, un Participant ou un Animateur peut lire. Il a été extrait du code par un script (chaînes et textes JSX de `src/`, hors tests), complété à la main par `index.html`, le manifeste et la notification du Rappel. Environ 1 000 fragments, Gestes compris (un paragraphe coupé par un lien ou un chiffre compte pour plusieurs fragments).
- **Ce qui n'est pas compté** : les messages d'erreur réservés au développeur (`throw new Error`), les `justification` des Gestes (jamais affichées), les titres des liens des Conseils (ce sont les titres des pages de l'ADEME et de Nos Gestes Climat, pas les nôtres).
- **Un texte**, c'est un bouton, un titre, une phrase isolée ou un paragraphe. Un paragraphe signalé est cité par le passage en cause.
- **Force du signe** : **fort** quand la tournure se voit à la première lecture, ou quand plusieurs signes s'empilent ; **léger** quand elle ne gênerait pas seule, mais compte parce qu'elle se répète ailleurs.
- **Aucun signe n'est une preuve.** Un deux-points ou une question peuvent être de l'auteur. Ce qui trahit l'IA, c'est la densité et la répétition d'un écran à l'autre (voir la recherche, « Ce qui ne prouve rien »).
- **Tous les signes ne sont pas aussi bien sourcés.** La recherche a relu en entier les deux pages de Wikipédia et les études publiées sur arXiv (révision anglaise 1389557581 du 4 décembre 2026, révision française 240703969 du 25 octobre 2026). Deux signes très présents dans le jeu en sortent affaiblis ; ils sont signalés là où ils comptent : le deux-points d'annonce (DP), qui ne vient que de guides d'écriture, et l'opposition « idée reçue, puis démenti » (NM, IR), que Wikipédia juge courante dans les textes qui démontent des idées reçues, c'est-à-dire le format même d'un quiz.

## La grille

| Code | Signe | Exemple tiré du jeu |
| --- | --- | --- |
| DP | Deux-points d'annonce ou de chute, en série | « Tout l'écart vient d'avant : la plantation pèse… » |
| NM | Contraste par la négation : « pas X, mais Y », « c'est X, pas Y », « ne… jamais » | « Le but n'est pas de choisir…, mais de te forger… » |
| PA | Parallélisme, anaphore, antithèse symétrique | « Même eau, même verre… mais pas le même chemin » |
| TR | Énumération rythmée : triade, « sans…, sans…, sans… », « ni…, ni… » | « gratuit, sans publicité, sans compte et sans cookie » |
| SU | Points de suspension pour ménager un effet | « on partage les frais… et les émissions » |
| CH | Phrase-chute : maxime, morale, conclusion qui résume | « On apprend en se trompant, sans leçon de morale. » |
| RQ | Question rhétorique d'accroche | « Des choux et des carottes ? » |
| IR | Idée reçue puis démenti | « On imagine souvent le poisson plus léger que la viande. » |
| EM | Emphase creuse | « ce qui pèse vraiment », « Tout se joue… », « le Duel ultime » |
| RE | Formule reprise d'un texte à l'autre | « toute une salle en direct » (4 fois) |
| CO | Encouragement générique, ton de coach | « Ne lâche rien ! », « Garde le rythme ! » |
| PU | Ton publicitaire | « Idéal pour un atelier… Gratuit, sans compte. » |
| JA | Jargon de développeur traduit en français | « écrits à la main » pour « codés en dur » |

## Ce qui ressort

1. **Le deux-points est partout.** Environ 300 des 1 000 fragments extraits en contiennent un. Pris un par un, ils sont corrects ; à la chaîne, ils donnent au jeu une seule et même cadence : constat, deux-points, révélation. Ce signe-là est une déduction de cet inventaire : ni Wikipédia ni les études ne citent le deux-points d'annonce (seuls des guides d'écriture le font). C'est la répétition qui gêne, pas le signe.
2. **Des moules repris d'un Duel thématique à l'autre.** « Même X, même Y… mais pas le même Z » (4 accroches) ; « …pèsent presque pareil. Tout l'écart se joue à l'étape agricole » (4 explications) ; « Tout se joue », « l'essentiel se joue » (10 fois) ; « On imagine souvent… / On voit passer… / On parle beaucoup… / a mauvaise réputation, mais… » (4 fois).
3. **Le contraste par la négation** (NM), le tic le plus cité par la recherche : une dizaine de fois, dont la phrase relevée par le bêta-testeur. Dans les explications des Duels thématiques, il tient en partie au format (démentir une intuition) ; le signe compte surtout quand la tournure revient à l'identique, ou hors de ce format (tutoriel, En savoir plus).
4. **Des phrases recopiées mot pour mot d'un écran à l'autre** : « Une Séance fait jouer toute une salle en direct : l'Animateur projette les Duels, chacun répond sur son téléphone » (2 fois à l'identique, 4 en variante) ; « Pour un atelier, une Fresque du Climat ou une réunion d'équipe » (3) ; « sans compte » (6) ; « fabrication, transport, usage, fin de vie » (4) ; « Ouvre l'œil » (2) ; « choisi à la main » (2) ; « ordres de grandeur » (6) ; « place au(x) » (4).
5. **Les 45 phrases de la Séance** se lisent comme un lot généré : même gabarit, mêmes exhortations, deux phrases en double à l'identique.
6. **Des maximes en fin de texte** (CH) : la morale qui referme le paragraphe, souvent dans En savoir plus et les Duels thématiques.
7. **Du jargon de développeur traduit** (JA) : la phrase relevée par le bêta-testeur vient presque mot pour mot du commentaire du code (« les chiffres ne sont jamais écrits en dur », `src/donnees/conseils.ts`).
8. **Pas de tiret cadratin** (aucun), presque pas de vocabulaire « IA » (« crucial », « essentiel » adjectif, « plonger »…) : le vocabulaire est sain, ce sont la syntaxe et le rythme qui trahissent.

**Les textes qui sonnent déjà comme l'auteur**, utiles comme modèles pour le guide de ton (étape 1 du ticket) : « pour égaler le train, il faudrait partager la voiture à 50 », « Croissant ou chocolatine ? », « Ciel ou autoroute ? », « Covoit' ou TGV ? », « Quand aucune ne parlait assez, nous avons dessiné la nôtre », « Série de 12 jours. Ne la casse pas ! », « En tête, mais en bonne compagnie. », « 10 jours joués, un jour protégé puis un jour joué, cela fait 11 ». Le point commun : du concret, une pointe d'humour, pas de morale.

## Par où commencer

Classés par vue (combien de joueurs les lisent) puis par force des signes. Une proposition, à trancher par l'auteur.

1. **Annonce d'un Duel thématique** : vue une Partie sur deux, 4 signes en 2 phrases.
2. **Accueil** : l'accroche, vue par tous.
3. **Tutoriel, étape « Des choux et des carottes ? »** : la plus marquée du tutoriel.
4. **Les 41 Duels thématiques** : les accroches en « Même… » et les « Tout l'écart se joue ».
5. **Fin de Partie** : les messages de score.
6. **En savoir plus, « Pourquoi Duel Carbone ? » et les Conseils** (la phrase du bêta-testeur).
7. **Mode animation** : présentation et phrases de la Séance.
8. **Conseils** (peu touchés), puis **Mentions légales** (le registre juridique excuse beaucoup).

---

## 1. Accueil

`src/ecrans/Accueil.tsx`, pied de page dans `src/App.tsx`.

| Texte | Signes | Remarque |
| --- | --- | --- |
| « Un Français émet en moyenne 9,1 t de CO2e par an ; l'objectif pour 2050, c'est 2 t. Pour s'en rapprocher, il faut d'abord savoir ce qui pèse. » | CH, RE · léger | Morale de fin ; « ce qui pèse » revient dans le tutoriel et En savoir plus (« ce qui pèse vraiment », « ce qui pèse lourd »). |
| « Chiffres de l'ADEME, sans compte ni pistage » (pied de page) | RE, PU · léger | 6e « sans compte » du jeu. |
| « Jouer à plusieurs : anime une Séance en famille, en atelier… » (pied de page) | DP, SU · léger | |
| « Envie de t'entraîner avant le Duel du jour ? » / « …pour le Duel de demain ? » | RE · léger | Même phrase sur 3 écrans ; la répétition peut être voulue (repère d'interface). |

**Sans signe** : « Lequel émet le plus ? », « 10 Duels par jour pour apprendre à connaître l'empreinte des gestes du quotidien. », « Jouer / Reprendre le Duel du jour n° N », « Comment ça marche ? », « S'entraîner », « Ton record à l'entraînement : 7/10 », « Ton Duel du jour », « Défier mes proches », « Revoir mon Récapitulatif », « ✓ Score copié ! Colle-le dans un message pour défier tes proches. », « La copie automatique n'a pas fonctionné. Voici le texte à copier : », « de série », « avant le prochain Duel », « pour le jouer », « hier », « Ton Joker a protégé ta Série hier », « Tes N Jokers ont protégé ta Série », « Série de N jours. Ne la casse pas ! », « N Jokers en réserve », « Le Duel Carbone du jour », « ou entraîne-toi avant », « En savoir plus », « Mentions légales ».

À écrire (commentaire du ticket) : les phrases qui expliquent le Duel du jour et l'Entraînement sous leurs boutons. Elles n'existent pas encore dans le jeu.

## 2. Comment ça marche ? (tutoriel)

`src/composants/Tutoriel.tsx`, 5 étapes.

| Texte | Signes | Remarque |
| --- | --- | --- |
| Étape 5, titre : « Des choux et des carottes ? » | RQ · léger | |
| Étape 5 : « Un jean contre un train : oui, on compare parfois des choux et des carottes, et c'est voulu. Le but n'est pas de choisir entre deux alternatives, mais de te forger des ordres de grandeur : savoir ce qui pèse lourd, et ce qui ne pèse presque rien. » | NM, DP, PA, RE · **fort** | « Le but n'est pas…, mais… » est le tic le plus connu ; l'objection anticipée (« oui…, et c'est voulu ») et l'antithèse finale s'y ajoutent. La plus marquée du tutoriel. |
| Étape 2 : « Lis bien la précision sous chaque geste (un poids, une durée d'utilisation, un nombre de passagers) : elle peut tout changer. » | TR, DP, EM · léger | « elle peut tout changer » dramatise. |
| Étape 1 : « Touche celui qui émet le plus de CO2e sur toute sa vie : fabrication, transport, usage, fin de vie. Pas de chrono. » | DP, RE · léger | L'énumération du cycle de vie revient 4 fois dans le jeu ; « Pas de chrono. » en phrase sèche finale. |

**Sans signe** : « Deux gestes s'affrontent », « Lis bien », « Ici, un jean porté 5 ans, et un aller simple pour un passager. », « La réponse tombe », « Les empreintes s'affichent, et le badge dit combien de fois plus : le jean émet N fois plus que le Paris–Marseille en TGV. », « D'où viennent les émissions », « Le tableau détaille chaque étape, pour les deux gestes. Pour le jean, presque tout vient de sa fabrication. », « Sous chaque explication, des liens mènent aux fiches de l'ADEME, et En savoir plus détaille nos calculs. Une Partie, c'est 10 Duels de plus en plus serrés ; un nouveau Duel du jour t'attend chaque jour à minuit. », « Bien vu ! », « Raté ! », « ← Précédent », « Suivant → », « Jouer le Duel du jour ».

## 3. Pendant la Partie

`src/ecrans/EcranDuel.tsx`, `EcranPartie.tsx`, `src/composants/` (CarteGeste, PanneauDuel, Recapitulatif, ExplicationDuel, CommeToi, Co2e, TableauRepartition, AnnonceThematique).

| Texte | Signes | Remarque |
| --- | --- | --- |
| Annonce d'un Duel thématique : « Un Duel choisi à la main, parce qu'il en dit long. Ouvre l'œil ! » | EM, CH, RE · **fort** | « parce qu'il en dit long » ne dit rien ; « choisi à la main » et « Ouvre l'œil » reviennent dans En savoir plus. Vue une Partie sur deux. |
| Fenêtre du CO2e : « Dans le jeu, les chiffres couvrent toute la vie d'un geste : fabrication, transport, usage et fin de vie. » | DP, RE · léger | 4e énumération du cycle de vie. |

**Sans signe** : « Lequel émet le plus ? », « VS », « N fois plus », « X émet N fois plus », « ✓ Bonne réponse ! », « ✗ Raté ! Tu avais choisi : … », « ✗ Pas de réponse à ce Duel. », « Ton choix », « émet le plus », « Duel suivant → », « Score : », « Quitter la partie », « thématique », « Duel thématique », « Au Duel ! », « Récapitulatif », « Touche un Duel pour revoir son explication. », « sans réponse », « Détail du Duel N », « Fermer le détail », « N % comme toi (part des réponses identiques à la tienne) », « Le CO2e, c'est quoi ? », « L'« équivalent CO2 » : l'unité qui additionne tous les gaz à effet de serre (CO2, méthane, protoxyde d'azote…) selon leur effet sur le climat. », « Sur 100 ans, 1 kg de méthane réchauffe autant qu'environ 30 kg de CO2 : il compte pour 30 kg CO2e. », « Compris », « D'où viennent ces émissions ? », « Étape », « Total », « dont recyclage », « non détaillé », « L'ADEME ne publie pas le détail pour : », « une estimation de Duel Carbone, hors ADEME, sans détail par étape », « Les émissions évitées par le recyclage sont déjà déduites du total. », « Sources ADEME : », « (nouvel onglet) ».

## 4. Duels thématiques

`src/donnees/duels-thematiques.ts`, 41 Duels : un titre, une accroche (l'annonce), une explication (après la réponse). Les titres sont presque tous sains ; ce sont les accroches et les explications qui suivent un moule.

| Duel | Texte | Signes | Remarque |
| --- | --- | --- | --- |
| Robinet contre bouteille | Accroche : « Même eau, même verre… mais pas le même chemin pour arriver jusqu'à toi. » | PA, SU, NM, RE · **fort** | Premier des 4 « Même… ». |
| | Explication : « …Ce qu'on paie en carbone, c'est le plastique et le camion, pas l'eau. » | NM, CH · léger | |
| Le match des mangues | Accroche : « Même fruit, même poids… mais pas le même voyage. » | PA, SU, NM, RE · **fort** | Même moule que le robinet. |
| | Explication : « Tout se joue pendant le voyage. » | EM, RE · léger | |
| La pause boisson | Accroche : « Deux boissons chaudes du matin : laquelle pèse le plus ? » | DP, RQ · léger | |
| | Explication : « Chauffer l'eau pèse presque pareil pour les deux… Tout l'écart vient d'avant : » | RE, DP · léger | Gabarit « presque pareil… tout l'écart » (4 fois). |
| Fruits de mer contre volaille | Explication : « L'essentiel se joue à l'étape agricole : » | EM, RE, DP · léger | |
| Poisson ou viande ? | Explication : « On imagine souvent le poisson plus léger que la viande. C'est vrai face au bœuf…, mais pas toujours… Tout dépend donc du poisson et de la viande qu'on compare. » | IR, CH · léger | Conclusion qui résume. |
| Croissant ou chocolatine ? | Accroche : « Même pâte feuilletée, même poids : croissant ou pain au chocolat ? » | PA, RE · léger | Le titre, lui, sonne humain. |
| | Explication : « …pèsent presque pareil pour les deux viennoiseries. Tout l'écart se joue à l'étape agricole, celle des ingrédients » | RE, EM · léger | Repris à l'identique par les burgers. |
| Vache ou soja ? | Explication : « Hors étape agricole, les deux verres pèsent presque pareil… Tout l'écart se joue à la ferme » | RE, EM · léger | |
| Nuggets végétaux contre poulet | Explication : « Les nuggets végétaux ne sont pas sans empreinte : » | NM, DP · léger | |
| Covoit' ou TGV ? | Accroche : « À quatre dans la voiture, on partage les frais… et les émissions. Assez pour battre le train ? » | SU, RQ · léger | L'explication finit sur une vraie trouvaille (« partager la voiture à 50 »). |
| Deux-roues contre souterrain | Accroche : « en pédalant avec un coup de pouce électrique, ou sous terre en métro ? » | PA · léger | Périphrases pour éviter de répéter « vélo électrique ». |
| Train contre train | Explication : « Tous les trains ne se valent pas : » | DP, CH · léger | Formule toute faite en ouverture. |
| Car ou TER ? | Explication : « Car ou TER, l'écart est mince : l'essentiel, c'est de laisser la voiture. » | DP, CH, RE · **fort** | Morale ; le conseil déborde la question posée. |
| Le colis du jour | Explication : « La livraison a mauvaise réputation, mais ici, c'est ton trajet qui pèse : … Le livreur, lui, répartit sa tournée… » | IR, DP · léger | |
| Le détour du point relais | Explication : « Le point relais évite au livreur de passer chez chacun… mais si tu y vas en voiture, » | SU · léger | |
| Laine ou synthétique ? | Accroche : « Deux pulls bien chauds, portés 5 ans. L'un est naturel, l'autre synthétique. » | PA · léger | |
| | Explication : « Naturel ne veut pas dire peu émetteur : » | NM, DP · léger | Maxime d'ouverture. |
| Smartphone contre chauffage | Explication : « Presque tout se joue avant même d'allumer le téléphone : … Plus on le garde longtemps, plus sa fabrication se répartit sur de nombreuses années d'usage. » | EM, RE, CH · léger | « avant même de » revient dans 2 Conseils. |
| Bien au chaud | Accroche : « Même logement, même hiver, même température. Seul le chauffage change. » | PA, TR, RE · **fort** | La triade la plus visible du jeu. |
| | Explication : « La pompe à chaleur ne brûle rien : … Résultat : une année au gaz émet autant que… » | DP, EM · léger | « Résultat : » en connecteur. |
| Une matinée de bureau | Accroche : « Un mug de thé d'un côté, dix e-mails envoyés de l'autre. » | PA · léger | |
| | Explication : « Pour alléger son numérique, garder plus longtemps son téléphone et son ordinateur compte donc bien plus que de trier ses e-mails. » | CH · léger | Morale en « donc ». |
| Les géants : écrans contre avions | Explication : « Le chiffre surprend, mais les deux ne sont pas mesurés de la même façon : » | EM, RE · léger | « surprendre » : 3 fois dans le jeu. |
| Les géants : vaches contre avions | Explication : « On voit passer les avions, pas les émissions des troupeaux. Pourtant, … » | IR, NM, PA · **fort** | Antithèse symétrique puis « Pourtant ». |
| Les géants : voitures contre écrans | Explication : « On parle beaucoup de l'empreinte du numérique… Les voitures particulières thermiques pèsent pourtant bien plus lourd » | IR, RE · léger | 4e « idée reçue puis démenti ». |
| Les géants : routes contre radiateurs | Explication : « Rouler et se chauffer : deux postes lourds du quotidien. » | DP · léger | Phrase nominale d'annonce. |
| Les géants : vaches contre écrans | Explication : « Le numérique est pourtant compté avec la fabrication… : le parc bovin français le dépasse encore » | IR · léger | |
| Tente ou chambre ? | Explication : « Mais le trajet compte souvent bien plus que l'hébergement : » | CH · léger | Morale qui élargit. |
| Chercher ou écrire ? | Explication : « Pour l'un comme pour l'autre, l'essentiel ne vient pas de l'électricité, mais de la construction du matériel » | NM, EM, RE · léger | |
| Le menu fast-food | Explication : « Et côté santé, l'eau l'emporte encore : les recommandations nutritionnelles conseillent de limiter les boissons sucrées. » | CH · léger ; T9 de la recherche | Attribution floue : quelles recommandations ? Seul texte du jeu à citer une source sans la nommer. |
| Le match des burgers | Explication : « Après la ferme, les deux burgers pèsent presque pareil… Tout l'écart se joue à l'étape agricole, celle des ingrédients » | RE · **fort** | Copie du croissant, mot pour mot. |
| Un demi ou un verre de vin ? | Explication : « Tout est une histoire de quantité : … Quoi qu'il en soit, n'oublie pas : l'abus d'alcool… » | EM, DP · léger | La mention sur l'alcool est obligatoire ; « Quoi qu'il en soit » ne l'est pas. |
| Un jeu, combien de steaks ? | Explication : « Une estimation large : » | DP · léger | |

**Sans signe** : les titres (hors « Les géants : … », un format de série assumé) ; les accroches de Fruits de mer contre volaille, Poisson ou viande ?, Deux assiettes sans viande, Vache ou soja ?, Nuggets végétaux contre poulet, Bœuf ou poulet ?, Végétarien ou végétalien ?, Ciel ou autoroute ?, Bus ou voiture électrique ?, Trottinette ou métro ?, Bus électrique ou tramway ?, Train contre train, Car ou TER ?, Le colis du jour, Le détour du point relais, Smartphone contre chauffage, En direct ou en différé ?, des 6 « Les géants », Une journée contre une année, Le télétravail, Tente ou chambre ?, Chercher ou écrire ?, Le menu fast-food, Le match des burgers, Un demi ou un verre de vin ?, Les vacances dans le Sud, Un jeu combien de steaks ?, Le jean ou l'IA ? ; les explications de Deux assiettes sans viande, Bœuf ou poulet ?, Végétarien ou végétalien ?, Covoit' ou TGV ?, Ciel ou autoroute ?, Deux-roues contre souterrain, Bus ou voiture électrique ?, Trottinette ou métro ?, Bus électrique ou tramway ?, En direct ou en différé ?, Une journée contre une année, Le télétravail, Les vacances dans le Sud, Le jean ou l'IA ?

## 5. Fin de Partie

`src/ecrans/EcranFin.tsx`, `src/domaine/recapitulatif.ts`, `src/domaine/rang-du-jour.ts`.

| Texte | Signes | Remarque |
| --- | --- | --- |
| Score 0 à 4 : « Les chiffres surprennent souvent : rejoue pour les apprivoiser ! » | DP, RE · léger | « surprendre » et « apprivoiser » reviennent dans la Séance. |
| Score de 9 ou 10 : « Du grand art ! Tu connais tes ordres de grandeur. 🏆 » | RE · léger | 6e « ordres de grandeur ». |
| « Échauffement terminé : place au Duel du jour ! » | DP, RE · léger | « place au(x) » : 4 fois dans le jeu. |
| « Chaque Duel raté t'en apprend un peu plus. Revanche demain ! » (Rang, score bas) | CH · léger | Maxime consolante. |
| « Et maintenant ? » | RQ · léger | Titre de section ; courant, mais s'ajoute aux autres questions. |

**Sans signe** : « Partie terminée ! », « Duel Carbone du jour n° N », « 🔥 Série : N d'affilée », « Prochain Duel du jour dans … », « 🏆 Nouveau record ! (ancien : N) », « Ton record : N », « Très bien joué ! », « Pas mal ! Quelques pièges ont fait mouche. », « Tu as fait mieux ou autant que N % des joueurs jusqu'ici. », « Sans-faute ! Personne d'autre n'y est arrivé aujourd'hui, pour l'instant. », « Sans-faute, comme N % des joueurs jusqu'ici. », « Tu gagnes un Joker ! Si tu manques un jour, il protégera ta Série tout seul : un Joker par jour manqué, et tu peux en garder 3. », « Tu as déjà 3 Jokers, le maximum. », « Défier mes proches », « Rejouer », « Partager mon score », « Partager en image », « Enregistrer l'image », « Voir mon score », « ✓ Score copié ! … », « ✓ Image enregistrée ! Ajoute-la à ta Story depuis ta galerie. Astuce : dans ta Story, l'autocollant « Lien » rend duelcarbone.fr cliquable. », « L'image n'a pas pu être créée sur cet appareil : partage plutôt ton score en texte. », « Envie de t'entraîner pour le Duel de demain ? », « S'entraîner ».

## 6. Conseils

`src/donnees/conseils.ts`, 28 Conseils. Les moins touchés du jeu : les chiffres concrets et la règle « une suggestion, jamais un ordre » les tiennent. Le « Et si… » (7 fois) est une règle d'écriture, pas un tic.

| Conseil | Texte | Signes | Remarque |
| --- | --- | --- | --- |
| garder-son-smartphone | « …: le garder plus longtemps ou le faire réparer, c'est le geste numérique qui compte vraiment. » | EM, DP, CH · **fort** | « qui compte vraiment ». |
| vetements-seconde-main | « 92 % de l'empreinte d'un jean est émise avant que tu le portes. Seconde main, réparation : chaque vêtement qu'on n'achète pas neuf compte. » | DP, CH, RE · **fort** | « chaque… compte » revient 3 fois dans la Séance. |
| eau-du-robinet | « 1,5 L d'eau en bouteille par jour, c'est 175 kg CO2e par an. Une canette de soda par jour, 60 kg par an. L'eau du robinet : presque zéro. » | TR, PA, DP · léger | Trois temps et une chute ; efficace, mais c'est le rythme type. |
| climatiseur | « Volets fermés le jour, fenêtres ouvertes la nuit : le frais sans en acheter un. » | PA, DP · léger | |
| canape-occasion | « …: l'occasion, c'est autant de fabrication évitée. » | CH · léger | |
| reparer-electromenager | « …dont 66 % avant même de le brancher. » | RE · léger | « avant même de » : 3 fois. |
| boeuf-poulet | « Pas prêt à passer au végétarien ? » | RQ · léger | Accroche naturelle à l'oral ; à garder si c'est la voix voulue. |

**Sans signe** : repas-vegetarien, mangue-bateau, boisson-soja, cafe-the, produits-de-la-mer, legumineuses, avion-long-courrier, train-plutot-qu-avion, velo-electrique, voiture-electrique, teletravail, covoiturage-longue-distance, cent-kilometres, petits-trajets, ecole-sans-voiture, covoiturage-quotidien, transports-en-commun, reparer-sa-television, pompe à chaleur, livraison, ordinateur reconditionné ; l'en-tête « Un conseil » et « En savoir plus sur « … » (ADEME) ».

## 7. Invitations : installer le jeu, Rappel du matin, QR code

`src/composants/InvitationInstallation.tsx`, `InvitationRappel.tsx`, `etapes-installation.ts`, `src/navigateur/rappel.ts`.

| Texte | Signes | Remarque |
| --- | --- | --- |
| « Reviens demain en un geste » | PU, RE · léger | Jeu de mots sur « geste » ; « en un geste » revient dans En savoir plus. |
| « Chaque jour à 7 h, le Rappel du matin t'annonce le nouveau Duel par une notification. Rien d'autre, et tu l'arrêtes quand tu veux. » | EM · léger | « Rien d'autre » en fragment d'insistance. |

**Sans signe** : « Installe Duel Carbone sur ton écran d'accueil : le Duel du jour t'y attendra, même hors ligne. », « Comment l'installer ? », « Installer Duel Carbone », « Non merci », « Pour revenir demain : ajoute Duel Carbone à tes favoris (Ctrl + D), ou joue sur ton téléphone », « Joue sur ton téléphone », « Scanne ce code avec l'appareil photo de ton téléphone : le jeu s'ouvre, et tu pourras l'installer sur ton écran d'accueil. », « Ou tape l'adresse : », « C'est déjà fait : tu joues dans le jeu installé. Merci ! », « Sur ordinateur, le plus simple est d'ajouter le jeu à tes favoris… », les 9 étapes par navigateur, « Ne rate pas le Duel de demain », « Pour recevoir le Rappel du matin… installe d'abord Duel Carbone… », « Activer le Rappel », « ✓ C'est noté : le Rappel du matin arrivera demain à 7 h. Tu peux l'arrêter quand tu veux. », « ✓ Le Rappel du matin est activé sur cet appareil. », « Arrêter le Rappel », « Le Rappel est arrêté : tu ne recevras plus de notification. », les 6 messages d'échec (navigateur bloqué, refus, serveur absent, iPhone, navigateur sans notifications), les 5 marches à suivre pour débloquer les notifications, « Essai : m'envoyer le Rappel dans 10 s » et ses deux réponses.

## 8. En savoir plus

`src/ecrans/EcranEnSavoirPlus.tsx`, 25 paragraphes. La partie du jeu la plus écrite, et la plus marquée en tête de page.

| Section | Passage | Signes | Remarque |
| --- | --- | --- | --- |
| Pourquoi Duel Carbone ? | « On surestime ce qui se voit (un emballage, un mail) et on sous-estime ce qui ne se voit pas (la viande, la fabrication d'un smartphone, l'avion). » | PA · léger | Antithèse symétrique. |
| | « Les bons chiffres existent : l'ADEME les publie. Mais un chiffre lu dans un tableau s'oublie vite. Duel Carbone fait le pari du jeu : deux gestes, un choix, puis la réponse et ce qui pèse vraiment. On apprend en se trompant, sans leçon de morale. » | DP, TR, EM, CH · **fort** | Le paragraphe le plus IA du jeu : « fait le pari de », énumération rythmée, « vraiment », maxime finale. |
| | « C'est un jeu gratuit, sans publicité, sans compte et sans cookie : un projet indépendant, pour que chacun sache où portent ses efforts. » | TR, DP, CH, RE · **fort** | Triple « sans » et chute grandiloquente. |
| Les règles du jeu | « Jamais moins de ×1,25 : en dessous, l'écart pourrait tenir dans la marge d'erreur des données. » | NM, DP · léger | Même mouvement que la phrase du bêta-testeur. |
| | « …un piège choisi à la main pour ce qu'il nous apprend, annoncé quand tu arrives dessus, et expliqué après ta réponse. » | TR, RE · léger | Triade de participes ; « choisi à la main ». |
| | « Un Duel ★ prend la place que lui donne son écart : un piège serré tombe en fin de Partie. » | JA · léger | La règle du code, à peine traduite. |
| Les Conseils de fin de Partie | « Leurs chiffres ne sont jamais écrits à la main : ils sont calculés avec les mêmes valeurs de l'ADEME que les Duels, pour ne jamais les contredire. » | NM, DP, JA, RE · **fort** | **La phrase du bêta-testeur.** Deux « jamais », un deux-points, et « écrits à la main » qui traduit « codés en dur » (le commentaire du code dit « jamais écrits en dur »). |
| | « Seules les hypothèses sont notre choix (…), et elles sont écrites dans le texte. » | RE · léger | Même tournure que « seule la quantité est notre choix » plus bas. |
| Jouer à plusieurs | « Pour un atelier, une Fresque du Climat ou une réunion d'équipe, le Mode animation fait jouer toute une salle en direct. » | TR, RE · léger | Phrase reprise sur 3 écrans. |
| | « Sans aucun téléphone, la Séance sert aussi de discussion collective : la salle débat de chaque Duel à voix haute. » | RE · léger | |
| D'où viennent les chiffres | « Elle accompagne l'État, les entreprises, les collectivités et les citoyens pour baisser la consommation d'énergie, développer les énergies renouvelables et réduire les émissions de gaz à effet de serre : elle apporte son expertise, finance des projets, soutient la recherche et l'innovation, et informe le public » | TR · léger | Trois énumérations dans une phrase : registre de fiche encyclopédique. |
| | « …sur tout leur cycle de vie : fabrication, transport, usage, fin de vie. » | RE · léger | |
| Le calcul | « La valeur par unité est toujours celle de l'ADEME, sans retouche : seule la quantité est notre choix » | NM, DP, RE · léger | |
| Installer le jeu | « …il s'ouvre en un geste, en plein écran, comme une appli. … Rien à télécharger depuis un magasin d'applications, et toujours ni compte ni cookie. » | PU, TR, RE · léger | Ton de fiche produit. |
| L'empreinte de ce jeu | « …: un humain pilote et valide, l'IA écrit le code et l'explique. » | PA · léger | Symétrie en deux temps. |
| | « …c'est un ordre de grandeur, qui grandira avec le projet. » | CH · léger | Jeu de mots de fin. |
| | « Ouvre l'œil : c'est le seul chiffre d'un Duel qui ne vient pas de l'ADEME. » | RE, DP · léger | |

**Sans signe** : le chapeau de la page, « On estime très mal l'empreinte carbone de nos gestes du quotidien. », les paragraphes sur le Duel du jour et l'Entraînement, les Duels ★ des secteurs, la Série et les Jokers, le Rang du jour, la part des réponses, le calcul du Conseil et son lien, la deuxième moitié du Mode animation (classement, médailles), l'ADEME éditrice d'Impact CO2, la copie datée, la licence, la galerie des exemples, les objets et leur durée d'utilisation, les réglages par défaut et l'exception du streaming, l'électricité française, les deux paragraphes du Rappel du matin, l'estimation de l'empreinte et sa méthode, « Suivre le projet sur GitHub… Une erreur, une idée ? Écris à… », les icônes, les titres de section, « ← Retour au jeu », « Sommaire », « Remonter au sommaire ».

## 9. Mentions légales et vie privée

`src/ecrans/EcranMentionsLegales.tsx`, 22 paragraphes. Le registre juridique demande d'être exhaustif : les longues énumérations n'y sont pas un tic. Restent quelques effets.

| Passage | Signes | Remarque |
| --- | --- | --- |
| « Ni tes choix un par un, ni l'heure, ni ton adresse IP, ni aucun identifiant : personne, pas même nous, ne peut savoir qui a répondu quoi. » | TR, DP, EM · **fort** | « personne, pas même nous » dramatise. |
| « Rien ne part sans toi : quand tu défies tes proches, c'est toi qui choisis où envoyer le texte. » | CH, DP · léger | Slogan en ouverture. |
| « Une Séance fait jouer toute une salle en direct : l'Animateur projette les Duels, chacun répond sur son téléphone. » | RE · léger | Recopiée de l'écran Animer ou rejoindre. |
| « Rien d'autre : ni ton score, ni ta série, ni si tu as joué ce jour-là, ni ton adresse IP. » | TR · léger | |
| « C'est ton navigateur qui le choisit, pas nous. » | NM · léger | |
| « Sans cookie, sans compte. » (ouverture) | TR, RE · léger | |
| « Jamais ton adresse IP. » | NM · léger | Fragment d'insistance. |
| Chapeau : « Ce que le jeu garde de toi, pourquoi il en a le droit, ce que tu peux demander, et qui l'édite. » | TR · léger | Même gabarit que le chapeau d'En savoir plus. |

**Sans signe** : la liste de ce que garde le navigateur, l'échange avec le serveur et ce qu'il garde, la copie hors ligne, l'image de partage, l'hébergeur, la mesure d'audience (GoatCounter), le jeton de la Séance, sa durée, le responsable pendant une Séance, les 4 paragraphes du Rappel du matin, « Qui est responsable, et sur quelle base » (3 paragraphes), « Tes droits, et la CNIL », « Éditeur et hébergeur », « Les données de l'ADEME », les titres de section.

## 10. Mode animation

`src/ecrans/EcranChoixSeance.tsx`, `src/ecrans/animation/`, `src/ecrans/participant/`, `src/domaine/seance-phrases.ts`.

### Animateur

| Texte | Signes | Remarque |
| --- | --- | --- |
| Présentation : « Fais jouer toute une salle en direct : tu projettes les Duels, chacun répond sur son téléphone, puis tu révèles la réponse à tout le monde. Idéal pour un atelier, une Fresque du Climat ou une réunion d'équipe. Gratuit, sans compte. » | PU, TR, DP, RE · **fort** | « Idéal pour » et la phrase nominale finale : ton de fiche produit. |
| Animer ou rejoindre : « Pour un atelier, une Fresque du Climat ou une réunion d'équipe : crée une Séance sur ton ordinateur et projette-la. Gratuit, sans compte. » | TR, PU, RE · **fort** | |
| Animer ou rejoindre : « Une Séance fait jouer toute une salle en direct : l'Animateur projette les Duels, chacun répond sur son téléphone. » | RE, DP · léger | |
| « Après 10 Duels : les résultats, les Duels qui ont le plus trompé la salle et un conseil pour agir. » | TR, DP · léger | |
| « Ce qui est gardé, et ce qui est effacé » | PA · léger | Titre symétrique. |
| « Pas de téléphone dans la salle ? Lance quand même les Duels : la salle en débat à voix haute. » | RQ, RE · léger | Dit 3 fois (présentation, salle d'attente, En savoir plus). |
| « Les 10 Duels sont joués ! Place aux résultats de la salle. » / « Place au conseil pour agir. » | RE · léger | |

**Sans signe** : « Animer une Séance », « Comment ça se passe », « Tu crées la Séance et tu projettes cette page. », « Les Participants scannent le QR code (ou tapent le code) avec leur téléphone : jusqu'à 100 personnes. », « Tu lances chaque Duel, sans chrono… », « Tout se commande au clavier : Espace pour passer à l'étape suivante. », le paragraphe sur ce qui est gardé, « Un classement ? », « Avec un classement… », « Sans classement… », « Créer la Séance », « Création de la Séance… », « La Séance n'a pas pu être créée… », « Reprise de la Séance en cours… », « J'ai un code », « J'anime », « Rejoindre », « Scanne le QR code ou va sur … et tape le code : », « Rejoins la Séance avec ton téléphone », « Lancer le premier Duel », « Révéler la réponse », « Voir le classement », « Voir les résultats », « Top 10 après le Duel N », « Qui monte sur le podium ? », « Classement final », « Les résultats de la salle », « N % de bonnes réponses dans la salle », « Les Duels qui ont le plus trompé la salle », « Aucun Duel n'a trompé la salle : bravo ! », « Le Duel du jour t'attend sur ton téléphone, un nouveau chaque jour sur duelcarbone.fr », « Voir le détail des émissions », les messages de connexion et de fermeture (perdue, arrêtée, ancienne version, plus de 3 heures), « Abandonner cette Séance », « Nouvelle Séance », « Rejouer une nouvelle Séance ».

### Participant

**Sans signe**, tous : rejoindre (code, pseudo, erreurs), attente (« Regarde l'écran : la Séance va bientôt commencer. »), Duel (« Réponse envoyée · N ont répondu », « Regarde l'écran : la réponse va être révélée. », « Tu joues dès le prochain Duel ! », « ⏱ Pas de réponse à temps : ce Duel ne compte pas pour toi. »), résultats (« Bravo, tu montes sur le podium ! », « Merci d'avoir joué ! Le podium s'affiche sur l'écran. », « Séance terminée ! »), retrait par l'Animateur, pertes de connexion. Les textes courts et fonctionnels sont les plus sains du jeu.

### Les phrases de la Séance (entre deux Duels)

`src/domaine/seance-phrases.ts`, 45 phrases en 5 séries de 9 (seul en tête, à égalité en tête, podium, milieu, dernier). **Signes sur l'ensemble : CO, RE, DP, fort.** Toutes suivent le gabarit « situation : exhortation ! », avec un stock de formules de coach qui tournent.

| Phrase | Signes | Remarque |
| --- | --- | --- |
| « Ce n'est que le premier Duel : tout reste à jouer ! » | RE, CO · **fort** | En double, mot pour mot (milieu et dernier). |
| « Un seul Duel te sépare de la victoire : le Duel ultime ! » / « Égalité en tête avant le Duel ultime : tout se joue maintenant ! » / « Le Duel ultime peut encore te faire gagner des places ! » | EM, RE · **fort** | « le Duel ultime » : 3 fois, grandiloquent. |
| « En tête à mi-parcours : belle maîtrise des ordres de grandeur. » | EM, RE · **fort** | |
| « C'est en se trompant qu'on retient le mieux les ordres de grandeur. » | CH, RE · **fort** | Maxime. |
| « Tu ne pouvais pas deviner… mais maintenant, tu sais ! » | SU, CH · **fort** | |
| « Sur le podium. Ne lâche rien ! » / « Plus que deux Duels à tenir en tête. Ne lâche rien ! » | CO, RE · léger | « Ne lâche rien » 2 fois. |
| « Tu mènes toujours. Garde le rythme ! » / « Tu tiens ta place sur le podium. Garde le rythme ! » | CO, RE · léger | |
| « Toujours à égalité en tête : chaque réponse compte. » / « Plus que deux Duels : chaque bonne réponse compte ! » | CO, RE · léger | Et « chaque vêtement… compte » dans les Conseils. |
| « Les ordres de grandeur, ça s'apprivoise : place aux Duels moyens. » | RE · léger | « apprivoiser » et « place aux ». |
| « Les Duels faciles sont derrière toi, et tu mènes : place aux Duels moyens. » | RE · léger | |
| « Toujours en tête. Toute la salle te court après ! » | EM · léger | |
| « Le podium te va bien. La tête n'est pas loin ! » | CO · léger | |
| « Les chiffres surprennent tout le monde : accroche-toi ! » | RE, CO · léger | |
| « Rien n'est joué : une bonne réponse peut tout changer. » | CO, EM · léger | |
| « Courage : les Duels difficiles rebattent souvent les cartes. » / « Pas de panique : tout peut encore changer. » | CO, DP · léger | |
| « Mi-parcours : prépare ton grand retour ! » | CO, DP · léger | |
| « Égalité au sommet ! Qui fera la différence ? » | RQ, EM · léger | |
| « Premier Duel, et vous êtes plusieurs en tête : tout commence ! » | DP, EM · léger | |
| « Dernier Duel à venir : finis en beauté ! » | CO · léger | |

**Sans signe** : « Premier Duel, première place : joli départ ! », « Tu mènes, mais les Duels difficiles arrivent : garde la tête froide. », « Toujours devant : les Duels difficiles ne te font pas peur ! », « En tête, mais en bonne compagnie. », « Les Duels faciles sont passés : à toi de te détacher sur les moyens. », « À mi-parcours, la première place se partage encore. », « Coude à coude en tête : les Duels difficiles vont trancher. », « Plus que deux Duels pour te détacher. C'est le moment ! », « Premier Duel, et déjà sur le podium ! », « Les Duels faciles sont passés, et tu es sur le podium. », « Sur le podium à mi-parcours : la première place est à portée. », « Les Duels difficiles arrivent : c'est là que le podium se joue. », « Plus que deux Duels : ta médaille est en jeu ! », « Sur le podium avant le Duel ultime : tiens bon ! » (sauf « ultime »), « Les Duels faciles sont passés : la remontée commence maintenant. », « Chaque bonne réponse te fait gagner des places. », « Mi-parcours : une bonne série et tu remontes. », « Les Duels difficiles arrivent : de belles places à gagner. », « Plus que deux Duels pour grimper au Classement ! ». Prises une à une, beaucoup passent ; c'est le lot qui sonne généré.

## 11. Gestes

`src/donnees/gestes.ts` et `src/donnees/geste-ia.ts` : 132 titres et leurs sous-titres ; `src/donnees/referentiel.ts` : les libellés d'étapes de la Répartition.

**Sans signe**, tous. Un verbe, un objet, une quantité (« Manger un steak de bœuf », « 150 g » ; « Acheter un jean », « et le porter 5 ans » ; « Faire Paris–Marseille en covoiturage », « aller simple, à 4 (ta part) »). Les libellés d'étapes reprennent ceux de l'ADEME.

## 12. Partage, notification, référencement, page sans JavaScript

`src/domaine/partage.ts`, `src/domaine/image-de-partage.ts`, `public/rappel-sw.js`, `src/referencement.ts`, `index.html`, `vite.config.ts` (manifeste).

| Texte | Signes | Remarque |
| --- | --- | --- |
| Page sans JavaScript : « …les gestes du quotidien : manger, se déplacer, s'habiller, s'équiper, regarder une série… » | TR, SU · léger | |
| Page sans JavaScript : « Pas de compte, pas de cookie. » | RE · léger | |

**Sans signe** : « J'ai fait 7/10 à Duel Carbone 🌍 Sauras-tu faire mieux ? duelcarbone.fr », « Duel Carbone du jour n° N : 7/10 », l'image (« Duel du jour n° N », « Sauras-tu faire mieux ? »), la notification (« C'est l'heure du Duel Carbone ! ⚔️ »), les titres de page, la description et l'aperçu de partage (« Lequel émet le plus ? Deux gestes du quotidien s'affrontent : devine lequel émet le plus de CO2e. 10 Duels par jour, avec les chiffres de l'ADEME. »), la description du manifeste, le reste de la page sans JavaScript.

## Ce que la grille de la recherche ajoute

Passé à la grille de la recherche, le jeu montre cinq signes de plus, qui touchent l'ensemble des textes plutôt qu'un texte en particulier.

- **Majuscules aux mots du glossaire (P2).** Duel, Partie, Série, Joker, Séance, Participant, Classement, Récapitulatif, Rappel, Conseil prennent une majuscule partout. C'est un choix de `CONTEXT.md`, pas un oubli, mais la page d'aide de Wikipédia en français range les « majuscules superflues » parmi les indices. À trancher par l'auteur : garder la convention dans le code et le glossaire, et l'alléger à l'écran ?
- **Apostrophes mélangées (P6), signe d'une voix qui change (S4).** Les Conseils, le tutoriel et l'accueil n'emploient que l'apostrophe typographique (’) ; les Duels thématiques, En savoir plus et les Mentions légales emploient surtout l'apostrophe droite ('), avec des passages en ’ (16 contre 79 dans les Duels thématiques, 32 contre 98 dans En savoir plus, 8 contre 78 dans les Mentions légales). Sur une même page, l'apostrophe change d'un paragraphe à l'autre : la trace visible de plusieurs passes d'écriture. À uniformiser à la réécriture, quelle que soit l'apostrophe retenue.
- **Un même objet nommé de deux façons (T6).** « data-centers » (Duels thématiques, Répartition) et « centres de données » (En savoir plus) ; « un mail » (En savoir plus) et « e-mail » partout ailleurs. Signe faible selon la recherche (un francophone apprend à varier), mais un vrai défaut de clarté pour une interface.
- **Vouvoiement dans un jeu qui tutoie (V4).** Les titres des liens des Conseils sont ceux des pages de Nos Gestes Climat (« Et si vous réduisiez votre consommation de café ? », « Avez-vous mesuré l'impact de votre voyage ? ») : ils ne sont pas de nous, mais le joueur les lit sous un Conseil qui le tutoie.
- **Emoji de décoration (P4)**, rares : 🏆 au bout du message de score 9 ou 10, 🌍 dans le texte de partage. Les autres (🔥 série, 🃏 Joker, ⚔️ de la notification) ont un rôle dans le jeu.

Rien en V1 à V3 (vocabulaire, connecteurs de dissertation), P1 (aucun tiret cadratin), P3 (les guillemets sont français) ni P5 (pas de gras en série). Rien non plus pour les codes ajoutés par la relecture des sources : V5 (lien flou), V6 (injonction : le seul « il faut » de l'accueil ne fait pas une série), T7 (éviter « être » : « la fabrication représente 99 % » est une tournure normale devant un pourcentage), T8 (précaution corrective : « Ce n'est pas un partenariat avec l'ADEME » signale un vrai fait). T9 (attribution floue) se trouve une fois, dans le Duel du menu fast-food.

## Correspondance avec la grille de la recherche

La grille de cet inventaire est plus fine sur les tournures, parce que les textes du jeu en sont pleins et le vocabulaire presque pas. Ce qui n'a pas de code dans la recherche est signalé comme une déduction de cet inventaire.

| Code ici | Code de la recherche | Note |
| --- | --- | --- |
| DP | T4 (annonce à deux-points ou question-réponse) | Le deux-points d'annonce n'est pas sourcé par Wikipédia ni par les études : déduction de cet inventaire, appuyée sur sa fréquence dans le jeu. |
| NM | T1 (fausse opposition) | Wikipédia (en) note que le tour est courant dans les textes qui démontent des idées reçues : à relativiser dans les Duels thématiques. |
| PA | T2, S3 | Parallélisme et antithèse : pas de code à part dans la recherche ; déduction de cet inventaire. |
| TR | T2 (triade) | |
| SU | aucun | Déduction de cet inventaire : effet de suspense répété. |
| CH | T5 (chute ou morale) | Le résumé final est un indice « historique » sur Wikipédia (en) ; la morale plaquée reste citée. |
| RQ | T4 | Le titre en forme de question est sourcé par Wikipédia (fr). |
| IR | T1 | Variante : on pose l'idée reçue pour la démentir. Même réserve que NM. |
| EM | V1, T3 | Ici, l'emphase passe par des tournures (« tout se joue ») plus que par des mots. |
| RE | S3 (gabarit répété) | |
| CO | S1 (ton édifiant), S2 (phrase creuse) | |
| PU | S1 (ton promotionnel) | |
| JA | aucun | Propre au projet : le texte reprend la règle écrite pour le code. |
| (pas de code ici) | P2, P4, P6, S4, T6, T9, V4 | Voir « Ce que la grille de la recherche ajoute ». |
| (rien relevé) | V1 à V3, V5, V6, T7, T8, P1, P3, P5 | Voir la même section. |
