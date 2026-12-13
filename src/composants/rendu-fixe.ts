import { createContext } from 'react'

/**
 * Vrai pendant la fabrication des pages fixes (src/pages-fixes) : le texte d'une page est alors écrit une fois pour
 * toutes dans un fichier HTML, au moment du build, sur une machine qui n'est l'appareil de personne.
 */
export const ContexteDuRenduFixe = createContext(false)
