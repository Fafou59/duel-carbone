/**
 * PROTOTYPE (jetable, branche prototype/carnet, issue 165) : la page #carnet en trois variantes, et la barre noire
 * qui passe de l'une à l'autre (« ?variante=A|B|C ») et change la taille du Carnet de démonstration (« ?carnet=47 »).
 */
import { useEffect } from 'react'
import { VarianteA } from './VarianteA.tsx'
import { VarianteB } from './VarianteB.tsx'
import { VarianteC } from './VarianteC.tsx'
import { changerParametre, TAILLES, useCarnet, useTaille, useVariante, VARIANTES } from './etat.ts'
import './prototype-carnet.css'

export function PrototypeCarnet() {
  const variante = useVariante()
  const carnet = useCarnet()
  // Une variante neuve à chaque changement (key) : pas de fenêtre restée ouverte d'une variante à l'autre.
  const cle = `${variante}-${carnet.ordre.length}`
  if (variante === 'B') return <VarianteB key={cle} carnet={carnet} />
  if (variante === 'C') return <VarianteC key={cle} carnet={carnet} />
  return <VarianteA key={cle} carnet={carnet} />
}

/** La barre du prototype, sur toutes les pages (l'accueil et la fin de Partie ont aussi leurs variantes). */
export function BarrePrototype() {
  const variante = useVariante()
  const taille = useTaille()
  const i = VARIANTES.findIndex((v) => v.cle === variante)
  const tourner = (pas: number) => changerParametre('variante', VARIANTES[(i + pas + VARIANTES.length) % VARIANTES.length].cle)

  // ← et → changent de variante, sauf quand une variante s'en sert déjà (fiche ouverte) ou dans un champ.
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable], dialog, #pcc-panneau')) return
      if (e.key === 'ArrowLeft') tourner(-1)
      if (e.key === 'ArrowRight') tourner(1)
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  })

  // Jamais sur l'adresse publique, même si la branche était fusionnée par erreur.
  if (window.location.hostname === 'duelcarbone.fr') return null

  return (
    <div className="pc-barre" role="toolbar" aria-label="Prototype du Carnet : choix de la variante">
      <button type="button" onClick={() => tourner(-1)} aria-label="Variante précédente">
        ‹
      </button>
      <span className="pc-barre__nom">
        <b>{variante}</b> <span>{VARIANTES[i].nom}</span>
      </span>
      <button type="button" onClick={() => tourner(1)} aria-label="Variante suivante">
        ›
      </button>
      <label>
        <span className="visuellement-cache">Taille du Carnet de démonstration</span>
        <select value={taille} onChange={(e) => changerParametre('carnet', e.target.value)}>
          {TAILLES.map((t) => (
            <option key={t} value={t}>
              {t} Gestes
            </option>
          ))}
        </select>
      </label>
      {!window.location.hash.startsWith('#carnet') && (
        <a href="#carnet" className="pc-barre__lien">
          Carnet
        </a>
      )}
    </div>
  )
}
