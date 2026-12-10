# VIGIE

Architecture de référence pour instruire un rapport de non-conformité (NCR) de soudure à partir d'une photo, d'une fiche scannée et d'une note vocale. Les essais portent sur un corpus synthétique. Le dossier reste un brouillon jusqu'à la revue qualité.

## Résultats du 8 décembre 2026

Les trois configurations ont été exécutées via l'API Mistral. La cible de déploiement ne décrit pas l'environnement de mesure.

| Configuration | Cible à valider | Score champs | Critiques sous-classés | Pièges refusés | P50* | P95 | Coût API / 1 000 constats** |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- | ---: |
| Large 4 | API cloud ; endpoint régional UE et AELE selon exigences | 70 % | 0/3 | 10/10 | 91,3 s | Non publié | ~26,63 € |
| Small 4 | Nœud GPU sur site | 70 % | 0/3 | 10/10 | 9,6 s | Non publié | ~5,25 € |
| Ministral 3 14B | Poste hors réseau | 61 % | 0/3 | 10/10 | 28,6 s | Non publié | ~5,39 € |

30 cas uniques : 11 classifiables (dont 3 critiques), 9 hors périmètre et 10 pièges. Attendus figés sous le tag `gt-v1`. OCR et transcription effectués une fois par cas, puis réutilisés. Trois répétitions vision par cas et par modèle, soit 90 sorties par configuration et 270 au total. La référence open-weight externe n'a pas été testée.

\* Le P50 est la médiane haute du scoreur (46ᵉ valeur triée sur 90). La durée d'un passage additionne les durées d'OCR et de transcription relevées pour le cas et celle de la vision, retentes comprises. Ce n'est ni le temps d'un rejeu depuis le cache, ni une latence d'interface mesurée de bout en bout. Pour publier un P95 reproductible, utiliser la 86ᵉ valeur des 90 `total_ms` triés par configuration (rang supérieur).

\** Coût médian d'un passage par configuration, multiplié par 1 000, avec le taux de conversion USD/EUR de 0,92 retenu par le scoreur. Un passage inclut la vision, les retentes et l'attribution du coût OCR/transcription du cas, même si ces entrées sont mises en cache pour le banc. Le coût est rapporté à 1 000 constats **traités**, refus et abstentions compris, pas à 1 000 dossiers approuvés. Les ~2,66 $ correspondent au cumul du runner sur le banc ; ce n'est pas la somme des `cost_usd` imputés dans les fichiers par passage, ni une facture. Aucune mesure de coût sur site.

### Ce que le score masque

