# Les en-têtes de sécurité

Un **en-tête HTTP** est une ligne que le serveur envoie avec chaque page ou fichier, avant son contenu. Le joueur ne la voit pas : elle s'adresse à son navigateur. Certains en-têtes disent ce qu'est le fichier (`Content-Type`), d'autres combien de temps le garder (`Cache-Control`). Ceux de cette page lui donnent des **règles de prudence** (ticket [116](https://github.com/Fafou59/duel-carbone/issues/116)).

Pour les voir : `curl -I https://duelcarbone.fr/`, ou l'onglet « Réseau » des outils du navigateur.

## Où ils sont écrits

| Réponse | Fichier |
|---|---|
| Les pages, le code, les icônes : tout ce que Cloudflare sert sans appeler le serveur | `public/_headers` |
| `/api/…` et `/rejoindre`, où répond le serveur | `serveur/en-tetes.ts` : Cloudflare n'applique pas `_headers` à ce que fabrique un Worker ([sa documentation](https://developers.cloudflare.com/workers/static-assets/headers/)) |
| `npm run preview` et les tests de bout en bout | `scripts/en-tetes.ts`, qui lit `dist/_headers`, le même fichier que Cloudflare |

## À quoi sert chacun

- **`Content-Security-Policy`** (la CSP) : la liste de ce que la page a le droit de charger et de lancer. Le reste est refusé.
- **`Strict-Transport-Security`** : pendant un an, ce navigateur ne parle au site qu'en https, même si on tape « http:// ». Il ne vaut que pour l'adresse visitée, pas pour d'éventuels sous-domaines.
- **`Referrer-Policy`** : quand on suit un lien vers un autre site, celui-ci apprend seulement qu'on vient de `https://duelcarbone.fr`, pas de quelle page.
- **`Permissions-Policy`** : le jeu ne se sert ni de la caméra, ni du micro, ni de la position… La page y renonce, pour elle et pour ce qu'elle affiche.
- **`X-Content-Type-Options: nosniff`** : le navigateur croit le type annoncé par le serveur, sans essayer de le deviner.

## Lire la CSP

Elle est faite de **directives** séparées par des points-virgules : une sorte de chose, puis ce qui est admis.

| Directive | Ce qu'elle admet | Pourquoi |
|---|---|---|
| `default-src 'none'` | rien | Le cas par défaut : ce qui n'a pas sa propre ligne (polices, vidéos…) est refusé. |
| `script-src` | `'self'` | `'self'` veut dire « ce site » : le code du jeu. |
| | `https://gc.zgo.at/count.v5.js` | Ce fichier précis de GoatCounter, pas tout son site. |
| | `https://challenges.cloudflare.com` | Turnstile, sur le formulaire du Compte. Le site entier, comme le demande [Cloudflare](https://developers.cloudflare.com/turnstile/reference/content-security-policy/) : son script en charge d'autres. |
| | `'sha256-…'` | L'empreinte du petit script écrit dans `index.html` (le bouton « Recharger la page » de l'écran d'attente). Un caractère changé, et il est refusé. |
| `style-src` | `'self'`, `'sha256-…'` | Les styles du jeu, et l'empreinte du `<style>` lu sans JavaScript. |
| `img-src` | `'self' blob:` | Les icônes. `blob:` désigne une image fabriquée sur l'appareil : l'image de partage en a besoin. |
| `connect-src` | `'self'` | Les appels à `/api/…`, WebSockets de la Séance compris. |
| | `https://fafou59.goatcounter.com/count` | L'envoi des événements de mesure. |
| `frame-src` | `https://challenges.cloudflare.com` | La case de Turnstile s'affiche dans un cadre. |
| `worker-src`, `manifest-src` | `'self'` | Le service worker et la fiche d'installation du jeu. |
| `base-uri`, `form-action`, `frame-ancestors` | `'none'` | Ne pas déplacer les adresses de la page, ne pas envoyer ses formulaires ailleurs (le jeu les traite lui-même), ne pas l'afficher dans un autre site. |

Les styles que React pose un par un (`style={{ width }}`) passent par le code du jeu : ils n'ont besoin d'aucune permission. Écrits dans le HTML (`style="…"`), ils seraient refusés : les pages à lire, rendues au build, ne doivent pas en contenir.

## Modifier la CSP

1. Un nouveau service, ou un bloc modifié dans `index.html` ? `npx vitest run en-tetes` dit ce qui manque, et le build s'arrête si une page construite contient un bloc que la CSP bloquerait : le message donne l'empreinte à ajouter.
2. Les tests de bout en bout jouent avec la CSP, et échouent si elle bloque quoi que ce soit (`e2e/essai.ts`).
3. Pour un grand changement, l'essayer d'abord sur un aperçu sous le nom `Content-Security-Policy-Report-Only` : le navigateur écrit dans sa console ce qu'il aurait bloqué, sans rien bloquer. Ce mode ne montre pas tout : sans JavaScript, rien n'est relevé. Il faut donc aussi rejouer les parcours une fois la CSP appliquée. `APERCU=https://<adresse de l'aperçu> npx playwright test` y joue tous les parcours et relève ces signalements.
4. **Le jeu installé garde les en-têtes avec sa copie de la page.** Il ne la reprend que si la page elle-même a changé, donc dès que le code du jeu change ; un changement de `_headers` seul n'atteint que les nouveaux visiteurs.

## Le cache long de `/assets/`

Le nom de ces fichiers contient l'empreinte de leur contenu (`index-BLhJsYs5.js`) : un contenu différent a un autre nom. Le navigateur peut donc les garder un an sans les redemander. Les pages HTML, `sw.js` et `rappel-sw.js` gardent la même adresse d'une version à l'autre : ils sont revérifiés à chaque visite.

Cloudflare appliquerait aussi cette règle à un fichier **introuvable** : demandé pendant les quelques secondes d'une mise en ligne, il resterait introuvable un an dans ce navigateur. Le build remplace donc `/assets/*` par la liste exacte des fichiers de la version (`scripts/en-tetes.ts`, résultat dans `dist/_headers`). Un fichier absent n'a pas de règle, et sera redemandé la fois suivante. Cloudflare lit 100 règles au plus : au-delà, le build s'arrête.

## GoatCounter

Le jeu charge une version numérotée de son script, avec l'empreinte `integrity` que [GoatCounter publie](https://www.goatcounter.com/help/countjs-versions) : si le fichier changeait, le navigateur refuserait de le lancer. Pour passer à une version suivante, changer l'adresse et l'empreinte dans `src/navigateur/mesure.ts`, l'adresse dans `public/_headers`, et la copie de `e2e/copies/`.
