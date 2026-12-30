import { COMPTE } from './compte.ts'

/**
 * Les quatre mails du Compte (ADR 0009) : le Code de connexion, le Code d'un changement d'adresse, l'avis envoyé à
 * l'ancienne adresse, et l'avis d'inactivité.
 *
 * Chaque mail est écrit une seule fois, en blocs, puis rendu deux fois : en texte et en HTML. Les messageries se
 * méfient d'un mail dont les deux versions ne disent pas la même chose ; avec une seule source, elles ne peuvent pas
 * s'écarter. La messagerie du joueur choisit celle qu'elle affiche.
 *
 * Pour rester bien reçus et tenir la promesse des Mentions légales (« aucune image », aucun lien suivi) :
 * - aucune image, même le logo : la charger dirait à un serveur que le mail a été ouvert, et beaucoup de messageries
 *   la bloquent. Le bandeau vert est une couleur de fond ;
 * - des liens vers duelcarbone.fr seulement, sans marque de provenance (« ?ref= ») ;
 * - rien de caché, ni police à télécharger, ni script.
 */

/** Un morceau de mail. `ton` : « fort » en gras, « discret » en gris ; ils ne changent rien au texte seul. */
type Bloc =
  | { type: 'paragraphe'; texte: string; ton?: 'fort' | 'discret' }
  | { type: 'code'; intro: string; code: string }
  | { type: 'bouton'; texte: string; adresse: string }

/** Un mail prêt à partir : son objet, et son contenu en deux versions. */
export type Mail = { objet: string; texte: string; html: string }

const SITE = 'https://duelcarbone.fr'
const NOM_DU_SITE = 'duelcarbone.fr'
/** La dernière ligne de tous nos mails, suivie de l'adresse du jeu. */
const SIGNATURE = 'Duel Carbone, le jeu des gestes du quotidien et de leur empreinte carbone'

// --- Le rendu en texte seul ---

function blocEnTexte(bloc: Bloc): string {
  switch (bloc.type) {
    case 'paragraphe':
      return bloc.texte
    case 'code':
      return `${bloc.intro} ${bloc.code}`
    case 'bouton':
      return `${bloc.texte} : ${bloc.adresse}`
  }
}

const enTexte = (blocs: Bloc[]) => [...blocs.map(blocEnTexte), `${SIGNATURE} (${NOM_DU_SITE})`].join('\n\n')

// --- Le rendu en HTML ---

/**
 * Rend un texte inoffensif dans du HTML. L'avis de changement cite une adresse tapée par un joueur : sans cela, elle
 * pourrait glisser une image ou un lien dans un mail signé Duel Carbone.
 */
const echapper = (texte: string) =>
  texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const POLICE = "font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif"
/** Les couleurs du jeu en mode clair (src/index.css), recopiées : un mail ne peut pas lire la feuille de style du jeu. */
const VERT = '#1f6f50'
const ENCRE = '#1d2320'
const DISCRET = '#5d665f'
/**
 * Les fonds : blanc, et un vert très pâle sous le Code. Pas le beige du jeu : en mode sombre, des applications (Proton
 * Mail sur téléphone, vu le 30/12/2026) ignorent MODE_SOMBRE et assombrissent elles-mêmes nos couleurs claires en
 * gardant leur teinte. Le beige y devenait marron ; le blanc prend le fond de l'application, et le vert reste vert.
 */
const FOND = '#ffffff'
const FOND_DU_CODE = '#ecf7f1'
/** Le filet qui dessine la carte, puisqu'elle est du même blanc que le fond. */
const FILET = '#cfdcd5'

/** Le mode sombre, pour les messageries qui le comprennent ; les autres gardent les couleurs claires ou les adaptent. */
const MODE_SOMBRE = [
  '@media (prefers-color-scheme: dark){',
  '.fond,.case{background:#141816!important}',
  '.carte{background:#1e2421!important;border-color:#1e2421!important}',
  '.encre{color:#ecefe9!important}',
  '.discret{color:#a7b0a8!important}',
  '.lien{color:#4fbf8c!important}',
  '}',
].join('')

