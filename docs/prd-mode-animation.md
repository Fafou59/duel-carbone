# PRD — Duel Carbone : le Mode animation

Spécification du Mode animation : décisions du [ticket 113](https://github.com/Fafou59/duel-carbone/issues/113#issuecomment-7174174049), recherche du [ticket 128](https://github.com/Fafou59/duel-carbone/issues/128) ([note](recherches/durable-objects-seance.md)), prototypes validés le 26/11 (branche `prototype/mode-animateur`, [verdict](https://github.com/Fafou59/duel-carbone/issues/129#issuecomment-7199658599)) et [ADR 0007](adr/0007-seance-durable-object-pseudo-ephemere.md). Améliorations décidées après le premier essai, le 09/12 : [issue 179](https://github.com/Fafou59/duel-carbone/issues/179), en trois PR ; ce document décrit ce que chacune a livré. Le vocabulaire (Mode animation, Séance, Animateur, Participant, Classement) est dans [CONTEXT.md](../CONTEXT.md).

## 1. Problème

Duel Carbone se joue seul. Or les ordres de grandeur de l'empreinte carbone se discutent très bien à plusieurs : atelier RSE, Fresque du Climat, réunion d'équipe. Il n'existe aucun moyen de faire jouer une salle ensemble, et donc aucun moyen de toucher ce public, qui parlerait ensuite du jeu à ses proches.

## 2. Solution

Un **Mode animation**, inspiré des quiz en direct : l'Animateur projette une **Séance** depuis son ordinateur ou son téléphone, ou pose ce téléphone au milieu de la table ; les **Participants** la rejoignent avec leur téléphone (QR code ou code) ; chaque Duel s'affiche en même temps partout, chacun répond sur son téléphone, puis l'Animateur révèle la réponse à toute la salle, avec la part de la salle qui a trouvé. Gratuit, sans compte, ouvert à tous.

## 3. Public cible

- **L'Animateur** : animateur de Fresque du Climat, référent RSE, manager qui veut lancer une discussion, enseignant. Il découvre le Mode animation par un lien discret du jeu, ou par le bouche-à-oreille.
- **Les Participants** : des adultes en atelier, souvent sans avoir jamais joué, sur leur propre téléphone.

## 4. Récits utilisateurs

### L'Animateur
- Je crée une Séance en un clic, sans compte ni réglage ; si je découvre, « Comment ça marche » me montre le déroulé en quatre images.
- J'affiche un QR code et un code faciles à lire de loin, et je vois arriver les pseudos. Je peux aussi envoyer le lien de la Séance dans un message.
- Je lance chaque Duel, je vois combien ont répondu ; la réponse se révèle dès que tout le monde a répondu, ou plus tôt si je le décide : pas de chrono.
- À la révélation, je vois la réponse de la salle Geste par Geste, et je peux ouvrir le détail des émissions pour expliquer un Duel où beaucoup se sont trompés.
- Je peux retirer un pseudo déplacé d'un clic.
- À la fin, je montre le Classement final, les Duels qui ont le plus trompé la salle et un Conseil, puis je peux relancer une nouvelle Séance, avec d'autres Duels et un autre Conseil.
- Si je ferme mon onglet par erreur, je reprends la Séance en rouvrant la page.

### Le Participant
- Je scanne le QR code, ou j'ouvre le lien reçu, je tape un pseudo, et j'attends le lancement.
- Je réponds sur mon téléphone ; ma réponse attend la révélation de l'Animateur.
- À la révélation, je vois si j'ai trouvé, la part de la salle qui a répondu comme moi, et l'explication, que je lis à mon rythme.
- Entre deux Duels, je vois mon score, mon rang et une petite phrase.
- À la fin, je vois mon score, mon rang, ma médaille, le Conseil (avec son lien), mon Récapitulatif, et une invitation à jouer le Duel du jour.
- Si mon téléphone se met en veille, je retrouve la Séance où elle en est.

## 5. Règles

| Règle | Valeur |
| --- | --- |
| Duels d'une Séance | 10, tirés comme une Partie libre (du facile à l'ultime), **toujours avec un Duel thématique**, placé selon son Rapport. La règle « jamais plus de 3 Parties de suite sans Duel thématique » ne s'applique pas. |
| Tirage | Par l'appareil de l'Animateur (ordinateur ou téléphone), qui écarte ses paires récentes et, comme l'Entraînement, les Duels du jour des 10 derniers jours, aujourd'hui compris (issue 226) : la fin de la Séance invite à jouer celui du jour. Si le calendrier n'est pas arrivé 2 s après l'appui sur « Créer la séance », la Séance se crée sans lui, et n'écarte alors que le Duel du jour déjà commencé sur cet appareil. Le serveur vérifie que chaque paire est jouable, sans contrôler les Duels du jour. |
| Rythme | Pas de chrono. L'Animateur lance, révèle, montre le classement, passe au Duel suivant. **Révélation automatique** dès que tous les Participants ont répondu, 1,5 s après la dernière réponse (le temps de voir la jauge pleine) ; l'Animateur peut révéler plus tôt (décidé le 28/11). Un appui moins de 0,8 s après un changement d'étape est ignoré, pour qu'un double-clic ou un rebond de touche ne saute pas une étape (constaté le 28/11). |
| Réponse | Une seule par Duel, non modifiable. Les réponses se ferment à la révélation : qui n'a pas répondu ne marque pas de point. |
| Score | Nombre de bonnes réponses, sur les Duels joués. La vitesse ne compte pas. |
| Arrivée en cours | Possible tant que la Séance n'est pas terminée ; le score ne compte que les Duels joués. |
| Classement | **Systématique** (issue 179 : l'option « Sans classement » a disparu), et **en jeu à partir de 2 Participants** : à 0 ou 1, ni classement intermédiaire, ni classement final, ni médaille (`classementEnJeu`, recalculé à chaque étape ; décidé le 28/11). **Rang** : les ex aequo partagent le leur, et le suivant compte tous ceux qui le précèdent (1, 2, 2, **4** ; 1, 1, **3**). **La médaille suit le rang** : or au rang 1, argent au rang 2, bronze au rang 3. Deux premiers ex aequo donnent donc or, or, bronze, et trois premiers, or, or, or, sans argent ni bronze ; toute la salle à 0 est première. ▲▼ comptent les rangs gagnés ou perdus depuis le Duel précédent. (Jusqu'au 09/12, le rang suivait les paliers de score : 1, 1, 2.) |
| Classement intermédiaire | Après les Duels 1 à 9. **Jamais après le Duel 10**, pour garder la surprise du classement final. **À 0 ou 1 Participant, cette étape n'existe pas** : de la révélation, on passe directement au Duel suivant (décidé au lot 1). |
| Phrases du téléphone | **9 phrases par catégorie de place** (en tête seul, en tête à égalité, dernier, podium, milieu), **une par classement intermédiaire** (après les Duels 1 à 9), écrite pour son moment de la Séance (le début, l'arrivée des Duels moyens puis difficiles, le Duel ultime qui reste) : un Participant ne lit jamais deux fois la même. Sans hasard (décidé au lot 3). |
| Conseil | Choisi par l'appareil de l'Animateur : le premier Conseil lié au Duel le plus raté par la salle, puis au suivant, en écartant ses 10 derniers Conseils montrés (`choisirConseil`). Le même sur l'écran projeté et les téléphones. |
| Taux d'erreur | Les réponses d'une Séance comptent dans le Taux d'erreur de leur paire (ADR 0006). L'écran ne montre que la salle. |
| Pseudo | Toujours demandé (issue 179). 20 caractères au plus, sans filtre automatique ; la saisie s'arrête au 20e caractère, avec un compteur (28/11). **Retirer un pseudo retire le Participant** de la Séance, avec ses réponses : son téléphone est déconnecté et son jeton oublié ; il peut revenir sous un autre pseudo (décidé au lot 1). |
| Limites | Jusqu'à 100 Participants par Séance, **sans minimum** : à 0, la Séance est une **discussion collective** (l'Animateur projette les Duels, la salle en débat à voix haute ; ni jauge, ni part de la salle, ni tableau des Duels ratés ; le classement final devient « Les 10 Duels sont joués ! », avec le Conseil). Le minimum de 2 Participants du lot 1 a été retiré le 28/11 ; fermeture 3 h après la création ; tout effacé sous 24 h (ADR 0007). |
| Rien d'autre ne bouge | Une Séance ne compte ni pour la Série, ni pour le record de la Partie libre, ni pour la Partie du jour. |

