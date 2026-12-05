/**
 * PROTOTYPE (jetable), variante C : « Fiche ouverte au-dessus, ordre de découverte ».
 * La fiche du dernier Geste découvert est déjà ouverte en haut de la page ; dessous, une grille serrée de petites
 * icônes, les plus récentes d'abord, puis les Gestes à découvrir en ombre (la forme de leur icône, sans couleur).
 * Toucher une icône change la fiche ; on passe aussi d'un Geste à l'autre en glissant le doigt ou avec les flèches.
 * L'invitation au Compte tient dans une pastille à côté du compteur.
 */
import { useRef } from 'react'
import { Icone } from '../../composants/Icone.tsx'
import { GESTES_CALCULES } from '../../donnees/index.ts'
import { ContenuFiche } from './Fiche.tsx'
import { creerUnCompte, geste, libelle, useGesteOuvert, type Carnet } from './etat.ts'

export function VarianteC({ carnet }: { carnet: Carnet }) {
  const ouvert = useGesteOuvert()
  // Les plus récents d'abord : l'ordre de la grille, et celui de « Précédent » / « Suivant ».
  const recents = [...carnet.ordre].reverse()
  const choisi = carnet.decouverts.has(ouvert) ? ouvert : recents[0]
  const rang = recents.indexOf(choisi)
  const depart = useRef<number | null>(null)

  const choisir = (id: string, { defiler = false } = {}) => {
    window.history.replaceState(window.history.state, '', `#carnet/${id}`)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    if (defiler) {
      document.getElementById('pcc-panneau')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      requestAnimationFrame(() => document.getElementById('pcc-titre')?.focus({ preventScroll: true }))
    }
  }
  const voisin = (pas: number) => {
    const id = recents[rang + pas]
    if (id) choisir(id)
  }
  // Les Gestes à découvrir, dans l'ordre du catalogue (rien ne dit lesquels sont réservés).
  const caches = GESTES_CALCULES.filter((g) => !carnet.decouverts.has(g.id))

  return (
    <div className="pcc">
      <div className="pcc__tete">
        <h2>Carnet des Gestes</h2>
        <p className="pcc__total">
          <b>{carnet.decouverts.size}</b>/{carnet.total}
        </p>
      </div>
      <p className="pcc__pastille">
        <span aria-hidden="true">📱</span> Sur cet appareil seulement ·{' '}
        <button type="button" className="lien-bouton" onClick={creerUnCompte}>
          Le garder partout
        </button>
      </p>

      {choisi ? (
        <section
          id="pcc-panneau"
          className="pcc__panneau"
          aria-labelledby="pcc-titre"
          onKeyDown={(e) => {
            if (e.target instanceof HTMLElement && e.target.closest('summary, a')) return
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault()
              voisin(e.key === 'ArrowLeft' ? -1 : 1)
            }
          }}
          onPointerDown={(e) => (depart.current = e.clientX)}
          onPointerUp={(e) => {
            const dx = depart.current === null ? 0 : e.clientX - depart.current
            depart.current = null
            if (Math.abs(dx) > 60) voisin(dx > 0 ? -1 : 1)
          }}
        >
          <ContenuFiche geste={geste(choisi)} nouveau={carnet.nouveaux.has(choisi)} idTitre="pcc-titre" niveau="h3" repartitionRepliee />
          <nav className="pcc__navigation" aria-label="Passer d’un Geste à l’autre">
            <button type="button" className="lien-bouton" disabled={rang <= 0} onClick={() => voisin(-1)}>
              ‹ Plus récent
            </button>
            <span className="pc-discret">
              {rang + 1} / {recents.length}
            </span>
            <button type="button" className="lien-bouton" disabled={rang >= recents.length - 1} onClick={() => voisin(1)}>
              Plus ancien ›
            </button>
          </nav>
        </section>
      ) : (
        <section className="pcc__panneau pcc__panneau--vide">
          <p>Ton Carnet est vide. Chaque Geste révélé dans un Duel s’y range, bonne réponse ou non.</p>
          <a className="bouton" href="#">
            Jouer le Duel du jour
          </a>
        </section>
      )}

      <ul className="pcc__grille" aria-label="Les Gestes, du plus récent au plus ancien, puis ceux à découvrir">
        {recents.map((id) => (
          <li key={id}>
            <button
              type="button"
              className={`pcc__tuile${id === choisi ? ' pcc__tuile--choisie' : ''}`}
              aria-label={`${libelle(geste(id))}${carnet.nouveaux.has(id) ? ' (nouveau)' : ''}`}
              aria-current={id === choisi ? 'true' : undefined}
              onClick={() => choisir(id, { defiler: true })}
            >
              <Icone id={id} />
              {carnet.nouveaux.has(id) && <span className="pcc__point" aria-hidden="true" />}
            </button>
          </li>
        ))}
        {caches.map((g) => (
          <li key={g.id} className="pcc__tuile pcc__tuile--ombre" aria-label="À découvrir">
            <Icone id={g.id} />
          </li>
        ))}
      </ul>
    </div>
  )
}
