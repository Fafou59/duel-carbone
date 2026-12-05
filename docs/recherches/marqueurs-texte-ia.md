# Les marqueurs d'un texte écrit par une IA, en français d'abord

Recherche du ticket #157 (Les textes du jeu : moins de tournures IA, plus la voix de l'auteur). Sources consultées le 5 décembre 2026. Ce document rapporte des faits sourcés et propose une grille de relecture ; il ne tranche rien sur les textes du jeu. Ce qui est une déduction, et non une citation, est signalé comme tel.

## La question

Quels indices trahissent un texte écrit par un grand modèle de langage (ChatGPT, Claude et les autres), en français en priorité, et lesquels ne prouvent rien ? Le but est d'avoir une grille courte pour relire les textes d'interface du jeu, des titres et boutons jusqu'aux phrases d'explication.

## Limite de cette recherche : les pages n'ont pas pu être lues en entier

Le réseau de la session refusait `en.wikipedia.org`, `fr.wikipedia.org` et `arxiv.org` (ainsi que les sites de presse testés). Tout ce qui suit vient donc des extraits que renvoie le moteur de recherche (WebSearch) : passages des pages, résumés, miroirs et articles qui les citent. Conséquences :

- **Les deux pages Wikipédia n'ont pas été lues de bout en bout.** Chaque marqueur attribué à Wikipédia ci-dessous a été retrouvé dans un extrait de la page ou de l'un de ses miroirs, mais la formulation exacte et la liste complète restent à vérifier sur la page vivante. La page anglaise change souvent : plusieurs versions circulent, avec des noms de sections différents (par exemple « Undue emphasis on notability », devenu « Canned emphasis » selon un commentaire, [scriptgrain](https://scriptgrain.com/blog/wikipedia-signs-of-ai-writing)).
- **Les chiffres des études** viennent des résumés et des extraits ; ils sont cohérents d'une source à l'autre, mais le texte intégral n'a pas été ouvert.
- **Pour lire les sources directement**, il faut autoriser au moins `en.wikipedia.org`, `fr.wikipedia.org` et `arxiv.org` dans les réglages réseau de l'environnement.

## En bref

- **Les deux références de terrain sont celles de Wikipédia.** En anglais, la page « Wikipedia:Signs of AI writing » du WikiProject AI Cleanup, créé en 2023 ([IEEE Spectrum](https://spectrum.ieee.org/wikipedia-wikiproject-ai-writing-cleanup)). En français, la page d'aide « [Aide:Identifier l'usage d'une IA générative](https://fr.wikipedia.org/wiki/Aide:Identifier_l'usage_d'une_IA_g%C3%A9n%C3%A9rative) », plus courte, qui porte surtout sur la forme.
- **Le vocabulaire surreprésenté est bien mesuré en anglais** (Kobak et al., Liang et al.), **à peine en français** : une seule étude de corpus trouvée (Labbé, Labbé et Savoy, discours présidentiels), qui relève plus d'adjectifs, de noms et de « nous », et moins de pronoms et de verbes. Les listes françaises du type « plonger dans les détails » viennent de newsletters et de la presse, sans méthode publiée.
- **Aucun indice isolé ne prouve rien.** Wikipédia demande de chercher une combinaison de signes ; le tiret cadratin est une ponctuation française légitime ; les détecteurs automatiques se trompent beaucoup, surtout hors de l'anglais et sur les textes de non-natifs.
- **Les tics changent avec les modèles** : « delve » a reculé en 2025, et ChatGPT accepte depuis novembre 2025 qu'on lui interdise le tiret cadratin. Une grille de relecture vise donc des habitudes d'écriture plus que des mots précis.

## 1. Vocabulaire

### Ce que mesurent les études (en anglais)

- **Kobak et al., résumés biomédicaux.** Sur 15 millions de résumés PubMed de 2010 à 2024, les auteurs repèrent les mots dont l'usage en 2024 dépasse nettement la projection faite à partir des années d'avant les LLM. Parmi les mots rares : « delves » (28 fois plus fréquent qu'attendu), « underscores » (13,8), « showcasing » (10,7) ; parmi les mots courants : « potential », « findings », « crucial ». Ils en déduisent qu'au moins 13,5 % des résumés de 2024 ont été passés par un LLM, et que l'effet sur le vocabulaire dépasse celui du Covid ([Kobak et al., arXiv 2406.07016](https://arxiv.org/abs/2406.07016), publié dans Science Advances, vol. 11, n° 27, 2 juillet 2025). Les auteurs classent ces mots en mots de contenu et mots de style ; ce sont les mots de style (verbes, adjectifs) qui signent l'IA.
- **Liang et al., relectures de conférences.** Dans les relectures de la conférence ICLR 2024, la probabilité de trouver « commendable », « meticulous » et « intricate » dans une phrase a été multipliée par 9,8, 34,7 et 11,2 ([Liang et al., arXiv 2403.07183](https://arxiv.org/abs/2403.07183), ICML 2024). Les auteurs précisent que ces hausses sont un signal statistique, pas la preuve qu'une relecture donnée est écrite par une IA.
- **La liste de Wikipédia en anglais** (section « High density of "AI vocabulary" words ») cite notamment : additionally, align with, boasts (au sens de « possède »), bolstered, crucial, deep dive, delve, emphasizing, enduring, enhance, fostering, garner, highlight (verbe), interplay, intricate, key, landscape, meticulous, pivotal, robust, showcase, tapestry, testament, underscore, valuable, vibrant ([Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing), d'après les extraits). La même page note que ces mots varient selon le modèle et l'année : « delve » a été très surutilisé par ChatGPT en 2023 et début 2024, puis a fortement reculé en 2025.
- **Une étude d'entreprise** (Graphite, rapportée par [hyper.ai](https://hyper.ai/fr/stories/33280aa886acff1bdee4c153e59c1ad8)) dit avoir trouvé plus de 13 000 expressions deux fois plus fréquentes dans les textes d'IA que dans la prose humaine. Source secondaire, méthode non consultée.

**Ce qui ne se transpose pas en français.** Ces listes portent sur l'anglais. Un mot comme « delve » n'a pas d'équivalent dont la surreprésentation en français soit mesurée. « Plonger dans » en est la traduction littérale et apparaît dans les listes françaises (voir plus bas), mais rien ne montre qu'il soit surreprésenté pour la même raison (déduction : l'hypothèse d'un calque est plausible, elle n'est pas démontrée).

### Ce qu'on sait pour le français

- **Une étude de corpus : ChatGPT écrit les discours des présidents.** Labbé, Labbé et Savoy comparent des discours de présidents français à des discours produits par ChatGPT. ChatGPT emploie davantage de noms communs, d'adjectifs (64,4 pour mille mots contre 56,6, soit environ 13 % de plus), de déterminants possessifs et de nombres ; il emploie 22 % de pronoms en moins, et moins de verbes et d'adverbes. Il dit « nous » bien plus souvent (24,3 contre 16,1 pour mille mots). Le mot « essentiel » y serait deux fois plus fréquent (1,16 contre 0,58 pour mille mots) ; ce dernier chiffre vient de la lecture d'un extrait du tableau, à vérifier dans l'article ([arXiv 2411.18382](https://arxiv.org/abs/2411.18382), publié dans Digital Scholarship in the Humanities, vol. 40, n° 2).
- **Des listes de presse, sans méthode publiée.** Ouest-France (26 février 2025) relaie une liste de tournures attribuée à la newsletter TechnoPreneurship, qui aurait classé les 50 expressions préférées de ChatGPT : « plonger dans les détails » en tête, puis « il est important de noter », « en conclusion », « comme nous l'avons vu », « il est crucial de comprendre », et le goût des connecteurs « donc », « cependant », « en outre », « dorénavant » ([Ouest-France](https://www.ouest-france.fr/leditiondusoir/2025-02-26/si-les-mails-de-votre-collegue-sont-truffes-de-ces-expressions-c-est-parce-qu-il-utilise-chatgpt-a056c599-2c06-4c0e-b1bc-dfefbaeba817), [Journal du Net](https://www.journaldunet.com/management/emploi-cadres/1539365-im1-collegue-utilise-chatgpt/), [Blog du Modérateur](https://www.blogdumoderateur.com/chatgpt-mots-utilises-chatbot/)). Sources secondaires : le classement d'origine n'a pas été retrouvé.
- **Les mots cités dans le ticket.** « Crucial » a une trace en anglais (Kobak, Wikipédia) et dans la liste de presse française (« il est crucial de comprendre »). « Essentiel » a une trace dans l'étude de Labbé, Labbé et Savoy. « Plonger dans » et « n'hésitez pas à » figurent dans des guides en ligne pour « humaniser » un texte, sources faibles ([guide-humaniser-chat-gpt](https://guide-humaniser-chat-gpt.netlify.app/)). **Pour « véritable » et « au cœur de », aucune source n'a été trouvée** : ce sont des impressions de lecteur, pas des marqueurs documentés.

### Les marqueurs de vocabulaire

- **Mot d'emphase passe-partout.** « Un geste essentiel pour la planète », « un enjeu crucial », « un levier clé ». Source : liste de Wikipédia (crucial, key, pivotal, valuable), Kobak et al. (crucial), Labbé, Labbé et Savoy (essentiel).
- **Verbe de mise en valeur à la place de « est » ou « montre ».** « Ce score souligne tes efforts », « ce duel met en lumière l'impact du transport ». Source : Wikipédia (underscore, highlight, showcase) ; Kobak et al. (underscores, showcasing). L'équivalent français est une déduction.
- **Image toute faite de l'exploration.** « Plonge dans l'univers du carbone », « pars à la découverte de ton empreinte ». Source : Ouest-France (« plonger dans les détails ») ; Wikipédia (delve, deep dive, tapestry, landscape).
- **Connecteur de dissertation.** « En outre », « par ailleurs », « il est important de noter que », « comme nous l'avons vu ». Source : Ouest-France, Journal du Net (sources secondaires). Wikipédia en anglais range « additionally » dans sa liste, mais ajoute qu'un mot de liaison seul n'est pas un indice fiable (voir section 5).
- **Formule de service.** « N'hésitez pas à… », « J'espère que cela t'aide », « Bien sûr ! ». Wikipédia classe ces restes de conversation sous « Communication intended for the user » : messages de l'assistant collés tels quels dans le texte ([TechCrunch](https://techcrunch.com/2025/11/20/the-best-guide-to-spotting-ai-writing-comes-from-wikipedia/)). Pour un jeu qui tutoie, « n'hésitez pas » se repère en plus par le vouvoiement (déduction).

## 2. Tournures de phrase

- **Fausse opposition (« parallélisme négatif »).** « Ce n'est pas qu'un quiz, c'est un vrai défi pour ta planète », « Il ne s'agit pas seulement de gagner, mais de comprendre ». Wikipédia cite « negative parallelisms » parmi les tics de langue ([scriptgrain](https://scriptgrain.com/blog/wikipedia-signs-of-ai-writing), qui reprend la page). En français, un guide en ligne range « pas seulement X, mais Y » parmi les structures repérables ([iasignal](https://www.iasignal.com/blog/mots-chatgpt-trop-utilises), source faible). La tournure « ce n'est pas X, c'est Y » n'a pas de source française dédiée.
- **Triade.** « Simple, rapide et ludique », « apprends, compare, agis ». Wikipédia décrit l'abus de la « rule of three » sous la forme « adjectif, adjectif, adjectif » ou « groupe court, groupe court et groupe court », qui donne une apparence d'exhaustivité ([miroir de la page](https://www.scribd.com/document/1002085780/Wikipedia-Signs-of-AI-writing), [discussion de la page](https://en.wikipedia.org/wiki/Wikipedia_talk:Signs_of_AI_writing/Archive_4)). Des contributeurs rappellent que les humains écrivent aussi par trois : c'est l'excès qui compte, pas l'usage.
- **Portée gonflée en fin de phrase.** « Tu as choisi le train, contribuant ainsi à un avenir plus durable. » Wikipédia décrit des « superficial analyses » : un commentaire sur l'importance du sujet, souvent ajouté par un participe présent en fin de phrase, parfois attribué à des tiers vagues ([recherche sur la page](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing)). TechCrunch résume : ces textes passent beaucoup de temps à dire pourquoi le sujet compte, en termes génériques comme « a pivotal moment » ([TechCrunch](https://techcrunch.com/2025/11/20/the-best-guide-to-spotting-ai-writing-comes-from-wikipedia/)). En français, « contribuant ainsi à », « témoignant de », « soulignant l'importance de » en sont l'équivalent (déduction).
- **Attribution floue.** « Les experts s'accordent à dire que l'avion pollue. » Wikipédia parle de « weasel wording » : une opinion prêtée à une autorité sans nom ; les modèles qui font des recherches peuvent même la prêter à une source réelle qui ne dit rien de tel ([recherche sur la page](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing)).
- **Variation élégante.** Le même objet appelé « le train », puis « le rail », puis « ce mode de transport ferroviaire ». Wikipédia relie ce tic à la pénalité de répétition des modèles, qui les pousse vers des synonymes recherchés ([recherche sur la page](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing)). La notion vient de Fowler (1906) et n'est pas propre à l'IA ([Elegant variation](https://en.wikipedia.org/wiki/Elegant_variation)).
- **Éviter « est ».** « Le score sert de repère », « ce duel se veut une invitation » au lieu de « le score est un repère ». Signalé par des résumés de la page Wikipédia (« serves as », « stands as »), non confirmé dans un extrait de la page elle-même ([Dataconomy](https://dataconomy.com/2025/09/04/wikipedia-releases-guide-to-spot-ai-written-articles/) cite « stands as a testament to »).
- **Annonce à deux-points ou question-réponse.** « Le résultat ? Deux tonnes de CO₂ en moins. », « La clé : bouger moins loin. » Ce tic n'apparaît que dans des guides d'écriture et des outils de nettoyage, pas dans une étude ni dans les extraits de Wikipédia ([avoid-ai-writing](https://github.com/conorbronsdon/avoid-ai-writing/blob/main/dist/avoid-ai-writing.md), source faible). La page française signale en revanche les titres de section en forme de question ([Aide:Identifier…](https://fr.wikipedia.org/wiki/Aide:Identifier_l'usage_d'une_IA_g%C3%A9n%C3%A9rative)).
- **Phrase-chute ou morale.** « Chaque geste compte. », « Et toi, quel sera ton prochain pas ? » en fin de paragraphe. Wikipédia relève les résumés de fin de section et les conclusions du type « défis et perspectives » ([The Decoder](https://the-decoder.com/heres-how-to-spot-ai-writing-according-to-wikipedia-editors/), [scriptgrain](https://scriptgrain.com/blog/wikipedia-signs-of-ai-writing)) ; la page française cite la section finale « Conclusion » ou « Héritage ». La phrase-chute courte est une extension de ce constat aux textes brefs (déduction).

## 3. Ponctuation et typographie

- **Tiret cadratin en incise ou en liaison.** « Le train — de loin le plus sobre — gagne ce duel. » La page française cite les tirets cadratins parmi les marqueurs de structure ([Aide:Identifier…](https://fr.wikipedia.org/wiki/Aide:Identifier_l'usage_d'une_IA_g%C3%A9n%C3%A9rative)). La page anglaise note que les tirets cadratins des IA sont souvent entourés d'espaces, à l'inverse des règles typographiques anglaises ; selon un résumé, elle range désormais leur surabondance parmi les indices « historiques », une étude de juillet 2026 ne trouvant plus que Claude à les employer plus que les rédacteurs professionnels ([TechSpot](https://www.techspot.com/news/109186-subtle-signs-give-away-chatgpt-writing-according-wikipedia.html), [MakeUseOf](https://www.makeuseof.com/wikipedia-best-ai-writing-detection-guide/)). Ces deux versions n'ont pas pu être départagées. Le 14 novembre 2025, Sam Altman a annoncé que ChatGPT respecte enfin la consigne de ne pas en mettre, si elle figure dans les instructions personnalisées ([TechCrunch](https://techcrunch.com/2025/11/14/openai-says-its-fixed-chatgpts-em-dash-problem/)). Voir la section 5 pour l'usage français.
- **Majuscules de titre à l'anglaise.** « Compare Ton Empreinte Carbone ». La page française cite les « majuscules superflues dans les titres » ; la page anglaise, le « Title Case » là où l'on attend une seule majuscule ([TechSpot](https://www.techspot.com/news/109186-subtle-signs-give-away-chatgpt-writing-according-wikipedia.html)). En français, la règle est la majuscule au seul premier mot (et aux noms propres) ; la majuscule à chaque mot est un usage anglais ([Kobo, règles typographiques](https://www.kobo.com/fr/kobo-writing-life/blog/quelles-sont-les-regles-typographiques-a-connaitre-en-francais-italique-majuscules-chiffres), [règles typographiques, OpenEdition](https://journals.openedition.org/rh19/3841?file=1)). Ce marqueur se transpose bien : en français il trahit le calque de l'anglais, qu'il vienne d'une IA ou d'un humain.
- **Guillemets anglais.** “Duel” au lieu de « Duel ». En français, les guillemets anglais ne servent qu'aux citations dans une citation ([règles typographiques, OpenEdition](https://journals.openedition.org/rh19/3841?file=1)). **Ne se transpose pas tel quel** : Wikipédia en anglais signale les guillemets et apostrophes courbes (“ ” ’) à la place des droits, en précisant que ce n'est pas une preuve à lui seul, et que ChatGPT et DeepSeek les produisent quand Gemini et Claude ne le font pas, en général ([TechSpot](https://www.techspot.com/news/109186-subtle-signs-give-away-chatgpt-writing-according-wikipedia.html)). En français, l'apostrophe courbe ’ est la forme soignée ; seuls les guillemets “ ” dans un texte français sont suspects (déduction).
- **Emojis en tête de titre ou de puce.** « 🌍 Ton bilan », « ✅ Bonne réponse ». Wikipédia cite les emojis placés devant les titres de section ou les éléments de liste, signe surtout des anciennes versions des assistants ([TechSpot](https://www.techspot.com/news/109186-subtle-signs-give-away-chatgpt-writing-according-wikipedia.html)).
- **Gras en rafale et puces à intitulé gras.** « **Transport :** le train émet… » répété à chaque puce. Wikipédia anglais cite l'excès de gras et les listes verticales où chaque élément commence par un intitulé en gras suivi de deux-points ; la page française cite les passages en gras et les listes à puces fréquentes.

## 4. Structure et ton

- **Ton promotionnel.** « Découvre une expérience unique et captivante. » Wikipédia décrit des modèles qui peinent à garder un ton neutre et glissent vers la publicité ou le guide touristique (« rich cultural heritage », « breathtaking », « nestled in the heart of ») ([Dataconomy](https://dataconomy.com/2025/09/04/wikipedia-releases-guide-to-spot-ai-written-articles/), [Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing)). La page française cite le ton promotionnel ou la « langue de bois ».
- **Ton édifiant.** « Ensemble, faisons la différence pour notre planète. » Le rappel répété de l'importance du sujet est décrit par Wikipédia (voir « portée gonflée »). Le versant moralisateur, propre à un jeu sur l'écologie, est une déduction.
- **Phrases creuses, pas de détail concret.** « Tes choix ont un impact sur l'environnement » au lieu de « Paris-Marseille en avion : 80 kg de CO₂ ». La page française cite un « usage abondant de stéréotypes, phrases creuses ou superficielles » ([Aide:Identifier…](https://fr.wikipedia.org/wiki/Aide:Identifier_l'usage_d'une_IA_g%C3%A9n%C3%A9rative)). L'étude sur les discours présidentiels décrit un style chargé de noms et d'adjectifs, pauvre en verbes ([arXiv 2411.18382](https://arxiv.org/abs/2411.18382)) ; un article de The Conversation parle d'un style « impersonnel et uniformisé », peu d'expressions locales ([The Conversation](https://theconversation.com/vocabulaire-et-diversite-linguistique-comment-lia-appauvrit-le-langage-252944)).
- **Sections et paragraphes de même gabarit.** La page française cite des sections de un à trois paragraphes et des listes à puces fréquentes. Une étude anglophone sur les textes de ChatGPT note qu'il varie peu d'un registre à l'autre ([arXiv 2508.16385](https://arxiv.org/abs/2508.16385), via résumé). L'idée de phrases toutes de même longueur, sans aspérité, est répandue dans les guides mais n'a pas été trouvée mesurée en français (déduction).
- **Conclusion qui résume.** Section finale « En résumé », « Conclusion », dernier paragraphe qui répète ce qui précède. Page française (« Conclusion », « Héritage ») ; Wikipédia anglais (résumés de fin de section, selon [The Decoder](https://the-decoder.com/heres-how-to-spot-ai-writing-according-to-wikipedia-editors/)) ; liste de presse française (« en conclusion », « comme nous l'avons vu »).

## 5. Ce qui ne prouve rien

- **Un indice seul.** Wikipédia demande de chercher une combinaison de signes, rappelle que les modèles ont appris sur des textes humains (dont Wikipédia elle-même) et présente sa liste comme des « potential signs of a problem, not the problem itself » ([scriptgrain](https://scriptgrain.com/blog/wikipedia-signs-of-ai-writing), [TechCrunch](https://techcrunch.com/2025/11/20/the-best-guide-to-spotting-ai-writing-comes-from-wikipedia/)). La page française dit que ces traits orientent sans prouver et que le plus sûr reste de vérifier les sources citées.
- **Les « indicateurs inefficaces » selon Wikipédia.** Une grammaire parfaite (beaucoup de contributeurs écrivent bien ou sont rédacteurs de métier), une prose « fade » ou « robotique », un style formel ou universitaire, un mot de liaison isolé ([recherche sur la page](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing)).
- **Le tiret cadratin en français.** C'est un signe ancien de la typographie française : l'Office québécois de la langue française le décrit pour les dialogues, la mise en valeur d'un passage et les listes, au même titre que le demi-cadratin ([OQLF, tiret cadratin](https://vitrinelinguistique.oqlf.gouv.qc.ca/fiche-gdt/fiche/8392388/tiret-cadratin), [OQLF, tiret demi-cadratin](https://vitrinelinguistique.oqlf.gouv.qc.ca/fiche-gdt/fiche/8392386/tiret-demi-cadratin)). Plusieurs articles rappellent qu'il ne permet pas de conclure à l'IA ([Ouest-France, raccourcis clavier](https://les-raccourcis-clavier.ouest-france.fr/tiret-cadratin-ia/), [Le Soleil](https://lesoleil.sn/le-decodeur/chronique/le-tiret-cadratin-cette-fausse-preuve-dun-texte-ecrit-par-lintelligence-artificielle-par-cheikh-tidiane-ndiaye/)). Ce qui peut éveiller l'attention, selon Phonandroid, c'est plutôt un cadratin là où l'usage français mettrait un demi-cadratin ou une virgule ([Phonandroid](https://www.phonandroid.com/?p=2664216), source secondaire).
- **Les triades et le style « bien construit ».** Les humains écrivent aussi par trois, et la structure en dissertation est enseignée et admise par de nombreux guides de style ([discussion de la page](https://en.wikipedia.org/wiki/Wikipedia_talk:Signs_of_AI_writing/Archive_4)).
- **Les détecteurs automatiques.** OpenAI a retiré son propre détecteur le 20 juillet 2023 « due to its low rate of accuracy » : il ne reconnaissait que 26 % des textes d'IA et accusait à tort 9 % des textes humains ([OpenAI](https://openai.com/index/new-ai-classifier-for-indicating-ai-written-text/), [TechCrunch](https://techcrunch.com/2023/07/25/openai-scuttles-ai-written-text-detector-over-low-rate-of-accuracy/)). Sept détecteurs testés par Liang et al. ont classé comme écrits par une IA 61 % de dissertations TOEFL de non-natifs, contre presque aucune de collégiens natifs ([Liang et al., arXiv 2304.02819](https://arxiv.org/abs/2304.02819), [Stanford HAI](https://hai.stanford.edu/news/ai-detectors-biased-against-non-native-english-writers)). En français, Next a constaté en 2023 que la plupart des détecteurs testés échouaient à repérer un texte généré par ChatGPT ([Next](https://next.ink/article/71730/comment-tenter-didentifier-textes-emanant-dintelligences-artificielles-generatives)).
- **Les lecteurs humains.** Sur un corpus français et anglais, Alavoine et al. trouvent que les textes générés partagent des traits avec les textes humains sans être clairement identifiables par les participants ([LREC-COLING 2024](https://aclanthology.org/2024.lrec-main.919)).
- **Des mots qui passent dans la langue.** Des humains reprennent le vocabulaire des assistants (étude du Max Planck Institute sur des vidéos universitaires, rapportée par [Siècle Digital](https://siecledigital.fr/2025/06/24/quand-lhumain-parle-comme-chatgpt-une-etude-prouve-que-notre-langage-est-influence-par-lia/)) : un mot à la mode n'est pas une signature.
- **Des tics qui changent.** « Delve » a reculé dès fin 2024 ; Grok surutiliserait encore « underscore » en 2026 ; chaque modèle a son style ([Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing), d'après les extraits). Une liste de mots vieillit vite.

## Grille de relecture pour des textes d'interface

Pensée pour les textes courts d'un jeu grand public qui tutoie : titres et boutons, phrases d'explication. Chaque code peut être cité dans un inventaire (par exemple « écran de résultat, ligne 3 : T1, V1 »). Le choix des marqueurs et leur regroupement sont une déduction à partir des sources ci-dessus ; la source de chaque marqueur est dans les sections 1 à 4.

**Vocabulaire**

- **V1. Emphase passe-partout.** « crucial », « essentiel », « clé », « incontournable », « véritable » : le mot ajoute-t-il une information, ou seulement de l'importance ?
- **V2. Image d'exploration ou de mise en valeur.** « plonger dans », « découvrir l'univers de », « met en lumière », « souligne » là où « montre » ou rien suffirait.
- **V3. Connecteur de dissertation.** « en outre », « par ailleurs », « il est important de noter », « comme nous l'avons vu ».
- **V4. Formule de service ou vouvoiement.** « n'hésitez pas à », « bien sûr ! », « j'espère que… », tout « vous » dans un jeu qui tutoie.

**Tournures**

- **T1. Fausse opposition.** « Ce n'est pas X, c'est Y », « pas seulement X, mais Y ».
- **T2. Triade.** Trois adjectifs ou trois verbes à la suite, surtout s'il y en a dans plusieurs textes voisins.
- **T3. Portée gonflée.** Fin de phrase en « contribuant ainsi à », « pour un avenir plus durable », « pour la planète » qui n'ajoute rien de vérifiable.
- **T4. Annonce à deux-points ou question-réponse.** « Le résultat ? … », « La clé : … ».
- **T5. Chute ou morale.** Dernière phrase qui résume ou fait la leçon : « Chaque geste compte. »
- **T6. Variation de synonymes.** Un même objet du jeu nommé de plusieurs façons d'un écran à l'autre.

**Ponctuation et typographie**

- **P1. Tiret cadratin en liaison.** « — » utilisé pour relier ou commenter, surtout s'il revient souvent ou remplace une virgule ou des deux-points.
- **P2. Majuscules à l'anglaise.** Une majuscule à chaque mot d'un titre ou d'un bouton.
- **P3. Guillemets anglais.** “ ” au lieu de « ».
- **P4. Emoji de décoration.** Emoji en tête de titre, de bouton ou de puce, sans rôle dans le jeu.
- **P5. Gras en série.** Puces qui commencent toutes par un intitulé en gras suivi de deux-points, ou gras sur plusieurs mots par phrase.

**Structure et ton**

- **S1. Ton promotionnel ou édifiant.** « expérience unique », « ensemble, faisons la différence ».
- **S2. Phrase creuse.** Aucune donnée, aucun exemple, aucun nom propre là où le jeu en a (un trajet, un chiffre, une source).
- **S3. Gabarit répété.** Textes voisins de même longueur et de même construction, sans phrase qui dépasse.

Rappel tiré de la section 5 : un code relevé seul ne dit pas qu'un texte vient d'une IA. Il signale un endroit où la voix peut être plus directe.

## Ce qui reste incertain

- **Le contenu exact des deux pages Wikipédia**, en particulier le statut actuel du tiret cadratin sur la page anglaise (indice courant ou « historique ») et la liste des formulations de la page française. À relire dès que les domaines Wikipédia sont autorisés.
- **Le vocabulaire surreprésenté en français** : aucune étude de corpus du type Kobak n'a été trouvée pour le français. « Véritable » et « au cœur de » n'ont aucune source.
- **Le chiffre de « essentiel »** (deux fois plus fréquent chez ChatGPT) vient d'un extrait de tableau, à vérifier dans l'article.
- **Le classement TechnoPreneurship** relayé par la presse n'a pas été retrouvé à la source ; sa méthode est inconnue.
- **Les tournures « Le résultat ? » et « ce n'est pas X, c'est Y »** ne sont documentées en français que par des guides et des blogs.

## Sources

Toutes consultées le 05/12/2026, par extraits de moteur de recherche (voir « Limite de cette recherche »).

Sources de référence :

- Wikipedia:Signs of AI writing (WikiProject AI Cleanup) : https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing
- Discussion de cette page, archive 4 : https://en.wikipedia.org/wiki/Wikipedia_talk:Signs_of_AI_writing/Archive_4
- Aide:Identifier l'usage d'une IA générative (Wikipédia en français) : https://fr.wikipedia.org/wiki/Aide:Identifier_l'usage_d'une_IA_g%C3%A9n%C3%A9rative
- Wikipédia:Intelligence artificielle générative (règle francophone) : https://fr.wikipedia.org/wiki/Wikip%C3%A9dia:Intelligence_artificielle_g%C3%A9n%C3%A9rative

Études :

- Kobak et al., « Delving into LLM-assisted writing in biomedical publications through excess vocabulary », Science Advances, 2025 : https://arxiv.org/abs/2406.07016
- Liang et al., « Monitoring AI-Modified Content at Scale », ICML 2024 : https://arxiv.org/abs/2403.07183
- Liang et al., « GPT detectors are biased against non-native English writers », Patterns, 2023 : https://arxiv.org/abs/2304.02819
- Labbé, Labbé et Savoy, « ChatGPT as speechwriter for the French presidents », Digital Scholarship in the Humanities, 2025 : https://arxiv.org/abs/2411.18382
- Alavoine et al., « Limitations of Human Identification of Automatically Generated Text », LREC-COLING 2024 : https://aclanthology.org/2024.lrec-main.919
- Analyse du style de ChatGPT par registre : https://arxiv.org/abs/2508.16385
- OpenAI, retrait de son détecteur : https://openai.com/index/new-ai-classifier-for-indicating-ai-written-text/

Typographie :

- OQLF, tiret cadratin : https://vitrinelinguistique.oqlf.gouv.qc.ca/fiche-gdt/fiche/8392388/tiret-cadratin
- OQLF, tiret demi-cadratin : https://vitrinelinguistique.oqlf.gouv.qc.ca/fiche-gdt/fiche/8392386/tiret-demi-cadratin
- Règles typographiques (OpenEdition, revue RH19) : https://journals.openedition.org/rh19/3841?file=1
- Règles typographiques (Kobo Writing Life) : https://www.kobo.com/fr/kobo-writing-life/blog/quelles-sont-les-regles-typographiques-a-connaitre-en-francais-italique-majuscules-chiffres

Sources secondaires (presse, blogs) :

- TechCrunch, guide de Wikipédia : https://techcrunch.com/2025/11/20/the-best-guide-to-spotting-ai-writing-comes-from-wikipedia/
- TechCrunch, ChatGPT et le tiret cadratin : https://techcrunch.com/2025/11/14/openai-says-its-fixed-chatgpts-em-dash-problem/
- TechCrunch, retrait du détecteur d'OpenAI : https://techcrunch.com/2023/07/25/openai-scuttles-ai-written-text-detector-over-low-rate-of-accuracy/
- IEEE Spectrum, WikiProject AI Cleanup : https://spectrum.ieee.org/wikipedia-wikiproject-ai-writing-cleanup
- TechSpot : https://www.techspot.com/news/109186-subtle-signs-give-away-chatgpt-writing-according-wikipedia.html
- MakeUseOf : https://www.makeuseof.com/wikipedia-best-ai-writing-detection-guide/
- The Decoder : https://the-decoder.com/heres-how-to-spot-ai-writing-according-to-wikipedia-editors/
- Dataconomy : https://dataconomy.com/2025/09/04/wikipedia-releases-guide-to-spot-ai-written-articles/
- scriptgrain (commentaire critique de la page) : https://scriptgrain.com/blog/wikipedia-signs-of-ai-writing
- Miroir de la page (Scribd) : https://www.scribd.com/document/1002085780/Wikipedia-Signs-of-AI-writing
- Stanford HAI : https://hai.stanford.edu/news/ai-detectors-biased-against-non-native-english-writers
- Ouest-France, expressions de ChatGPT : https://www.ouest-france.fr/leditiondusoir/2025-02-26/si-les-mails-de-votre-collegue-sont-truffes-de-ces-expressions-c-est-parce-qu-il-utilise-chatgpt-a056c599-2c06-4c0e-b1bc-dfefbaeba817
- Journal du Net : https://www.journaldunet.com/management/emploi-cadres/1539365-im1-collegue-utilise-chatgpt/
- Blog du Modérateur, mots de ChatGPT : https://www.blogdumoderateur.com/chatgpt-mots-utilises-chatbot/
- Ouest-France, tiret cadratin : https://les-raccourcis-clavier.ouest-france.fr/tiret-cadratin-ia/
- Le Soleil, chronique sur le tiret cadratin : https://lesoleil.sn/le-decodeur/chronique/le-tiret-cadratin-cette-fausse-preuve-dun-texte-ecrit-par-lintelligence-artificielle-par-cheikh-tidiane-ndiaye/
- Phonandroid : https://www.phonandroid.com/?p=2664216
- Next, identifier les textes d'IA (2023) : https://next.ink/article/71730/comment-tenter-didentifier-textes-emanant-dintelligences-artificielles-generatives
- The Conversation, appauvrissement du vocabulaire : https://theconversation.com/vocabulaire-et-diversite-linguistique-comment-lia-appauvrit-le-langage-252944
- Siècle Digital, humains qui parlent comme ChatGPT : https://siecledigital.fr/2025/06/24/quand-lhumain-parle-comme-chatgpt-une-etude-prouve-que-notre-langage-est-influence-par-lia/
- hyper.ai, étude Graphite : https://hyper.ai/fr/stories/33280aa886acff1bdee4c153e59c1ad8
- iasignal (guide, source faible) : https://www.iasignal.com/blog/mots-chatgpt-trop-utilises
- Guide pour « humaniser » un texte (source faible) : https://guide-humaniser-chat-gpt.netlify.app/
- avoid-ai-writing (consignes d'écriture, source faible) : https://github.com/conorbronsdon/avoid-ai-writing/blob/main/dist/avoid-ai-writing.md
