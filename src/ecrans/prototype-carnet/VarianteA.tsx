/**
 * PROTOTYPE (jetable), variante A : « Grille et fenêtre ».
 * Une seule grille d'icônes, sans texte, dans l'ordre du catalogue ; les Gestes à découvrir en « ? ». La fiche
 * s'ouvre en fenêtre (<dialog>), avec « Précédent » et « Suivant » (et les flèches du clavier) pour passer d'un
 * Geste découvert à l'autre. L'invitation au Compte est en haut, juste sous le compteur.
 */
import { useEffect, useRef } from 'react'
import { Icone } from '../../composants/Icone.tsx'
import { GESTES_CALCULES } from '../../donnees/index.ts'
import { ContenuFiche } from './Fiche.tsx'
import { creerUnCompte, geste, libelle, useGesteOuvert, type Carnet } from './etat.ts'

const ouvrir = (id: string) => window.history.replaceState(window.history.state, '', `#carnet/${id}`)

export function VarianteA({ carnet }: { carnet: Carnet }) {
  const ouvert = useGesteOuvert()
  const fenetre = useRef<HTMLDialogElement>(null)
  // Les Gestes découverts, dans l'ordre du catalogue : l'ordre de « Précédent » et « Suivant ».
  const decouverts = GESTES_CALCULES.filter((g) => carnet.decouverts.has(g.id)).map((g) => g.id)
  const rang = decouverts.indexOf(ouvert)
  const gesteOuvert = rang >= 0 ? geste(ouvert) : null

  const aller = (id: string) => {
    ouvrir(id)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  const fermer = () => {
    const tuile = ouvert
    window.history.replaceState(window.history.state, '', '#carnet')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    // Le focus revient sur la tuile du Geste qu'on regardait.
    requestAnimationFrame(() => document.getElementById(`pca-${tuile}`)?.focus())
  }
  const precedent = rang > 0 ? decouverts[rang - 1] : null
  const suivant = rang >= 0 && rang < decouverts.length - 1 ? decouverts[rang + 1] : null

  useEffect(() => {
    const d = fenetre.current
    if (!d) return
    if (gesteOuvert && !d.open) d.showModal()
    if (!gesteOuvert && d.open) d.close()
    if (gesteOuvert) document.getElementById('pca-titre')?.focus()
  }, [gesteOuvert])

  return (
    <div className="pca">
      <h2>Carnet des Gestes</h2>
      <div className="pca__compteur">
        <p>
          <b>{carnet.decouverts.size}</b> / {carnet.total} Gestes découverts
        </p>
        <progress value={carnet.decouverts.size} max={carnet.total} aria-hidden="true" />
      </div>

      <aside className="pca__compte" aria-labelledby="pca-compte">
        <p id="pca-compte">
          <b>Garde ton Carnet sur tous tes appareils.</b> Pour l’instant, il ne vit que dans ce navigateur.
        </p>
        <button type="button" className="bouton bouton--secondaire" onClick={creerUnCompte}>
          Créer un compte
        </button>
      </aside>

      <ul className="pca__grille" aria-label="Les Gestes du catalogue">
        {GESTES_CALCULES.map((g) =>
          carnet.decouverts.has(g.id) ? (
            <li key={g.id}>
              <button
                type="button"
                id={`pca-${g.id}`}
                className="pca__tuile"
                aria-label={`${libelle(g)}${carnet.nouveaux.has(g.id) ? ' (nouveau)' : ''}`}
                onClick={() => aller(g.id)}
              >
                <Icone id={g.id} />
                {carnet.nouveaux.has(g.id) && <span className="pca__point" aria-hidden="true" />}
              </button>
            </li>
          ) : (
            <li key={g.id} className="pca__tuile pca__tuile--cachee" aria-label="À découvrir">
              ?
            </li>
          ),
        )}
      </ul>

      <dialog
        ref={fenetre}
        className="fenetre pca__fenetre"
        aria-labelledby="pca-titre"
        onClose={() => gesteOuvert && fermer()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' && precedent) {
            e.preventDefault()
            aller(precedent)
          }
          if (e.key === 'ArrowRight' && suivant) {
            e.preventDefault()
            aller(suivant)
          }
        }}
      >
        {gesteOuvert && (
          <>
            <button type="button" className="pca__fermer" aria-label="Fermer la fiche" onClick={fermer}>
              ✕
            </button>
            <ContenuFiche geste={gesteOuvert} nouveau={carnet.nouveaux.has(gesteOuvert.id)} idTitre="pca-titre" />
            <nav className="pca__navigation" aria-label="Passer d’un Geste à l’autre">
              <button type="button" className="bouton bouton--secondaire" disabled={!precedent} onClick={() => precedent && aller(precedent)}>
                ‹ Précédent
              </button>
              <span className="pc-discret">
                {rang + 1} / {decouverts.length}
              </span>
              <button type="button" className="bouton bouton--secondaire" disabled={!suivant} onClick={() => suivant && aller(suivant)}>
                Suivant ›
              </button>
            </nav>
          </>
        )}
      </dialog>
    </div>
  )
}
