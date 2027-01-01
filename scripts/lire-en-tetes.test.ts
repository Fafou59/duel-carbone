import { describe, expect, it } from 'vitest'
import { entetesPour, lireLesRegles } from './lire-en-tetes.ts'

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
