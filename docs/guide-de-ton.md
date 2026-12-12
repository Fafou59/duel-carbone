# Guide de ton des textes du jeu

Ce guide dit comment écrire tout texte qu'un joueur lit : écran, bouton, verdict, notification, duel spécial, conseil, page à lire. Il traduit les décisions de Fabien du 11 décembre 2026 (ticket #157). Le jeu doit sonner comme son auteur parlant à quelqu'un, pas comme un texte généré. Les raisons et les sources sont dans la recherche [`recherches/marqueurs-texte-ia.md`](recherches/marqueurs-texte-ia.md).

Une phrase que Fabien revendique l'emporte sur ce guide. Ses textes validés, plus bas, servent de modèles.

## À qui on parle

On tutoie toujours. Le lecteur change selon l'endroit :

| Où | À qui | Ce que ça change |
|---|---|---|
| Duel du jour, tutoriel, accueil | **Un proche curieux.** Le climat n'est pas son sujet ; il joue cinq minutes parce qu'on lui a envoyé le lien. | Aucun mot technique, aucune leçon. On suppose qu'il ne sait rien et qu'il n'a rien demandé. |
| Survie, séries du Duel du jour | **Un joueur.** Il vient pour le défi. | On peut le taquiner : « Tu transpires un peu, non ? » |
| Mode animation | Entre les deux : une salle qui joue ensemble. | Encourager la salle, sans chambrer quelqu'un devant les autres. |
| Détails d'un geste, En savoir plus | **Un lecteur intéressé**, venu exprès pour comprendre. | Plus de précision et de chiffres, toujours dans des phrases simples. |

## L'humour

- **Dans les titres et les accroches, bien présent**, jeux de mots compris : « Le grand clash de l'eau », « Croissant ou chocolatine ? ».
- **Dans les explications, une touche au plus.** Le meilleur effet est souvent le chiffre lui-même : « pour égaler le train, il faudrait partager la voiture à 50 ».
- **Jamais dans une erreur, ni dans un texte qui revient à chaque partie** : une blague lue dix fois s'use.
- **La familiarité ne remplace pas la voix.** « Du coup », « hop » ou « oups » ajoutés pour faire naturel sonnent faux. La voix vient d'un détail exact et d'un avis.

## Le rythme

Des phrases entières, une idée chacune, de longueurs inégales.

- Une explication de duel : 2 ou 3 phrases, environ 40 mots.
- Aucune phrase au-delà de 25 mots.
- Une phrase très courte de temps en temps, si elle a un verbe. Le fragment sans verbe reste permis dans un titre ou une accroche.
- Un deux-points au plus par texte, pour une liste ou une définition, jamais pour amener une chute.
- On s'arrête quand l'information est donnée. Pas de phrase finale qui résume ou fait la leçon.

> **Avant** : « Chauffer l'eau pèse presque pareil pour les deux : moins de 3 g par mug. Tout l'écart vient d'avant : la plantation pèse 109 g pour un mug de café, contre 5,6 g pour un mug de thé, et l'emballage du café ajoute encore 32 g. »
>
> **Après** : « La bouilloire compte à peine, moins de 3 g par mug. La différence vient de la plantation, qui émet 109 g pour un mug de café et 5,6 g pour un mug de thé. L'emballage du café ajoute 32 g. »

> **Avant** : « Touche celui qui émet le plus de CO2e sur toute sa vie : fabrication, transport, usage, fin de vie. Pas de chrono. »
>
> **Après** (Fabien) : la fin devient « Prends ton temps, ce n'est pas chronométré. »

## Les chiffres

Pour le proche curieux, « 4,7 kg de CO2e » ne veut rien dire tout seul.

1. **La valeur d'abord**, puis **un rapport ou un équivalent du quotidien, un seul des deux.**
2. **La part** (« 98 % ») seulement quand elle est le sujet : « la fabrication fait 99 % de l'empreinte du smartphone ». Pas de pourcentage entre parenthèses à chaque phrase.
3. **Trois chiffres au plus** par explication, sans compter ceux du titre.
4. **Des chiffres arrondis** : « 16 fois », « près de 5 kg ».
5. **Des équivalents pris dans le jeu** (kilomètres seul en voiture, repas au bœuf), que le joueur reconnaît d'un duel à l'autre.

