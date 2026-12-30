# Duel Carbone

[![CI](https://github.com/Fafou59/duel-carbone/actions/workflows/ci.yml/badge.svg)](https://github.com/Fafou59/duel-carbone/actions/workflows/ci.yml)

**Un jeu web gratuit pour comprendre l'empreinte carbone de nos gestes du quotidien, en les opposant en duel.**

Steak ou avocat ? Livraison à domicile ou voiture jusqu'au magasin ? À chaque Duel, tu choisis le geste qui émet le plus de CO2e. La réponse révèle les chiffres, le Rapport entre les deux gestes et d'où viennent les émissions sur le cycle de vie. Une Partie compte 10 Duels de difficulté croissante, avec un score à partager à la fin.

> 🌐 **Jouer : https://duelcarbone.fr** · gratuit, sans publicité ni pistage, avec un compte facultatif pour retrouver sa progression partout, jouable hors ligne et installable sur téléphone.

| L'accueil | Un Duel | La réponse | La fin de Partie |
|:---:|:---:|:---:|:---:|
| <img src="docs/captures/accueil-clair.png" alt="L'accueil : « Lequel émet le plus ? » et le bouton du Duel du jour" width="200"> | <img src="docs/captures/duel-clair.png" alt="Un Duel : acheter un manteau ou manger du poulet ?" width="200"> | <img src="docs/captures/reponse-clair.png" alt="La réponse : le manteau émet 148 fois plus que le poulet" width="200"> | <img src="docs/captures/fin-clair.png" alt="L'écran de fin : le score sur 10, la série, le partage et un Conseil" width="200"> |

**Chaque jour, un Duel Carbone du jour**, le même pour tous, à partager avec ses proches ; un Entraînement à volonté, des Duels au hasard rejouables autant qu'on veut ; et la Survie, des Duels de plus en plus serrés jusqu'à la première erreur, par Paliers que ferme chacun un Boss. Chaque Duel range ses deux gestes dans le Carnet des Gestes, où l'on revoit la fiche de chacun. Le jeu existe aussi en thème sombre (captures dans [docs/captures/](docs/captures)).

**À plusieurs, le Mode animation** : une personne projette une Séance, les autres la rejoignent sur leur téléphone par un QR code, avec un pseudo et sans inscription, et tout le monde répond aux mêmes Duels en direct. Voir son [cahier des charges](docs/prd-mode-animation.md).

## Pourquoi ce projet

On estime très mal l'empreinte carbone de nos gestes : on surestime ce qui se voit (un emballage) et on sous-estime ce qui ne se voit pas (la viande, la fabrication d'un smartphone, l'avion). Duel Carbone fait apprendre en se trompant, à partir de données publiques et vérifiables.

C'est aussi un projet d'apprentissage : il est conçu de bout en bout avec une IA, en suivant une démarche de *Product Builder* (cadrage, décisions documentées, prototype, développement par tickets, mise en ligne, mesure d'audience).

## Les données

Toutes les valeurs proviennent du référentiel **[Impact CO2](https://impactco2.fr) de l'ADEME** (Agence de la transition écologique), sans modification de leurs paramètres. Un Geste du jeu correspond à un Équivalent ADEME multiplié par une quantité réaliste (par exemple, 120 g de bœuf) : voir l'[ADR 0001](docs/adr/0001-geste-equivalent-fois-quantite.md).

Les données restent la propriété de l'ADEME et sont réutilisées dans le cadre non commercial et pédagogique prévu par ses [mentions légales](https://impactco2.fr/mentions-legales).

## Documentation du projet

| Document | Rôle |
|---|---|
| [CONTEXT.md](CONTEXT.md) | Le glossaire : le vocabulaire commun du projet (Geste, Duel, Rapport, Répartition…) |
| [docs/prd-v1-duel.md](docs/prd-v1-duel.md) | Le cahier des charges de la v1 : problème, récits utilisateurs, règles du jeu, écrans, tests, indicateurs |
| [docs/prd-mode-animation.md](docs/prd-mode-animation.md) | Le cahier des charges du Mode animation (la Séance jouée en direct à plusieurs) |
| [docs/prd-survie.md](docs/prd-survie.md) | Le cahier des charges de la Survie |
| [docs/lancement.md](docs/lancement.md) | La check-list du lancement : les tests sur téléphone, la dernière PR, le partage, et le suivi après |
| [docs/accessibilite.md](docs/accessibilite.md) | La liste de vérification de l'accessibilité : ce qui est testé automatiquement, et ce qui se vérifie à la main (lecteur d'écran) |
| [docs/empreinte-ia.md](docs/empreinte-ia.md) | L'empreinte carbone de la création du jeu par IA : la méthode de l'estimation (`npm run empreinte-ia` recompte les jetons) |
| [docs/adr/](docs/adr) | Les décisions structurantes et leurs raisons (*Architecture Decision Records*) |
| [docs/prototypes/](docs/prototypes) | Les enseignements des prototypes. |

## Pile technique

React · TypeScript · Vite · application web installable (PWA) · hébergement Cloudflare (Workers) · un petit serveur dans le même Worker, avec une base D1 dans l'Union européenne ([ADR 0005](docs/adr/0005-serveur-worker-d1-sans-identite.md)) et un Durable Object par Séance ([ADR 0007](docs/adr/0007-seance-durable-object-pseudo-ephemere.md)) · mesure d'audience sans cookie (GoatCounter).

## Ce que le serveur garde

Le jeu se joue sans lui : hors ligne ou serveur en panne, seuls manquent les fonctions qui en dépendent.

| Pour | Ce qui est gardé | Jusqu'à quand |
|---|---|---|
| Le Rang du jour et le pourcentage de réponses comme la tienne | Des totaux : joueurs par jour et par score, réponses et réponses fausses par paire de Gestes. Ni identifiant ni adresse IP | Sans limite |
| Le [Rappel du matin](docs/adr/0008-rappel-du-matin-serveur-aveugle.md), pour qui le demande | L'abonnement push de l'appareil et le jour de la dernière ouverture | Arrêt du Rappel, abonnement devenu invalide, ou 90 jours sans ouvrir le jeu |
| Le [Compte facultatif](docs/adr/0009-compte-facultatif-code-par-e-mail.md) | L'adresse e-mail, les appareils connectés et la progression | Suppression par le joueur, ou 2 ans sans visite (avec un avis un mois avant) |
| Une [Séance](docs/adr/0007-seance-durable-object-pseudo-ephemere.md) du Mode animation | Des pseudos, des jetons et des réponses | 24 h après sa création |

Le détail est dans la page [Mentions légales et vie privée](https://duelcarbone.fr/mentions-legales).

## Lancer le projet en local

Prérequis : [Node.js](https://nodejs.org) 26 (voir `.nvmrc`).

```bash
npm install      # installe les dépendances
npm run dev      # lance le site en local, avec rechargement automatique
npm test         # lance les tests
npm run e2e      # joue des Parties au clavier dans un vrai navigateur et analyse l'accessibilité (Playwright)
npm run build    # construit la version de production dans dist/
npm run budget   # après build : pèse le code chargé d'emblée, et échoue au-dessus de la limite (scripts/verifier-budget.ts)
npm run carte    # dessine de quoi est fait ce code, pour trouver quoi alléger
npm run import   # met à jour l'Instantané des données ADEME (src/donnees/instantane.json)
npm run reduire  # refait la partie de l'Instantané envoyée aux joueurs, après un changement de Geste ou de Conseil
npm run icones   # refait les icônes des Gestes (public/icones/), après l'ajout d'un Geste
npm run image-partage  # refait l'image des aperçus de lien (public/apercu-partage.png), après un changement de logo
npm run qr-code  # refait les QR codes du jeu (liste en tête de scripts/qr-code.ts), chacun avec sa provenance GoatCounter
npm run captures # refait les captures d'écran de ce README (docs/captures/), après un changement d'écran
```

Pour essayer le jeu avec son serveur (le Rang du jour), sur une base D1 locale, dans le dossier `.wrangler/` :

```bash
npx wrangler d1 migrations apply BASE --local  # crée la table de la base locale (une fois)
npm run build && npx wrangler dev             # le jeu construit et son serveur, sur http://localhost:8787
```

Le Rappel du matin demande en plus des clés VAPID, jamais dans le dépôt : les écrire dans `.dev.vars` (`VAPID_CLE_PUBLIQUE=…` et `VAPID_CLE_PRIVEE=…`, en base64url). La tâche de 7 h ne part pas d'elle-même en local : `curl "http://localhost:8787/cdn-cgi/local/scheduled?time=<secondes depuis 1970, un 7 h de Paris>"` la lance, et la file locale envoie les lots aussitôt.

La clé d'API Impact CO2 est facultative : pour l'utiliser, copier `.env.example` en `.env` et la renseigner.

## Contact

Une erreur dans un chiffre, une idée ? Écris à [contact@duelcarbone.fr](mailto:contact@duelcarbone.fr) ou [ouvre un ticket](https://github.com/Fafou59/duel-carbone/issues).

## Licence

Le code est publié sous licence [MIT](LICENSE). Les données carbone appartiennent à l'ADEME et restent soumises à ses conditions de réutilisation.

Les icônes des Gestes viennent de [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (Microsoft, licence MIT), complétées par des dessins maison dans le même style : voir [public/icones/LICENCE.txt](public/icones/LICENCE.txt). Elles sont fabriquées par `npm run icones` (`scripts/icones/`).
