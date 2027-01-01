import { direCo2 } from './dire-co2.tsx'
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { ADRESSES } from '../navigateur/adresse.ts'
import { laPageEtaitDejaLa } from '../navigateur/lecture-en-cours.ts'
import { mouvementReduit } from '../navigateur/mouvement.ts'
import './PageDeLecture.css'

/** Une partie d'une page de lecture : son identifiant (pour le sommaire), son titre et son texte. */
export type PartieDeLecture = { id: string; titre: string; contenu: ReactNode }

type Props = {
  /** Le titre de la page (le seul titre de niveau 2). */
  titre: string
  /** La phrase sous le titre, qui dit ce que la page contient. */
  chapo: ReactNode
  /** Les parties, dans l'ordre : le sommaire est construit à partir de cette liste, il suit toujours la page. */
  parties: PartieDeLecture[]
  /** Ce qui suit la dernière partie (un renvoi vers l'autre page). */
  children?: ReactNode
  /**
   * Le bouton collé en bas de l'écran : « ← Retour au jeu » par défaut. Une Page de présentation, lue par quelqu'un
   * qui arrive d'un moteur de recherche et n'a jamais joué, y met plutôt ce qu'elle propose de faire.
   */
  action?: { adresse: string; libelle: string }
}

const RETOUR_AU_JEU = { adresse: ADRESSES.jeu, libelle: '← Retour au jeu' }

/** Descend jusqu'à un élément de la page, et y place le clavier et le lecteur d'écran. */
function allerA(element: HTMLElement | null) {
  if (!element) return
  element.focus({ preventScroll: true })
  element.scrollIntoView({ behavior: mouvementReduit() ? 'auto' : 'smooth', block: 'start' })
}

/**
 * Une page à lire, hors du jeu : En savoir plus, Mentions légales et vie privée, et les Pages de présentation
 * (/classe, /groupe). Toutes se présentent de la même façon (titre, chapo, sommaire, parties, un bouton collé en bas,
 * bouton ↑) : ce composant le fait une seule fois, et chaque page ne fournit que ses textes.
 */
export function PageDeLecture({ titre, chapo, parties, children, action = RETOUR_AU_JEU }: Props) {
  const titreDeLaPage = useRef<HTMLHeadingElement>(null)
  const sommaire = useRef<HTMLElement>(null)
  const titreDuSommaire = useRef<HTMLParagraphElement>(null)
  // Le bouton « ↑ » n'apparaît qu'une fois le sommaire sorti de l'écran (toujours, sans IntersectionObserver).
  const [sommaireVisible, setSommaireVisible] = useState(true)

  // À l'ouverture de la page, le lecteur d'écran (et le clavier) partent de son titre. Sauf si son texte était déjà
  // affiché avant le jeu : la lecture a pu commencer, on n'y touche pas (#240).
  useEffect(() => {
    if (!laPageEtaitDejaLa()) titreDeLaPage.current?.focus()
  }, [])

  useEffect(() => {
    const element = sommaire.current
    if (!element || typeof IntersectionObserver === 'undefined') {
      setSommaireVisible(false)
      return
    }
    const observateur = new IntersectionObserver(([entree]) => setSommaireVisible(entree.isIntersecting))
    observateur.observe(element)
    return () => observateur.disconnect()
  }, [])

  // Le bouton du bas mène-t-il plus loin (une Page de présentation), ou ramène-t-il au jeu ?
  const enAvant = action !== RETOUR_AU_JEU
  const boutonHaut = !sommaireVisible && (
    <button
      type="button"
      className="bouton bouton--secondaire lecture__haut"
      aria-label="Remonter au sommaire"
      onClick={() => allerA(titreDuSommaire.current)}
    >
      <span aria-hidden="true">↑</span>
    </button>
  )

  // Les liens du sommaire font défiler la page sans toucher à l'adresse (pas d'entrée de plus dans l'historique), et
  // placent le clavier sur la partie. Sans JavaScript (la page fixe, src/pages-fixes), ce sont des ancres ordinaires.
  const versPartie = (id: string) => (evenement: MouseEvent<HTMLAnchorElement>) => {
    evenement.preventDefault()
    allerA(document.getElementById(`lecture-${id}`))
  }

  return (
    <article className="lecture" aria-labelledby="lecture-titre">
      <h2 id="lecture-titre" ref={titreDeLaPage} tabIndex={-1}>
        {titre}
      </h2>
      <p className="lecture__chapo">{typeof chapo === 'string' ? direCo2(chapo) : chapo}</p>

      <nav ref={sommaire} className="lecture__sommaire" aria-labelledby="lecture-sommaire">
        <p id="lecture-sommaire" ref={titreDuSommaire} className="lecture__sommaire-titre" tabIndex={-1}>
          Sommaire
        </p>
        <ol>
          {parties.map(({ id, titre }) => (
            <li key={id}>
              <a href={`#lecture-${id}`} onClick={versPartie(id)}>
                {direCo2(titre)}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {parties.map(({ id, titre, contenu }) => (
        <section key={id} className="lecture__partie" aria-labelledby={`lecture-${id}`}>
          <h3 id={`lecture-${id}`} tabIndex={-1}>
            {direCo2(titre)}
          </h3>
          {contenu}
        </section>
      ))}

      {children}

      {/*
        Le bouton reste collé en bas de l'écran, comme « Duel suivant » : pas besoin de remonter. « ← Retour au jeu »
        est à gauche et ↑ à droite ; un bouton qui mène plus loin (« Animer une séance → ») passe à droite, et ↑ à
        gauche. L'ordre du code suit celui de l'écran, pour que la touche Tab les parcoure de gauche à droite.
      */}
      <div className="lecture__suite">
        <div className={`lecture__suite-barre${enAvant ? ' lecture__suite-barre--en-avant' : ''}`}>
          {enAvant && boutonHaut}
          <a className="bouton lecture__action" href={action.adresse}>
            {action.libelle}
          </a>
          {!enAvant && boutonHaut}
        </div>
      </div>
    </article>
  )
}

/** Un renvoi vers l'autre page de lecture, en fin de page (« Ce que le jeu garde de toi… → »). */
export function Renvoi({ adresse, children }: { adresse: string; children: ReactNode }) {
  return (
    <p className="lecture__renvoi">
      <a href={adresse}>{children}</a>
    </p>
  )
}