> **Avant** : « Par avion, le transport pèse 4,6 kg, soit 98 % de l'empreinte ; par bateau, 189 g. »
>
> **Après** : « Par avion, une mangue émet 4,7 kg, 16 fois plus que par bateau. »
>
> **Ou** : « Par avion, une mangue émet 4,7 kg, autant que 33 km seul en voiture. »

Les chiffres d'un texte viennent de l'ADEME et restent justes après un import : voir les règles en tête de `src/donnees/duels-thematiques.ts` et de `src/donnees/conseils.ts`.

## Les conseils

On montre ce que change un geste, le joueur conclut seul.

- **Surtout le fait, puis l'effet chiffré.** « Et si… ? » et l'impératif amical servent à varier, pour qu'aucune forme ne devienne un tic.
- **On parle du geste, jamais de la personne** : « ton trajet émet », pas « tu pollues ».
- **Pas d'injonction ni de grande cause** : pas de « il faut », de « tu dois », de « pour la planète ».
- **Pas de phrase qui tire la conclusion** à la place du joueur : « c'est le geste qui compte vraiment », « chaque vêtement compte ».

> **Avant** : « 96 % de l'empreinte d'un smartphone vient de sa fabrication : le garder plus longtemps ou le faire réparer, c'est le geste numérique qui compte vraiment. »
>
> **Après** : « 96 % de l'empreinte d'un smartphone vient de sa fabrication. Le garder 4 ans au lieu de 2 divise presque par deux son empreinte par an. »
>
> **Variantes** : « Et si ton téléphone faisait une ou deux années de plus ? » ; « Ton téléphone marche encore ? Garde-le. »

## Boutons, erreurs, notifications

- **Un bouton** commence par un verbe à l'infinitif, à la première personne quand le joueur parle : « Jouer le Duel du jour », « Défier mes proches », « Partager mon score ». Un bouton qui lance une partie peut jouer : « Au duel ! », « C'est parti → ».
- **Une erreur** dit ce qui s'est passé et quoi faire. Pas d'humour, pas d'excuses, pas de « oups », pas de message vide comme « Une erreur est survenue ».
- **Un même objet garde le même nom** sur tous les écrans. Varier les mots pour éviter une répétition embrouille le joueur.

## Les mots

### Les mots maison

| Sujet | On écrit |
|---|---|
| Le verbe du CO2e | « émet » pour donner une valeur (« un mug de café émet 109 g ») ; « pèse » pour comparer (« pèse deux fois plus »). Jamais « a un impact ». |
| L'unité | « kg de CO2e » la première fois dans un texte, puis « kg ». |
| Les duels à thème | « duel spécial », avec l'étoile ★. |
| Les autres joueurs | « tes proches ». |
| Ce qu'on compare | « geste », pas « action » ni « habitude ». |
| Le courrier | « mail », pas « e-mail ». |
| Les serveurs | « data-centers », pas « centres de données ». |

**Majuscules.** À l'écran, les termes du jeu prennent une minuscule : duel, partie, série, joker, séance, rappel, palier, boss, classement. Gardent la majuscule : Duel Carbone, Duel du jour (le mode, aussi au pluriel), Survie, et une étiquette qui commence par le mot (« Duel 3 · Boss », « Palier 2 »). Le glossaire (`CONTEXT.md`), la doc et les commentaires du code gardent, eux, les majuscules du glossaire.

**Apostrophe droite** (') partout. Les emoji qui ont un rôle restent (🔥 série, 🃏 joker, ⚔️ notification).

### Les mots interdits

Refusés par `src/textes.test.ts` dans tout texte affiché :

| Famille | Mots |
|---|---|
| Emphase | crucial, véritable, incontournable, au cœur de |
| Dissertation | cependant, en outre, par ailleurs, il est important de |
| Exploration et mise en valeur | plonger dans, mettre en lumière, souligner |
| Calque | impacter |
| Formules usées | ouvre l'œil, pour la planète, chaque geste compte |

### Les mots à éviter

Ils ont parfois un bon usage, donc la relecture tranche, pas le test :

- emphase : essentiel, vraiment, ultime, tout se joue, l'essentiel ;
- formules déjà usées dans le jeu : avant même de, ce qui pèse, choisi à la main, place au(x) ;
- liens et généralités vagues : lié à, également, souvent, plusieurs, impact ;
- « faire la différence » au sens d'agir (calque de l'anglais), à distinguer de « départager » (« Qui fera la différence ? »), qui est correct ;
- formules de coach : ne lâche rien, garde le rythme, tout reste à jouer.

