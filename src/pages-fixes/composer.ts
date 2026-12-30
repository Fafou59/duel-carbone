/**
 * Une page fixe : index.html (tel que Vite l'a construit, avec le code et les styles du jeu), dont on change le titre,
 * la description et l'adresse officielle, et où l'on écrit d'avance le texte de la page.
 *
 * Le navigateur affiche ce texte tout de suite ; le jeu se charge ensuite comme sur l'accueil, et React remplace la
 * page par la même, devenue interactive. Un moteur de recherche, lui, lit le texte sans lancer le JavaScript.
 *
 * Fonction pure (du texte en entrée, du texte en sortie) : le build l'appelle (scripts/pages-fixes.ts), et
 * composer.test.ts la vérifie sur le vrai index.html.
 */
import type { PageFixe } from '../referencement.ts'

/** Un texte sans danger dans un attribut ou un titre HTML. */
const echapper = (texte: string) =>
  texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Remplace le seul passage qui correspond au motif ; s'il n'y en a pas exactement un, le build s'arrête. */
function remplacerUneFois(html: string, motif: RegExp, remplacement: string, nom: string): string {
  const trouves = html.match(new RegExp(motif.source, `${motif.flags.replace('g', '')}g`)) ?? []
  if (trouves.length !== 1) throw new Error(`Page fixe : ${trouves.length} « ${nom} » trouvés dans index.html au lieu d'un.`)
  return html.replace(motif, () => remplacement)
}

/** Une balise <meta> (par son attribut name ou property), avec son contenu, quelle que soit sa mise en forme. */
const balise = (attribut: 'name' | 'property', cle: string) => new RegExp(`<meta ${attribut}="${cle}" content="[^"]*"\\s*/?>`)

/** Ce qu'une page chargée à part (#118) ajoute à index.html : ses styles, et les fichiers de code à demander. */
export type FichiersDeLaPage = { styles: string[]; codes: string[] }

/**
 * Les fichiers d'une page chargée à part, demandés dès le HTML. Les styles : sans eux, le texte écrit d'avance
 * s'afficherait sans sa mise en forme. Le code : il arrive en même temps que celui du jeu, au lieu d'attendre derrière.
 */
const demander = ({ styles, codes }: FichiersDeLaPage) =>
  [
    ...codes.map((adresse) => `<link rel="modulepreload" crossorigin href="${echapper(adresse)}">`),
    ...styles.map((adresse) => `<link rel="stylesheet" crossorigin href="${echapper(adresse)}">`),
  ].join('\n    ')

export function composerPageFixe(gabarit: string, page: PageFixe, contenu: string, fichiers?: FichiersDeLaPage): string {
  const titre = echapper(page.titre)
  const description = echapper(page.description)
  let html = gabarit
  html = remplacerUneFois(html, /<title>[^<]*<\/title>/, `<title>${titre}</title>`, 'title')
  html = remplacerUneFois(html, balise('name', 'description'), `<meta name="description" content="${description}" />`, 'description')
  html = remplacerUneFois(html, balise('property', 'og:title'), `<meta property="og:title" content="${titre}" />`, 'og:title')
  html = remplacerUneFois(
    html,
    balise('property', 'og:description'),
    `<meta property="og:description" content="${description}" />`,
    'og:description',
  )
  // L'adresse officielle : celle de la page, sinon Google la prendrait pour un doublon de l'accueil. La page
  // « introuvable » n'en a pas.
  const canonique = /<link rel="canonical" href="[^"]*"\s*\/?>/
  const url = balise('property', 'og:url')
  if (page.adresse) {
    html = remplacerUneFois(html, canonique, `<link rel="canonical" href="${echapper(page.adresse)}" />`, 'canonical')
    html = remplacerUneFois(html, url, `<meta property="og:url" content="${echapper(page.adresse)}" />`, 'og:url')
  } else {
    html = remplacerUneFois(html, canonique, '', 'canonical')
    html = remplacerUneFois(html, url, '', 'og:url')
  }
  // Hors des résultats de recherche (Mentions légales, page « introuvable »).
  if (!page.indexee) html = remplacerUneFois(html, /<\/head>/, '<meta name="robots" content="noindex" />\n  </head>', '</head>')
  if (fichiers) html = remplacerUneFois(html, /<\/head>/, `${demander(fichiers)}\n  </head>`, '</head>')
  // La présentation de l'accueil pour les navigateurs sans JavaScript, et le commentaire qui l'annonce : ici, le texte
  // de la page la remplace.
  html = remplacerUneFois(html, /(?:<!--(?:(?!-->)[\s\S])*-->\s*)?<noscript>[\s\S]*?<\/noscript>\s*/, '', 'noscript')
  // L'écran d'attente de l'accueil : ici, la page a déjà son texte, il n'y a rien à attendre.
  const attente = /<div id="root">\s*<!--(?:(?!-->)[\s\S])*-->\s*<div class="page attente">[\s\S]*?<!-- Fin de l'écran d'attente -->\s*<\/div>/
  return remplacerUneFois(html, attente, `<div id="root">${contenu}</div>`, "écran d'attente")
}
