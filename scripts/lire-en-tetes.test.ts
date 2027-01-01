import { describe, expect, it } from 'vitest'
import { detaillerLesFichiers, entetesPour, lireLesRegles } from './lire-en-tetes.ts'

describe('la lecture de _headers', () => {
  it('suit les règles de Cloudflare : commentaires, « * » final, en-tête donné deux fois', () => {
    const lues = lireLesRegles('# note\n/*\n  X-A: un: deux\n\n/a/*\n  X-A: trois\n/b\n  X-B: oui\n')
    expect(entetesPour(lues, '/')).toEqual({ 'x-a': 'un: deux' })
    expect(entetesPour(lues, '/a/c')).toEqual({ 'x-a': 'un: deux, trois' })
    expect(entetesPour(lues, '/b')).toEqual({ 'x-a': 'un: deux', 'x-b': 'oui' })
  })

  it("refuse ce qu'elle ne sait pas lire, au lieu de l'oublier", () => {
    expect(() => lireLesRegles('https://exemple.fr/*\n  X-A: a')).toThrow(/adresse/)
    expect(() => lireLesRegles('  X-A: a')).toThrow(/illisible/)
    expect(() => lireLesRegles('/*\n  ! X-A')).toThrow(/illisible/)
  })
})

describe('le cache long, fichier par fichier', () => {
  const texte = '# note\n/*\n  X-A: a\n\n/assets/*\n  Cache-Control: long\n'

  it('ne vaut que pour les fichiers de cette version : un fichier absent ne sera pas gardé « introuvable »', () => {
    const regles = lireLesRegles(detaillerLesFichiers(texte, '/assets/*', ['/index.html', '/assets/b-2.js', '/assets/a-1.css']))
    expect(regles.map(({ adresse }) => adresse)).toEqual(['/*', '/assets/a-1.css', '/assets/b-2.js'])
    expect(entetesPour(regles, '/assets/b-2.js')).toEqual({ 'x-a': 'a', 'cache-control': 'long' })
    expect(entetesPour(regles, '/assets/absent.js')).toEqual({ 'x-a': 'a' })
  })

  it('arrête le build plutôt que de dépasser les 100 règles que lit Cloudflare', () => {
    const adresses = Array.from({ length: 100 }, (_, i) => `/assets/${i}.js`)
    expect(() => detaillerLesFichiers(texte, '/assets/*', adresses)).toThrow(/101 règles/)
  })
})
