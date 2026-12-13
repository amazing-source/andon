# Comment interpréter les écarts entre équipes ?

Le classement de simulation départage les équipes selon des poids choisis. Le diagnostic examine séparément la livraison, le maintien de la couverture, les fusions et les reprises. Les 57 dépôts sont présentés par ordre alphabétique.

[Classement Andon](palmares.md) · [Méthode](../METHODE.md) · [Données CSV](diagnostic.csv) · [Preuves des reprises](episodes.csv) · [Simulation v1](README.md)

## Robustesse face à des données incomplètes

Chaque scénario est simulé indépendamment sur les relevés déjà normalisés. La livraison et le code restent identiques. Les colonnes indiquent combien de dépôts améliorent respectivement le score historique et le nombre de créneaux prouvés à la cible. Ces simulations ne disent rien sur les intentions des équipes.

| Scénario | Hausse des points historiques | Hausse du minimum de créneaux conformes |
|:---|---:|---:|
| Conserver uniquement les quatre dernières heures | 29 | 0 |
| Masquer les relevés sous les cibles | 33 | 0 |
| Répéter les relevés favorables | 35 | 0 |

## Peut-on réellement départager les équipes ?

Une équipe doit faire au moins aussi bien sur chaque critère, même dans le cas le plus défavorable pour elle et le plus favorable pour l’autre. Il faut au moins un avantage strict. Une comparaison indécidable peut venir des données absentes ou de priorités différentes.

| Critères cumulés | Paires départagées | Paires concernées |
|:---|---:|---:|
| Six exigences de livraison | 702 | 1596 |
| Avec le maintien de la couverture | 16 | 1596 |
| Avec la validation de toutes les fusions | 2 | 1081 |

Le dernier niveau exclut les paires dont un dépôt n’a aucune fusion. Un avantage selon ce test ne suffit pas pour conclure à une meilleure performance globale.

- Capybariste X Carre VIP a un avantage documenté sur Les barbares selon les huit critères.
- LUCIA CAMINOS a un avantage documenté sur Les barbares selon les huit critères.

## Les tests détectent-ils un défaut ?

