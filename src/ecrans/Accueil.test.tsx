import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { REPERES_CLIMAT } from '../donnees/index.ts'
import { formaterEmpreinte } from '../domaine/format.ts'
import { Accueil, type PropsAccueil } from './Accueil.tsx'

const actions = () => ({
  onJouerDuJour: vi.fn(),
  onPartieLibre: vi.fn(),
  onRevoir: vi.fn(),
  onTutoriel: vi.fn(),
  onPartager: vi.fn(async () => 'copie' as const),
})

const afficher = (props: Partial<PropsAccueil> = {}) => {
  const a = actions()
  render(<Accueil jour="2026-11-22" numero={12} situation="nouveau" serie={0} record={null} calendrierPret {...a} {...props} />)
  return a
}

const enTonnes = (kg: number) => formaterEmpreinte(kg, { co2e: false })

describe('Accueil : le nouveau joueur (la vitrine)', () => {
  it("présente le jeu : titre, accroche et repères climat lus dans l'Instantané", () => {
    afficher()
    expect(screen.getByRole('heading', { name: 'Lequel émet le plus ?' })).toBeInTheDocument()
    const accroche = screen.getByText(/Un Français émet en moyenne/)
    expect(accroche).toHaveTextContent(enTonnes(REPERES_CLIMAT.francais))
    expect(accroche).toHaveTextContent(`l'objectif pour 2050, c'est ${enTonnes(REPERES_CLIMAT.objectif2050)}`)
    expect(screen.getByText("10 duels par jour pour apprendre à connaître l'empreinte des gestes du quotidien.")).toBeInTheDocument()
  })

  it('met en avant le Duel du jour, puis « Comment ça marche ? » et la Partie libre', () => {
    const a = afficher()
    fireEvent.click(screen.getByRole('button', { name: 'Jouer le Duel du jour n° 12' }))
    fireEvent.click(screen.getByRole('button', { name: 'Comment ça marche ?' }))
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    expect(a.onJouerDuJour).toHaveBeenCalled()
    expect(a.onTutoriel).toHaveBeenCalled()
    expect(a.onPartieLibre).toHaveBeenCalled()
    expect(screen.getByText("Envie de t'entraîner avant le Duel du jour ?")).toBeInTheDocument()
  })

  it('propose de reprendre un Duel du jour commencé', () => {
    afficher({ situation: 'enCours' })
    expect(screen.getByRole('button', { name: 'Reprendre le Duel du jour n° 12' })).toBeInTheDocument()
  })

  it('attend le calendrier avant de lancer le Duel du jour', () => {
    afficher({ calendrierPret: false })
    expect(screen.getByRole('button', { name: 'Jouer le Duel du jour n° 12' })).toBeDisabled()
  })

  it('explique le CO2e dans une fenêtre, ouverte par la pastille « i »', () => {
    afficher()
    fireEvent.click(screen.getByRole('button', { name: "Qu'est-ce que le CO2e ?" }))
    const fenetre = screen.getByRole('dialog', { name: 'Définition du CO2e' })
    expect(within(fenetre).getByRole('heading', { name: "Le CO2e, c'est quoi ?" })).toBeInTheDocument()
    expect(within(fenetre).getByRole('heading', { name: 'Par exemple' })).toBeInTheDocument()
  })
})

describe("Accueil : le joueur qui a joué aujourd'hui (le tableau de bord)", () => {
  const resultat = { score: 7, bonnes: [true, true, true, false, true, true, false, true, false, true] }

  it('montre le score du jour, sa grille, la série et le temps avant le prochain Duel', () => {
    afficher({ situation: 'aujourdhui', resultat, serie: 4 })
    expect(screen.getByText('Ton Duel du jour')).toBeInTheDocument()
    expect(screen.getByLabelText('7 bonnes réponses sur 10')).toBeInTheDocument()
    expect(screen.getByText('🔥 4 jours')).toBeInTheDocument()
    expect(screen.getByText('avant le prochain duel')).toBeInTheDocument()
    expect(screen.getByText(/^dimanche 22 novembre/i)).toBeInTheDocument()
  })

  it("marque chaque case de la grille d'un ✓ ou d'un ✗ : le vert et le rouge seuls se confondent pour un daltonien", () => {
    afficher({ situation: 'aujourdhui', resultat, serie: 4 })
    expect(screen.getByLabelText('7 bonnes réponses sur 10')).toHaveTextContent('✓✓✓✗✓✓✗✓✗✓')
  })

  it('propose de défier ses proches, de revoir son Récapitulatif, puis met en avant la Partie libre', async () => {
    const a = afficher({ situation: 'aujourdhui', resultat, serie: 4 })
    fireEvent.click(screen.getByRole('button', { name: 'Défier mes proches' }))
    expect(a.onPartager).toHaveBeenCalledWith(expect.stringContaining('7/10'))
    expect(await screen.findByText(/Score copié/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Revoir mon récapitulatif' }))
    expect(a.onRevoir).toHaveBeenCalled()
    expect(screen.getByText("Envie de t'entraîner pour le duel de demain ?")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: "S'entraîner" })).toBeInTheDocument()
  })
})

