/**
 * npm run budget : pèse le code que le jeu charge d'emblée, et échoue s'il dépasse la limite (#118). À lancer après
 * npm run build ; la CI le fait à chaque Pull Request.
 *
 * Pourquoi : du 25 novembre au 26 décembre 2026, ce code a pris 33 Ko, quelques-uns à chaque nouveauté, sans que
 * personne ne voie le total. Vite prévenait pourtant, mais son message n'arrêtait rien.
 *
 * Dépasser la limite n'interdit pas une nouveauté. Soit on allège, soit on relève LIMITE_KO dans la même Pull Request :
 * la hausse est alors une décision, visible à la relecture.
 *
 * On pèse au lieu de chronométrer : un temps de chargement varie d'une mesure à l'autre, un poids non.
 */
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

/** La limite, en Ko compressés (gzip, 1 Ko = 1 000 octets). Le jeu en pesait 138 quand elle a été fixée, le 30/12/2026. */
export const LIMITE_KO = 150

/**
 * Les fichiers JavaScript que la page demande avant tout clic : ses scripts, et ceux qu'elle fait venir en avance
 * (modulepreload). Les écrans chargés plus tard n'y sont pas : ils ne retardent pas le premier affichage.
 */
export function codeChargeDEmblee(html: string): string[] {
  const balises = html.match(/<(?:script|link)\b[^>]*>/g) ?? []
  const adresses = balises
    .filter((balise) => balise.startsWith('<script') || /\brel="modulepreload"/.test(balise))
    .map((balise) => /\b(?:src|href)="(\/(?!\/)[^"]+\.js)"/.exec(balise)?.[1])
    .filter((adresse) => adresse !== undefined)
  return [...new Set(adresses)]
}

const enKo = (n: number) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Ko`

/** Le verdict et son message. Juste à la limite, ça passe. */
export function verdict(poidsKo: number, limiteKo: number): { accepte: boolean; message: string } {
  if (poidsKo <= limiteKo) {
    return { accepte: true, message: `✓ Le premier chargement pèse ${enKo(poidsKo)} de code compressé (limite : ${enKo(limiteKo)}).` }
  }
  return {
    accepte: false,
    message: [
      `✗ Le premier chargement pèse ${enKo(poidsKo)} de code compressé : ${enKo(poidsKo - limiteKo)} de trop (limite : ${enKo(limiteKo)}).`,
      '  Pour voir ce qui prend de la place : npm run carte.',
      '  Puis, au choix : charger plus tard ce qui ne sert pas au premier écran (import dynamique, comme dans',
      '  src/ecrans/pages-a-lire.ts), ou relever LIMITE_KO dans scripts/verifier-budget.ts, en disant pourquoi dans la PR.',
    ].join('\n'),
  }
}

function verifier(): void {
  const dist = fileURLToPath(new URL('../dist/', import.meta.url))
  if (!existsSync(`${dist}index.html`)) throw new Error("Le site n'est pas construit : lance d'abord npm run build.")
  const fichiers = codeChargeDEmblee(readFileSync(`${dist}index.html`, 'utf8'))
  // Aucun fichier trouvé : la page a changé de forme. On échoue, sinon le contrôle resterait vert sans rien peser.
  if (fichiers.length === 0) throw new Error('Aucun fichier JavaScript trouvé dans dist/index.html : ce contrôle est à revoir.')

  const octets = fichiers.reduce((total, fichier) => total + gzipSync(readFileSync(dist + fichier.slice(1))).length, 0)
  const { accepte, message } = verdict(octets / 1000, LIMITE_KO)
  if (accepte) {
    console.log(message)
  } else {
    console.error(message)
    process.exitCode = 1
  }
}

// Seulement quand le fichier est lancé directement, pas quand son test l'importe.
if (import.meta.main) verifier()