### Les mots à doser

Bons, mais ils s'usent s'ils reviennent : « ordres de grandeur », « Et si… ? », « surprendre ».

### Les petits mots à garder

« On », « ça », « quand », « il faut » (pour décrire, pas pour ordonner), « dire », « c'est » et la négation simple. Les modèles d'IA les évitent ; ce sont eux qui donnent un ton parlé.

## Les tournures qui sonnent générées

Aucune ne prouve qu'une IA a écrit. C'est leur accumulation qui s'entend. Le code entre parenthèses renvoie à la grille de la recherche.

| Tournure | Exemple du jeu | Plutôt |
|---|---|---|
| Fausse opposition (T1) | « Le but n'est pas de choisir entre deux alternatives, mais de te forger des ordres de grandeur » | Dire directement : « Le but est de te forger des ordres de grandeur » (Fabien). |
| Trois temps (T2) | « Même logement, même hiver, même température. » | Deux éléments, ou une vraie liste ; jamais trois par réflexe. |
| Moule répété (S3) | « Même fruit, même poids… mais pas le même voyage. » sur 4 duels | Une construction différente à chaque texte voisin. |
| Chute ou morale (T5) | « On apprend en se trompant, sans leçon de morale. » | S'arrêter sur le dernier fait. |
| Symétrie (T1) | « On voit passer les avions, pas les émissions des troupeaux. » | Une phrase simple, dans l'ordre où on la dirait à voix haute. |
| Suspense (P) | « on partage les frais… et les émissions » | Pas de points de suspension pour ménager un effet. |
| Idée reçue d'office | « La livraison a mauvaise réputation, mais… » | Seulement si l'idée reçue est réelle ; une fois par page au plus. |
| Formule répétée (S4) | « toute une salle en direct » sur trois écrans | Dire chaque chose à un seul endroit. |
| Jargon traduit | « Leurs chiffres ne sont jamais écrits à la main » (pour « codés en dur ») | Écrire pour le joueur, pas d'après le code. |
| Source floue (T9) | « les recommandations nutritionnelles » | Nommer la source, ou ne pas l'invoquer. |

**Ponctuation.** Un point d'exclamation au plus par texte, surtout dans les verdicts et les accroches. Une question seulement si le joueur se la pose vraiment. Pas de tiret cadratin pour relier deux idées : une virgule ou un point.

## Les modèles

Textes écrits ou gardés par Fabien, à imiter pour le ton :

- « Des choux et des carottes ? » (tutoriel)
- « Lis bien la précision sous chaque geste (un poids, une durée d'utilisation, un nombre de passagers) : elle peut tout changer. »
- « Le grand clash de l'eau. Cette fois, sous l'angle écologique. »
- « Le même fruit, arrivé à toi par l'eau ou par les airs ? »
- « Ce qui émet, c'est l'emballage et le transport. »
- « Seul au volant, le trajet émet 110 kg : pour égaler le train, il faudrait partager la voiture à 50. »
- « En tête, mais en bonne compagnie. » (séance)
- Survie : « Tu transpires un peu, non ? », « Prêt à enlever les petites roues ? », « Trop facile ? Profites-en, ça ne va pas durer. »

## Avant de proposer un texte

1. **Lis-le à voix haute.** Est-ce que Fabien le dirait à un proche ?
2. **Cherche le détail exact** : un chiffre, un lieu, un plat. S'il n'y en a pas, le texte est sans doute creux.
3. **Coupe la dernière phrase** si elle résume ou fait la leçon.
4. **Compare avec les textes voisins** : même construction, même longueur ? Change la construction.
5. **Lance `npx vitest run src/textes.test.ts`**, qui vérifie les règles automatiques.

Un texte nouveau ou réécrit est une proposition : Fabien tranche.