function paragraphe(html: string, { discret = false, style = '' } = {}): string {
  const couleur = discret ? DISCRET : ENCRE
  return `<p class="${discret ? 'discret' : 'encre'}" style="margin:0 0 14px;${POLICE};font-size:16px;line-height:1.5;color:${couleur};${style}">${html}</p>`
}

function blocEnHtml(bloc: Bloc): string {
  switch (bloc.type) {
    case 'paragraphe': {
      const texte = echapper(bloc.texte)
      return paragraphe(bloc.ton === 'fort' ? `<strong>${texte}</strong>` : texte, { discret: bloc.ton === 'discret' })
    }
    case 'code':
      // Le Code d'un seul tenant, sans espace : un appui long le sélectionne en entier. L'air entre les chiffres n'est
      // que du style (letter-spacing) ; text-indent rend à gauche celui qui suit le dernier chiffre, pour le centrer.
      return (
        paragraphe(echapper(bloc.intro), { style: 'text-align:center;margin-bottom:10px' }) +
        `<p class="case encre" style="margin:0 0 20px;padding:14px 0;border-radius:10px;background:${FOND_DU_CODE};text-align:center;${POLICE};font-size:38px;line-height:1.2;font-weight:800;letter-spacing:6px;text-indent:6px;color:${ENCRE}">${echapper(bloc.code)}</p>`
      )
    case 'bouton':
      // Un tableau d'une case plutôt qu'un simple lien : Outlook ne sait colorer que la case.
      return (
        '<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:6px auto 20px"><tr>' +
        `<td bgcolor="${VERT}" style="background:${VERT};border-radius:12px">` +
        `<a href="${echapper(bloc.adresse)}" style="display:inline-block;padding:13px 24px;${POLICE};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none">${echapper(bloc.texte)}</a>` +
        '</td></tr></table>'
      )
  }
}

/**
 * La mise en page : un bandeau vert, une carte, la signature. En tableaux et avec les styles écrits sur chaque élément,
 * car des messageries (Outlook sur Windows, surtout) ignorent les mises en page modernes. `width="480"` est pour
 * Outlook, qui ne connaît pas max-width.
 */
const enHtml = (blocs: Bloc[]) =>
  [
    '<!doctype html><html lang="fr"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="color-scheme" content="light dark">',
    // Sans cette ligne, un iPhone prend le Code pour un numéro de téléphone et en fait un lien.
    '<meta name="format-detection" content="telephone=no">',
    `<title>Duel Carbone</title><style>${MODE_SOMBRE}</style></head>`,
    `<body class="fond" style="margin:0;padding:0;background:${FOND}">`,
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>',
    `<td class="fond" align="center" bgcolor="${FOND}" style="background:${FOND};padding:20px 12px">`,
    '<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="width:100%;max-width:480px">',
    `<tr><td align="center" bgcolor="${VERT}" style="background:${VERT};border-radius:14px 14px 0 0;padding:16px;${POLICE};font-size:21px;font-weight:800;color:#ffffff">Duel Carbone</td></tr>`,
    `<tr><td class="carte" bgcolor="${FOND}" style="background:${FOND};border:1px solid ${FILET};border-top:0;border-radius:0 0 14px 14px;padding:26px 21px 10px">`,
    ...blocs.map(blocEnHtml),
    '</td></tr><tr><td align="center" style="padding:18px 10px 4px">',
    paragraphe(`${SIGNATURE}<br><a class="lien" href="${SITE}" style="color:${VERT}">${NOM_DU_SITE}</a>`, {
      discret: true,
      style: 'margin:0;font-size:13px;text-align:center',
    }),
    '</td></tr></table></td></tr></table></body></html>',
  ].join('\n')

const composer = (objet: string, blocs: Bloc[]): Mail => ({ objet, texte: enTexte(blocs), html: enHtml(blocs) })

// --- Les quatre mails ---

/** Ce que disent les deux mails qui portent un Code, après lui. */
const consignes = (sansCeCode: string): Bloc[] => [
  { type: 'paragraphe', texte: `Recopie-le dans le jeu. Il est valable ${COMPTE.minutesDuCode} minutes.` },
  { type: 'paragraphe', ton: 'fort', texte: 'Ne donne ce code à personne. Duel Carbone ne te le demandera jamais.' },
  { type: 'paragraphe', ton: 'discret', texte: `Tu n'as rien demandé ? Ignore ce mail : sans ce code, ${sansCeCode}.` },
]

