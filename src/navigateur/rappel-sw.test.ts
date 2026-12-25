import { describe, expect, it, vi } from 'vitest'
import code from '../../public/rappel-sw.js?raw'

/**
 * Le Rappel du matin, côté service worker (public/rappel-sw.js, issue 233) : la notification s'affiche, et la toucher
 * ouvre la bonne adresse. Le fichier est exécuté tel quel, avec un faux service worker à la place de « self ».
 */
const SITE = 'https://duelcarbone.fr'
const MESSAGE = { titre: 'Titre du Rappel', texte: 'Texte du Rappel', adresse: '/?ref=notification' }

type Fenetre = { url: string; focus: () => Promise<void>; navigate?: (adresse: string) => Promise<void> }
type Options = { body: string; data: { adresse: string } }

/** Lance le fichier, avec ces fenêtres déjà ouvertes dans le navigateur. */
function lancer(fenetres: Fenetre[] = []) {
  const ecouteurs = new Map<string, (evenement: unknown) => void>()
  const showNotification = vi.fn(async (_titre: string, _options: Options) => {})
  const openWindow = vi.fn(async (_adresse: string) => {})
  const self = {
    addEventListener: (type: string, ecouteur: (evenement: unknown) => void) => ecouteurs.set(type, ecouteur),
    registration: { showNotification },
    clients: { matchAll: async () => fenetres, openWindow },
    location: { origin: SITE },
  }
  new Function('self', code)(self)

  /** Envoie un événement, et attend ce que le service worker a demandé au navigateur d'attendre (waitUntil). */
  const envoyer = async (type: string, contenu: object) => {
    const attentes: Promise<unknown>[] = []
    ecouteurs.get(type)?.({ ...contenu, waitUntil: (attente: Promise<unknown>) => attentes.push(attente) })
    // Sans waitUntil, le navigateur peut arrêter le service worker avant la fin.
    expect(attentes, `« ${type} » fait attendre le navigateur`).toHaveLength(1)
    await attentes[0]
  }
  const close = vi.fn()
  return {
    showNotification,
    openWindow,
    close,
    recevoir: (json: () => unknown) => envoyer('push', { data: { json } }),
    toucher: (adresse: string) => envoyer('notificationclick', { notification: { close, data: { adresse } } }),
  }
}

const fenetre = (url: string) => ({ url, focus: vi.fn(async () => {}), navigate: vi.fn(async (_adresse: string) => {}) })

describe('Le Rappel du matin, côté service worker', () => {
  it('affiche la notification reçue, et la toucher ouvre son adresse', async () => {
    const sw = lancer()
    await sw.recevoir(() => MESSAGE)
    expect(sw.showNotification).toHaveBeenCalledOnce()
    const [titre, options] = sw.showNotification.mock.calls[0]
    expect(titre).toBe(MESSAGE.titre)
    expect(options.body).toBe(MESSAGE.texte)

    // Le navigateur rend au toucher les données posées à l'affichage : l'adresse doit survivre à l'aller-retour.
    await sw.toucher(options.data.adresse)
    expect(sw.close).toHaveBeenCalledOnce()
    expect(sw.openWindow).toHaveBeenCalledExactlyOnceWith(`${SITE}/?ref=notification`)
  })

  it("affiche quand même une notification si le message est illisible, et la toucher ouvre l'accueil", async () => {
    const sw = lancer()
    await sw.recevoir(() => {
      throw new SyntaxError('illisible')
    })
    expect(sw.showNotification).toHaveBeenCalledOnce()
    const [titre, options] = sw.showNotification.mock.calls[0]
    expect(titre).toBeTruthy()
    expect(options.body).toBeTruthy()
    await sw.toucher(options.data.adresse)
    expect(sw.openWindow).toHaveBeenCalledExactlyOnceWith(`${SITE}/?ref=notification`)
  })

  it("ramène au premier plan le jeu déjà ouvert, à la bonne adresse, sans ouvrir d'autre fenêtre", async () => {
    const autreSite = fenetre('https://exemple.fr/')
    const jeu = fenetre(`${SITE}/en-savoir-plus`)
    const sw = lancer([autreSite, jeu])
    await sw.toucher(MESSAGE.adresse)
    expect(jeu.focus).toHaveBeenCalledOnce()
    expect(jeu.navigate).toHaveBeenCalledExactlyOnceWith(`${SITE}/?ref=notification`)
    expect(autreSite.focus).not.toHaveBeenCalled()
    expect(sw.openWindow).not.toHaveBeenCalled()
  })
})
