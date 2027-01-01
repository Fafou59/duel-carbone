# Accessibilité : la liste de vérification

Les exigences du PRD (histoires 29 à 31), vérifiées une par une pour le ticket #18. La plupart sont testées
automatiquement à chaque modification (`npm run e2e`, lancé par la CI) ; le reste se vérifie à la main.

Référence : les règles WCAG 2.2, niveaux A et AA (la norme internationale, reprise en France par le RGAA).

## Ce que vérifie le robot (Playwright)

| Exigence | Comment | État |
|---|---|---|
| Jeu entièrement au clavier | Le Duel du jour et une Partie libre joués de bout en bout avec Tab, 1, 2, Entrée et Échap (`e2e/partie-au-clavier.spec.ts`) ; une Séance du Mode animation entière, Espace sur l'écran projeté, 1 et 2 sur les téléphones (`e2e/seance.spec.ts`) | ✓ |
| Focus visible | À chaque appui sur Tab, l'élément atteint doit montrer un contour | ✓ |
| Le focus va au bon endroit | Sur la position (« Duel 3/10 ») au lancement et à chaque Duel, sur l'explication après le choix, sur le titre à la fin, sur la case du Récapitulatif après la fermeture de son détail | ✓ |
| Contrastes, noms des boutons, tableaux, rôles ARIA | Analyse axe-core de chaque écran (accueil, tutoriel, En savoir plus, Mentions légales et vie privée, Duel, réponse, fin, détail d'un Duel, tableau de bord du jour), en mode clair et en mode sombre (`e2e/accessibilite.spec.ts`) ; de même chaque écran d'une Séance du Mode animation, carrousel « Comment ça marche » compris, sur l'écran projeté, sur le téléphone des Participants et quand l'Animateur joue lui-même sur un téléphone (`e2e/seance.spec.ts`). axe-core ignore les boutons désactivés, donc les cartes révélées : le robot les réactive le temps de l'analyse | ✓ |
| Quand un morceau du jeu ne se charge pas | Le message reçoit le focus, « Recharger la page » et « Retour au jeu » s'atteignent au clavier, analyse axe-core en clair et en sombre ; « Réessayer » rend le clavier au Duel du jour (`e2e/chargement-rate.spec.ts`) | ✓ |
| Zoom à 200 % | Chaque écran à 320 px de large (un écran de 640 px zoomé à 200 %) : rien ne déborde sur le côté | ✓ |
| Réglage « réduire les animations » | Plus aucune animation en cours sur l'accueil ni pendant un Duel, pas de confettis (ni cartes qui glissent, ni ×N qui défile, ni « Dernier duel », ni score de fin qui monte) ; pendant une Séance du Mode animation, ni carte, ni chiffres qui défilent, ni podium dévoilé peu à peu (`e2e/seance.spec.ts`) | ✓ |
| Arrêter ce qui défile | Un clic sur la vitrine met ses rubans en pause ; Entrée les relance | ✓ |

L'annonce d'un Duel thématique n'est analysée que lorsque le hasard en tire un pendant le test ; son code suit
le même modèle que le détail d'un Duel (balise `<dialog>`), qui, lui, est toujours analysé.

## Ce qui a été corrigé (ticket #18)

- **Récapitulatif** : le nom lu de chaque case commence maintenant par ce qui est affiché (« Duel 1 (réussi) : … »).
  On peut donc la désigner à la voix (« clique sur Duel 1 », WCAG 2.5.3).
- **Tutoriel** : l'étape en cours (« Étape 2 sur 5 ») était posée sur un paragraphe, où les lecteurs d'écran
  l'ignorent ; elle est maintenant écrite en texte caché.
- **Grille du Duel du jour (accueil)** : chaque case porte un ✓ ou un ✗. Le vert et le rouge seuls se confondent
  pour un daltonien (WCAG 1.4.1, « la couleur n'est jamais la seule information »).
- **Icônes qui défilent** (WCAG 2.2.2, un contenu qui bouge plus de 5 secondes doit pouvoir s'arrêter) : un clic,
  un toucher ou Entrée sur la vitrine ou la frise les arrête, un second les relance. Pas de bouton « pause » visible :
  on touche simplement les icônes, et un lecteur d'écran annonce « Mettre en pause le défilement des icônes ».
- **Frise d'icônes** : seulement à la fin d'une Partie et dans les pages à lire (En savoir plus, Mentions légales). Ni sur l'accueil (avec la vitrine, deux
  rubans bougeaient en même temps), ni pendant les Duels (elle détournait l'attention des cartes).

## Ce qui a été corrigé (ticket #236)

- **« ✗ Ton choix » en mode sombre** : blanc sur rose clair, le contraste n'était que de 2,28 (4,5 exigés). Le texte y est
  maintenant sombre.
- **Lancement d'une Partie ou d'une Survie** : le focus disparaissait avec le bouton touché. Il va sur « Duel 1/10 » (ou
  « Palier 1 »).
- **Tutoriel** : chaque changement d'étape est annoncé, avec son titre.
- **Séance, sur le téléphone** : « 6/24 ont répondu » faisait relire tout le bandeau à chaque réponse de la salle. Seul
  l'envoi de la réponse est annoncé, une fois ; le nombre se lit toujours dans le bandeau.
- **Séance, sur l'écran projeté** : la révélation est annoncée, une fois son animation finie.

Après l'écoute de Fabien avec NVDA (01/01/2027) :

- **Le titre de la page, relu sans cesse** : le focus tombait sur la page entière après chaque réponse (la carte touchée se
  désactivait) et à chaque lien. La carte garde maintenant le focus (`aria-disabled`), et un lien mène droit au titre de
  la page ouverte. Une fois dans le jeu, le titre de l'onglet est court : « Accueil », « Duel du jour », « Entraînement »,
  « Survie ».
- **Fin d'une Partie ou d'une Survie** : le score, le message, la série ou le record et la suite de la page sont annoncés.
- **« CO2e »** : les voix françaises de Windows prenaient « CO » pour « Compagnie » et lisaient « Compagnie deuxième ».
  L'écran ne change pas, mais la voix dit « C O 2 équivalent » (et « C O 2 » pour « Impact CO2 »). Les lettres affichées
  restent lues elles-mêmes : à la souris, NVDA ne lit que ce qui est sous le pointeur. Dans un écran, écrire
  `<CO2e />` ou `<CO2 />` (`SigleCo2.tsx`) ; pour un texte déjà écrit, `direCo2(texte)` (`dire-co2.tsx`).

## Information jamais portée par la seule couleur (relu à la main)

| Endroit | La couleur est doublée par… |
|---|---|
| Verdict | « ✓ Bonne réponse ! » / « ✗ Raté ! » |
| Cartes révélées | « ✓ émet le plus » / « ✗ Ton choix » |
| Difficulté | Son nom écrit (facile, moyen, difficile, ultime, ★ thématique) |
| Barre de progression | « Duel 3/10 », écrit au-dessus (la barre est cachée aux lecteurs d'écran) |
| Récapitulatif et grille du jour | ✓ et ✗ |

## À vérifier à la main : le lecteur d'écran

À faire par Fabien avec **NVDA** (gratuit, Windows : [nvaccess.org](https://www.nvaccess.org)), dans Firefox ou
Chrome. Raccourcis utiles : Insert + flèche bas lit la suite ; Tab passe d'un bouton à l'autre ; H saute de titre
en titre ; T va au tableau, puis Ctrl + Alt + flèches s'y déplacent.

1. **Accueil** : le titre, l'accroche et le bouton « Jouer le Duel du jour n° N » sont lus.
2. **Un Duel** : « Duel 1 sur 10 » est lu, puis les deux cartes, chacune comme un bouton avec son geste et sa quantité.
3. **Après le choix** : le verdict (« Bonne réponse ! ») est annoncé sans rien faire, puis l'équivalence en phrase
   (« … émet 10,8 fois plus que… »).
4. **Tableau de Répartition** : en s'y déplaçant, chaque chiffre est lu avec son étape et son geste.
5. **Duel thématique** : l'annonce est lue à son ouverture, et Échap ou « Au Duel ! » la ferme.
6. **Fin** : le score est lu, puis chaque case du Récapitulatif (« Duel 1 (réussi) : … »).
7. **Partage** : après « Défier mes proches », la confirmation « Score copié ! » est annoncée.

8. **Lancement** (#236) : après « Jouer le Duel du jour », « Duel 1 sur 10 » est lu sans rien faire.
9. **Tutoriel** (#236) : « Suivant » fait dire « Étape 2 sur 5 : La réponse tombe ».
10. **Séance** (#236), un ordinateur pour l'animateur et deux téléphones : sur le téléphone, l'envoi de la réponse est dit
    une seule fois, même quand l'autre répond ; sur l'ordinateur, la révélation est dite (« … émet 10,8 fois plus que… »).

Bonus sur iPhone : la même chose avec **VoiceOver** (Réglages → Accessibilité → VoiceOver), en glissant le doigt
vers la droite pour passer d'un élément à l'autre.
