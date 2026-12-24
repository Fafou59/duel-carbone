# PRD — Duel Carbone : la Survie

Spécification de la Survie, issue de la [carte du plan v1.1](https://github.com/Fafou59/duel-carbone/issues/83) : décisions du ticket [Le Mode survie, à côté de la Partie libre](https://github.com/Fafou59/duel-carbone/issues/110), tranchées et calibrées le 5 décembre 2026. Le vocabulaire (Survie, Palier, Boss) est dans [CONTEXT.md](../CONTEXT.md). Les écrans attendent le prototype [L'annonce du Boss et le passage de Palier](https://github.com/Fafou59/duel-carbone/issues/168) ; la construction est suivie dans [Construire la Survie](https://github.com/Fafou59/duel-carbone/issues/169).

## 1. Problème

Une fois le Duel du jour joué, il ne reste que l'Entraînement : une Partie de plus, sans autre enjeu que son record. Rien ne pousse à se mesurer à soi-même ou à un ami sur la durée.

## 2. Solution

La **Survie** : des Duels qui s'enchaînent, de plus en plus serrés, **jusqu'à la première erreur**. Le score est le nombre de Duels gagnés d'affilée. Les Duels sont regroupés en **Paliers**, chacun clos par un **Boss**. Le but n'est pas d'aller au bout (le Palier 5 est un exploit) mais de battre son record, ou celui d'un ami.

Inspirée de « Higher or Lower », sans en garder la chaîne (le Geste qui reste en jeu) : avec le gagnant qui reste, un très gros émetteur devient imbattable en 8 Duels environ ; avec le nouveau Geste qui reste, 39 % des Duels reprennent les mêmes Natures que le précédent (aliments contre aliments, électroménager contre électroménager), contre 10 % avec des Duels indépendants (simulation du 05/12).

## 3. Récits utilisateurs

- J'ai fini mon Duel du jour et j'ai envie de continuer : l'écran de fin et l'accueil me proposent la Survie.
- Je joue tant que je ne me trompe pas ; je sais à quel Palier j'en suis et quel record je dois battre.
- Tous les 6 Duels, un Boss m'attend : je sens que c'est le moment à ne pas rater.
- Quand je me trompe, je vois mon score, mon record, le Duel raté, tous mes Duels et un Conseil.
- Je partage « J'ai survécu 17 duels d'affilée 👑 » pour défier un ami.
- Si je ferme l'onglet, je reprends ma Survie au même Duel : recharger ne permet pas d'échapper à un Duel difficile.

## 4. Règles

| Élément | Règle |
|---|---|
| Fin | à la **première erreur**, sans vie ni seconde chance. Le score est le nombre de Duels gagnés d'affilée (le Boss compte comme un Duel) |
| Palier | **5 Duels**, puis **un Boss** en 6e Duel. Le Palier 5 se répète tant que le joueur ne se trompe pas |
| Courbe | une tranche de Rapport par Duel, en dents de scie : chaque Palier repart une ou deux tranches sous son Boss (tableau ci-dessous). Les tranches sont celles des Duels 1 à 10 d'une Partie (`REGLES.tranchesParDuel`) |
| Boss | **4 fois sur 10 un Duel thématique**, tiré au hasard à chaque Boss, sans garantie : les Duels thématiques restent exceptionnels. Sinon, un Duel tiré au hasard dans la tranche du Boss (une au-dessus du haut du Palier). Le Boss thématique est de Difficulté moyenne ou difficile aux Paliers 1 et 2, difficile ou ultime à partir du Palier 3, choisi d'après son Rapport ; chacun passe à son tour dans son groupe avant de revenir (tour gardé dans le navigateur). Exclus de fait : les 5 Duels thématiques faciles et « Robinet contre bouteille » (×2 430) |
| Duels thématiques | seulement en Boss, jamais ailleurs dans la Survie. Les Gestes réservés n'apparaissent donc qu'avec leur Duel thématique |
| Tirage des autres Duels | indépendants les uns des autres, comme dans l'Entraînement (Geste d'abord, Coefficient d'équilibrage, plancher, plafond, Combinaisons interdites, Parcours). Comme dans une Partie, **jamais deux fois la même paire** dans une même Survie ; s'il ne reste plus de paire dans la tranche, la plus proche. Un même Geste peut revenir, et deux Duels de suite peuvent opposer les mêmes Natures : les règles « aucun Geste deux fois » et « jamais les mêmes Natures que le Duel précédent », pensées pour une chaîne où un Geste reste en jeu, ont été abandonnées à la construction (08/12/2026) |
| Reprise | une Survie interrompue reprend au même Duel, sur le même appareil. Si le jeu est fermé en plein Duel, il se rouvre directement dedans (issue 223) ; quittée avec la croix, ou après un toucher sur le Rappel du matin, elle attend à l'accueil (« Reprendre ma Survie ») |
| Record | Duels gagnés d'affilée, gardés dans le navigateur (le Palier n'est pas affiché, pour alléger, 09/12) ; dans la Progression du Compte, le meilleur des deux appareils |
| Carnet | chaque Geste dont l'Empreinte est révélée devient un Geste découvert |
| Taux d'erreur | les réponses comptent, comme celles de l'Entraînement ; envoyées au fil de la Survie (tous les 10 Duels, puis à la fin) pour qu'une longue Survie abandonnée ne perde pas tout. Aucune donnée nouvelle n'est envoyée |
| Conseil | un en fin de Survie, de préférence lié au Duel raté (règle des Parties) |
| Partage | texte seul : « J'ai survécu 17 duels d'affilée 👑 », « Sauras-tu faire mieux ? », lien `?ref=survie` (sans le Palier, 09/12). Ni grille ni image pour l'instant |
| Classement | aucun : seulement le record personnel |

