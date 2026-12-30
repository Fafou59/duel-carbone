import { describe, expect, it } from 'vitest'
import { mailDeLAvisDeChangement, mailDeLAvisDInactivite, mailDuChangement, mailDuCode, type Mail } from './mails.ts'

const MAILS: [string, Mail][] = [
  ['le Code de connexion', mailDuCode('482913')],
  ["le Code d'un changement d'adresse", mailDuChangement('482913')],
  ["l'avis de changement d'adresse", mailDeLAvisDeChangement('nouvelle@exemple.fr')],
  ["l'avis d'inactivité", mailDeLAvisDInactivite('2028-12-14')],
]

/** Le mail HTML, lu comme par une messagerie. */
const lire = (mail: Mail) => new DOMParser().parseFromString(mail.html, 'text/html')
/** Les mots d'un texte, sans la ponctuation ni la mise en page : de quoi comparer les deux versions. */
const mots = (texte: string) => texte.toLowerCase().match(/[\p{L}\d]+/gu) ?? []

describe.each(MAILS)('%s', (_, mail) => {
  it('dit la même chose en texte et en HTML', () => {
    const page = lire(mail)
    // Un bloc par ligne, sinon les mots de deux paragraphes voisins se colleraient. Le titre du bandeau n'est qu'en HTML.
    const morceaux = [...page.body.querySelectorAll('p, a')].filter((e) => !e.closest('p') || e.matches('p'))
    const html = morceaux.map((e) => e.innerHTML.replace(/<br>/g, ' ').replace(/<[^>]+>/g, '')).join('\n')
    // En texte seul, l'adresse du bouton s'écrit à côté de son nom ; en HTML, elle est dans le lien.
    expect(mots(html.replaceAll('&amp;', '&'))).toEqual(mots(mail.texte.replace(/ : https:\S+/g, '')))
  })

  it('ne contient ni image, ni script, ni rien à télécharger, ni texte caché', () => {
    expect(lire(mail).querySelectorAll('img, picture, svg, video, iframe, script, link, form, object')).toHaveLength(0)
    expect(mail.html).not.toMatch(/url\(|@import|@font-face|display:\s*none|visibility:\s*hidden|font-size:\s*0/i)
  })

  it("n'a que des fonds blancs ou verts : une application qui les assombrit elle-même garde leur teinte (le beige du jeu y devenait marron)", () => {
    const fonds = [...lire(mail).querySelectorAll('[style*="background"]')].map((e) => /background:(#[\da-f]{6})/.exec(e.getAttribute('style')!)?.[1])
    for (const fond of fonds) expect(['#ffffff', '#ecf7f1', '#1f6f50']).toContain(fond)
  })

  it('ne mène que vers duelcarbone.fr, en HTTPS, sans marque de suivi', () => {
    const liens = [...lire(mail).querySelectorAll('a')].map((a) => new URL(a.getAttribute('href')!))
    expect(liens.length).toBeGreaterThan(0)
    for (const lien of liens) {
      expect(lien.origin).toBe('https://duelcarbone.fr')
      expect(lien.search).toBe('')
    }
  })
})

describe('les mails qui portent un Code', () => {
  it.each([
    ['connexion', mailDuCode('048291'), 'Ton code de connexion : 048291'],
    ["changement d'adresse", mailDuChangement('048291'), "Ton code pour changer d'adresse : 048291"],
  ])("%s : le Code est dans l'objet, et d'un seul tenant partout, pour se sélectionner d'un coup", (_, mail, objet) => {
    expect(mail.objet).toBe(objet)
    expect(mail.texte).toContain(' : 048291\n')
    expect([...lire(mail).querySelectorAll('p')].map((p) => p.innerHTML)).toContain('048291')
    expect(mail.texte).toContain('Ne donne ce code à personne. Duel Carbone ne te le demandera jamais.')
    expect(mail.texte).toContain('Il est valable 10 minutes.')
  })
})

describe('les avis', () => {
  it("de changement : ne donne la nouvelle adresse qu'à demi cachée", () => {
    const { texte, html } = mailDeLAvisDeChangement('nouvelle@exemple.fr')
    expect(texte).toContain('n•••@exemple.fr')
    expect(texte + html).not.toContain('nouvelle@')
  })

  it("de changement : une adresse piégée reste du texte, elle ne glisse ni image ni lien dans le mail", () => {
    const page = lire(mailDeLAvisDeChangement('a@<img/src="//mechant.example/pixel"><a/href="//mechant.example">.fr'))
    expect(page.querySelector('img')).toBeNull()
    expect(page.querySelectorAll('a')).toHaveLength(1) // celui de la signature
    expect(page.body.textContent).toContain('<img/src="//mechant.example/pixel">')
  })

  it("d'inactivité : donne la date en français, et un bouton vers « Mon compte »", () => {
    const mail = mailDeLAvisDInactivite('2028-12-14')
    expect(mail.texte).toContain('14/12/2028')
    expect(mail.texte).toContain('Ouvrir Duel Carbone : https://duelcarbone.fr/#compte')
    const bouton = [...lire(mail).querySelectorAll('a')].find((a) => a.textContent === 'Ouvrir Duel Carbone')
    expect(bouton?.getAttribute('href')).toBe('https://duelcarbone.fr/#compte')
  })
})
