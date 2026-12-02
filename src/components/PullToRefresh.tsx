import { useEffect, useRef, useState } from 'react';
import { ACCENT } from '../utils';

// ── Zum Aktualisieren ziehen ──────────────────────────────────────────────────
//
// Warum selbst gebaut: Als installierte Web-App (Home-Bildschirm) hat iOS keine
// eigene Ziehen-zum-Neuladen-Geste, im Browser lädt sie die ganze Seite neu.
// Wir laden stattdessen nur die Daten neu (onRefresh): schneller, und offene
// Eingaben, Filter und Scrollstand gehen nicht verloren.
//
// Greift nur, wenn die Seite ganz oben steht und keine Vollbild-Ansicht offen
// ist (die sperrt den Body-Scroll). Erst ab einer Mindestzugstrecke löst es aus,
// damit normales Scrollen nie versehentlich neu lädt.

const TRIGGER = 64;   // px Zugstrecke bis zum Auslösen
const MAX_PULL = 96;  // px, weiter lässt sich der Indikator nicht ziehen

export default function PullToRefresh({ onRefresh }: { onRefresh: () => Promise<unknown> }) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);
  const pullRef = useRef(0);
  const busy = useRef(false);
  const refreshFn = useRef(onRefresh);
  useEffect(() => { refreshFn.current = onRefresh; });

  useEffect(() => {
    const set = (v: number) => { pullRef.current = v; setPull(v); };

    function onStart(e: TouchEvent) {
      if (busy.current || e.touches.length !== 1) return;
      if (window.scrollY > 0 || document.body.style.overflow === 'hidden') return;
      startY.current = e.touches[0].clientY;
    }
    function onMove(e: TouchEvent) {
      if (startY.current === null) return;
      const dy = e.touches[0].clientY - startY.current;
      if (dy <= 0) { if (pullRef.current) set(0); return; }
      if (window.scrollY > 0) { startY.current = null; set(0); return; }
      if (e.cancelable) e.preventDefault(); // Browser-eigenes Überziehen unterdrücken
      set(Math.min(MAX_PULL, dy * 0.5));    // Gummiband: halbe Strecke
    }
    async function onEnd() {
      if (startY.current === null) return;
      startY.current = null;
      if (pullRef.current >= TRIGGER && !busy.current) {
        busy.current = true;
        setRefreshing(true);
        set(TRIGGER);
        try { await refreshFn.current(); } catch { /* Fehler zeigt die Seite selbst */ }
        // kurz sichtbar lassen, damit das Ergebnis nicht „blitzt"
        await new Promise(r => setTimeout(r, 350));
        busy.current = false;
        setRefreshing(false);
      }
      set(0);
    }

    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  if (pull === 0 && !refreshing) return null;
  const progress = Math.min(1, pull / TRIGGER);
  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 z-[16] flex justify-center pointer-events-none"
      style={{ top: 'env(safe-area-inset-top)', transform: `translateY(${pull - 36}px)` }}
    >
      <div className="w-9 h-9 rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-md flex items-center justify-center"
        style={{ opacity: Math.max(0.2, progress) }}>
        <svg
          className={`w-5 h-5 ${refreshing ? 'animate-spin' : ''}`}
          style={{ color: ACCENT, transform: refreshing ? undefined : `rotate(${progress * 270}deg)` }}
          fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M4 4v5h5M20 20v-5h-5M5.6 15A8 8 0 0018.4 9M18.4 9L20 9M5.6 15L4 15" />
        </svg>
      </div>
    </div>
  );
}
