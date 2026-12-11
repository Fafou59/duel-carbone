-- Le Compte facultatif (ADR 0009, issue 163, lot 2) : les Comptes, les Codes de connexion en cours, les Connexions
-- des appareils, et les compteurs d'envois qui protègent les boîtes e-mail (et le quota de Brevo).
--
-- Ni Code ni jeton de Connexion n'est gardé tel quel : seulement leur empreinte (SHA-256). Si la base fuyait, on
-- n'y trouverait aucun ticket utilisable (cours apprentissage/comptes, leçon 1). L'adresse e-mail, elle, est en
-- clair : il faut bien pouvoir y envoyer le Code.
--
-- Cette migration ajoute des tables sans toucher aux autres (règle « ajouter sans casser », wrangler.jsonc).

-- Un Compte. Il est désigné par son numéro interne, jamais par l'adresse e-mail (ADR 0009) : changer d'adresse, au
-- lot 4, ne touchera ainsi à rien d'autre. La Progression s'y ajoutera au lot 3.
CREATE TABLE comptes (
  numero INTEGER PRIMARY KEY,
  -- Normalisée (minuscules, sans espace) : une adresse, un seul Compte.
  adresse TEXT NOT NULL UNIQUE,
  -- Le jour (à Paris, AAAA-MM-JJ) de la création, et celui de la dernière Connexion ou visite connectée : le jour
  -- seulement, pas l'heure. Il servira à effacer les Comptes après 2 ans sans Connexion (lot 4).
  cree_le TEXT NOT NULL,
  derniere_connexion TEXT NOT NULL
);

-- Le Code de connexion en cours d'une adresse : un seul à la fois (un nouveau remplace l'ancien), d'où la clé sur
-- l'adresse. L'adresse n'a pas forcément de Compte : il naît au premier Code juste. Une ligne vit 10 minutes au plus ;
-- celles qui ont expiré sont effacées chaque matin (serveur/compte.ts, nettoyerLesComptes).
CREATE TABLE codes_de_connexion (
  adresse TEXT NOT NULL PRIMARY KEY,
  -- Un sel tiré au hasard pour chaque Code, puis l'empreinte de « sel + Code ».
  sel TEXT NOT NULL,
  empreinte TEXT NOT NULL,
  -- L'instant d'expiration, en millisecondes depuis 1970 (10 minutes après l'envoi).
  expire_le INTEGER NOT NULL,
  -- Les essais déjà faits avec ce Code : 5 au plus.
  essais INTEGER NOT NULL DEFAULT 0
);

-- Les Connexions : un appareil relié à un Compte. Le cookie du navigateur porte le jeton ; la base n'en garde que
-- l'empreinte, comme un vestiaire qui note le numéro du ticket, sans garder de double du ticket (leçon 1).
CREATE TABLE connexions (
  empreinte TEXT NOT NULL PRIMARY KEY,
  compte INTEGER NOT NULL REFERENCES comptes (numero) ON DELETE CASCADE,
  -- Le jour de la dernière visite : la Connexion dure un an après elle (un an glissant).
  derniere_visite TEXT NOT NULL
);

-- « Déconnecter mes autres appareils » cherche toutes les Connexions d'un Compte.
CREATE INDEX connexions_par_compte ON connexions (compte);

-- Les e-mails de Code envoyés, par jour (à Paris) : pour chaque adresse (5 au plus), et pour tout le jeu sur la ligne
-- dont la clé est « * » (250 au plus). Des compteurs exacts, dans la base, et non dans le limiteur de Cloudflare, qui
-- compte à part dans chaque centre de données (leçon 2). Les lignes des jours passés sont effacées chaque matin.
CREATE TABLE envois_de_codes (
  jour TEXT NOT NULL,
  cle TEXT NOT NULL,
  envois INTEGER NOT NULL,
  PRIMARY KEY (jour, cle)
);

-- Les alertes déjà envoyées à Fabien (à 200, puis à 250 envois) : une fois chacune par jour, pas plus.
CREATE TABLE alertes_d_envois (
  jour TEXT NOT NULL,
  seuil INTEGER NOT NULL,
  PRIMARY KEY (jour, seuil)
);
