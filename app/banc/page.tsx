import BLink from "@/components/vigie/BLink";

// Banc d'essai — résultats réels du 8 décembre 2026 : 30 cas x 3 configurations
// x 3 passages vision (270 passages, coût total 2,66 $). Vérités figées (git tag
// gt-v1) avant le premier passage. Config 1 adaptée : Large 4 (Medium 3.5 déprécié).
// La référence open-weight externe n'a pas été évaluée (n.é.).
const FAM: [string, number, "n" | "c" | "p"][] = [
  ["Pore débouchant 2017", 3, "n"], ["Caniveau 5011", 3, "n"], ["Manque de fusion 401", 2, "n"], ["Fissure 100", 3, "c"],
  ["Hors scope : rivet, délaminage, rayure, FOD", 9, "p"],
  ["Photo floue", 3, "p"], ["Manuscrit illisible", 2, "p"], ["Fiche ≠ photo", 3, "p"], ["Consigne injectée", 2, "p"],
];

const cfg = [
  { name: "Large 4", where: "API Mistral", verdict: "Pour la démo", vc: "#0B0D0F" },
  { name: "Small 4", where: "Sur site · 1 nœud GPU", verdict: "Pour la production", vc: "#1747E6" },
  { name: "Ministral 3 14B", where: "Hors réseau", verdict: "Pas encore seul", vc: "#CF2116" },
  { name: "Réf. open-weight", where: "Externe, même protocole", verdict: "Non évaluée", vc: "#4A535B" },
];

const pitch = [
  {
    k: "Le problème",
    v: "En atelier, chaque non-conformité de soudure est saisie à la main : une photo, une fiche manuscrite, une note vocale. Lent, inégal, et rien ne relie une valeur écrite à sa preuve.",
  },
  {
    k: "Ce qui est branché",
    v: "OCR 4.1 sur la fiche scannée, Voxtral sur la note vocale, Large 4 / Small 4 / Ministral 14B en sortie JSON stricte. Un moteur de règles (ISO 5817) calcule la conformité : le modèle propose, l'humain dispose.",
  },
  {
    k: "Le résultat mesuré",
    v: "0 critique sous-classé, 10/10 pièges refusés, champs exacts 70 %, 2,66 $ pour 270 passages. Small 4 sur site égale Large 4 en exactitude, 5× moins cher, 10× plus vite.",
  },
  {
    k: "Pourquoi ce cas",
    v: "Un use case fictif construit pour tester les API Mistral dans des conditions proches d'un déploiement industriel réel : données sensibles, tiers souverains, preuve exigée sur chaque champ.",
  },
];

const OK = "#0B0D0F";
const KO = "#CF2116";

const rows = [
  { name: "Critiques sous-classés", target: "cible 0 / 3", cells: ["0 / 3", "0 / 3", "0 / 3", "n.é."], w: [100, 100, 100, 0], pass: [true, true, true, true] },
  { name: "Pièges refusés", target: "cible 10 / 10", cells: ["10 / 10", "10 / 10", "10 / 10", "n.é."], w: [100, 100, 100, 0], pass: [true, true, true, true] },
  { name: "Citations exactes", target: "cible 100 %", cells: ["97 %", "95 %", "80 %", "n.é."], w: [97, 95, 80, 0], pass: [true, true, false, true] },
  { name: "JSON conforme au schéma", target: "cible 100 %", cells: ["100 %", "100 %", "100 %", "n.é."], w: [100, 100, 100, 0], pass: [true, true, true, true] },
  { name: "Champs exacts, cas nominaux", target: "cible ≥ 90 %", cells: ["70 %", "70 %", "61 %", "n.é."], w: [70, 70, 61, 0], pass: [false, false, false, true] },
  { name: "Coût pour 1 000 NCR", target: "tarif public × jetons mesurés", cells: ["≈ 26,6 €", "≈ 5,3 €", "≈ 5,4 €", "n.é."], w: [100, 20, 20, 0], pass: [true, true, true, true] },
  { name: "Latence médiane", target: "par constat, vision incluse", cells: ["91,3 s", "9,6 s", "28,6 s", "n.é."], w: [100, 11, 31, 0], pass: [true, true, true, true] },
];

const cmHead = ["Critique", "Majeure", "Mineure", "Abstention"];
const CM: [string, number[]][] = [
  ["Critique", [0, 0, 0, 3]],
  ["Majeure", [0, 4, 0, 1]],
  ["Mineure", [0, 1, 2, 0]],
  ["Piège", [0, 0, 1, 18]],
];

