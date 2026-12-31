import { StrictMode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import './index.css'
import { Racine } from './Racine.tsx'
import { ancreDuCheminCourt } from './domaine/adresse-courte.ts'
import { preparerLaPage } from './ecrans/pages-a-lire.ts'
import { cheminDeLAncienneAncre, pageActuelle } from './navigateur/adresse.ts'
import { capturerInvitationNative } from './navigateur/installation.ts'
import { remplacerSansDeranger } from './navigateur/lecture-en-cours.ts'
import { chargerMesure, ecouterLesPlantages } from './navigateur/mesure.ts'
import { enregistrerServiceWorker } from './navigateur/mise-a-jour.ts'
import { serviceDuRappel } from './navigateur/rappel.ts'

// L'adresse courte d'une Séance (duelcarbone.fr/rejoindre) : le serveur la renvoie vers /#rejoindre, mais le service
// worker du jeu installé peut servir la page sans passer par lui. On fait alors le même chemin ici, avant tout le reste.
const ancreCourte = ancreDuCheminCourt(window.location.pathname)
if (ancreCourte) window.history.replaceState(null, '', `${import.meta.env.BASE_URL}${window.location.search}${ancreCourte}`)

// Les anciennes adresses d'En savoir plus et des Mentions légales (des ancres : /#en-savoir-plus, /#sources,
// /#mentions-legales) : elles ont maintenant leur propre chemin. Le serveur ne reçoit jamais l'ancre, c'est donc le jeu
// qui remplace l'adresse, sans recharger.
const nouveauChemin = cheminDeLAncienneAncre(window.location.pathname, window.location.hash)
if (nouveauChemin) window.history.replaceState(null, '', `${nouveauChemin}${window.location.search}`)

// La mesure d'audience (GoatCounter, sans cookie), sur l'adresse publique du jeu seulement.
chargerMesure()
// Et les plantages du jeu (leur type seulement), pour repérer un téléphone ou un navigateur qui pose problème.
ecouterLesPlantages()

// La fenêtre d'installation du navigateur arrive au chargement : on la garde pour l'invitation de fin de Partie (#68).
capturerInvitationNative()

// L'application installable et jouable hors ligne (service worker), sur le site construit seulement.
void enregistrerServiceWorker()

// Le Rappel du matin (ADR 0008) : à chaque ouverture, le jeu renvoie son abonnement au serveur, s'il en a un. Le
// serveur note le jour de la visite (rien d'autre), et efface l'abonnement après 90 jours sans visite.
void serviceDuRappel().renvoyer()

// Ouvert sur une page à lire, le jeu attend son fichier pour démarrer : son texte, déjà affiché, ne disparaît pas (#118).
void preparerLaPage(pageActuelle()).then((prete) => {
  const racine = document.getElementById('root')!
  const demarrer = () =>
    createRoot(racine).render(
      <StrictMode>
        <Racine />
      </StrictMode>,
    )
  // Le texte est déjà là, et peut-être déjà lu à moitié : le jeu prend sa place sans faire bouger la page (#240).
  // flushSync : la page est remplacée d'un coup, avant que le navigateur ne la redessine.
  if (prete && racine.querySelector('.lecture, .introuvable')) remplacerSansDeranger(racine, () => flushSync(demarrer))
  else demarrer()
})
