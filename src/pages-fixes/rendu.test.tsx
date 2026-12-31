import { describe, expect, it } from 'vitest'
import { rendrePageFixe } from './rendu.tsx'

/** Le texte d'une page fixe, tel qu'un moteur de recherche le lit. */
const lire = (page: Parameters<typeof rendrePageFixe>[0]) => {
  const conteneur = document.createElement('div')
  conteneur.innerHTML = rendrePageFixe(page)
  return conteneur
}

describe('rendrePageFixe : le texte des pages fixes, écrit au build', () => {
  it("écrit En savoir plus en entier, sommaire compris, dans l'en-tête et le pied de page du jeu", () => {
    const page = lire('enSavoirPlus')
    expect(page.querySelector('h1')?.textContent).toBe('Duel Carbone')
    expect(page.querySelector('h2')?.textContent).toBe('En savoir plus')
    expect(page.querySelector('.lecture__sommaire')).not.toBeNull()
    // Les liens du sommaire mènent aux parties, même sans JavaScript.
    const premier = page.querySelector<HTMLAnchorElement>('.lecture__sommaire a')!
    expect(page.querySelector(premier.getAttribute('href')!)).not.toBeNull()
    expect(page.textContent).toMatch(/Le rappel du matin/)
    expect(page.querySelector('footer a[href="/mentions-legales"]')).not.toBeNull()
  })

  it('mène aux deux Pages de présentation depuis le pied de page de chaque page', () => {
    for (const nom of ['enSavoirPlus', 'mentionsLegales', 'classe', 'groupe', 'introuvable'] as const) {
      const pied = lire(nom).querySelector('footer')!
      expect(pied.querySelector('a[href="/classe"]')?.textContent).toBe('Faire jouer une classe')
      expect(pied.querySelector('a[href="/groupe"]')?.textContent).toBe('Animer un groupe')
    }
  })

  it("laisse de côté ce qui dépend de l'appareil : le réglage du Rappel et le guide d'installation", () => {
    const page = lire('enSavoirPlus')
    // Leur texte d'explication est là…
    expect(page.textContent).toMatch(/Jouer hors ligne : installer le jeu/)
    // … mais ni le réglage du Rappel, ni le guide (avec son bouton « Installer » ou ses messages selon l'appareil).
    expect(page.querySelector('.rappel-reglage, .rappel__message')).toBeNull()
    expect(page.textContent).not.toMatch(/déjà fait : tu joues dans le jeu installé|ne sait pas recevoir de notifications/)
    expect(page.querySelector('button')).toBeNull()
  })

  it('écrit la Page de présentation pour la classe, avec son bouton vers la création d\'une séance', () => {
    const page = lire('classe')
    expect(page.querySelector('h2')?.textContent).toBe('Faire jouer une classe')
    expect(page.textContent).toMatch(/De quoi faire parler la classe/)
    // Les quatre étapes du carrousel sont toutes écrites dans la page.
    expect(page.querySelectorAll('.carrousel__piste li')).toHaveLength(4)
    expect(page.querySelector('.lecture__suite a.bouton')?.getAttribute('href')).toBe('/#animer')
  })

  it("écrit la Page de présentation pour les groupes, avec son bouton vers la création d'une séance", () => {
    const page = lire('groupe')
    expect(page.querySelector('h2')?.textContent).toBe('Animer un groupe')
    expect(page.textContent).toMatch(/De quoi faire parler le groupe/)
    expect(page.querySelectorAll('.carrousel__piste li')).toHaveLength(4)
    // Le lien vers la partie « À distance, ou sans téléphone » mène bien à elle, même sans JavaScript.
    expect(page.querySelector(page.querySelector('a[href="#lecture-distance"]')!.getAttribute('href')!)).not.toBeNull()
    expect(page.querySelector('.lecture__suite a.bouton')?.getAttribute('href')).toBe('/#animer')
  })

  it('écrit les Mentions légales et la page « introuvable »', () => {
    expect(lire('mentionsLegales').querySelector('h2')?.textContent).toBe('Mentions légales et vie privée')
    const introuvable = lire('introuvable')
    expect(introuvable.querySelector('h2')?.textContent).toBe("Cette page n'existe pas")
    expect(introuvable.querySelector('a.bouton')?.getAttribute('href')).toBe('/')
  })
})
