import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { GESTES_CALCULES, gesteCalcule, INSTANTANE } from '../donnees/index.ts'
import { formaterDate, formaterEmpreinte } from '../domaine/format.ts'
import { REGLES } from '../domaine/regles.ts'
import { empreinteDeLaCreation } from '../domaine/empreinte-ia.ts'
import { HYPOTHESES, JETONS } from '../donnees/empreinte-ia.ts'
import { texteVu } from '../test/texte.ts'
import { EcranEnSavoirPlus } from './EcranEnSavoirPlus.tsx'

describe('Page En savoir plus', () => {
  it('commence par le projet : pourquoi ce jeu, avant les sources et la méthode', () => {
    render(<EcranEnSavoirPlus />)
    const titres = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(titres[0]).toBe('Pourquoi Duel Carbone ?')
    expect(screen.getByText(/On apprend en se trompant/)).toBeInTheDocument()
  })

  it('présente le compte facultatif : ce qu’il garde, le code par mail, les droits, et renvoie aux Mentions légales', () => {
    render(<EcranEnSavoirPlus />)
    const partie = screen.getByRole('region', { name: 'Le compte, pour retrouver ta progression' })
    expect(partie).toHaveTextContent(/Le compte, facultatif, la garde pour toi et te la rend partout/)
    expect(partie).toHaveTextContent(/Pas de mot de passe : tu donnes ton adresse mail et tu reçois un code/)
    expect(partie).toHaveTextContent(/Un joker t'est offert à la création du compte/)
    expect(within(partie).getByRole('link', { name: 'Mentions légales et vie privée' })).toHaveAttribute('href', '/mentions-legales')
    expect(within(partie).getByRole('link', { name: 'Retrouver ma progression' })).toHaveAttribute('href', '/#compte')
    // Sur iPhone, le jeu installé ne partage pas la mémoire de Safari.
    expect(screen.getByText(/le jeu installé ne voit pas la mémoire de Safari/)).toBeInTheDocument()
    expect(screen.queryByText(/ni compte ni cookie/)).not.toBeInTheDocument()
  })

  it("présente l'ADEME et ses missions, au-delà de la mesure de l'empreinte", () => {
    render(<EcranEnSavoirPlus />)
    const ademe = screen.getByText(/établissement public/)
    expect(ademe).toHaveTextContent(/aide l'État, les entreprises et les citoyens à identifier et réduire leurs émissions/)
    expect(screen.getByRole('link', { name: /missions de l'ADEME/ })).toHaveAttribute('href', 'https://www.ademe.fr/lagence/')
  })

  it("estime l'empreinte de la création du jeu par IA, avec sa fourchette et sa méthode", () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getByRole('heading', { name: "L'empreinte de ce jeu" })).toBeInTheDocument()
    const estimation = screen.getByText(/Estimation au/)
    // Les chiffres sont calculés depuis les données (donnees/empreinte-ia.ts), arrondis au kilo.
    const kg = (h: keyof typeof HYPOTHESES) => Math.round(empreinteDeLaCreation(JETONS, HYPOTHESES[h]).kgCo2e)
    expect(texteVu(estimation)).toContain(`environ ${kg('centrale')} kg CO2e`)
    expect(estimation).toHaveTextContent(new RegExp(`entre ${kg('basse')} et ${kg('haute')} kg`))
    expect(texteVu(estimation)).toContain("à peu près autant qu'un jean acheté et porté 5 ans : 25,1 kg CO2e selon l'ADEME")
    expect(screen.getByRole('link', { name: /méthode détaillée/ })).toHaveAttribute(
      'href',
      'https://github.com/Fafou59/duel-carbone/blob/main/docs/empreinte-ia.md',
    )
  })

  it("dit qu'une Partie du jour compte une fois par appareil, ou par Compte, et où sont gardés Série et record (issue 235)", () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getByText(/Une fois ton Duel du jour joué, le rang du jour/)).toHaveTextContent(
      /Seule ta première partie du jour compte : une par appareil, ou une pour tous tes appareils si tu es connecté à ton compte\./,
    )
    expect(screen.getByText(/Chaque Duel du jour terminé fait grandir ta série/)).toHaveTextContent(
      /gardés dans ton navigateur, et dans ton compte si tu en as un/,
    )
    expect(screen.getByText(/Si tu fermes le jeu, ta Survie t'attend/)).toHaveTextContent(/gardé au même endroit que ta série/)
  })

  it("glisse un indice sur l'Easter Egg, sans dire où il se cache", () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getByText(/caché dans deux duels ★/)).toBeInTheDocument()
  })

  it("ne compte que les Gestes construits à partir des fiches de l'ADEME", () => {
    render(<EcranEnSavoirPlus />)
    const ademe = GESTES_CALCULES.filter((g) => !g.horsAdeme)
    const reserves = ademe.filter((g) => g.seulementEnDuelThematique).length
    expect(screen.getByText(new RegExp(`${ademe.length} gestes \\(dont ${reserves}`))).toBeInTheDocument()
  })

  it("propose d'écrire, pas seulement GitHub, pour signaler une erreur", () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getByText(/Une erreur, une idée \?/)).toHaveTextContent(/contact@duelcarbone\.fr/)
  })

  it('invite à suivre le projet sur GitHub', () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getByRole('link', { name: 'Suivre le projet sur GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/Fafou59/duel-carbone',
    )
  })

  it("garde un bouton « Retour au jeu » toujours visible en bas de l'écran", () => {
    const { container } = render(<EcranEnSavoirPlus />)
    expect(screen.getByRole('link', { name: '← Retour au jeu' })).toHaveAttribute('href', '/')
    expect(container.querySelector('.lecture__suite')).toContainElement(screen.getByRole('link', { name: '← Retour au jeu' }))
  })

  it("cite l'ADEME avec la date de l'Instantané, lue dans les données (jamais écrite à la main)", () => {
    render(<EcranEnSavoirPlus />)
    const date = formaterDate(INSTANTANE.dateImport)
    expect(texteVu(screen.getByText(/Source : ADEME/))).toBe(`Source : ADEME, Impact CO2, données du ${date}.`)
  })

  it("renvoie vers Impact CO2 et vers ses conditions de réutilisation", () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getAllByRole('link', { name: /Impact CO2/ })[0]).toHaveAttribute('href', 'https://impactco2.fr')
    expect(screen.getByRole('link', { name: /mentions légales d'Impact CO2/i })).toHaveAttribute(
      'href',
      'https://impactco2.fr/mentions-legales',
    )
    expect(screen.getByText(/non commerciale et pédagogique/)).toBeInTheDocument()
  })

  it("mentionne la galerie des exemples d'Impact CO2, en texte seul et sans parler de partenariat", () => {
    const { container } = render(<EcranEnSavoirPlus />)
    // La vue filtrée sur les associations : la vue par défaut de la galerie ne montre pas Duel Carbone.
    expect(screen.getByRole('link', { name: "galerie des exemples d'Impact CO2" })).toHaveAttribute(
      'href',
      'https://impactco2.fr/doc/exemples?activity=Association&tool=all',
    )
    const mention = screen.getByText(/Duel Carbone figure dans la/)
    expect(mention).toHaveTextContent(/\(ADEME\), catégorie Associations/)
    expect(mention).toHaveTextContent(/Ce n'est pas un partenariat/)
    // Aucun logo de l'ADEME ni d'Impact CO2 : leur reproduction demande un accord écrit.
    expect(container.querySelectorAll('img')).toHaveLength(0)
  })

  it("explique la Survie : Paliers, Boss, reprise et record, d'après les règles", () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getByRole('heading', { name: 'La Survie' })).toBeInTheDocument()
    expect(screen.getByText(/La Survie enchaîne les duels/)).toHaveTextContent(/5 duels de plus en plus serrés, puis un boss, le 6e duel/)
    expect(screen.getByText(/Le boss est un duel ★/)).toHaveTextContent(
      /4 fois sur 10, de difficulté moyen ou difficile aux premiers paliers, difficile ou ultime ensuite/,
    )
    expect(screen.getByText(/ta Survie t'attend/)).toHaveTextContent(/ne compte ni pour ta série ni pour le rang du jour/)
  })

  it("définit le CO2e, comme la fenêtre de l'accueil", () => {
    render(<EcranEnSavoirPlus />)
    expect(texteVu(screen.getByRole('heading', { name: /^L'unité/ }))).toBe("L'unité : le CO2e")
    expect(texteVu(screen.getByRole('heading', { level: 4, name: /c'est quoi/ }))).toBe("Le CO2e, c'est quoi ?")
    expect(texteVu(screen.getByText(/1 kg de méthane réchauffe/))).toContain("autant qu'environ 30 kg de CO2 : il compte pour 30 kg CO2e.")
  })

  it('explique le calcul Geste = Équivalent × Quantité sur un exemple tiré du catalogue', () => {
    render(<EcranEnSavoirPlus />)
    const steak = gesteCalcule('steak-boeuf')
    expect(screen.getByRole('heading', { name: /geste = équivalent × quantité/ })).toBeInTheDocument()
    expect(texteVu(screen.getByText(new RegExp(`\\(${steak.sousTitre}\\) =`)))).toContain(`= ${formaterEmpreinte(steak.empreinte).replace(/\s/g, ' ')}`)
    expect(screen.getByRole('link', { name: /fiche ADEME du bœuf/i })).toHaveAttribute('href', steak.equivalent.url)
  })

  it("donne un exemple de durée d'utilisation retenue par l'ADEME, lue dans les données", () => {
    render(<EcranEnSavoirPlus />)
    const tele = gesteCalcule('television')
    expect(screen.getByText(new RegExp(`${tele.usage?.dureeAns} ans pour une télévision`))).toBeInTheDocument()
  })

  it('explique les Duels ★ : leur fréquence (lue dans les règles) et les gestes qui leur sont réservés', () => {
    render(<EcranEnSavoirPlus />)
    const paragraphe = screen.getByText(/Le Duel du jour contient un duel ★ 2 jours sur 3/)
    expect(paragraphe).toHaveTextContent(`jamais plus de ${REGLES.duelDuJour.joursMaxSansDuelThematique} jours de suite sans`)
    expect(paragraphe).toHaveTextContent('chacun revient à son tour')
    expect(paragraphe).toHaveTextContent(
      `À l'entraînement, c'est une partie sur deux, et jamais plus de ${REGLES.partiesMaxSansDuelThematique} parties de suite sans`,
    )
    // Les exemples de Gestes réservés en sont vraiment.
    expect(paragraphe).toHaveTextContent("comme l'eau du robinet ou les recherches sur le web")
    // Le décompte des Gestes réservés : voir « ne compte que les Gestes construits à partir des fiches de l’ADEME ».
    expect(screen.getByText(/réservés aux duels ★/)).toBeInTheDocument()
  })

  it("signale les usages numériques comptés sans la fabrication des appareils, et le périmètre des grands secteurs", () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getByText(/le streaming et la visio, ces réglages ne comptent pas la fabrication des appareils/)).toBeInTheDocument()
    expect(screen.getByText(/ne sont pas tous mesurés de la même façon/)).toBeInTheDocument()
  })

  it('renvoie vers le code source du jeu', () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getByRole('link', { name: /code source/i })).toHaveAttribute(
      'href',
      'https://github.com/Fafou59/duel-carbone',
    )
  })

  it('explique le Rang du jour et la part des réponses identiques, et leurs seuils lus dans les règles', () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getByText(/le rang du jour te dit où tu te situes/)).toHaveTextContent(/à partir de 4 joueurs/)
    expect(screen.getByText(/la part des réponses identiques à la tienne : « 72/)).toHaveTextContent(/à partir de 4 réponses/)
  })

  it('explique le Duel Carbone du jour', () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getByText(/le Duel du jour propose la même partie à tous les joueurs/)).toBeInTheDocument()
  })

  it("crédite le jeu d'icônes, comme le demande sa licence", () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getByRole('link', { name: /Fluent Emoji/ })).toHaveAttribute(
      'href',
      'https://github.com/microsoft/fluentui-emoji',
    )
    expect(screen.getByText(/Les icônes viennent de/)).toHaveTextContent(/de Microsoft, sous licence MIT/)
  })

  it("ouvre sur un sommaire qui mène à chaque partie, dans l'ordre de la page", () => {
    render(<EcranEnSavoirPlus />)
    const sommaire = screen.getByRole('navigation', { name: 'Sommaire' })
    const liens = within(sommaire).getAllByRole('link')
    const titres = screen.getAllByRole('heading', { level: 3 })
    expect(liens.map((l) => l.textContent)).toEqual(titres.map((t) => t.textContent))
    expect(liens.map((l) => l.getAttribute('href'))).toEqual(titres.map((t) => `#${t.id}`))
  })

  it("descend à la partie choisie sans changer l'adresse (l'ancre y désigne la page affichée)", () => {
    const defiler = vi.fn()
    Element.prototype.scrollIntoView = defiler
    render(<EcranEnSavoirPlus />)
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Sommaire' })).getByRole('link', { name: 'Suivre le projet' }))
    expect(window.location.hash).toBe('')
    expect(defiler).toHaveBeenCalledOnce()
    expect(screen.getByRole('heading', { name: 'Suivre le projet' })).toHaveFocus()
  })

  it("remonte au sommaire d'un bouton, à droite de « Retour au jeu »", () => {
    Element.prototype.scrollIntoView = vi.fn()
    render(<EcranEnSavoirPlus />)
    fireEvent.click(screen.getByRole('button', { name: 'Remonter au sommaire' }))
    expect(screen.getByText('Sommaire')).toHaveFocus()
  })

  it("explique comment installer le jeu et qu'il marche hors ligne, même après « Non merci »", () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getByRole('heading', { name: 'Jouer hors ligne : installer le jeu' })).toBeInTheDocument()
    expect(screen.getByText(/Il fonctionne aussi hors ligne/)).toBeInTheDocument()
  })

  it('précise que les chiffres valent pour la France (mix électrique français)', () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getByText(/mix électrique moyen\s+français/)).toBeInTheDocument()
  })

  it("suit l'ordre décidé : le jeu, puis ses chiffres, ce qu'il a coûté et le projet", () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.getAllByRole('heading', { level: 3 }).map(texteVu)).toEqual([
      'Pourquoi Duel Carbone ?',
      'Les règles du jeu',
      'La Survie',
      'Les conseils de fin de partie',
      'Le carnet des gestes',
      'Jouer à plusieurs : le mode animation',
      "D'où viennent les chiffres",
      "L'unité : le CO2e",
      'Le calcul : geste = équivalent × quantité',
      "Les objets : la durée d'utilisation retenue par l'ADEME",
      "Les réglages : ceux de l'ADEME, par défaut",
      'Le rappel du matin',
      'Le compte, pour retrouver ta progression',
      'Jouer hors ligne : installer le jeu',
      "L'empreinte de ce jeu",
      'Suivre le projet',
    ])
  })

  it("présente le Mode animation, avec ses limites lues dans les règles, et mène à l'écran de l'Animateur", () => {
    render(<EcranEnSavoirPlus />)
    const partie = screen.getByRole('region', { name: 'Jouer à plusieurs : le mode animation' })
    expect(partie).toHaveTextContent(/jusqu'à 100 participants la rejoignent avec leur téléphone/)
    expect(partie).toHaveTextContent(/Sans aucun téléphone, la séance sert aussi de discussion collective/)
    // Le classement est systématique, et les ex aequo partagent leur rang (issue 179).
    expect(partie).toHaveTextContent(/Chacun prend un pseudo, et à partir de 2 participants le classement s'affiche entre les duels/)
    expect(partie).toHaveTextContent(/après deux premiers, on est 3e/)
    expect(partie).toHaveTextContent(/avec toujours un duel ★/)
    expect(partie).toHaveTextContent(/ne compte ni pour ta série, ni pour ton record/)
    expect(within(partie).getByRole('link', { name: 'Animer une séance' })).toHaveAttribute('href', '/#animer')
    expect(within(partie).getByRole('link', { name: /Mentions légales et vie privée/ })).toHaveAttribute('href', '/mentions-legales')
  })

  it('ne parle plus de vie privée ni de mentions légales, mais renvoie vers leur page', () => {
    render(<EcranEnSavoirPlus />)
    expect(screen.queryByRole('heading', { name: 'Ta vie privée' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Éditeur et directeur de la publication/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ce que le jeu garde de toi, et les mentions légales →' })).toHaveAttribute(
      'href',
      '/mentions-legales',
    )
  })
})
