/**
 * PROTOTYPE (jetable, issue 168) : deux écrans de fin de Survie, avec les priorités de la fin d'une Partie : le score
 * et le Palier atteint, le record, le Duel raté, le partage, le Conseil, puis le Récapitulatif (replié au-delà de 10).
 */
import { useState } from 'react'
import { Conseil } from '../../composants/Conseil.tsx'
import { Icone } from '../../composants/Icone.tsx'
import { PanneauDuel } from '../../composants/PanneauDuel.tsx'
import { Recapitulatif } from '../../composants/Recapitulatif.tsx'
import { choisirConseil, conseilAffiche, valeursDe } from '../../domaine/conseils.ts'
import { formaterMultiple, queDevant } from '../../domaine/format.ts'
import type { LigneRecapitulatif } from '../../domaine/recapitulatif.ts'
import { CONSEILS } from '../../donnees/conseils.ts'
import { INSTANTANE } from '../../donnees/index.ts'
import { partager, type ResultatPartage } from '../../navigateur/partager.ts'
import { estBoss, palierDu, placeDansLePalier, DUELS_PAR_PALIER } from './tirage.ts'

type Props = {
  lignes: LigneRecapitulatif[]
  /** Le record d'avant cette Survie (en Duels gagnés d'affilée). */
  record: number
  onRejouer: () => void
  refTitre: (e: HTMLElement | null) => void
}

const duels = (n: number) => `${n} Duel${n > 1 ? 's' : ''}`

/** Ce que l'écran dit de la Survie qui vient de finir. */
function resume(lignes: LigneRecapitulatif[], record: number) {
  const score = lignes.length - 1
  const iRate = lignes.length - 1
  const palier = palierDu(iRate)
  const rate = lignes[iRate]
  const message = estBoss(iRate)
    ? `Le Boss du Palier ${palier} a eu raison de toi.`
    : palier === 1
      ? `Tombé avant le premier Boss, au Duel ${placeDansLePalier(iRate) + 1}. La prochaine sera la bonne !`
      : `Tombé au Duel ${placeDansLePalier(iRate) + 1} du Palier ${palier}, sur la route du Boss.`
  const texte = `${duels(score)} d'affilée à Duel Carbone, Palier ${palier} ⚔️ Feras-tu mieux ? https://duelcarbone.fr/?ref=survie`
  return { score, palier, rate, message, texte, nouveauRecord: score > record }
}

function useConseil(lignes: LigneRecapitulatif[]) {
  const [conseil] = useState(() => {
    const rate = lignes[lignes.length - 1]
    const c = choisirConseil({
      conseils: CONSEILS,
      gestesDeLaPartie: lignes.flatMap((l) => [l.duel.a.id, l.duel.b.id]),
      gestesRates: [rate.duel.a.id, rate.duel.b.id],
      recents: [],
      hasard: Math.random,
    })
    return conseilAffiche(c, valeursDe(INSTANTANE))
  })
  return conseil
}

function Partage({ texte, principal }: { texte: string; principal: boolean }) {
  const [resultat, setResultat] = useState<ResultatPartage | null>(null)
  return (
    <>
      <button
        type="button"
        className={principal ? 'bouton fin__gros' : 'bouton bouton--secondaire'}
        onClick={async () => setResultat(await partager(texte))}
      >
        Défier mes proches
      </button>
      <div role="status" className="fin__partage">
        {resultat === 'copie' && <p>✓ Score copié ! Colle-le dans un message pour défier tes proches.</p>}
        {resultat === 'echec' && <p className="fin__texte-partage">{texte}</p>}
      </div>
    </>
  )
}

