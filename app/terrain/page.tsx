import BLink from "@/components/vigie/BLink";

// Capture terrain — écran statique de la maquette (texte repris du kit).
const bars = [14, 22, 30, 18, 26, 34, 20, 28, 16, 24, 32, 19, 27, 15, 23, 31, 17, 25, 21, 29, 13, 24, 18, 26];

export default function TerrainPage() {
  return (
    <main className="min-h-screen bg-[#D5DBE0] px-4 py-8 text-[#0B0D0F]">
      <div className="mx-auto flex max-w-md flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h1 className="text-xl font-semibold tracking-tight">Capture terrain</h1>
          <span className="font-mono text-[11px] uppercase tracking-widest text-[#4A535B]">VIGIE</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-[#CF2116]" aria-hidden />
          <span className="font-mono text-[11px] uppercase tracking-widest text-[#4A535B]">Hors réseau</span>
        </div>

        <section className="border border-[#B8C0C7] bg-white">
          <div className="border-b border-[#B8C0C7] px-4 py-3">
            <p className="text-base font-semibold">Nouveau constat</p>
            <p className="mt-0.5 text-xs text-[#4A535B]">Bloc 412 · poste S4 · traité sur l&rsquo;appareil</p>
          </div>
          <div className="flex items-center justify-between px-4 py-2 text-xs">
            <span className="text-[#4A535B]">Jauge dans le champ</span>
            <span className="font-mono">netteté 0,92</span>
          </div>
          <div className="grid grid-cols-3 border-t border-[#B8C0C7] font-mono text-[11px] uppercase tracking-widest">
            <span className="px-3 py-2 text-center text-[#8C959D]">Photo</span>
            <span className="px-3 py-2 text-center text-[#8C959D]">Fiche</span>
            <span className="border-b-2 border-[#0B0D0F] px-3 py-2 text-center font-semibold">Voix</span>
          </div>
          <div className="px-4 py-4">
            <div className="flex items-center justify-between text-xs text-[#4A535B]">
              <span>Dictée · Voxtral Transcribe</span>
              <span className="font-mono">0:08</span>
            </div>
            <div className="mt-3 flex h-10 items-end gap-1" aria-hidden>
              {bars.map((h, i) => (
                <span key={i} className="w-1.5 bg-[#0B0D0F]" style={{ height: `${h}px` }} />
              ))}
            </div>
            <p className="mt-3 text-sm leading-relaxed">
              Trois pores sur la passe de finition. Porte du bloc ouverte, ça soufflait sur le poste…
            </p>
          </div>
          <div className="flex flex-col gap-2 border-t border-[#B8C0C7] px-4 py-3">
            <button className="bg-[#0B0D0F] px-4 py-2.5 text-sm font-semibold text-white" disabled>
              Terminer et envoyer au tri
            </button>
            <button className="border border-[#B8C0C7] px-4 py-2.5 text-sm" disabled>
              Reprendre la photo
            </button>
          </div>
        </section>

        <p className="text-center font-mono text-[11px] text-[#4A535B]">Ministral 3 · sur l&rsquo;appareil</p>
        <p className="text-center font-mono text-[11px] text-[#4A535B]">
          2 constats en file · envoi au retour réseau
        </p>

        <nav className="mt-4 flex justify-center gap-4 font-mono text-[11px] uppercase tracking-widest text-[#4A535B]">
          <BLink href="/" className="underline underline-offset-4">Tri</BLink>
          <BLink href="/banc" className="underline underline-offset-4">Banc d&rsquo;essai</BLink>
          <BLink href="/deploiement" className="underline underline-offset-4">Déploiement</BLink>
        </nav>
      </div>
    </main>
  );
}