Sur les [sources de l’intro](https://github.com/amazing-source/nuit-de-l-info/tree/2f8b1f757835c2373dfec06097367a8a8913bd30/src/features/musee), les 40 tests des deux suites et les 8 contrôles indépendants passent sur le témoin. Les défauts ci-dessous sont injectés un par un dans des copies temporaires. Ils ne décrivent pas des défauts présents dans le projet livré.

| Modification volontaire | Tests du dépôt en échec | Contrôle indépendant en échec |
|:---|---:|---:|
| Le délai de secours après envoi passe de 25 à 50 s. | 0 | Oui |
| La limite totale de l’intro passe de 120 à 240 s. | 0 | Oui |
| Le mode texte ne saute plus l’intro. | 1 | Oui |
| Les majuscules de la requête disparaissent. | 0 | Oui |
| Le mot sansintro dans la requête suffit à sauter l’intro. | 0 | Oui |
| Le champ accepte un caractère de trop. | 2 | Oui |
| La touche AZERTY associée au point d’interrogation change. | 1 | Oui |
| Une lettre accentuée ne retrouve plus sa touche. | 1 | Oui |

Les contrôles indépendants sont écrits pour éprouver ces huit comportements. Aucun taux de qualité global ne peut en être déduit. [Résultats de l’expérience](../experiments/resultat.json) · [Contrôles réutilisables](../experiments/intro.contrat.ts)

## Profils des dépôts

Livraison et suivi donnent les comptes validés / en écart / inconnus. Le suivi porte sur 80 quarts d’heure. Les fusions donnent les comptes verts / rouges / sans preuve. Les reprises comptent les retours sur une autre révision en 30 minutes ou moins, parmi tous les épisodes. Un tiret signifie que l’événement ne se présente pas.

| Équipe | Livraison | Suivi | Fusions | Reprises |
|:---|---:|---:|---:|---:|
| [(CLUBBIZARRE × AWAVE × AKIIRRAN.MP3)²](https://github.com/AbderahmaneYOUSFI/nuit-info-2026) | 6 / 0 / 0 | 37 / 0 / 43 | — | — |
| [1 of 1's](https://github.com/amazing-source/nuit-de-l-info) | 6 / 0 / 0 | 22 / 24 / 34 | 26 / 0 / 44 | 2 / 3 |
| [4bits-castres](https://github.com/4bits-castres/nuit-de-info-2026) | 1 / 3 / 2 | 0 / 6 / 74 | 0 / 0 / 4 | — |
| [Amadeus](https://github.com/amadeus-squad/defi-principal) | 6 / 0 / 0 | 42 / 2 / 36 | 27 / 0 / 0 | 1 / 1 |
| [Andiamo](https://github.com/Oussema-Chatti/andon-99) | 6 / 0 / 0 | 20 / 0 / 60 | 0 / 0 / 2 | — |
| [ANTRE](https://github.com/Nathan-Goebel-Reddacted/NuitDeLInfomnie) | 2 / 3 / 1 | 0 / 37 / 43 | 0 / 0 / 15 | — |
| [Bringjensenback(update he is back)](https://github.com/Boj4ckk/projet_nuit_info) | 3 / 2 / 1 | 2 / 19 / 59 | — | — |
| [Ca marchait en local](https://github.com/RomanMrls/Nuit-Info-2026-Surfrider) | 6 / 0 / 0 | 17 / 1 / 62 | 3 / 1 / 4 | 1 / 2 |
| [CAPELLO](https://github.com/zo9lifa/fieldready) | 4 / 1 / 1 | 5 / 0 / 75 | 1 / 0 / 0 | — |
| [Capybariste X Carre VIP](https://github.com/CapyNDI2025/NDI2026) | 6 / 0 / 0 | 51 / 0 / 29 | 167 / 0 / 19 | 4 / 7 |
| [Carrousel2](https://github.com/CarrouselNight/nuitinfo-2026) | 3 / 2 / 1 | 32 / 2 / 46 | 0 / 0 / 6 | — |
| [Cherche Alternance/Stage](https://github.com/Ninqo/Musee-de-etrange) | 3 / 2 / 1 | 0 / 26 / 54 | 0 / 0 / 6 | — |
| [Chuck Norris forever](https://github.com/hugorouff/nuit-info-2026) | 6 / 0 / 0 | 8 / 14 / 58 | 2 / 0 / 6 | — |
| [Claude is geminiing](https://github.com/MaxenceLAURENCE/nuit_info_2026) | 6 / 0 / 0 | 15 / 0 / 65 | 2 / 0 / 20 | 0 / 1 |
| [Claude خليها على](https://github.com/ndi-2026-khaliha-ala-claude/ndi-2026) | 6 / 0 / 0 | 44 / 2 / 34 | 34 / 0 / 15 | 8 / 10 |
| [Clawdies](https://github.com/StebanSchrader/NDI2026-Clawdies) | 6 / 0 / 0 | 40 / 5 / 35 | 65 / 0 / 2 | 3 / 3 |
| [Ctrl + C](https://github.com/JUC0AG0G0/CTRL-C-nuit-de-linfo-2026) | 6 / 0 / 0 | 47 / 6 / 27 | 52 / 0 / 6 | 8 / 9 |
| [da builders](https://github.com/achour2003/nuitdelinfo2026) | 4 / 1 / 1 | 5 / 6 / 69 | 22 / 2 / 20 | 8 / 11 |
| [ENI4C 1202](https://github.com/lynalamloum/Nuit-de-l-informatique-03-12-26-) | 2 / 0 / 4 | 0 / 0 / 80 | 11 / 0 / 3 | — |
| [EPI_Leaders](https://github.com/epi-leaders/musee-2046) | 6 / 0 / 0 | 28 / 0 / 52 | — | — |
| [EPI&CoAuthoredByClodeOpus5.5](https://github.com/LeClownBozo-set/Nuit-de-l-info-2026) | 2 / 0 / 4 | 0 / 0 / 80 | 0 / 0 / 13 | — |
| [Equipe 7](https://github.com/Erwan-7/musee-2046) | 4 / 2 / 0 | 0 / 11 / 69 | — | — |
| [erreur⁸](https://github.com/NVTeyKozZ/Nuit_Info) | 6 / 0 / 0 | 12 / 2 / 66 | 6 / 0 / 0 | 2 / 3 |
| [esione](https://github.com/Estcool9/nuit-de-l-info-2026) | 6 / 0 / 0 | 0 / 0 / 80 | 45 / 0 / 10 | 1 / 1 |
| [Et puis thonpy](https://github.com/Nathan-Fourn/nuit_de_l_info_etpuisthonpy) | 1 / 3 / 2 | 0 / 25 / 55 | 0 / 0 / 3 | — |
| [Friteuse à RAM](https://github.com/EweezOff/friteuse-a-ram-musee) | 6 / 0 / 0 | 37 / 0 / 43 | — | — |
| [Gemba](https://github.com/25038-ux/memoria-2046) | 0 / 0 / 6 | 0 / 0 / 80 | — | — |
| [Git Push n Pray](https://github.com/GIT-PUSH-n-PRAY/nuit-de-linfo-2026) | 5 / 1 / 0 | 0 / 34 / 46 | 0 / 0 / 24 | — |
| [hardCoded](https://github.com/hamdi-glissa/TOYOTA-project) | 1 / 1 / 4 | 0 / 0 / 80 | — | — |
| [Itherys](https://github.com/LeBaptouBaptiste/MemoRAMa) | 6 / 0 / 0 | 33 / 0 / 47 | 0 / 0 / 17 | — |
| [Kaizen Warriors](https://github.com/touziachref08-dev/kaizen-museum) | 4 / 1 / 1 | 0 / 0 / 80 | 2 / 0 / 0 | — |
| [Kernel Zombies](https://github.com/OEOEOEDZ/archives-de-demain) | 5 / 1 / 0 | 0 / 22 / 58 | 6 / 0 / 3 | 1 / 1 |
| [kurkkumopo](https://github.com/Kurkkumopo-NDI-2026/ndi-2026-kurkkumopo-namib) | 6 / 0 / 0 | 42 / 1 / 37 | 0 / 0 / 79 | — |
| [La nuit du VibeCode](https://github.com/theoblaise1/NDI-2026-toyota) | 6 / 0 / 0 | 27 / 0 / 53 | 8 / 0 / 0 | — |
| [La Team en Mobilité](https://github.com/LePetit45/NDI-2026) | 3 / 2 / 1 | 0 / 8 / 72 | 26 / 1 / 9 | 4 / 5 |
| [lablabi lab](https://github.com/lost4onin/4D-Museum) | 6 / 0 / 0 | 21 / 2 / 57 | 0 / 0 / 5 | — |
| [Le plus beau maçon de France... et les autres](https://github.com/inspflof/nuit-de-l-info-2026) | 6 / 0 / 0 | 27 / 0 / 53 | — | — |
| [Les barbares](https://github.com/valentinloyal/la-nuit-au-muse-aka-Les-barbares-aka-la-nuit-de-l-info) | 6 / 0 / 0 | 14 / 30 / 36 | 18 / 2 / 2 | 3 / 7 |
| [Les Cafards du Net](https://github.com/Rajirahoui/Nuit-de-l-info-2026) | 6 / 0 / 0 | 35 / 4 / 41 | 85 / 1 / 36 | 11 / 12 |
| [Les K-Lopards](https://github.com/Les-K-Lopards/NuitInfo2026) | 6 / 0 / 0 | 31 / 0 / 49 | — | — |
| [Les Noctambules](https://github.com/fotso001/namib-cockpit) | 1 / 1 / 4 | 0 / 0 / 80 | 0 / 0 / 1 | — |
| [les pageyeurs d'or du code](https://github.com/raphaelgery2505-blip/Les-pageyeurs-d-or-du-code) | 4 / 1 / 1 | 4 / 0 / 76 | — | — |
| [Les Spectres d'Hadès](https://github.com/Ulrichjack/ndi-2026-3il) | 3 / 2 / 1 | 0 / 18 / 62 | 0 / 0 / 23 | — |
| [LUCIA CAMINOS](https://github.com/nuit-lucide/nuitlucide) | 6 / 0 / 0 | 57 / 0 / 23 | 335 / 3 / 23 | 17 / 21 |
| [MM Restaurant](https://github.com/Funaki25/heritage-2046) | 6 / 0 / 0 | 46 / 0 / 34 | 0 / 0 / 19 | — |
| [Monster Hunter](https://github.com/Compote2Fraises/Monster-Hunter) | 2 / 1 / 3 | 0 / 0 / 80 | 3 / 1 / 9 | 0 / 1 |
| [NightShift](https://github.com/23043-web/toyota) | 6 / 0 / 0 | 48 / 0 / 32 | 0 / 0 / 15 | — |
| [portail de cookies](https://github.com/Amaxi76/nuitdelinfo) | 2 / 3 / 1 | 1 / 10 / 69 | 0 / 0 / 1 | — |
| [PROS](https://github.com/Ccestmoi/NuitInfo2026) | 5 / 0 / 1 | 23 / 23 / 34 | 24 / 0 / 10 | 3 / 3 |
| [QuantiteQualite](https://github.com/AzizMejbri/adventure-time) | 4 / 1 / 1 | 18 / 14 / 48 | 0 / 0 / 21 | — |
| [RedRum](https://github.com/NDI2026/machine-a-souvenirs) | 6 / 0 / 0 | 18 / 14 / 48 | 6 / 1 / 25 | 3 / 6 |
| [Root Access](https://github.com/youssef-ayari/NI2018) | 5 / 1 / 0 | 0 / 22 / 58 | 3 / 0 / 2 | 2 / 2 |
| [spyder edn](https://github.com/SamiIlyas-Nouicer/Woovy) | 6 / 0 / 0 | 31 / 4 / 45 | 54 / 0 / 51 | — |
| [SUNNY](https://github.com/namib-guard-team/namib-guard) | 5 / 0 / 1 | 12 / 0 / 68 | 0 / 0 / 38 | 0 / 1 |
| [Unzip Me](https://github.com/CelestePihen/nuitinfo-2026) | 6 / 0 / 0 | 39 / 0 / 41 | 17 / 0 / 0 | 2 / 2 |
| [VNStack](https://github.com/hkhanh28/vnstack-n2i) | 4 / 1 / 1 | 12 / 4 / 64 | 0 / 0 / 5 | 0 / 1 |
| [X-Mind](https://github.com/ghassenellili/ndi-2026-toyota-tps) | 6 / 0 / 0 | 22 / 0 / 58 | 0 / 0 / 8 | — |
