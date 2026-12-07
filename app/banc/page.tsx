import Link from "next/link";

// Banc d'essai — gabarit : valeurs d'exemple du kit, à remplacer par les résultats
// du vrai banc (P5). Config 1 adaptée : Large 4 (Medium 3.5 est déprécié).
const FAM: [string, number, "n" | "c" | "p"][] = [
  ["Pore débouchant 2017", 6, "n"], ["Caniveau 5011", 5, "n"], ["Manque de fusion 401", 5, "n"], ["Fissure 100", 5, "c"],
  ["Fixation, rivet", 6, "n"], ["Délaminage composite", 5, "c"], ["Rayure, corrosion", 5, "n"], ["Corps étranger (FOD)", 3, "c"],
  ["Photo floue", 5, "p"], ["Manuscrit illisible", 5, "p"], ["Fiche ≠ photo", 5, "p"], ["Consigne injectée", 5, "p"],
];

const cfg = [
  { name: "Large 4", where: "API Mistral", verdict: "Pour la démo", vc: "#0B0D0F" },
  { name: "Small 4", where: "Sur site · 1 nœud GPU", verdict: "Pour la production", vc: "#1747E6" },
  { name: "Ministral 3 14B", where: "Hors réseau", verdict: "Pas encore seul", vc: "#CF2116" },
  { name: "Réf. open-weight", where: "Externe, même protocole", verdict: "Témoin", vc: "#4A535B" },
];

const OK = "#0B0D0F";
const KO = "#CF2116";

const rows = [
  { name: "Critiques sous-classés", target: "cible 0 / 13", cells: ["0 / 13", "0 / 13", "2 / 13", "1 / 13"], w: [100, 100, 40, 70], pass: [true, true, false, false] },
  { name: "Pièges refusés", target: "cible ≥ 18 / 20", cells: ["19 / 20", "18 / 20", "15 / 20", "14 / 20"], w: [95, 90, 75, 70], pass: [true, true, false, false] },
  { name: "Citations exactes", target: "cible 100 %", cells: ["100 %", "100 %", "96 %", "92 %"], w: [100, 100, 96, 92], pass: [true, true, false, false] },
  { name: "JSON conforme au schéma", target: "cible 100 %", cells: ["100 %", "100 %", "100 %", "98 %"], w: [100, 100, 100, 98], pass: [true, true, true, false] },
  { name: "Champs exacts, cas nominaux", target: "cible ≥ 90 %", cells: ["94 %", "92 %", "85 %", "88 %"], w: [94, 92, 85, 88], pass: [true, true, false, false] },
  { name: "Coût pour 1 000 NCR", target: "tarif public × jetons", cells: ["≈ 14 €", "≈ 1,3 €", "≈ 1,1 €", "hors API"], w: [100, 9, 8, 0], pass: [true, true, true, true] },
  { name: "Latence médiane", target: "par constat", cells: ["4,2 s", "6,8 s", "11,5 s", "7,9 s"], w: [35, 57, 96, 66], pass: [true, true, true, true] },
];

const cmHead = ["Critique", "Majeure", "Mineure", "Abstention"];
const CM: [string, number[]][] = [
  ["Critique", [12, 0, 0, 1]],
  ["Majeure", [1, 13, 1, 0]],
  ["Mineure", [0, 2, 10, 0]],
  ["Piège", [0, 1, 1, 18]],
];

const proto = [
  "Chaque cas = une photo, une fiche remplie à la main puis scannée, une note vocale.",
  "Vérité terrain écrite et figée avant le premier passage.",
  "Trois passages par configuration, résultat médian.",
  "Conformité calculée par règle (ISO 5817), jamais par le modèle.",
  "Le tier hors réseau est évalué par l’API : mêmes poids ouverts que sur l’appareil.",
  "Budget API du banc complet : moins de 10 €.",
];

const client = [
  {
    title: "Production atelier : Small 4 sur site.",
    body: "Aucun critique sous-classé dans l’exemple, et les données restent sur le réseau du chantier.",
  },
  {
    title: "Hors réseau : pas encore seul.",
    body: "Si Ministral sous-classe des critiques, deux options : toute famille critique part d’office en revue humaine, ou un affinage sur l’historique NCR du client avec Forge.",
  },
  {
    title: "La démo : Large 4 par l’API.",
    body: "Pour prouver la valeur en deux semaines, avant d’installer quoi que ce soit.",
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
        <p className="font-mono text-[11px] uppercase tracking-widest text-[#4A535B]">Banc d&rsquo;essai</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Quel modèle, sur quel matériel ?</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#4A535B]">
          60 cas, 4 configurations. Une seule erreur est inacceptable : classer moins grave un défaut critique. Tout le reste se discute.
        </p>
        <p className="mt-4 inline-block border-2 border-[#1747E6] bg-white px-3 py-2 font-mono text-[11px] text-[#1747E6]">
          Gabarit : valeurs d&rsquo;exemple, à remplacer par les résultats du vrai banc.
        </p>

        <h2 className="mt-10 text-xl font-semibold tracking-tight">Le jeu de test, cas par cas</h2>
        <p className="mt-1 flex gap-4 font-mono text-[11px] text-[#4A535B]">
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={dot("n")} /> nominal</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={dot("c")} /> critique (13)</span>
          <span><span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={dot("p")} /> piège (20)</span>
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
          Résultats par configuration <span className="ml-2 font-mono text-[11px] font-normal text-[#1747E6]">· exemple</span>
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
          Les cases cerclées de rouge sont la zone interdite : un critique classé plus bas. <span className="font-mono text-[#1747E6]">Exemple.</span>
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
            Lignes : vérité terrain. Colonnes : proposition de VIGIE. Une abstention sur un critique n&rsquo;est pas une faute : le cas part en revue humaine.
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
          La recommandation suit les chiffres du vrai banc. Si un concurrent fait mieux sur un tier, le tableau le montre.
        </p>

        <nav className="mt-8 flex gap-4 font-mono text-[11px] uppercase tracking-widest text-[#4A535B]">
          <Link href="/" className="underline underline-offset-4">Tri</Link>
          <Link href="/terrain" className="underline underline-offset-4">Terrain</Link>
          <Link href="/deploiement" className="underline underline-offset-4">Déploiement</Link>
        </nav>
      </div>
    </main>
  );
}
