import BLink from "@/components/vigie/BLink";

// Déploiement et succès — maquette statique, texte du kit (tier 1 adapté : Large 4).
const ON = "#1747E6";
const OFF = "rgba(140,149,157,.35)";

const tiers = [
  {
    tag: "tier 1 · prouver",
    name: "API Mistral",
    where: "Endpoint régional UE (api.eu.mistral.ai)",
    models: "Large 4 · OCR 4.1 · Voxtral Transcribe (disponibilité régionale vérifiée le 10 déc.)",
    hw: "Aucun",
    data: "Inférence traitée dans l'UE et l'AELE ; le plan de contrôle (clés, facturation) reste global, sujet séparé",
    when: "Prouver la valeur en deux semaines, sur données synthétiques ; toute donnée réelle exige un accord explicite du client",
    dark: false,
    z: [ON, ON, ON],
  },
  {
    tag: "tier 2 · produire",
    name: "Sur site",
    where: "Nœud GPU sur le réseau du chantier",
    models: "Small 4 (119 B MoE, 6 B actifs, Apache 2.0) · OCR 4.1 en conteneur (à valider) · Voxtral sur site (à valider)",
    hw: "4×H100, 2×H200 ou 1 DGX B200 au minimum",
    data: "Objectif : rester sur le réseau du chantier — exigence à vérifier sur toute la chaîne (OCR, transcription, journaux, dépendances)",
    when: "La production en atelier, intégrée à l’outil qualité existant",
    dark: true,
    z: [OFF, ON, ON],
  },
  {
    tag: "tier 3 · au plus près",
    name: "Hors réseau",
    where: "Poste durci, fond de coque",
    models: "Ministral 3 8B ou 14B (vision, Apache 2.0) · transcription vocale hors réseau à valider",
    hw: "GPU embarqué",
    data: "Objectif : rester sur l'appareil si chaque maillon est vérifié ; synchronisation au retour réseau",
    when: "Les zones sans réseau, et la capture vocale gants aux mains",
    dark: false,
    z: [OFF, OFF, ON],
  },
];

const zones = ["Internet", "Chantier", "Appareil"];

const phases = [
  { when: "J0 → J14", title: "Mesurer avant l’outil", body: "Un poste pilote (S4), cinq contrôleurs. Base de référence des indicateurs ci-dessous, relevée à la main." },
  { when: "J14 → J30", title: "Pilote en usage réel", body: "Revue hebdomadaire des corrections humaines : chacune rejoint le jeu d’évaluation." },
  { when: "J30 → J60", title: "Tout l’atelier coque", body: "Chefs d’équipe en champions, formation de formateurs, revue sponsor à J60." },
  { when: "J60 → J90", title: "Bilan et passage au run", body: "Valeur chiffrée avec le sponsor, décision d’extension, support et montées de version cadrés." },
];

const kpis = [
  { name: "Délai constat → NCR ouverte", how: "Horodatage de la photo contre création de la NCR dans l’outil qualité.", read: "base J0-J14, puis hebdo" },
  { name: "NCR complètes du premier coup", how: "Part des NCR acceptées par le MRB sans retour au contrôleur.", read: "base J0-J14, puis hebdo" },
  { name: "Âge de la file MRB", how: "Ancienneté moyenne des NCR en attente de disposition.", read: "export outil qualité" },
  { name: "Récurrences vues tôt", how: "Séries détectées avant la troisième occurrence sur un même poste.", read: "journal VIGIE" },
  { name: "Adoption", how: "Part des constats du périmètre passés par VIGIE, par équipe.", read: "journal VIGIE · par équipe" },
];

const route = [
  { kind: "premier usage", title: "Poste pilote S4", body: "Un procédé, cinq contrôleurs, une base mesurée." },
  { kind: "plus d’utilisateurs", title: "Atelier coque", body: "Tous les postes de soudure, les chefs d’équipe en relais." },
  { kind: "plus d’usages", title: "Tout le chantier", body: "Autres contrôles : ressuage, rapports d’ultrasons scannés." },
  { kind: "nouveau produit", title: "NCR fournisseurs", body: "Certificats matière 3.1 (EN 10204) lus par Document AI." },
  { kind: "nouveau produit", title: "Modèle maison", body: "Modèle adapté à l’historique NCR du client ; fine-tuning et hébergement sur site à valider avec Mistral." },
];

