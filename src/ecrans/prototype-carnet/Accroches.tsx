/**
 * PROTOTYPE (jetable) : les deux chemins vers le Carnet, en trois façons (A, B, C) : le premier tour, pas encore tranché.
 * - l'entrée de l'accueil (« Carnet : 47 / 132 ») ;
 * - la ligne de fin de Partie (« 3 nouveaux Gestes dans ton Carnet »). Ici, les « nouveaux » sont simplement les
 *   3 premiers Gestes de la Partie : le vrai calcul viendra avec la mémoire du Carnet.
 */
import { Icone } from '../../composants/Icone.tsx'
import { geste, useAccroche, useCarnet } from './etat.ts'

export function EntreeCarnet() {
  const variante = useAccroche()
  const carnet = useCarnet()
  const { size: n } = carnet.decouverts

  if (variante === 'A')
    return (
      <a href="#carnet" className="pc-entree-a">
        <span className="pc-entree-a__icone" aria-hidden="true">
          📒
        </span>
        <span>
          <b>Carnet des Gestes</b>
          <small>
            {n} / {carnet.total} découverts
          </small>
          <progress value={n} max={carnet.total} aria-hidden="true" />
        </span>
        <span aria-hidden="true">›</span>
      </a>
    )

  if (variante === 'B')
    return (
      <p className="pc-entree-b">
        <a href="#carnet">
          Carnet : {n} / {carnet.total}
        </a>
      </p>
    )

  // C : les dernières icônes découvertes, comme une étagère.
  const derniers = [...carnet.ordre].reverse().slice(0, 5)
  return (
    <a href="#carnet" className="pc-entree-c" aria-label={`Ton Carnet : ${n} Gestes découverts sur ${carnet.total}`}>
      <span className="pc-entree-c__texte">
        Ton Carnet <b>{n}/{carnet.total}</b>
      </span>
      <span className="pc-entree-c__icones" aria-hidden="true">
        {derniers.map((id) => (
          <Icone key={id} id={id} />
        ))}
        {n > derniers.length && <span className="pc-entree-c__plus">+{n - derniers.length}</span>}
      </span>
    </a>
  )
}

export function LigneFinCarnet({ gestes }: { gestes: string[] }) {
  const variante = useAccroche()
  const carnet = useCarnet()
  const nouveaux = [...new Set(gestes)].slice(0, 3)
  const n = nouveaux.length
  const titre = `${n} nouveau${n > 1 ? 'x' : ''} Geste${n > 1 ? 's' : ''} dans ton Carnet`

  if (variante === 'A')
    return (
      <a href="#carnet" className="pc-fin-a">
        <span className="pc-fin-a__icones" aria-hidden="true">
          {nouveaux.map((id) => (
            <Icone key={id} id={id} />
          ))}
        </span>
        <span>
          <b>✨ {titre}</b>
          <small>
            Voir mon Carnet ({carnet.decouverts.size}/{carnet.total})
          </small>
        </span>
      </a>
    )

  if (variante === 'B')
    return (
      <p className="fin__complement">
        +{n} Geste{n > 1 ? 's' : ''} dans ton <a href="#carnet">Carnet</a> ({carnet.decouverts.size}/{carnet.total})
      </p>
    )

  // C : une carte par nouveau Geste, qui ouvre directement sa fiche.
  return (
    <section className="pc-fin-c" aria-labelledby="pc-fin-c-titre">
      <h3 id="pc-fin-c-titre">{titre}</h3>
      <ul>
        {nouveaux.map((id) => (
          <li key={id}>
            <a href={`#carnet/${id}`}>
              <Icone id={id} />
              <span>{geste(id).titre}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
