"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

/**
 * Opens what a link asks for (?tab=…, ?new=1, …), also when the page is already on screen, then clears the address so
 * the same link works a second time. The caller must sit under a <Suspense>.
 */
export function useDeepLink(apply: (p: URLSearchParams) => void) {
  const query = useSearchParams().toString();
  const [seen, setSeen] = useState("");
  if (query !== seen) {
    setSeen(query);
    if (query) apply(new URLSearchParams(query));
  }
  useEffect(() => { if (query) window.history.replaceState(null, "", window.location.pathname); }, [query]);
}
