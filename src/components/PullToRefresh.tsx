import { useEffect, useRef, useState } from 'react';

// ── Zum Aktualisieren ziehen (wie in iOS) ─────────────────────────────────────
//
// Als installierte Web-App (Home-Bildschirm) hat iOS keine eigene Geste dafür,
// also bauen wir sie nach: Der Inhalt wandert beim Ziehen nach unten, darüber
// erscheint der gewohnte iOS-Speichen-Spinner. Loslassen über der Schwelle →
// Spinner dreht sich → die Seite lädt komplett neu (neuer Code + frische Daten,
// genau wie das native Neuladen in Safari).
//
// Warum ein Platzhalter im Layout statt transform auf dem Inhalt: ein transform
// würde die fixierte Navigationsleiste mitverschieben (siehe FullScreenPage).
//
// Greift nur, wenn die Seite ganz oben steht und keine Vollbild-Ansicht offen
// ist (die sperrt den Body-Scroll).

const TRIGGER = 90;   // px Platzhalterhöhe bis zum Auslösen
const MAX_PULL = 180; // Obergrenze, der der Inhalt sich nur annähert, nie erreicht

// Gummiband-Kurve wie bei iOS (UIScrollView): anfangs folgt der Inhalt dem
// Finger fast 1:1, je weiter man zieht, desto zäher wird es und nähert sich
// MAX_PULL an. Es gibt keine harte Kante, an der es plötzlich stehen bleibt.
// Mit c = 0.6 braucht es rund 300px Fingerweg bis zur Auslöseschwelle — man
// muss also bewusst weit ziehen.
function rubberBand(dy: number): number {
  const c = 0.6;
  return (1 - 1 / ((dy * c) / MAX_PULL + 1)) * MAX_PULL;
}

const SPOKE_COUNT = 8; // weniger, dickere Speichen: ruhiger und besser lesbar als 12 dünne
const SPOKES = Array.from({ length: SPOKE_COUNT }, (_, i) => i);

export default function PullToRefresh() {
  const [pull, setPull] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);
  const pullRef = useRef(0);
  const busy = useRef(false);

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
      if (window.scrollY > 0) { startY.current = null; set(0); setDragging(false); return; }
      if (e.cancelable) e.preventDefault(); // eigenes Überziehen des Browsers unterdrücken
      setDragging(true);
      set(rubberBand(dy));
    }
    function onEnd() {
      if (startY.current === null) return;
      startY.current = null;
      setDragging(false);
      if (pullRef.current >= TRIGGER && !busy.current) {
        busy.current = true;
        setRefreshing(true);
        set(TRIGGER - 8);
        // Spinner kurz sichtbar, dann echtes Neuladen
        window.setTimeout(() => window.location.reload(), 900);
        return;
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

  const progress = Math.min(1, pull / TRIGGER);
  const visibleSpokes = refreshing ? SPOKE_COUNT : Math.ceil(progress * SPOKE_COUNT);

  return (
    <div
      aria-hidden="true"
      className="overflow-hidden flex items-center justify-center text-gray-500 dark:text-gray-400"
      style={{ height: pull, transition: dragging ? 'none' : 'height 0.25s cubic-bezier(0.32, 0.72, 0, 1)' }}
    >
      {pull > 16 && (
        <svg width="36" height="36" viewBox="0 0 24 24" className={refreshing ? 'ios-spinner' : ''}
          style={{ opacity: refreshing ? 1 : Math.min(1, progress * 1.4) }}>
          {SPOKES.map(i => (
            <line key={i} x1="12" y1="2.5" x2="12" y2="8" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"
              transform={`rotate(${i * (360 / SPOKE_COUNT)} 12 12)`}
              opacity={refreshing ? 0.2 + (i / (SPOKE_COUNT - 1)) * 0.8 : i < visibleSpokes ? 0.9 : 0.15} />
          ))}
        </svg>
      )}
    </div>
  );
}
