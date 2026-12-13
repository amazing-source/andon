# Andon · qualité logicielle et réaction aux régressions

**53 retours au vert avant fusion chez neuf équipes à zéro en résilience.** C’est ce que montre la relecture du défi Toyota de la Nuit de l’Info 2026 quand on rapproche les contrôles Sonar des PR du [classement publié](https://github.com/Haingue/nuitdelinfo2026/blob/e78164c444acbd69ed3d039aea1d6189e623584e/data/leaderboard.json). Une analyse limitée à la branche principale laisse ces corrections hors champ.

[Diagnostic des 57 dépôts](reports/diagnostic.md) · [Profils CSV](reports/diagnostic.csv) · [Classement simulé et preuves](reports/README.md) · [Barème et limites](METHODE.md) · [Résultats CSV](reports/classement.csv) · [Épisodes CSV](reports/episodes.csv) · [Simulation à 20 points sur PR](reports/variante-pr.csv)

**Ouvrir la démonstration** en téléchargeant [le fichier HTML autonome](docs/index.html) avec le bouton de téléchargement de GitHub, puis en l’ouvrant dans un navigateur. Aucun compte, serveur ou paquet à installer. Les liens de preuve nécessitent Internet. Toutes les heures de l’interface sont celles de Paris.

## Quelles conclusions résistent au changement de barème ?

Ouvrir **Diagnostic** et sélectionner une équipe. Andon sépare les exigences de livraison, la part des créneaux à la cible de couverture, les fusions et la réaction aux régressions. Chaque fiche distingue les écarts des preuves manquantes.

- **Données manquantes**. En masquant les relevés sous les cibles après normalisation, 33 dépôts obtiennent davantage de points dans la simulation. La grille de 80 créneaux empêche le minimum démontré de progresser par suppression. Le résultat reste incertain si une partie de la nuit manque.
- **Comparaison**. Utiliser **Comparer** pour choisir deux équipes et vérifier chaque critère. Seules 2 des 1 081 paires de dépôts avec PR fusionnées ont un avantage strict selon la règle prudente retenue. L’historique seul ne justifie donc pas un podium universel.
- **Qualité des tests**. Ouvrir **Défauts simulés**. Sur huit changements injectés dans des copies de l’intro, quatre laissent passer les 40 tests de deux suites. Les [contrôles indépendants](experiments/intro.contrat.ts) constatent les huit modifications. Le code livré reste intact.

Le [protocole et ses limites](METHODE.md#diagnostic-par-preuves) expliquent les simulations, la reproduction de l’expérience et les propositions pour une prochaine édition.

## Ce que l’on peut vérifier

| Question | Réponse sur l’édition 2026 |
|---|---|
| Qui a été couvert ? | 62 inscriptions, 61 lignes publiées et 57 dépôts GitHub distincts. Chaque alias reste consultable. |
| Peut-on départager tout le monde ? | 33 résultats complets et 24 fourchettes. Itherys, X-Mind et La nuit du VibeCode atteignent ensemble le plafond de 100. Le barème ne peut pas les départager. |
| Les PR sont-elles observables ? | 1 897 PR, dont 1 686 fusionnées. Sur 1 062 fusions avec contrôle du dernier SHA, 12 ont pour dernier verdict observé un rouge. |
| Le vert revient-il avant la fusion ? | 113 épisodes rouges, 93 retours observés, dont 85 suivis d’une fusion. Les autres PR peuvent avoir été fermées ou laissées ouvertes. |
| Quel travail est livré ? | Suggestions sur les fusions selon leurs titres et étiquettes. 549 fonctionnalités, 190 correctifs, 168 changements de maintenance, 123 de documentation et 656 à qualifier. Aucun point au volume. |

Le barème indépendant accorde 60 points à la livraison et 40 au maintien de la qualité. La simulation permet de réserver une part du total à la protection avant fusion. Les décisions du jury, la valeur fonctionnelle et la performance individuelle restent hors du calcul. Les résultats décrivent les preuves disponibles.

## Quelle confiance accorder au rang ?

Le [rapport de sensibilité](reports/sensibilite.md) compare les 57 dépôts sur quatre périodes. À la livraison, 30 dépôts atteignent le plafond de 60 points. Le suivi dans le temps les départage. L’équipe 1 of 1’s est 27ᵉ sur la nuit complète et 15ᵉ sur les six dernières heures. Elle partage la première place avec 15 autres équipes si le suivi se limite aux quatre dernières heures. Un rang ne suffit donc pas pour juger la progression ou la réaction aux régressions.

La première version du calcul regroupait les couvertures par heure de commit. L’utilisation des créneaux de mesure corrige le rang de 13 dépôts. Les deux résultats figurent dans le rapport.

## Démonstration du défi en deux minutes

1. Dans **Défi Toyota 2026**, cliquer sur **Examiner ces équipes** puis sur un nom. Chaque heure de contrôle conduit à la preuve GitHub. Les fiches donnent aussi les inscriptions d’origine et la priorité de vérification.
2. Ouvrir la [PR #89](https://github.com/amazing-source/nuit-de-l-info/pull/89) de **1 of 1’s**. Le [contrôle rouge](https://github.com/amazing-source/nuit-de-l-info/runs/144830486522) mesure 63,5 % de couverture du nouveau code, le [vert](https://github.com/amazing-source/nuit-de-l-info/runs/144833261003) 81,2 % au commit suivant, 7 min 06 s plus tard. Le classement simulé donne 87,50 points et le rang 27 à l’équipe, contre 94,22 points et le rang 7 à la source. La fiche explique le poids des premières heures sous la cible.
3. Dans **Barème**, essayer **20 pts sur PR**. Pour cette équipe, 26 fusions sur 70 sont évaluables. Les 44 autres expliquent les bornes de 77,43 à 90 points. Réduire le délai à six minutes, puis observer **Barèmes**. Les réglages du défi restent locaux à la page.
4. Réinitialiser le barème et consulter **Changements**. Le classement récompense la qualité maintenue. Les durées, types de changements et échantillons servent à choisir une action à examiner collectivement.

## Approfondir les deux dépôts de démonstration

Le menu **Dépôt sélectionné** propose une analyse par équipe configurable, distincte du relevé figé du défi. Le jeu par défaut du 13 décembre 2026 contient les journaux de la Nuit de l’Info et des données de TestHunch. Son historique est plus large que la fenêtre du défi.

1. Dans **Vue d’ensemble**, relever le dernier gate de la branche et le premier verdict de 28 PR. Dans **Régressions**, ouvrir la PR #89. Les journaux du scanner donnent 7 min 05 s entre rouge et vert. La nouvelle révision a pour parent direct celle qui a échoué. Le vert précède la fusion de 27 s. Les horodatages des journaux et ceux des contrôles GitHub diffèrent d’environ une seconde sur le délai. [PR #89](https://github.com/amazing-source/nuit-de-l-info/pull/89) · [Rouge](https://github.com/amazing-source/nuit-de-l-info/actions/runs/47269950266/job/144829836920) · [Vert](https://github.com/amazing-source/nuit-de-l-info/actions/runs/47270766561/job/144832520424) · [Commentaire de l’auteur](https://github.com/amazing-source/nuit-de-l-info/pull/89#issuecomment-7401907501) · [Rapport Sonar](https://github.com/amazing-source/nuit-de-l-info/pull/89#issuecomment-7401944674)
2. Comparer les PR #70 et #79. La première revient au vert au commit suivant en 5 min 41 s. Sur la seconde, deux rouges successifs restent un seul épisode sans reprise observée. Le délai médian de 6 min 23 s porte sur deux reprises. Les trois épisodes restent visibles. [PR #70](https://github.com/amazing-source/nuit-de-l-info/pull/70) · [PR #79](https://github.com/amazing-source/nuit-de-l-info/pull/79)
3. Ouvrir **Qualité du code**. Les 68 exécutions Toyota sur la branche principale finissent en succès GitHub. Les journaux donnent 38 verdicts rouges, 29 verts et un `NONE`. Les 38 rouges consécutifs constituent un seul épisode de 4 h 38 min, de la fusion #24 à la #64. Le script Toyota lit le statut de l’analyse Sonar. Vérifier la propagation de cet état aux outils de pilotage avant d’interpréter un indicateur fondé sur la conclusion du workflow. [Script du défi](https://github.com/Haingue/nuitdelinfo2026/blob/v1/quality_factory/sonar.py) · [Premier rouge](https://github.com/amazing-source/nuit-de-l-info/actions/runs/47188811326/job/144548875975) · [PR #64](https://github.com/amazing-source/nuit-de-l-info/pull/64)
4. Dans **Objectifs**, abaisser le délai médian de reprise de 30 à 6 minutes. Observer le changement de statut, puis réinitialiser. Dans **Changements**, filtrer les correctifs et rechercher `#89`. Dans **Exporter**, récupérer les verdicts et leurs URL.
5. Sélectionner **TestHunch**, puis **Production**. Les 24 jobs de déploiement confirmés concernent les fusions #86 à #113 du 16 au 18 septembre, heure de Paris. Le délai médian observé du SHA de fusion à la fin du job est de 2 min 57 s. Les taux d’échec et de reprise attendent une qualification des incidents. [Workflow au commit déployé](https://github.com/amazing-source/testhunch/blob/25ee859b06d2f77a02ce19b11e5f2c1ef004fa56/.github/workflows/ci.yml) · [Dernier job confirmé](https://github.com/amazing-source/testhunch/actions/runs/35385122451/job/105730796369)

## Exécution

Node.js 22 ou plus récent suffit. Tests exécutés avec Node 24.14. Aucune installation de paquet ni base externe. Après extraction de l’archive, adapter le chemin si le projet est installé ailleurs.

```powershell
Set-Location -LiteralPath '.\andon'
node src/report.mjs
node --test
node src/site.mjs build
node src/site.mjs
```

Le serveur écoute sur [127.0.0.1:4188](http://127.0.0.1:4188/). `PORT` et `ANDON_HOST` configurent l’écoute. Les routes `/health`, `/api/snapshot` et `/metrics` lisent le fichier à chaque requête. Le serveur lit les données sur disque sans authentification et écoute par défaut sur la boucle locale. Réserver son accès au réseau autorisé si des dépôts privés sont ajoutés.

Pour reconstruire la version publique avec les seuls jeux fournis, exécuter `node src/site.mjs demo`. Cette commande écrit `docs/index.html` indépendamment de `ANDON_DATA`. La commande `node src/site.mjs build` génère une copie locale dans `dist/`, exclue de Git. Vérifier les fichiers sources avant toute publication.

Les résultats du défi sont disponibles en [JSON](reports/classement.json) et via `GET /api/challenge`. L’endpoint `/metrics/challenge` expose les bornes, la couverture et les reprises du relevé figé. Les séries portent le préfixe `andon_challenge_`. Dans Grafana, une requête comme `andon_challenge_recoveries{edition="2026"}` donne les reprises par dépôt. La date de collecte Prometheus reste celle de la lecture de l’archive. La chronologie du défi se trouve dans les données sources.

Le diagnostic est disponible via `GET /api/proof`. Les jauges `andon_challenge_coverage_slots_met`, `andon_challenge_coverage_slots_below` et `andon_challenge_coverage_slots_unknown` de `/metrics/challenge` restituent les trois états par dépôt. `andon_challenge_merge_validation_complete` est omise quand la validation de toutes les fusions reste indéterminée ou sans objet.

## Refaire la collecte du défi

L’archive suffit pour reconstruire les scores. Pour contrôler les sources en ligne, utiliser un jeton GitHub en lecture via la variable d’environnement `GITHUB_TOKEN`. La collecte entière représente plusieurs milliers de requêtes. Les archives de référence restent intactes.

```powershell
node src/audit.mjs
node src/rescan.mjs --repo=amazing-source/nuit-de-l-info
node src/rescan.mjs --resume
node src/report.mjs --rescan
```

Le premier appel compare les quatre fichiers épinglés à la projection locale. Le deuxième relit un seul dépôt. Le troisième complète la collection en utilisant les points de reprise locaux. Omettre `--resume` pour tout relire. Le dernier écrit le nouveau rapport dans `data/replay/reports`, exclu de Git. Les différences peuvent provenir de contrôles expirés, de révisions réécrites ou de titres de PR modifiés.

## Collecter ses propres données

Copier [andon.config.example.json](andon.config.example.json) vers `andon.config.json` et adapter les projets. Lancer les commandes depuis la racine du projet. Les valeurs des jetons proviennent de l’environnement du processus. Renseigner `GITHUB_TOKEN` dans la session ou le gestionnaire de secrets de la CI. Pour un dépôt privé, prévoir les lectures Actions, contenu, issues et pull requests. Les journaux de jobs nécessitent souvent une authentification, y compris pour un dépôt public.

```powershell
Copy-Item -LiteralPath '.\andon.config.example.json' -Destination '.\andon.config.json'
node src/collect.mjs andon.config.json
```

En cas de succès, importer `data/live.json` via **Sources de données**. Pour lancer le serveur sur cet instantané ou générer un nouveau fichier autonome, utiliser la variable suivante. La commande de construction remplace `dist/index.html` par une copie contenant les données sélectionnées.

```powershell
$env:ANDON_DATA = 'data/live.json'
node src/site.mjs build
node src/site.mjs
```

La collecte effectue un balayage paginé des PR et des workflows configurés. Planifier la commande de collecte dans le système de CI existant en évitant les exécutions simultanées sur un même fichier. Chaque succès remplace le fichier via renommage atomique. Un échec HTTP bloquant ou une validation invalide conserve le dernier fichier publié. Les réponses 429 et les erreurs transitoires 502 à 504 sont retentées de façon bornée. Respecter les quotas GitHub sur les grands historiques.

### Dépôts et équipes

- Chaque entrée de `projects` porte `repo` au format propriétaire/dépôt, `team`, éventuellement `branch` et `tokenEnv`. Grouper plusieurs dépôts sous le même `team` rend la vue d’équipe accessible. Un dépôt appartient à un seul périmètre à la fois. La vue d’équipe regroupe les observations brutes. Les indicateurs de production se lisent par service, ici un dépôt par service.
- `prWorkflow` et `prJob` désignent les noms exacts du workflow et du job qui écrivent le verdict Sonar sur PR. `mainWorkflow` et `mainJob` jouent le même rôle pour les pushs de la branche principale. `workflows` permet d’inclure des statuts CI supplémentaires. `sonarComments` lit les commentaires des robots Sonar. `testFiles` collecte les noms des fichiers de test modifiés.
- L’import REST rattache les runs par SHA et numéro de PR disponible. Si plusieurs PR correspondent sans relation certaine, le compteur `unmatched` augmente. Il examine les tentatives des contrôles configurés, retient les dates et les identifiants utiles et ignore le corps des journaux après lecture. Un log expiré ne crée aucun verdict. Le dernier verdict archivé du même job ou de la même tentative peut être conservé. Un ancien run absent de la réponse reste archivé si un verdict du workflow configuré était déjà disponible dans le fichier de sortie précédent.
- GitHub limite l’endpoint des commits par PR à 250 et celui des fichiers à 3 000. Les PR potentiellement tronquées sont signalées pour les commits. Le suivi des fichiers est absent à la limite. Le connecteur cible GitHub.com, les événements `pull_request` et `push` et les lignes de log `QUALITY GATE STATUS: PASSED/FAILED` ou `Quality Gate: OK/ERROR/NONE`. Adapter `parseScan` pour un autre format. Les mentions GitHub de succès et les commentaires Sonar éditables sont des sources distinctes des verdicts datés.
- `categories` accepte `feature`, `fix`, `maintenance`, `docs` ou `unknown` par numéro de PR. Les étiquettes explicites priment sur les règles de titre lorsque la catégorie est absente. Une ambiguïté reste à qualifier. Les catégories de la Nuit sont une lecture éditoriale des PR, de leur titre et des fichiers disponibles. Elles sont révisables, sans prétention de mesurer l’effort par type.
- Les objectifs de l’exemple utilisent 90 % de premiers passages verts, 120 s au P90 pour le contrôle, 1 800 s de reprise médiane, 900 s de cycle médian et un repère de couverture par PR de 80 %. Ces cibles servent à la démonstration. La règle des 30 minutes peut aussi être examinée épisode par épisode dans **Régressions**. Le calcul d’un classement du concours nécessite son propre règlement. Les simulations dans le navigateur utilisent `localStorage` par périmètre. Pour partager les seuils avec Prometheus, modifier `goals` dans la configuration et relancer la collecte.

### Historique SonarQube

Ajouter ce champ dans l’objet du dépôt puis transmettre `SONAR_TOKEN` par variable d’environnement si nécessaire. Pour SonarQube Server, renseigner l’URL de l’instance et la clé projet. Le connecteur lit `api/measures/search_history` sur la branche par défaut, par pages de 500, et garde les valeurs absentes comme inconnues.

```json
{
  "sonar": {
    "host": "https://sonarcloud.io",
    "key": "amazing-source_nuit-de-l-info",
    "tokenEnv": "SONAR_TOKEN"
  }
}
```

La couverture globale, la duplication, les bugs, les code smells et les vulnérabilités apparaissent dans **Qualité du code** quand ils sont fournis. Le jeu initial conserve les verdicts de branche et les rapports sur nouveau code des PR. Une valeur de 0 % publiée pour une PR de documentation peut correspondre à un dénominateur vide. La moyenne des pourcentages de PR ne représente pas la couverture du dépôt. [API SonarQube](https://docs.sonarsource.com/sonarqube-server/extension-guide/web-api) · [API GitHub Actions](https://docs.github.com/en/rest/actions/workflow-runs)

### Livraisons et incidents

Deux modes sont disponibles par service.

- Utiliser `productionWorkflow` et `productionJob` si un job identifié confirme effectivement la livraison sur la branche configurée. Le collecteur lit le job réussi de la dernière tentative, son heure de fin et le commit de tête. Le rapprochement ne compte qu’une fois le même SHA pour le délai de livraison. Vérifier l’équivalence entre succès du job et livraison pour chaque service.
- Utiliser `productionFile` pour lire un tableau JSON issu de la plateforme de déploiement et du registre des incidents. Un enregistrement par déploiement effectif. `id` unique, `at` au format ISO 8601 avec fuseau et `url` HTTPS de l’événement sont obligatoires. `commits` contient les couples `sha` et `at` uniquement pour les commits livrés pour la première fois. `failed` qualifie les interventions immédiates nécessaires, `restoredAt` indique la remise en service et `rework` les déploiements imprévus consécutifs à un incident. Les deux booléens sont indépendants. Omettre toute qualification absente. Les restaurations non terminées sont exclues de la médiane.
- `productionWindow` peut préciser `start` et `end` au format AAAA-MM-JJ pour délimiter la portion couverte par le journal. Le dénominateur de fréquence est l’intersection des jours civils suivis et sélectionnés. Sans fenêtre déclarée, la période sélectionnée s’applique. L’absence de déploiements observés ne permet pas de confirmer une fréquence nulle.

### Prometheus et Grafana

Ajouter le job [monitoring/prometheus.yml](monitoring/prometheus.yml) à la configuration de Prometheus. Adapter la cible si le serveur et le collecteur Prometheus tournent sur des machines distinctes. Dans Grafana, importer [monitoring/grafana.json](monitoring/grafana.json) puis choisir la source Prometheus. [Guide Grafana](https://grafana.com/docs/grafana/latest/datasources/prometheus/)

Les jauges décrivent les 30 derniers jours civils à la date du scrape. `ANDON_DAYS` ajuste la fenêtre. La démonstration HTML ouvre par défaut toute la plage d’événements du dépôt. Une sélection dans le navigateur n’affecte pas le scrape. Un instantané ancien finit donc par sortir de la fenêtre Prometheus. Les labels sont limités au dépôt, à l’équipe, au type de changement ou à l’objectif. Les PR et les SHA restent dans le journal de preuves. Le fichier autonome ne fournit pas d’endpoint HTTP.

| Question | PromQL |
| --- | --- |
| Des succès Actions masquent-ils des gates rouges ? | `andon_main_gate_conflicts > 0` |
| Quel âge ont les données en secondes ? | `time() - andon_snapshot_timestamp_seconds` |
| Combien de PR étayent le taux de réussite initiale ? | `andon_pr_first_pass_samples` |
| Quels objectifs observables sont manqués ? | `andon_objective_met == 0` |

## Lecture et limites

- **Échantillon**. Le jeu initial contient 79 PR de la Nuit de l’Info, dont 72 fusionnées toutes branches cibles confondues, 136 exécutions sur PR retrouvées par SHA, 33 verdicts explicites de scanner sur 28 PR, 28 rapports Sonar publiés et 68 journaux Toyota. Les 125 PR de TestHunch apportent un second historique avec 113 fusions. Les données sources ont été lues par le connecteur GitHub et rapprochées de l’historique Git local. Les logs bruts, les jetons et les identités individuelles sont exclus. L’instantané initial n’est pas une garantie d’exhaustivité des runs déjà expirés ou des révisions réécrites.
- **Temps**. Chaque changement est compté à sa fusion, chaque premier verdict à son horodatage, chaque épisode au premier rouge et chaque contrôle à son verdict. Les événements antérieurs donnent le contexte. Un vert hors période ne résout pas rétroactivement l’épisode dans la vue. Une PR fermée sans reprise reste distincte d’une PR ouverte. Les quantiles interpolent les rangs voisins. Les durées sont calculées en millisecondes avant arrondi à l’affichage. La différence de deux horloges arrondies peut varier d’une seconde.
- **Flux**. Sur les 72 fusions, le cycle médian vaut 49 s. Les 26 fusions avec verdict Sonar observable ont une médiane de 137,5 s, contre 38 s pour les 46 autres. Le gate a été introduit en cours de nuit. Les populations et le contexte diffèrent. Comparer des tranches comparables avant toute attribution causale. Le contrôle de la PR #89 a pris environ 1 min 48 s après 5 min 17 s avant le démarrage du job vert. Ce premier intervalle peut inclure file d’attente, analyse et correction.
- **Qualité intégrée**. Le jidoka inspire le traitement des écarts entre statut technique et verdict métier. Le suivi des reprises alimente une revue d’amélioration continue. L’approche de TestHunch inspire la distinction entre relance, régression et coût du feedback. Une chronologie CI seule n’identifie ni le premier test défaillant ni la causalité du correctif. [Toyota Production System](https://global.toyota/en/company/vision-and-philosophy/production-system/) · [TestHunch](https://github.com/amazing-source/testhunch)
- **Performance**. SPACE motive une lecture plurielle du flux, de la qualité et de l’activité. Les données de satisfaction, de collaboration et de valeur client nécessitent d’autres sources. DORA réserve les cinq mesures de livraison à la production, par service. Les reprises de PR appartiennent au développement. Les échantillons, les dénominateurs et l’accès aux cas sources permettent une revue collective sans score individuel. [SPACE](https://www.microsoft.com/en-us/research/publication/the-space-of-developer-productivity-theres-more-to-it-than-you-think/) · [DORA](https://dora.dev/guides/dora-metrics/)

## Organisation du code

- `src/edition.mjs` normalise les fichiers publics, `src/challenge.mjs` applique le barème et `src/results.mjs` partage les résultats entre exports et serveur. `src/report.mjs` génère le [rapport](reports/README.md). `src/audit.mjs` permet de rapprocher les archives de leurs sources distantes. Voir la [méthode](METHODE.md).

- `src/engine.mjs` et `src/period.mjs` calculent les épisodes, les cohortes, les objectifs, les métriques de production et les dates.
- `src/collect.mjs` ingère et valide les événements. `src/prometheus.mjs` génère les séries. `src/site.mjs` assemble le fichier autonome ou sert l’application.
- `web/` contient les vues françaises et les interactions. `data/snapshot.json` est le jeu de référence v1. Chaque PR conserve les révisions disponibles et les exécutions reliées. Le champ `report` est réservé à une déclaration humaine explicitement sourcée.
- `test/` rejoue les cas réels et vérifie les cas limites avec les outils de test de Node. Les réponses REST des tests sont isolées du réseau.

## Vérification de cette version

Les 39 tests couvrent notamment les seuils inclusifs, les épisodes encore dans le délai, les reprises au commit suivant, les relances, les SHA ambigus, les périmètres, les changements d’heure, la validation des instantanés, le rescannage des contrôles GitHub, les livraisons qualifiées et le serveur HTTP. Le test du serveur rapproche les huit requêtes du modèle Grafana des séries effectivement exposées.

L’interface générée a aussi été parcourue avec jsdom pour les deux dépôts, les 57 fiches, les cinq tableaux du défi et le comparateur, les deux variantes de calcul, la PR #89, les filtres et les objectifs. Le rendu visuel en navigateur et les installations distantes SonarQube, Prometheus et Grafana restent à vérifier dans leur environnement. Les données GitHub de démonstration sont réelles. Le collecteur REST autonome a été testé par rejeu, la session de développement limitant les connexions réseau directes.