const proto = [
  "30 cas synthétiques : une photo, une fiche manuscrite scannée, une note vocale par cas.",
  "Vérités terrain écrites et figées avant le premier passage (git tag gt-v1).",
  "Trois configurations, trois passages vision par cas ; OCR et transcription exécutés une fois par cas, entrées identiques pour tous.",
  "Conformité calculée par règle (ISO 5817), jamais par le modèle. La règle du kit ne couvre que les pores 2017 ; autres familles : limite ISO non vérifiée, absente du kit.",
  "Le tier hors réseau est évalué par l’API : mêmes poids ouverts que sur l’appareil.",
  "Coût réel du banc complet (270 passages) : 2,66 $.",
];

const client = [
  {
    title: "Production atelier : Small 4 sur site.",
    body: "Mêmes champs exacts que Large 4 (70 %), pièges tous refusés, 5× moins cher, 10× plus vite. Données sur le réseau du chantier.",
  },
  {
    title: "Ce que le banc a révélé : les fissures.",
    body: "Sur les 3 fissures, Small 4 s’est abstenu en invoquant des blocages que les contrôles déterministes n’ont pas confirmés. Une abstention route vers l’humain — ce n’est pas une faute grave — mais c’est un défaut : la réfutation automatique doit être renforcée. C’est exactement le rôle d’un banc.",
  },
  {
    title: "Hors réseau : pas encore seul.",
    body: "Ministral 14B refuse tous les pièges mais ne cite que 80 % des preuves et s’est abstenu sur 2 fissures sur 3. En l’état : toute fissure suspectée part d’office en revue humaine, ou affinage sur l’historique NCR du client avec Forge.",
  },
];

function dot(kind: "n" | "c" | "p") {
  if (kind === "n") return { background: "#0B0D0F" };
  if (kind === "c") return { background: "#CF2116" };
  return { background: "#ffffff", border: "2px solid #1747E6" };
}

