# Un envoyeur d'e-mails gratuit et sans pixel de suivi

Recherche pour le Code de connexion du Compte facultatif (ADR 0009, qui retient aujourd'hui Brevo). Ce document rapporte des faits sourcés et quelques calculs ; il ne tranche rien. Sources consultées le 9 décembre 2026, chez les éditeurs eux-mêmes : les offres gratuites changent souvent, à revérifier au moment de choisir. Les propos des éditeurs sont résumés en français, avec le lien vers la page lue ; ce qui est une déduction ou un calcul est signalé comme tel. Aucun compte n'a été créé et aucun e-mail envoyé : rien ici n'a été constaté sur un vrai message, sauf celui de Brevo déjà reçu.

## La question

Existe-t-il un envoyeur d'e-mails gratuit durablement, avec lequel le Worker du jeu peut envoyer à n'importe quel joueur un Code de connexion à 6 chiffres, sans pixel de suivi ni lien réécrit ?

Un **pixel de suivi** est une image invisible d'un point, ajoutée à l'e-mail : quand elle se charge, l'envoyeur sait que le message a été ouvert. Elle ne peut vivre que dans un e-mail en HTML (mis en forme, comme une page web). Un e-mail en **texte seul** ne peut pas en contenir, à condition que l'envoyeur ne le transforme pas en HTML.

## En bref : oui, mais pas avec Brevo gratuit

Brevo réserve le retrait du pixel à son offre Enterprise. Plusieurs envoyeurs européens gratuits envoient un vrai texte seul, ou n'activent le suivi que si on le demande. Trois ressortent :

1. **Sweego** (France) : 100 e-mails par jour, sans carte bancaire. Le plus proche du besoin.
2. **Scaleway** (France) : la promesse écrite la plus nette : ni pixel, ni lien réécrit, pour personne. 300 e-mails gratuits par mois, puis 0,25 € les 1 000 ; un moyen de paiement est exigé.
3. **AhaSend** (Pays-Bas) : 1 000 e-mails par mois, sans carte, la documentation la plus complète.

**Le compromis à connaître :** aucune offre gratuite durable et sans pixel parmi celles étudiées ne tient 250 envois par jour tous les jours, le plafond fixé dans l'ADR. La plus large est celle de Mailjet : 200 par jour. Il faudrait donc abaisser ce plafond, ou accepter de payer quelques centimes chez Scaleway.

## L'essentiel

- **Garder Brevo gratuit sans pixel : non.** Le réglage existe dans l'API (`removeTrackingPixel`), mais il est réservé aux offres Enterprise ; pour les autres comptes, il est accepté puis ignoré ([API Brevo](https://developers.brevo.com/reference/send-transac-email)).
- **Texte seul : il suffit presque partout.** Sweego, AhaSend, Lettermint, Mailgun et Zoho écrivent que leur pixel ne va que dans les e-mails HTML. Brevo est l'exception, parce qu'il convertit le texte en HTML.
- **En-tête de désabonnement (`List-Unsubscribe`, qui fait apparaître un bouton « Se désabonner » dans la messagerie) :** Sweego ne l'ajoute pas aux envois transactionnels ; AhaSend le réserve au marketing. Chez Scaleway, les en-têtes partent tels quels.
- **Tous les candidats retenus ont une API HTTP** : un simple `fetch` depuis le Worker. Pas besoin de SMTP. Il resterait possible : les Workers ouvrent des connexions TCP, et seul le port 25 est interdit ([sockets TCP](https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/)).
- **Cloudflare : toujours payant pour écrire aux joueurs.** Sur l'offre gratuite, on ne peut écrire qu'aux adresses vérifiées de son propre compte ([tarifs](https://developers.cloudflare.com/email-service/platform/pricing/), page du 24 novembre 2026).
- **Les boîtes e-mail ordinaires ne conviennent pas** (OVHcloud, Infomaniak, Proton, Gmail) : voir plus bas.

## Tableau comparatif

Plafond du jeu : 250 par jour, soit 7 500 sur 30 jours (calcul).

| Envoyeur | Gratuit durable | Carte | Suivi des ouvertures | Société, données | Contenu gardé |
| --- | --- | --- | --- | --- | --- |
| **Sweego** | 100/jour | Non | Par domaine, à activer ; jamais sur du texte seul | France, France | Non documenté (journaux : 7 jours) |
| **Scaleway** | 300/mois, puis 0,25 € HT les 1 000 | Carte ou prélèvement SEPA | N'existe pas | France, France | Effacé dès la remise ; sauvegardes chiffrées 7 jours |
| **AhaSend** | 1 000/mois | Non | Coupé par défaut ; jamais sur du texte seul | Pays-Bas, UE (et Norvège) | 1 à 7 jours, réglable |
| **Lettermint** | 300/mois | Non | Coupé par défaut | Pays-Bas, UE | 28 jours, fixe |
| **Mailjet** | 200/jour et 6 000/mois | Non | Se coupe par message ou pour le compte | France (groupe suédois Sinch), UE, avec des sous-traitants américains | Non documenté |
| Maileroo | 3 000/mois | Non | **Activé** par défaut ; se coupe par message | Australie, serveurs dans l'UE | Jusqu'à 14 jours |
| Mailtrap | 150/jour et 4 000/mois | Non | **Activé** par défaut ; se coupe par domaine | États-Unis, ou Irlande pour un compte « EU » | 3 jours |
| Resend | 100/jour et 3 000/mois | Non vérifié | Coupé par défaut | États-Unis, données aux États-Unis | 30 jours (garde des données, selon les tarifs) |
| Brevo (actuel) | 300/jour | Non | **Toujours présent** hors Enterprise | France, UE | Non vérifié |

## Les trois meilleurs candidats

### Sweego

- **Offre gratuite :** 100 e-mails par jour, journaux gardés 7 jours ([tarifs](https://www.sweego.io/pricing)), sans carte bancaire ([e-mails transactionnels](https://www.sweego.io/transactional-emails)). Aucune durée limite annoncée, et aucun plafond mensuel affiché. Aucune mention de logo ajouté.
- **Suivi :** il se règle par domaine ; il faut l'activer et ajouter un enregistrement DNS dédié ([suivi des e-mails](https://learn.sweego.io/docs/tracking/email_tracking)). J'en déduis qu'il est coupé tant qu'on n'y touche pas ; la documentation ne l'écrit pas en toutes lettres. Pour nous, le point décisif est ailleurs : Sweego écrit qu'un message sans partie HTML ne porte pas de pixel ([ouvertures](https://learn.sweego.io/docs/tracking/email_opens)).
- **Désabonnement :** l'en-tête n'est pas ajouté quand l'envoi est de type `transac`, et aucun autre réglage ne le déclenche ([List-Unsubscribe](https://learn.sweego.io/docs/emails/headers/list_unsub)).
- **API :** champ `message-txt` seul accepté, les exemples officiels l'utilisent ainsi ([envoyer par l'API](https://learn.sweego.io/docs/sending/how_to_send_email_by_api)).
- **Domaine :** deux enregistrements CNAME, avec un [guide pour Cloudflare](https://learn.sweego.io/docs/emails/dns_records_cloudflare). Sweego demande un **sous-domaine** (par exemple `envoi.duelcarbone.fr`) plutôt que le domaine nu.
- **Exclusion automatique :** une adresse inexistante est bloquée 90 jours ; cette liste n'est pas encore consultable ([liste d'exclusion](https://learn.sweego.io/docs/emails/suppression_list)).
- **Société et données :** société et centres de données en France, selon Sweego ([accueil](https://www.sweego.io/)). Le pied de page du site renvoie à un accord de traitement (DPA) et à une liste de sous-traitants.
- **Accord de traitement (DPA) :** il existe, au nom de la société française Mindbaz, qui édite Sweego. Tout nouveau sous-traitant est annoncé 30 jours à l'avance ([copie du 14 novembre 2026](https://web.archive.org/web/20261114104720/https://www.sweego.io/data-privacy-agreement-dpa)). Il ne donne pas de durée de garde pour le corps des e-mails.
- **Ce qui manque :** le site vitrine `www.sweego.io` ne répondait pas le soir du 9 décembre, alors que l'application, l'API et la documentation répondaient. Les tarifs et le DPA ont donc été relus sur des copies d'Internet Archive ; la liste des sous-traitants et les conditions de vente restent à lire. Non documentés : la durée de garde du corps de l'e-mail, et ce qui arrive au 101e envoi du jour.

### Scaleway Transactional Email

- **Sans pixel, par écrit :** le service « does not add tracking pixels, rewrite links, track clicks ». Les en-têtes et le corps partent tels quels, en dehors d'en-têtes techniques qui identifient le domaine ([confidentialité du service](https://www.scaleway.com/en/docs/transactional-email/reference-content/data-privacy/), octobre 2026). Rien à régler, rien à oublier.
- **Prix :** offre Essential, sans abonnement : 300 e-mails gratuits par mois, puis 0,25 € HT les 1 000 ([tarifs](https://www.scaleway.com/en/pricing/managed-services/)). Seul le dépassement est facturé : 305 envois, 5 payés ([FAQ](https://www.scaleway.com/en/docs/transactional-email/faq/)).
- **Ce que cela coûterait (calcul, HT) :** 1 000 envois dans le mois, environ 0,18 € ; 3 000, environ 0,68 € ; le plafond de 250 par jour atteint tous les jours, 1,80 €.
- **Moyen de paiement obligatoire :** il faut l'enregistrer avant de commander quoi que ce soit : carte bancaire ou prélèvement SEPA ([facturation](https://www.scaleway.com/en/docs/billing/how-to/add-payment-method/)). C'est le point qui heurte la préférence « pas de paiement ».
- **Quotas :** 10 000 e-mails par mois par défaut, sans quota horaire ; les nouveaux clients peuvent avoir des limites plus strictes au départ ([limites](https://www.scaleway.com/en/docs/transactional-email/reference-content/tem-capabilities-and-limits/)). Aucune limite journalière n'y est annoncée.
- **Contenu :** effacé dès que le serveur du destinataire accepte l'e-mail, ou après 36 h d'échecs ; sauvegardes chiffrées gardées 7 jours. En revanche, l'adresse du joueur et l'objet restent **tant que le domaine est actif** (une réduction est annoncée pour 2027). Conséquence (déduction) : ne pas écrire le Code dans l'objet, et le dire dans les Mentions légales.
- **Données :** stockées et traitées en France, sans sous-traitant dédié au contenu ; DPA disponible (même page de confidentialité).
- **API :** champ `text`, avec `html` facultatif ([API](https://www.scaleway.com/en/developers/api/transactional-email/)). SPF, DKIM, DMARC et MX sont demandés pour le domaine ([démarrage](https://www.scaleway.com/en/docs/transactional-email/quickstart/)).
- **Exclusion automatique :** les adresses inexistantes ou pleines sont bloquées, avec déblocage manuel possible ([listes de blocage](https://www.scaleway.com/en/docs/transactional-email/how-to/manage-blocklists/)).

### AhaSend

- **Offre gratuite :** 1 000 e-mails par mois, sans carte et sans date de fin tant qu'on reste sous ce quota ([tarifs](https://ahasend.com/pricing)). Aucun plafond journalier annoncé pour le transactionnel. Cela fait 33 par jour en moyenne (calcul) : c'est la vraie limite.
- **Suivi :** coupé par défaut, et impossible sur un e-mail en texte seul ([ouvertures](https://ahasend.com/docs/tracking/open-tracking)). Il se coupe aussi message par message, même sur l'offre gratuite ; AhaSend conseille de le laisser coupé pour les codes de connexion ([suivi et garde par message](https://ahasend.com/docs/send-api/tracking-and-retention)).
- **Désabonnement :** en-tête ajouté aux domaines marketing, ou si l'on utilise sa variable de désabonnement ([en-têtes](https://ahasend.com/docs/send-api/custom-headers)). Un Code de connexion n'est pas concerné.
- **API :** `text_content` ou `html_content`, l'un des deux suffit ([créer un message](https://ahasend.com/docs/api-reference/messages/create-message)). Trois domaines, SPF, DKIM et DMARC obligatoires.
- **Contenu :** gardé 7 jours par défaut, réglable jusqu'à 1 jour sur l'offre gratuite ; 0 jour est réservé au payant, sur accord ([durées de garde](https://ahasend.com/docs/retention)). Le Code ne vaut que 10 minutes : 1 jour suffit (déduction).
- **Société et données :** AhaSend B.V., Amsterdam ; données des messages gardées dans l'UE ([faits et limites](https://ahasend.com/docs/facts)). Le [DPA](https://ahasend.com/dpa) est public et nomme les sous-traitants : Allemagne, Finlande, Bulgarie, France, Norvège (hors UE, mais dans l'Espace économique européen), et un service britannique pour les seules campagnes.
- **À savoir :** le DPA prévoit une analyse par modèle de langage, hébergée en France chez Scaleway, pour détecter les abus. Il faudrait le mentionner aux joueurs si le contenu est concerné (à préciser avec AhaSend).

## Les autres candidats sérieux

### Lettermint : très propre, mais petit

300 e-mails par mois, sans carte, utilisable en production sans limite de durée ([tarifs](https://lettermint.co/pricing)). Suivi coupé par défaut, réglable aussi message par message ([suivi](https://lettermint.co/docs/platform/emails/tracking/introduction)). Société néerlandaise, e-mails traités dans l'UE ([sous-traitants](https://lettermint.co/subprocessors)). Deux réserves : le contenu est gardé 28 jours, réglable seulement sur l'offre Pro ([garde](https://lettermint.co/docs/platform/emails/data-retention)), et un formulaire de conformité est examiné avant de pouvoir écrire à des inconnus ([vérification](https://lettermint.co/docs/platform/onboarding/compliance-verification)). Au-delà de 300, l'offre suivante coûte 10 € par mois.

### Mailjet : le plus gros quota

200 par jour et 6 000 par mois, sans carte ([tarifs](https://www.mailjet.com/pricing/)). C'est le plus proche des 250 par jour. Le suivi se coupe message par message avec `TrackOpens: "disabled"` et `TrackClicks: "disabled"` ([API v3.1](https://dev.mailjet.com/docs/email-api/send-api-v3/send-api-v3-to-31)), et `TextPart` seul est accepté ([envoi simple](https://dev.mailjet.com/docs/email-api/send-api-v31/send-basic-email)). Aucune restriction de ces réglages à une offre payante n'a été trouvée, mais la documentation ne garantit pas non plus leur présence sur l'offre gratuite.

Restent flous : l'ajout d'un `List-Unsubscribe` aux envois transactionnels (les pages de Mailjet parlent d'un ajout par défaut sans distinguer), la durée de garde du contenu, et les sous-traitants. Les centres de données sont en Allemagne et en Belgique, chez Google Cloud France, mais la [liste de Sinch](https://sinch.com/legal/data-protection-agreement-sub-processors/) cite aussi des sociétés américaines pour le support. L'aide en ligne de Mailjet refuse la lecture automatique : je n'en ai vu que des extraits.

### Maileroo et Mailtrap : le pixel est à couper soi-même

- **Maileroo :** 3 000 par mois, sans carte ([tarifs](https://maileroo.com/pricing)). Suivi activé d'office sur chaque e-mail ([aide](https://maileroo.com/help/how-do-i-enable-disable-click-open-tracking)), mais un champ `tracking: false` le coupe et `plain` seul est accepté ([API](https://maileroo.com/docs/api-reference/emails/send-email)). Société australienne, serveurs dans l'UE, plusieurs sous-traitants américains ([DPA](https://maileroo.com/legal/data-processing-addendum)), contenu gardé jusqu'à 14 jours ([confidentialité](https://maileroo.com/legal/privacy-policy)).
- **Mailtrap :** 150 par jour et 4 000 par mois, sans carte, corps des e-mails gardé 3 jours ([tarifs](https://mailtrap.io/pricing/)). Suivi des ouvertures activé par défaut, avec un interrupteur par domaine ([suivi](https://docs.mailtrap.io/email-live-sending/advanced/tracking-settings-opens-and-clicks-tracking)). Société américaine, sauf pour les comptes créés dans la région « EU », rattachés à une société irlandaise ([DPA](https://mailtrap.io/dpa/)). Non vérifié : cette région est-elle ouverte à l'offre gratuite ?

### Resend : propre, mais aux États-Unis

100 par jour et 3 000 par mois ([quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits)), suivi coupé par défaut pour tous les domaines ([suivi](https://resend.com/docs/dashboard/domains/tracking)). Mais toutes les données du compte sont stockées aux États-Unis, quelle que soit la région d'envoi choisie ([régions](https://resend.com/docs/dashboard/domains/regions)). L'ADR l'a déjà écarté pour cette raison, qui tient toujours.

### Écartés

| Envoyeur | Pourquoi |
| --- | --- |
| [Cloudflare Email Service](https://developers.cloudflare.com/email-service/platform/pricing/) | Payant pour écrire aux joueurs |
| [Amazon SES](https://aws.amazon.com/ses/pricing/) | Pas d'offre gratuite durable : des crédits de bienvenue, à utiliser sous 12 mois |
| [Zoho ZeptoMail](https://www.zoho.com/cpaas/pricing.html) (devenu Zoho CPaaS) | Un seul crédit gratuit de 10 000 e-mails, valable 6 mois |
| [SendGrid](https://www.twilio.com/en-us/sendgrid/pricing) | Seul un essai gratuit est annoncé |
| [Postmark](https://postmarkapp.com/pricing) | Gratuit durable, mais 100 par mois |
| [MailerSend](https://www.mailersend.com/pricing) | 500 par mois, carte bancaire exigée même pour le gratuit |
| [Plunk](https://www.useplunk.com/pricing) | 1 000 par mois, mais la marque Plunk est ajoutée aux e-mails |
| [Mailgun](https://www.mailgun.com/pricing/) | 100 par jour ; même groupe que Mailjet, qui offre le double |
| [SMTP2GO](https://www.smtp2go.com/blog/know-your-sending-limits/) | 1 000 par mois et 200 par jour ; réglage du suivi non documenté dans les pages lisibles ; [inscription](https://www.smtp2go.com/pricing/) refusée avec une adresse Gmail |
| Tipimail | L'adresse des tarifs renvoie vers une autre société, sans offre gratuite durable visible |

Repérés en chemin, non étudiés à fond : [Epostix](https://epostix.com/) (3 000 par mois et 100 par jour, hébergé chez Hetzner dans l'UE) et [Lettr](https://lettr.com/pricing/) (mêmes quotas). Je n'ai pas trouvé leur réglage du suivi. [Tratto](https://tratto.email/en) est en bêta sur invitation.

### Les boîtes e-mail ordinaires

- **OVHcloud :** les boîtes ordinaires ne sont pas conçues pour l'envoi en volume, e-mails transactionnels compris ; OVHcloud renvoie vers un service spécialisé ([bonnes pratiques](https://docs.ovhcloud.com/en/guides/web-cloud/web-hosting/email-sending-best-practices)). Environ 200 par heure et par compte : techniquement possible, mais pas prévu pour cela.
- **Infomaniak :** 200 par 24 h sur les offres gratuites, quel que soit le logiciel ([limites](https://www.infomaniak.com/en/support/faq/2065/understanding-the-limits-on-outgoing-emails-per-24-hours)). Conditions d'un usage par programme : non vérifiées.
- **Proton :** l'envoi par une application est prévu, mais réservé aux offres payantes avec domaine personnalisé ([SMTP](https://proton.me/support/smtp-submission)).
- **Gmail :** environ 500 par jour ([limites](https://support.google.com/mail/answer/22839?hl=en)). Le [règlement](https://support.google.com/mail/answer/16734397) n'interdit l'automatisation que si elle trompe les utilisateurs. Envoyer avec une adresse `@duelcarbone.fr` signée par DKIM n'a pas été vérifié.

## Peut-on garder Brevo ?

**Pas en restant gratuit, si l'on veut un e-mail sans pixel.** Les trois défauts constatés sur le vrai e-mail sont le fonctionnement normal de Brevo, pas une erreur de notre part.

- **Le pixel :** depuis le 29 octobre 2026, `removeTrackingPixel: true` envoie un e-mail sans pixel, mais pour Enterprise seulement ; ailleurs, le pixel est ajouté comme d'habitude ([journal des changements](https://developers.brevo.com/changelog)). Attention au piège : l'API accepte le champ sans erreur et l'ignore.
- **Demander au support :** Brevo répondait déjà en 2024 que couper le suivi se fait sur demande, pour les clients Enterprise ([forum, réponse de Brevo](https://community.brevo.com/t/no-way-to-disable-by-option-tracking-in-transactional-e-mail/201/28)).
- **Anonymiser, oui :** un réglage du compte (Settings > Automations > Transactional emails > Tracking) détache les ouvertures des personnes. **L'image reste dans l'e-mail** ; seul son usage change. Aucune restriction d'offre n'a été trouvée. Source : [aide de Brevo](https://help.brevo.com/hc/en-us/articles/11643306229906), lue par extraits de moteur de recherche, car le site refuse la lecture automatique.
- **Le texte seul :** pas de solution connue. Un employé de Brevo a fait l'essai et conclu que ce n'était sans doute pas possible. Envoyer `htmlContent` **et** `textContent` ajoute une vraie partie texte, mais le pixel reste dans la partie HTML ([forum, février 2024](https://community.brevo.com/t/brevo-transactional-emails-simple-smtp-relay-forces-content-type-of-text-html/672)). Le message reçu par Fabien montre que la conversion a toujours lieu.
- **Le `List-Unsubscribe` :** ajouté d'office ; le remplacer est aussi réservé à Enterprise ([forum, réponse de Brevo](https://community.brevo.com/t/header-of-transactional-emails-with-no-unsubscribe-links-are-wrongly-still-unsubscribable/1251)). C'est plus gênant qu'il n'y paraît : des clients y rapportent que des personnes s'étant désabonnées ne reçoivent plus leurs e-mails de mot de passe. Un joueur pourrait donc se priver de ses Codes sans le comprendre (déduction).

**Si Brevo était gardé malgré tout :** activer l'anonymisation, envoyer les deux versions du contenu, et dire dans les Mentions légales qu'une image de suivi anonyme est présente.

## Comment choisir

La décision revient à Fabien. Les questions qui départagent :

- **Accepter de laisser une carte bancaire ou un prélèvement ?** Si oui, Scaleway est le plus simple à défendre auprès des joueurs : sans pixel par principe, contenu effacé aussitôt, tout en France, et il supporte le plafond de 250 par jour pour 1,80 € par mois au pire.
- **Zéro paiement ?** Sweego, en abaissant le plafond du jeu sous 100 par jour (et les alertes en proportion), une fois précisée la durée de garde du contenu.
- **Préférer la documentation la plus claire, avec un petit volume ?** AhaSend. Il faudrait ajouter un plafond **mensuel** au plafond journalier : à 250 par jour, les 1 000 du mois partiraient en 4 jours (calcul).

Dans tous les cas, mettre l'appel à l'envoyeur derrière une seule petite fonction du serveur permettrait d'en changer sans toucher au reste. Changer d'envoyeur demande aussi de revoir l'ADR 0009 et la page Mentions légales (nom du sous-traitant, pays, durées).

## Ce qui reste à essayer en vrai

La documentation de Brevo ne disait pas clairement ce que le vrai e-mail a montré. Le même essai s'impose donc pour l'envoyeur choisi :

1. Créer le compte (à faire par Fabien) et noter ce qui est demandé : validation, délai, carte.
2. Vérifier le domaine ou le sous-domaine dans le DNS de Cloudflare. Ne pas activer de domaine de suivi. Garder un seul enregistrement SPF par nom : ajouter à l'existant plutôt qu'en créer un second.
3. Envoyer un Code en texte seul vers Gmail, Outlook et iCloud, puis ouvrir la **source** du message (dans Gmail : « Afficher l'original ») et contrôler :
   - `Content-Type: text/plain`, et aucune partie `text/html` ;
   - aucune balise `<img`, aucune adresse web que nous n'avons pas écrite ;
   - pas de `List-Unsubscribe` ;
   - SPF, DKIM et DMARC à `PASS`, avec une signature DKIM au nom de `duelcarbone.fr` ;
   - l'arrivée en boîte de réception, et le délai.
4. Regarder dans le tableau de bord ce que l'envoyeur garde : le corps, donc le Code, y est-il lisible, et combien de temps ?
5. Demander par écrit ce qui manque. Pour Sweego : la garde du corps des e-mails, la validation du compte et le comportement au-delà de 100 par jour.

## Ce qui n'a pas pu être vérifié

- **Sweego :** conditions générales et liste des sous-traitants (site vitrine injoignable pendant la recherche) ; durée de garde du corps des e-mails.
- **Aides en ligne de Brevo, Mailjet et SMTP2GO :** elles refusent la lecture automatique ; lues seulement par extraits, ou pas du tout.
- **Validation des comptes :** seules Lettermint et Mailtrap décrivent leur examen de départ. Les autres peuvent en avoir un sans le documenter.
- **Arrivée en boîte de réception :** aucune page d'éditeur ne peut la prouver ; seul l'essai le dira.

## Sources

Toutes consultées le 9 décembre 2026.

- **Brevo :** [API d'envoi](https://developers.brevo.com/reference/send-transac-email), [journal des changements](https://developers.brevo.com/changelog), [tarifs](https://www.brevo.com/pricing/), forum officiel ([suivi](https://community.brevo.com/t/no-way-to-disable-by-option-tracking-in-transactional-e-mail/201/28), [texte seul](https://community.brevo.com/t/brevo-transactional-emails-simple-smtp-relay-forces-content-type-of-text-html/672), [désabonnement](https://community.brevo.com/t/header-of-transactional-emails-with-no-unsubscribe-links-are-wrongly-still-unsubscribable/1251)).
- **Sweego :** [tarifs](https://www.sweego.io/pricing), [suivi](https://learn.sweego.io/docs/tracking/email_tracking), [ouvertures](https://learn.sweego.io/docs/tracking/email_opens), [List-Unsubscribe](https://learn.sweego.io/docs/emails/headers/list_unsub), [API](https://learn.sweego.io/docs/sending/how_to_send_email_by_api), [journaux](https://learn.sweego.io/docs/logs/email/sending).
- **Scaleway :** [confidentialité](https://www.scaleway.com/en/docs/transactional-email/reference-content/data-privacy/), [tarifs](https://www.scaleway.com/en/pricing/managed-services/), [FAQ](https://www.scaleway.com/en/docs/transactional-email/faq/), [limites](https://www.scaleway.com/en/docs/transactional-email/reference-content/tem-capabilities-and-limits/), [moyen de paiement](https://www.scaleway.com/en/docs/billing/how-to/add-payment-method/).
- **AhaSend :** [tarifs](https://ahasend.com/pricing), [faits et limites](https://ahasend.com/docs/facts), [ouvertures](https://ahasend.com/docs/tracking/open-tracking), [garde](https://ahasend.com/docs/retention), [DPA](https://ahasend.com/dpa).
- **Lettermint :** [tarifs](https://lettermint.co/pricing), [suivi](https://lettermint.co/docs/platform/emails/tracking/introduction), [garde](https://lettermint.co/docs/platform/emails/data-retention), [DPA](https://lettermint.co/dpa).
- **Mailjet :** [tarifs](https://www.mailjet.com/pricing/), [API v3.1](https://dev.mailjet.com/docs/email-api/send-api-v3/send-api-v3-to-31), [sous-traitants de Sinch](https://sinch.com/legal/data-protection-agreement-sub-processors/).
- **Cloudflare :** [tarifs d'Email Service](https://developers.cloudflare.com/email-service/platform/pricing/), [limites](https://developers.cloudflare.com/email-service/platform/limits/), [sockets TCP](https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/).
- Les sources des autres envoyeurs sont liées dans leur passage.
