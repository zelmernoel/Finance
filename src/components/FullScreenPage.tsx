import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

// ── Vollbild-Ansicht ──────────────────────────────────────────────────────────
//
// Ersetzt die Overlay-Modale für Formulare (Buchung bearbeiten, neue Buchung):
// die Ansicht füllt den ganzen Bildschirm und hat einen eigenen Kopf mit
// Zurück-Pfeil — es fühlt sich an wie eine neue Seite, nicht wie ein Fenster
// vor der alten.
//
// Warum ein Portal nach document.body: `position: fixed` bezieht sich auf den
// nächsten Vorfahren mit transform/filter. Die Seiten stecken in `.tab-enter`
// (Animation mit transform); ein fixiertes Element darin hing an der Seite statt
// am Sichtfenster und erschien dort, wo gerade die Mitte der *Seite* war —
// nicht dort, wo der Nutzer hinschaut. Unter body gibt es keinen solchen
// Vorfahren, `inset-0` meint also immer das sichtbare Fenster.
//
// Auf dem Handy endet die Ansicht über der unteren Navigationsleiste (60px +
// Safe Area, wie beim „Mehr“-Sheet), damit das Menü sichtbar und bedienbar bleibt;
// Der Plus-Button ragt 20px über die Leiste: Die Leiste liegt deshalb im z-Index
// über dieser Ansicht, und unten ist mobil Platz (pb-8), damit er nichts überdeckt.
// Am Desktop liegt sie über der ganzen Seite.
//
// Warum Scroll-Sperre: Sonst scrollt auf dem Handy die Seite dahinter mit,
// sobald man am Ende der Ansicht weiterwischt.

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Fester Fuß (z. B. Speichern-Leiste), bleibt unten sichtbar. */
  footer?: ReactNode;
}

export default function FullScreenPage({ title, onClose, children, footer }: Props) {
  // Schließen über Pfeil/Escape fährt erst nach unten weg, dann wird wirklich geschlossen.
  const [closing, setClosing] = useState(false);
  const requestClose = useCallback(() => {
    setClosing(true);
    window.setTimeout(onClose, 200);
  }, [onClose]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') requestClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [requestClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={`${closing ? 'page-exit' : 'page-enter'} fixed inset-x-0 top-0 bottom-[calc(60px+env(safe-area-inset-bottom))] lg:bottom-0 z-50 flex flex-col bg-page text-gray-900 dark:text-gray-100`}
    >
      <header className="flex-shrink-0 flex items-center gap-2 px-2 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
        <button
          type="button"
          onClick={requestClose}
          aria-label="Zurück"
          className="w-11 h-11 flex items-center justify-center rounded text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-base font-semibold truncate">{title}</h1>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="max-w-lg mx-auto w-full px-4 py-5 pb-8 lg:pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>

      {footer && (
        <div className="flex-shrink-0 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 pt-3 pb-8 lg:pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="max-w-lg mx-auto w-full">{footer}</div>
        </div>
      )}
    </div>,
    document.body,
  );
}
