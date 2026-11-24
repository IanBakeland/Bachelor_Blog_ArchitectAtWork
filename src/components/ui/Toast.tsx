import { useEffect, useState } from 'react';
import { IconButton } from './Button';
import { Icon } from './Icon';
import './toast.css';

type Tone = 'success' | 'error' | 'info';
interface ToastLink {
  href: string;
  label: string;
}
interface ToastItem {
  id: number;
  message: string;
  tone: Tone;
  link?: ToastLink;
  ms?: number;
  /** Sliding out; removed when the animation ends. */
  leaving?: boolean;
}

const EVENT = 'app:toast';
let nextId = 1;

/**
 * Show a toast from any island. Islands are separate React roots, so this goes
 * through a window event that the single <Toaster /> listens to.
 */
export function toast(message: string, tone: Tone = 'success', link?: ToastLink, ms?: number) {
  window.dispatchEvent(
    new CustomEvent<ToastItem>(EVENT, {
      detail: { id: nextId++, message, tone, ...(link ? { link } : {}), ...(ms ? { ms } : {}) },
    }),
  );
}

const DURATION_MS = { success: 4000, info: 5000, error: 8000 } as const;

/** Mounted once per page by AppLayout (client:load). Never mount a second one. */
export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);
  // Slide out first (CSS), remove on animationend.
  const dismiss = (id: number) =>
    setItems((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
  const remove = (id: number) => setItems((list) => list.filter((t) => t.id !== id));

  useEffect(() => {
    const onToast = (e: Event) => {
      const item = (e as CustomEvent<ToastItem>).detail;
      setItems((list) => [...list, item]);
      window.setTimeout(
        () => dismiss(item.id),
        item.ms ?? DURATION_MS[item.tone] * (item.link ? 2 : 1), // time to read and click the link
      );
    };
    window.addEventListener(EVENT, onToast);
    return () => window.removeEventListener(EVENT, onToast);
  }, []);

  return (
    // Live region stays mounted so screen readers announce new toasts.
    <ol className="toaster" aria-live="polite" aria-label="Notifications">
      {items.map((t) => (
        <li
          key={t.id}
          className={`toast toast--${t.tone}${t.leaving ? ' is-leaving' : ''}`}
          role={t.tone === 'error' ? 'alert' : 'status'}
          onAnimationEnd={(e) => e.animationName === 'toast-out' && remove(t.id)}
        >
          {t.tone === 'success' && (
            <span className="toast__check" aria-hidden="true">
              <Icon name="check" />
            </span>
          )}
          <span className="toast__message">
            {t.message}
            {t.link && (
              <a
                className="toast__link"
                href={t.link.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t.link.label}
              </a>
            )}
          </span>
          <IconButton label="Dismiss" size="sm" onClick={() => dismiss(t.id)}>
            <Icon name="x" />
          </IconButton>
        </li>
      ))}
    </ol>
  );
}
