-- La Progression des Comptes (ADR 0009, issue 163, lot 3) : ce qu'un joueur connecté retrouve sur tous ses appareils.
--
-- Une ligne par Compte. Elle naît à la toute première synchronisation, avec le Joker offert : l'existence de la ligne
-- dit donc que ce Joker a été donné, et il ne peut pas l'être deux fois (serveur/progression.ts).
--
-- Cette migration ajoute une table sans toucher aux autres (règle « ajouter sans casser », wrangler.jsonc).
CREATE TABLE progressions (
  compte INTEGER PRIMARY KEY REFERENCES comptes (numero) ON DELETE CASCADE,
  -- Un repère tiré au hasard, que l'appareil retient : il sait ainsi à quel Compte appartient la Progression qu'il
  -- garde, et ne la mélange jamais à celle d'un autre. Ni l'adresse, ni le numéro du Compte (SQLite peut redonner le
  -- numéro d'un Compte supprimé).
  repere TEXT NOT NULL,
  -- Les faits, en JSON (src/domaine/progression.ts) : Parties du jour terminées et leur score, jours protégés, Jokers,
  -- records, Carnet. Sans les réponses.
  faits TEXT NOT NULL,
  -- Les réponses du dernier Duel du jour terminé, et leur jour (AAAA-MM-JJ, à Paris) : à part, pour que le ménage du
  -- matin puisse les effacer dès le lendemain sans relire les faits.
  jour_des_reponses TEXT,
  reponses TEXT,
  -- Augmente à chaque écriture. Un dépôt n'écrit que si la version n'a pas bougé depuis sa lecture : deux appareils
  -- qui déposent en même temps ne peuvent pas s'effacer l'un l'autre.
  version INTEGER NOT NULL DEFAULT 1
);
