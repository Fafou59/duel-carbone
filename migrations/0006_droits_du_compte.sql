-- Les droits du Compte (ADR 0009, issue 163, lot 4) : changer d'adresse, et les Comptes inactifs.
--
-- Deux colonnes ajoutées, sans rien retirer ni renommer (règle « ajouter sans casser », wrangler.jsonc) : le code
-- d'avant les ignore, et elles sont vides (NULL) dans les lignes qui existent déjà.

-- Le jour (à Paris, AAAA-MM-JJ) où l'avis « ton compte sera supprimé dans un mois » est parti. Vide tant qu'aucun avis
-- n'est parti, et vidé à chaque visite. Le ménage du matin ne supprime jamais un Compte dont l'avis n'est pas parti.
ALTER TABLE comptes ADD COLUMN avis_d_inactivite TEXT;

-- Un Code envoyé à une nouvelle adresse pour la relier à un Compte existant (changer d'adresse) : le numéro de ce
-- Compte. Vide pour un Code de connexion ordinaire. Un tel Code ne sert qu'à changer d'adresse : il ne peut ni ouvrir
-- de Connexion, ni créer de Compte.
ALTER TABLE codes_de_connexion ADD COLUMN pour_le_compte INTEGER;