### La courbe

| Palier | Duels 1 à 5 (tranche du Duel n d'une Partie) | Boss au hasard | Boss thématique |
|---|---|---|---|
| 1 | 1 · 1 · 2 · 2 · 3 | tranche 4 | moyen ou difficile |
| 2 | 2 · 3 · 3 · 4 · 4 | tranche 5 | moyen ou difficile |
| 3 | 4 · 5 · 5 · 6 · 6 | tranche 7 | difficile ou ultime |
| 4 | 6 · 7 · 7 · 8 · 8 | tranche 9 | difficile ou ultime |
| 5, répété | 7 · 8 · 8 · 9 · 9 | tranche 10 | difficile ou ultime |

### Le calibrage (05/12/2026)

**Les objectifs** : 3 Survies sur 4 atteignent le premier Boss, une sur deux environ le bat, et le Palier 5 reste un exploit. Fabien a écarté une courbe qui tenait des objectifs plus généreux (Palier 5 pour 1 Survie sur 30) parce qu'elle s'arrêtait aux Duels moyens : il veut des Duels difficiles et ultimes, quitte à rendre le Palier 5 presque mythique.

**Les données** : les Taux d'erreur de production (table `reponses`, 508 réponses sur 140 paires au 05/12), lissés selon le Rapport (régression logistique sur ln Rapport : réussite = 1 / (1 + e^−(0,18 + 0,69 × ln Rapport))). Avec une cinquantaine de réponses par tranche, chaque tranche brute est à ±13 points près, d'où le lissage. Réussite lissée au milieu de chaque tranche, du Duel 1 au Duel 10 : 98, 94, 89, 82, 76, 71, 67, 65, 62, 60 %. Un Boss thématique est réussi environ 70 % du temps (moyen ou difficile) et 64 % (difficile ou ultime).

**Les jalons attendus** :

| Jalon | Part des Survies |
|---|---|
| Premier Boss atteint (Duel 6) | 76 % |
| Premier Boss battu | 58 % |
| Palier 3 atteint (Duel 13) | 21 % |
| Palier 4 atteint (Duel 19) | 1 sur 30 |
| Palier 5 atteint (Duel 25) | 1 sur 350 |
| Premier tour du Palier 5 bouclé (Duel 31) | 1 sur 5 200 |
| Survie médiane | 7 Duels |
| 1 Survie sur 10 dépasse | 15 Duels |

**Le recalage** : `survie/terminee/<score>` donne directement la part des Survies qui dépassent chaque Duel. Quelques semaines après la mise en production, on la compare à ces jalons et l'on retouche les tranches de `REGLES.survie` (les joueurs de Survie, déjà habitués au jeu, réussiront sans doute mieux que la moyenne). `npm run simuler:survie` rejoue la courbe de `REGLES.survie` sur le vrai catalogue et la compare à ces jalons (à la construction, le 08/12 : 75 % au premier Boss, 58 % le battent, 21 % au Palier 3, 1 sur 30 au Palier 4, 1 sur 360 au Palier 5, médiane de 7 Duels) ; un test vérifie qu'elle s'en écarte peu.

## 5. Écrans

- **Accueil** : tant que le Duel du jour n'est pas joué, il prime ; la Survie est alors au même rang que l'Entraînement. Une fois le Duel du jour terminé, la Survie est mise en avant sur l'accueil et sur l'écran de fin du Duel du jour.
- **La couleur de la Survie** : l'or (le Boss, le bouton qui lance une Survie). Elle la distingue du reste du jeu et servira à la mettre en avant, par exemple après le Duel du jour.
- **Pendant la Survie** : l'en-tête d'une Partie, adapté : « Palier 3 », l'étiquette de Difficulté du Duel (ou « 👑 Boss », avec ★ si c'est un Duel thématique), « 🔥 17 d'affilée · record 12 ». Dessous, la barre du seul Palier en cours, sur toute la largeur, comme la barre de progression d'une Partie (choisie sur prototype en décembre 2026, branche `prototype/animations-partie`) : 5 segments aux couleurs de leur Difficulté, puis le segment doré du Boss ; au premier Duel d'un Palier, ils s'allument l'un après l'autre, puis le segment du Duel en cours se remplit. La barre ne s'étend pas jusqu'au record : un drapeau 🏁 marque seulement le Duel qui le battrait s'il tombe dans ce Palier, puis « 🏆 Record battu ! (+2) ».
- **Annonce du Boss** : plein écran, sombre et doré, avant le 6e Duel du Palier (le bouton ou Échap la ferment) : « Palier 3 · Duel 6 », 👑 **BOSS**, les deux Gestes face à face, puis l'enjeu en or.
  - Duel thématique : ★ son titre, son accroche, puis « Réussis ce Duel pour passer au Palier 4. »
  - Duel tiré au hasard : les noms des deux Gestes, puis « Plus difficile que tous les Duels jusqu'ici. Réussis-le pour passer au Palier 4. »
  - Bouton « Affronter le Boss ».
