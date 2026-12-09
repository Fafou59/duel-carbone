import { lazy, Suspense } from 'react'
import App from './App.tsx'
import { usePage } from './navigateur/adresse.ts'

// Le Mode animation (#animer) : l'écran de l'Animateur, chargé à part, seulement quand on l'ouvre. Un joueur seul ne
// télécharge jamais son code (ni celui du QR code).
const ModeAnimation = lazy(() => import('./ecrans/animation/ModeAnimation.tsx').then((m) => ({ default: m.ModeAnimation })))

// Le téléphone du Participant (#rejoindre/<code>, l'adresse du QR code), chargé à part de la même façon.
const TelephoneParticipant = lazy(() =>
  import('./ecrans/participant/TelephoneParticipant.tsx').then((m) => ({ default: m.TelephoneParticipant })),
)

// PROTOTYPE jetable : la connexion par clé d'accès (#prototype-cle).
const PrototypeCle = lazy(() => import('./prototype-cle/EcranPrototypeCle.tsx').then((m) => ({ default: m.EcranPrototypeCle })))

/** Le jeu, l'écran de l'Animateur (un écran projeté, sans l'en-tête ni le pied de page du jeu) ou le téléphone d'un Participant. */
export function Racine() {
  const page = usePage()
  if (page === 'prototypeCle') {
    return (
      <Suspense fallback={null}>
        <PrototypeCle />
      </Suspense>
    )
  }
  if (page !== 'animer' && page !== 'rejoindre') {
    return (
      <>
        <App />
        {/* PROTOTYPE : le jeu installé n'a pas de barre d'adresse, il faut un lien pour y ouvrir la page d'essai. */}
        {page === 'jeu' && (
          <p className="page">
            <a href="#prototype-cle">Prototype : connexion par clé d’accès</a>
          </p>
        )}
      </>
    )
  }
  return <Suspense fallback={null}>{page === 'animer' ? <ModeAnimation /> : <TelephoneParticipant />}</Suspense>
}
