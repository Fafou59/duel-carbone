import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { empreintesAdmises, empreintesDesBlocs, verifierLesBlocs } from './empreintes.ts'
import { entetesPour, lireLesRegles } from './lire-en-tetes.ts'

describe('les empreintes de la CSP', () => {
  const html = readFileSync('index.html', 'utf8')
  const csp = entetesPour(lireLesRegles(readFileSync('public/_headers', 'utf8')), '/')['content-security-policy']

  it.each(['script', 'style'] as const)('sont celles de chaque <%s> écrit dans index.html, et aucune de trop', (balise) => {
    const attendues = empreintesDesBlocs(html, balise)
    expect(attendues).toHaveLength(1)
    expect(empreintesAdmises(csp, balise), `${balise}-src de public/_headers`).toEqual(attendues)
  })

  it('arrêtent le build si une page construite contient un bloc inconnu de la CSP', () => {
    expect(() => verifierLesBlocs('index.html', html, csp)).not.toThrow()
    expect(() => verifierLesBlocs('a.html', '<style>p{color:red}</style>', csp)).toThrow(/a\.html.*<style>.*sha256-/)
    expect(() => verifierLesBlocs('a.html', '<script type="module">suivre()</script>', csp)).toThrow(/<script>/)
    // Un fichier à part, ou un bloc en commentaire : rien à vérifier.
    expect(() => verifierLesBlocs('a.html', '<script src="/a.js"></script><!-- <style>p{}</style> -->', csp)).not.toThrow()
  })
})