describe("Accueil : le joueur qui a joué hier, pas encore aujourd'hui", () => {
  it("met la série en avant, avec le score d'hier et le temps qui reste pour jouer", () => {
    const a = afficher({ situation: 'hier', serie: 3, scoreHier: 8 })
    expect(screen.getByText(/Série de 3 jours\./).closest('p')).toHaveTextContent('Ne la casse pas !')
    expect(screen.getByText('8/10')).toBeInTheDocument()
    expect(screen.getByText('pour le jouer')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Jouer le Duel du jour n° 12' }))
    expect(a.onJouerDuJour).toHaveBeenCalled()
    // La Partie libre passe en retrait : un simple lien.
    fireEvent.click(screen.getByRole('button', { name: 'entraîne-toi' }))
    expect(a.onPartieLibre).toHaveBeenCalled()
  })
})

describe('Accueil : les Jokers de la Série', () => {
  const resultat = { score: 7, bonnes: Array<boolean>(10).fill(true) }

  it("n'en parle pas tant que le joueur n'en a aucun", () => {
    afficher({ situation: 'aujourdhui', resultat, serie: 4, jokers: 0 })
    expect(screen.queryByText(/Joker/)).not.toBeInTheDocument()
    afficher({ situation: 'hier', serie: 3 })
    expect(screen.queryByText(/Joker/)).not.toBeInTheDocument()
  })

  it('montre le nombre de Jokers à côté de la série, une fois le Duel du jour joué', () => {
    afficher({ situation: 'aujourdhui', resultat, serie: 12, jokers: 2 })
    expect(screen.getByText('🔥 12 jours').parentElement).toHaveTextContent('de série · 🃏 2 jokers')
  })

  it('et quand la série est en jeu (singulier compris)', () => {
    afficher({ situation: 'hier', serie: 7, jokers: 1 })
    expect(screen.getByText(/Série de 7 jours\./).closest('p')).toHaveTextContent('1 joker en réserve')
  })

  it('au retour après un jour manqué, avant de jouer : le Joker a protégé la série hier', () => {
    afficher({ situation: 'hier', serie: 10, jokers: 0, joursProteges: 1 })
    expect(screen.getByText('Ton joker a protégé ta série hier')).toBeInTheDocument()
    expect(screen.getByText(/Série de 10 jours\./)).toBeInTheDocument()
  })

  it('plusieurs jours manqués : « Tes 2 Jokers ont protégé ta Série »', () => {
    afficher({ situation: 'enCours', serie: 10, jokers: 1, joursProteges: 2 })
    expect(screen.getByText('Tes 2 jokers ont protégé ta série')).toBeInTheDocument()
  })

  it('ne le redit pas une fois le Duel du jour joué', () => {
    afficher({ situation: 'aujourdhui', resultat, serie: 11, jokers: 0, joursProteges: 0 })
    expect(screen.queryByText(/a protégé|ont protégé/)).not.toBeInTheDocument()
  })
})

describe("Accueil : l'entrée du Compte facultatif (ADR 0009)", () => {
  it("n'apparaît pas tant que le serveur n'a pas dit le Compte ouvert (fermé en production, ou hors ligne)", () => {
    afficher({ compte: null })
    expect(screen.queryByRole('link', { name: 'Retrouver ma progression' })).not.toBeInTheDocument()
  })

  it('ni quand aucun Code ne peut être demandé (pas de clé de Turnstile)', () => {
    afficher({ compte: { connecte: false, cleDeSite: null } })
    expect(screen.queryByRole('link', { name: 'Retrouver ma progression' })).not.toBeInTheDocument()
  })

  it('un simple lien vers #compte, pour le nouveau joueur comme pour celui qui revient', () => {
    afficher({ compte: { connecte: false, cleDeSite: 'cle' } })
    expect(screen.getByRole('link', { name: 'Retrouver ma progression' })).toHaveAttribute('href', '#compte')
    cleanup()
    afficher({ situation: 'hier', serie: 3, compte: { connecte: false, cleDeSite: 'cle' } })
    expect(screen.getByRole('link', { name: 'Retrouver ma progression' })).toHaveAttribute('href', '#compte')
  })

  it("« Mon compte » une fois l'appareil connecté", () => {
    afficher({ compte: { connecte: true, adresse: 'joueur@exemple.fr', cleDeSite: 'cle' } })
    expect(screen.getByRole('link', { name: 'Mon compte' })).toHaveAttribute('href', '#compte')
  })
})

describe('Accueil : la Survie', () => {
  const survie = (champs: Partial<{ enCours: boolean; record: number | null }> = {}) => ({
    enCours: false,
    record: null,
    onLancer: vi.fn(),
    ...champs,
  })

  it("avant le Duel du jour, au même rang que l'Entraînement : deux boutons côte à côte", () => {
    const s = survie({ record: 12 })
    afficher({ survie: s })
    const lancer = screen.getByRole('button', { name: 'Lancer une Survie' })
    expect(lancer).toHaveClass('bouton--secondaire')
    expect(screen.getByRole('button', { name: "S'entraîner" })).toHaveClass('bouton--secondaire')
    expect(screen.getByText("Ton record de Survie : 12 duels d'affilée")).toBeInTheDocument()
    fireEvent.click(lancer)
    expect(s.onLancer).toHaveBeenCalled()
  })

  it('propose de reprendre une Survie restée en cours', () => {
    afficher({ survie: survie({ enCours: true }) })
    expect(screen.getByRole('button', { name: 'Reprendre ma Survie' })).toBeInTheDocument()
  })

  it('en retrait sur le tableau de bord, tant que le Duel du jour reste à jouer', () => {
    const s = survie()
    afficher({ situation: 'hier', serie: 3, survie: s })
    fireEvent.click(screen.getByRole('button', { name: 'tente une Survie' }))
    expect(s.onLancer).toHaveBeenCalled()
  })

  it('mise en avant, dans sa couleur, une fois le Duel du jour joué', () => {
    afficher({ situation: 'aujourdhui', serie: 3, resultat: { score: 8, bonnes: [] }, survie: survie() })
    const lancer = screen.getByRole('button', { name: 'Lancer une Survie' })
    expect(lancer).toHaveClass('bouton--survie')
    expect(lancer).not.toHaveClass('bouton--secondaire')
    expect(screen.getByRole('button', { name: 'entraîne-toi' })).toBeInTheDocument()
  })
})

describe("Accueil : le Duel du jour se distingue de l'Entraînement", () => {
  const principe = 'Le même pour tout le monde, un seul essai. Envoie ton score à tes proches pour les défier.'

  it('le dit sous son bouton, pour un nouveau joueur', () => {
    afficher()
    expect(screen.getByText(principe)).toBeInTheDocument()
  })

  it("et pour un joueur qui revient sans l'avoir encore joué", () => {
    afficher({ situation: 'hier', serie: 3 })
    expect(screen.getByText(principe)).toBeInTheDocument()
  })

  it("plus besoin une fois qu'il est joué", () => {
    afficher({ situation: 'aujourdhui', serie: 3, resultat: { score: 8, bonnes: [] } })
    expect(screen.queryByText(principe)).not.toBeInTheDocument()
  })
})

describe('Accueil : la Séance à plusieurs', () => {
  it.each<[string, Partial<PropsAccueil>]>([
    ['un nouveau joueur', {}],
    ["un joueur qui revient sans avoir joué aujourd'hui", { situation: 'hier', serie: 3 }],
    ["un joueur qui a joué aujourd'hui", { situation: 'aujourdhui', serie: 3, resultat: { score: 8, bonnes: [] } }],
  ])('mène au choix entre animer et rejoindre, pour %s', (_, props) => {
    afficher(props)
    expect(screen.getByRole('link', { name: 'Séance à plusieurs' })).toHaveAttribute('href', '#seance')
    expect(screen.getByText('En simultané, idéalement entre amis, collègues ou en famille.')).toBeInTheDocument()
  })
})
