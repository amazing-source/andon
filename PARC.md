# Piloter le parc avec les workflows existants

[Parc en ligne](https://amazing-source.github.io/andon/) · [Alertes CVE](https://amazing-source.github.io/andon/#alerts) · [Défi Toyota](https://amazing-source.github.io/andon/#challenge)

## Lire la démonstration en une minute

1. Ouvrir **nuit-de-l-info**. La couverture globale passe de 18,4 % à 90,9 %. Le dernier contrôle mentionne 17 chemins non résolus. Il faut vérifier le rapport de couverture avant d’interpréter son niveau.
2. Cliquer sur **Voir les 46 fusions sans verdict final**. Seules 26 des 72 fusions de la période ont un contrôle Sonar retrouvé sur le SHA final. La fiche donne la note observée, ses limites et le lien vers chaque PR.
3. Dans **Qualité du code**, comparer la colonne GitHub, le journal et l’API Sonar. L’API et les journaux concordent sur 68 commits distincts, avec 38 rouges, 29 verts et une absence de verdict. GitHub marque les 68 workflows comme réussis. [Analyses Sonar](https://sonarcloud.io/project/activity?id=amazing-source_nuit-de-l-info) · [Un des runs concernés](https://github.com/amazing-source/nuit-de-l-info/actions/runs/47188811326)
4. Ouvrir **Alertes CVE**. Le [rapport du 4 décembre](https://github.com/amazing-source/nuit-de-l-info/actions/runs/47280060663/artifacts/15814269744) porte sur le dépôt au commit [2f8b1f75](https://github.com/amazing-source/nuit-de-l-info/commit/2f8b1f757835c2373dfec06097367a8a8913bd30). Il contient 144 paquets versionnés et aucune alerte HIGH ou CRITICAL remontée. Son âge et l’absence de scan de production restent visibles. Les artefacts GitHub peuvent expirer et nécessiter une connexion.

TestHunch illustre les données incomplètes. Le projet fournit des événements de livraison mais aucune mesure Sonar vérifiée dans cet instantané. Le détail du dépôt permet de sélectionner tout son historique.

## Parc du défi Toyota

Le sélecteur **Projets suivis / Défi Toyota** sépare les applications configurées de l’[archive des 57 dépôts](https://amazing-source.github.io/andon/#parc-toyota). Dans l’archive, chaque fiche reprend le [score du défi](METHODE.md), ses incertitudes, les motifs de contrôle et les liens de preuve. Le rang global inclut aussi les 22 dépôts hors éligibilité à la source. Dans les projets suivis, la note décrit l’état observé sur la période de suivi. Les deux notes portent sur des périodes et des critères différents.

| Priorité à la clôture | Dépôts au réglage initial | Premier examen |
|---|---:|---|
| Alerte | 2 | Revoir les constats HIGH ou CRITICAL du rapport Trivy. |
| À corriger | 29 | Vérifier les tests, le gate, les fusions au rouge, les notes Sonar sous A, la couverture sous la cible ou une reprise tardive. |
| À vérifier | 26 | Compléter les mesures de livraison, les contrôles de PR ou les créneaux manquants. Vérifier les intégrations directes en l’absence de PR fusionnée. |
| Suivi normal | 0 | Conserver le suivi quand aucun des motifs précédents ne s’applique. |

Chaque dépôt compte une fois, dans la première catégorie applicable. À priorité identique, la liste est alphabétique. La criticité métier est inconnue. Le filtre **Tous les signaux** recherche aussi les motifs secondaires. Par exemple, **Fusion au rouge** retrouve huit dépôts. Les créneaux gris sont inconnus. Le barème permet d’ajuster la couverture cible et le délai de reprise.

Le CSV de la page suit les filtres et objectifs affichés. [Le fichier complet](reports/parc-toyota.csv) et `GET /api/portfolio/challenge` reprennent le profil Équilibre par défaut. Les compteurs Trivy historiques ne permettent ni de retrouver une CVE précise ni de confirmer une exposition actuelle. Ils restent séparés de `GET /api/portfolio` et des alertes de production.

## Comment décider où intervenir

Les paramètres sont propres à chaque dépôt. L’exemple prend une fenêtre de 30 jours civils, une note cible de 80, une couverture cible de 80 %, une proportion minimale de 80 % de fusions vérifiables et un délai de reprise de 30 minutes. Ces seuils et ces poids sont des choix de démonstration à calibrer avec les équipes.

| Critère | Poids | Calcul |
| --- | ---: | --- |
| Quality Gate de branche | 40 | Dernier verdict observé, 1 si vert et 0 si rouge. La réussite du job n’intervient pas. |
| Couverture globale | 30 | Couverture divisée par sa cible, plafonnée à 1. Les pourcentages des PR restent séparés. |
| Fusions validées | 20 | Part des derniers verdicts verts sur le SHA final, parmi les fusions avec verdict avant fusion. |
| Reprise sur PR | 10 | Part des épisodes rouges revenus au vert dans le délai. Un épisode non résolu arrivé à échéance ou clos compte comme un échec. |

La note vaut 100 fois la somme des points acquis divisée par le poids des critères observés. Sans verdict de branche ni couverture suffisamment récents, ou si l’un des deux manque, la note est suspendue. La date de collecte ne rajeunit pas une analyse. Un critère de flux sans événement évaluable est retiré du dénominateur. Le nombre de commits, de PR ou de lignes n’ajoute aucun point.

Sur la Nuit de l’Info, les 26 derniers SHA connus sont verts. Deux reprises sur trois respectent la cible. La note observée est donc **96,7/100**. En supposant les 46 contrôles inconnus tous rouges ou tous verts, on obtient **83,9 à 96,7**. Cette fourchette ne couvre que les verdicts manquants de fusion, sans interprétation probabiliste. Un changement de collecte peut modifier la note. Elle sert au suivi d’une application, séparément du [classement de la nuit](METHODE.md).

Une alerte de dépendance passe avant la note. Viennent ensuite le gate rouge, une fusion au rouge ou une note sous la cible. Une couverture de collecte insuffisante, des chemins non résolus ou un scan de production absent, partiel ou trop ancien demandent vérification. Examiner les causes sur la fiche avant de modifier un objectif.

## Partager une correction entre applications

Dans `andon.config.json`, chaque projet peut déclarer une criticité métier, une stack commune et un contact. Exemple de configuration fictive pour un dépôt suivi uniquement via ses scans CI.

```json
{
  "repo": "organisation/application",
  "team": "Équipe applicative",
  "contact": "Canal de l’équipe",
  "github": false,
  "criticality": "critical",
  "stack": "Java / Spring Boot"
}
```

`criticality` accepte `critical` et `noncritical`. L’absence de valeur reste distincte. À niveau d’intervention égal, les systèmes critiques apparaissent en premier, suivis des non critiques puis de ceux à qualifier. Les champs sont indépendants du score. Les équipes qui emploient la même stack doivent utiliser le même libellé.

La fiche d’une CVE regroupe les applications par stack. Une application touchée dans le dépôt et en production compte une fois. Seuls les rapports qui ont signalé le bulletin établissent le périmètre. Pour chaque stack renseignée, Andon montre le contact et le rapport de la première clôture de production encore présente dans les données. Cela permet de demander la procédure à une équipe ayant déjà traité le problème. Une nouvelle occurrence peut remplacer une clôture antérieure. Chaque application conserve sa propre alerte jusqu’à confirmation sur le même périmètre. Andon ne lance aucun redéploiement.

## Faire remonter les alertes depuis la CI

Chaque application conserve son outil de scan. Le workflow peut se déclencher selon un calendrier, sur demande ou sur un événement envoyé par une veille existante. Il fonctionne aussi sans serveur Andon. Aucun inventaire central des paquets n’est requis.

1. Intégrer le [fragment de planification](examples/schedule.yml) au workflow **qui produit déjà le rapport Trivy**. Conserver ses déclencheurs, ajouter le calendrier et vérifier que le job de scan accepte ces événements. Le fragment utilise l’artefact `trivy-report` contenant `trivy-report.json` du même run. Remplacer `tps-challenge` par l’identifiant du job existant. Si le rapport est déjà dans le répertoire du job, ajouter simplement cette étape après sa production.

```yaml
- name: Signaler les alertes du projet
  if: ${{ !cancelled() }}
  uses: amazing-source/andon@614443e19924a4cd96e709804d23adcfa9c6eb91
  with:
    report: trivy-report.json
    max-hours: '24'
```

2. La [planification GitHub](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) de l’exemple demande un run quotidien à 04 h 17 UTC sur la branche par défaut. GitHub peut le retarder ou le désactiver après 60 jours sans activité sur un dépôt public. L’événement [repository_dispatch](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#repository_dispatch) de type `security-advisory` exige une source externe qui l’émet. Répartir les horaires entre projets.
3. L’action lit le JSON Trivy v2 produit par le workflow. Elle inscrit dans le résumé du job la date, le nombre de paquets et le nombre d’identifiants HIGH ou CRITICAL distincts. Un constat provoque une annotation d’erreur et un échec (code 1). Un rapport périmé, invalide ou incompatible provoque une erreur de collecte (code 2). Si le téléchargement de l’artefact échoue, l’étape GitHub de téléchargement échoue directement. Configurer les notifications du workflow dans l’organisation. Le scan et l’actualisation de sa base de vulnérabilités restent sous la responsabilité de la CI.

Pour une image de production, fournir `scope: production`, `version` avec le digest immuable et `deployment` avec le lien HTTPS vers le déploiement. Le digest doit apparaître dans `Metadata.RepoDigests` ou correspondre à `Metadata.ImageID`. Le lien atteste la décision du pipeline. Andon n’interroge pas le cluster pour la vérifier.

## Rassembler les résultats, sans CMDB

Node 22 ou plus récent suffit pour lire des fichiers. Pour accéder aux artefacts GitHub, installer et authentifier `gh` avec un droit de lecture des Actions des dépôts concernés. Exécuter depuis la racine du dépôt. Les deux exemples suivants relisent les sources publiques de la Nuit de l’Info.

```powershell
npm run collect -- examples/sonar.json
npm run reports:sync -- examples/reports.json
$env:ANDON_DATA = 'data/sonar.json'
$env:ANDON_SECURITY = 'data/security.json'
npm start
```

Ouvrir [Andon en local](http://127.0.0.1:4188/). L’exemple Sonar seul ne charge pas les PR. Pour conserver le jeu de démonstration enrichi des PR, utiliser `data/snapshot.json` comme `ANDON_DATA`. L’instantané est autonome même lorsque les artefacts GitHub ont expiré.

- [Exemple Sonar](examples/sonar.json) avec `github: false` pour éviter de collecter les PR. `sonar.gate` lit le dernier état de l’analyse. `sonar.gateHistory` lit également les états historiques par identifiant d’analyse et réutilise les états déjà collectés. Un premier chargement peut demander une requête supplémentaire par analyse. [Configuration complète](andon.config.example.json) pour les changements, les objectifs et les workflows. `team` indique l’équipe et `contact` peut préciser le canal interne à prévenir.
- [Exemple Trivy](examples/reports.json) à copier vers `data/reports.json`. Déclarer une entrée par couple dépôt et périmètre. La collecte par workflow sélectionne le dernier run de branche terminé parmi les dix plus récents, y compris si le workflow a échoué. Les événements de PR sont exclus. Un numéro `run` peut remplacer `workflow` pour relire un run précis. Les rapports intermédiaires entre deux lectures peuvent échapper au suivi central. Les échecs du workflow restent visibles dans la CI.
- Pour un fichier local, remplacer `workflow` par `file` et `source`, un lien HTTPS stable sans paramètres. Le commit du rapport ou le champ `version` est requis pour un dépôt. En production, renseigner aussi le digest et le lien de déploiement. Prévoir un rapport récent avec les PURL versionnées lorsque le scan ne contient aucun constat. Le rapport brut et les PURL restent hors de l’état publié.
- Pour suivre les projets en continu, lancer `npm run reports:watch -- data/reports.json` dans un second processus. La première lecture est immédiate, les suivantes interviennent 15 minutes après la fin de la précédente. Le processus relit les rapports, sans relancer les scans. L’API et Prometheus relisent le disque à chaque requête. Recharger la page HTML pour actualiser ses données.
- `policy.target`, `policy.coverage`, `policy.checks`, `policy.windowDays`, `policy.qualityDays` et `policy.inventoryDays` configurent la note, les seuils et les durées. Par défaut, les données qualité restent recevables 30 jours et le scan de production 2 jours. `goals.recovery` est exprimé en secondes. Les essais de seuils dans le navigateur restent locaux aux écrans de détail.

### Clôture et reprise

Une alerte est identifiée par bulletin, dépôt et périmètre. La vue regroupe ensuite les identifiants identiques et compte les applications distinctes. Les alias GHSA et CVE ne sont pas rapprochés automatiquement. Andon présente la version signalée, les composants touchés, la première observation, le correctif indiqué par Trivy et la preuve de clôture.

Un constat reste ouvert jusqu’à réception d’un rapport plus récent du même périmètre où il a disparu. Pour permettre la clôture, le pipeline doit garantir une analyse complète à périmètre et filtres constants, avec `complete: true` et des paquets versionnés. Ne jamais positionner ce champ sur un scan partiel. Un rapport de dépôt ne clôture pas une exposition de production. Une importation en défaut préserve les alertes connues et laisse progresser les autres dépôts. Les doublons sont sans effet. Une date antérieure ou des résultats contradictoires pour la même date sont rejetés.

## Exploitation

`GET /api/portfolio` fournit les décisions et les groupes d’alertes. [Grafana](monitoring/grafana-parc.json) affiche les applications, les états, les notes et les scans. Les [règles Prometheus](monitoring/rules.yml) regroupent les alertes par identifiant, surveillent les scans de production et signalent une indisponibilité du collecteur. Pour les notifications externes, connecter [Alertmanager](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/) et acheminer `AndonDependency` par `cve` vers le canal déjà utilisé. Aucun destinataire externe n’est configuré dans la démonstration.

Les fichiers privés et les exports peuvent contenir des informations opérationnelles. Garder le serveur sur la boucle locale ou derrière les contrôles d’accès de l’organisation. Seul `node src/site.mjs demo` reconstitue la page publique avec les données de référence, en ignorant les fichiers privés. La démonstration Docker utilise les données publiques.

```powershell
node --test test/fleet.test.mjs
npm run monitoring
```

Le test de 70 applications, dont 10 touchées par le même bulletin, utilise des entrées fictives isolées. Les [tests de règles](monitoring/rules.test.yml) vérifient le passage de deux applications touchées à une puis zéro et la détection d’un scan absent. Ces cas ne sont jamais présentés comme des observations de production.
