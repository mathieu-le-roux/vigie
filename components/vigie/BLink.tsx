"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";

// Link qui propage le paramètre de contournement Vercel (lien de revue privé)
// pendant la navigation, pour les navigateurs qui bloquent le cookie _vercel_jwt.
function Inner({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const bp = useSearchParams().get("x-vercel-protection-bypass");
  const full = bp ? `${href}${href.includes("?") ? "&" : "?"}x-vercel-protection-bypass=${encodeURIComponent(bp)}` : href;
  return <Link href={full} className={className}>{children}</Link>;
}

export default function BLink(props: { href: string; className?: string; children: ReactNode }) {
  return (
    <Suspense fallback={<Link href={props.href} className={props.className}>{props.children}</Link>}>
      <Inner {...props} />
    </Suspense>
  );
}
