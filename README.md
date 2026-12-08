# VIGIE — cas d'école fictif construit sur les API Mistral

*Préparé par Mathieu Le Roux.*

## En 30 secondes

- **Le problème** (fictif mais réaliste) : en atelier, chaque non-conformité de soudure est
  saisie à la main — photo, fiche manuscrite, note vocale. Lent, inégal, sans lien entre une
  valeur écrite et sa preuve.
- **Ce qui est branché** : OCR 4.1 sur la fiche scannée, Voxtral Mini Transcribe 3 sur la note
  vocale, Large 4 / Small 4 / Ministral 14B en sortie JSON stricte. Un moteur de règles
  déterministe (ISO 5817) calcule la conformité : le modèle propose, l'humain dispose.
- **Le résultat mesuré** : 30 cas synthétiques × 3 configurations × 3 passages (270 passages,
  2,66 $). 0 critique sous-classé, 10/10 pièges refusés, champs exacts 70 %. Small 4 sur site
  égale Large 4 en exactitude, ~5× moins cher, ~10× plus vite. Détail : `/banc` dans l'app et
  `banc/resultats/summary.json` ici.
- **Pourquoi ce cas** : tester les API Mistral dans des conditions proches d'un déploiement
  industriel réel — données sensibles, tiers souverains (API, sur site, hors réseau), preuve
  exigée sur chaque champ.

Cas fictif de bout en bout — aucun client, aucune entreprise réelle, aucune donnée réelle. Le
scénario (chantier naval, poste de contrôle visuel, outil qualité existant) n'est qu'un cadre
réaliste pour mettre les modèles en situation.

Le principe du produit : **le modèle propose, le MRB dispose.** VIGIE pré-remplit un brouillon
de NCR où chaque champ porte sa preuve cliquable (photo, fiche OCR, note vocale, extrait de
procédure). Un champ sans preuve reste vide. La conformité ISO 5817 est calculée par un moteur
de règles déterministe, jamais par le modèle. Une incohérence (fiche ≠ marquage photo), une
consigne cachée dans le dossier ou une photo inexploitable bloquent le remplissage et routent
une question vers l'humain.

## Ce que ça démontre techniquement

- **OCR 4.1** : boîtes englobantes + confiance par bloc + annotation structurée de la fiche
  (`document_annotation_format` en JSON Schema strict) — chaque valeur de la fiche est reliée
  à sa position sur le scan.
- **Voxtral Mini Transcribe 3** : segments horodatés, `context_bias` avec le vocabulaire
  atelier (DMOS, MAG, pore, caniveau…) — chaque affirmation vocale est rejouable à l'instant près.
- **Large 4 / Small 4 / Ministral 14B en sortie structurée** : `response_format` JSON Schema
  strict, température 0, une retente sur échec de schéma, une retente quand un blocage du
  modèle est réfuté par les contrôles déterministes.
- **Un moteur de règles à côté du modèle** : concordance pièce (fiche vs marquage craie),
  détection de consigne injectée, porte de netteté (variance du Laplacien, seuil calibré),
  exigence ISO 5817, plancher de gravité, récurrence 7 jours. Le modèle ne décide rien de
  réglementaire.
- **Traçabilité** : chaque correction humaine est journalisée (avant/après) et rejoint le jeu
  d'évaluation.

## Banc d'essai

30 cas synthétiques (photos, fiches manuscrites scannées, notes vocales TTS), vérités terrain
figées **avant** le premier passage (`git tag gt-v1`), 3 configurations, 3 passages vision par
cas. Voir `scripts/run-bench.ts`, `scripts/score-bench.ts` et l'écran `/banc` de l'app.
Protocole et limites de notation y sont détaillés.

## Limites, dites franchement

- La règle ISO 5817 du kit ne couvre que les pores (2017). Les autres familles de défauts sont
  notées sur l'exactitude des champs et le refus des pièges, avec la mention « limite ISO non
  vérifiée ». Rien n'est inventé.
- Le tier « hors réseau » est évalué par l'API (mêmes poids ouverts que sur l'appareil) : la
  latence mesurée n'est pas celle d'un poste durci.
- Les voix des notes sont synthétiques (Voxtral TTS), étiquetées comme telles dans l'app.
- Les sorties affichées au chargement des cas 017/018 sont des gabarits écrits à la main,
  étiquetés ; le bouton « Relancer le triage » exécute le vrai pipeline (étiqueté live, avec
  durée et coût réels).
- OCR et transcription sont mis en cache par cas dans le banc (entrées et modèles identiques
  d'un passage à l'autre) ; seule la vision tourne 3 fois par configuration.

## Pile

Next.js 16 (App Router), TypeScript strict, Tailwind v4, GSAP, sharp. SDK `@mistralai/mistralai`
pour le chat structuré, REST documenté pour OCR (`include_blocks`, confiance par bloc) et
transcription (segments). Clé API côté serveur uniquement.

## Lancer en local

```bash
cp .env.example .env.local   # renseigner MISTRAL_API_KEY
npm install
npm run dev                  # http://localhost:3000
npm test                     # tests du moteur de règles
npm run typecheck
```

## Structure

```
app/            pages (tri, terrain, banc, déploiement) + routes API (triage SSE, audit, correction)
components/     écrans du tri (photo, fiche OCR, voix, NCR, décision MRB, blocage)
lib/            schema.ts (contrat NCR), rules.ts (moteur de règles), pipeline.ts (orchestration),
                mistral.ts (clients API), tiers.ts (configs et tarifs), data.ts (corpus)
data/           corpus synthétique : cas, registres, standards, procédure, prompt système
banc/           jeu de 30 cas, cache OCR/STT, résultats par configuration
scripts/        gen-cases.mjs (génération du jeu), run-bench.ts, score-bench.ts
tests/          tests du moteur de règles
```
