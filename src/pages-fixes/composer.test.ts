import { describe, expect, it } from 'vitest'
// « ?raw » : index.html tel qu'il est écrit. Au build, la page fixe part du index.html construit par Vite, qui garde
// les mêmes balises (le build de bout en bout est vérifié par e2e/referencement.spec.ts).
import gabarit from '../../index.html?raw'
import { PAGES_FIXES, type PageFixe } from '../referencement.ts'
import { composerPageFixe } from './composer.ts'

const pageFixe = (page: PageFixe['page']) => PAGES_FIXES.find((p) => p.page === page)!
const lire = (html: string) => new DOMParser().parseFromString(html, 'text/html')
const meta = (doc: Document, cle: string) =>
  doc.querySelector(`meta[property="${cle}"], meta[name="${cle}"]`)?.getAttribute('content') ?? null

describe('composerPageFixe : une page lisible sans JavaScript', () => {
  it("porte le titre, la description et l'adresse officielle de la page, pas ceux de l'accueil", () => {
    const page = pageFixe('enSavoirPlus')
    const doc = lire(composerPageFixe(gabarit, page, '<p>Le texte</p>'))
    expect(doc.title).toBe(page.titre)
    expect(meta(doc, 'description')).toBe(page.description)
    expect(meta(doc, 'og:title')).toBe(page.titre)
    expect(meta(doc, 'og:description')).toBe(page.description)
    expect(meta(doc, 'og:url')).toBe(page.adresse)
    expect(doc.querySelectorAll('link[rel="canonical"]')).toHaveLength(1)
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(page.adresse)
    // Une page à montrer : pas de « noindex ».
    expect(meta(doc, 'robots')).toBeNull()
  })

  it('contient déjà son texte, à la place de la présentation de l’accueil pour les navigateurs sans JavaScript', () => {
    const doc = lire(composerPageFixe(gabarit, pageFixe('enSavoirPlus'), '<h2>En savoir plus</h2>'))
    expect(doc.getElementById('root')?.innerHTML).toBe('<h2>En savoir plus</h2>')
    expect(doc.querySelector('noscript')).toBeNull()
    // Ni l'écran d'attente de l'accueil : le texte est déjà là.
    expect(doc.querySelector('.attente')).toBeNull()
    expect(composerPageFixe(gabarit, pageFixe('enSavoirPlus'), '')).not.toMatch(/cette présentation le\s+remplace/)
    // Le jeu se charge ensuite comme sur l'accueil.
    expect(doc.querySelector('script[type="module"]')).not.toBeNull()
  })

  it("demande dès le HTML les styles et le code d'une page chargée à part", () => {
    const fichiers = { styles: ['/assets/page.css'], codes: ['/assets/page.js'] }
    const doc = lire(composerPageFixe(gabarit, pageFixe('enSavoirPlus'), '', fichiers))
    expect(doc.head.querySelector('link[rel="stylesheet"][href="/assets/page.css"]')).not.toBeNull()
    expect(doc.head.querySelector('link[rel="modulepreload"][href="/assets/page.js"]')).not.toBeNull()
  })

  it('marque les Mentions légales « noindex », à leur propre adresse', () => {
    const page = pageFixe('mentionsLegales')
    const doc = lire(composerPageFixe(gabarit, page, ''))
    expect(meta(doc, 'robots')).toBe('noindex')
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(page.adresse)
  })

  it("donne à la page « introuvable » le « noindex », sans adresse officielle", () => {
    const doc = lire(composerPageFixe(gabarit, pageFixe('introuvable'), ''))
    expect(meta(doc, 'robots')).toBe('noindex')
    expect(doc.querySelector('link[rel="canonical"]')).toBeNull()
    expect(meta(doc, 'og:url')).toBeNull()
  })

  it('échappe le titre et la description (une apostrophe ou un « & » ne cassent pas la page)', () => {
    const page: PageFixe = { ...pageFixe('enSavoirPlus'), titre: 'Toi & moi « <b> »', description: 'Un "test"' }
    const doc = lire(composerPageFixe(gabarit, page, ''))
    expect(doc.title).toBe('Toi & moi « <b> »')
    expect(meta(doc, 'description')).toBe('Un "test"')
  })

  it("arrête le build si index.html a changé de forme (une balise attendue n'y est plus)", () => {
    const sansTitre = gabarit.replace(/<title>[^<]*<\/title>/, '')
    expect(() => composerPageFixe(sansTitre, pageFixe('enSavoirPlus'), '')).toThrow(/title/)
    const sansAttente = gabarit.replace("<!-- Fin de l'écran d'attente -->", '')
    expect(() => composerPageFixe(sansAttente, pageFixe('enSavoirPlus'), '')).toThrow(/écran d'attente/)
  })
})
