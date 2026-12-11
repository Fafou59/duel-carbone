import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { EtatDuCompte, ServeurDuCompte } from '../../navigateur/compte.ts'
import type { Verification } from '../../navigateur/turnstile.ts'
import { EcranCompte } from './EcranCompte.tsx'

/** Un faux serveur du Compte : non connecté, avec une clé de site, et qui accepte tout par défaut. */
function fauxServeur(reglages: Partial<ServeurDuCompte> = {}, etat: EtatDuCompte | null = { connecte: false, cleDeSite: 'cle' }): ServeurDuCompte {
  return {
    etat: vi.fn(async () => etat),
    demanderUnCode: vi.fn(async () => 'envoye' as const),
    seConnecter: vi.fn(async (adresse: string) => ({ nouveau: true, adresse })),
    seDeconnecter: vi.fn(async () => true),
    deconnecterLesAutres: vi.fn(async () => 2),
    ...reglages,
  }
}

/** Une fausse vérification anti-robots : un jeton tout de suite, et de quoi voir qu'on en redemande un. */
function fausseVerification() {
  const recommencer = vi.fn()
  const retirer = vi.fn()
  const verification: Verification = vi.fn(async (_conteneur, _cle, surJeton) => {
    surJeton('jeton-turnstile')
    return { recommencer, retirer }
  })
  return { verification, recommencer, retirer }
}

async function afficher(serveur = fauxServeur(), verification = fausseVerification().verification, mesurer = vi.fn()) {
  const onEtat = vi.fn()
  render(<EcranCompte serveur={serveur} verification={verification} onEtat={onEtat} mesurer={mesurer} />)
  await screen.findByRole('heading', { level: 2 })
  // Le serveur a répondu, puis Turnstile s'est affiché : on laisse passer ces deux étapes.
  await act(async () => {})
  await act(async () => {})
  return { onEtat }
}

/** Tape un texte dans le champ, puis envoie son formulaire (comme la touche Entrée). */
async function taper(champ: HTMLElement, texte: string) {
  fireEvent.change(champ, { target: { value: texte } })
  await act(async () => {
    fireEvent.submit(champ.closest('form')!)
  })
}

const cliquer = async (bouton: HTMLElement) =>
  act(async () => {
    fireEvent.click(bouton)
  })

