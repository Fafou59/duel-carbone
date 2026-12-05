---
status: accepted
date: 2026-12-05
---

# Un Compte facultatif : un Code de connexion par e-mail, une Progression qui fusionne

Une Progression gardée seulement dans le navigateur se perd quand le joueur efface ses données, change de navigateur ou d'appareil, ou quand Safari vide la mémoire d'un site après 7 jours sans visite. Sur iPhone, installer le jeu sur l'écran d'accueil lui donne aussi une mémoire **séparée** de celle de Safari : le joueur qui installe le jeu, comme on l'y invite pour le Rappel du matin, repart de zéro. Pour Fabien, c'était rédhibitoire pour le Carnet des Gestes (issue 109). Duel Carbone propose donc un **Compte facultatif** qui garde la Progression et la retrouve sur tous les appareils. Le jeu continue de tout garder sur l'appareil, se joue entièrement sans Compte, et ne dépend jamais du serveur.

La décision a été prise avec Fabien dans le ticket « Un compte facultatif pour garder sa progression sur tous ses appareils » (issue 159, 04 et 05/12). Les faits vérifiés (Brevo, Resend, Cloudflare Email, CNIL, WebKit, OWASP, NIST) sont dans ce ticket. Elle est **à construire**.

## Ce qui est décidé

