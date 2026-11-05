import { useEffect, useRef, useState } from 'react';
import { EASE, gsap, reducedMotion } from '../../lib/client/motion';
import { formatDuration } from '../../lib/time/duration';

/** A duration that counts to its new value when it changes (not on first render). */
export function AnimatedDuration({ minutes }: { minutes: number }) {
  const [shown, setShown] = useState(minutes);
  const current = useRef(minutes);
  useEffect(() => {
    if (current.current === minutes) return;
    if (reducedMotion()) {
      current.current = minutes;
      setShown(minutes);
      return;
    }
    const state = { v: current.current };
    const tween = gsap.to(state, {
      v: minutes,
      duration: 0.6,
      ease: EASE,
      onUpdate: () => {
        current.current = Math.round(state.v);
        setShown(current.current);
      },
    });
    return () => {
      tween.kill();
    };
  }, [minutes]);
  return <>{formatDuration(shown)}</>;
}