## 6. Écrans (validés par prototype)

### L'écran projeté de l'Animateur
Pensé pour un projecteur en 16:9 ; le classement final tient sans défiler de 1280×720 à 1920×1080. Sur un téléphone, la mise en page change : voir « Sur un téléphone », plus bas.

- **Écran de création** (allégé, issue 179) : « Animer une Séance » ; « Projette les Duels, chacun répond sur son téléphone. » ; « Créer la Séance » et « Comment ça marche » ; « Pseudos et réponses effacés sous 24 h », avec un lien vers les Mentions légales. Le reste (limites, jeu sans téléphone, rangs) est dans En savoir plus.
- **« Comment ça marche »** : un carrousel dans une fenêtre, une image et un texte par vue, sans défilement automatique ; il se parcourt au doigt, avec ses boutons, ou aux flèches du clavier. Quatre vues : *Affiche l'écran* ; *Fais entrer les participants* ; *Lance les duels* ; *Découvrez le podium*.
- **Attente** : logo et nom en haut à gauche ; « Rejoins la Séance avec ton téléphone » ; QR code, puis « Scanne le QR code, ou va sur duelcarbone.fr/rejoindre et tape le code : » et le code de 6 caractères (sans 0/O ni 1/I) ; « Copier le lien » ; nombre de Participants et pseudos qui apparaissent ; frise d'icônes qui défile en bas ; « Lancer le premier Duel » en haut à droite.
- **Duel** : barre de suivi comme dans une Partie (Duel n/10, Difficulté ou ★ thématique, 10 segments) ; annonce du Duel thématique ; les deux Gestes l'un sous l'autre, qui remplissent la largeur et la hauteur libres (09/12), sans numéro, « VS » au centre ; description de la Quantité bien lisible. **Colonne de droite** : QR code, code et « Copier le lien », jauge « 18 / 24 ont répondu », pseudos dans l'ordre des réponses.
- **Révélation** : « ×N fois plus » au centre, sur deux lignes, à cheval sur les deux Gestes, en plus grand que leurs titres : c'est le chiffre à retenir (09/12) ; Empreintes à droite ; sous chaque Geste, une petite jauge « 54 % de la salle (13) », verte pour le bon Geste, grise pour l'autre ; explication du Duel thématique ; bouton « Voir le détail des émissions », en bas à gauche, qui ouvre la Répartition dans une fenêtre, en textes aussi grands que le permet son nombre de lignes, sans défiler (10/12) ; à sa fermeture, le bouton principal reprend le focus, pour qu'Espace fasse avancer la Séance.
- **Classement intermédiaire** (blocs échangés par l'issue 179) : au centre, « Le classement après n Duels » et le top 10 en grand, avec le rang, le pseudo, une barre de score (ses bonnes réponses sur les Duels joués), le score et ▲▼ ; dans la colonne de droite, « Les bonnes réponses de la salle », une barre horizontale par Duel joué, son numéro à la couleur de sa Difficulté.
- **Révélation du Duel 10** : la colonne reste, avec 🥁 « Qui monte sur le podium ? » ; le bouton mène au classement final.
- **Classement final** : top 10 en deux colonnes, médaille après le nom ; tableau des 3 Duels qui ont le plus trompé la salle (numéro, équivalence en icônes, % de réponses fausses) ; cadre du Conseil (titre plus grand, lien plus discret) ; « 📱 Le Duel du jour t'attend sur ton téléphone, un nouveau chaque jour sur duelcarbone.fr » ; « Rejouer une nouvelle Séance ».
- **Lien à partager** (issue 179) : un bouton sous le code donne l'adresse seule, `https://duelcarbone.fr/rejoindre/<code>`, pour qui ne peut pas scanner le QR code (à distance, en visioconférence). Sur ordinateur, il la copie et dit « Lien copié » ; sur téléphone, « Partager le lien » ouvre le menu de partage. Après un clic à la souris, le focus revient à la page, pour qu'Espace reste le bouton principal.
- **Écran allumé** (issue 179) : l'écran de l'Animateur ne se met pas en veille, de l'attente à l'écran de fin (Screen Wake Lock, `src/navigateur/ecran-allume.ts`). Le navigateur lâche ce verrou quand l'onglet passe à l'arrière-plan : il est redemandé au retour. S'il le refuse ou ne sait pas le faire, rien ne change et rien n'est dit.
- Toutes les commandes de l'Animateur marchent au clavier (Espace pour le bouton principal).

### L'écran de l'Animateur sur un téléphone (issue 179)
Le téléphone, posé en paysage au milieu de la table, sert d'écran commun. Repère : 800×360. Cette mise en page s'applique sous 1000 px de large ou 500 px de haut (`src/navigateur/taille-ecran.ts`, `PetitEcran.css`) ; au-dessus, l'écran projeté ne change pas.

- **Pas de colonne de droite**, mais une ligne en haut : « Duel 4/10 », la Difficulté ou ★ thématique, la question, « 3 / 4 ont répondu » et « Inviter ». Ce bouton ouvre une fenêtre avec le QR code, le code, le lien à partager et les Participants, qu'on peut toujours retirer.
- **En bas, une barre de boutons toujours visible**, qui a sa place dans la page et ne recouvre donc aucun Geste ; sans la mention « Espace », absente aussi de tout appareil tactile.
- **Un Duel tient sans défiler**, annonce thématique comprise ; seule l'explication d'un Duel thématique, après la révélation, peut demander de défiler. Le rapport « ×N fois plus » tient sur une ligne et se place à droite, entre les deux Empreintes qu'il compare : au centre, il couvrirait un titre.
- **Le classement intermédiaire prend toute la largeur**, sur deux colonnes au-delà de 5 Participants ; les bonnes réponses de la salle viennent dessous. L'attente garde l'essentiel (QR code, code, lien, pseudos) sans la frise ; le classement final défile, le top 10 d'abord. Pas de 🥁 à la révélation du Duel 10.
- **Debout**, tout s'empile, et un bandeau propose, sans rien bloquer, « Tourne ton téléphone pour mieux voir ».
- Rien ne passe sous l'encoche (`safe-area-inset`).

### Les animations (issue 179)
Elles rythment la Séance sans la ralentir. Les durées sont réunies dans `src/ecrans/animation/animations.ts`.

- **Duel thématique** : sur l'écran commun, une carte ★ s'ouvre au centre comme en solo (titre, accroche, les deux icônes), puis se range dans le bandeau bleu après 4 s, ou dès que l'Animateur appuie. Ce n'est pas une fenêtre : elle ne bloque pas les réponses. La révélation automatique attend qu'elle soit rangée. Sur les téléphones, pas de carte : l'étiquette ★ se retourne et le bandeau glisse en place, sans retarder la réponse.
- **Révélation** (2,5 s) : les barres de la salle montent, puis le bon Geste s'allume et les Empreintes apparaissent, enfin le « ×N » défile. Avant cet instant, rien ne trahit la réponse : la barre du bon Geste reste grise. Des confettis si au moins la moitié des réponses sont bonnes. Sans réponse de la salle (discussion collective), pas de barres à attendre : 1,5 s.
- **Classement intermédiaire** (2 s) : l'ancien ordre s'affiche, les scores montent, les lignes glissent à leur nouvelle place. Au premier, tout le monde part de zéro, sans rang. Sur le téléphone du Participant, seuls son score et ▲▼ s'animent.
- **Classement final** (4 s) : le podium, seul et en grand, se dévoile de la dernière médaille à la première, les ex aequo ensemble, avec de grands confettis au rang 1 ; puis le reste de l'écran apparaît. Pas de podium sans Classement (moins de 2 Participants).
- **Suspense sur les téléphones**, pour ne pas devancer l'écran commun : 1,5 s de « Et la réponse est… » à la révélation (le score en haut attend lui aussi), 4 s de « Regarde l'écran : le podium se dévoile ! » à la fin.
- **Un appui pendant une animation** l'amène à sa fin sans changer d'étape ; il faut un second appui pour avancer. Un appui qui arrive moins de 0,8 s après la fin d'une animation est ignoré, comme après un changement d'étape : qui voulait l'abréger ne saute pas une étape.
- **Seulement en direct** : une animation ne joue que si l'écran a vu l'étape changer. Une page rechargée, ou un téléphone qui se reconnecte, affiche tout de suite l'état final (`src/navigateur/etape-en-direct.ts`).
- **Animations réduites** : si l'appareil le demande, tout s'affiche fixe, sans confettis, et le premier appui fait avancer. Les deux messages de suspense restent, immobiles : l'écran commun, lui, peut jouer ses animations. Aucun son, aucune nouvelle dépendance.

### Le téléphone du Participant
L'écran de jeu actuel, avec ces ajustements :

- **Accès depuis le jeu** (28/11) : le lien du pied de page « Animer ou rejoindre une Séance » (« Jouer à plusieurs : anime une Séance en famille, en atelier… » depuis le 02/12 : en gris, l'ancien libellé passait pour une fonction désactivée) ouvre `#seance`, une page à deux choix : « J'ai un code » (champ du code, qui mène à `#rejoindre/<code>`) ou « J'anime » (« Créer une Séance », `#animer`).
- **Rejoindre** : code rempli par le QR code (sinon à taper), pseudo (« 20 caractères au plus (n/20). Il est effacé à la fin de la Séance. »), « Rejoindre » ; frise d'icônes fixe en bas, qui continue sur l'attente.
- **Attente** : « C'est bon, Camille ! Regarde l'écran : la Séance va bientôt commencer. »
- **Duel** : après le choix, la carte reste marquée « Ton choix », l'autre s'estompe, et un bandeau en bas (à la place de « Duel suivant ») : « ✓ Réponse envoyée · 6/24 ont répondu · Regarde l'écran ».
- **Révélation** : après « Et la réponse est… », cartes révélées, **animations de bonne réponse comme dans une Partie**, verdict, « 54 % de la salle comme toi », explication et tableau ; pas de bandeau.
- **Classement intermédiaire** : sur toute la hauteur de l'écran, en grand (28/11) : score, rang (« 2e ex aequo sur 24 ») avec ▲▼, phrase selon la place. Catégories, dans cet ordre (décidé au lot 3, `src/domaine/seance-phrases.ts`) : en tête seul ou à égalité (rang 1) ; dernier (personne derrière, ex aequo compris), avant le podium ; podium (rangs 2 et 3), seulement à partir de 4 Participants ; milieu pour tous les autres. Pas de catégorie « top 10 » : elle n'aurait de sens qu'au-delà d'une vingtaine de Participants. À 3 Participants, le 3e a les phrases du dernier et le 2e celles du milieu.
- **Sans réponse** : à la révélation, « Pas de réponse à temps : ce Duel ne compte pas pour toi » (ou « Tu joues dès le prochain Duel » pour qui est arrivé pendant sa révélation) ; dans le Récapitulatif, la case compte comme ratée et son détail dit « Pas de réponse à ce Duel ».
- **Fin** : score, rang, médaille ; « Jouer le Duel du jour » (`?ref=seance`) ; le Conseil, avec son lien ; le Récapitulatif, dont chaque case ouvre le détail du Duel et affiche « x % de la salle comme toi », ou « Pas de réponse » (28/11).

## 7. Décisions d'implémentation

- **Serveur** : un Durable Object par Séance, nommé par le code, juridiction `eu`, stockage SQLite, WebSockets avec mise en veille ; alarme à +24 h qui efface tout (ADR 0007). Les adresses `/api/seance/*` du Worker créent la Séance et ouvrent les connexions.
- **Domaine partagé** : les règles de la Séance (étapes, réponses, score, rang, médailles, part de la salle) en fonctions pures dans `src/domaine/`, utilisées par le jeu et par le Durable Object, comme le Rang du jour.
- **Navigateur** : une connexion qui se rétablit d'elle-même (avec le jeton) et rend `null` au lieu d'une erreur ; la mémoire du navigateur garde le jeton de la Séance en cours, les paires et les Conseils récents de l'Animateur.
- **Reprise sur le téléphone** (issue 225) : avant de reprendre une Séance gardée en mémoire, le téléphone demande au serveur si elle existe encore. Effacée, elle est oubliée et le champ du code s'affiche. Terminée, elle reste lisible si son code est dans l'adresse (page rechargée) ; sur `/rejoindre` sans code, elle est oubliée. Le code s'inscrit dans l'adresse dès que la Séance a accepté le téléphone. Si le serveur ne répond pas, le téléphone garde la Séance et tente la reprise.
- **QR code** : généré dans le navigateur à partir de l'adresse de la Séance, avec la bibliothèque `qrcode` (déjà utilisée par les scripts), chargée seulement avec l'écran de l'Animateur. Il ouvre `/#rejoindre/<code>` (la page arrive avec le téléphone du Participant, lot 3) ; sous le QR code, l'écran projeté affiche l'adresse courte `duelcarbone.fr/rejoindre` et le code, pour qui les tape à la main. Le Worker renvoie `/rejoindre` (et `/rejoindre/<code>`) vers `/#rejoindre` (`run_worker_first`, `src/domaine/adresse-courte.ts`) ; le jeu fait de même au démarrage quand son service worker sert la page sans passer par le serveur (décidé le 28/11).
- **Compatibilité du Classement systématique** (issue 179) : le jeu est gardé en cache sur les appareils. Le serveur accepte encore une création qui envoie `classement` (valeur ignorée) et répond toujours `avecClassement: true`. Une Séance « sans classement » en cours au moment du déploiement se termine sans pseudo ni classement : sa base garde la colonne `classement` à 0, et les écrans savent encore l'afficher.
- **Messages** : l'état complet de la Séance est renvoyé à chaque connexion ; ensuite, une étape à la fois.
- **Animer le Classement** (issue 179) : chaque ligne porte le score d'avant le dernier Duel (`bonnesAvant`) ; l'écran en déduit l'ancien ordre (`classementAvant`), sans autre message du serveur.

### Événements de mesure d'audience
Construits au lot 4 (`src/navigateur/mesure.ts`), envoyés comme les autres à GoatCounter, sur l'adresse publique seulement ; aucun ne porte le code de la Séance ni un pseudo.
- `seance/creee` part de l'appareil de l'Animateur quand le serveur a créé la Séance (pas si la création échoue) ; « Rejouer une nouvelle Séance » en crée une autre, comptée elle aussi.
- `seance/rejointe` part du téléphone à la première vue que le serveur lui envoie après « Rejoindre » : c'est elle qui dit que la Séance l'a accepté. Un refus (Séance pleine, pseudo refusé) n'est pas compté, ni une reconnexion (veille, page rechargée), qui ne repasse pas par « Rejoindre ». Un Participant retiré qui revient sous un autre pseudo est compté une seconde fois.
- `seance/terminee/<nombre de Participants>` part de l'appareil de l'Animateur au clic qui ouvre le classement final (ou les résultats), une seule fois, avec le nombre exact de Participants encore dans la Séance (100 au plus : assez peu de valeurs pour les garder toutes). Réafficher l'écran de fin ne recompte rien. Rapporté à `seance/creee`, il dit combien de Séances vont au bout.
- `?ref=seance` sur « Jouer le Duel du jour », à la fin de la Séance sur le téléphone : GoatCounter range ces arrivées sous la provenance `seance`, puis le jeu efface `?ref=…` de l'adresse, comme pour le QR code de l'accueil.
- Le lien à partager n'est pas compté : l'événement `partage` est réservé au partage du jeu.
- `conseil/lien` sur le téléphone, comme en fin de Partie (et depuis l'écran projeté, si l'Animateur suit le lien).

La page **Mentions légales et vie privée** (`/mentions-legales`) explique la Séance juste après « Ta vie privée » : le jeton tiré par le téléphone, le pseudo et les réponses gardés par le serveur, la fermeture à 3 h et l'effacement à 24 h, le responsable (l'éditeur) et l'absence de bandeau. La page **En savoir plus** présente le Mode animation (« Jouer à plusieurs »).

## 8. Stratégie de test

- **Vitest** sur le domaine de la Séance : étapes et transitions, fermeture des réponses à la révélation, score avec arrivée en cours, rang (1, 2, 2, 4 et 1, 1, 3), médailles, ▲▼, phrases (une par classement et par catégorie, toutes différentes), choix du Conseil.
- **Le Durable Object** avec `@cloudflare/vitest-plugin`, dans une configuration à part : création, connexion, une seule identité par connexion, reconnexion avec le jeton, commandes réservées au jeton d'Animateur, limite de 100 Participants, fermeture à 3 h, effacement par l'alarme, paires vérifiées, création avec et sans le champ `classement`, Séance « sans classement » déjà en cours.
- **Playwright** (`e2e/seance.spec.ts`, lot 4) : une Séance entière au clavier, un onglet Animateur (1280×720) et deux téléphones (375×812), dont un qui se reconnecte en plein Duel (onglet fermé puis rouvert sur l'adresse du QR code), axe-core sur chaque écran, carrousel compris, clair et sombre. Un second parcours met l'Animateur sur un téléphone en 800×360, puis debout : bouton visible, rien de recouvert, pas de défilement pendant un Duel, axe-core là aussi (issue 179). Les animations y jouent vraiment : carte du Duel thématique rangée d'un toucher, podium abrégé d'un appui, page rechargée sur l'état final ; la discussion collective se joue avec les animations réduites. La Séance y vit dans son vrai Durable Object : `playwright.config.ts` lance un second serveur, `wrangler dev` (moteur local, base D1 locale, `SEANCE_SANS_JURIDICTION=oui`), qui sert le site construit avec le Worker. Le zoom à 200 % de l'écran projeté reste à vérifier (l'écran est pensé pour un projecteur en 16:9).

## 9. Hors périmètre (lot futur)

Mort subite entre ex aequo, filtre automatique des pseudos en français, téléphone de l'Animateur comme télécommande, choix des Duels par l'Animateur, compte d'Animateur.

## 10. Lots de construction

1. **Le serveur de la Séance** : Durable Object, routes `/api/seance/*`, domaine partagé, tests ; vérification de la juridiction `eu` sur un aperçu.
2. **L'écran de l'Animateur** : lien discret de l'accueil, création, tous les écrans projetés, « Rejouer ».
3. **Le téléphone du Participant** : rejoindre, attente, Duel, révélation, classement intermédiaire, fin, Récapitulatif, reconnexion, phrases.
4. **Mesure, Vie privée et En savoir plus**, `CLAUDE.md`, tests de bout en bout de la Séance entière (issue 137 ; la vie privée est dans la page Mentions légales et vie privée de l'issue 142).
5. **Améliorations après le premier essai** ([issue 179](https://github.com/Fafou59/duel-carbone/issues/179)) : rangs et médailles, Classement systématique, lien à partager, écran de création et carrousel (PR 1) ; écran entre les Duels et affichage sur téléphone (PR 2) ; animations (PR 3).