describe('« Retrouver ma progression »', () => {
  it('se connecte en deux temps, au clavier : l’adresse, puis le Code', async () => {
    const serveur = fauxServeur()
    const { verification } = fausseVerification()
    const { onEtat } = await afficher(serveur, verification)
    expect(screen.getByRole('heading', { name: 'Retrouver ma progression' })).toHaveFocus()
    // La phrase d'information, le lien vers les Mentions légales, la ligne pour les moins de 15 ans.
    expect(screen.getByText(/Ton adresse sert seulement à t’envoyer tes codes/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mentions légales' })).toHaveAttribute('href', '#mentions-legales')
    expect(screen.getByText('Tu as moins de 15 ans ? Parles-en d’abord à un parent.')).toBeInTheDocument()
    await waitFor(() => expect(verification).toHaveBeenCalledWith(expect.any(HTMLElement), 'cle', expect.any(Function), expect.any(Function)))

    await taper(screen.getByLabelText('Ton adresse e-mail'), ' Joueur@Exemple.fr')
    expect(serveur.demanderUnCode).toHaveBeenCalledWith('joueur@exemple.fr', 'jeton-turnstile')
    expect(await screen.findByText(/un code vient d’y partir/)).toHaveTextContent('Si l’adresse joueur@exemple.fr est juste')
    const champ = screen.getByLabelText('Le code reçu par e-mail')
    expect(champ).toHaveFocus()
    expect(champ).toHaveAttribute('autocomplete', 'one-time-code')

    await taper(champ, '123 456')
    expect(serveur.seConnecter).toHaveBeenCalledWith('joueur@exemple.fr', '123456')
    expect(await screen.findByRole('heading', { name: 'Mon compte' })).toBeInTheDocument()
    expect(screen.getByText('C’est fait : ton compte est créé.')).toBeInTheDocument()
    expect(onEtat).toHaveBeenCalledWith({ connecte: true, adresse: 'joueur@exemple.fr', cleDeSite: 'cle' })
  })

  it('redemande un jeton à Turnstile après chaque demande (il ne sert qu’une fois)', async () => {
    const { verification, recommencer } = fausseVerification()
    const serveur = fauxServeur({ demanderUnCode: vi.fn(async () => 'verification' as const) })
    await afficher(serveur, verification)
    await taper(screen.getByLabelText('Ton adresse e-mail'), 'joueur@exemple.fr')
    expect(await screen.findByRole('alert')).toHaveTextContent('La vérification anti-robots n’a pas abouti. Réessaie.')
    expect(recommencer).toHaveBeenCalled()
  })

  it('dit le plafond du jour, et qu’on peut jouer sans compte', async () => {
    await afficher(fauxServeur({ demanderUnCode: vi.fn(async () => 'plafond' as const) }))
    await taper(screen.getByLabelText('Ton adresse e-mail'), 'joueur@exemple.fr')
    expect(await screen.findByRole('alert')).toHaveTextContent('Trop de demandes aujourd’hui, réessaie demain ; tu peux continuer à jouer sans compte.')
  })

  it('refuse une adresse incomplète sans rien demander au serveur', async () => {
    const serveur = fauxServeur()
    await afficher(serveur)
    await taper(screen.getByLabelText('Ton adresse e-mail'), 'joueur@exemple')
    expect(await screen.findByRole('alert')).toHaveTextContent('Cette adresse e-mail semble incomplète.')
    expect(serveur.demanderUnCode).not.toHaveBeenCalled()
  })

  it('le bouton reste gris tant que la vérification anti-robots tourne, sans message d’erreur', async () => {
    let donnerLeJeton!: (jeton: string | null) => void
    const verification: Verification = vi.fn(async (_conteneur, _cle, surJeton) => {
      donnerLeJeton = surJeton
      return { recommencer: vi.fn(), retirer: vi.fn() }
    })
    const serveur = fauxServeur()
    await afficher(serveur, verification)
    const bouton = screen.getByRole('button', { name: 'Recevoir un code' })
    expect(bouton).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText(/Vérification anti-robots en cours/)).toBeInTheDocument()
    await taper(screen.getByLabelText('Ton adresse e-mail'), 'joueur@exemple.fr')
    expect(serveur.demanderUnCode).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()

    act(() => donnerLeJeton('jeton-turnstile'))
    expect(bouton).toHaveAttribute('aria-disabled', 'false')
    expect(screen.queryByText(/Vérification anti-robots en cours/)).not.toBeInTheDocument()
    act(() => donnerLeJeton(null)) // le jeton a expiré (5 minutes) : on attend le suivant
    expect(bouton).toHaveAttribute('aria-disabled', 'true')
  })

  it('quand Cloudflare demande de cocher sa case, le dit au lieu de faire attendre', async () => {
    let demanderLaCase!: (aCocher: boolean) => void
    const verification: Verification = vi.fn(async (_conteneur, _cle, _surJeton, surCase) => {
      demanderLaCase = surCase
      return { recommencer: vi.fn(), retirer: vi.fn() }
    })
    await afficher(fauxServeur(), verification)
    act(() => demanderLaCase(true))
    expect(screen.getByText(/Coche la case ci-dessus/)).toBeInTheDocument()
    expect(screen.queryByText(/Vérification anti-robots en cours/)).not.toBeInTheDocument()
    act(() => demanderLaCase(false))
    expect(screen.getByText(/Vérification anti-robots en cours/)).toBeInTheDocument()
  })

  it('une adresse mal tapée ne perd pas la vérification : corrigée, elle part aussitôt', async () => {
    const serveur = fauxServeur()
    await afficher(serveur)
    await taper(screen.getByLabelText('Ton adresse e-mail'), 'joueur@exemple')
    expect(screen.getByRole('button', { name: 'Recevoir un code' })).toHaveAttribute('aria-disabled', 'false')
    await taper(screen.getByLabelText('Ton adresse e-mail'), 'joueur@exemple.fr')
    expect(serveur.demanderUnCode).toHaveBeenCalledWith('joueur@exemple.fr', 'jeton-turnstile')
  })

  it('sur un aperçu, dit pourquoi l’e-mail n’est pas parti', async () => {
    await afficher(fauxServeur({ demanderUnCode: vi.fn(async () => ({ envoiRefuse: '403, permissions_denied' })) }))
    await taper(screen.getByLabelText('Ton adresse e-mail'), 'joueur@exemple.fr')
    expect(await screen.findByRole('alert')).toHaveTextContent('L’e-mail n’est pas parti. Raison : 403, permissions_denied.')
  })

  it('dit quand Turnstile ne se charge pas', async () => {
    await afficher(fauxServeur(), vi.fn(async () => null))
    expect(await screen.findByText(/La vérification anti-robots ne s’est pas chargée/)).toBeInTheDocument()
  })

  it('un Code refusé : le dit, et permet de revenir à l’adresse', async () => {
    const serveur = fauxServeur({ seConnecter: vi.fn(async () => 'refuse' as const) })
    await afficher(serveur)
    await taper(screen.getByLabelText('Ton adresse e-mail'), 'joueur@exemple.fr')
    await taper(await screen.findByLabelText('Le code reçu par e-mail'), '000000')
    expect(await screen.findByRole('alert')).toHaveTextContent('Ce code n’est pas le bon, ou il a expiré.')
    await cliquer(screen.getByRole('button', { name: 'Changer d’adresse ou redemander un code' }))
    expect(screen.getByLabelText('Ton adresse e-mail')).toHaveFocus()
    expect(screen.getByLabelText('Ton adresse e-mail')).toHaveValue('joueur@exemple.fr')
  })

  it('un Code mal recopié n’est pas envoyé', async () => {
    const serveur = fauxServeur()
    await afficher(serveur)
    await taper(screen.getByLabelText('Ton adresse e-mail'), 'joueur@exemple.fr')
    await taper(await screen.findByLabelText('Le code reçu par e-mail'), '1234')
    expect(await screen.findByRole('alert')).toHaveTextContent('Le code a 6 chiffres.')
    expect(serveur.seConnecter).not.toHaveBeenCalled()
  })

  it('Compte fermé ou serveur injoignable : le dit, sans formulaire', async () => {
    await afficher(fauxServeur({}, null))
    expect(await screen.findByText(/Le compte n’est pas disponible pour le moment/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Ton adresse e-mail')).not.toBeInTheDocument()
  })

  it('connecté : se déconnecter, ou déconnecter les autres appareils', async () => {
    const serveur = fauxServeur({}, { connecte: true, adresse: 'joueur@exemple.fr', cleDeSite: 'cle' })
    const { onEtat } = await afficher(serveur)
    expect(await screen.findByText(/Cet appareil est connecté au compte/)).toHaveTextContent('joueur@exemple.fr')
    await cliquer(screen.getByRole('button', { name: 'Déconnecter mes autres appareils' }))
    expect(await screen.findByText('C’est fait : 2 autres appareils déconnectés.')).toBeInTheDocument()
    await cliquer(screen.getByRole('button', { name: 'Me déconnecter' }))
    expect(await screen.findByRole('heading', { name: 'Retrouver ma progression' })).toBeInTheDocument()
    expect(onEtat).toHaveBeenLastCalledWith({ connecte: false, cleDeSite: 'cle' })
  })
})

describe('La mesure d’audience du Compte', () => {
  it('compte l’ouverture du formulaire, le Code demandé, puis le Compte créé', async () => {
    const mesurer = vi.fn()
    await afficher(fauxServeur(), undefined, mesurer)
    expect(mesurer.mock.calls).toEqual([['compte/formulaire']])
    await taper(screen.getByLabelText('Ton adresse e-mail'), 'joueur@exemple.fr')
    await taper(screen.getByLabelText('Le code reçu par e-mail'), '123456')
    await screen.findByRole('heading', { name: 'Mon compte' })
    expect(mesurer.mock.calls).toEqual([['compte/formulaire'], ['compte/code-demande'], ['compte/cree']])
  })

  it('distingue la Connexion à un Compte qui existait déjà', async () => {
    const mesurer = vi.fn()
    const serveur = fauxServeur({ seConnecter: vi.fn(async (adresse: string) => ({ nouveau: false, adresse })) })
    await afficher(serveur, undefined, mesurer)
    await taper(screen.getByLabelText('Ton adresse e-mail'), 'joueur@exemple.fr')
    await taper(screen.getByLabelText('Le code reçu par e-mail'), '123456')
    await screen.findByRole('heading', { name: 'Mon compte' })
    expect(mesurer.mock.calls).toEqual([['compte/formulaire'], ['compte/code-demande'], ['compte/connecte']])
  })

  it('compte le plafond du jour, et pas de Code demandé', async () => {
    const mesurer = vi.fn()
    await afficher(fauxServeur({ demanderUnCode: vi.fn(async () => 'plafond' as const) }), undefined, mesurer)
    await taper(screen.getByLabelText('Ton adresse e-mail'), 'joueur@exemple.fr')
    await screen.findByRole('alert')
    expect(mesurer.mock.calls).toEqual([['compte/formulaire'], ['compte/plafond']])
  })

  it('compte la Déconnexion, mais pas l’ouverture de la page d’un appareil déjà connecté', async () => {
    const mesurer = vi.fn()
    await afficher(fauxServeur({}, { connecte: true, adresse: 'joueur@exemple.fr', cleDeSite: 'cle' }), undefined, mesurer)
    expect(mesurer).not.toHaveBeenCalled()
    await cliquer(await screen.findByRole('button', { name: 'Me déconnecter' }))
    expect(mesurer.mock.calls).toEqual([['compte/deconnecte']])
  })

  it('ne compte rien quand le Compte est fermé', async () => {
    const mesurer = vi.fn()
    await afficher(fauxServeur({}, null), undefined, mesurer)
    expect(mesurer).not.toHaveBeenCalled()
  })
})
