# Les marqueurs d'un texte écrit par une IA, en français d'abord

Recherche du ticket #157 (Les textes du jeu : moins de tournures IA, plus la voix de l'auteur). Sources consultées le 5 décembre 2026, puis complétées le 11 décembre sur trois points : le français (section 6), les textes courts d'interface (section 7), la voix d'un auteur (section 8). Ce document rapporte des faits sourcés et propose une grille de relecture ; il ne tranche rien sur les textes du jeu. Ce qui est une déduction, et non une citation, est signalé comme tel.

## La question

Quels indices trahissent un texte écrit par un grand modèle de langage (ChatGPT, Claude et les autres), en français en priorité, et lesquels ne prouvent rien ? Le but est d'avoir une grille courte pour relire les textes d'interface du jeu, des titres et boutons jusqu'aux phrases d'explication.

## Ce qui a été lu, et ce qui ne l'a pas été

**Lu en entier :**

- **Wikipédia en anglais, « [Wikipedia:Signs of AI writing](https://en.wikipedia.org/w/index.php?title=Wikipedia:Signs_of_AI_writing&oldid=1389557581) »**, révision 1389557581 du 4 décembre 2026 à 11 h 48 UTC (wikitexte complet). Plus sa sous-page « [Signs of AI writing/Style](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing/Style) », lue le 5 décembre 2026 (numéro de révision non relevé), qui détaille les marqueurs de mise en forme. Ces liens seront abrégés en « WP en » et « WP en, Style ».
- **Wikipédia en français, « [Aide:Identifier l'usage d'une IA générative](https://fr.wikipedia.org/w/index.php?title=Aide:Identifier_l%27usage_d%27une_IA_g%C3%A9n%C3%A9rative&oldid=240703969) »**, révision 240703969 du 25 octobre 2026 (wikitexte complet). Abrégée en « WP fr ».
- **Quatre articles sur arXiv**, en PDF : Kobak et al. (v5), Liang et al. 2024 (v4), Labbé, Labbé et Savoy (v1, la seule version déposée), Liang et al. 2023 (v3).
- **Un passage de la discussion de la page anglaise** (archive 4), sur la règle de trois.

**Ajouté le 11 décembre :** une vingtaine d'études et de guides officiels, ouverts et lus à la source. Ce qui a été lu de chacun est précisé dans la liste des sources.

**Pas lu directement le 5 décembre** (réseau fermé à ces sites ; contenu connu seulement par les extraits d'un moteur de recherche) : toute la presse (Ouest-France, Journal du Net, Next, The Conversation, TechCrunch…), la page d'OpenAI sur son détecteur, les fiches de l'OQLF sur les tirets et les guides de typographie. La version publiée de Labbé, Labbé et Savoy (Digital Scholarship in the Humanities) n'a pas été ouverte : les chiffres cités viennent de la prépublication arXiv.

## En bref

- **Wikipédia en anglais est la référence la plus riche, et elle est datée.** Elle range désormais plusieurs marqueurs connus parmi les « Historical indicators », fréquents chez les anciens modèles et devenus rares : le ton publicitaire (2023–2025), les résumés de fin de section, la variation de synonymes et la surabondance de tirets cadratins (« 2022–September 2026 »).
- **Wikipédia en français** a une page d'aide courte, centrée sur la forme et les sources, sans liste de mots.
- **Pour le français, une étude de corpus solide existe** (Labbé, Labbé et Savoy) : ChatGPT y emploie moins de verbes et de pronoms, plus de noms et d'adjectifs, « être » 30 % moins souvent, « devoir » deux fois plus souvent, « essentiel » deux fois plus souvent, et ses phrases ont des longueurs beaucoup moins variées que celles des présidents qu'il imite.
- **En français, l'IA délaisse les petits mots de l'oral.** « Ça », « quand », « on », « dire », « il faut » et la négation y sont nettement plus rares que chez les humains. Les garder, c'est déjà s'éloigner de l'IA (section 6).
- **Le tiret cadratin et le deux-points ne sont pas en excès en français** dans le seul corpus qui les compte. Le deux-points reste un signe dans les titres courts, mesuré en anglais (sections 6 et 7).
- **Une voix se reconnaît à des traits positifs** : un détail exact, un avis, des phrases inégales, une fin qui s'arrête. Ajouter de la familiarité ne suffit pas (section 8).
- **Aucun indice isolé ne prouve rien.** La page anglaise le répète et liste des « Ineffective indicators » ; détecteurs automatiques et lecteurs humains se trompent souvent.

## 1. Vocabulaire

### Ce que mesurent les études

- **Kobak et al., résumés biomédicaux.** Sur plus de 15 millions de résumés PubMed de 2010 à 2024, les auteurs montrent « an abrupt increase in the frequency of certain style words » après l'arrivée des LLM. Parmi les mots rares, le rapport entre fréquence observée et attendue atteint 28,0 pour « delves », 13,8 pour « underscores », 10,7 pour « showcasing » ; parmi les mots courants, l'écart est net pour « potential », « findings » et « crucial ». Sur les 379 mots de style en excès en 2024, 66 % sont des verbes et 14 % des adjectifs, alors que les excès des années Covid étaient presque tous des noms de contenu. Au moins 13,5 % des résumés de 2024 seraient passés par un LLM (jusqu'à 40 % dans certains sous-ensembles), un effet « surpassing the effect of major world events such as the Covid pandemic » ([Kobak et al., arXiv 2406.07016](https://arxiv.org/abs/2406.07016), Science Advances, vol. 11, n° 27, 2 juillet 2025).
- **Liang et al., relectures de conférences.** Dans les relectures d'ICLR 2024, « commendable », « meticulous » et « intricate » montrent des hausses de 9,8, 34,7 et 11,2 fois de leur probabilité d'apparaître dans une phrase. Entre 6,5 % et 16,9 % du texte des relectures de quatre conférences d'IA aurait été « substantially modified by LLMs ». La méthode estime une part à l'échelle d'un corpus entier ; les auteurs rappellent que la possibilité même de détecter l'IA texte par texte est contestée ([Liang et al., arXiv 2403.07183](https://arxiv.org/abs/2403.07183), ICML 2024).
- **La liste de Wikipédia en anglais** (section « High density of "AI vocabulary" words »), réservée aux mots dont la surutilisation est confirmée par au moins une source externe fiable : « Additionally (especially beginning a sentence), align with, boasts (meaning "has"), bolstered, crucial, deep dive, delve, emphasizing, enduring, enhance, fostering, garner, highlight (as a verb), interplay, intricate/intricacies, landscape (as an abstract noun), meticulous/meticulously, pivotal, robust, showcase, tapestry (as an abstract noun), testament, underscore (as a verb), valuable, vibrant » ([WP en](https://en.wikipedia.org/w/index.php?title=Wikipedia:Signs_of_AI_writing&oldid=1389557581#High_density_of_%22AI_vocabulary%22_words)). La page précise :
  - un ou deux de ces mots peuvent être une coïncidence, mais un texte qui en introduit beaucoup est « one of the strongest tells for AI use » ;
  - les mots changent avec les modèles : « delve » a reculé fin 2024 et chuté en 2025 ; pour les modèles de mi-2025 à mi-2026 (GPT-5), il ne reste guère que « emphasizing, enhance, highlighting, showcasing » ; depuis mi-2026 (GPT-6), la page cite « challenge, clearer, dependable, echoed, foster, leverage, matters, multifaceted, practical, prioritize, quietly, steady, universally », avec « much more period and comma usage and shorter sentences around a strict 8–20 word limit » (sans exemple fourni pour 2026) ;
  - « a word being overused by AI does *not* imply that its synonyms are also overused ».
- **Une étude d'entreprise** (Graphite, rapportée par [hyper.ai](https://hyper.ai/fr/stories/33280aa886acff1bdee4c153e59c1ad8)) dit avoir trouvé plus de 13 000 expressions deux fois plus fréquentes dans les textes d'IA. Source secondaire, non lue.

**Ce qui ne se transpose pas en français.** Les listes anglaises portent sur des mots précis, et Wikipédia prévient que les synonymes ne sont pas concernés : traduire la liste ne donne pas une liste française. « Plonger dans » est la traduction littérale de « delve into », mais sa surreprésentation en français n'est pas mesurée (déduction : calque plausible, non démontré).

### Ce qu'on sait pour le français

- **Labbé, Labbé et Savoy, ChatGPT imite les vœux présidentiels.** Les auteurs comparent les vœux de fin d'année de Chirac, Sarkozy, Hollande et Macron à des textes produits par ChatGPT pour les imiter ([arXiv 2411.18382](https://arxiv.org/abs/2411.18382), publié dans Digital Scholarship in the Humanities, vol. 40, n° 2). Résultats, en fréquence pour mille mots :
  - **Catégories :** ChatGPT emploie trop de noms communs, d'adjectifs (64,4 contre 56,6, soit 13 % de plus), de déterminants possessifs et de prépositions ; il emploie 22 % de pronoms en moins, et moins de verbes, d'adverbes et de subordonnants.
  - **Adjectifs :** « essentiel » passe de 0,58 à 1,16 (+100 %), « meilleur » +158 %, « difficile » +73 %, « nécessaire » +67 %, « cher » +58 %. À l'inverse, « indispensable » chute de 84 %. ChatGPT ajoute aussi des épithètes absentes du modèle : les « soldats » des présidents deviennent « nos vaillants soldats ».
  - **Verbes :** « être » recule de 30 %, « vouloir » de 71 %, « falloir » de 93 %, « dire » de 78 % ; « devoir » double (+101 %) et prend la place de « faire » parmi les trois verbes les plus fréquents ; « continuer » +145 %, « tenir » +158 %.
  - **Mots outils :** « nous » +51 % (24,28 contre 16,10) ; « également » est le troisième adverbe préféré de ChatGPT, contre le 37e chez les présidents ; la négation « ne… pas » est presque divisée par deux, et ChatGPT la réserve à des tours comme « ce n'est pas ».
  - **Phrases :** même longueur moyenne (21,7 mots contre 21), mais beaucoup moins de variété (écart type 10,9 contre 16,4) : « The generator has difficulties deviating from the average and producing very short or very long sentences ». Aucune phrase d'un seul mot chez ChatGPT.
  - **Limite :** un seul genre (des vœux solennels), un seul modèle de l'époque ; les auteurs disent eux-mêmes que leur conclusion serait à confirmer sur d'autres discours.
- **Des listes de presse, sans méthode publiée.** Ouest-France (26 février 2025) relaie une liste attribuée à la newsletter TechnoPreneurship : « plonger dans les détails », « il est important de noter », « en conclusion », « comme nous l'avons vu », « il est crucial de comprendre », et les connecteurs « donc », « cependant », « en outre », « dorénavant » ([Ouest-France](https://www.ouest-france.fr/leditiondusoir/2025-02-26/si-les-mails-de-votre-collegue-sont-truffes-de-ces-expressions-c-est-parce-qu-il-utilise-chatgpt-a056c599-2c06-4c0e-b1bc-dfefbaeba817), [Journal du Net](https://www.journaldunet.com/management/emploi-cadres/1539365-im1-collegue-utilise-chatgpt/)). Sources secondaires, non lues en entier ; classement d'origine introuvable.
- **La page française de Wikipédia ne donne aucune liste de mots.** Elle parle d'« emphase excessive » et d'un « usage abondant de stéréotypes, phrases creuses ou superficielles » ([WP fr](https://fr.wikipedia.org/w/index.php?title=Aide:Identifier_l%27usage_d%27une_IA_g%C3%A9n%C3%A9rative&oldid=240703969#Style_inad%C3%A9quat)).
- **Les mots cités dans le ticket.**
  - « Crucial » : liste de Wikipédia (anglais), Kobak et al. (anglais), liste de presse française (« il est crucial de comprendre »).
  - « Essentiel » : +100 % chez Labbé, Labbé et Savoy.
  - « Au cœur de » : l'expression n'est mesurée nulle part en français (le nom « cœur » seul n'est pas en excès, section 6) ; l'anglais « in the heart of » figure parmi les mots du ton publicitaire, rangé dans les indices historiques (2023–2025) de la page anglaise.
  - « Plonger dans » et « n'hésitez pas à » : liste de presse et guides en ligne pour « humaniser » un texte, sources faibles ([guide-humaniser-chat-gpt](https://guide-humaniser-chat-gpt.netlify.app/)).
  - « Véritable » et « incontournable » : excès mesuré en français, mais modéré (×2,2 et ×2,6, section 6).

### Les marqueurs de vocabulaire

- **Mot d'emphase passe-partout.** « Un geste essentiel pour la planète », « un enjeu crucial », « un levier clé ». Sources : WP en (crucial, key, pivotal, valuable) ; Kobak et al. (crucial) ; Labbé, Labbé et Savoy (essentiel, meilleur, nécessaire) ; WP fr (« emphase excessive »).
- **Verbe de mise en valeur.** « Ce score souligne tes efforts », « ce duel met en lumière l'impact du transport ». Sources : WP en (underscore, highlight, showcase, emphasizing, toujours présents chez GPT-5) ; Kobak et al. (underscores, showcasing). L'équivalent français est une déduction.
- **Image toute faite de l'exploration.** « Plonge dans l'univers du carbone », « pars à la découverte de ton empreinte ». Sources : liste de presse (« plonger dans les détails ») ; WP en (delve, deep dive, tapestry, landscape, surtout 2023 à mi-2024).
- **Connecteur de dissertation.** « En outre », « par ailleurs », « il est important de noter que », « également ». Sources : liste de presse ; Labbé, Labbé et Savoy (« également ») ; WP en (« Additionally », surtout en début de phrase). Wikipédia ajoute qu'un mot de liaison isolé est un indicateur inefficace (section 5), et range « it's important to note » parmi les précautions des modèles de 2023–2024.
- **Formule de service.** « N'hésitez pas à… », « J'espère que cela t'aide », « Bien sûr ! ». WP en, section « Collaborative communication » : « I hope this helps, Of course!, Certainly!, You're absolutely right!, Would you like..., is there anything else, let me know », restes d'une conversation avec l'assistant collés dans le texte. Pour un jeu qui tutoie, « n'hésitez pas » se repère en plus par le vouvoiement (déduction).
- **Lien flou.** « Ton trajet est associé à 80 kg de CO₂ », « des émissions liées à ton alimentation » là où un verbe précis dirait ce qui se passe (« ton trajet émet 80 kg »). WP en, « Vague expression of connection or association » : au lieu d'énoncer la relation, le modèle dit que deux choses sont « connected to » ou « associated with ». En octobre 2026, c'est l'un des signes les plus fréquents des nouveaux textes d'IA sur Wikipédia, selon l'introduction de la page. L'équivalent français est une déduction, et « lié à » reste correct quand la relation est vraiment indirecte.
- **Injonction et continuité.** « Tu dois agir », « continue à réduire », « nous devons tous ». Labbé, Labbé et Savoy : « devoir » ×2, « continuer » +145 %, « nous » +51 %. Corpus de vœux présidentiels : la transposition à un jeu est une déduction.

## 2. Tournures de phrase

- **Fausse opposition (« negative parallelisms »).** « Ce n'est pas qu'un quiz, c'est un vrai défi », « il ne s'agit pas seulement de gagner, mais de comprendre ». WP en distingue trois formes : « Not only ... but ... » ou « It is not just ..., it's ... » ; « It's not ..., it's ... » ou « no ..., no ..., just ... » ; et l'inverse, « Y rather than X », « particularly common in recent LLM output ». La page ajoute que ce tour est courant chez les humains, « especially in "common misconceptions" or "myths busted" listicles » ([WP en](https://en.wikipedia.org/w/index.php?title=Wikipedia:Signs_of_AI_writing&oldid=1389557581#Negative_parallelisms)). Pour le français, Labbé, Labbé et Savoy notent que ChatGPT réserve la négation à des tours comme « ce n'est pas », sans étudier l'opposition elle-même ; un corpus de 2026 la mesure (« pas seulement », section 6).
- **Triade.** « Simple, rapide et ludique », « apprends, compare, agis ». WP en : « from "adjective, adjective, adjective" to "short phrase, short phrase, and short phrase" », souvent pour donner l'air complet à une analyse superficielle ; le signe est « stronger when it appears in contexts where most people would not bother to include such stylistic flourishes » ([WP en](https://en.wikipedia.org/w/index.php?title=Wikipedia:Signs_of_AI_writing&oldid=1389557581#Rule_of_three)). Un contributeur objecte que beaucoup d'humains écrivent par trois et que seul l'usage inutile devrait compter ([discussion, archive 4](https://en.wikipedia.org/wiki/Wikipedia_talk:Signs_of_AI_writing/Archive_4)).
- **Portée gonflée.** « Tu as choisi le train, contribuant ainsi à un avenir plus durable. » WP en, « Undue emphasis on significance, legacy, and broader trends » : le modèle « puffs up the importance of the subject matter », avec un répertoire reconnaissable (« stands/serves as », « is a testament/reminder », « a crucial/pivotal/vital/significant/key role/moment », « reflects broader », « contributing to the », « setting the stage for », « evolving landscape », « deeply rooted »…). Sous-section « Superficial analyses » : ces commentaires arrivent souvent par un participe présent en fin de phrase (« highlighting », « ensuring », « reflecting », « contributing to », « fostering »). Point utile pour un jeu sur le climat : en parlant d'une espèce, les modèles « over-emphasize connections to the broader ecosystem or environment, even when those connections are tenuous or generic ». En français, « contribuant ainsi à », « témoignant de », « soulignant l'importance de » en sont l'équivalent (déduction).
- **Attribution floue.** « Les experts s'accordent à dire que l'avion pollue. » WP en, « Vague attributions and overgeneralization of opinions » : « Industry reports, Observers have cited, Experts argue, Some critics argue, several sources », une opinion prêtée à une autorité vague, ou à « plusieurs sources » quand une seule est citée.
- **Éviter « être ».** « Le score sert de repère », « ce duel constitue une invitation » au lieu de « le score est un repère ». WP en, « Avoidance of basic copulatives » : « serves as/stands as/marks/functions as/operates as/represents », et « features », « offers » au lieu de « has » ; une étude citée par la page relève une baisse de plus de 10 % de « is » et « are » dans l'écriture universitaire en 2023. En français, Labbé, Labbé et Savoy mesurent « être » 30 % moins fréquent chez ChatGPT.
- **Précaution corrective.** « Ce chiffre est à prendre comme un ordre de grandeur plutôt que comme une mesure exacte », « cela ne veut pas dire que ton trajet… », « à ne pas confondre avec ». WP en, « Hedging disclaimers », forme apparue vers mi-2026 : une source ou un fait « should be treated as » ceci « rather than » cela, « does not establish » une conclusion, « should not be confused » avec autre chose. La page note que ce tour était presque inconnu avant juillet 2026. Dans un jeu qui manie des estimations, prévenir qu'un chiffre est approximatif peut être juste : c'est la formule toute faite qui signale l'IA, pas l'information (déduction).
- **Annonce à deux-points ou question-réponse.** « Le résultat ? Deux tonnes de CO₂ en moins. », « La clé : bouger moins loin. » Ni l'une ni l'autre page Wikipédia ne décrit ce tour dans une phrase ; des guides d'écriture le citent ([avoid-ai-writing](https://github.com/conorbronsdon/avoid-ai-writing/blob/main/dist/avoid-ai-writing.md), source faible). Il est mesuré dans des titres anglais (section 7), pas en prose française (section 6). WP fr signale en revanche les « titres de sections sous forme de question ».
- **Chute ou morale.** « Chaque geste compte. », « Et toi, quel sera ton prochain pas ? » en fin de texte. WP en range les résumés de fin de section (« In summary », « In conclusion », « Overall ») parmi les indices historiques, encore vus après 2024 « just much less ». Elle décrit aussi la conclusion figée en « Despite its... faces several challenges... », qui finit sur une note vaguement positive. WP fr cite la section finale « Conclusion » ou « Héritage ». La phrase-chute courte est une extension de ces constats aux textes brefs (déduction).
- **Variation de synonymes.** Le même objet appelé « le train », puis « le rail », puis « ce mode de transport ferroviaire ». WP en range « Lexical diversity/elegant variation » parmi les indices historiques (pénalité de répétition des anciens modèles) et prévient que des non-natifs évitent aussi les répétitions : « Italian schools often teach to avoid repeating words ». L'école française enseigne la même chose (déduction), ce qui affaiblit ce marqueur pour un auteur francophone.

## 3. Ponctuation et typographie

- **Tiret cadratin.** « Le train — de loin le plus sobre — gagne ce duel. » **La page anglaise le range parmi les indices historiques**, sous le titre « Overuse of em dashes (2022–September 2026) » ([WP en](https://en.wikipedia.org/w/index.php?title=Wikipedia:Signs_of_AI_writing&oldid=1389557581#Overuse_of_em_dashes_%282022%E2%80%93September_2026%29)). Elle décrit l'usage passé : plus fréquent que chez les non-professionnels du même genre, mis là où un humain mettrait une virgule, des parenthèses ou des deux-points, souvent entouré d'espaces. Puis elle note que les éditeurs ont réagi (« most notably OpenAI's GPT-5.1 »), qu'une étude de juillet 2026 ne trouve plus que Claude à en employer plus que les rédacteurs professionnels (ChatGPT en emploie moins), et que les derniers modèles sont désormais souvent « hard coded to not use em dashes at all ». Effet secondaire décrit par la page, sans source pour l'instant (« citation needed ») : moins de variété de ponctuation, plus de virgules et de points que chez les humains, devenu « its own sign of AI writing ». WP fr, elle, cite toujours les tirets cadratins parmi les traits de structure. Voir la section 5 pour l'usage français et la section 6 pour sa mesure.
- **Majuscules de titre à l'anglaise.** « Compare Ton Empreinte Carbone ». WP en, Style : « In section headings, AI chatbots strongly tend to capitalize all main words ». WP fr : « Majuscules superflues dans les titres ». En français, seul le premier mot d'un titre prend la majuscule, plus les noms propres ([règles typographiques, OpenEdition](https://journals.openedition.org/rh19/3841?file=1), lu par extraits). Ce marqueur se transpose bien : en français il trahit le calque de l'anglais, IA ou non.
- **Guillemets et apostrophes.** WP en, Style : ChatGPT et DeepSeek emploient en général les guillemets courbes (“ ”) ; Gemini et Claude, en général non ; les chatbots mélangent parfois courbes et droits dans une même réponse ; et « Curly quotes alone do not prove LLM use » (Word, macOS et iOS les produisent d'office). WP fr cite la « présence d'apostrophes typographiques, ou à la fois d'apostrophes courbes et d'apostrophes typographiques » (formulation ambiguë ; la seconde moitié semble viser le mélange). **Ne se transpose pas tel quel :** sur Wikipédia, l'apostrophe droite est l'usage du wikicode ; en typographie française soignée, l'apostrophe courbe ’ est la bonne forme et les guillemets sont « ». Pour un texte de jeu, ce qui reste suspect est le mélange (’ et ' dans le même texte) et les guillemets “ ” dans un texte français (déduction).
- **Emoji en tête de titre ou de puce.** « 🌍 Ton bilan », « ✅ Bonne réponse ». WP en, Style : les chatbots « have used emoji in the past », surtout devant des titres ou des puces, « more rare now ».
- **Gras en série et puces à intitulé gras.** « **Transport :** le train émet… » répété à chaque puce. WP en, Style : gras « in an excessive, mechanical manner », hérité des fichiers README, des argumentaires commerciaux et des diaporamas, souvent façon « key takeaways » ; listes où chaque puce commence par un intitulé gras « separated with a colon ». WP fr : « Usage de gras dans l'article pour mettre l'emphase sur certains points » et mise en avant par « **''mot''** ».

## 4. Structure et ton

- **Phrases creuses, pas de détail concret.** « Tes choix ont un impact sur l'environnement » au lieu de « Paris-Marseille en avion : 80 kg de CO₂ ». WP en (introduction de la section « Content ») : le modèle tend vers la moyenne statistique et remplace les faits précis par des descriptions génériques et positives ; « The subject becomes simultaneously less specific and more exaggerated ». WP fr : « usage abondant de stéréotypes, phrases creuses ou superficielles ». Labbé, Labbé et Savoy : style chargé de noms et d'adjectifs, pauvre en verbes.
- **Rythme uniforme.** Phrases toutes de longueur moyenne, sans phrase très courte ni très longue. Labbé, Labbé et Savoy le mesurent en français (section 1). WP en note que les modèles de mi-2026 écrivent des phrases plus courtes, « around a strict 8–20 word limit ». WP fr : sections « comprenant en général 1 à 3 paragraphes chacune ».
- **Ton promotionnel.** « Découvre une expérience unique et captivante. » WP en range « Promotional and advertisement-like language (2023–2025) » parmi les indices historiques : « no longer common in newer LLM output unless a user specifically asks for it ». WP fr le garde parmi les traits actuels : « Ton promotionnel et très souvent "politiquement correct" ou "langue de bois" », et « Emphase excessive ». Une interface de jeu qui donne envie de jouer frôle ce registre par nature (déduction).
- **Ton édifiant.** « Ensemble, faisons la différence pour notre planète. » Rattaché à la portée gonflée (section 2) et au « politiquement correct » de WP fr ; le versant moralisateur propre à un jeu sur le climat est une déduction.
- **Style hétérogène.** WP fr : « alternance de passages à la syntaxe linguistique parfaite (dus à l'IA) et d'autres présentant de nombreuses erreurs ». WP en décrit la même chose à l'échelle d'un contributeur (« Pronounced shift in writing style »). Pour un jeu : des textes d'écrans voisins qui ne semblent pas écrits par la même personne (déduction).
- **Mêmes éléments répétés d'une section à l'autre.** WP fr : un plan « reprenant les mêmes éléments dans des sections différentes ». Pour un jeu : la même idée redite sur plusieurs écrans avec d'autres mots (déduction).

## Ce que Wikipédia observe plus souvent chez les humains

Utile pour la « voix de l'auteur » du ticket. WP en, section « Signs of human writing », liste des tours « more common in Wikipedia articles written by humans than in AI-generated text » :

- des phrases simples en « is/has » (« there is a », « it has a ») ;
- des verbes simples plutôt que leurs synonymes raides : « wrote » plutôt que « authored », « used » plutôt que « utilized », « died » plutôt que « passed away » ;
- des affirmations nettes ou superlatives : « one of the best », « is the only », « was the first » ;
- des nuances et intensifs : « very », « perhaps », « tends to » ;
- quelques tours lourds isolés : « in order to », « the fact that ».

Équivalents français (déduction) : « il y a », « c'est », « utiliser » plutôt que « recourir à », « le seul », « le premier », « très », « peut-être ». Labbé, Labbé et Savoy vont dans le même sens : les présidents emploient plus de verbes et de pronoms, plus souvent « être », « vouloir », « falloir », « dire », la négation « ne… pas », et des phrases de longueurs très variées, jusqu'à la phrase d'un mot.

**Laissé de côté**, car propre à un article d'encyclopédie : références et sources inventées, wikicode et Markdown cassés, catégories inexistantes, textes à trous, résumés de modification, insistance sur la notoriété et la couverture médiatique, section « Awards and recognition », mentions de date de connaissance et refus, tableaux de données, paramètres de citation.

## 5. Ce qui ne prouve rien

- **Un indice seul.** WP en présente sa liste comme « descriptive, not prescriptive », faite de « potential signs of a problem, not the problem itself », et demande de ne pas se contenter de corriger les signes : « that could just make detection harder ». Elle rappelle que les modèles apprennent sur des textes humains, Wikipédia comprise. WP fr : « ces points ne sont que des indices […] mais ne constituent en aucun cas des preuves infaillibles ».
- **Les « Ineffective indicators » de WP en.** Une grammaire parfaite ; un mélange de registres familier et soutenu (qui peut venir de la jeunesse, d'un goût pour le mélange des registres, de l'envie de jouer ou d'une neurodivergence) ; une prose « fade » ou « robotique » ; une prose « recherchée » ou universitaire en général (seuls certains mots précis sont surutilisés) ; un mot de liaison isolé (« not a strong tell ») ; l'absence de sources. Le mélange de registres concerne directement un jeu qui tutoie et plaisante.
- **Un contexte humain connu.** WP en : une modification antérieure au 30 novembre 2022 (sortie de ChatGPT) exclut l'IA. WP fr place la limite à 2018, et juge peu probable l'IA avant 2021.
- **Les traducteurs automatiques.** WP fr, « Risques de confusion » : ils « peuvent présenter des défauts proches des LLM ».
- **Le tiret cadratin en français.** C'est un signe ancien de la typographie française : l'OQLF le décrit pour les dialogues, la mise en valeur d'un passage et les listes, au même titre que le demi-cadratin ([OQLF, tiret cadratin](https://vitrinelinguistique.oqlf.gouv.qc.ca/fiche-gdt/fiche/8392388/tiret-cadratin), [OQLF, tiret demi-cadratin](https://vitrinelinguistique.oqlf.gouv.qc.ca/fiche-gdt/fiche/8392386/tiret-demi-cadratin), lus par extraits). La page anglaise le classe désormais parmi les indices historiques, utile « in combination with other indicators, not by itself ».
- **La règle de trois et le « démontage d'idées reçues ».** Beaucoup d'humains écrivent par trois ([discussion, archive 4](https://en.wikipedia.org/wiki/Wikipedia_talk:Signs_of_AI_writing/Archive_4)) ; la fausse opposition est courante dans les articles qui démontent des idées reçues (WP en), ce qui est justement le format d'un quiz sur l'empreinte carbone.
- **Les détecteurs automatiques.** WP en : ils font mieux que le hasard mais ont « non-trivial error rates », se laissent tromper par la reformulation, et un score élevé n'est pas un critère de suppression. Liang et al. 2023 : sept détecteurs ont classé comme écrits par une IA 61,22 % de 91 dissertations TOEFL de non-natifs, avec une précision « near-perfect » sur des copies de collégiens américains ; 97,8 % de ces dissertations ont été signalées par au moins un détecteur ([arXiv 2304.02819](https://arxiv.org/abs/2304.02819)). OpenAI a retiré son propre détecteur en juillet 2023 pour « low rate of accuracy » ([TechCrunch](https://techcrunch.com/2023/07/25/openai-scuttles-ai-written-text-detector-over-low-rate-of-accuracy/), source secondaire). En français, Next a constaté en 2023 que la plupart des détecteurs testés échouaient sur un texte de ChatGPT ([Next](https://next.ink/article/71730/comment-tenter-didentifier-textes-emanant-dintelligences-artificielles-generatives), par extraits). **Divergence :** WP fr cite un essai de blog qui juge cinq détecteurs (dont GPTZero) « les plus fiables », sans chiffres.
- **Les lecteurs humains.** WP en cite une étude de 2025 où des humains ne font pas mieux que le hasard, une autre sur des mémoires allemands (57 % de textes d'IA reconnus, 64 % de textes humains), et une prépublication de 2025 où un sous-groupe d'annotateurs « experts » reconnaît 90 % des textes d'IA en se trompant sur 3,3 % des textes humains. Sur des questions-réponses en français et en anglais, les 17 annotateurs d'Alavoine et al. trient juste dans 81 % des cas, aidés par la longueur uniforme des réponses de ChatGPT (« This uniformity is recurrent in ChatGPT answers », [LREC-COLING 2024](https://aclanthology.org/2024.lrec-main.919)).
- **Des humains qui écrivent comme les modèles.** WP en : l'écriture et la parole humaines se rapprochent de celles des LLM (étude de 2024 sur des podcasts, [Yakura et al., arXiv 2409.01754](https://arxiv.org/abs/2409.01754), non lue), mais « the reverse is not true ». Un mot à la mode n'est pas une signature.
- **Des tics qui changent.** WP en : chaque modèle a son « idiolect » ; Gemini et Claude sont plus concis que ChatGPT et Grok, et insistent moins sur le « contexte plus large ». Une liste de mots vieillit vite.

## 6. Le français : ce qui est mesuré, ce qui est seulement critiqué

### Les mots que l'IA suremploie, et ceux qu'elle délaisse

La première liste française établie sur un grand corpus date de mai 2026 ([Juzek, arXiv 2605.25358](https://arxiv.org/abs/2605.25358), prépublication ; [comptages publics](https://github.com/tjuzek/ai-34-languages)). 100 000 phrases de presse de 2020–2021 sont coupées en deux, GPT-4.1-mini écrit la seconde moitié, et l'auteur compte les suites qui contiennent chaque mot. Les rapports ci-dessous sont calculés ici à partir de ces comptages.

| En excès chez l'IA | Humain → IA | Rapport | | Délaissé par l'IA | Humain → IA |
|---|---|---|---|---|---|
| cependant | 34 → 1 020 | ×30 | | quand | 411 → 19 |
| innovant | 15 → 437 | ×29 | | ça | 326 → 20 |
| crucial | 33 → 895 | ×27 | | dire | 904 → 64 |
| importance | 79 → 2 072 | ×26 | | on | 1 759 → 316 |
| renforcer | 157 → 3 935 | ×25 | | pas | 4 670 → 1 098 |
| défi | 78 → 1 259 | ×16 | | falloir | 409 → 143 |
| garantir | 99 → 1 327 | ×13 | | très | 943 → 344 |
| essentiel (adj.) | 123 → 1 231 | ×10 | | mais | 2 336 → 1 388 |
| enjeu | 82 → 675 | ×8 | | | |
| souligner | 493 → 2 578 | ×5 | | | |
| incontournable | 28 → 72 | ×2,6 | | | |
| véritable | 87 → 190 | ×2,2 | | | |

- **« Véritable » et « incontournable »** sont donc en excès, mais loin derrière « crucial » ou « renforcer ». Le nom « cœur » ne l'est presque pas (×1,1) ; l'expression « au cœur de » n'est pas comptée.
- **La colonne de droite est la plus utile pour écrire.** Elle recoupe Labbé, Labbé et Savoy (moins de « être », « falloir », « dire », moins de négations) sur un autre genre, un autre modèle et une autre méthode. « On », « ça », « quand », « il faut », « c'est » ne sont pas des négligences à corriger (déduction).
- **Limites :** de la presse, un seul modèle pour le français, un texte continué et non écrit librement. « Dire » y sert beaucoup à citer quelqu'un.

### La fausse opposition, enfin mesurée en français

Un [rapport de Hastewire](https://hastewire.com/research/words-that-give-ai-away-2026.pdf) (novembre 2026) compare 300 pages web françaises de 2013–2020 à 300 articles écrits par des modèles d'OpenAI sur les mêmes sujets. **À citer avec réserve :** il n'est pas relu par des pairs, et son éditeur vend un détecteur d'IA. Ses comptages sont publics. Part des textes qui contiennent la forme, IA puis humains :

- « pas seulement » 23 % / 2 % ; « n'est pas seulement » 12 % / 0 % ; « ne se limite » 12 % / 0,3 % ;
- « tout en » 38 % / 7 % ; « un rôle » 32 % / 2 % ;
- « souvent » 67 % / 14 % ; « plusieurs » 55 % / 22 % ; « permet » 49 % / 18 % ;
- tiret cadratin 3 % / 4 % des pages ; deux-points 4,5 / 5,4 pour 1 000 mots ; points d'interrogation 0,5 / 2,3 ; points d'exclamation 0,04 / 3.

La fausse opposition (T1) a donc un appui chiffré en français, surtout avec « seulement ». Le tiret cadratin et le deux-points n'en ont pas. Une question ou un point d'exclamation de temps en temps est plutôt un trait humain, même si les pages humaines du corpus sont plus familières que les articles. Les auteurs préviennent : « Tendencies, not tests. »

### Le style de ChatGPT en français

Antoun, Mouilleron, Sagot et Seddah ([TALN 2023](https://aclanthology.org/2023.jeptalnrecital-long.2)) décrivent des réponses impersonnelles et au conditionnel, qui reformulent la question, définissent le sujet avant de répondre et finissent par une relance : « ChatGPT uses an impersonal and didactic style ». Observation sans comptage, sur les modèles de 2023.

### L'accent anglais et les calques

- **L'accent existe, mais il ne se voit pas mot à mot.** La syntaxe du français généré s'écarte de 11 à 24 de celle du français humain, selon le modèle, contre 3,2 entre textes humains ([Guo et al., ACL 2025](https://arxiv.org/abs/2410.15956), modèles ouverts, articles de Wikipédia). Aucune étude ne donne de liste de tournures françaises calquées.
- **Traduire garde la syntaxe de départ.** De l'anglais vers le français, les modèles de langue ne font pas mieux sur ce point que la traduction automatique d'avant ([Volkart et Bouillon, 2026](https://aclanthology.org/2026.stygenai-1.8)). Mieux vaut écrire directement en français (déduction).
- **Les calques critiqués par les institutions sont des fautes de français, pas des marqueurs d'IA.** Aucune de ces pages ne parle d'IA. « Faire la différence » au sens d'agir est « un calque de l'anglais » ([OQLF](https://vitrinelinguistique.oqlf.gouv.qc.ca/22617/les-emprunts-a-langlais/emprunts-syntaxiques/emplois-deconseilles-de-faire-une-la-difference)). Sont aussi déconseillés « impacter » ([OQLF](https://vitrinelinguistique.oqlf.gouv.qc.ca/23313/les-emprunts-a-langlais/emprunts-hybrides/lemprunt-deconseille-impacter), [Académie](https://www.academie-francaise.fr/impacter)), « faire du sens » ([OQLF](https://vitrinelinguistique.oqlf.gouv.qc.ca/23499/les-emprunts-a-langlais/emprunts-syntaxiques/lemprunt-deconseille-faire-du-sens)), « en charge de » ([Académie](https://www.academie-francaise.fr/etre-en-charge-de)), « au final » ([Académie](https://www.academie-francaise.fr/au-final)) et la virgule devant « et » dans une énumération simple ([OQLF](https://vitrinelinguistique.oqlf.gouv.qc.ca/23446/la-ponctuation/virgule/la-virgule-avec-la-conjonction-et)). Seul « impacter » a une mesure côté IA (33 → 129, ×3,9, chez Juzek).

## 7. Les textes courts d'interface

Aucune étude trouvée ne porte sur des boutons, des notifications ou des verdicts écrits par une IA, ni sur un texte français qui tutoie. Cette section s'appuie sur des guides officiels et sur quelques mesures de textes courts.

### On ne prouve rien sur dix mots

À 10 tokens (moins de dix mots), le meilleur de trois détecteurs ouverts repère 10,5 % des textes d'IA ; à 200 tokens, 59 % ([Janga et Zhan, arXiv 2611.10901](https://arxiv.org/abs/2611.10901)). Un détecteur commercial, Pangram, reste bon sous 50 mots là où un détecteur ouvert accuse à tort 29 à 49 % des textes humains ([Jabarian et Imas, 2025](https://bfi.uchicago.edu/wp-content/uploads/2025/09/BFI_WP_2025-116.pdf)). Tout cela en anglais. Un bouton ne peut donc pas être « prouvé IA » : la grille sert à améliorer un texte, et les gabarits répétés (S3) se jugent sur une série d'écrans (déduction).

### Les titres à deux-points

Des titres d'articles médicaux écrits par ChatGPT-4.0 ont un deux-points dans 100 % des cas, contre 30 % pour les titres humains ([Sebo, Nie et Wang, 2026](https://jmla.pitt.edu/ojs/jmla/article/view/2266), 50 titres, en anglais). C'est la seule mesure trouvée pour T4, et elle porte sur un texte court : titres et notifications sont les endroits à surveiller.

### Ce que demandent les guides

- **Une erreur dit ce qui s'est passé et comment réparer.** GOV.UK refuse « please », « sorry » (« because it does not help fix the problem »), « oops » et les messages vides comme « An error occurred » ([Error message](https://design-system.service.gov.uk/components/error-message/)). Le système de design de l'État français demande d'« accompagner l'usager et non de le blâmer » ([DSFR, alerte](https://github.com/GouvernementFR/dsfr/blob/main/src/dsfr/component/alert/_part/doc/index.md)).
- **Un bouton nomme son action**, avec un verbe et sans jeu de mots (Apple : « avoid the temptation to be too cute or clever with your labels », [Writing](https://developer.apple.com/design/human-interface-guidelines/writing)). Le DSFR veut l'infinitif ([bouton](https://github.com/GouvernementFR/dsfr/blob/main/src/dsfr/component/button/_part/doc/index.md)), Mozilla en français l'impératif ([guide stylistique](https://github.com/mozfr/besogne/wiki/Guide-stylistique-pour-la-traduction)). Les deux se défendent ; il faut en choisir un (déduction).
- **Un même objet garde le même nom** d'un écran à l'autre (Apple), ce qui appuie T6.
- **L'humour s'use quand il revient souvent** : « Avoid humor since it can become stale if users encounter the error frequently » ([NN/g](https://www.nngroup.com/articles/error-message-guidelines/)). Mailchimp ajoute : « forced humor can be worse than none at all » ([Voice and Tone](https://styleguide.mailchimp.com/voice-and-tone/)). Apple admet qu'un jeu puisse être enjoué. Dans un jeu, la voix a sa place dans les verdicts et les explications, moins sur les boutons et jamais dans une erreur (déduction).
- **Le mot de tous les jours.** Le [guide français de Microsoft](https://download.microsoft.com/download/c/7/9/c7921dbd-4531-4a4e-8490-e4656d739f3d/fra-fra-StyleGuide.pdf) préfère « pour » à « afin de », « quand » à « lorsque », « pouvoir » à « avoir la possibilité de », et veut un deux-points pour une liste, pas pour une seule idée. Il déconseille en revanche « il y a », « c'est », « il faut » et « on », que les corpus rangent du côté humain (section 6). Pour un jeu qui tutoie, les corpus semblent un meilleur guide que cette règle (déduction).
- **Lire à voix haute.** GOV.UK propose ce test : « to see if it sounds like something you would say ».

## 8. Ce qui fait une voix

### Les traits que repèrent les bons lecteurs

- **Cinq habitués des modèles, 300 articles anglais, une seule erreur au vote** ([Russell, Karpinska et Iyyer, ACL 2025](https://aclanthology.org/2025.acl-long.267)). Ils reconnaissent un humain à ses longueurs de phrases variées, à un adjectif inattendu mais juste, aux noms de marques et de lieux, à un avis assumé, à l'humour, à « dire » répété sans gêne et à une fin abrupte. L'IA est « lacking in surprises or humor ».
- **Le concret est le premier écart**, dans neuf langues (pas le français) : « Human text is more informative and concrete », avec des nombres, des noms, des lieux et des dates ([Wang et al., arXiv 2502.11614](https://arxiv.org/abs/2502.11614)).
- **L'IA empile les noms et les participes** : 5,3 fois plus de propositions au participe présent et 2,1 fois plus de noms tirés de verbes chez GPT-4o, en anglais ([Reinhart et al., arXiv 2410.16107](https://arxiv.org/abs/2410.16107)). En français, l'équivalent serait « réduire » plutôt que « la réduction de », et une deuxième phrase plutôt que « permettant de » (déduction).
- **L'explication de trop.** Quand 18 écrivains corrigent des textes d'IA, 18 % des corrections portent sur une explication inutile, 17 % sur un cliché ([Chakrabarty, Laban et Wu, CHI 2025](https://arxiv.org/abs/2409.14509)). Pour un verdict du jeu : couper la phrase qui commente ce que le chiffre montre déjà (déduction).

### Le piège de la fausse familiarité

Dans l'étude de Russell et al., la seule personne régulièrement trompée « relied too much on signs of informality » : un modèle sait imiter l'argot et les contractions. Ajouter « du coup » ou « hop » ne donne donc pas de voix. Ce sont le détail exact et l'avis qui la donnent (déduction).

### Pourquoi partir de l'auteur

- Écrire avec un modèle rapproche les textes les uns des autres ([Padmakumar et He, ICLR 2024](https://arxiv.org/abs/2309.05196), effet faible ; [Doshi et Hauser, 2024](https://arxiv.org/abs/2312.00506) ; [Agarwal et al., CHI 2025](https://doi.org/10.1145/3706598.3713564)).
- En prose littéraire française, 50 mots fréquents suffisent à retrouver l'auteur de 66 % des textes humains, mais de 26 % des imitations par IA ([Pawłowski et Walkowiak, 2026](https://aclanthology.org/2026.latechclfl-1.21), textes longs). La voix tient aussi aux petits mots.
- Des experts préfèrent l'humain à 82,7 % quand le modèle n'a reçu qu'une consigne, mais le modèle à 62 % quand il a été ajusté sur les livres de l'auteur ([arXiv 2601.18353](https://arxiv.org/abs/2601.18353)). Pour un guide de ton, des exemples de l'auteur vaudront donc mieux qu'une liste de règles (déduction).

### Premiers indices sur la voix de Fabien

Relevés dans ses réécritures et ses « on garde » du doc de relecture, jusqu'à la ligne t3. L'échantillon est petit ; le guide de ton le complétera.

- **Il préfère la phrase entière au fragment.** « Pas de chrono. » devient « Prends ton temps, ce n'est pas chronométré. »
- **Il dit la chose au lieu de l'annoncer.** « Un Duel choisi à la main, parce qu'il en dit long. Ouvre l'œil ! » devient « Un duel spécial pour en apprendre davantage sur une thématique particulière. »
- **Il a des mots d'oral et une pointe de jeu** dans les accroches : « Le grand clash de l'eau. Cette fois, sous l'angle écologique. »
- **Il s'adresse au joueur** : « Le même fruit, arrivé à toi par l'eau ou par les airs ? »
- **Il garde « c'est »** : « Ce qui émet, c'est l'emballage et le transport. »
- **La grille se trompe sur lui.** Il a gardé deux textes qu'elle signalait, parce qu'ils étaient de lui : « Des choux et des carottes ? » (titre en question, T4) et « elle peut tout changer » (emphase). Une tournure de l'auteur l'emporte sur la grille.

### Les traits d'une voix, en liste de contrôle (déduction)

1. Un détail exact : un nombre, un lieu, un plat, une saison.
2. Un avis : la phrase préfère, s'étonne ou tranche.
3. Un adjectif juste et inattendu, un seul.
4. Des phrases inégales, une très courte à côté d'une longue.
5. Des mots simples, répétés sans gêne : être, dire, il faut, on, ça, quand.
6. Une fin qui s'arrête quand l'information est donnée.
7. Un humour rare, absent des erreurs et des textes qui reviennent souvent.

## Grille de relecture pour des textes d'interface

Pensée pour les textes courts d'un jeu grand public qui tutoie : titres et boutons, phrases d'explication. Chaque code peut être cité dans un inventaire (par exemple « écran de résultat, ligne 3 : T1, V1 »). Le choix des marqueurs et leur regroupement sont une déduction à partir des sources ci-dessus ; la source de chaque marqueur est dans les sections 1 à 4. Les codes gardent le sens de la première version ; les ajouts sont à la suite, et ceux du 11 décembre portent cette date. La source de ces derniers est dans les sections 6 à 8.

**Vocabulaire**

- **V1. Emphase passe-partout.** « crucial », « essentiel », « clé », « meilleur », « nécessaire » : le mot ajoute-t-il une information, ou seulement de l'importance ? Même question pour « renforcer », « garantir », « défi », « enjeu », « innovant », « joue un rôle ». « Véritable » et « incontournable » sont en excès modéré ; « indispensable » est même moins fréquent chez ChatGPT.
- **V2. Image d'exploration ou de mise en valeur.** « plonger dans », « découvrir l'univers de », « met en lumière », « souligne » là où « montre » ou rien suffirait.
- **V3. Connecteur de dissertation.** « en outre », « par ailleurs », « également », « il est important de noter », « comme nous l'avons vu », et « cependant », le plus en excès en français. Faible seul : compte quand il s'accumule.
- **V4. Formule de service ou vouvoiement.** « n'hésitez pas à », « bien sûr ! », « j'espère que… », tout « vous » dans un jeu qui tutoie.
- **V5. Lien flou (ajout).** « associé à », « lié à », « en lien avec » là où un verbe précis dirait la relation (« émet », « coûte »).
- **V6. Injonction et continuité (ajout).** « tu dois », « nous devons », « continue à », en série.
- **V7. Calque de l'anglais (11 décembre).** « faire la différence » pour « agir », « impacter », « en charge de », « faire du sens ». À corriger comme une faute de français ; ne dit rien de l'origine du texte.
- **V8. Généralité prudente (11 décembre).** « souvent », « plusieurs », « certains », « peut » là où le jeu a un chiffre. Légitime quand l'incertitude est réelle.

**Tournures**

- **T1. Fausse opposition.** « Ce n'est pas X, c'est Y », « pas seulement X, mais Y » (la forme la mieux mesurée en français), « ne se limite pas à », et la forme inverse « Y plutôt que X ». Attention au format « idée reçue / réalité » du jeu, où ce tour peut être légitime.
- **T2. Triade.** Trois adjectifs ou trois verbes à la suite, surtout dans un texte court où personne n'ajouterait d'effet de style (bouton, titre).
- **T3. Portée gonflée.** Fin de phrase en « contribuant ainsi à », « tout en réduisant… », « pour un avenir plus durable », « pour la planète », ou lien vague avec l'environnement, qui n'ajoute rien de vérifiable.
- **T4. Annonce à deux-points ou question-réponse.** « Le résultat ? … », « La clé : … », titre en forme de question. Le titre en question est sourcé (WP fr), le deux-points est mesuré dans des titres anglais. En prose française, aucun excès mesuré : à surveiller surtout dans les titres et les phrases très courtes.
- **T5. Chute ou morale.** Dernière phrase qui résume ou fait la leçon : « Chaque geste compte. » Le résumé final est un indice historique sur WP en.
- **T6. Variation de synonymes.** Un même objet du jeu nommé de plusieurs façons d'un écran à l'autre. Indice historique et faible chez un francophone, à qui l'école apprend à éviter les répétitions ; reste un vrai défaut de clarté pour une interface.
- **T7. Éviter « être » (ajout).** « sert de », « constitue », « représente », « se veut », « propose » là où « est » ou « a » suffit.
- **T8. Précaution corrective (ajout).** « à prendre comme… plutôt que… », « cela ne veut pas dire que… », « à ne pas confondre avec », en formule plaquée. Légitime quand il s'agit vraiment de signaler une estimation.
- **T9. Attribution floue (ajout).** « les experts estiment », « selon plusieurs études », sans source nommée.
- **T10. Évidence expliquée (11 décembre).** Reformuler la question, redéfinir le sujet, commenter ce que le chiffre montre déjà.
- **T11. Nom à la place du verbe (11 décembre).** « la réduction de », « permettant de » là où « réduire » ou une deuxième phrase suffit.

**Ponctuation et typographie**

- **P1. Tiret cadratin en liaison.** « — » utilisé pour relier ou commenter, surtout s'il revient souvent ou remplace une virgule ou des deux-points. Indice historique sur WP en (jusqu'à septembre 2026), ponctuation française légitime, et aucun excès mesuré en français : à ne relever qu'en série.
- **P2. Majuscules à l'anglaise.** Une majuscule à chaque mot d'un titre ou d'un bouton.
- **P3. Guillemets anglais.** “ ” au lieu de « ».
- **P4. Emoji de décoration.** Emoji en tête de titre, de bouton ou de puce, sans rôle dans le jeu. Devenu plus rare selon WP en.
- **P5. Gras en série.** Puces qui commencent toutes par un intitulé en gras suivi de deux-points, ou gras sur plusieurs mots par phrase.
- **P6. Apostrophes mélangées (ajout).** ’ et ' dans le même texte, ou guillemets « » et “ ” mêlés.

**Structure et ton**

- **S1. Ton promotionnel ou édifiant.** « expérience unique », « ensemble, faisons la différence ». Le ton publicitaire est historique sur WP en, mais toujours cité par WP fr.
- **S2. Phrase creuse.** Ni donnée ni exemple là où le jeu en a (un trajet chiffré, une source) : plus vague et plus emphatique à la fois.
- **S3. Gabarit répété.** Textes voisins de même longueur et de même construction ; dans un texte, phrases toutes de longueur moyenne, sans phrase très courte ni très longue.
- **S4. Voix qui change (ajout).** Écrans voisins qui ne semblent pas écrits par la même personne : registre, ponctuation ou soin très différents.
- **S5. Fausse connivence (11 décembre).** « Oups ! », blague ou familiarité ajoutée pour faire humain.
- **S6. Message sans cause ni remède (11 décembre).** « Une erreur est survenue. » Un défaut d'interface, pas un marqueur d'IA.

Rappel tiré de la section 5 : un code relevé seul ne dit pas qu'un texte vient d'une IA. Il signale un endroit où la voix peut être plus directe. Et une tournure que l'auteur revendique reste, même si elle porte un code.

## Ce qui reste incertain

- **Les textes courts ou ludiques en français** : rien de mesuré. Les corpus français portent sur des vœux présidentiels, de la presse et des articles web, avec des modèles d'OpenAI surtout. Claude, qui a écrit une bonne part des textes du jeu, n'y est pas étudié.
- **« Au cœur de »** : l'expression n'est mesurée nulle part en français.
- **« Le résultat ? »** : documenté seulement par des guides d'écriture, dans les deux langues.
- **Le rapport Hastewire** : éditeur intéressé, pas de relecture par des pairs. Les chiffres sur T1, le tiret et le deux-points en français ne reposent que sur lui.
- **Le classement TechnoPreneurship** relayé par la presse : source et méthode introuvables.
- **Les affirmations récentes de la page anglaise** sur la ponctuation des modèles de fin 2026 (plus de virgules et de points que les humains) : marquées « citation needed » par la page elle-même.
- **La sous-page Style** : lue le 5 décembre 2026, sans numéro de révision relevé.
- **Ce qui n'a été lu que par extraits** : presse, fiches de l'OQLF sur les tirets, page d'OpenAI.
- **Ce qui n'a pas pu être ouvert le 11 décembre** : le site du DSFR (règles lues dans son dépôt public), le guide de l'État « Comment s'adresser aux citoyens », Material 3, le guide de voix de Duolingo.

## Sources

Consultées le 05/12/2026, sauf la dernière liste, consultée le 11/12/2026.

Lues en entier :

- Wikipedia:Signs of AI writing, révision 1389557581 (04/12/2026) : https://en.wikipedia.org/w/index.php?title=Wikipedia:Signs_of_AI_writing&oldid=1389557581
- Wikipedia:Signs of AI writing/Style : https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing/Style
- Discussion de la page anglaise, archive 4 : https://en.wikipedia.org/wiki/Wikipedia_talk:Signs_of_AI_writing/Archive_4
- Aide:Identifier l'usage d'une IA générative, révision 240703969 (25/10/2026) : https://fr.wikipedia.org/w/index.php?title=Aide:Identifier_l%27usage_d%27une_IA_g%C3%A9n%C3%A9rative&oldid=240703969
- Kobak et al., « Delving into LLM-assisted writing in biomedical publications through excess vocabulary », Science Advances, 2025 (arXiv v5) : https://arxiv.org/abs/2406.07016
- Liang et al., « Monitoring AI-Modified Content at Scale », ICML 2024 (arXiv v4) : https://arxiv.org/abs/2403.07183
- Liang et al., « GPT detectors are biased against non-native English writers », 2023 (arXiv v3) : https://arxiv.org/abs/2304.02819
- Labbé, Labbé et Savoy, « ChatGPT as speechwriter for the French presidents » (arXiv v1 ; version publiée dans Digital Scholarship in the Humanities non lue) : https://arxiv.org/abs/2411.18382

Lues par extraits de moteur de recherche :

- OQLF, tiret cadratin : https://vitrinelinguistique.oqlf.gouv.qc.ca/fiche-gdt/fiche/8392388/tiret-cadratin
- OQLF, tiret demi-cadratin : https://vitrinelinguistique.oqlf.gouv.qc.ca/fiche-gdt/fiche/8392386/tiret-demi-cadratin
- Règles typographiques (OpenEdition, revue RH19) : https://journals.openedition.org/rh19/3841?file=1
- Ouest-France, expressions de ChatGPT : https://www.ouest-france.fr/leditiondusoir/2025-02-26/si-les-mails-de-votre-collegue-sont-truffes-de-ces-expressions-c-est-parce-qu-il-utilise-chatgpt-a056c599-2c06-4c0e-b1bc-dfefbaeba817
- Journal du Net : https://www.journaldunet.com/management/emploi-cadres/1539365-im1-collegue-utilise-chatgpt/
- Next, identifier les textes d'IA (2023) : https://next.ink/article/71730/comment-tenter-didentifier-textes-emanant-dintelligences-artificielles-generatives
- TechCrunch, retrait du détecteur d'OpenAI : https://techcrunch.com/2023/07/25/openai-scuttles-ai-written-text-detector-over-low-rate-of-accuracy/
- hyper.ai, étude Graphite : https://hyper.ai/fr/stories/33280aa886acff1bdee4c153e59c1ad8

Non lue (citée par la page anglaise) :

- Yakura et al., influence des LLM sur la parole humaine : https://arxiv.org/abs/2409.01754

Sources faibles (guides en ligne) :

- Guide pour « humaniser » un texte : https://guide-humaniser-chat-gpt.netlify.app/
- avoid-ai-writing (consignes d'écriture) : https://github.com/conorbronsdon/avoid-ai-writing/blob/main/dist/avoid-ai-writing.md

Ajoutées le 11/12/2026, ouvertes à la source :

- Juzek, 2026 (arXiv v1, prépublication ; méthode, résultats et table française) : https://arxiv.org/abs/2605.25358 ; données : https://github.com/tjuzek/ai-34-languages
- Bolduc, Bordogna et Estrada, rapport Hastewire v1.0, novembre 2026 (résultats, limites, liste française ; éditeur intéressé) : https://hastewire.com/research/words-that-give-ai-away-2026.pdf ; comptages : https://hastewire.com/research/words-that-give-ai-away-2026.csv
- Antoun et al., CORIA-TALN 2023 (sections 4.2, 5 et 6) : https://aclanthology.org/2023.jeptalnrecital-long.2
- Alavoine et al., LREC-COLING 2024 (en entier) : https://aclanthology.org/2024.lrec-main.919
- Guo et al., ACL 2025 (arXiv v3, sections 1 à 4) : https://arxiv.org/abs/2410.15956
- Volkart et Bouillon, 2026 (résumé, introduction, extrait des résultats) : https://aclanthology.org/2026.stygenai-1.8
- OQLF et Académie française : pages liées dans la section 6, lues en entier
- GOV.UK Design System, Error message (en entier) : https://design-system.service.gov.uk/components/error-message/
- Apple, Human Interface Guidelines, Writing (en entier) : https://developer.apple.com/design/human-interface-guidelines/writing
- Nielsen Norman Group, messages d'erreur (en entier) : https://www.nngroup.com/articles/error-message-guidelines/
- Mailchimp, Voice and Tone (en entier) : https://styleguide.mailchimp.com/voice-and-tone/
- Microsoft, guide de localisation français (sections 2, 4.1.5 à 4.1.14 et 5.5.1) : https://download.microsoft.com/download/c/7/9/c7921dbd-4531-4a4e-8490-e4656d739f3d/fra-fra-StyleGuide.pdf
- Mozilla francophone, guide stylistique (en entier) : https://github.com/mozfr/besogne/wiki/Guide-stylistique-pour-la-traduction
- DSFR, bouton et alerte (règles éditoriales) : https://github.com/GouvernementFR/dsfr
- Sebo, Nie et Wang, JMLA, juillet 2026 (résumé, introduction, méthode) : https://jmla.pitt.edu/ojs/jmla/article/view/2266
- Janga et Zhan, 2026 (résumé, résultats, conclusion) : https://arxiv.org/abs/2611.10901
- Jabarian et Imas, 2025 (section 4.1 et conclusion) : https://bfi.uchicago.edu/wp-content/uploads/2025/09/BFI_WP_2025-116.pdf
- Russell, Karpinska et Iyyer, ACL 2025 (sections 2.4 à 3, tables, annexes) : https://aclanthology.org/2025.acl-long.267
- Wang et al., 2026 (arXiv v3, sections 3.5 à 5, annexe D) : https://arxiv.org/abs/2502.11614
- Reinhart et al., PNAS 2025 (lu dans la prépublication arXiv v2) : https://arxiv.org/abs/2410.16107
- Chakrabarty, Laban et Wu, CHI 2025 (sections 4 et 5, par extraits) : https://arxiv.org/abs/2409.14509 ; suite sur l'ajustement à un auteur (résumé, introduction) : https://arxiv.org/abs/2601.18353
- Padmakumar et He, ICLR 2024 (sections 1 à 5) : https://arxiv.org/abs/2309.05196
- Doshi et Hauser, 2024 (résultats, dans la prépublication) : https://arxiv.org/abs/2312.00506
- Agarwal, Naaman et Vashistha, CHI 2025 (sections 1, 3 et 4) : https://doi.org/10.1145/3706598.3713564
- Pawłowski et Walkowiak, 2026 (en entier) : https://aclanthology.org/2026.latechclfl-1.21
