// Shared GSAP setup for the browser. Import gsap from here so plugins are registered once.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/** Matches the --ease token (a soft ease-out). */
export const EASE = 'power3.out';

export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

export { gsap, ScrollTrigger };
