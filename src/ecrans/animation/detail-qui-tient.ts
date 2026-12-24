import { useEffect, type RefObject } from 'react'

/** Le texte ne descend pas sous 60 % de sa taille : au-delà, mieux vaut défiler que projeter un texte illisible. */
const REDUCTION_MINIMALE = 60
const PAS = 2

/**
 * Le détail des émissions, projeté, tient à l'écran sans défiler. La feuille de style calcule la taille du texte d'après
 * le nombre d'étapes du tableau (ModeAnimation.css), mais elle ne peut pas savoir combien de lignes prendront les titres
 * et les étapes : cela dépend du Duel et de la police de l'ordinateur. On mesure donc la fenêtre ouverte, et on
 * resserre le texte petit à petit, seulement si elle déborde. Tout se fait avant l'affichage : rien ne bouge à l'écran.
 */
export function ajusterLeDetail(fenetre: HTMLDialogElement): void {
  fenetre.style.removeProperty('--reduction')
  for (let r = 100 - PAS; r >= REDUCTION_MINIMALE && fenetre.scrollHeight > fenetre.clientHeight; r -= PAS) {
    fenetre.style.setProperty('--reduction', String(r / 100))
  }
}

export function ouvrirLeDetail(fenetre: HTMLDialogElement | null): void {
  if (!fenetre) return
  fenetre.showModal()
  ajusterLeDetail(fenetre)
}

/** La fenêtre du navigateur change de taille (plein écran) pendant que le détail est ouvert : on mesure à nouveau. */
export function useDetailQuiTient(fenetre: RefObject<HTMLDialogElement | null>): void {
  useEffect(() => {
    const surTaille = () => {
      if (fenetre.current?.open) ajusterLeDetail(fenetre.current)
    }
    window.addEventListener('resize', surTaille)
    return () => window.removeEventListener('resize', surTaille)
  }, [fenetre])
}
