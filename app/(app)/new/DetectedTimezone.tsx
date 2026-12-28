"use client";

import { useEffect, useRef } from "react";

/** The browser's own time zone, posted with onboarding instead of asked. Settings can change it. */
export default function DetectedTimezone({ fallback }: { fallback: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.value = Intl.DateTimeFormat().resolvedOptions().timeZone || fallback;
  }, [fallback]);
  return <input ref={ref} type="hidden" name="timezone" defaultValue={fallback} />;
}