export default function DeploiementPage() {
  return (
    <main className="min-h-screen bg-[#D5DBE0] px-4 py-10 text-[#0B0D0F]">
      <div className="mx-auto max-w-5xl">
        <p className="font-mono text-[11px] uppercase tracking-widest text-[#4A535B]">Déploiement et succès</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Un pipeline, trois lieux d&rsquo;exécution</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#4A535B]">
          Le modèle suit le matériel disponible. Selon le tier, les données partent vers l&rsquo;API régionale européenne ou restent sur le chantier ou l&rsquo;appareil : une exigence à vérifier sur toute la chaîne, pas un effet automatique.
        </p>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {tiers.map((t) => (
            <section
              key={t.tag}
              className={`border p-5 ${t.dark ? "border-[#0B0D0F] bg-[#0B0D0F] text-white" : "border-[#B8C0C7] bg-white"}`}
            >
              <p className={`font-mono text-[10px] uppercase tracking-widest ${t.dark ? "text-[#AEB6BD]" : "text-[#4A535B]"}`}>{t.tag}</p>
              <h2 className="mt-1 text-lg font-semibold">{t.name}</h2>
              <p className={`text-xs ${t.dark ? "text-[#AEB6BD]" : "text-[#4A535B]"}`}>{t.where}</p>
              <dl className="mt-4 space-y-3 text-xs">
                {[
                  ["Modèles", t.models],
                  ["Matériel", t.hw],
                  ["Données", t.data],
                  ["Pour", t.when],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className={`font-mono text-[10px] uppercase tracking-widest ${t.dark ? "text-[#AEB6BD]" : "text-[#8C959D]"}`}>{k}</dt>
                    <dd className="mt-0.5 leading-relaxed">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4 flex items-end justify-between border-t pt-3" style={{ borderColor: t.dark ? "#2A3138" : "#E3E7EA" }}>
                {zones.map((z, i) => (
                  <div key={z} className="flex flex-col items-center gap-1">
                    <span className="h-2 w-2 rounded-full" style={{ background: t.z[i] }} aria-hidden />
                    <span className={`font-mono text-[9px] uppercase tracking-widest ${t.dark ? "text-[#AEB6BD]" : "text-[#8C959D]"}`}>{z}</span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <h2 className="mt-12 text-xl font-semibold tracking-tight">Plan de succès, 90 jours</h2>
        <p className="mt-1 text-xs text-[#4A535B]">Sponsor : directeur qualité du chantier · champions : chefs d&rsquo;équipe contrôle</p>
        <div className="mt-4 grid gap-4 md:grid-cols-4">
          {phases.map((p) => (
            <section key={p.when} className="border border-[#B8C0C7] bg-white p-4">
              <p className="font-mono text-[11px] text-[#1747E6]">{p.when}</p>
              <h3 className="mt-1 text-sm font-semibold">{p.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4A535B]">{p.body}</p>
            </section>
          ))}
        </div>

        <h2 className="mt-12 text-xl font-semibold tracking-tight">Mesurer la valeur, en partant d&rsquo;une base mesurée avant l&rsquo;outil</h2>
        <div className="mt-4 overflow-x-auto border border-[#B8C0C7] bg-white">
          <table className="w-full text-left text-xs">
            <tbody>
              {kpis.map((k) => (
                <tr key={k.name} className="border-b border-[#E3E7EA] last:border-0">
                  <th className="px-4 py-3 font-semibold">{k.name}</th>
                  <td className="px-4 py-3 text-[#4A535B]">{k.how}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#8C959D]">{k.read}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mt-12 text-xl font-semibold tracking-tight">Chemin d&rsquo;expansion</h2>
        <p className="mt-1 text-xs text-[#4A535B]">Chaque étape s&rsquo;ouvre quand la précédente a prouvé sa valeur</p>
        <ol className="mt-4 space-y-0 border-l-2 border-[#0B0D0F] pl-6">
          {route.map((r, i) => (
            <li key={i} className="relative pb-6 last:pb-0">
              <span className="absolute -left-[31px] top-1 h-2.5 w-2.5 rounded-full" style={{ background: i < 3 ? "#0B0D0F" : "#9DB8FF" }} aria-hidden />
              <p className="font-mono text-[10px] uppercase tracking-widest" style={{ color: i < 3 ? "#4A535B" : "#1747E6" }}>{r.kind}</p>
              <h3 className="text-sm font-semibold">{r.title}</h3>
              <p className="text-xs text-[#4A535B]">{r.body}</p>
            </li>
          ))}
        </ol>

        <p className="mt-10 border-t border-[#B8C0C7] pt-4 text-xs text-[#4A535B]">
          Cas d'école fictif, aucun client réel. Tiers, modèles et exigences matérielles d&rsquo;après la documentation publique de Mistral (Large 4, Small 4, Ministral 3, OCR 4.1, Voxtral Transcribe ; endpoint régional UE). Les éléments marqués « à valider » ne sont pas confirmés dans la documentation publique. Plan et indicateurs à valider avec le client.
        </p>

        <nav className="mt-6 flex gap-4 font-mono text-[11px] uppercase tracking-widest text-[#4A535B]">
          <BLink href="/" className="underline underline-offset-4">Tri</BLink>
          <BLink href="/terrain" className="underline underline-offset-4">Terrain</BLink>
          <BLink href="/banc" className="underline underline-offset-4">Banc d&rsquo;essai</BLink>
        </nav>
      </div>
    </main>
  );
}