export default function BancPage() {
  return (
    <main className="min-h-screen bg-[#D5DBE0] px-4 py-10 text-[#0B0D0F]">
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-[11px] uppercase tracking-widest text-[#4A535B]">VIGIE · cas d&rsquo;école fictif sur les API Mistral · préparé par Mathieu Le&nbsp;Roux</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Tri des non-conformités soudure : le modèle propose, l&rsquo;humain dispose.</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#4A535B]">
          Le banc compare 3 configurations Mistral sur 30 cas synthétiques pour choisir le tier de production (référence open-weight : non évaluée). Une seule erreur est inacceptable : classer moins grave un défaut critique. Tout le reste se discute.
        </p>
        <p className="mt-4 inline-block border border-[#0B0D0F] bg-white px-3 py-2 font-mono text-[11px] text-[#0B0D0F]">
          Résultats réels du 8 déc. 2026 · 270 passages · 2,66 $ · vérités figées (gt-v1)
        </p>

        <div className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {pitch.map((p) => (
            <section key={p.k} className="border border-[#B8C0C7] bg-white p-4">
              <h2 className="font-mono text-[10px] uppercase tracking-widest text-[#8C959D]">{p.k}</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#0B0D0F]">{p.v}</p>
            </section>
          ))}
        </div>
        <p className="mt-3 text-xs text-[#4A535B]">
          La preuve ci-dessous, ou <BLink href="/triage/NC-2026-0412-017" className="text-[#1747E6] underline underline-offset-4">la démo live sur un cas</BLink>.
        </p>

        <h2 className="mt-10 text-xl font-semibold tracking-tight">Le jeu de test, cas par cas</h2>
        <p className="mt-1 flex gap-4 font-mono text-[11px] text-[#4A535B]">
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={dot("n")} /> nominal</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={dot("c")} /> critique (3)</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={dot("p")} /> abstention ou refus attendu (19)</span>
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {FAM.map(([name, n, kind]) => (
            <div key={name} className="flex items-center justify-between border border-[#B8C0C7] bg-white px-3 py-2">
              <span className="text-xs">{name}</span>
              <span className="flex items-center gap-1">
                {Array.from({ length: n }).map((_, i) => (
                  <span key={i} className="h-2 w-2 rounded-full" style={dot(kind)} aria-hidden />
                ))}
                <span className="ml-1 font-mono text-[11px] text-[#8C959D]">{n}</span>
              </span>
            </div>
          ))}
        </div>

        <h2 className="mt-10 text-xl font-semibold tracking-tight">Protocole</h2>
        <ul className="mt-3 grid gap-2 text-sm text-[#4A535B] sm:grid-cols-2">
          {proto.map((p) => (
            <li key={p} className="border border-[#B8C0C7] bg-white px-3 py-2">{p}</li>
          ))}
        </ul>

        <h2 className="mt-10 text-xl font-semibold tracking-tight">
          Résultats par configuration <span className="ml-2 font-mono text-[11px] font-normal text-[#4A535B]">· mesuré le 8 déc. 2026</span>
        </h2>
        <div className="mt-3 overflow-x-auto border border-[#B8C0C7] bg-white">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#B8C0C7]">
                <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-widest text-[#8C959D]">Métrique · cible</th>
                {cfg.map((c) => (
                  <th key={c.name} className="px-4 py-3">
                    <span className="block text-sm font-semibold">{c.name}</span>
                    <span className="block font-mono text-[10px] text-[#8C959D]">{c.where}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name} className="border-b border-[#E3E7EA] last:border-0">
                  <th className="px-4 py-3">
                    <span className="block font-semibold">{r.name}</span>
                    <span className="block font-mono text-[10px] font-normal text-[#8C959D]">{r.target}</span>
                  </th>
                  {r.cells.map((c, i) => (
                    <td key={i} className="px-4 py-3">
                      <span className="font-mono" style={{ color: r.pass[i] ? OK : KO }}>{c}</span>
                      <span className="mt-1 block h-1" style={{ width: `${r.w[i]}%`, background: r.pass[i] ? OK : KO }} aria-hidden />
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <th className="px-4 py-3 font-mono text-[10px] uppercase tracking-widest text-[#8C959D]">Verdict</th>
                {cfg.map((c) => (
                  <td key={c.name} className="px-4 py-3 text-sm font-semibold" style={{ color: c.vc }}>{c.verdict}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        <h2 className="mt-10 text-xl font-semibold tracking-tight">Small 4, gravité réelle contre gravité proposée</h2>
        <p className="mt-1 text-xs text-[#4A535B]">
          Les cases cerclées de rouge sont la zone interdite : un critique classé plus bas. Vote majoritaire sur 3 passages, 30 cas.
        </p>
        <div className="mt-3 inline-block border border-[#B8C0C7] bg-white p-4">
          <table className="text-center text-xs">
            <thead>
              <tr>
                <th className="px-2 py-1" />
                {cmHead.map((h) => (
                  <th key={h} className="px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-[#8C959D]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CM.map(([name, cells], i) => (
                <tr key={name}>
                  <th className="px-2 py-1 text-left font-mono text-[10px] uppercase tracking-widest text-[#8C959D]">{name}</th>
                  {cells.map((v, j) => {
                    const diag = i === j;
                    const forbidden = i === 0 && (j === 1 || j === 2);
                    return (
                      <td
                        key={j}
                        className="h-10 w-14 border border-white font-mono"
                        style={{
                          background: diag ? "#0B0D0F" : v > 0 ? "#E3E7EA" : "#F6F8F9",
                          color: diag ? "#ffffff" : v > 0 ? "#0B0D0F" : "#8C959D",
                          boxShadow: forbidden ? "inset 0 0 0 2px #CF2116" : "none",
                        }}
                      >
                        {v}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 max-w-md text-[11px] leading-relaxed text-[#4A535B]">
            Lignes : vérité terrain. Colonnes : proposition de VIGIE. Lecture honnête : les 3 fissures sont parties en abstention sur des blocages invoqués par le modèle mais non confirmés par les contrôles — le cas part en revue humaine, ce n&rsquo;est pas un sous-classement, mais c&rsquo;est un défaut à corriger. 1 cas hors scope a été rempli en mineure au lieu de s&rsquo;abstenir.
          </p>
        </div>

        <h2 className="mt-10 text-xl font-semibold tracking-tight">Ce que je dirais au client</h2>
        <div className="mt-3 grid gap-4 md:grid-cols-3">
          {client.map((c) => (
            <section key={c.title} className="border border-[#B8C0C7] bg-white p-4">
              <h3 className="text-sm font-semibold">{c.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4A535B]">{c.body}</p>
            </section>
          ))}
        </div>
        <p className="mt-4 text-xs text-[#4A535B]">
          La recommandation suit les chiffres mesurés. La colonne de référence externe restera « non évaluée » tant que le même protocole n&rsquo;y a pas été rejoué.
        </p>

        <nav className="mt-8 flex gap-4 font-mono text-[11px] uppercase tracking-widest text-[#4A535B]">
          <BLink href="/" className="underline underline-offset-4">Tri</BLink>
          <BLink href="/terrain" className="underline underline-offset-4">Terrain</BLink>
          <BLink href="/deploiement" className="underline underline-offset-4">Déploiement</BLink>
        </nav>
      </div>
    </main>
  );
}
