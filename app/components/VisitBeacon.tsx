"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { VISIT_PATH, visitPageOf, visitSource } from "@/lib/visit-pages";

/** Reports each public page a signed-out visitor opens (lib/visits.ts). Renders nothing, stores nothing. */
export default function VisitBeacon() {
  return (
    <Suspense>
      <Beacon />
    </Suspense>
  );
}

function Beacon() {
  const page = visitPageOf(usePathname(), useSearchParams().get("step"));
  useEffect(() => {
    if (!page) return;
    const source = visitSource(new URLSearchParams(window.location.search).get("utm_source"), document.referrer, window.location.hostname);
    // keepalive: a visitor who leaves at once is exactly who this should still count.
    fetch(VISIT_PATH, { method: "POST", body: JSON.stringify({ page, source }), keepalive: true }).catch(() => {});
  }, [page]);
  return null;
}
