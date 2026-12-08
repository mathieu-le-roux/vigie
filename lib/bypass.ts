// Propage le paramètre de contournement Vercel (lien de revue privé) dans les
// appels API et les assets, pour les navigateurs qui bloquent le cookie _vercel_jwt
// (webviews mobile). Sans effet quand le paramètre est absent.
export function withBypass(url: string): string {
  if (typeof window === "undefined") return url;
  const bp = new URLSearchParams(window.location.search).get("x-vercel-protection-bypass");
  if (!bp) return url;
  return url + (url.includes("?") ? "&" : "?") + "x-vercel-protection-bypass=" + encodeURIComponent(bp);
}
