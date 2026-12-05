/**
 * PROTOTYPE (jetable) : glisser le doigt sur la fiche d'un Geste (deuxième tour, demande de Fabien) :
 * - vers la gauche : le Geste suivant ; vers la droite : le précédent (comme une galerie de photos ; Fabien avait
 *   d'abord demandé l'inverse, puis l'a corrigé au troisième tour) ;
 * - vers le haut ou vers le bas : la fiche se ferme.
 *
 * Inspiré de src/navigateur/glisser.ts (glisser vers le bas pour fermer une fenêtre) : la fiche suit le doigt, et ne
 * part qu'au-delà d'un seuil (ou d'un geste vif) ; sinon elle reprend sa place. Le sens du geste se décide dès les
 * premiers pixels. Vers le bas, il ne part que si la fiche est déjà tout en haut (sinon le doigt la fait défiler) ;
 * vers le haut, que si elle est déjà tout en bas.
 * À la souris (pour l'essayer sur ordinateur), on peut aussi tirer la fiche en gardant le bouton appuyé.
 */
import { useEffect, useRef, type RefObject } from 'react'
import { mouvementReduit } from '../../navigateur/mouvement.ts'

const SEUIL_PX = 80
const VITESSE = 0.6
const SEUIL_DIRECTION_PX = 10

/** Le sens du doigt qui mène au Geste précédent : la droite, comme dans une galerie de photos. */
const PRECEDENT_VERS_LA_GAUCHE = false

export type Actions = { precedent: (() => void) | null; suivant: (() => void) | null; fermer: () => void }

export function useGlisserFiche(fenetre: RefObject<HTMLElement | null>, actions: Actions) {
  const rappel = useRef(actions)
  useEffect(() => {
    rappel.current = actions
  })

  useEffect(() => {
    const el = fenetre.current
    if (!el) return
    let depart: { x: number; y: number; instant: number; haut: boolean; bas: boolean } | null = null
    let sens: 'x' | 'y' | null = null
    let dx = 0
    let dy = 0

    const placer = (x: number, y: number, anime: boolean) => {
      el.style.transition = anime && !mouvementReduit() ? 'translate 0.2s ease-out, opacity 0.2s ease-out' : 'none'
      el.style.translate = `${x}px ${y}px`
      el.style.opacity = String(1 - Math.min(0.5, Math.hypot(x, y) / 600))
    }
    const replacer = (anime: boolean) => placer(0, 0, anime)

    const debut = (x: number, y: number, instant: number, cible: EventTarget | null) => {
      // Un clic sur un bouton ou un lien reste un clic.
      if (cible instanceof Element && cible.closest('button, a, summary')) return
      depart = { x, y, instant, haut: el.scrollTop <= 0, bas: el.scrollTop + el.clientHeight >= el.scrollHeight - 1 }
      sens = null
      dx = dy = 0
    }

    /** Renvoie vrai si le geste est le nôtre (il faut alors empêcher le défilement). */
    const mouvement = (x: number, y: number): boolean => {
      if (!depart) return false
      dx = x - depart.x
      dy = y - depart.y
      if (!sens) {
        if (Math.abs(dx) < SEUIL_DIRECTION_PX && Math.abs(dy) < SEUIL_DIRECTION_PX) return false
        sens = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
        // Vers le bas sans être en haut, ou vers le haut sans être en bas : c'est un défilement de la fiche.
        if (sens === 'y' && ((dy > 0 && !depart.haut) || (dy < 0 && !depart.bas))) {
          depart = null
          return false
        }
      }
      if (sens === 'x') placer(dx, 0, false)
      else placer(0, dy, false)
      return true
    }

    const fin = (instant: number) => {
      if (!depart || !sens) {
        depart = null
        return
      }
      const ecart = sens === 'x' ? dx : dy
      const vif = Math.abs(ecart) / Math.max(1, instant - depart.instant) >= VITESSE && Math.abs(ecart) > 30
      const loin = Math.abs(ecart) >= SEUIL_PX || vif
      depart = null
      const { precedent, suivant, fermer } = rappel.current
      if (loin && sens === 'y') {
        replacer(false)
        fermer()
        return
      }
      const versLaGauche = ecart < 0
      const aller = versLaGauche === PRECEDENT_VERS_LA_GAUCHE ? precedent : suivant
      if (loin && sens === 'x' && aller) {
        // La nouvelle fiche arrive du côté opposé au doigt.
        aller()
        placer(versLaGauche ? 120 : -120, 0, false)
        requestAnimationFrame(() => requestAnimationFrame(() => replacer(true)))
        return
      }
      replacer(true)
    }

    const toucheDebut = (e: TouchEvent) => {
      if (e.touches.length === 1) debut(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp, e.target)
      else depart = null
    }
    const toucheMouvement = (e: TouchEvent) => {
      if (mouvement(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault()
    }
    const toucheFin = (e: TouchEvent) => fin(e.timeStamp)
    const annuler = () => {
      if (sens) replacer(true)
      depart = null
    }
    const sourisBas = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button === 0) debut(e.clientX, e.clientY, e.timeStamp, e.target)
    }
    const sourisBouge = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && depart) mouvement(e.clientX, e.clientY)
    }
    const sourisHaut = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') fin(e.timeStamp)
    }
    const fermee = () => replacer(false)

    el.addEventListener('touchstart', toucheDebut, { passive: true })
    el.addEventListener('touchmove', toucheMouvement, { passive: false })
    el.addEventListener('touchend', toucheFin)
    el.addEventListener('touchcancel', annuler)
    el.addEventListener('pointerdown', sourisBas)
    window.addEventListener('pointermove', sourisBouge)
    window.addEventListener('pointerup', sourisHaut)
    el.addEventListener('close', fermee)
    return () => {
      el.removeEventListener('touchstart', toucheDebut)
      el.removeEventListener('touchmove', toucheMouvement)
      el.removeEventListener('touchend', toucheFin)
      el.removeEventListener('touchcancel', annuler)
      el.removeEventListener('pointerdown', sourisBas)
      window.removeEventListener('pointermove', sourisBouge)
      window.removeEventListener('pointerup', sourisHaut)
      el.removeEventListener('close', fermee)
    }
  }, [fenetre])
}
