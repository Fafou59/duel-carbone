/**
 * PROTOTYPE (jetable), variante B : « Rayons par Thématique, fiche en page ».
 * Un rayon par Thématique de l'ADEME (Alimentation 12/40…), chaque rayon une rangée qui défile de côté, avec le nom
 * des Gestes sous leur icône. La fiche est une page à elle (#carnet/<id>) : le bouton « Retour » du téléphone ramène
 * au Carnet, et l'on passe au Geste voisin du même rayon. L'invitation au Compte est en bas, discrète.
 */
import { useEffect } from 'react'
import { Icone } from '../../composants/Icone.tsx'
import { ContenuFiche } from './Fiche.tsx'
import { creerUnCompte, geste, libelle, PAR_THEMATIQUE, thematiqueDe, useGesteOuvert, type Carnet } from './etat.ts'

export function VarianteB({ carnet }: { carnet: Carnet }) {
  const ouvert = useGesteOuvert()
  const gesteOuvert = ouvert && carnet.decouverts.has(ouvert) ? geste(ouvert) : null

  useEffect(() => {
    if (gesteOuvert) document.getElementById('pcb-titre')?.focus()
    else if (!ouvert) window.scrollTo(0, 0)
  }, [gesteOuvert, ouvert])

  if (gesteOuvert) {
    // Les Gestes découverts du même rayon, pour passer au voisin.
    const rayon = PAR_THEMATIQUE.find((r) => r.nom === thematiqueDe(gesteOuvert))!
    const voisins = rayon.gestes.filter((g) => carnet.decouverts.has(g.id))
    const i = voisins.findIndex((g) => g.id === gesteOuvert.id)
    const precedent = voisins[i - 1]
    const suivant = voisins[i + 1]
    return (
      <article className="pcb pcb--fiche" aria-labelledby="pcb-titre">
        <p>
          <a href="#carnet">← Carnet des Gestes</a>
        </p>
        <ContenuFiche geste={gesteOuvert} nouveau={carnet.nouveaux.has(gesteOuvert.id)} idTitre="pcb-titre" />
        <nav className="pcb__voisins" aria-label={`Autres Gestes découverts : ${rayon.nom}`}>
          {precedent ? (
            <a href={`#carnet/${precedent.id}`} className="pcb__voisin">
              <small>‹ Précédent</small>
              <span>
                <Icone id={precedent.id} /> {precedent.titre}
              </span>
            </a>
          ) : (
            <span />
          )}
          {suivant && (
            <a href={`#carnet/${suivant.id}`} className="pcb__voisin pcb__voisin--suivant">
              <small>Suivant ›</small>
              <span>
                {suivant.titre} <Icone id={suivant.id} />
              </span>
            </a>
          )}
        </nav>
      </article>
    )
  }

  return (
    <div className="pcb">
      <h2>Carnet des Gestes</h2>
      <p className="pcb__total">
        Tu as découvert <b>{carnet.decouverts.size} Gestes</b> sur {carnet.total}.
      </p>

      {PAR_THEMATIQUE.map((rayon) => {
        const trouves = rayon.gestes.filter((g) => carnet.decouverts.has(g.id)).length
        return (
          <section key={rayon.nom} className="pcb__rayon" aria-labelledby={`pcb-${rayon.nom}`}>
            <h3 id={`pcb-${rayon.nom}`}>
              {rayon.nom}{' '}
              <span className="pc-discret">
                {trouves} / {rayon.gestes.length}
              </span>
            </h3>
            <div className="pcb__barre" aria-hidden="true">
              <span style={{ width: `${(trouves / rayon.gestes.length) * 100}%` }} />
            </div>
            <ul className="pcb__rangee">
              {/* Les Gestes découverts en tête du rayon : dans une rangée qui défile de côté, ils se perdaient parmi les « ? ». */}
              {[...rayon.gestes].sort((a, b) => Number(carnet.decouverts.has(b.id)) - Number(carnet.decouverts.has(a.id))).map((g) =>
                carnet.decouverts.has(g.id) ? (
                  <li key={g.id}>
                    <a href={`#carnet/${g.id}`} className="pcb__tuile" aria-label={`${libelle(g)}${carnet.nouveaux.has(g.id) ? ' (nouveau)' : ''}`}>
                      {carnet.nouveaux.has(g.id) && <span className="pc-nouveau pcb__nouveau">Nouveau</span>}
                      <span className="pcb__icone">
                        <Icone id={g.id} />
                      </span>
                      <span className="pcb__nom">{g.titre}</span>
                    </a>
                  </li>
                ) : (
                  <li key={g.id} className="pcb__tuile pcb__tuile--cachee" aria-label="À découvrir">
                    <span className="pcb__icone">?</span>
                    <span className="pcb__nom">À découvrir</span>
                  </li>
                ),
              )}
            </ul>
          </section>
        )
      })}

      <p className="pcb__compte">
        Ce Carnet ne vit que dans ce navigateur.{' '}
        <button type="button" className="lien-bouton" onClick={creerUnCompte}>
          Crée un compte pour le garder sur tous tes appareils
        </button>
      </p>
    </div>
  )
}
