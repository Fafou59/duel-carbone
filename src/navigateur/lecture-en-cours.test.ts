import { afterEach, describe, expect, it, vi } from 'vitest'
import { laPageEtaitDejaLa, oublierLaPageDejaLa, remplacerSansDeranger } from './lecture-en-cours.ts'
import { naviguer } from './adresse.ts'

/** Une page à lire dont chaque passage a sa hauteur à l'écran (jsdom ne calcule aucune mise en page). */
function page(passages: { html: string; haut: number }[]): string {
  return `<div class="lecture">${passages.map(({ html, haut }) => html.replace('>', ` data-haut="${haut}">`)).join('')}</div>`
}

function preparer(defilement: number, passages: { html: string; haut: number }[]): HTMLElement {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const haut = Number(this.getAttribute('data-haut'))
    return { top: haut, bottom: haut + 50 } as DOMRect
  })
  vi.stubGlobal('scrollY', defilement)
  vi.stubGlobal('scrollBy', vi.fn())
  document.body.innerHTML = `<div id="root">${page(passages)}</div>`
  return document.getElementById('root')!
}

afterEach(() => {
  oublierLaPageDejaLa()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
  document.body.innerHTML = ''
})

describe('remplacerSansDeranger (#240)', () => {
  it('remet à la même hauteur le premier passage visible, même si le jeu a ajouté du texte au-dessus', () => {
    const racine = preparer(900, [
      { html: '<p>Déjà lu.</p>', haut: -400 },
      { html: '<p>En train de lire.</p>', haut: 20 },
    ])
    remplacerSansDeranger(racine, () => {
      racine.innerHTML = page([
        { html: '<p>Déjà lu.</p>', haut: -400 },
        { html: '<p>Un réglage de cet appareil.</p>', haut: 20 },
        { html: '<p>En train de lire.</p>', haut: 170 },
      ])
    })
    expect(window.scrollBy).toHaveBeenCalledWith({ top: 150, behavior: 'instant' })
  })

  it('ne prend pas pour repère un passage écrit deux fois dans la page', () => {
    const passages = [
      { html: '<p>À retenir</p>', haut: -400 },
      { html: '<p>À retenir</p>', haut: 0 },
      { html: '<p>Unique.</p>', haut: 60 },
    ]
    const racine = preparer(900, passages)
    remplacerSansDeranger(racine, () => {
      racine.innerHTML = page(passages)
    })
    expect(window.scrollBy).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
  })

  it("rend le clavier au lien où il était, et le laisse tranquille s'il n'était nulle part", () => {
    const passages = [{ html: '<p><a href="/mentions-legales">Mentions</a></p>', haut: 0 }]
    const racine = preparer(0, passages)
    const remplacer = () => {
      racine.innerHTML = page(passages)
    }
    remplacerSansDeranger(racine, remplacer)
    expect(document.body).toHaveFocus()

    racine.querySelector('a')!.focus()
    remplacerSansDeranger(racine, remplacer)
    expect(racine.querySelector('a')).toHaveFocus()
  })

  it("va à la partie demandée par l'adresse quand le navigateur n'y est pas encore", () => {
    window.history.replaceState(null, '', '/groupe#lecture-distance')
    const passages = [{ html: '<h3 id="lecture-distance">À distance</h3>', haut: 800 }]
    const racine = preparer(0, passages)
    const descendre = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {})
    remplacerSansDeranger(racine, () => {
      racine.innerHTML = page(passages)
    })
    expect(descendre.mock.contexts[0]).toBe(document.getElementById('lecture-distance'))
  })

  it("n'est vrai que pour la première page : la suivante s'ouvre comme d'habitude", () => {
    const racine = preparer(0, [])
    expect(laPageEtaitDejaLa()).toBe(false)
    remplacerSansDeranger(racine, () => {})
    expect(laPageEtaitDejaLa()).toBe(true)
    naviguer('/mentions-legales')
    expect(laPageEtaitDejaLa()).toBe(false)
  })
})
