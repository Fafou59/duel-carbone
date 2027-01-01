import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DUELS_THEMATIQUES } from '../../donnees/duels-thematiques.ts'
import { CALIBRAGE, GESTES_CALCULES } from '../../donnees/index.ts'
import { moinsEmetteur, plusEmetteur } from '../../domaine/duel.ts'
import { hasardReproductible } from '../../domaine/hasard.ts'
import { lignesDeSurvie, reprendreSurvie, tirerDuelDeSurvie, type DuelDeSurvie, type TourDesBoss } from '../../domaine/survie.ts'
import type { EtatDuCompte } from '../../navigateur/compte.ts'
import { ContexteDuCompte } from '../../navigateur/invitation-compte.ts'
import type { ResultatPartage } from '../../navigateur/partager.ts'
import { FinSurvie } from './FinSurvie.tsx'

/** Les lignes d'une Survie terminée au Duel 8 (7 Duels gagnés, puis l'erreur), tirée avec le vrai tirage. */
function lignesDeTest() {
  const hasard = hasardReproductible(5)
  const duels: DuelDeSurvie[] = []
  let tour: TourDesBoss = {}
  for (let index = 0; index < 8; index++) {
    const tire = tirerDuelDeSurvie({
      index,
      precedents: duels,
      gestes: GESTES_CALCULES,
      thematiques: DUELS_THEMATIQUES,
      coefficients: CALIBRAGE.coefficients,
      tourDesBoss: tour,
      hasard,
    })
    duels.push(tire.duel)
    tour = tire.tourDesBoss
  }
  const choix = duels.map((d, i) => (i < 7 ? plusEmetteur(d).id : moinsEmetteur(d).id))
  const etat = reprendreSurvie(duels, choix)
  if (!etat) throw new Error('Survie de test illisible')
  return lignesDeSurvie(etat)
}

describe('La fin de la Survie : défier ses proches', () => {
  const afficher = (resultat: ResultatPartage) => {
    const onPartager = vi.fn(async () => resultat)
    render(<FinSurvie refTitre={() => {}} lignes={lignesDeTest()} ancienRecord={null} onRejouer={() => {}} onPartager={onPartager} />)
    fireEvent.click(screen.getByRole('button', { name: 'Défier mes proches' }))
    return onPartager
  }

  it("partage le texte de la Survie : les duels d'affilée et le lien ?ref=survie", async () => {
    const onPartager = afficher('copie')
    expect(onPartager).toHaveBeenCalledWith(expect.stringContaining("J'ai survécu 7 duels d'affilée 👑"))
    expect(onPartager).toHaveBeenCalledWith(expect.stringContaining('https://duelcarbone.fr/?ref=survie'))
    expect(await screen.findByText('✓ Score copié ! Colle-le dans un message pour défier tes proches.')).toBeInTheDocument()
  })

  it('montre le texte à copier si la copie automatique échoue', async () => {
    afficher('echec')
    expect(await screen.findByText("La copie automatique n'a pas fonctionné. Voici le texte à copier :")).toBeInTheDocument()
    expect(screen.getByText(/Sauras-tu faire mieux/)).toBeInTheDocument()
  })
})

describe("La fin de la Survie : ce qu'annonce un lecteur d'écran (#236)", () => {
  it('les duels gagnés, le message, le record, et la suite de la page', async () => {
    const { container } = render(<FinSurvie refTitre={() => {}} lignes={lignesDeTest()} ancienRecord={5} onRejouer={() => {}} />)
    const annonce = container.querySelector('.fin > .visuellement-cache[aria-live="polite"]')
    expect(annonce).toBeEmptyDOMElement()
    await waitFor(() =>
      expect(annonce).toHaveTextContent(
        /^7 duels d'affilée\. .+ Nouveau record ! L'ancien : 5 duels\. Plus bas : revoir le duel qui t'a eu, puis partager ton score\.$/,
      ),
    )
  })
})

describe("La fin de la Survie : le Duel qui t'a eu", () => {
  it("ne montre que l'équation, et garde la phrase pour les lecteurs d'écran", () => {
    const lignes = lignesDeTest()
    const rate = lignes[lignes.length - 1]
    const { container } = render(<FinSurvie refTitre={() => {}} lignes={lignes} ancienRecord={null} onRejouer={() => {}} />)
    const caseRatee = container.querySelector('.survie__fin-rate')!
    // À l'écran : le numéro et l'équation, sans phrase visible.
    expect(caseRatee.querySelector('.visuellement-cache')).toHaveTextContent(`${rate.plus.titre} émet`)
    expect(caseRatee).toHaveAccessibleName(expect.stringMatching(new RegExp(`Duel 8 *: ${rate.plus.titre} émet .*Revoir l'explication\\.$`)))
  })
})

describe('La fin de la Survie : garder son record avec un compte (ADR 0009)', () => {
  const SANS_COMPTE = { connecte: false, cleDeSite: null } as const
  const finir = (ancienRecord: number | null, etat: EtatDuCompte | null = SANS_COMPTE) =>
    render(
      <ContexteDuCompte.Provider value={etat}>
        <FinSurvie refTitre={() => {}} lignes={lignesDeTest()} ancienRecord={ancienRecord} onRejouer={() => {}} />
      </ContexteDuCompte.Provider>,
    )
  const invitation = () => screen.queryByRole('region', { name: 'Garde ton record' })

  it('à chaque record battu, tant que l’appareil n’a pas de compte', () => {
    finir(5).unmount()
    finir(6)
    expect(invitation()).toBeInTheDocument()
  })

  it("rien sans record battu, à la première Survie, avec le Compte fermé, connecté, ou après « Non merci »", () => {
    finir(7).unmount() // 7 duels : égaler n'est pas battre
    expect(invitation()).not.toBeInTheDocument()
    finir(null).unmount()
    expect(invitation()).not.toBeInTheDocument()
    finir(3, null).unmount()
    expect(invitation()).not.toBeInTheDocument()
    finir(3, { connecte: true, adresse: 'joueur@exemple.fr', cleDeSite: null }).unmount()
    expect(invitation()).not.toBeInTheDocument()
    finir(3)
    fireEvent.click(screen.getByRole('button', { name: 'Non merci' }))
    expect(invitation()).not.toBeInTheDocument()
    finir(4)
    expect(invitation()).not.toBeInTheDocument()
  })
})

describe('Fin de Survie : la carte des nouveaux Gestes du Carnet (issue 208)', () => {
  it('dit combien de gestes la Survie a fait découvrir, avant le Récapitulatif', () => {
    render(
      <FinSurvie
        refTitre={() => {}}
        lignes={lignesDeTest()}
        ancienRecord={null}
        onRejouer={() => {}}
        nouveauxGestes={{ gestes: ['pates'], carnet: { decouverts: 30, total: 132 } }}
      />,
    )
    expect(screen.getByRole('link', { name: /^1 nouveau geste dans ton carnet/ })).toHaveTextContent('Voir mon carnet (30/132)')
  })
})

