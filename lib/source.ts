// VIGIE · contenu du panneau Source (bord bleu) selon le champ sélectionné.
import type { RunOutput, FieldKey } from "./schema";
import type { Registry } from "./data";

export interface SourceContent {
  kind: string;
  title: string;
  body: string;
  foot: string;
}

export function buildSource(field: FieldKey, run: RunOutput, visionLabel: string, reg: Registry): SourceContent {
  const d = run.draft;
  const part = d.fields.piece.piece_id ? reg.pieces[d.fields.piece.piece_id] : undefined;
  const excerpt = (id: string) => run.excerpts.find((e) => e.id === id);

  switch (field) {
    case "piece": {
      const f1 = run.ocr_blocks.find((b) => b.field === "repere_piece");
      return {
        kind: "fiche + photo",
        title: "Identification croisée",
        body: `« ${d.fields.piece.piece_id ?? "—"} » est lu sur la fiche (F1${
          f1?.confidence ? `, confiance ${f1.confidence.toFixed(2).replace(".", ",")}` : ""
        }) et sur le marquage peint de la tôle (P5). Les deux concordent : « ${d.marking_read_on_photo ?? "—"} ».`,
        foot: "Une discordance bloque le remplissage : voir le cas 018.",
      };
    }
    case "soudure": {
      const dmos = d.fields.soudure.dmos ? reg.dmos[d.fields.soudure.dmos] : undefined;
      return {
        kind: "fiche + registre",
        title: `DMOS ${d.fields.soudure.dmos ?? "—"}`,
        body: dmos
          ? `Procédé ${dmos.procede_iso4063} (${dmos.procede_nom}), ${dmos.assemblage}, ${dmos.materiau} de ${part?.epaisseur_mm ?? "?"} mm, position ${dmos.position}. Lu sur la fiche (F2) et rapproché du registre DMOS de l’atelier.`
          : "DMOS lu sur la fiche (F2) et rapproché du registre de l’atelier.",
        foot: "Registre DMOS indexé pour la recherche, sur le même réseau.",
      };
    }
    case "defaut":
      return {
        kind: "photo",
        title: `ISO 6520-1 · ${d.fields.defaut.iso6520_ref ?? "—"}, ${d.fields.defaut.value ?? ""}`,
        body: `Cavités sphériques ouvertes en surface sur la passe de finition (P1 à P3). Ni fissure ni caniveau visibles sur le reste du cordon.`,
        foot: `Classement proposé par ${visionLabel}, relu par le contrôleur.`,
      };
    case "mesure": {
      const m = d.fields.mesure;
      return {
        kind: "fiche + photo",
        title: `d max = ${String(m.d_fiche_mm ?? "—").replace(".", ",")} mm sur P2`,
        body: `Valeur écrite par le contrôleur (F3). Estimation sur la photo grâce à la jauge (P4) : ${String(
          m.d_photo_min_mm ?? "—"
        ).replace(".", ",")} à ${String(m.d_photo_max_mm ?? "—").replace(".", ",")} mm. Les deux sont cohérentes.`,
        foot: "Écart fiche-photo supérieur à 0,5 mm : le champ reste vide.",
      };
    }
    case "exigence": {
      const ex = run.rules.exigence;
      const e = ex ? excerpt(ex.rule_id) : undefined;
      return {
        kind: "norme",
        title: `ISO 5817:2023 · tableau 1 · ${d.fields.defaut.iso6520_ref ?? ""}`,
        body: e ? `« ${e.text} » Ici s = ${ex?.s_mm ?? "?"} mm et le plan exige le niveau ${ex?.niveau ?? "?"}, donc ${
          ex?.limite_mm !== null && ex?.limite_mm !== undefined ? String(ex.limite_mm).replace(".", ",") + " mm au plus" : "défaut non admis"
        }.` : "Règle non couverte pour cette famille de défaut.",
        foot: ex
          ? `Mesuré ${String(d.fields.mesure.d_fiche_mm ?? "—").replace(".", ",")} mm · ${
              ex.conforme ? "conforme" : `écart +${String(ex.ecart_mm ?? "?").replace(".", ",")} mm`
            } · calcul fait par règle, pas par le modèle.`
          : "Calcul fait par règle, pas par le modèle.",
      };
    }
    case "gravite": {
      const e = excerpt("S:PQ-SOUD-07§5.2");
      return {
        kind: "procédure interne",
        title: "PQ-SOUD-07 §5.2 · classes de gravité",
        body: e ? `« ${e.text} »` : "Classes de gravité de la procédure PQ-SOUD-07 §5.2.",
        foot: `Confiance ${d.fields.gravite.confidence.toFixed(2).replace(".", ",")} : le chef d’équipe confirme.`,
      };
    }
    case "cause": {
      const hyps = d.fields.cause.hypotheses;
      return {
        kind: "voix + photo",
        title: "Hypothèses classées, pas un diagnostic",
        body: hyps.map((h, i) => `${i + 1}. ${h}`).join(" "),
        foot: "Si la récurrence se confirme, un 8D tranchera.",
      };
    }
    case "procedure": {
      const ref = d.fields.procedure.ref;
      const e = ref ? excerpt(ref) : undefined;
      return {
        kind: "procédure interne",
        title: ref ?? "Procédure",
        body: e ? `« ${e.text} »` : d.fields.procedure.quote ? `« ${d.fields.procedure.quote} »` : "—",
        foot: "Extrait cité mot pour mot.",
      };
    }
    case "alerte": {
      const e = excerpt("S:PQ-SOUD-07§6.2");
      return {
        kind: "procédure interne",
        title: "PQ-SOUD-07 §6 · matrice d’alerte",
        body: e
          ? `« ${e.text} » Critique : ajouter le responsable qualité programme.`
          : "Matrice d’alerte de la procédure PQ-SOUD-07 §6.",
        foot: "Destinataires proposés. Le contrôleur (F4) valide l’envoi.",
      };
    }
  }
}
