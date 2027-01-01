import { Suspense } from 'react'
import App from './App.tsx'
import { BarriereDErreur } from './composants/BarriereDErreur.tsx'
import { ecranALaDemande } from './navigateur/ecran-a-la-demande.ts'
import { useAncre, useLiensSansRechargement, usePage } from './navigateur/adresse.ts'

// Le Mode animation (#animer) : l'écran de l'Animateur, chargé à part, seulement quand on l'ouvre. Un joueur seul ne
// télécharge jamais son code (ni celui du QR code).
const ModeAnimation = ecranALaDemande(() => import('./ecrans/animation/ModeAnimation.tsx').then((m) => m.ModeAnimation))

// Le téléphone du Participant (#rejoindre/<code>, l'adresse du QR code), chargé à part de la même façon.
const TelephoneParticipant = ecranALaDemande(() =>
  import('./ecrans/participant/TelephoneParticipant.tsx').then((m) => m.TelephoneParticipant),
)

// PROTOTYPE JETABLE (écrans du Tournoi) : « /#prototype-tournoi », jamais sur le site public.
const PrototypeTournoi = ecranALaDemande(() => import('./ecrans/tournoi-prototype/PrototypeTournoi.tsx').then((m) => m.PrototypeTournoi))

/** Le jeu, l'écran de l'Animateur (un écran projeté, sans l'en-tête ni le pied de page du jeu) ou le téléphone d'un Participant. */
export function Racine() {
  const page = usePage()
  const ancre = useAncre()
  // Les liens entre les pages changent l'adresse sans recharger : une Partie en cours n'est pas perdue.
  useLiensSansRechargement()
  if (ancre.startsWith('#prototype-tournoi') && window.location.hostname !== 'duelcarbone.fr') {
    return (
      <Suspense fallback={null}>
        <PrototypeTournoi ancre={ancre} />
      </Suspense>
    )
  }
  // Deux barrières d'erreur : celle du dehors rattrape tout le jeu ; celle du dedans, les écrans du Mode animation, d'où
  // l'on peut encore revenir au jeu. Celle-ci peut recharger la page si leur fichier a disparu : tant qu'il n'est pas
  // arrivé, aucune Séance n'est affichée. Une fois l'écran là, un plantage ne recharge jamais rien tout seul.
  return (
    <BarriereDErreur page={page} pleinePage>
      {page !== 'animer' && page !== 'rejoindre' ? (
        <App />
      ) : (
        <BarriereDErreur key={page} page={page} pleinePage retour peutRecharger>
          <Suspense fallback={null}>{page === 'animer' ? <ModeAnimation /> : <TelephoneParticipant />}</Suspense>
        </BarriereDErreur>
      )}
    </BarriereDErreur>
  )
}
