'use client';
import { gsap } from 'gsap';
import { ease, isTouch, onPage, prefersReducedMotion, setLoaderFormat, setTransition } from '@/engine';

export function setupMotion() {
  setLoaderFormat((p) => `${Math.round(p).toString().padStart(3, '0')}`);
  let point = { x: innerWidth / 2, y: innerHeight / 2 };
  addEventListener('pointerdown', (e) => {
    point = { x: e.clientX, y: e.clientY };
  });

  setTransition({
    leave: (c) =>
      gsap
        .timeline()
        .set(c, { autoAlpha: 1 })
        .set(c.querySelector('.curtain__panel'), { yPercent: 0 })
        .fromTo(
          c.querySelector('.curtain__panel'),
          { clipPath: `circle(0% at ${point.x}px ${point.y}px)` },
          { clipPath: `circle(150% at ${point.x}px ${point.y}px)`, duration: 0.72, ease: ease.inOut }
        ),
    enter: (c) =>
      gsap
        .timeline()
        .to(c.querySelector('.curtain__panel'), {
          clipPath: 'circle(0% at 50% 50%)',
          duration: 0.72,
          ease: ease.inOut,
        })
        .set(c, { autoAlpha: 0 }),
  });

  // Pointer-origin button fill treatment + subtle idle beacon on folio seal
  onPage(() => {
    const cleanups: (() => void)[] = [];

    if (!prefersReducedMotion()) {
      const beacon = document.querySelector<HTMLElement>('[data-idle-beacon]');
      if (beacon) {
        const pulse = gsap.to(beacon, {
          scale: 1.35,
          opacity: 0.35,
          duration: 1.8,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
        cleanups.push(() => pulse.kill());
      }
    }

    if (!isTouch() && !prefersReducedMotion()) {
      document.querySelectorAll<HTMLElement>('[data-fill]').forEach((btn) => {
        const fill = btn.querySelector<HTMLElement>('.btn__fill');
        if (!fill) return;
        const from = (e: PointerEvent) => {
          const r = btn.getBoundingClientRect();
          return `${e.clientX - r.left}px ${e.clientY - r.top}px`;
        };
        let closed = true;
        const open = (at: string) => {
          if (closed) gsap.set(fill, { clipPath: `circle(0% at ${at})` });
          closed = false;
          btn.classList.add('is-filled');
          gsap.to(fill, { clipPath: `circle(150% at ${at})`, duration: 0.55, ease: ease.soft, overwrite: true });
        };
        const close = (at: string) => {
          btn.classList.remove('is-filled');
          gsap.to(fill, {
            clipPath: `circle(0% at ${at})`,
            duration: 0.45,
            ease: ease.soft,
            overwrite: true,
            onComplete: () => {
              closed = true;
            },
          });
        };
        const onEnter = (e: PointerEvent) => open(from(e));
        const onLeave = (e: PointerEvent) => close(from(e));
        const onFocus = () => open('50% 50%');
        const onBlur = () => close('50% 50%');
        btn.addEventListener('pointerenter', onEnter);
        btn.addEventListener('pointerleave', onLeave);
        btn.addEventListener('focus', onFocus);
        btn.addEventListener('blur', onBlur);
        cleanups.push(() => {
          btn.removeEventListener('pointerenter', onEnter);
          btn.removeEventListener('pointerleave', onLeave);
          btn.removeEventListener('focus', onFocus);
          btn.removeEventListener('blur', onBlur);
        });
      });
    }

    return () => cleanups.forEach((fn) => fn());
  });
}