/** A : la fin d'une Partie, presque telle quelle. Le Duel raté en une case rouge, le Récapitulatif replié. */
export function FinA({ lignes, record, onRejouer, refTitre }: Props) {
  const r = resume(lignes, record)
  const conseil = useConseil(lignes)
  const [deplie, setDeplie] = useState(false)
  const [rateOuvert, setRateOuvert] = useState(false)
  const replie = lignes.length > 10 && !deplie
  // Replié : les 10 derniers Duels, ceux qui mènent à l'erreur.
  const visibles = replie ? lignes.slice(-10) : lignes
  const { rate } = r

  return (
    <section className="fin" aria-labelledby="fin-titre">
      <h2 id="fin-titre" ref={refTitre} tabIndex={-1}>
        Survie terminée
      </h2>
      <p className="fin__score">
        {r.score}
        <span> {r.score > 1 ? 'Duels' : 'Duel'} d'affilée</span>
      </p>
      <p className="ps-fin-a__palier">
        <span aria-hidden="true">👑 </span>Palier {r.palier} atteint
      </p>
      <p className="fin__message">{r.message}</p>
      {r.nouveauRecord ? (
        <p className="fin__record fin__record--nouveau">
          🏆 Nouveau record ! (ancien : {duels(record)}, Palier {palierDu(record)})
        </p>
      ) : (
        <p className="fin__record">
          Ton record : {duels(record)} d'affilée, Palier {palierDu(record)}
        </p>
      )}

      <h3 className="ps-fin__sous-titre">Le Duel qui t'a eu</h3>
      <button type="button" className="recap__case recap__case--mauvais ps-fin-a__rate" aria-haspopup="dialog" onClick={() => setRateOuvert(true)}>
        <span className="recap__numero">
          <span aria-hidden="true">✗ </span>Duel {rate.numero}
          {estBoss(rate.numero - 1) && ' · Boss'}
        </span>
        <span className="recap__equivalence" aria-hidden="true">
          1 <Icone id={rate.plus.id} /> = {formaterMultiple(rate.rapport)} <Icone id={rate.moins.id} />
        </span>
        <span className="ps-fin-a__explication">
          {rate.plus.titre} émet {formaterMultiple(rate.rapport)} fois plus {queDevant(rate.moins.titre)}. Revoir l'explication →
        </span>
      </button>
      {rateOuvert && <PanneauDuel ligne={rate} onFermer={() => setRateOuvert(false)} />}

      <div className="fin__actions" role="group" aria-label="Et maintenant ?">
        <button type="button" className="bouton fin__gros" onClick={onRejouer}>
          Rejouer une Survie
        </button>
        <Partage texte={r.texte} principal={false} />
      </div>

      <Conseil conseil={conseil} />

      <Recapitulatif lignes={visibles} />
      {lignes.length > 10 && (
        <button type="button" className="bouton bouton--secondaire ps-fin-a__deplier" onClick={() => setDeplie(!deplie)}>
          {deplie ? 'Ne voir que les 10 derniers' : `Voir les ${lignes.length} Duels`}
        </button>
      )}
    </section>
  )
}

/**
 * B : le même ordre, autrement mis en forme. Le score et le record sur une même jauge, le Duel raté en grand (ce que
 * le joueur a choisi, ce qu'il fallait choisir), le Récapitulatif rangé par Palier (seul le dernier est ouvert).
 */
