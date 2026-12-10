/**
 * Garder l'écran allumé (Screen Wake Lock) : pendant une Séance, l'écran de l'Animateur reste souvent plusieurs minutes
 * sans qu'on le touche, et un téléphone posé sur la table se mettrait en veille en plein débat.
 *
 * Le navigateur lâche ce verrou dès que l'onglet passe à l'arrière-plan : on le redemande au retour. Il peut aussi le
 * refuser (batterie faible, navigateur trop ancien) : sans effet ni message, l'écran se met en veille comme d'habitude,
 * et on réessaie au prochain appui.
 */
type Verrou = { readonly released: boolean; release: () => Promise<void> }

export type Environnement = {
  demander?: () => Promise<Verrou>
  page: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>
}

/** Garde l'écran allumé jusqu'à l'appel de la fonction rendue. */
export function garderLEcranAllume({ demander, page }: Environnement = environnementReel()): () => void {
  if (!demander) return () => {}
  let verrou: Verrou | null = null
  let enCours = false
  let fini = false

  const allumer = async () => {
    if (fini || enCours || page.visibilityState !== 'visible' || (verrou && !verrou.released)) return
    enCours = true
    try {
      const obtenu = await demander()
      // L'écran a été quitté pendant la demande : on rend le verrou aussitôt.
      if (fini) rendre(obtenu)
      else verrou = obtenu
    } catch {
      // Refusé : tant pis, rien à dire à l'Animateur.
    } finally {
      enCours = false
    }
  }
  const surEvenement = () => void allumer()

  page.addEventListener('visibilitychange', surEvenement)
  page.addEventListener('click', surEvenement)
  void allumer()

  return () => {
    fini = true
    page.removeEventListener('visibilitychange', surEvenement)
    page.removeEventListener('click', surEvenement)
    if (verrou) rendre(verrou)
  }
}

const rendre = (verrou: Verrou) => void verrou.release().catch(() => {})

function environnementReel(): Environnement {
  return {
    demander: 'wakeLock' in navigator ? () => navigator.wakeLock.request('screen') : undefined,
    page: document,
  }
}
