import { describe, expect, it } from 'vitest'
// « ?raw » : Vite donne le contenu brut du fichier, tel que le serveur l'enverra aux robots.
import html from '../index.html?raw'
import robots from '../public/robots.txt?raw'
import sitemap from '../public/sitemap.xml?raw'
import { ADRESSE_CANONIQUE, IMAGE_PARTAGE, PAGES_FIXES, TITRE_ACCUEIL } from './referencement.ts'

/**
 * Ce que lisent les robots sans lancer le JavaScript : moteurs de recherche et aperçus de lien.
 * (Le service des fichiers par le site construit est vérifié de bout en bout : e2e/referencement.spec.ts.)
 */
const page = new DOMParser().parseFromString(html, 'text/html')
/** Le contenu d'une balise <meta>, cherchée par son attribut property (Open Graph) ou name (les autres). */
const meta = (cle: string) =>
  page.querySelector(`meta[property="${cle}"], meta[name="${cle}"]`)?.getAttribute('content') ?? null

describe('index.html : la page lue par les moteurs de recherche', () => {
  it("a le titre de l'accueil, le même que celui que le jeu affiche ensuite", () => {
    expect(page.title).toBe(TITRE_ACCUEIL)
  })

  it("a une description qui dit ce qu'on fait et d'où viennent les chiffres", () => {
    const description = meta('description')
    expect(description).toMatch(/Lequel émet le plus/)
    expect(description).toMatch(/ADEME/)
    // Au-delà d'environ 160 caractères, Google coupe la description dans ses résultats.
    expect(description!.length).toBeLessThanOrEqual(160)
  })

  it("désigne duelcarbone.fr comme adresse officielle (l'ancienne adresse workers.dev sert aussi le jeu)", () => {
    expect(page.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(ADRESSE_CANONIQUE)
  })
})

describe("index.html : l'aperçu d'un lien partagé (Open Graph et carte X)", () => {
  it('décrit le site en français, à son adresse officielle', () => {
    expect(meta('og:type')).toBe('website')
    expect(meta('og:locale')).toBe('fr_FR')
    expect(meta('og:site_name')).toBe('Duel Carbone')
    expect(meta('og:url')).toBe(ADRESSE_CANONIQUE)
    expect(meta('og:title')).toBe(TITRE_ACCUEIL)
    expect(meta('og:description')).toMatch(/ADEME/)
  })

  it("montre l'image de partage, en adresse complète et avec ses dimensions", () => {
    // Une adresse relative (« /apercu-partage.png ») n'est pas comprise par tous les réseaux.
    expect(meta('og:image')).toBe(`${ADRESSE_CANONIQUE}${IMAGE_PARTAGE.fichier}`)
    expect(meta('og:image:type')).toBe('image/png')
    expect(meta('og:image:width')).toBe(String(IMAGE_PARTAGE.largeur))
    expect(meta('og:image:height')).toBe(String(IMAGE_PARTAGE.hauteur))
    expect(meta('og:image:alt')).toMatch(/Duel Carbone/)
  })

  it('demande à X une grande image (les autres réseaux lisent les balises Open Graph)', () => {
    expect(meta('twitter:card')).toBe('summary_large_image')
  })
})

describe("index.html : l'écran d'attente, avant l'arrivée du code du jeu (#118)", () => {
  const attente = page.querySelector('#root > .attente')!

  it('montre le logo, le nom du jeu et dit que le jeu arrive', () => {
    expect(attente.querySelector('header h1')?.textContent?.trim()).toBe('Duel Carbone')
    expect(attente.querySelector('header img')?.getAttribute('src')).toBe('/favicon.svg')
    expect(attente.querySelector('main')?.textContent).toMatch(/Le jeu arrive…/)
  })

  it("ne contient ni chiffre ni lien : la même page sert tous les joueurs, tous les jours, à toutes les adresses", () => {
    expect(attente.textContent).not.toMatch(/\d/)
    expect(attente.querySelector('a')).toBeNull()
  })

  it("s'efface sans JavaScript, où le jeu n'arrivera jamais", () => {
    expect(page.querySelector('noscript style')?.textContent).toMatch(/\.attente\s*\{\s*display:\s*none/)
  })
})

describe('index.html : une présentation lisible sans JavaScript', () => {
  // Le jeu est dessiné par React, dans le navigateur : sans JavaScript, la page ne montrerait pas le jeu.
  const presentation = page.querySelector('noscript')?.textContent ?? ''

  it('présente le jeu et cite la source des chiffres', () => {
    expect(presentation).toMatch(/Duel Carbone/)
    expect(presentation).toMatch(/Lequel émet le plus/)
    expect(presentation).toMatch(/ADEME/)
    // DOMParser lit le contenu de <noscript> comme du HTML (il ne lance pas de JavaScript) : on y trouve le lien.
    expect(page.querySelector('noscript a[href="https://impactco2.fr"]')).not.toBeNull()
  })

  it('mène aux pages à lire que les moteurs de recherche gardent', () => {
    const liens = [...page.querySelectorAll('noscript a')].map((lien) => lien.getAttribute('href'))
    expect(liens).toEqual(expect.arrayContaining(['/en-savoir-plus', '/classe', '/groupe']))
  })

  it('dit comment jouer', () => {
    expect(presentation).toMatch(/active JavaScript/)
  })
})

describe('robots.txt et sitemap.xml', () => {
  it('robots.txt laisse tout explorer et indique le plan du site', () => {
    expect(robots).toMatch(/^User-agent: \*$/m)
    expect(robots).not.toMatch(/^Disallow: \/\S*$/m)
    expect(robots).toMatch(/^Sitemap: https:\/\/duelcarbone\.fr\/sitemap\.xml$/m)
  })

  it("robots.txt s'écrit sans accent (Cloudflare le sert sans encodage : « é » s'afficherait « Ã© »)", () => {
    expect(robots).toMatch(/^[\x20-\x7E\n]*$/)
  })

  it("sitemap.xml liste l'accueil et les pages fixes à montrer, pas celles marquées « noindex »", () => {
    const plan = new DOMParser().parseFromString(sitemap, 'application/xml')
    expect(plan.querySelector('parsererror')).toBeNull()
    expect(plan.documentElement.namespaceURI).toBe('http://www.sitemaps.org/schemas/sitemap/0.9')
    const indexees = PAGES_FIXES.filter((p) => p.indexee).map((p) => p.adresse)
    expect([...plan.getElementsByTagName('loc')].map((loc) => loc.textContent?.trim())).toEqual([ADRESSE_CANONIQUE, ...indexees])
  })
})

describe('les pages fixes (src/pages-fixes)', () => {
  it("ont chacune un fichier, un titre et une description qui tiennent dans les résultats de Google", () => {
    expect(new Set(PAGES_FIXES.map((p) => p.fichier)).size).toBe(PAGES_FIXES.length)
    for (const p of PAGES_FIXES) {
      expect(p.titre).toMatch(/Duel Carbone$/)
      expect(p.titre.length).toBeLessThanOrEqual(60)
      expect(p.description.length).toBeLessThanOrEqual(160)
    }
  })

  it("ont leur adresse officielle sur duelcarbone.fr, sans barre finale, sauf la page « introuvable », qui n'en a pas", () => {
    for (const p of PAGES_FIXES) {
      if (p.page === 'introuvable') expect(p.adresse).toBeNull()
      else expect(p.adresse).toBe(`${ADRESSE_CANONIQUE}${p.fichier.replace(/\.html$/, '')}`)
    }
  })

  it('gardent les Mentions légales et la page « introuvable » hors des moteurs de recherche (décidé le 12/12/2026)', () => {
    expect(PAGES_FIXES.filter((p) => !p.indexee).map((p) => p.page)).toEqual(['mentionsLegales', 'introuvable'])
  })
})
