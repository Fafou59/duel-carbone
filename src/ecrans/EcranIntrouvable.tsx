import { useEffect, useRef } from 'react'
import { ADRESSES } from '../navigateur/adresse.ts'
import { laPageEtaitDejaLa } from '../navigateur/lecture-en-cours.ts'
import './EcranIntrouvable.css'

/**
 * La page « introuvable » : une adresse que le jeu ne connaît pas (mal tapée, ou une page qui n'existe plus). Le
 * serveur l'envoie avec le code 404, et les moteurs de recherche ne la gardent pas (src/referencement.ts). Elle remet
 * seulement sur le bon chemin.
 */
export function EcranIntrouvable() {
  const titre = useRef<HTMLHeadingElement>(null)

  // À l'ouverture de la page, le lecteur d'écran (et le clavier) partent de son titre, sauf si le texte était déjà affiché
  // avant le jeu (#240).
  useEffect(() => {
    if (!laPageEtaitDejaLa()) titre.current?.focus()
  }, [])

  return (
    <article className="introuvable" aria-labelledby="introuvable-titre">
      <h2 id="introuvable-titre" ref={titre} tabIndex={-1}>
        Cette page n'existe pas
      </h2>
      <p>L'adresse est peut-être mal tapée, ou la page a changé de place.</p>
      <p className="introuvable__liens">
        <a className="bouton" href={ADRESSES.jeu}>
          Aller au Duel du jour
        </a>
        <a href={ADRESSES.enSavoirPlus}>En savoir plus sur le jeu</a>
      </p>
    </article>
  )
}
