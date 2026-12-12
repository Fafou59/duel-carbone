/**
 * Remet un fichier au joueur, sans serveur : le navigateur fabrique le fichier en mémoire (un « Blob »), puis un lien
 * invisible, marqué « download », le télécharge. Sur iPhone, Safari propose de l'ouvrir ou de l'enregistrer dans Fichiers.
 */
export function telechargerUnFichier(nom: string, texte: string, type = 'application/json'): void {
  const adresse = URL.createObjectURL(new Blob([texte], { type: `${type};charset=utf-8` }))
  const lien = document.createElement('a')
  lien.href = adresse
  lien.download = nom
  lien.hidden = true
  document.body.append(lien)
  lien.click()
  lien.remove()
  // Le navigateur a besoin de l'adresse le temps de lancer le téléchargement : on la libère juste après.
  setTimeout(() => URL.revokeObjectURL(adresse), 1000)
}