/**
 * Le mail du Code de connexion. Le Code est aussi dans l'objet : il se lit dans la notification, sans ouvrir le mail.
 * L'envoyeur garde les objets, mais ce Code ne vaut plus rien au bout de 10 minutes, ou dès qu'il a servi (ADR 0009,
 * mise à jour du 30/12/2026).
 */
export const mailDuCode = (code: string): Mail =>
  composer(`Ton code de connexion : ${code}`, [
    { type: 'code', intro: 'Ton code de connexion :', code },
    ...consignes('personne ne peut se connecter à ta place'),
  ])

/** Le mail du Code envoyé à la nouvelle adresse, pour un changement d'adresse. */
export const mailDuChangement = (code: string): Mail =>
  composer(`Ton code pour changer d'adresse : ${code}`, [
    { type: 'code', intro: 'Ton code pour relier cette adresse à ton compte Duel Carbone :', code },
    ...consignes('rien ne change'),
  ])

/**
 * Une adresse à demi cachée, pour l'avis envoyé à l'ancienne adresse : « f•••@exemple.fr ». Assez pour que le
 * joueur s'y reconnaisse, pas assez pour qu'un mail lu par-dessus l'épaule livre la nouvelle adresse entière.
 */
function masquerAdresse(adresse: string): string {
  const arobase = adresse.lastIndexOf('@')
  return `${adresse.slice(0, 1)}•••${adresse.slice(arobase)}`
}

/** L'avis à l'ancienne adresse : ce qui a changé, et quoi faire si ce n'est pas le joueur. */
export const mailDeLAvisDeChangement = (nouvelleAdresse: string): Mail =>
  composer("L'adresse de ton compte Duel Carbone a changé", [
    { type: 'paragraphe', texte: `Ton compte Duel Carbone est maintenant relié à l'adresse ${masquerAdresse(nouvelleAdresse)}.` },
    { type: 'paragraphe', texte: "Tes codes de connexion partiront désormais à cette adresse. Ta progression n'a pas bougé." },
    {
      type: 'paragraphe',
      texte:
        "Ce n'est pas toi ? Sur un appareil encore connecté à ton compte, ouvre « Mon compte » : tu peux y remettre ton adresse ou supprimer ton compte. Sinon, écris-nous à l'adresse donnée dans les Mentions légales du jeu.",
    },
  ])

/** « 2028-12-14 » → « 14/12/2028 ». */
const enDate = (jour: string) => jour.split('-').reverse().join('/')

/**
 * L'avis d'inactivité, un mois avant la suppression : la date, et comment garder son compte (une simple visite). Le seul
 * mail avec un bouton, car ouvrir le jeu est justement ce qu'on propose. Il mène à « Mon compte » : un joueur déconnecté
 * y trouve le formulaire de connexion, sans lequel sa visite ne compterait pas.
 */
export const mailDeLAvisDInactivite = (jourDeSuppression: string): Mail =>
  composer('Ton compte Duel Carbone sera bientôt supprimé', [
    { type: 'paragraphe', texte: "Tu n'as pas ouvert Duel Carbone avec ton compte depuis bientôt 2 ans." },
    {
      type: 'paragraphe',
      texte: `Sans visite d'ici le ${enDate(jourDeSuppression)}, ton compte et ta progression seront supprimés, comme nous nous y sommes engagés : nous ne gardons pas les données dont personne ne se sert.`,
    },
    {
      type: 'paragraphe',
      texte:
        "Pour garder ton compte, il suffit d'ouvrir le jeu (duelcarbone.fr) sur un appareil connecté, ou de t'y reconnecter avec ton adresse. Rien d'autre à faire.",
    },
    { type: 'bouton', texte: 'Ouvrir Duel Carbone', adresse: `${SITE}/#compte` },
    { type: 'paragraphe', ton: 'discret', texte: 'Tu préfères laisser faire ? Ignore ce mail.' },
  ])
