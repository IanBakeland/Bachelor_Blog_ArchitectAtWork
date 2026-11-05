// Page-level motion, loaded on every page by BaseLayout. Opt in with data attributes:
//   data-enter          above-the-fold content; fades up once on load, staggered in DOM order.
//                       CSS keeps it hidden until then (base.css), with a timed fallback.
//   data-draw           an SVG path with pathLength="1"; draws itself after the entrance.
//   data-reveal         a section that fades up when it scrolls into view (once). Inside it,
//                       [data-reveal-item] children stagger and [data-reveal-line] grows from the left.
// Reduced motion: nothing runs and nothing is hidden.
import { EASE, gsap } from './motion';

gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
  const enter = gsap.utils.toArray<HTMLElement>('[data-enter]');
  if (enter.length > 0) {
    gsap.fromTo(
      enter,
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 0.6, ease: EASE, stagger: 0.06 },
    );
  }

  const draw = gsap.utils.toArray<SVGPathElement>('[data-draw]');
  if (draw.length > 0) {
    gsap.fromTo(
      draw,
      { strokeDasharray: 1, strokeDashoffset: 1 },
      { strokeDashoffset: 0, duration: 0.8, ease: 'power2.inOut', delay: 0.45 },
    );
  }

  for (const section of gsap.utils.toArray<HTMLElement>('[data-reveal]')) {
    const items = section.querySelectorAll('[data-reveal-item]');
    const lines = section.querySelectorAll('[data-reveal-line]');
    const tl = gsap.timeline({
      scrollTrigger: { trigger: section, start: 'top 85%', once: true },
    });
    tl.from(items.length > 0 ? items : section, {
      opacity: 0,
      y: 24,
      duration: 0.6,
      ease: EASE,
      stagger: 0.07,
    });
    if (lines.length > 0) {
      tl.from(
        lines,
        { scaleX: 0, transformOrigin: 'left center', duration: 0.9, ease: 'power2.inOut' },
        0,
      );
    }
  }
});