- **Se connecter** : l'adresse e-mail, puis un **Code de connexion** de 6 chiffres tirés au vrai hasard, valable 10 minutes, 5 essais, un seul actif par adresse (un nouveau annule l'ancien). S'inscrire et se connecter sont le même geste : le Compte naît au premier Code juste. Le serveur répond toujours la même phrase, et envoie l'e-mail après avoir répondu, pour ne jamais révéler qui a un Compte. L'e-mail dit : « Ne donne ce code à personne. Duel Carbone ne te le demandera jamais. »
- **Rester connecté** : la **Connexion** est un jeton tiré au hasard (comme celui de la Séance), remis dans un cookie `HttpOnly`, `Secure`, `SameSite`, et dont le serveur ne garde que l'empreinte. Elle dure **un an glissant** (chaque visite repousse l'échéance). Se déconnecter l'efface sur le serveur ; d'autres appareils peuvent être déconnectés à distance. Le cookie de connexion n'a pas besoin de consentement (CNIL) et, posé par le serveur, Safari ne l'efface pas au bout de 7 jours.
- **Se protéger** : 5 Codes par jour et par adresse (moins d'une chance sur cent par an de deviner) ; un plafond de **250 envois par jour** pour tout le jeu (sous les 300 de Brevo), au-delà duquel le joueur lit « Trop de demandes aujourd'hui, réessaie demain ; tu peux continuer à jouer sans compte » ; **Turnstile** en mode géré, sur la seule demande de Code ; pas de limite par adresse IP (une salle entière partage la même). Les compteurs qui doivent être exacts vivent dans la base, pas dans le limiteur approximatif de Cloudflare. Fabien reçoit un e-mail à 200 envois dans la journée, puis à 250 (envoi de Cloudflare, gratuit vers une adresse vérifiée du compte Cloudflare).
- **Envoyer** : **Brevo** (gratuit, 300 par jour, entreprise française, serveurs dans l'UE selon Brevo), après un essai d'arrivée en boîte de réception chez Gmail, Outlook et iCloud ; Cloudflare Email (payant) en repli.
- **Ce que garde le Compte** (la Progression) : le Carnet des Gestes, réunis ; les **Parties du jour terminées et leur score**, d'où se recalculent la Série et la meilleure Série ; la meilleure Série d'avant le Compte (un nombre) et le record d'Entraînement, au plus haut ; les **jours protégés par un Joker**, réunis (un jour joué sur un appareil l'emporte sur le même jour protégé sur l'autre), et le **nombre de Jokers**, au plus haut (issue 108). Le Joker offert à la création du Compte arrive avec le lot qui l'ouvre. Ces règles se répètent sans risque : renvoyer la même Progression deux fois ne change rien. Restent sur l'appareil : la Partie du jour en cours de jeu, les paires et Conseils récents, le Rappel du matin, le jeton de Séance.
- **Fusionner** : à la première Connexion d'un appareil qui a déjà joué, sa Progression rejoint celle du Compte. Une Partie du jour terminée sur un autre appareil s'affiche avec son résultat : elle ne se rejoue pas, et son score n'est pas recompté au Rang du jour. À la déconnexion, après une confirmation (« Te déconnecter ? Ta progression reste en sécurité dans ton compte. Reconnecte-toi pour la retrouver, ici ou sur un autre appareil. »), l'appareil oublie la Progression : deux personnes qui partagent une tablette ne mélangent jamais leurs Progressions.
- **Vie privée** : base légale le **contrat** (article 6.1.b du RGPD), avec un court paragraphe « Conditions du compte » dans la page Mentions légales ; une seule finalité (garder et retrouver la Progression), aucune lettre d'information. Compte supprimé après **2 ans sans Connexion**, avec un e-mail un mois avant. Dans le jeu : « Supprimer mon compte » (immédiat ; l'appareil garde sa copie et redevient un jeu sans Compte), « Télécharger ma progression » (la portabilité, depuis la copie de l'appareil) et « Changer d'adresse » (Code envoyé à la nouvelle adresse, avis envoyé à l'ancienne ; refusé si la nouvelle a déjà un Compte). Pas de question d'âge : une ligne invite les moins de 15 ans à en parler à un parent. Le formulaire informe en une phrase et renvoie aux Mentions légales. Un registre des traitements est tenu ; pas d'analyse d'impact (aucun des critères de la CNIL).
- **Dans le jeu** : jamais de fenêtre au lancement ni pendant une Partie. Une entrée discrète et permanente sur l'accueil (« Retrouver ma progression »), une invitation à la fin du Duel du jour quand la Série atteint 3 jours (une fois) et dans le Carnet, et une mise en garde avant d'installer le jeu sur iPhone.

## Options écartées

- **Un lien de sauvegarde, ou un code de reprise gardé par le serveur** : il faut y penser *avant* de perdre ses données, et c'est trop compliqué pour le joueur.
- **Un lien magique** : sur iPhone, il s'ouvre dans Safari et non dans le jeu installé, dont la mémoire est séparée.
- **Une passkey** : passer d'un iPhone à un PC Windows reste laborieux, et une passkey perdue fait perdre le Compte. Elle pourra venir plus tard, en plus du Code.
- **La connexion Google ou Apple** : deux comptes de développeur, et une dépendance à deux géants.
- **Resend** (100 par jour, données aux États-Unis) et **Cloudflare Email** (5 $ par mois pour écrire aux joueurs).
- **« Le dernier qui écrit gagne »** pour fusionner : il efface ce qu'un appareil a appris hors ligne. De même, garder seulement la longueur de la Série empêcherait de savoir si deux Séries se touchent.
- **Une Connexion de 30 jours**, repère du NIST pour son niveau le plus bas : redemander un Code chaque mois ferait fuir les joueurs d'un jeu quotidien, pour un enjeu (un Carnet, une Série) qui ne le justifie pas.
- **L'e-mail comme preuve d'identité** est interdit par le NIST pour les systèmes de l'État américain : accepté ici en connaissance de cause, à la mesure de ce qu'il protège.

## Conséquences

- La mémoire du jeu passe de « longueur de la Série et son dernier jour » à **la liste des Parties du jour terminées**, pour tous les joueurs, avec ou sans Compte. Les jours de la Série en cours se retrouvent sans perte (ils se suivent) ; la meilleure Série plus ancienne reste un nombre.
- Le Compte est identifié par un **numéro interne**, jamais par l'adresse e-mail, pour qu'en changer ne touche à rien d'autre.
- Dans le code et l'interface, la session de connexion s'appelle **Connexion** : `CONTEXT.md` écarte « session », déjà refusé pour la Partie et la Séance.
- C'est la première adresse e-mail que le jeu garde. À la construction, le PRD, la page En savoir plus et la page Mentions légales et vie privée (Brevo comme sous-traitant, Turnstile et Cloudflare responsable de son amélioration, la base légale, la durée, les droits) sont mis à jour, et le pied de page « sans compte ni pistage » est revu.
- Avant de construire : créer le compte Brevo et vérifier son accord de traitement des données (annexe 3 de ses conditions) ; Fabien vérifie son adresse dans le tableau de bord de Cloudflare pour recevoir les alertes.
- Cette décision complète l'ADR 0005 sans la remplacer : le Rang du jour et le Taux d'erreur restent sans identité, même pour un joueur connecté. Le serveur du Compte ne sait rien des réponses envoyées au Rang du jour.