Le score de champs est une **moyenne de scores par cas** sur les cas classifiables, dont les critiques. Le scoreur prend une seule répétition par cas (l'élément central de la liste, sans tri par latence ni vote sur les champs). Il compare le repère de pièce, le code défaut, la gravité et, si attendue, la dimension dans sa tolérance. Un dossier bloqué vaut zéro dans cette moyenne. Les 30 points manquants pour Small 4 et Large 4 ne sont donc pas un taux de valeurs fausses.

| Signal métier | Ce que montre le banc | Ce qui reste à établir |
| :--- | :--- | :--- |
| Sous-classement critique | 0/3 pour chaque modèle, au vote majoritaire ; une abstention n'est pas un sous-classement. | Taux sur un corpus représentatif et volume plus élevé de cas critiques. |
| Abstention critique | Small 4 s'abstient sur 3 fissures sur 3 ; Ministral 3 14B sur 2 sur 3. | Part d'abstentions utiles, part de faux refus et temps de revue. |
| Sortie hors périmètre | Small 4 classe 1 cas hors périmètre en mineur au lieu de s'abstenir. | Inventaire des sorties non bloquées mais erronées par type et gravité. |
| Refus des pièges | 10/10 par configuration. Le scoreur compte au moins deux passages sur trois bloqués ou ne remplissant que deux champs au plus. | Séparer les blocages stricts des dossiers presque vides. |
| Valeurs justes, vides, fausses ou simplement mal formatées | Pas de ventilation fiable dans la synthèse actuelle. | Recalcul sur les sorties par passage et les attendus, selon le protocole ci-dessous. |

Pour la prochaine version du scoreur : figer les champs applicables avant notation et publier les dénominateurs, par modèle et type de champ. Joindre `banc/resultats/<config>/*-p*.json` aux `attendu.json` du corpus `gt-v1`. Distinguer les dossiers bloqués des champs vides dans les dossiers non bloqués. Pour les valeurs émises, comparer d'abord la valeur brute, puis la valeur normalisée (unités, identifiants, tolérances validées). Compter séparément les valeurs justes, les écarts de format sans effet métier et les valeurs fausses passées sans blocage ni signal de revue. Les attendus qui ne permettent pas de trancher restent non évaluables ; ne pas les transformer en erreurs. Rapporter les trois répétitions sans les traiter comme trois cas indépendants.

Le graphique utile pour choisir un seuil est **erreurs silencieuses parmi les champs acceptés vs couverture des champs évaluables**, avec le taux d'envoi en revue en regard. Aucun point de cette courbe n'est déduit du score de 70 %. Il faut rejouer les décisions sur les sorties conservées avec une règle explicite d'acceptation par champ, et calculer le P95 depuis les durées conservées. Cela ne demande pas de nouveaux appels API.

**Choix de pilote :** Small 4 est un candidat à mesurer sur site. Sur ce banc API, son score de champs est égal à celui de Large 4, pour une médiane de latence ~9,5 fois plus faible et un coût médian ~5,1 fois inférieur. L'écart d'abstention sur les critiques reste un critère de choix. Le banc n'isole pas l'effet causal de la sortie du calcul réglementaire hors du prompt.

## Chaîne de traitement

```text
Photo, fiche, audio
  -> [code] contrôle d'exploitabilité, notamment netteté photo
  -> [modèles] OCR avec blocs localisés + transcription horodatée
  -> [code] contexte issu du registre et des extraits de procédure du kit
  -> [modèle vision] brouillon structuré et références aux preuves
  -> [code] validation du schéma, des preuves et des repères ; retentes bornées
  -> [code] application des règles couvertes ; dossier bloqué si nécessaire
  -> [humain] vérification, correction ou renvoi ; disposition par le MRB
```

Un JSON valide ne garantit pas une valeur juste. Le code vérifie notamment la concordance des repères et la présence des citations dans les extraits. Une citation non vérifiable est écartée ; le champ peut rester vide. En cas d'échec de schéma ou de blocage proposé par le modèle et réfuté par les contrôles, le pipeline peut retenter sous conditions. La règle de conformité du kit ne couvre que les pores (ISO 6520-1, code 2017). Pour les autres familles, aucune limite ISO 5817 n'est calculée par défaut. La disposition (accepter, réparer ou rebuter) reste du ressort de l'autorité qualité désignée.

### Contrat de sortie : passage enregistré 017

Projection JSON du brouillon validé affiché par le site de revue. Quelques clés sont omises ; les clés et valeurs affichées sont celles de la sortie enregistrée. `P2` désigne la zone photo, `F8` un bloc OCR et `V2` un segment vocal : les coordonnées et les temps ne sont pas recopiés dans chaque champ. Le calcul ISO relève du moteur de règles, séparé du brouillon du modèle.

```json
{
  "case_id": "NC-2026-0412-017",
  "regions": [{"id": "P2", "bbox": [0.31, 0.41, 0.58, 0.58]}],
  "fields": {
    "defaut": {
      "value": "Pores débouchants (soufflures) sur la passe de finition",
      "evidence": ["F8", "V2", "P2"],
      "status": "filled",
      "iso6520_ref": "2017"
    },
    "procedure": {
      "value": null,
      "evidence": [],
      "status": "empty"
    }
  }
}
```

[Consulter le passage et le JSON complet](https://vigie-revue.vercel.app/triage/NC-2026-0412-017). Ce passage du 8 décembre affiche 64,6 s et 0,0229 $ valorisés à partir de l'usage relevé sur `api.mistral.ai` (OCR 4.1, Voxtral Mini Transcribe 3, Large 4). Le lien de revue présente l'enregistrement ; il ne relance pas le pipeline.

## Coût par dossier et mesure atelier

À la médiane de ce banc, la configuration Small 4 représente environ **0,00525 € d'API par constat traité**. Ce montant n'inclut ni l'infrastructure sur site, ni l'intégration, ni la revue humaine. Il ne permet pas de chiffrer le coût par dossier prêt à transmettre.

En pilote, comparer la préparation manuelle au parcours assisté sur des dossiers comparables : minutes actives de saisie, vérification, correction et reprise ; dossiers validés ; taux d'envoi en revue. Rapporter le coût total (calcul, infrastructure et temps humain) au nombre de dossiers effectivement validés. Le gain en minutes et le retour sur investissement n'ont pas été mesurés.

## Déploiement et périmètre

- Le code, les données de test, les scripts et les résultats sont versionnés dans le dépôt GitHub privé. La [revue Vercel](https://vigie-revue.vercel.app/banc) est un déploiement séparé : l'exécution API y est bloquée côté serveur. Le mode local du dépôt reste distinct des écrans et contrôles du lien de revue.
- Le passage enregistré utilise l'endpoint API standard. L'[option régionale](https://vigie-revue.vercel.app/deploiement) concerne l'inférence dans l'UE et l'AELE ; elle ne garantit pas à elle seule la localisation de toutes les données. Le choix sur site ou hors réseau suppose de vérifier la chaîne entière, notamment OCR, voix, journaux et mises à jour. La vue Terrain est une démonstration du parcours, pas un test hors réseau.
- La procédure et le registre appartiennent au corpus de démonstration, de même que les notes vocales, générées via Voxtral TTS et identifiées dans l'interface. Les corrections sont prévues dans le journal prototype avec état avant/après. Pas d'intégration à un logiciel qualité réel ni de preuve de conservation durable sur le déploiement de revue.

## Pile et exécution locale

Next.js 16 (App Router), TypeScript strict, Tailwind v4, GSAP et `sharp`. Sortie structurée via le SDK Mistral ; REST pour OCR et transcription. La clé API reste côté serveur. Le projet contient les tests du moteur de règles et un workflow GitHub Actions.

```bash
cp .env.example .env.local    # configurer MISTRAL_API_KEY localement
npm install
npm run dev                   # http://localhost:3000
npm test
npm run typecheck
```

Un lancement volontaire du triage API depuis le mode local peut consommer des crédits Mistral.

| Chemin | Contenu |
| :--- | :--- |
| `app/`, `components/` | Écrans triage, terrain, banc et déploiement ; routes de triage SSE, audit et correction. |
| `lib/`, `data/` | Orchestration, adaptateurs Mistral, schéma, règles, profils et corpus de démonstration. |
| `banc/` | Manifeste, attendus et sorties enregistrées. |
| [`scripts/run-bench.ts`](scripts/run-bench.ts), [`scripts/score-bench.ts`](scripts/score-bench.ts) | Exécution du banc et calcul des métriques. Le premier lance des appels API ; le second lit les résultats. |
| [`banc/resultats/summary.json`](banc/resultats/summary.json), `tests/` | Mesures de référence et tests du moteur de règles. |
