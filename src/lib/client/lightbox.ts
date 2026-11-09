// Image viewer for post pages: open from an image (click, Enter/Space or its enlarge button), then
// zoom (buttons, wheel, double-click, pinch, + / - / 0 keys) and drag to pan. Native <dialog>:
// Escape closes and focus stays inside. No library.

const MIN = 1;
const MAX = 6;
const STEP = 1.5;

export function setupLightbox(images: Iterable<HTMLImageElement>): void {
  const dialog = document.querySelector<HTMLDialogElement>('.lightbox');
  const img = dialog?.querySelector<HTMLImageElement>('.lightbox-img');
  const caption = dialog?.querySelector('figcaption');
  const level = dialog?.querySelector<HTMLButtonElement>('[data-zoom="reset"]');
  const original = dialog?.querySelector<HTMLAnchorElement>('[data-original]');
  if (!dialog || !img || !caption || !level || !original) return;

  let scale = 1;
  let x = 0;
  let y = 0;

  /** Keeps the image from being dragged out of view: it may only pan as far as it overflows. */
  const clamp = () => {
    const maxX = Math.max(0, (img.offsetWidth * scale - innerWidth) / 2 + 40);
    const maxY = Math.max(0, (img.offsetHeight * scale - innerHeight) / 2 + 40);
    x = scale === 1 ? 0 : Math.min(maxX, Math.max(-maxX, x));
    y = scale === 1 ? 0 : Math.min(maxY, Math.max(-maxY, y));
  };
  const render = (animate = false) => {
    clamp();
    img.classList.toggle('is-animating', animate);
    img.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    img.classList.toggle('is-zoomed', scale > 1);
    level.textContent = `${Math.round(scale * 100)}%`;
  };
  /** Zoom to `next`, keeping the image point under (px, py) (viewport coords) in place. */
  const zoomTo = (next: number, px = innerWidth / 2, py = innerHeight / 2, animate = false) => {
    next = Math.min(MAX, Math.max(MIN, next));
    const rect = img.getBoundingClientRect();
    // Offset from the untransformed centre of the image.
    const cx = rect.left + rect.width / 2 - x;
    const cy = rect.top + rect.height / 2 - y;
    const ratio = next / scale;
    x = px - cx - ratio * (px - cx - x);
    y = py - cy - ratio * (py - cy - y);
    scale = next;
    render(animate);
  };
  const reset = () => {
    scale = 1;
    render(true);
  };

  const open = (source: HTMLImageElement) => {
    img.src = source.currentSrc || source.src;
    img.alt = source.alt;
    original.href = source.src;
    caption.textContent = source.closest('figure')?.querySelector('figcaption')?.textContent ?? '';
    scale = 1;
    render();
    dialog.showModal();
  };

  // Toolbar.
  dialog
    .querySelector('[data-zoom="in"]')
    ?.addEventListener('click', () => zoomTo(scale * STEP, undefined, undefined, true));
  dialog
    .querySelector('[data-zoom="out"]')
    ?.addEventListener('click', () => zoomTo(scale / STEP, undefined, undefined, true));
  level.addEventListener('click', reset);
  dialog.querySelector('.lightbox-close')?.addEventListener('click', () => dialog.close());

  // A click on the dark area around the image closes the viewer.
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || (e.target as Element).matches('.lightbox-stage, figure'))
      dialog.close();
  });

  // Keyboard: + / - / 0 zoom, arrows pan.
  dialog.addEventListener('keydown', (e) => {
    if (e.key === '+' || e.key === '=') zoomTo(scale * STEP, undefined, undefined, true);
    else if (e.key === '-') zoomTo(scale / STEP, undefined, undefined, true);
    else if (e.key === '0') reset();
    else if (e.key.startsWith('Arrow') && scale > 1) {
      const d = 60;
      if (e.key === 'ArrowLeft') x += d;
      if (e.key === 'ArrowRight') x -= d;
      if (e.key === 'ArrowUp') y += d;
      if (e.key === 'ArrowDown') y -= d;
      render(true);
    } else return;
    e.preventDefault();
  });

  // Wheel / trackpad zoom towards the pointer.
  dialog.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoomTo(scale * Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY);
    },
    { passive: false },
  );

  // Double-click (or double-tap): zoom in at that point, or back to fit.
  img.addEventListener('dblclick', (e) =>
    scale > 1 ? reset() : zoomTo(2.5, e.clientX, e.clientY, true),
  );

  // Drag to pan (one pointer), pinch to zoom (two pointers).
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch: { dist: number; scale: number } | null = null;
  const distance = () => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  img.addEventListener('pointerdown', (e) => {
    img.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) pinch = { dist: distance(), scale };
  });
  img.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      if (a && b) zoomTo(pinch.scale * (distance() / pinch.dist), (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (scale > 1) {
      x += e.clientX - prev.x;
      y += e.clientY - prev.y;
      render();
    }
  });
  const release = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
  };
  img.addEventListener('pointerup', release);
  img.addEventListener('pointercancel', release);
  // Keep the browser's own image drag (ghost image) out of the way.
  img.addEventListener('dragstart', (e) => e.preventDefault());

  // Make the post images openable, each with a visible enlarge button.
  for (const source of images) {
    if (source.closest('a')) continue; // images inside a link keep doing what the link does
    const label = `Enlarge image${source.alt ? `: ${source.alt}` : ''}`;
    const wrap = document.createElement('span');
    wrap.className = 'zoom-wrap';
    source.replaceWith(wrap);
    wrap.append(source);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'zoom-button';
    button.setAttribute('aria-label', label);
    button.title = 'Enlarge';
    button.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
    button.addEventListener('click', () => open(source));
    wrap.append(button);
    source.classList.add('zoomable');
    source.addEventListener('click', () => open(source));
  }
}
