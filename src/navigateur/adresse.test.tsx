import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  ADRESSES,
  cheminDeLAncienneAncre,
  estUnLienDePage,
  naviguer,
  pageDeLAdresse,
  useLiensSansRechargement,
  usePage,
} from './adresse.ts'

describe("pageDeLAdresse : la page qu'une adresse désigne", () => {
  it('donne aux pages à lire leur propre chemin, avec ou sans barre finale', () => {
    expect(pageDeLAdresse('/en-savoir-plus', '')).toBe('enSavoirPlus')
    expect(pageDeLAdresse('/en-savoir-plus/', '')).toBe('enSavoirPlus')
    expect(pageDeLAdresse('/mentions-legales', '')).toBe('mentionsLegales')
    expect(pageDeLAdresse('/classe', '')).toBe('classe')
    expect(pageDeLAdresse('/classe/', '')).toBe('classe')
    expect(pageDeLAdresse('/groupe', '')).toBe('groupe')
    expect(pageDeLAdresse('/groupe/', '')).toBe('groupe')
    expect(pageDeLAdresse('/groupe', '#lecture-distance')).toBe('groupe')
    // Un passage de la page (le sommaire, sans JavaScript) reste sur la page.
    expect(pageDeLAdresse('/en-savoir-plus', '#lecture-chiffres')).toBe('enSavoirPlus')
  })

  it("garde les écrans de Séance et du Compte en ancres de l'accueil", () => {
    expect(pageDeLAdresse('/', '')).toBe('jeu')
    expect(pageDeLAdresse('/', '#seance')).toBe('seance')
    expect(pageDeLAdresse('/', '#animer')).toBe('animer')
    expect(pageDeLAdresse('/', '#rejoindre')).toBe('rejoindre')
    expect(pageDeLAdresse('/', '#rejoindre/K7RM4P')).toBe('rejoindre')
    expect(pageDeLAdresse('/', '#compte')).toBe('compte')
    expect(pageDeLAdresse('/', '#carnet')).toBe('carnet')
    expect(pageDeLAdresse('/', '#carnet/pates')).toBe('carnet')
    // Le jeu installé peut servir « /index.html » tel quel.
    expect(pageDeLAdresse('/index.html', '#seance')).toBe('seance')
  })

  it('mène encore les anciennes ancres aux pages à lire (les liens déjà partagés)', () => {
    expect(pageDeLAdresse('/', '#en-savoir-plus')).toBe('enSavoirPlus')
    expect(pageDeLAdresse('/', '#sources')).toBe('enSavoirPlus')
    expect(pageDeLAdresse('/', '#mentions-legales')).toBe('mentionsLegales')
  })

  it('donne la page « introuvable » pour un chemin inconnu, majuscules comprises', () => {
    expect(pageDeLAdresse('/classe-verte', '')).toBe('introuvable')
    expect(pageDeLAdresse('/En-savoir-plus', '')).toBe('introuvable')
    expect(pageDeLAdresse('/en-savoir-plus/suite', '')).toBe('introuvable')
  })
})

describe("cheminDeLAncienneAncre : la nouvelle adresse d'un ancien lien", () => {
  it('remplace les anciennes ancres de l’accueil par le chemin de leur page', () => {
    expect(cheminDeLAncienneAncre('/', '#en-savoir-plus')).toBe('/en-savoir-plus')
    expect(cheminDeLAncienneAncre('/', '#sources')).toBe('/en-savoir-plus')
    expect(cheminDeLAncienneAncre('/', '#mentions-legales')).toBe('/mentions-legales')
  })

  it("ne touche à rien d'autre", () => {
    expect(cheminDeLAncienneAncre('/', '')).toBeNull()
    expect(cheminDeLAncienneAncre('/', '#seance')).toBeNull()
    expect(cheminDeLAncienneAncre('/en-savoir-plus', '#lecture-chiffres')).toBeNull()
  })
})

describe("estUnLienDePage : un lien que le jeu suit sans recharger", () => {
  const origine = 'https://duelcarbone.fr'
  const lien = (adresse: string) => estUnLienDePage(new URL(adresse, `${origine}/`), origine)

  it('reconnaît les adresses des pages du jeu', () => {
    for (const adresse of Object.values(ADRESSES)) expect(lien(adresse)).toBe(true)
    expect(lien('/#rejoindre/K7RM4P')).toBe(true)
  })

  it("laisse au navigateur les autres sites, les fichiers, les chemins inconnus et les passages d'une page", () => {
    expect(estUnLienDePage(new URL('https://impactco2.fr/'), origine)).toBe(false)
    expect(lien('/sitemap.xml')).toBe(false)
    expect(lien('/classe-verte')).toBe(false)
    expect(lien('/en-savoir-plus#lecture-chiffres')).toBe(false)
  })

  it("recharge la page pour un lien marqué d'une provenance : la mesure compte l'arrivée au chargement (issue 215)", () => {
    expect(lien('/?ref=seance')).toBe(false)
    expect(lien('/en-savoir-plus?ref=qr-code-pc')).toBe(false)
  })
})

/** Un petit écran qui affiche la page en cours et propose des liens, comme le jeu. */
function Essai() {
  useLiensSansRechargement()
  const page = usePage()
  return (
    <>
      <p>Page : {page}</p>
      <a href={ADRESSES.enSavoirPlus}>En savoir plus</a>
      <a href={ADRESSES.jeu}>Retour au jeu</a>
      <a href={ADRESSES.compte}>Mon compte</a>
      <a href={ADRESSES.mentionsLegales} target="_blank">
        Mentions dans un autre onglet
      </a>
    </>
  )
}

describe('les liens entre les pages, sans recharger le jeu', () => {
  it("changent l'adresse et la page affichée, et le bouton Retour revient à la page d'avant", async () => {
    render(<Essai />)
    expect(screen.getByText('Page : jeu')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'En savoir plus' }))
    expect(window.location.pathname).toBe('/en-savoir-plus')
    expect(screen.getByText('Page : enSavoirPlus')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Mon compte' }))
    expect(`${window.location.pathname}${window.location.hash}`).toBe('/#compte')
    expect(screen.getByText('Page : compte')).toBeInTheDocument()

    // Le bouton « Retour » : jsdom remonte l'historique puis prévient par « popstate ».
    await act(async () => {
      window.history.back()
      await new Promise((fin) => window.addEventListener('popstate', fin, { once: true }))
    })
    expect(screen.getByText('Page : enSavoirPlus')).toBeInTheDocument()
  })

  it("laissent au navigateur un clic avec Ctrl (nouvel onglet) ou un lien qui s'ouvre ailleurs", () => {
    render(<Essai />)
    fireEvent.click(screen.getByRole('link', { name: 'En savoir plus' }), { ctrlKey: true })
    fireEvent.click(screen.getByRole('link', { name: 'Mentions dans un autre onglet' }))
    expect(window.location.pathname).toBe('/')
    expect(screen.getByText('Page : jeu')).toBeInTheDocument()
  })

  it("n'ajoutent pas d'entrée à l'historique pour la page où l'on est déjà", () => {
    render(<Essai />)
    const avant = window.history.length
    act(() => naviguer('/'))
    expect(window.history.length).toBe(avant)
  })
})