- **Passage de Palier** : après un Boss battu, un court écran : « 👑 Boss battu ! », « Palier 4 » en grand et une phrase propre au Palier, tirée au hasard. Il passe seul au Duel suivant au bout de 3,2 s (une barre de temps, sauf si les animations sont réduites) ; « C'est parti → » pour aller plus vite, « Attendre » pour rester. Le ton suit la courbe : on taquine le joueur, on devient de plus en plus sérieux, puis on le félicite une fois le Palier 5 bouclé (il a « gagné »).
  - Palier 2 : « Ce n'était que l'échauffement. On joue pour de vrai ? » · « Le premier Boss ? Une mise en bouche ! » · « Trop facile ? Profites-en, ça ne va pas durer. » · « Bravo, tu as fini le tutoriel. » · « Prêt à enlever les petites roues ? »
  - Palier 3 : « Ça commence à chauffer. Tu tiendras encore longtemps ? » · « La température monte. Garde la tête froide. » · « Jusqu'ici c'était évident, ça va se corser… » · « Tu transpires un peu, non ? » · « Tu penses pouvoir passer ce nouveau Palier ? »
  - Palier 4 : « Toujours là ? Plus pour très longtemps… » · « Encore toi ? Ici, les Duels ne te feront plus de cadeaux. » · « Ce tombeau sera votre tombeau. »
  - Palier 5 : « Ça devient sérieux. Tu n'es pas là pour rigoler. » · « Dernier Palier, fini de jouer. » · « Fini de rire. Chaque Duel se joue sur un fil. »
  - Palier 6 et suivants (le Palier 5 qui se répète ; le numéro continue de monter) : « Respect : on a affaire à une pointure. » · « Tu as dompté le mode Survie. Chaque Duel de plus est un exploit. » · « Chapeau bas. Jusqu'où iras-tu ? »
- **Fin de Survie** : les mêmes priorités d'affichage que la fin d'une Partie.
  - « Survie terminée », le score (« 17 Duels d'affilée », sans le Palier atteint depuis le 09/12, pour alléger), un message (« Le Boss du Palier 3 a eu raison de toi. », « Tombé au Duel 4 du Palier 2, sur la route du Boss. », ou avant le premier Boss « La prochaine sera la bonne ! »), puis le record (« Ton record : 12 Duels d'affilée » ou « 🏆 Nouveau record ! »).
  - « Le Duel qui t'a eu » : sa case rouge du Récapitulatif (« Duel 18 · Boss »), qui rouvre son explication.
  - « Rejouer une Survie », « Défier mes proches » (partage, section 4), puis le Conseil, choisi d'après les Gestes du Duel raté.
  - Le Récapitulatif, réduit aux 10 derniers Duels au-delà de 10 (ceux qui mènent à l'erreur), avec « Voir les 17 Duels ».

Écrans tranchés sur prototype (ticket « L'annonce du Boss et le passage de Palier ») ; le prototype jouable reste sur la branche `prototype/survie-ecrans`.

## 6. Mesure

`survie/lancee` au premier Duel (une Survie reprise n'est pas recomptée) ; `survie/terminee/<score>` à la fin, exact jusqu'à 49 puis `50+`. Le Palier atteint se déduit du score ; ni le Boss battu ni le Boss raté ne sont envoyés à part. Lien de partage `?ref=survie`.

## 7. Pas encore tranché

- **Un Boss « piège »** : une paire au fort Taux d'erreur plutôt qu'une tranche de plus, quand les réponses seront assez nombreuses (avec les Gestes sous-estimés et surestimés).
- **Se comparer aux autres** : un « mieux que x % des Survies », compté sans identité comme le Rang du jour, si la mesure montre que la Survie est jouée.
- **Remplacer l'Entraînement** par la Survie, si l'Entraînement n'est presque plus lancé.
