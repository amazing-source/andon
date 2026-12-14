# Andon · qualité des applications et alertes de dépendances

**[Parc des 57 dépôts du défi](https://amazing-source.github.io/andon/#parc-toyota)** · [Projets suivis](https://amazing-source.github.io/andon/) · [Alertes CVE](https://amazing-source.github.io/andon/#alerts) · [Guide du parc](PARC.md) · [Classement Toyota](https://amazing-source.github.io/andon/#challenge)

Andon aide à décider sur quelle application intervenir. Chaque fiche relie une note de qualité sur 100 à ses preuves, aux objectifs et aux contrôles manquants. Une alerte HIGH ou CRITICAL reste prioritaire quelle que soit la note. Les changements sont ventilés par type sans attribuer de points au volume.

**Un exemple de problème de collecte** sur le dépôt Nuit de l’Info. Les 68 workflows de branche ont réussi. L’API SonarQube Cloud et les journaux du scanner, rapprochés sur 68 commits, donnent 38 verdicts rouges, 29 verts et une analyse sans verdict. Dans **Qualité du code**, chaque ligne permet de comparer les sources.

**Pour les CVE**, le [workflow de l’application](examples/schedule.yml) peut relancer son scan périodiquement ou sur signal externe. L’[action Andon](action.yml) lit le rapport Trivy et déclenche l’alerte dans la CI. Le parc regroupe les applications touchées par un même bulletin et suit séparément le dépôt et la production. Aucune CMDB requise. [Mise en place](PARC.md#faire-remonter-les-alertes-depuis-la-ci)

## Relecture indépendante du défi Toyota

Dans **Parc applicatif → Défi Toyota**, les 57 dépôts sont visibles, dont 35 éligibles à la source. À la clôture, 2 ont des alertes Trivy élevées ou critiques, 29 autres ont un écart documenté et 26 demandent une vérification des preuves. Sélectionner une carte pour filtrer les priorités, ou un signal pour retrouver toutes les équipes concernées, y compris si un autre motif passe devant. [CSV du parc](reports/parc-toyota.csv) · [Règles de décision](PARC.md#parc-du-défi-toyota)

**[Comparer les contrôles avant et après fusion](https://amazing-source.github.io/andon/#merges)** · Sur 921 fusions avec un verdict aux deux étapes, 54 ont une PR verte puis une branche rouge, dans 18 dépôts. Un filtre permet d’ouvrir ces équipes et de vérifier les critères en échec. Sur 624 fusions sans verdict exploitable avant intégration, 384 disposent d’un verdict sur le commit intégré. Ces observations complètent le diagnostic, sans modifier les points. [Détail des 1 686 fusions](reports/fusions.csv) · [Règles de rapprochement](METHODE.md#avant-et-après-fusion)

**53 retours au vert avant fusion chez neuf équipes à zéro en résilience.** C’est ce que montre la relecture du défi Toyota de la Nuit de l’Info 2026 quand on rapproche les contrôles Sonar des PR du [classement publié](https://github.com/Haingue/nuitdelinfo2026/blob/e78164c444acbd69ed3d039aea1d6189e623584e/data/leaderboard.json). Une analyse limitée à la branche principale laisse ces corrections hors champ.

[Classement Andon](reports/palmares.md) · [57 dépôts en CSV](reports/palmares.csv) · [Changements par type](reports/changements.csv) · [Diagnostic](reports/diagnostic.md) · [Barème et limites](METHODE.md) · [Preuves des reprises](reports/episodes.csv) · [Simulation v1](reports/README.md)

**Ouvrir la démonstration** en téléchargeant [le fichier HTML autonome](docs/index.html) avec le bouton de téléchargement de GitHub, puis en l’ouvrant dans un navigateur. Aucun compte, serveur ou paquet à installer. Les liens de preuve nécessitent Internet. Toutes les heures de l’interface sont celles de Paris.

**Démo Docker avec Prometheus et Grafana** · Depuis la racine du dépôt, exécuter `npm run monitoring`. La commande démarre les trois services et contrôle les valeurs reçues par Grafana. Ouvrir le [défi Toyota](http://127.0.0.1:3000/d/andon-toyota) ou le [suivi des équipes](http://127.0.0.1:3000/d/andon-flow). [Démarrage, données et limites](#prometheus-et-grafana).

## Qui arrive en tête ?

Le classement provisoire compare les 35 dépôts signalés éligibles dans la publication. **LUCIA CAMINOS** arrive en tête avec 94,97 points documentés. **Amadeus** et **Unzip Me** sont deuxièmes ex æquo à 93,59. Avant de décider un prix, le jury peut examiner les trois derniers verdicts rouges de LUCIA CAMINOS sur les PR [#30](https://github.com/nuit-lucide/nuitlucide/pull/30), [#191](https://github.com/nuit-lucide/nuitlucide/pull/191) et [#342](https://github.com/nuit-lucide/nuitlucide/pull/342). Le classement signale ces cas et conserve l’éligibilité publiée.

| Priorité de l’équipe | Indicateurs disponibles |
|---|---|
| Connaître la qualité livrée | Six critères de livraison sur 60 points et les mesures Sonar disponibles. |
| Mesurer la progression | 20 points pour le maintien de la couverture cible, dont la moitié sur les quatre dernières heures. Chaque fiche montre les 80 créneaux, y compris les inconnus. |
| Réagir aux régressions | 20 points pour la validation des PR fusionnées. Chaque retour au vert est relié aux révisions et aux contrôles. |
| Comprendre les changements | Cycles médians, répartition des fonctionnalités et correctifs, derniers verdicts et part non vérifiable par type. Aucun point au volume. |

Le rang est reproductible une fois la règle choisie. Les preuves incomplètes pénalisent les dépôts les moins instrumentés. Les poids sont un choix d’analyse indépendant du jury. Pour voir à quel point ils influencent le résultat, choisir une autre **Priorité**. Pour inclure les 57 dépôts, changer le **Périmètre**.

## Quelles conclusions résistent au changement de barème ?

Ouvrir **Diagnostic** et sélectionner une équipe. Andon sépare les exigences de livraison, la part des créneaux à la cible de couverture, les fusions et la réaction aux régressions. Chaque fiche distingue les écarts des preuves manquantes.

- **Données manquantes**. Masquer les relevés sous les cibles après normalisation rapporte des points à 33 dépôts dans la simulation v1. Le classement actuel utilise 80 créneaux fixes. Dans les 57 historiques, masquer les mauvais relevés, répéter les bons ou ne garder que les quatre dernières heures n’augmente jamais les points prouvés.
- **Comparaison**. Utiliser **Comparer** pour choisir deux équipes et vérifier chaque critère. Seules 2 des 1 081 paires de dépôts avec PR fusionnées ont un avantage strict selon la règle prudente retenue. L’historique seul ne justifie donc pas un podium universel.
- **Qualité des tests**. Ouvrir **Défauts simulés**. Sur huit changements injectés dans des copies de l’intro, quatre laissent passer les 40 tests de deux suites. Les [contrôles indépendants](experiments/intro.contrat.ts) constatent les huit modifications. Le code livré reste intact.

Le [protocole et ses limites](METHODE.md#diagnostic-par-preuves) expliquent les simulations, la reproduction de l’expérience et les propositions pour une prochaine édition.

## Ce que l’on peut vérifier

| Question | Réponse sur l’édition 2026 |
|---|---|
| Qui a été couvert ? | 62 inscriptions, 61 lignes publiées et 57 dépôts GitHub distincts. Chaque alias reste consultable. |
| Quelle est la solidité du podium ? | 30 dépôts éligibles pourraient mathématiquement intégrer le top 3 si leurs données absentes leur étaient favorables et celles des autres défavorables. Les bornes ne donnent aucune probabilité. |
| Les PR sont-elles observables ? | 1 897 PR, dont 1 686 fusionnées. Sur 1 062 fusions avec contrôle du dernier SHA, 12 ont pour dernier verdict observé un rouge. |
| Le vert revient-il avant la fusion ? | 113 épisodes rouges, 93 retours observés, dont 85 suivis d’une fusion. Les autres PR peuvent avoir été fermées ou laissées ouvertes. |
| Quel travail est livré ? | Suggestions sur les fusions selon leurs titres et étiquettes. 549 fonctionnalités, 190 correctifs, 168 changements de maintenance, 123 de documentation et 656 à qualifier. Aucun point au volume. |

Les décisions du jury, la valeur fonctionnelle et la performance individuelle restent hors du calcul. Les résultats décrivent les preuves disponibles.

## D’où vient le premier résultat de 1 of 1’s ?

La simulation v1 donnait 60 points à la livraison et 40 au suivi, sans crédit par défaut pour les fusions. Son [rapport de sensibilité](reports/sensibilite.md) classe 1 of 1’s 27ᵉ sur 57 pour la nuit complète et 15ᵉ sur les six dernières heures. Le classement actuel prend en compte les fusions et utilise une grille de temps fixe. Il place l’équipe **14ᵉ sur 35 éligibles** et **14ᵉ sur 57**. Le [tableau publié](https://github.com/Haingue/nuitdelinfo2026/blob/e78164c444acbd69ed3d039aea1d6189e623584e/data/leaderboard.json) la classe 7ᵉ avec 94,22 points.

La première version du calcul regroupait les couvertures par heure de commit. L’utilisation des créneaux de mesure corrige le rang de 13 dépôts. Les deux résultats figurent dans le rapport.

## Démonstration du défi en deux minutes

1. Dans **Défi Toyota 2026**, ouvrir **Expliquer ce rang** pour 1 of 1’s. La livraison vaut 60/60, la trajectoire 10,94/20 et les fusions 7,43/20. Les 44 fusions sans verdict exploitable et les 34 créneaux sans mesure expliquent l’écart entre 78,37 points établis et le plafond de 96,25.
2. Dans **Diagnostic**, ouvrir la [PR #89](https://github.com/amazing-source/nuit-de-l-info/pull/89). Le [contrôle rouge](https://github.com/amazing-source/nuit-de-l-info/runs/144830486522) mesure 63,5 % de couverture du nouveau code, le [vert](https://github.com/amazing-source/nuit-de-l-info/runs/144833261003) 81,2 % au commit suivant, 7 min 06 s plus tard. Cette PR obtient un crédit entier.
3. Revenir au **Classement** et essayer la priorité **Fusions**. Amadeus et Unzip Me passent en tête. Dans **Détail du calcul**, ramener le délai à six minutes pour tester la règle de reprise. Les objectifs modifiés dans la page restent locaux.
4. Réinitialiser le barème et consulter **Changements**. Examiner les PR à qualifier avant d’interpréter les cycles par type.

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

Le classement actuel est accessible via `GET /api/standings`. Les champs `rang_eligibles` et `rang_global` distinguent les périmètres. `/metrics/challenge` expose `andon_challenge_decision_rank` pour les 35 éligibles, `andon_challenge_decision_rank_all`, `andon_challenge_decision_points` et `andon_challenge_decision_unverified` pour les 57 dépôts. Dans Grafana, `sort(andon_challenge_decision_rank{edition="2026"})` restitue l’ordre sur une requête instantanée. La date de collecte Prometheus reste celle de la lecture de l’archive.

La simulation v1 est conservée en [JSON](reports/classement.json) et via `GET /api/challenge`. Les anciennes jauges `andon_challenge_points_min` et `andon_challenge_points_max` conservent leur sens.

Le diagnostic est disponible via `GET /api/proof`. Les jauges `andon_challenge_coverage_slots_met`, `andon_challenge_coverage_slots_below` et `andon_challenge_coverage_slots_unknown` de `/metrics/challenge` restituent les trois états par dépôt. `andon_challenge_merge_validation_complete` est omise quand la validation de toutes les fusions reste indéterminée ou sans objet.

## Collecter pendant un défi

Un passage lit les PR GitHub, les contrôles SonarQube Cloud et les analyses de branche. Il conserve les contrôles déjà observés, même si une nouvelle révision remplace la précédente. Le fichier suivant, enregistré dans `data/observation.json`, permet de rejouer un court intervalle réel autour de la PR 89.

```json
{
  "from": "2026-12-04T04:54:00Z",
  "to": "2026-12-04T05:06:00Z",
  "projects": [{"id": 1481963615, "team": "1 of 1's", "sonarKey": "amazing-source_nuit-de-l-info"}]
}
```

Lancer `npm run observe -- data/observation.json` avec `GITHUB_TOKEN` en lecture ou une session `gh` ouverte. Utiliser `SONARCLOUD_TOKEN` si nécessaire. Pour un autre défi, ajuster la fenêtre et ajouter un objet par dépôt. On obtient l’identifiant avec `gh api repos/organisation/depot --jq .id`. Par défaut, la clé Sonar est `organisation_depot`.

Pour suivre une édition en cours, appeler la même commande depuis le planificateur existant, par exemple toutes les 15 minutes, puis une dernière fois après la clôture. Garder le dossier `data/observations` entre les passages et éviter deux exécutions simultanées. Chaque période contient un fichier par dépôt et `fusions.json` pour la synthèse. Le champ `failed` et le code de sortie signalent les erreurs. Aucun service à déployer. La démo publique reste figée sur l’édition 2026.

La collecte relit les 15 dernières minutes du passage précédent et déduplique les contrôles par identifiant. Une révision supprimée entre deux passages peut encore échapper à la collecte. Un contrôle publié après la clôture ne compte pas. Sur un grand parc, ajuster la fréquence au quota d’API disponible.

## Refaire la collecte du défi

L’archive suffit pour reconstruire les scores. Pour contrôler les sources en ligne, utiliser un jeton GitHub en lecture via la variable d’environnement `GITHUB_TOKEN`. La collecte entière représente plusieurs milliers de requêtes. Les archives de référence restent intactes.

```powershell
node src/audit.mjs
node src/rescan.mjs --repo=amazing-source/nuit-de-l-info
node src/rescan.mjs --resume
node src/report.mjs --rescan
```

Le premier appel compare les quatre fichiers épinglés à la projection locale. Le deuxième relit un seul dépôt. Le troisième complète la collection en utilisant les points de reprise locaux. Omettre `--resume` pour tout relire. Le dernier écrit le nouveau rapport dans `data/replay/reports`, exclu de Git. Les différences peuvent provenir de contrôles expirés, de révisions réécrites ou de titres de PR modifiés.

Pour ne relire que les fusions et l’historique de branche, `node src/observe.mjs --resume` complète les données archivées dans `data/replay/observed.json`. Le serveur local expose le détail de l’archive intégrée avec `GET /api/merges` et les jauges `andon_challenge_post_merge_only` et `andon_challenge_merges_without_verdict` sur `/metrics/challenge`. Une ligne correspond à une PR fusionnée.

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

#### Démo locale avec Docker Compose

Avec Docker et son moteur Linux démarré, exécuter les commandes suivantes depuis le dépôt. La première installation télécharge les images. Il est inutile de créer des comptes ou de fournir des jetons pour les données publiques.

```powershell
docker compose up -d --wait
docker compose exec -T andon node monitoring/verify.mjs
```

Le raccourci `npm run monitoring` exécute les deux commandes. Le contrôle vérifie les deux cibles, les trois règles et les requêtes des 40 panneaux provisionnés. Il compare aussi des valeurs reçues via Grafana avec les résultats Andon, dont le score, la couverture et le nombre de paquets du dernier rapport.

| Accès local | Contenu |
|---|---|
| [Andon](http://127.0.0.1:4188/) | Données sources, calculs et liens vers les contrôles GitHub |
| [Grafana · Parc](http://127.0.0.1:3000/d/andon-parc) | États, qualité observée, contrôles des fusions, rapports manquants et alertes ouvertes |
| [Prometheus](http://127.0.0.1:9090/targets) | Les cibles `andon` et `andon-toyota-2026` doivent afficher `UP` |
| [Grafana · Toyota](http://127.0.0.1:3000/d/andon-toyota) | Sélecteur de dépôt, points vérifiés et inconnus, trajectoire, fusions, reprises et rang parmi les éligibles |
| [Grafana · Équipes](http://127.0.0.1:3000/d/andon-flow) | Objectifs, taille des échantillons, délais et volumes par type de changement, signaux Sonar et livraison |

La [configuration Docker](compose.yaml) expose uniquement les interfaces locales. Grafana est en lecture anonyme pour cette démo publique. Les variables `ANDON_PORT`, `ANDON_PROM_PORT` et `ANDON_GRAFANA_PORT` permettent de changer les ports hôtes. Utiliser `docker compose down` pour arrêter la démonstration. Les séries Prometheus sont conservées dans un volume nommé.

Les données sont réelles et figées. La démo fixe `ANDON_METRICS_REFERENCE=snapshot` pour analyser les 120 jours civils se terminant à la capture du 13 décembre 2026. La période couvre aussi les déploiements TestHunch de septembre. Les séries sont horodatées lors de la lecture par Prometheus. La répétition du même instantané ne reconstitue pas la chronologie de la nuit. Celle-ci est consultable dans Andon. L’archive Toyota porte exclusivement sur le défi. Ce périmètre plus court et les critères de qualification expliquent les différences de volumes entre les tableaux.

La couverture globale provient de l’historique SonarQube, disponible uniquement pour la Nuit de l’Info dans la démonstration. TestHunch seul fournit des événements de production. Les objectifs absents sont exclus du taux de réussite et un type sans fusion ne reçoit aucune durée médiane.

#### Dans une infrastructure existante

Conserver le contrôle d’accès Grafana de l’organisation. Ajouter les jobs de [monitoring/prometheus.yml](monitoring/prometheus.yml) et le fichier [rules.yml](monitoring/rules.yml) à la configuration de Prometheus. Adapter la cible si le serveur et le collecteur Prometheus tournent sur des machines distinctes. Dans Grafana, importer le [parc](monitoring/grafana-parc.json), le [suivi des équipes](monitoring/grafana.json) et si utile le [défi Toyota](monitoring/grafana-toyota.json), puis sélectionner sa source Prometheus. [Guide Grafana](https://grafana.com/docs/grafana/latest/datasources/prometheus/)

Le jeu public seul utilise la date de capture. Avec des données privées, `ANDON_METRICS_REFERENCE=now` est le comportement par défaut. `ANDON_DAYS` ajuste la fenêtre de suivi des flux, 30 jours par défaut. La note du parc conserve sa propre fenêtre `policy.windowDays`. Une sélection dans le navigateur n’affecte pas le scrape. Les séries de sécurité incluent le bulletin, la sévérité et le périmètre. Les PR, versions, contacts et SHA restent dans le journal de preuves. Le fichier autonome ne fournit pas d’endpoint HTTP.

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

- `src/edition.mjs` normalise les fichiers publics. `src/challenge.mjs` examine les contrôles et les critères de livraison. `src/proof.mjs` établit le diagnostic. `src/standings.mjs` calcule le [classement](reports/palmares.md). `src/report.mjs` génère les rapports. `src/audit.mjs` rapproche les archives des sources distantes. Voir la [méthode](METHODE.md).

- `src/engine.mjs` et `src/period.mjs` calculent les épisodes, les cohortes, les objectifs, les métriques de production et les dates.
- `src/collect.mjs` ingère et valide les événements. `src/prometheus.mjs` génère les séries. `src/site.mjs` assemble le fichier autonome ou sert l’application.
- `web/` contient les vues françaises et les interactions. `data/snapshot.json` est le jeu de référence v1. Chaque PR conserve les révisions disponibles et les exécutions reliées. Le champ `report` est réservé à une déclaration humaine explicitement sourcée.
- `test/` rejoue les cas réels et vérifie les cas limites avec les outils de test de Node. Les réponses REST des tests sont isolées du réseau.

## Vérification de cette version

Les tests couvrent notamment les passages successifs du collecteur, les analyses simultanées, le score, les données manquantes, la concordance des verdicts, la déduplication des alertes, les clôtures distinctes en production, les reprises sur PR, le classement, les changements d’heure, les livraisons et le serveur HTTP. Le test d’intégration Docker se lance avec `npm run monitoring`. Le [workflow GitHub Actions](https://github.com/amazing-source/andon/actions/workflows/monitoring.yml) exécute aussi les tests des règles Prometheus et de l’action composite.

L’interface générée a été parcourue avec jsdom pour le parc, les alertes, les deux dépôts, les 57 fiches, le comparateur, la PR #89, les filtres et les objectifs. Le rapport Trivy et les analyses SonarQube Cloud du dépôt Nuit de l’Info ont été relus directement. L’installation sur l’infrastructure d’une organisation reste à configurer et à vérifier avec ses propres sources.
