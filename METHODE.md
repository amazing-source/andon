# Méthode de calcul et contrôle des preuves

## Question posée

Quelles équipes ont maintenu une qualité observable pendant la nuit, et comment réagissent-elles quand un écart apparaît avant fusion ? Le classement est une expérience de comparaison. Il ne distribue aucun prix. La valeur fonctionnelle, la satisfaction des utilisateurs, la difficulté du périmètre et les décisions du jury restent hors champ.

## Provenance

L’édition est figée sur [Haingue/nuitdelinfo2026 au commit e78164c](https://github.com/Haingue/nuitdelinfo2026/tree/e78164c444acbd69ed3d039aea1d6189e623584e). La fenêtre s’étend du **3 décembre 2026 à 12 h au 4 décembre à 8 h**, heure de Paris. Les horodatages des fichiers normalisés conservent leur décalage d’origine.

| Fichier public épinglé | Usage dans Andon |
|---|---|
| [Inscriptions](https://github.com/Haingue/nuitdelinfo2026/tree/e78164c444acbd69ed3d039aea1d6189e623584e/teams) | 62 fichiers, nom, dépôt et chemin de preuve. |
| [Classement publié](https://github.com/Haingue/nuitdelinfo2026/blob/e78164c444acbd69ed3d039aea1d6189e623584e/data/leaderboard.json) | 61 lignes, rangs et scores d’origine, éligibilité et dernière évaluation publiée. Certaines publications de clôture sont postérieures à 8 h. Cette photographie reste séparée des séries temporelles. |
| [Historique v2](https://github.com/Haingue/nuitdelinfo2026/blob/e78164c444acbd69ed3d039aea1d6189e623584e/data/scores-history.json) | 1 253 relevés du sous-total qualité sur 60 retenus dans la fenêtre. Un zéro publié est un sous-total observé, sans conclusion sur le statut du gate. |
| [Rescannage du 11 décembre](https://github.com/Haingue/nuitdelinfo2026/blob/e78164c444acbd69ed3d039aea1d6189e623584e/data/rescan-20261211T143636Z.json) | 1 423 relevés de couverture disponibles après filtrage, dédoublonnage et sélection des dossiers. |
| [Classement du rescannage](https://github.com/Haingue/nuitdelinfo2026/blob/e78164c444acbd69ed3d039aea1d6189e623584e/data/rescan-leaderboard-20261211T143636Z.json) | Comparaison des versions, sans remplacer la photographie de clôture. |

Le [registre](data/registrations.json) est rapproché du champ `details.identity.repo_id` du classement. L’identifiant stable regroupe les transferts, les anciennes adresses et les variantes typographiques. Les cinq regroupements concernent 1 of 1’s, 4bits, Friteuse à RAM, Le plus beau maçon de France… et Les Spectres d’Hadès. Le départage retient le dossier publié avec le plus de mesures finales renseignées, puis le plus de couvertures par SHA, puis le plus de relevés v2, puis le premier chemin d’inscription par ordre lexical. Le score n’intervient jamais. Les rangs de toutes les variantes sont consultables sur la fiche. 35 dépôts distincts restent marqués éligibles dans la source, sur 37 lignes éligibles.

Les noms actuels des dépôts sont ceux de GitHub lors de l’extraction du 13 décembre 2026. Chaque inscription, même absente du tableau de clôture, reste rattachée au résultat de son dépôt. Le décompte des équipes repose sur l’hypothèse d’une équipe par dépôt.

## Avant et après fusion

La [vue des fusions](https://amazing-source.github.io/andon/#merges) et son [CSV](reports/fusions.csv) distinguent deux questions. Le dernier changement soumis a-t-il reçu un verdict pendant la PR ? Quel verdict a reçu le commit intégré dans le contexte de la branche ?

| Verdict exploitable sur le dernier SHA de la PR | Verdict exploitable sur le commit intégré | Fusions |
|---|---|---:|
| Oui | Oui | 921 |
| Oui | Inconnu | 141 |
| Inconnu | Oui | 384 |
| Inconnu | Inconnu | 240 |

Avant fusion, le dernier contrôle Sonar terminé dans la PR doit porter sur sa dernière révision. Après fusion, GitHub fournit `base.ref` et `merge_commit_sha`. Pour enrichir l’archive, on exige le même identifiant de dépôt, le même numéro de PR, le même SHA de tête et la même heure de fusion. Andon retient la première analyse de la branche principale Sonar dont `revision` égale exactement le SHA intégré, strictement après la fusion et au plus tard à la clôture. Pour une PR visant une autre branche, aucune analyse de cette autre branche n’est recherchée.

Le collecteur rapproche `api/project_analyses/search` et `api/measures/search_history` à la seconde exacte. Si plusieurs analyses coïncident, `api/qualitygates/project_status` permet de les départager par identifiant. Le lien dans chaque ligne ouvre cette dernière source. Le verdict et les critères sont conservés sans projection d’un état courant sur le passé. Les 14 analyses sans verdict, les révisions sans correspondance et l’historique inaccessible d’un dépôt restent inconnus. Plusieurs PR peuvent partager une analyse. Les effectifs décrivent les fusions, pas un nombre d’incidents indépendants.

Sur 921 paires, 54 PR vertes ont une branche rouge après fusion, dans 18 dépôts. Le périmètre du nouveau code, les règles appliquées ou l’état de la branche peuvent différer. Examiner les conditions Sonar avant d’attribuer une cause. Ces analyses n’ajoutent aucun point, ne ferment aucun épisode et ne remplacent aucun contrôle manquant.

**Exemple vérifié manuellement.** Sur 1 of 1’s, la [PR 67](https://github.com/amazing-source/nuit-de-l-info/pull/67/files) ajoute le [workflow de contrôle sur PR](https://github.com/amazing-source/nuit-de-l-info/blob/70a8bf6fb4879149b149ae6011c6b24c0763b182/.github/workflows/quality-gate.yml). Sur `main`, 43 fusions précèdent cet ajout et 26 sur 26 ont un verdict avant intégration à compter de cette PR incluse. Sur les 44 fusions toutes cibles confondues sans verdict avant intégration, 41 en ont un après, dont 38 rouges sur la seule couverture du nouveau code. Cette annotation facultative repose sur le SHA d’ajout du fichier. Elle ne permet pas de déduire qu’aucun autre contrôle n’existait auparavant.

## Comparer deux systèmes de mesure

Le [règlement](https://github.com/Haingue/nuitdelinfo2026/blob/e78164c444acbd69ed3d039aea1d6189e623584e/README.md) et le [script disponible](https://github.com/Haingue/nuitdelinfo2026/blob/e78164c444acbd69ed3d039aea1d6189e623584e/scoring/scoring.py) évoluent. La version du script au commit épinglé diffère de la version 2 identifiée dans l’historique. On ne peut pas attribuer rétrospectivement chaque point à cette version du code.

- Un workflow GitHub peut se terminer avec succès malgré un gate rouge. Les statuts techniques des workflows Toyota ne suffisent donc pas à reconstruire les reprises sur PR.
- Dans les 2 345 créneaux bruts du [rescannage](https://github.com/Haingue/nuitdelinfo2026/blob/e78164c444acbd69ed3d039aea1d6189e623584e/quality_factory/rescan.py), 169 portent un gate marqué connu et aucun ne donne les 20 points d’un vert. Aucun n’a de mesure de chaîne logicielle marquée connue. Andon exclut ces gates historiques de la reconstruction des épisodes.
- Le bonus de cinq points repose sur la durée des rouges dans le règlement. L’absence de rouge détecté et l’absence de rouge de plus de trente minutes sont deux conditions différentes. Le bonus de trois points nécessite une relation de révision. La preuve de filiation est disponible pour certains cas. Ni les trous de collecte ni le périmètre de la règle ne permettent d’attribuer automatiquement des bonus officiels.
- Une équipe déjà au niveau cible peut n’avoir aucune pente ascendante. Andon valorise le maintien du niveau. Le volume de commits, les lignes de code, les horaires de travail et le nombre de problèmes créés n'apportent aucun point.

## Classement principal

Le [palmarès Andon](reports/palmares.md) applique un choix de priorités aux traces des 3 et 4 décembre 2026. Le périmètre initial retient les 35 dépôts marqués éligibles dans la publication. Le [tableau complet](reports/palmares.csv) contient les 57 dépôts, leur rang global, leur rang parmi les éligibles le cas échéant et leur rang à la source. Une équipe peut avoir changé de nom. L’unité de calcul reste le dépôt.

| Axe | Points par défaut | Règle |
|---|---:|---|
| Livraison | 60 | Gate final validé et couverture globale plafonnée à la cible, 15 chacun. Maintenabilité et sécurité, 10 chacune pour A, 6 pour B, 3 pour C, 0 pour D ou E. Tests réussis et absence de vulnérabilité élevée ou critique signalée par Trivy, 5 chacun. |
| Trajectoire | 20 | 10 × nombre de créneaux à la cible sur les 64 premiers / 64, plus 10 × nombre de créneaux à la cible sur les 16 derniers / 16. Cible initiale de 80 % de couverture globale. |
| Fusions | 20 | 20 × somme des crédits / nombre total de PR fusionnées pendant le défi. Le dernier contrôle Sonar observé avant fusion doit porter sur le dernier SHA de la PR. Vert, 1 crédit. Vert avec au moins une reprise au-delà de 30 minutes, 0,5. Rouge, 0. |

**Pourquoi ces choix ?** La livraison reste majoritaire. La moitié des points de trajectoire est réservée aux quatre dernières heures pour reconnaître une reprise durable. Un créneau de fin pèse donc quatre fois autant qu’un créneau des seize premières heures. Un bon départ reste valorisé. Les corrections rapides reçoivent le même crédit qu’un passage direct au vert, sans prime à la création d’un incident. La grille de temps fixée à l’avance empêche d’améliorer les points démontrés en masquant des mesures faibles ou en répétant les bonnes.

**Calcul du rang.** Les trois fractions sont multipliées par les poids du profil. La somme est arrondie au centième après pondération. Le rang vaut un plus le nombre de dépôts du périmètre dont le total est strictement supérieur. Les égalités suivent le schéma 1, 2, 2, 4. Le filtre de recherche conserve le rang du périmètre. Les profils Livraison (80/10/10), Trajectoire (40/40/20) et Fusions (40/20/40) testent les priorités sur les mêmes observations. Le réglage du poids des PR de la simulation v1 reste indépendant.

**Traçabilité et incertitude.** La borne basse crédite uniquement les preuves disponibles. La borne haute ajoute le maximum de chaque critère inconnu, créneau absent et fusion sans verdict exploitable. En l’absence de toute fusion, la composante entière reste inconnue. Le meilleur rang compte les autres bornes basses strictement au-dessus de son plafond, plus un. Le pire compte les autres plafonds strictement au-dessus de son minimum, plus un. Ces extrêmes ne décrivent aucune probabilité. La méthode avantage les dépôts les mieux instrumentés. Six des 35 dépôts éligibles n’ont aucune fusion observable. Les intervalles de 30 dépôts éligibles permettent encore mathématiquement une place dans les trois premiers.

**Vérifications avant décision.** Des PR faciles au vert peuvent diluer le poids d’un rouge dans une moyenne. Un seul verdict rouge final déclenche donc une revue visible, même pour l’équipe en tête. Examiner le SHA, la branche visée et les contrôles exigés par le règlement avant de décider l’éligibilité. Les alertes ne sont jamais effacées par des PR supplémentaires. Vérifier également l’intégrité du périmètre de couverture et les comportements effectivement exercés par les tests. Un pourcentage élevé peut coexister avec des défauts non détectés.

**Cas d’étude.** Pour 1 of 1’s, 60 + 10 × (6/64 + 16/16) + 20 × 26/70 donne 78,37 points établis. Les 34 créneaux inconnus et 44 fusions sans verdict exploitable représentent jusqu’à 17,88 points supplémentaires. Les 24 créneaux sous la cible coûtent 3,75 points de manière certaine. La [PR #89](https://github.com/amazing-source/nuit-de-l-info/pull/89), revenue au vert en 7 min 06 s, reçoit un crédit entier. Sa couverture de nouveau code ne remplace jamais une mesure de couverture globale du dépôt.

**Performance des équipes.** Le [détail par type](reports/changements.csv) expose les nombres de fusions et les cycles médians entre ouverture et fusion, ainsi que les validations, reprises lentes et inconnues. Chaque classement par type est une suggestion issue du titre ou des étiquettes. Les PR « À qualifier » restent visibles. Le nombre de PR, leur vitesse, les lignes de code et le nombre de commits ne déterminent aucun point. Avant de conclure à une différence de performance, examiner un échantillon de changements de difficulté similaire avec les équipes.

**Action proposée.** La fiche et le CSV utilisent la première vérification applicable. Les risques de livraison, les fusions au rouge et les reprises lentes passent avant les lacunes de collecte. Viennent ensuite les pertes de couverture récentes, les relevés manquants, puis les écarts plus anciens. Quand ces indicateurs sont satisfaits, vérifier la capacité des tests à détecter une régression. Cette suggestion aide à organiser la revue sans ajouter de points.

## Diagnostic par preuves

Le [rapport de diagnostic](reports/diagnostic.md) commence par les objectifs de l’équipe. Le classement à points reste disponible pour la discussion des pondérations. Le diagnostic utilise les mêmes événements et sépare ce que l’on peut conclure des préférences du jury.

### Des conditions que le volume ne compense pas

- **Livraison**. Examiner séparément le gate final, la maintenabilité A, la sécurité A, la cible de couverture globale, Trivy sans alerte haute ou critique et les tests réussis. Chaque condition est vraie, fausse ou indéterminée. Un succès sur un autre critère ne retire aucun écart.
- **Suivi**. Fixer la fenêtre et la cadence indépendamment des envois. Ici, 80 quarts d’heure terminés entre 12 h 15 et 8 h incluses. Un relevé de couverture à la cible valide son créneau une seule fois. Une répétition identique ne change rien, des valeurs contradictoires pour le même créneau bloquent le calcul. Un créneau vide demeure inconnu, y compris au début de la nuit. L’archive contient 1 423 relevés pour 4 560 créneaux possibles. Un manque peut venir de la collecte, du calendrier réel de travail ou de l’absence de commit sélectionné.
- **Progression**. Comparer les deux derniers blocs complets de quatre heures sur la même grille. La part de relevés conformes décrit le maintien de la cible. Son évolution ne représente pas une augmentation de la couverture du code du même nombre de points. On ne donne aucun bonus pour partir bas. Les quatre heures sont un choix d’analyse explicite.
- **Fusions**. Le critère « toutes les fusions au vert » exige un verdict positif vérifiable sur chacun des derniers SHA. Un rouge final observé suffit pour constater un écart. Ajouter des fusions faciles ne peut l’effacer. En l’absence de rouge, si au moins un verdict manque, le résultat reste indéterminé. Un dépôt sans fusion sort des comparaisons incluant ce critère. Un résultat sur une seule fusion et un résultat sur 100 fusions ne donnent pas la même information prédictive. Les effectifs restent visibles.
- **Réaction**. Distinguer les retours sur une autre révision dans le délai, les retours tardifs, les relances du même SHA et les épisodes sans reprise observée. Le délai cible reste inclusif. Aucun point au nombre de rouge-vert. Une équipe sans incident n’a aucune occasion de démontrer son délai de reprise.

### Bornes et comparaison

Si `g` créneaux passent le seuil, `r` sont sous le seuil et `u` manquent, la proportion compatible avec les faits se situe entre `g / N` et `(g + u) / N` avec `N = g + r + u`. Le minimum n’augmente jamais si une observation disparaît. Retirer un écart augmente l’incertitude. Pour deux blocs A et B, la variation est comprise entre `min(B) − max(A)` et `max(B) − min(A)`. Ce sont des bornes logiques conditionnées aux archives, sans hypothèse sur le mécanisme de collecte.

Pour les huit critères comparés, l’équipe A a un avantage documenté sur B si, sur chaque axe, le minimum de A atteint au moins le maximum de B, avec au moins une inégalité stricte. Pour un critère binaire, une preuve positive donne [1,1], un écart [0,0] et une inconnue [0,1]. Le septième axe est la part de créneaux à la cible, le huitième la validation de toutes les fusions. La progression et la réaction alimentent la revue sans créer d’incitation à dégrader le départ ou à provoquer un échec.

La règle est une forme conservatrice de dominance de Pareto. Elle ne postule aucune équivalence entre une seconde gagnée en CI et un point de couverture. Elle peut refuser des comparaisons que d’autres choix de risque autoriseraient. Sur les 47 dépôts avec fusions, elle donne deux avantages stricts parmi 1 081 paires. Les paires restantes incluent les profils opposés, les égalités et les lacunes de preuve. Cela ne démontre ni l’égalité de toutes les équipes ni l’impossibilité de construire un autre classement. Cela mesure le peu d’ordres que l’on peut défendre avec ces règles et ces traces.

### Vérifier qu’un score résiste aux manipulations

`src/proof.mjs` rejoue trois modifications hypothétiques sur les séries normalisées. Les scénarios gardent seulement les quatre dernières heures, suppriment les relevés sous les cibles respectives de couverture et de qualité v2, ou répètent une fois les relevés favorables. Ils ne modifient ni les PR ni la livraison. L’ancien score est calculé avec un poids de PR nul. Les 29, 33 et 35 hausses mesurées portent sur les points de cette simulation. Les trois zéros du diagnostic portent sur le minimum de créneaux de couverture démontrés, pas sur un nouveau score global. La duplication est simulée après ingestion et ne prouve pas qu’un doublon puisse traverser la collecte d’origine.

Le test automatisé retire aussi chaque relevé séparément, soit 1 423 essais. Aucun retrait ne crée d’avantage strict pour le dépôt concerné. Une suppression peut encore empêcher de conclure à son désavantage. Cette limite justifie de conserver les événements originaux dans un registre sous contrôle de l’organisateur. La grille ne protège pas contre un faux rapport attesté à tort, une modification du périmètre analysé, la disparition d’une PR entière avant archivage ou le contournement des PR par des envois directs.

### Contrôle indépendant sur l’intro

Le [script expérimental](src/experiment.mjs) vérifie les empreintes des six fichiers sources du [commit de clôture](https://github.com/amazing-source/nuit-de-l-info/tree/2f8b1f757835c2373dfec06097367a8a8913bd30/src/features/musee), lit les deux suites Vitest et prépare un témoin et huit copies modifiées dans un dossier temporaire. Aucune modification du dépôt étudié. Une mutation n’est retenue que si le témoin passe et qu’un contrôle indépendant constate la différence attendue. Les suites du dépôt restent identiques. Les tests ajoutés fixent par exemple le délai attendu de secours à 25 s, indépendamment de la constante utilisée par la production.

Les huit modifications ont été choisies à la main. Le doublement de deux délais, la mise en minuscules d’une requête et la confusion d’un mot de la requête avec une option de l’URL laissent passer les 40 tests de ces deux fichiers. Les quatre autres modifications font échouer au moins un test du projet. Les huit contrôles supplémentaires ont été conçus pour ces cas. Ces résultats ne sont ni un taux de détection représentatif ni un score de l’équipe. Il s’agit d’une expérience sur deux suites, sans navigateur et sans mesure de couverture additionnelle.

Pour reproduire, utiliser Node 24, une copie de confiance de Nuit de l’Info au commit indiqué avec ses dépendances et Vitest 5.1.2 installés. Depuis Andon, exécuter `node src/experiment.mjs ../nuit-de-l-info`. La sortie `data/replay/intro.json` peut être comparée au [résultat archivé](experiments/resultat.json). Les [huit contrôles](experiments/intro.contrat.ts) sont utilisables sous le nom `intro.contrat.test.ts` à côté des deux modules dans une branche de test.

### Décision recommandée pour une prochaine édition

Fixer les critères et les heures avant le départ. Archiver les verdicts et la configuration de couverture côté organisateur, même quand aucun nouveau commit n’arrive. Distinguer explicitement une mesure reconduite d’une exécution nouvelle. Sur des scénarios fonctionnels convenus avec les équipes, faire vérifier séparément les résultats attendus et les délais. Examiner les cas indécidables avec des preuves complémentaires de fonctionnement, ou laisser les équipes à égalité sur le volet technique. Ne pas traiter une absence de données comme une faute de l’équipe.

## Simulation v1, barème historique 1.1

Les poids sont un choix d’analyse explicite, modifiable dans le code. Les cibles et le poids des PR sont modifiables dans l’interface. Aucun poids n’a été appris sur le classement.

| Dimension | Maximum | Calcul |
|---|---:|---|
| Validation finale | 15 | Validation publiée à 20 points. Le code source peut aussi renvoyer faux lorsque l’API ne répond pas. Un zéro sans verdict explicite reste donc indéterminé. |
| Maintenabilité | 10 | A → 10, B → 6, C → 3, D ou E → 0. |
| Sécurité | 10 | Même règle. |
| Couverture finale | 15 | 15 × min(1, couverture globale / cible). Cible initiale de 80 %. |
| Dépendances | 5 | Trivy rapporte zéro critique et zéro alerte élevée. Une valeur négative reste inconnue. Une alerte positive suffit pour perdre les points. |
| Tests | 5 | Réussite démontrée. Un échec vaut zéro, une suite non détectée ou indisponible reste inconnue. |
| Qualité maintenue | 20 | Part des observations publiées dont la qualité atteint 54/60, multipliée par 20. Deux observations au minimum. |
| Couverture au cours de la nuit | 20 | Pour chaque heure civile documentée, calculer la médiane des couvertures des SHA distincts, diviser par la cible et plafonner à 1. Multiplier la moyenne des heures par 20. Deux heures au minimum. |

**Pourquoi ces trois dimensions ?** La livraison répond à la question de l’état final. Les relevés v2 montrent si la cible est atteinte assez tôt et tenue. La couverture horaire renseigne la mise en place progressive des tests, même lorsque le sous-total v2 est déjà plafonné. La couverture intervient donc à plusieurs endroits. Cette corrélation est assumée et mérite une analyse de sensibilité. La couverture ne prouve ni la qualité des assertions ni la pertinence des parcours testés.

La série du rescannage est un échantillonnage rétrospectif. Seuls les points à couverture numérique dont `analysis_sha` égale `sha` sont retenus, une fois par SHA. Les [horodatages utilisés pour consulter l’historique](https://github.com/Haingue/nuitdelinfo2026/blob/e78164c444acbd69ed3d039aea1d6189e623584e/quality_factory/rescan.py#L543-L545) sont les créneaux `slot`. Le code amont [reporte le SHA sélectionné](https://github.com/Haingue/nuitdelinfo2026/blob/e78164c444acbd69ed3d039aea1d6189e623584e/quality_factory/rescan.py#L427-L453) même quand la mesure disponible est antérieure. Le champ `at` de la série est donc l’heure du créneau et `commitAt` indique l’heure du commit associé. Les créneaux sont regroupés par heure civile, en incluant le point de clôture à 8 h dans la dernière heure. La correspondance stockée par la source ne garantit pas une nouvelle analyse pour chaque SHA. Aucun point manquant n’est interpolé. Chaque heure renseignée compte autant, quelle que soit la fréquence des commits. Ce choix réduit le poids des rafales et laisse une incertitude sur les heures non observées. Les taux décrivent les observations, pas la fraction exacte des vingt heures passée au vert.

La borne basse additionne les points démontrés. La borne haute ajoute le maximum de chaque composante indisponible. Les composantes disponibles sont additionnées avant arrondi à deux décimales. Le rang de preuve vaut un plus le nombre de bornes basses strictement supérieures. Le meilleur rang compte les autres bornes basses au-dessus de la borne haute du dépôt. Le pire compte les autres bornes hautes au-dessus de sa borne basse. Les ex æquo restent ex æquo. Ces bornes couvrent les critères manquants, sans valeur d’intervalle de confiance statistique. Un classement par borne basse favorise la traçabilité. Les dépôts incomplets ne doivent pas être comparés au seul rang.

## Sensibilité de la simulation v1

La version initiale utilisait l’heure du commit pour regrouper les mesures. Sur les 1 423 points conservés, 222 présentent au moins une heure de décalage entre le créneau et le commit. Avec les mêmes poids, passer à l’heure du créneau modifie 13 rangs. Le [rapport de sensibilité](reports/sensibilite.md) reconstitue la première version pour garder la trace de cette correction.

La comparaison conserve les 57 dépôts, la livraison et les contrôles de PR de la nuit. Elle restreint uniquement les deux composantes historiques aux 20, 8, 6 ou 4 dernières heures avant 8 h. Les intervalles restent visibles sur les fiches. Ce sont des tests de sensibilité. Retenir la période la plus favorable après avoir vu les résultats fausserait la comparaison.

Une qualité élevée dès le premier relevé et une progression rapide sont deux comportements différents. Pour les distinguer, le rapport donne également la différence entre les médianes de couverture de la dernière et de la première heure documentées. Cet écart dépend du point de départ et de l’étendue des observations. Il n’ajoute aucun point au classement.

## Réaction avant fusion

Le [relevé GitHub](data/github.json) conserve les PR présentes pendant la fenêtre, toutes branches cibles confondues. Les fusions et clôtures ultérieures sont masquées. Les titres, étiquettes et révisions peuvent avoir changé entre la nuit et la lecture. Les types des 1 686 fusions sont des suggestions par étiquette puis par mots-clés du titre. Le détail brut des titres n’est pas nécessaire à cette projection. Les liens permettent de vérifier chaque proposition.

Les contrôles ont été extraits des SHA de tête des PR et de SHA distincts de workflows `pull_request` de la fenêtre. Pour les PR avec un rouge antérieur retrouvé, l’historique des commits de la PR a complété les contrôles et les parents disponibles. Le relevé retient l’application `sonarqubecloud`, un titre de gate explicite, un identifiant de PR dans l’URL Sonar et un horodatage de fin. Les commentaires réécrits du robot sont exclus du calcul. Les identifiants de contrôle sont dédupliqués. Sur 1 557 contrôles archivés, 1 507 sont retenus entre l’ouverture et la première limite applicable parmi la fusion, la clôture et la fin du défi.

Un épisode commence au premier rouge et se termine au vert suivant observé sur la même PR avant la limite. Des rouges consécutifs gardent la première heure. Une répétition du même SHA peut rétablir un signal sans prouver une correction. Le commit suivant exige un parent unique égal au premier SHA rouge. L’absence de filiation vérifiable reste indéterminée. Plusieurs commits ou un ordre de fin de tâches différent de l’ordre des push peuvent limiter l’interprétation. Les délais observés concernent des contrôles, pas le temps de travail des personnes.

| Observation | Valeur |
|---|---:|
| PR inspectées / fusionnées | 1 897 / 1 686 |
| Fusions avec verdict exploitable du dernier SHA | 1 062 |
| Dont dernier verdict vert / rouge | 1 050 / 12 |
| Épisodes sur PR | 113 |
| Retours observés / sans retour observé | 93 / 20 |
| Retours en 30 min ou moins | 85 sur 93 |
| Retours avec parent direct vérifié | 41 sur 93 |
| Retours suivis d’une fusion | 85 sur 93 |
| Retours avant fusion chez les neuf équipes à zéro en résilience | 53 |

Les deux résultats à 85 décrivent des sous-ensembles différents. Les 20 épisodes sans retour observé peuvent inclure des PR abandonnées. Un dernier verdict rouge invite à vérifier une fusion, sans établir à lui seul un défaut en production. Les réécritures Git, certains workflows absents, les contrôles expirés et les révisions sans Actions peuvent cacher des événements. Une équipe sans PR peut avoir appliqué d’autres contrôles.

### Simulation v1 avec un poids configurable pour les PR

On exige un verdict du dernier SHA de la PR et que ce verdict soit le dernier observé avant fusion. Une validation verte rapporte une unité, ou une demi-unité si au moins une reprise dépasse la cible de délai. Un dernier verdict rouge rapporte zéro. La protection affichée est la moyenne des unités sur les seules fusions évaluables. Son taux d’observation est toujours indiqué. L’absence de rouge visible ne démontre pas un premier passage réussi.

Le barème historique v1 donne par défaut zéro poids à ce signal afin d’inclure les flux de travail sans PR. La variante remplace une part `w` des 100 points par ce signal. Pour `M` fusions dont `E` observées et un cumul de crédit `C`, la contribution est comprise entre `w × C / M` et `w × (C + M − E) / M`. Sans fusion, l’intervalle s’étend de 0 à `w`. On ajoute aux deux bornes la borne correspondante du barème de base au centième multipliée par `1 − w/100`. Le scénario fourni prend `w = 20`. Une cible plus stricte peut modifier cette variante sans modifier la simulation v1 par défaut.

### Vérification manuelle sur 1 of 1’s

- Au classement publié, l’équipe est septième avec 94,22 points et zéro en résilience. Le rescannage répertorie les deux graphies du nom. La ligne de référence passe au rang 12 avec 73,27 points.
- Le [classement principal](reports/palmares.md) donne 78,37/100 et la 14ᵉ place sur les deux périmètres.
- La simulation v1 donne 60/60 à la livraison, 20 × 18/27 pour les relevés v2 et 14,16/20 pour les 13 heures de couverture documentées. Le total avant arrondi donne **87,50/100**. Le rang sur preuves est 27, avec une plage de 27 à 31 selon les données manquantes ailleurs.
- Sur la [PR #89](https://github.com/amazing-source/nuit-de-l-info/pull/89), le [rouge](https://github.com/amazing-source/nuit-de-l-info/runs/144830486522) à 05 h 56 min 07 s et le [vert](https://github.com/amazing-source/nuit-de-l-info/runs/144833261003) à 06 h 03 min 13 s confirment 63,5 % puis 81,2 % de couverture du nouveau code. La fusion suit 29 secondes plus tard. Le journal du scanner mesure 425,175 secondes et les contrôles GitHub 426 secondes. Les horloges restent distinctes.
- Deux des 72 fusions de la vue du dépôt précèdent midi. Dans la fenêtre du défi, les 26 fusions évaluables sur 70 donnent une protection observée de 100 %. Pour la variante à 20 points, les 44 fusions restantes laissent le score entre 77,43 et 90.

## Reproduire et améliorer la collecte

Depuis la racine du dépôt, `node src/report.mjs` reconstruit les fichiers de résultats, le rapport de sensibilité et la variante à partir des données locales. `node --test` vérifie entre autres le rapprochement des lignes, les deux horloges, les bornes, les seuils et la cohérence du rapport. Ces opérations n’utilisent pas le réseau.

Avec Internet, `node src/audit.mjs` retélécharge les quatre fichiers épinglés et reconstruit la projection à partir du registre local. `node src/audit.mjs --checks` vérifie en plus chaque contrôle archivé par l’API GitHub. Prévoir un `GITHUB_TOKEN` en lecture pour ce volume de requêtes. Les vérifications s’arrêtent sur divergence, suppression ou limite d’API. L’audit porte sur les preuves conservées, sans garantie d’exhaustivité des événements disparus. Le collecteur courant des autres projets est décrit dans le [guide](README.md).

Pour une prochaine édition, archiver dès l’émission un événement par tentative avec dépôt, numéro de PR, SHA, parents, branche, horodatage de verdict, origine, version de règle, statut technique et critères Sonar. Conserver séparément le SHA de fusion, les résultats des tests et les déploiements réellement confirmés. Un événement absent doit déclencher une alerte de collecte avant toute décision de classement.

Le code de calcul est indépendant. Les données dérivées du défi sont attribuées au projet [Haingue/nuitdelinfo2026](https://github.com/Haingue/nuitdelinfo2026). La [licence amont](data/LICENSE.source.txt) est jointe avec les données. Les extraits normalisés retirent les identités de comptes, les empreintes d’inscription et les journaux bruts.