export function FinB({ lignes, record, onRejouer, refTitre }: Props) {
  const r = resume(lignes, record)
  const conseil = useConseil(lignes)
  const [ouvert, setOuvert] = useState<LigneRecapitulatif | null>(null)
  const { rate } = r
  const choisi = rate.idChoisi === rate.duel.a.id ? rate.duel.a : rate.duel.b
  const max = Math.max(r.score, record, 1)

  const paliers: LigneRecapitulatif[][] = []
  lignes.forEach((l, i) => (paliers[Math.floor(i / DUELS_PAR_PALIER)] ??= []).push(l))

  return (
    <section className="fin ps-fin-b" aria-labelledby="fin-titre">
      <h2 id="fin-titre" ref={refTitre} tabIndex={-1}>
        Survie terminée
      </h2>
      <div className="ps-fin-b__score">
        <p>
          <b>{r.score}</b> d'affilée
        </p>
        <p className="ps-fin-b__palier">
          <span aria-hidden="true">👑</span> Palier {r.palier}
        </p>
      </div>
      <div className="ps-fin-b__jauges" aria-label="Comparaison avec ton record">
        <p>
          <span>Cette Survie</span>
          <span className="ps-fin-b__jauge">
            <span className={r.nouveauRecord ? 'ps-fin-b__barre ps-fin-b__barre--record' : 'ps-fin-b__barre'} style={{ width: `${(r.score / max) * 100}%` }} />
          </span>
          <b>{r.score}</b>
        </p>
        <p>
          <span>{r.nouveauRecord ? 'Ancien record' : 'Ton record'}</span>
          <span className="ps-fin-b__jauge">
            <span className="ps-fin-b__barre ps-fin-b__barre--ancien" style={{ width: `${(record / max) * 100}%` }} />
          </span>
          <b>{record}</b>
        </p>
      </div>
      {r.nouveauRecord && <p className="fin__record fin__record--nouveau">🏆 Nouveau record !</p>}
      <p className="fin__message">{r.message}</p>

      <div className="ps-fin-b__rate">
        <h3 className="ps-fin__sous-titre">
          Le Duel {rate.numero}
          {estBoss(rate.numero - 1) ? ', le Boss' : ''}
        </h3>
        <div className="ps-fin-b__duo">
          <span className="ps-fin-b__geste ps-fin-b__geste--choisi">
            <Icone id={choisi.id} />
            <small>Ton choix</small>
            <span>{choisi.titre}</span>
          </span>
          <span className="ps-fin-b__fois">
            <b>×{formaterMultiple(rate.rapport)}</b>
            <small>en faveur de</small>
          </span>
          <span className="ps-fin-b__geste ps-fin-b__geste--bon">
            <Icone id={rate.plus.id} />
            <small>Émet le plus</small>
            <span>{rate.plus.titre}</span>
          </span>
        </div>
        <button type="button" className="ps-lien-bouton" onClick={() => setOuvert(rate)}>
          Revoir l'explication
        </button>
      </div>

      <div className="fin__actions" role="group" aria-label="Et maintenant ?">
        <button type="button" className="bouton fin__gros" onClick={onRejouer}>
          Rejouer une Survie
        </button>
        <Partage texte={r.texte} principal={false} />
      </div>

      <Conseil conseil={conseil} />

      <h3 className="recap__titre">Ta Survie, Palier par Palier</h3>
      <div className="ps-fin-b__paliers">
        {paliers.map((duelsDuPalier, p) => {
          const dernier = p === paliers.length - 1
          const boss = duelsDuPalier[DUELS_PAR_PALIER - 1]
          return (
            <details key={p} className="ps-fin-b__palier-recap" open={dernier}>
              <summary>
                <b>Palier {p + 1}</b>
                <span aria-hidden="true" className="ps-fin-b__marques">
                  {duelsDuPalier.map((l, k) => (
                    <span key={k} className={l.bonne ? 'ps-marque ps-marque--bon' : 'ps-marque ps-marque--mauvais'}>
                      {k === DUELS_PAR_PALIER - 1 ? '👑' : l.bonne ? '✓' : '✗'}
                    </span>
                  ))}
                </span>
                {boss?.duel.thematique && <small className="ps-fin-b__boss-nom">★ {boss.duel.thematique.titre}</small>}
              </summary>
              <ul className="recap">
                {duelsDuPalier.map((l) => (
                  <li key={l.numero}>
                    <button type="button" className={`recap__case recap__case--${l.bonne ? 'bon' : 'mauvais'}`} onClick={() => setOuvert(l)}>
                      <span className="recap__numero">
                        <span aria-hidden="true">{l.bonne ? '✓' : '✗'} </span>Duel {l.numero}
                        {estBoss(l.numero - 1) && ' · Boss'}
                      </span>
                      <span className="recap__equivalence" aria-hidden="true">
                        1 <Icone id={l.plus.id} /> = {formaterMultiple(l.rapport)} <Icone id={l.moins.id} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )
        })}
      </div>
      {ouvert && <PanneauDuel ligne={ouvert} onFermer={() => setOuvert(null)} />}
    </section>
  )
}
