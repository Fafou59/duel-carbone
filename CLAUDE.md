# CLAUDE.md

Duel Carbone (https://duelcarbone.fr) : un jeu web où l'on désigne, entre deux gestes du quotidien, celui qui émet le plus de CO2e. Tout le projet est en français, code compris ; le vocabulaire du domaine est dans [CONTEXT.md](CONTEXT.md).

Ce dépôt est public et indexé : tickets, PR, commits et documents ne parlent que du jeu (son produit, sa technique). Le reste se traite hors du dépôt, selon les consignes locales de `CLAUDE.local.md`.

## Textes affichés

**Textes affichés** (tout ce qu'un joueur lit : écran, bouton, verdict, notification, duel spécial, conseil, page à lire) : avant d'en écrire ou d'en modifier un, lis [docs/guide-de-ton.md](docs/guide-de-ton.md) et écris dans la voix qu'il décrit.

- Un texte nouveau ou réécrit est une proposition : présente-le à Fabien, qui tranche. Hors de ta tâche, laisse les textes existants tels quels.
- À l'écran, les termes du jeu prennent une minuscule (duel, partie, série…). Les commentaires du code et la doc gardent les majuscules de `CONTEXT.md`.
- `npx vitest run src/textes.test.ts` vérifie les règles automatiques (apostrophe, mots interdits).
