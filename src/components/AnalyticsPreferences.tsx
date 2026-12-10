"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { createOptionalAnalytics, preference, preferenceKey, privacySignal, remember } from "@/lib/optional-analytics";

export function AnalyticsPreferences() {
  const path = usePathname();
  const [choice, setChoice] = useState<ReturnType<typeof preference> | undefined>();
  const [blocked, setBlocked] = useState(false);
  const [open, setOpen] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const controller = useRef<ReturnType<typeof createOptionalAnalytics> | null>(null);

  useEffect(() => {
    controller.current ??= createOptionalAnalytics(window, document);
    function sync() {
      const signal = privacySignal(window);
      const saved = preference(window);
      if (signal || saved !== "accepted") controller.current?.stop();
      setChoice(saved);
      setBlocked(signal);
    }
    function onStorage(event: StorageEvent) {
      if (event.key === preferenceKey || event.key === null) sync();
    }
    sync();
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", sync);
    };
  }, []);

  useEffect(() => {
    if (choice === "accepted" && !blocked && path) controller.current?.view(path);
  }, [choice, blocked, path]);

  function choose(value: "accepted" | "declined") {
    if (value === "accepted" && privacySignal(window)) {
      controller.current?.stop();
      setBlocked(true);
      return;
    }
    if (value === "declined") controller.current?.stop();
    if (!remember(window, value)) {
      controller.current?.stop();
      setStorageFailed(true);
      return;
    }
    setStorageFailed(false);
    setChoice(value);
    setOpen(false);
    if (open) requestAnimationFrame(() => button.current?.focus());
  }

  const display = open || (choice === null && !blocked);
  const initial = display && !open;
  const actionStyle = "rounded-md border border-slate-500 px-4 py-2 font-semibold text-white hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50";
  return (
    <>
      <button ref={button} type="button" onClick={() => setOpen(!open)} aria-expanded={display} aria-controls="analytics-preferences"
        className="py-2 text-slate-300 underline hover:text-white">
        Analytics preferences
      </button>
      <section hidden={!display} id="analytics-preferences" aria-labelledby="analytics-heading"
        className={`${initial ? "fixed inset-x-3 bottom-3 z-[1000] mx-auto max-w-xl" : "mx-auto mt-3 w-full max-w-xl"} rounded-xl border border-slate-500 bg-slate-900 p-4 text-left text-sm text-slate-200 shadow-xl`}>
        <h2 id="analytics-heading" className="font-semibold text-white">Optional analytics</h2>
        <p className="mt-1">
          Allow Google Analytics to count views of public pages? It uses cookies if you allow it. Refusing does not change how the site works. <Link href="/privacy" className="underline">Read the privacy notice</Link>.
        </p>
        {blocked && <p className="mt-2" role="status">Analytics is off because your browser requests privacy.</p>}
        {storageFailed && <p className="mt-2" role="status">Your browser could not save this setting. Analytics stays off.</p>}
        {open && !blocked && !storageFailed && choice && <p className="mt-2">Saved preference: {choice === "accepted" ? "allowed" : "declined"}.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={actionStyle} onClick={() => choose("declined")}>Reject analytics</button>
          <button type="button" className={actionStyle} onClick={() => choose("accepted")} disabled={blocked}>Allow analytics</button>
        </div>
      </section>
    </>
  );
}
