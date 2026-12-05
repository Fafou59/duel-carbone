/**
 * PROTOTYPE (jetable), deuxième tour : la page du Carnet telle que Fabien l'a composée à partir du premier tour.
 * - le compteur global en haut à droite du titre (C), puis l'invitation au Compte en carte (A) ;
 * - une grille d'icônes sans texte (A), les Gestes à découvrir en ombre (C) ;
 * - la fiche en fenêtre (A), sans Conseil, qu'on parcourt en glissant le doigt (C) : gauche, précédent ; droite,
 *   suivant ; haut ou bas, fermer. Les boutons et les flèches du clavier restent, pour qui ne peut pas glisser.
 *
 * La seule différence entre D et E : D range les Gestes par Thématique (une grille par Thématique, sans compteur ni
 * barre de progression, tout visible sans défilement de côté) ; E garde une seule grille, dans l'ordre du catalogue.
 */
import { useEffect, useRef } from 'react'
import { Icone } from '../../composants/Icone.tsx'
import { GESTES_CALCULES } from '../../donnees/index.ts'
import type { GesteCalcule } from '../../domaine/geste.ts'
import { ContenuFiche } from './Fiche.tsx'
import { creerUnCompte, geste, libelle, PAR_THEMATIQUE, useGesteOuvert, type Carnet as LeCarnet } from './etat.ts'
import { useGlisserFiche } from './glisser-fiche.ts'

const changerAncre = (ancre: string) => {
  window.history.replaceState(window.history.state, '', ancre)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

function Grille({ gestes, carnet, label }: { gestes: GesteCalcule[]; carnet: LeCarnet; label: string }) {
  return (
    <ul className="pcd__grille" aria-label={label}>
      {gestes.map((g) =>
        carnet.decouverts.has(g.id) ? (
          <li key={g.id}>
            <button
              type="button"
              id={`pcd-${g.id}`}
              className="pcd__tuile"
              aria-label={`${libelle(g)}${carnet.nouveaux.has(g.id) ? ' (nouveau)' : ''}`}
              onClick={() => changerAncre(`#carnet/${g.id}`)}
            >
              <Icone id={g.id} />
              {carnet.nouveaux.has(g.id) && <span className="pcd__point" aria-hidden="true" />}
            </button>
          </li>
        ) : (
          <li key={g.id} className="pcd__tuile pcd__tuile--ombre" aria-label="À découvrir">
            <Icone id={g.id} />
          </li>
        ),
      )}
    </ul>
  )
}

export function Carnet({ carnet, parThematique }: { carnet: LeCarnet; parThematique: boolean }) {
  const ouvert = useGesteOuvert()
  const fenetre = useRef<HTMLDialogElement>(null)
  // L'ordre de la page (par Thématique ou du catalogue) : celui du Geste précédent et du suivant.
  const ordreAffiche = parThematique ? PAR_THEMATIQUE.flatMap((r) => r.gestes) : GESTES_CALCULES
  const decouverts = ordreAffiche.filter((g) => carnet.decouverts.has(g.id)).map((g) => g.id)
  const rang = decouverts.indexOf(ouvert)
  const gesteOuvert = rang >= 0 ? geste(ouvert) : null
  const precedent = rang > 0 ? decouverts[rang - 1] : null
  const suivant = rang >= 0 && rang < decouverts.length - 1 ? decouverts[rang + 1] : null

  const fermer = () => {
    const tuile = ouvert
    changerAncre('#carnet')
    // Le focus revient sur la tuile du Geste qu'on regardait.
    requestAnimationFrame(() => document.getElementById(`pcd-${tuile}`)?.focus())
  }

  useGlisserFiche(fenetre, {
    precedent: precedent ? () => changerAncre(`#carnet/${precedent}`) : null,
    suivant: suivant ? () => changerAncre(`#carnet/${suivant}`) : null,
    fermer,
  })

  useEffect(() => {
    const d = fenetre.current
    if (!d) return
    if (gesteOuvert && !d.open) d.showModal()
    if (!gesteOuvert && d.open) d.close()
    if (gesteOuvert) {
      d.scrollTop = 0
      document.getElementById('pcd-titre')?.focus()
    }
  }, [gesteOuvert])

  return (
    <div className="pcd">
      <div className="pcc__tete">
        <h2>Carnet des Gestes</h2>
        <p className="pcc__total">
          <b>{carnet.decouverts.size}</b>/{carnet.total}
          <span className="visuellement-cache"> Gestes découverts</span>
        </p>
      </div>

      <aside className="pca__compte" aria-labelledby="pcd-compte">
        <p id="pcd-compte">
          <b>Garde ton Carnet sur tous tes appareils.</b> Pour l’instant, il ne vit que dans ce navigateur.
        </p>
        <button type="button" className="bouton bouton--secondaire" onClick={creerUnCompte}>
          Créer un compte
        </button>
      </aside>

      {parThematique ? (
        PAR_THEMATIQUE.map((rayon) => (
          <section key={rayon.nom} className="pcd__rayon" aria-labelledby={`pcd-${rayon.nom}`}>
            <h3 id={`pcd-${rayon.nom}`}>{rayon.nom}</h3>
            <Grille gestes={rayon.gestes} carnet={carnet} label={rayon.nom} />
          </section>
        ))
      ) : (
        <Grille gestes={GESTES_CALCULES} carnet={carnet} label="Les Gestes du catalogue" />
      )}

      <dialog
        ref={fenetre}
        className="fenetre pcd__fenetre"
        aria-labelledby="pcd-titre"
        // Échap ferme la fenêtre : on remet alors l'adresse. L'événement arrive parfois en retard, après qu'une
        // nouvelle fiche s'est ouverte : on l'ignore si la fenêtre est de nouveau ouverte.
        onClose={(e) => !e.currentTarget.open && gesteOuvert && fermer()}
        onKeyDown={(e) => {
          const aller = e.key === 'ArrowLeft' ? precedent : e.key === 'ArrowRight' ? suivant : null
          if (aller) {
            e.preventDefault()
            changerAncre(`#carnet/${aller}`)
          }
        }}
      >
        {gesteOuvert && (
          <>
            <button type="button" className="pca__fermer" aria-label="Fermer la fiche" onClick={fermer}>
              ✕
            </button>
            <ContenuFiche geste={gesteOuvert} nouveau={carnet.nouveaux.has(gesteOuvert.id)} idTitre="pcd-titre" />
            <nav className="pca__navigation" aria-label="Passer d’un Geste à l’autre">
              <button type="button" className="lien-bouton" disabled={!precedent} onClick={() => precedent && changerAncre(`#carnet/${precedent}`)}>
                ‹ Précédent
              </button>
              <span className="pc-discret">
                {rang + 1} / {decouverts.length}
              </span>
              <button type="button" className="lien-bouton" disabled={!suivant} onClick={() => suivant && changerAncre(`#carnet/${suivant}`)}>
                Suivant ›
              </button>
            </nav>
            <p className="pcd__astuce pc-discret" aria-hidden="true">
              Glisse sur le côté pour changer de Geste, vers le haut ou le bas pour fermer.
            </p>
          </>
        )}
      </dialog>
    </div>
  )
}
