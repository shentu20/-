/**
 * GSAP Animation Utilities for Brain Training App
 * Premium motion design: mask-reveal, squeeze-restore, stagger, parallax
 * All easing: power4.out / power3.out — slow, silky, no bounce
 */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// ─── Easing Presets ────────────────────────────────────────────
export const EASE = {
  silky: 'power4.out',
  smooth: 'power3.out',
  gentle: 'power2.out',
  slowSilky: 'power4.inOut',
} as const;

// ─── Duration Presets ───────────────────────────────────────────
export const DUR = {
  fast: 0.8,
  normal: 1.2,
  slow: 1.6,
  grand: 2.0,
  grandSlam: 2.4,
} as const;

// ─── Hero Opening Sequence ─────────────────────────────────────
export function playHeroReveal(container: HTMLElement) {
  const tl = gsap.timeline({ defaults: { ease: EASE.silky } });

  // Badge
  const badge = container.querySelector('[data-gsap="hero-badge"]');
  if (badge) {
    tl.from(badge, { opacity: 0, scale: 0.85, y: 20, duration: DUR.normal }, 0.1);
  }

  // Title lines — squeeze-restore with mask reveal
  const titleLines = container.querySelectorAll('[data-gsap="hero-title-line"]');
  titleLines.forEach((line, i) => {
    const inner = line.querySelector('.title-inner');
    if (inner) {
      tl.from(inner, {
        y: '130%',
        skewY: i % 2 === 0 ? 8 : -8,
        scaleY: 1.5,
        opacity: 0,
        duration: DUR.grand,
        ease: EASE.silky,
      }, 0.15 + i * 0.18);
    }
  });

  // Subtitle
  const subtitle = container.querySelector('[data-gsap="hero-subtitle"]');
  if (subtitle) {
    tl.from(subtitle, {
      y: 50,
      opacity: 0,
      duration: DUR.normal,
      ease: EASE.smooth,
    }, 0.7);
  }

  // CTA buttons
  const ctaGroup = container.querySelector('[data-gsap="hero-cta"]');
  if (ctaGroup) {
    tl.from(ctaGroup, {
      y: 40,
      opacity: 0,
      duration: DUR.normal,
      ease: EASE.smooth,
    }, 0.9);
  }

  return tl;
}

// ─── Section Title Reveal ──────────────────────────────────────
export function revealSectionTitle(el: HTMLElement) {
  const anim = gsap.from(el, {
    y: 100,
    opacity: 0,
    skewY: 4,
    duration: DUR.grand,
    ease: EASE.silky,
    scrollTrigger: {
      trigger: el,
      start: 'top 88%',
      once: true,
    },
  });
  // Auto-kill ScrollTrigger after one-shot animation completes
  anim.then?.(() => {
    ScrollTrigger.getAll().forEach(t => {
      if (t.trigger === el && !t.isActive) t.kill();
    });
  });
  return anim;
}

// ─── Background Giant Text Parallax ─────────────────────────────
export function parallaxBgText(el: HTMLElement, direction: 'left' | 'right' = 'left') {
  const anim = gsap.from(el, {
    x: direction === 'left' ? -160 : 160,
    skewX: direction === 'left' ? -12 : 12,
    opacity: 0,
    duration: DUR.grandSlam,
    ease: EASE.silky,
    scrollTrigger: {
      trigger: el.parentElement!,
      start: 'top 90%',
      once: true,
    },
  });
  anim.then?.(() => {
    ScrollTrigger.getAll().forEach(t => {
      if (t.trigger === el.parentElement && !t.isActive) t.kill();
    });
  });
  return anim;
}

// ─── Stagger Children on Scroll ────────────────────────────────
export function staggerReveal(
  container: HTMLElement,
  childSelector: string,
  options: {
    y?: number;
    opacity?: number;
    rotateX?: number;
    scale?: number;
    stagger?: number;
    delay?: number;
  } = {}
) {
  const children = container.querySelectorAll(childSelector);
  if (children.length === 0) return;

  const anim = gsap.from(children, {
    y: options.y ?? 60,
    opacity: options.opacity ?? 0,
    rotateX: options.rotateX ?? 8,
    scale: options.scale ?? 0.96,
    duration: DUR.slow,
    ease: EASE.silky,
    stagger: options.stagger ?? 0.18,
    scrollTrigger: {
      trigger: container,
      start: 'top 85%',
      once: true,
    },
  });
  anim.then?.(() => {
    ScrollTrigger.getAll().forEach(t => {
      if (t.trigger === container && !t.isActive) t.kill();
    });
  });
  return anim;
}

// ─── Slide In from Side ────────────────────────────────────────
export function slideInFrom(el: HTMLElement, direction: 'left' | 'right', delay = 0) {
  const anim = gsap.from(el, {
    x: direction === 'left' ? -50 : 50,
    opacity: 0,
    duration: DUR.slow,
    ease: EASE.silky,
    delay,
    scrollTrigger: {
      trigger: el,
      start: 'top 88%',
      once: true,
    },
  });
  anim.then?.(() => {
    ScrollTrigger.getAll().forEach(t => {
      if (t.trigger === el && !t.isActive) t.kill();
    });
  });
  return anim;
}

// ─── Curtain / Mask Reveal ─────────────────────────────────────
export function curtainReveal(el: HTMLElement, direction: 'left' | 'right' = 'right') {
  const xPercent = direction === 'right' ? 0 : -100;
  const anim = gsap.from(el, {
    clipPath: direction === 'right'
      ? 'inset(0 0 0 0)'
      : 'inset(0 0 0 100%)',
    duration: DUR.normal,
    ease: 'power4.inOut',
    scrollTrigger: {
      trigger: el.parentElement!,
      start: 'top 85%',
      once: true,
    },
  });
  anim.then?.(() => {
    ScrollTrigger.getAll().forEach(t => {
      if (t.trigger === el.parentElement && !t.isActive) t.kill();
    });
  });
  return anim;
}

// ─── Scale Reveal (for images / mockups) ───────────────────────
export function scaleReveal(el: HTMLElement, delay = 0) {
  const anim = gsap.from(el, {
    scale: 1.12,
    rotate: -1.5,
    opacity: 0,
    duration: DUR.grand,
    ease: EASE.silky,
    delay,
    scrollTrigger: {
      trigger: el,
      start: 'top 88%',
      once: true,
    },
  });
  anim.then?.(() => {
    ScrollTrigger.getAll().forEach(t => {
      if (t.trigger === el && !t.isActive) t.kill();
    });
  });
  return anim;
}

// ─── Scroll Parallax (continuous) ──────────────────────────────
export function scrollParallax(el: HTMLElement, yPercent = -12) {
  return gsap.to(el, {
    yPercent,
    ease: 'none',
    scrollTrigger: {
      trigger: el,
      start: 'top bottom',
      end: 'bottom top',
      scrub: 1.5,
    },
  });
}

// ─── Cleanup All ScrollTriggers in Container ───────────────────
export function killScrollTriggers(container?: HTMLElement) {
  if (container) {
    const triggers = ScrollTrigger.getAll().filter(
      t => t.trigger && container.contains(t.trigger as Node)
    );
    triggers.forEach(t => t.kill());
  } else {
    ScrollTrigger.getAll().forEach(t => t.kill());
  }
}
