import { parseSync } from 'vite'
import { describe, expect, it } from 'vitest'
import html from '../index.html?raw'
import serviceWorker from '../public/rappel-sw.js?raw'

/**
 * Les règles d'écriture qu'une relecture ne voit pas passer (ticket #157) : un texte ajouté ailleurs fusionne sans
 * conflit, avec ses vieilles habitudes. Ce test les cherche dans tous les textes du jeu : chaînes, textes JSX et
 * gabarits du code (pas les commentaires, ni les tests), la page sans JavaScript et le service worker du Rappel.
 *
 * Les majuscules ne sont pas vérifiées ici (« Duel du jour » ou « Survie » les gardent, « duel » non) : la relecture
 * s'en charge.
 */
const REGLES: { motif: RegExp; regle: string }[] = [
  { motif: /’/u, regle: "une seule apostrophe, la droite (')" },
  { motif: /(?<![\p{L}-])e-mails?(?![\p{L}])/iu, regle: '« mail », pas « e-mail »' },
  { motif: /centres? de données/iu, regle: '« data-centers », pas « centres de données »' },
  { motif: /sans compte(?![\p{L}])/iu, regle: 'plus de « sans compte » : le Compte arrive' },
]

const SOURCES = import.meta.glob<string>(['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}', '!./test/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

type Noeud = { type?: string; value?: unknown; start?: number; [cle: string]: unknown }

/** Les textes d'un fichier de code, avec leur ligne : chaînes, textes JSX et morceaux de gabarits. */
function textesDuCode(nom: string, code: string): { ligne: number; texte: string }[] {
  const { program } = parseSync(nom, code)
  const textes: { ligne: number; texte: string }[] = []
  const ligne = (position: number) => code.slice(0, position).split('\n').length
  const visiter = (noeud: unknown) => {
    if (Array.isArray(noeud)) return noeud.forEach(visiter)
    if (!noeud || typeof noeud !== 'object') return
    const n = noeud as Noeud
    if ((n.type === 'Literal' && typeof n.value === 'string') || n.type === 'JSXText') {
      textes.push({ ligne: ligne(n.start ?? 0), texte: n.value as string })
    } else if (n.type === 'TemplateElement') {
      textes.push({ ligne: ligne(n.start ?? 0), texte: (n.value as { raw: string }).raw })
    }
    for (const [cle, enfant] of Object.entries(n)) if (cle !== 'parent') visiter(enfant)
  }
  visiter(program)
  return textes
}

/** Les textes d'une page HTML : son texte (balise <noscript> comprise) et ses attributs, sans les commentaires. */
function textesDuHtml(source: string): { ligne: number; texte: string }[] {
  return source
    .replace(/<!--[\s\S]*?-->/g, (commentaire) => commentaire.replace(/[^\n]/g, ' '))
    .split('\n')
    .map((texte, i) => ({ ligne: i + 1, texte }))
}

/** Les écarts aux règles, un par ligne : « fichier:ligne : règle (« extrait ») ». */
function ecarts(fichier: string, textes: { ligne: number; texte: string }[]): string[] {
  return textes.flatMap(({ ligne, texte }) =>
    REGLES.filter(({ motif }) => motif.test(texte)).map(
      ({ regle }) => `${fichier}:${ligne} : ${regle} (« ${texte.trim().slice(0, 80)} »)`,
    ),
  )
}

describe("Les règles d'écriture des textes du jeu (ticket #157)", () => {
  it('trouve bien les fichiers à lire', () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(50)
    expect(Object.keys(SOURCES)).toContain('./ecrans/Accueil.tsx')
  })

  it('reconnaît un écart dans une chaîne, un texte JSX et un gabarit, mais pas dans un commentaire', () => {
    const code = [
      "// l'e-mail d’un commentaire ne compte pas",
      'const a = "l’eau"',
      'const b = <p>Envoie un e-mail</p>',
      'const c = `les centres de données ${1}`',
    ].join('\n')
    expect(ecarts('essai.tsx', textesDuCode('essai.tsx', code))).toEqual([
      'essai.tsx:2 : une seule apostrophe, la droite (\') (« l’eau »)',
      'essai.tsx:3 : « mail », pas « e-mail » (« Envoie un e-mail »)',
      'essai.tsx:4 : « data-centers », pas « centres de données » (« les centres de données »)',
    ])
  })

  it('sont suivies dans le code du jeu', () => {
    const trouves = Object.entries(SOURCES).flatMap(([fichier, code]) => ecarts(fichier, textesDuCode(fichier, code)))
    expect(trouves).toEqual([])
  })

  it('sont suivies dans la page sans JavaScript et dans le service worker du Rappel', () => {
    const trouves = [
      ...ecarts('index.html', textesDuHtml(html)),
      ...ecarts('public/rappel-sw.js', textesDuCode('rappel-sw.js', serviceWorker)),
    ]
    expect(trouves).toEqual([])
  })
})
